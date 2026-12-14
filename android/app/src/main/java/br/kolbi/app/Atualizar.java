package br.kolbi.app;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Versão nova do app: baixa da página de versões do Kolbi e instala por cima. O Android só aceita com a mesma assinatura. */
final class Atualizar {
    private static final String ULTIMA = "https://api.github.com/repos/wanderson009luiz-commits/kolbi/releases/latest";
    private static final String DE_ONDE = "https://github.com/wanderson009luiz-commits/kolbi/releases/download/";

    private Atualizar() { }

    /** @return o que aconteceu, para o painel mostrar. Chamar fora da linha da tela. */
    static String procurar(Context c) {
        try {
            JSONObject ultima = new JSONObject(new String(baixar(ULTIMA, 1 << 20), StandardCharsets.UTF_8));
            long nova = Long.parseLong(ultima.getString("tag_name").replace("app-", ""));
            PackageInfo eu = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            if (nova <= eu.getLongVersionCode()) return "já é a mais nova";
            String endereco = ultima.getJSONArray("assets").getJSONObject(0).getString("browser_download_url");
            if (!endereco.startsWith(DE_ONDE)) return "endereço estranho";
            instalar(c, baixar(endereco, 60 << 20));
            return "instalando a versão 1." + nova;
        } catch (IOException | JSONException | RuntimeException | PackageManager.NameNotFoundException e) {
            Log.w("kolbi", "atualizar: " + e);
            return "não deu: " + e.getClass().getSimpleName();
        }
    }

    private static byte[] baixar(String endereco, int maximo) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(endereco).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(30000);
        try (InputStream entra = h.getInputStream(); ByteArrayOutputStream sai = new ByteArrayOutputStream()) {
            byte[] pedaco = new byte[65536];
            for (int n; (n = entra.read(pedaco)) > 0; ) {
                sai.write(pedaco, 0, n);
                if (sai.size() > maximo) throw new IOException("grande demais");
            }
            return sai.toByteArray();
        } finally { h.disconnect(); }
    }

    private static void instalar(Context c, byte[] apk) throws IOException {
        PackageInstaller loja = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = loja.createSession(p);
        try (PackageInstaller.Session s = loja.openSession(id)) {
            try (OutputStream sai = s.openWrite("kolbi", 0, apk.length)) { sai.write(apk); s.fsync(sai); }
            int marcas = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, id, new Intent(c, Resultado.class), marcas).getIntentSender());
        }
    }

    /** Recebe a resposta do Android: instalado, recusado ou "confirme na tela". */
    public static final class Resultado extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            int situacao = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            Log.i("kolbi", "atualizar: situação " + situacao + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            if (situacao != PackageInstaller.STATUS_PENDING_USER_ACTION) return;
            Intent confirmar = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirmar != null) c.startActivity(confirmar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
    }
}
