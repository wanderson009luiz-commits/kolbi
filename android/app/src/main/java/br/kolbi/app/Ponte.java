package br.kolbi.app;

import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CameraMetadata;
import android.media.AudioManager;
import android.os.BatteryManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONException;
import org.json.JSONObject;

/** O que a página do Kolbi pode pedir ao celular. Na página, é o objeto KolbiNativo. */
final class Ponte {
    /** Com o microfone aberto, o Android pode tocar a voz dele pelo canal de música ou pelo de ligação: os dois andam juntos. */
    private static final int[] CANAIS = {AudioManager.STREAM_MUSIC, AudioManager.STREAM_VOICE_CALL};

    private final Casa casa;
    private final CameraManager cameras;
    private final AudioManager som;

    Ponte(Casa casa) {
        this.casa = casa;
        cameras = casa.getSystemService(CameraManager.class);
        som = casa.getSystemService(AudioManager.class);
    }

    @JavascriptInterface public String situacao() {
        JSONObject r = new JSONObject();
        try {
            r.put("versao", casa.versao());
            r.put("no_comando", Posse.noComando(casa));
            r.put("trancado", Posse.trancado(casa));
            r.put("rede", casa.temRede());
        } catch (JSONException e) { /* nomes fixos: não acontece */ }
        return r.toString();
    }

    /** Pedido para a cabeça de reserva, em JSON; as respostas chegam como fatos "cabeca". */
    @JavascriptInterface public void cabeca(String pedido) { casa.cabeca(pedido); }

    @JavascriptInterface public boolean lanterna(boolean ligar) {
        try {
            for (String id : cameras.getCameraIdList()) {
                CameraCharacteristics c = cameras.getCameraCharacteristics(id);
                Integer lado = c.get(CameraCharacteristics.LENS_FACING);
                if (Boolean.TRUE.equals(c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE)) && lado != null && lado == CameraMetadata.LENS_FACING_BACK) {
                    cameras.setTorchMode(id, ligar);
                    return true;
                }
            }
        } catch (CameraAccessException | RuntimeException e) { /* câmera em uso ou sem luz */ }
        return false;
    }

    /** Muda o volume em `passo` por cento (0 só consulta) e devolve como ficou, de 0 a 100. */
    @JavascriptInterface public int volume(int passo) {
        int maximo = som.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        int antes = som.getStreamVolume(AudioManager.STREAM_MUSIC);
        if (passo != 0) {
            int degraus = Math.max(1, Math.round(Math.abs(passo) * maximo / 100f));
            float alvo = Math.max(0, Math.min(maximo, antes + (passo > 0 ? degraus : -degraus))) / (float) maximo;
            for (int canal : CANAIS) {
                try { som.setStreamVolume(canal, Math.round(alvo * som.getStreamMaxVolume(canal)), 0); } catch (SecurityException e) { /* modo não perturbe */ }
            }
        }
        return Math.round(100f * som.getStreamVolume(AudioManager.STREAM_MUSIC) / maximo);
    }

    @JavascriptInterface public String bateria() {
        Intent b = casa.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        JSONObject r = new JSONObject();
        if (b == null) return r.toString();
        try {
            r.put("por_cento", Math.round(100f * b.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) / Math.max(1, b.getIntExtra(BatteryManager.EXTRA_SCALE, 100))));
            r.put("carregando", b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
            r.put("temperatura_c", b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0);
        } catch (JSONException e) { /* nomes fixos: não acontece */ }
        return r.toString();
    }

    /** Claridade em lux; -1 se o aparelho ainda não disse. */
    @JavascriptInterface public double luz() { return casa.luz(); }

    @JavascriptInterface public void vibrar(int ms) {
        Vibrator v = casa.getSystemService(Vibrator.class);
        if (v != null) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(1000, ms)), VibrationEffect.DEFAULT_AMPLITUDE));
    }

    /** 0 a 1; negativo volta ao brilho do celular. */
    @JavascriptInterface public void brilho(double nivel) { casa.runOnUiThread(() -> casa.brilho((float) nivel)); }

    @JavascriptInterface public void rosto(boolean ligar) { casa.runOnUiThread(() -> casa.seguirRosto(ligar)); }

    @JavascriptInterface public void wifi() { abrir(Settings.ACTION_WIFI_SETTINGS); }

    @JavascriptInterface public void ajustes() { abrir(Settings.ACTION_SETTINGS); }

    private void abrir(String tela) {
        casa.runOnUiThread(() -> { try { casa.startActivity(new Intent(tela)); } catch (RuntimeException e) { /* tela não existe neste aparelho */ } });
    }

    /** Solta o celular até o Kolbi ser aberto de novo pelo ícone. */
    @JavascriptInterface public void sair() { casa.runOnUiThread(casa::sair); }

    /** Deixa de ser dono do aparelho, para poder desinstalar. */
    @JavascriptInterface public void devolver() { casa.runOnUiThread(() -> { Posse.devolver(casa); casa.sair(); }); }

    /** Procura e instala versão nova do app; a resposta chega depois, como fato "atualizacao". */
    @JavascriptInterface public void atualizar() { casa.atualizar(); }
}
