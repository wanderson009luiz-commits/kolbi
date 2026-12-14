package br.kolbi.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CameraMetadata;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.CaptureResult;
import android.hardware.camera2.TotalCaptureResult;
import android.hardware.camera2.params.Face;
import android.media.Image;
import android.media.ImageReader;
import android.os.Handler;
import android.os.HandlerThread;
import android.util.Log;
import android.util.Range;
import android.view.Surface;

import java.util.Collections;

/**
 * Onde está o rosto de quem está na frente. Quem acha é a própria câmera do aparelho: aqui só chega a posição.
 * Nenhuma imagem é guardada nem sai do celular.
 */
final class Rosto {
    interface Ouvinte {
        /** x e y de -1 a 1 na direção da tela (direita e baixo positivos); tamanho de 0 a 1. Sem rosto: tamanho 0. */
        void viu(float x, float y, float tamanho);
        int giroDaTela();
    }

    private static final long CADA_MS = 120;
    private static final long VOLTAR_MS = 5000;

    private final CameraManager cameras;
    private final Ouvinte ouvinte;
    private final Handler fila;
    private final Runnable tentar = this::abrir;
    private CameraDevice camera;
    private ImageReader leitor;
    private boolean ligado;
    private boolean abrindo;
    private long ultimo;

    Rosto(Context c, Ouvinte ouvinte) {
        cameras = c.getSystemService(CameraManager.class);
        this.ouvinte = ouvinte;
        HandlerThread linha = new HandlerThread("rosto");
        linha.start();
        fila = new Handler(linha.getLooper());
    }

    void ligar() { fila.post(() -> { ligado = true; abrir(); }); }

    void desligar() { fila.post(() -> { ligado = false; fechar(); }); }

    void acabar() { desligar(); fila.getLooper().quitSafely(); }

    private void fechar() {
        fila.removeCallbacks(tentar);
        if (camera != null) { camera.close(); camera = null; }
        if (leitor != null) { leitor.close(); leitor = null; }
    }

    /** Outro programa (ou a foto da conversa) pegou a câmera: tenta de novo depois. */
    private void voltarDepois() {
        fechar();
        if (ligado) fila.postDelayed(tentar, VOLTAR_MS);
    }

    @SuppressLint("MissingPermission") // sem permissão cai no catch e tenta depois
    private void abrir() {
        if (!ligado || abrindo || camera != null) return;
        try {
            for (String id : cameras.getCameraIdList()) {
                CameraCharacteristics c = cameras.getCameraCharacteristics(id);
                Integer lado = c.get(CameraCharacteristics.LENS_FACING);
                int modo = modoDeRosto(c);
                if (lado == null || lado != CameraMetadata.LENS_FACING_FRONT || modo == 0) continue;
                abrindo = true;
                cameras.openCamera(id, new CameraDevice.StateCallback() {
                    @Override public void onOpened(CameraDevice d) {
                        abrindo = false;
                        if (!ligado) { d.close(); return; }
                        camera = d;
                        comecar(d, c, modo);
                    }
                    @Override public void onDisconnected(CameraDevice d) { perdeu(d); }
                    @Override public void onError(CameraDevice d, int erro) { perdeu(d); }
                    private void perdeu(CameraDevice d) { abrindo = false; d.close(); if (camera == d) camera = null; voltarDepois(); }
                }, fila);
                return;
            }
            Log.i("kolbi", "rosto: a câmera da frente não acha rosto");
        } catch (CameraAccessException | RuntimeException e) {
            abrindo = false;
            Log.w("kolbi", "rosto: " + e.getMessage());
            voltarDepois();
        }
    }

    private static int modoDeRosto(CameraCharacteristics c) {
        int[] modos = c.get(CameraCharacteristics.STATISTICS_INFO_AVAILABLE_FACE_DETECT_MODES);
        int melhor = 0;
        if (modos != null) for (int m : modos) melhor = Math.max(melhor, m);
        return melhor;
    }

    /** Poucos quadros por segundo: gasta menos e esquenta menos. */
    private static Range<Integer> ritmo(CameraCharacteristics c) {
        Range<Integer>[] todos = c.get(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES);
        Range<Integer> menor = null;
        if (todos != null) for (Range<Integer> r : todos) if (menor == null || r.getUpper() < menor.getUpper()) menor = r;
        return menor;
    }

    @SuppressWarnings("deprecation") // a forma nova só muda a embalagem; esta serve em todos os Androids aceitos
    private void comecar(CameraDevice d, CameraCharacteristics c, int modo) {
        Rect area = c.get(CameraCharacteristics.SENSOR_INFO_ACTIVE_ARRAY_SIZE);
        Integer giro = c.get(CameraCharacteristics.SENSOR_ORIENTATION);
        int giroSensor = giro == null ? 270 : giro;
        leitor = ImageReader.newInstance(320, 240, ImageFormat.YUV_420_888, 2);
        leitor.setOnImageAvailableListener(l -> {
            try (Image i = l.acquireLatestImage()) { /* a imagem é jogada fora */ } catch (RuntimeException e) { /* fechando */ }
        }, fila);
        Surface alvo = leitor.getSurface();
        try {
            CaptureRequest.Builder pedido = d.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
            pedido.addTarget(alvo);
            pedido.set(CaptureRequest.STATISTICS_FACE_DETECT_MODE, modo);
            Range<Integer> ritmo = ritmo(c);
            if (ritmo != null) pedido.set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, ritmo);
            d.createCaptureSession(Collections.singletonList(alvo), new CameraCaptureSession.StateCallback() {
                @Override public void onConfigured(CameraCaptureSession s) {
                    if (camera != d) return; // fechou enquanto preparava
                    try {
                        s.setRepeatingRequest(pedido.build(), new CameraCaptureSession.CaptureCallback() {
                            @Override public void onCaptureCompleted(CameraCaptureSession s, CaptureRequest p, TotalCaptureResult r) {
                                long agora = System.currentTimeMillis();
                                if (agora - ultimo < CADA_MS) return;
                                ultimo = agora;
                                dizer(r.get(CaptureResult.STATISTICS_FACES), area, giroSensor);
                            }
                        }, fila);
                    } catch (CameraAccessException | RuntimeException e) { voltarDepois(); }
                }
                @Override public void onConfigureFailed(CameraCaptureSession s) { voltarDepois(); }
            }, fila);
        } catch (CameraAccessException | RuntimeException e) { voltarDepois(); }
    }

    private void dizer(Face[] rostos, Rect area, int giroSensor) {
        Rect maior = null;
        if (rostos != null) for (Face f : rostos) {
            Rect b = f.getBounds();
            if (b != null && !b.isEmpty() && (maior == null || b.width() > maior.width())) maior = b;
        }
        if (maior == null || area == null) { ouvinte.viu(0, 0, 0); return; }
        float x = 2f * (maior.exactCenterX() - area.left) / area.width() - 1;
        float y = 2f * (maior.exactCenterY() - area.top) / area.height() - 1;
        float[] p = naTela(x, y, (giroSensor + ouvinte.giroDaTela()) % 360);
        ouvinte.viu(p[0], p[1], Math.min(1f, (float) maior.width() / area.width()));
    }

    /** Gira do sensor para a tela e espelha: quem está à direita da tela aparece à esquerda na imagem da câmera da frente. */
    static float[] naTela(float x, float y, int giro) {
        switch (giro) {
            case 90: return new float[] {y, x};
            case 180: return new float[] {x, -y};
            case 270: return new float[] {-y, -x};
            default: return new float[] {-x, y};
        }
    }
}
