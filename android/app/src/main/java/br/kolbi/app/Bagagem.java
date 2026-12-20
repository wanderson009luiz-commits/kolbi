package br.kolbi.app;

import android.app.ActivityManager;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * A bagagem da cabeça: os arquivos do ouvido, da voz e do pensamento. Vêm do cabo, se o dono deixou lá, ou da internet, pelo Wi-Fi.
 * Cada um só entra com a impressão digital certa: arquivo no lugar é arquivo conferido.
 */
final class Bagagem {
    interface Aviso { void andou(int porCento); }

    private static final class Peca {
        final String nome, endereco, digital;
        final long tamanho;

        Peca(String pasta, String deOnde, String arquivo, long tamanho, String digital) {
            nome = pasta + arquivo;
            endereco = "https://huggingface.co/" + deOnde + "/" + arquivo;
            this.tamanho = tamanho;
            this.digital = digital;
        }
    }

    private static final String CABO = "/data/local/tmp/kolbi/";
    private static final long GIGA = 1L << 30;
    private static final long MEMORIA = 6 * GIGA; // com menos que isto o pensamento não cabe: fica só o ouvido e a voz
    private static final String OUVIDO = "csukuangfj/sherpa-onnx-nemo-transducer-stt_pt_fastconformer_hybrid_large_pc-int8/resolve/8f00b3b3689a0899c9a0fb84aaf28a534e104432";
    private static final String VOZ = "csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/cca5a0e6c96e1d2c720986bf7e75fcc81dee3ae4";
    private static final String PENSAMENTO = "litert-community/gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b";
    /** O maior por último: com o ouvido e a voz ele já atende os pedidos de sempre. */
    private static final Peca[] PECAS = {
        new Peca("ouvido/", OUVIDO, "tokens.txt", 795, "c79cd022b6b04e090901e1acce380ad9476bb6a3694112199b835256bb079b9b"),
        new Peca("ouvido/", OUVIDO, "joiner.int8.onnx", 831155, "51cc441a2289bf281850106ebdc2d5226caa459fde1510f6f936cc94198369b5"),
        new Peca("ouvido/", OUVIDO, "decoder.int8.onnx", 3382423, "cbb4384f315043caec22a44e76739cd727a24ff61e0045f9cacf42e4f5e937f6"),
        new Peca("ouvido/", OUVIDO, "encoder.int8.onnx", 131201478, "6765b0fbe07f9912b8cc6d330c6cf6a7f98473b08df4d6054c43295da9b48d69"),
        new Peca("voz/", VOZ, "tts.json", 8253, "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09"),
        new Peca("voz/", VOZ, "unicode_indexer.bin", 262144, "8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30"),
        new Peca("voz/", VOZ, "voice.bin", 517168, "67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8"),
        new Peca("voz/", VOZ, "duration_predictor.int8.onnx", 3700147, "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db"),
        new Peca("voz/", VOZ, "vocoder.int8.onnx", 25991073, "e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152"),
        new Peca("voz/", VOZ, "text_encoder.int8.onnx", 36416150, "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff"),
        new Peca("voz/", VOZ, "vector_estimator.int8.onnx", 78400833, "20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd"),
        new Peca("", PENSAMENTO, "gemma-4-E2B-it.litertlm", 2481831936L, "3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415"),
    };
    private static final Peca GRANDE = PECAS[PECAS.length - 1];

    private final Context c;
    private final File pasta;
    private final boolean cabePensamento;

    Bagagem(Context c) {
        this.c = c;
        pasta = new File(c.getNoBackupFilesDir(), "cabeca");
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        c.getSystemService(ActivityManager.class).getMemoryInfo(m);
        cabePensamento = m.totalMem >= MEMORIA;
    }

    String caminho(String nome) { return new File(pasta, nome).getPath(); }

    String pensamento() { return caminho(GRANDE.nome); }

    boolean temPensamento() { return chegou(GRANDE); }

    /** Já dá para ouvir e falar? */
    boolean temVoz() {
        for (Peca p : PECAS) if (p != GRANDE && !chegou(p)) return false;
        return true;
    }

    boolean completa() { return temVoz() && (temPensamento() || !cabePensamento); }

    private boolean chegou(Peca p) { return new File(pasta, p.nome).length() == p.tamanho; }

    /** Busca o que falta, na ordem. Para no primeiro erro; chamar de novo continua de onde parou. */
    void trazer(Aviso aviso) throws IOException {
        long soma = 0, feito = 0;
        for (Peca p : PECAS) if (p != GRANDE || cabePensamento) { soma += p.tamanho; if (chegou(p)) feito += p.tamanho; }
        for (Peca p : PECAS) {
            if (chegou(p) || p == GRANDE && !cabePensamento) continue;
            long antes = feito, total = soma;
            File pronto = new File(pasta, p.nome), parte = new File(pasta, p.nome + ".parte");
            File lugar = pronto.getParentFile();
            if (lugar != null && !lugar.isDirectory() && !lugar.mkdirs()) throw new IOException("não criou a pasta");
            if (pasta.getUsableSpace() < p.tamanho - parte.length() + GIGA) throw new IOException("falta espaço");
            Runnable andou = () -> aviso.andou((int) ((antes + parte.length()) * 100 / total));
            if (!doCabo(p, parte, andou) && parte.length() < p.tamanho) baixar(p, parte, andou);
            if (!digital(parte).equals(p.digital)) throw new IOException(p.nome + " estragado, apagado: " + parte.delete());
            if (!parte.renameTo(pronto)) throw new IOException("não guardou " + p.nome);
            feito += p.tamanho;
            andou.run();
        }
    }

    private static boolean doCabo(Peca p, File parte, Runnable andou) {
        File cabo = new File(CABO, p.nome);
        if (cabo.length() != p.tamanho) return false;
        try (InputStream entra = new FileInputStream(cabo)) {
            passar(entra, parte, false, andou);
            return true;
        } catch (IOException e) { return false; } // o Android não deixou ler: vai pela internet
    }

    private void baixar(Peca p, File parte, Runnable andou) throws IOException {
        ConnectivityManager rede = c.getSystemService(ConnectivityManager.class);
        NetworkCapabilities n = rede.getNetworkCapabilities(rede.getActiveNetwork());
        if (n == null || !n.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) || !n.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)) throw new IOException("sem Wi-Fi");
        HttpURLConnection h = (HttpURLConnection) new URL(p.endereco).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(30000);
        h.setRequestProperty("User-Agent", "Android");
        if (parte.length() > 0) h.setRequestProperty("Range", "bytes=" + parte.length() + "-");
        try {
            int r = h.getResponseCode();
            if (r != 200 && r != 206) throw new IOException("resposta " + r);
            passar(h.getInputStream(), parte, r == 206, andou);
        } finally { h.disconnect(); }
    }

    private static void passar(InputStream entra, File para, boolean continuar, Runnable andou) throws IOException {
        byte[] pedaco = new byte[1 << 20];
        try (OutputStream sai = new FileOutputStream(para, continuar)) {
            for (int n; (n = entra.read(pedaco)) > 0; ) { sai.write(pedaco, 0, n); andou.run(); }
        }
    }

    private static String digital(File f) throws IOException {
        byte[] pedaco = new byte[1 << 20];
        try (InputStream entra = new FileInputStream(f)) {
            MessageDigest conta = MessageDigest.getInstance("SHA-256");
            for (int n; (n = entra.read(pedaco)) > 0; ) conta.update(pedaco, 0, n);
            return String.format("%064x", new BigInteger(1, conta.digest()));
        } catch (NoSuchAlgorithmException e) { throw new IOException(e); } // todo Android tem
    }
}
