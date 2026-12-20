package br.kolbi.app;

import android.app.Service;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Message;
import android.os.Messenger;
import android.os.Process;
import android.os.SystemClock;
import android.system.ErrnoException;
import android.util.Log;

import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.ExperimentalFlags;
import com.google.ai.edge.litertlm.MessageCallback;
import com.google.ai.edge.litertlm.SamplerConfig;
import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.GenerationConfig;
import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/**
 * A cabeça de reserva: ouve, pensa e fala dentro do celular quando a internet cai.
 * Mora num processo separado do rosto: se ela cair, os olhos continuam na tela, e o Android a liga de novo.
 */
public final class Cabeca extends Service {
    private static final int NUCLEOS = 4;
    private static final int OUVIDO_HZ = 16000;
    private static final int VOZ = 5;
    private static final int PASSOS = 5; // mais passos: voz mais limpa e mais demorada
    private static final float PRESSA = 1.05f;
    private static final float SILENCIO = 0.01f;
    private static final double ALTURA = 0.14; // a voz sai baixa para uma oficina
    private static final int LEMBRA = 2048; // tokens
    private static final int CHEIA = 1400; // daqui em diante a conversa recomeça
    private static final int COMPRIDA = 700; // letras: passou disso, está enrolando
    private static final int PENSAR_S = 80;
    private static final int QUEDAS = 3;
    private static final long TENTAR_MS = 60_000;

    private interface Tarefa { void fazer() throws Exception; }

    private final ExecutorService ouvido = Executors.newSingleThreadExecutor();
    private final ExecutorService boca = Executors.newSingleThreadExecutor();
    private final ExecutorService juizo = Executors.newSingleThreadExecutor();
    private final Handler relogio = new Handler(Looper.getMainLooper());
    private final Messenger porta = new Messenger(new Handler(Looper.getMainLooper(), this::pedido));
    private final Object trava = new Object(); // a conversa abre e fecha numa linha e é interrompida de outra
    private volatile Messenger casa;
    private volatile int vez; // "calar" soma um: o que começou antes não vale mais
    private volatile boolean acordada;
    private volatile int trouxe = -1; // por cento da bagagem
    private Bagagem bagagem;
    private OfflineRecognizer escuta; // só na linha do ouvido
    private OfflineTts fala; // só na linha da boca
    private Engine motor; // só na linha do juízo, como as duas de baixo
    private Conversation conversa;
    private String quemSou = "";

    @Override public void onCreate() {
        super.onCreate();
        bagagem = new Bagagem(this);
        new Thread(this::arrumar).start();
    }

    @Override public IBinder onBind(Intent i) { return porta.getBinder(); }

    /** O rosto fechou: devolve a memória toda de uma vez. */
    @Override public void onDestroy() { super.onDestroy(); Process.killProcess(Process.myPid()); }

    /** Traz os arquivos que faltam e prepara o pensamento: na placa de vídeo a primeira vez leva quase um minuto, as outras, oito segundos. */
    private void arrumar() {
        while (!bagagem.completa()) {
            try {
                bagagem.trazer(n -> { if (n != trouxe) { trouxe = n; contarSituacao(); } });
            } catch (IOException e) {
                Log.w("kolbi", "bagagem: " + e.getMessage());
                SystemClock.sleep(TENTAR_MS);
            }
        }
        trouxe = -1;
        contarSituacao();
        String[] preparado = new File(bagagem.caminho("preparado")).list();
        if (bagagem.temPensamento() && (preparado == null || preparado.length == 0) && quedas().length() < QUEDAS) {
            tentar(juizo, 0, () -> { ligarJuizo(); if (!acordada) desligarJuizo(); });
        }
    }

    private boolean pedido(Message m) {
        casa = m.replyTo;
        Bundle b = m.getData();
        try {
            JSONObject p = new JSONObject(b.getString("texto", "{}"));
            int id = p.optInt("id"), minha = vez;
            switch (p.optString("fazer")) {
                case "situacao": contarSituacao(); break;
                case "acordar": acordar(id); break;
                case "dormir": dormir(); break;
                case "ouvir":
                    byte[] som = Fio.tirarSom(b);
                    tentar(ouvido, id, () -> contar("id", id, "fim", true, "texto", entender(som)));
                    break;
                case "falar": tentar(boca, id, () -> dizer(id, p.optString("texto"), minha)); break;
                case "pensar": tentar(juizo, id, () -> pensar(id, p.optString("sistema"), p.optString("pergunta"), minha)); break;
                case "calar": vez++; parar(); break;
                default: Log.w("kolbi", "cabeça: pedido estranho");
            }
        } catch (JSONException | ErrnoException e) { Log.w("kolbi", "cabeça: " + e); }
        return true;
    }

    /** Faz na linha certa; erro vira resposta, para a página não ficar esperando. */
    private void tentar(ExecutorService linha, int id, Tarefa t) {
        linha.execute(() -> {
            try { t.fazer(); } catch (Throwable e) { // Throwable: biblioteca que não carrega não é Exception
                Log.w("kolbi", "cabeça: " + e);
                contar("id", id, "erro", e.getClass().getSimpleName());
            }
        });
    }

    /** O ouvido e a voz ligam juntos; o pensamento, que demora mais, termina de ligar enquanto ele já escuta. */
    private void acordar(int id) {
        acordada = true;
        Future<?> ouve = ouvido.submit(this::ligarOuvido), diz = boca.submit(this::ligarBoca);
        tentar(juizo, id, () -> {
            ouve.get();
            diz.get();
            contar("id", id, "fim", true);
            contarSituacao();
            if (acordada && bagagem.temPensamento()) ligarJuizo();
        });
    }

    private void dormir() {
        acordada = false;
        ouvido.execute(() -> { if (escuta != null) { escuta.release(); escuta = null; } });
        boca.execute(() -> { if (fala != null) { fala.release(); fala = null; } });
        juizo.execute(() -> { if (!acordada) desligarJuizo(); });
        contarSituacao();
    }

    // ---- ouvir

    private void ligarOuvido() {
        if (escuta != null) return;
        OfflineTransducerModelConfig t = new OfflineTransducerModelConfig();
        t.setEncoder(bagagem.caminho("ouvido/encoder.int8.onnx"));
        t.setDecoder(bagagem.caminho("ouvido/decoder.int8.onnx"));
        t.setJoiner(bagagem.caminho("ouvido/joiner.int8.onnx"));
        OfflineModelConfig m = new OfflineModelConfig();
        m.setTransducer(t);
        m.setTokens(bagagem.caminho("ouvido/tokens.txt"));
        m.setNumThreads(NUCLEOS);
        m.setModelType("nemo_transducer");
        OfflineRecognizerConfig o = new OfflineRecognizerConfig();
        o.setModelConfig(m);
        escuta = new OfflineRecognizer(null, o);
    }

    private String entender(byte[] som) {
        ligarOuvido();
        ShortBuffer s = ByteBuffer.wrap(som).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer();
        float[] onda = new float[s.remaining()];
        for (int i = 0; i < onda.length; i++) onda[i] = s.get(i) / 32768f;
        OfflineStream f = escuta.createStream();
        try {
            f.acceptWaveform(onda, OUVIDO_HZ);
            escuta.decode(f);
            return escuta.getResult(f).getText().trim();
        } finally { f.release(); }
    }

    // ---- falar

    private void ligarBoca() {
        if (fala != null) return;
        OfflineTtsModelConfig m = new OfflineTtsModelConfig();
        m.setSupertonic(new OfflineTtsSupertonicModelConfig(
            bagagem.caminho("voz/duration_predictor.int8.onnx"), bagagem.caminho("voz/text_encoder.int8.onnx"), bagagem.caminho("voz/vector_estimator.int8.onnx"),
            bagagem.caminho("voz/vocoder.int8.onnx"), bagagem.caminho("voz/tts.json"), bagagem.caminho("voz/unicode_indexer.bin"), bagagem.caminho("voz/voice.bin")));
        m.setNumThreads(NUCLEOS);
        OfflineTtsConfig t = new OfflineTtsConfig();
        t.setModel(m);
        fala = new OfflineTts(null, t);
    }

    private void dizer(int id, String texto, int minha) throws ErrnoException, JSONException {
        ligarBoca();
        if (vez != minha) return; // a página já desistiu deste
        GenerationConfig g = new GenerationConfig();
        g.setSid(VOZ);
        g.setNumSteps(PASSOS);
        g.setSpeed(PRESSA);
        g.setExtra(Collections.singletonMap("lang", "pt"));
        GeneratedAudio a = fala.generateWithConfigAndCallback(texto, g, p -> vez == minha ? 1 : 0);
        if (vez != minha) return;
        byte[] som = acabamento(a.getSamples(), a.getSampleRate());
        if (som.length > 0) {
            Bundle b = new Bundle();
            Fio.porSom(b, som);
            contar(b, "id", id, "taxa", a.getSampleRate());
        }
        contar("id", id, "fim", true);
    }

    /** A voz vem baixa e com meio segundo de silêncio em cada ponta: apara e levanta. */
    private static byte[] acabamento(float[] a, int hz) {
        int de = 0, ate = a.length;
        while (de < ate && Math.abs(a[de]) < SILENCIO) de++;
        while (ate > de && Math.abs(a[ate - 1]) < SILENCIO) ate--;
        if (de == ate) return new byte[0];
        de = Math.max(0, de - hz / 20);
        ate = Math.min(a.length, ate + hz / 5);
        double forca = 0;
        for (int i = de; i < ate; i++) forca += a[i] * a[i];
        double ganho = ALTURA / Math.sqrt(forca / (ate - de));
        ByteBuffer b = ByteBuffer.allocate(2 * (ate - de)).order(ByteOrder.LITTLE_ENDIAN);
        for (int i = de; i < ate; i++) b.putShort((short) (Short.MAX_VALUE * Math.tanh(a[i] * ganho)));
        return b.array();
    }

    // ---- pensar

    private File quedas() { return new File(bagagem.caminho("quedas")); }

    /** Na placa de vídeo ele responde na metade do tempo. Se ela já derrubou a cabeça três vezes seguidas, vai pelo processador. */
    private void ligarJuizo() throws Exception {
        if (motor != null) return;
        if (!bagagem.temPensamento()) throw new IOException("o pensamento ainda não chegou");
        File preparado = new File(bagagem.caminho("preparado"));
        if (!preparado.isDirectory() && !preparado.mkdirs()) throw new IOException("não criou a pasta");
        ExperimentalFlags.INSTANCE.setEnableSpeculativeDecoding(true);
        if (quedas().length() < QUEDAS) {
            try (FileOutputStream f = new FileOutputStream(quedas(), true)) { f.write(1); }
            try {
                motor = ligar(new Backend.GPU(), preparado);
                if (!quedas().delete()) Log.w("kolbi", "a conta de quedas não zerou");
                return;
            } catch (Exception e) { Log.w("kolbi", "sem placa de vídeo: " + e); }
        }
        motor = ligar(new Backend.CPU(NUCLEOS, null), preparado);
    }

    private Engine ligar(Backend onde, File preparado) {
        long comeco = SystemClock.elapsedRealtime();
        Engine e = new Engine(new EngineConfig(bagagem.pensamento(), onde, null, null, LEMBRA, null, preparado.getPath()));
        e.initialize();
        Log.i("kolbi", "pensamento ligado em " + (SystemClock.elapsedRealtime() - comeco) + " ms, " + onde.getClass().getSimpleName());
        return e;
    }

    private void desligarJuizo() {
        fecharConversa();
        if (motor != null) { motor.close(); motor = null; }
    }

    private void fecharConversa() { synchronized (trava) { if (conversa != null) { conversa.close(); conversa = null; } } }

    /** Interrompe o que ele estiver pensando. */
    private void parar() { synchronized (trava) { if (conversa != null) conversa.cancelProcess(); } }

    private void pensar(int id, String sistema, String pergunta, int minha) throws Exception {
        ligarJuizo();
        if (vez != minha) return;
        if (conversa == null || !sistema.equals(quemSou) || conversa.getTokenCount() > CHEIA) {
            fecharConversa();
            SamplerConfig sorte = new SamplerConfig(40, 0.95, 0.7, new Random().nextInt(Integer.MAX_VALUE));
            Conversation nova = motor.createConversation(new ConversationConfig(Contents.Companion.of(sistema), new ArrayList<>(), new ArrayList<>(), sorte));
            synchronized (trava) { conversa = nova; }
            quemSou = sistema;
        }
        CountDownLatch fim = new CountDownLatch(1);
        int[] letras = {0};
        Throwable[] erro = {null};
        conversa.sendMessageAsync(pergunta, new MessageCallback() {
            @Override public void onMessage(com.google.ai.edge.litertlm.Message m) {
                if (vez != minha || letras[0] > COMPRIDA) return;
                String pedaco = m.toString();
                letras[0] += pedaco.length();
                contar("id", id, "pedaco", pedaco);
                if (letras[0] > COMPRIDA) relogio.post(Cabeca.this::parar); // de dentro da própria resposta não se interrompe
            }
            @Override public void onDone() { fim.countDown(); }
            @Override public void onError(Throwable e) { erro[0] = e; fim.countDown(); }
        }, new HashMap<>());
        boolean acabou = fim.await(PENSAR_S, TimeUnit.SECONDS);
        boolean cortada = vez != minha || letras[0] > COMPRIDA;
        if (!acabou) parar();
        if (!acabou || cortada || erro[0] != null) fecharConversa(); // ficou pela metade: a próxima começa limpa
        if (erro[0] != null && !cortada) throw new IOException(erro[0]);
        contar("id", id, "fim", true);
    }

    // ---- contar para a página

    private void contarSituacao() {
        JSONObject s = new JSONObject();
        try {
            s.put("tem", bagagem.temVoz());
            s.put("pensa", bagagem.temPensamento());
            s.put("acordada", acordada);
            if (trouxe >= 0) s.put("baixando", trouxe);
        } catch (JSONException e) { return; } // nomes fixos: não acontece
        contar("situacao", s);
    }

    private void contar(Object... pares) { contar(new Bundle(), pares); }

    private void contar(Bundle b, Object... pares) {
        Messenger para = casa;
        if (para == null) return; // ninguém ligou ainda
        try {
            JSONObject fato = new JSONObject();
            for (int i = 0; i < pares.length; i += 2) fato.put((String) pares[i], pares[i + 1]);
            b.putString("texto", fato.toString());
            Fio.levar(para, b, null);
        } catch (JSONException e) { Log.w("kolbi", "cabeça: " + e); }
    }
}
