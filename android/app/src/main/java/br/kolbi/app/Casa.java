package br.kolbi.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.Surface;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** A casa do Kolbi: a página dele em tela cheia, com microfone, câmera e som liberados. */
public final class Casa extends Activity implements SensorEventListener, Rosto.Ouvinte {
    private static final String ENDERECO = "https://wanderson009luiz-commits.github.io/kolbi/";
    private static final String SEM_INTERNET = "file:///android_asset/sem-internet.html";
    private static final String[] SENTIDOS = {Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA};
    private static final long TENTAR_MS = 10_000;
    private static final long ROTINA_MS = 10 * 60_000;
    private static final long TRANCAR_MS = 2000;
    private static WeakReference<Casa> aberta = new WeakReference<>(null);

    private final Handler relogio = new Handler(Looper.getMainLooper());
    private final Runnable tentarDeNovo = () -> abrir(null);
    private final Runnable trancar = this::trancar;
    private WebView web;
    private Rosto rosto;
    private Fio fio;
    private boolean seguindoRosto;
    private boolean semInternet;
    private boolean noCabo; // depuração USB ligada: aceita a página do computador, para testar versão não publicada
    private volatile float luz = -1;
    private volatile boolean temRede;
    private int diaDaFaxina;

    private final ConnectivityManager.NetworkCallback rede = new ConnectivityManager.NetworkCallback() {
        @Override public void onAvailable(Network n) { relogio.post(() -> { if (semInternet) abrir(null); }); }
        /** Wi-Fi ligado não é internet: só vale quando o Android conferiu que passa. */
        @Override public void onCapabilitiesChanged(Network n, NetworkCapabilities pode) { mudouRede(pode.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)); }
        @Override public void onLost(Network n) { mudouRede(false); }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        ficarSo();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowManager.LayoutParams janela = getWindow().getAttributes();
        janela.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
            ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setAttributes(janela);
        noCabo = Settings.Global.getInt(getContentResolver(), Settings.Global.ADB_ENABLED, 0) == 1;
        if (getIntent().hasCategory(Intent.CATEGORY_LAUNCHER)) Posse.livre(this, false);
        Posse.assumir(this);

        WebView.setWebContentsDebuggingEnabled(noCabo);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setOnLongClickListener(v -> true); // segurar o dedo não seleciona texto
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // ele fala sem ninguém tocar na tela
        s.setTextZoom(100);
        web.addJavascriptInterface(new Ponte(this), "KolbiNativo");
        web.setWebViewClient(new Navegacao());
        web.setWebChromeClient(new Permissoes());
        setContentView(web);

        rosto = new Rosto(this, this);
        fio = new Fio(this, fato -> contar("cabeca", fato));
        ConnectivityManager redes = getSystemService(ConnectivityManager.class);
        NetworkCapabilities agora = redes.getNetworkCapabilities(redes.getActiveNetwork());
        temRede = agora != null && agora.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        redes.registerDefaultNetworkCallback(rede);
        relogio.postDelayed(this::rotina, ROTINA_MS);
        if (faltaSentido()) requestPermissions(SENTIDOS, 1); else abrir(getIntent());
    }

    /** Aberto pelo ícone e depois posto como tela inicial, o Android abriria outra casa. Dois Kolbis gravariam a memória um por cima do outro: fica a mais nova. */
    private void ficarSo() {
        Casa outra = aberta.get();
        // uma casa já destruída divide a identidade com a que nasce no lugar dela: fechar a velha fecharia esta
        if (outra != null && !outra.isDestroyed()) outra.finishAndRemoveTask();
        aberta = new WeakReference<>(this);
    }

    private boolean faltaSentido() {
        for (String p : SENTIDOS) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return true;
        return false;
    }

    @Override public void onRequestPermissionsResult(int pedido, String[] quais, int[] respostas) { abrir(getIntent()); }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (i.hasCategory(Intent.CATEGORY_LAUNCHER)) { Posse.livre(this, false); Posse.assumir(this); }
        if (i.hasExtra("convite") || i.hasExtra("endereco")) abrir(i);
    }

    /** Abre a página. O convite (uma vez só) e o endereço de teste chegam pelo cabo. */
    private void abrir(Intent i) {
        relogio.removeCallbacks(tentarDeNovo);
        semInternet = false;
        String base = ENDERECO;
        String convite = null;
        if (i != null) {
            String teste = i.getStringExtra("endereco");
            if (noCabo && teste != null && teste.matches("http://localhost:\\d{2,5}/")) base = teste;
            convite = i.getStringExtra("convite");
            i.removeExtra("convite");
        }
        // O número na frente do convite obriga a página a abrir de novo: só trocar o que vem depois do # não recarrega.
        if (convite != null && convite.matches("[A-Za-z0-9_-]{20,100}")) base += "?c=" + System.currentTimeMillis() + "#convite=" + convite;
        web.loadUrl(base);
    }

    private boolean daCasa(Uri u) {
        if ("https".equals(u.getScheme()) && "wanderson009luiz-commits.github.io".equals(u.getHost())) return true;
        return noCabo && "http".equals(u.getScheme()) && "localhost".equals(u.getHost());
    }

    private final class Navegacao extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !daCasa(r.getUrl()); }

        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            Log.w("kolbi", "página: " + e.getDescription());
            semInternet = true;
            v.loadUrl(SEM_INTERNET);
            relogio.removeCallbacks(tentarDeNovo);
            relogio.postDelayed(tentarDeNovo, TENTAR_MS);
        }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.w("kolbi", "a página morreu; abrindo de novo");
            recreate();
            return true;
        }
    }

    private final class Permissoes extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest p) {
            List<String> pode = new ArrayList<>();
            for (String r : p.getResources()) {
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) || PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) pode.add(r);
            }
            if (daCasa(p.getOrigin()) && !pode.isEmpty()) p.grant(pode.toArray(new String[0])); else p.deny();
        }

        @Override public boolean onConsoleMessage(ConsoleMessage m) {
            Log.i("kolbi", "página " + m.messageLevel() + ": " + m.message());
            return true;
        }
    }

    /** Conta para a página uma coisa que aconteceu no celular. */
    private void contar(String tipo, Object... pares) {
        JSONObject fato = new JSONObject();
        try {
            for (int i = 0; i < pares.length; i += 2) fato.put((String) pares[i], pares[i + 1]);
        } catch (JSONException e) { return; } // número inválido: não conta
        contar(tipo, fato);
    }

    private void contar(String tipo, JSONObject fato) {
        try { fato.put("tipo", tipo); } catch (JSONException e) { return; } // nome fixo: não acontece
        runOnUiThread(() -> web.evaluateJavascript("window.kolbiAparelho && window.kolbiAparelho(" + fato + ")", null));
    }

    @Override public void viu(float x, float y, float tamanho) { contar("rosto", "x", x, "y", y, "tamanho", tamanho); }

    private void mudouRede(boolean tem) {
        if (tem == temRede) return;
        temRede = tem;
        contar("rede", "tem", tem);
    }

    boolean temRede() { return temRede; }

    void cabeca(String pedido) { fio.mandar(pedido); }

    void atualizar() { new Thread(() -> contar("atualizacao", "resultado", Atualizar.procurar(this))).start(); }

    @SuppressWarnings("deprecation") // a forma nova pede Android 11
    @Override public int giroDaTela() {
        switch (getWindowManager().getDefaultDisplay().getRotation()) {
            case Surface.ROTATION_90: return 90;
            case Surface.ROTATION_180: return 180;
            case Surface.ROTATION_270: return 270;
            default: return 0;
        }
    }

    void seguirRosto(boolean ligar) { seguindoRosto = ligar; if (ligar) rosto.ligar(); else rosto.desligar(); }

    void brilho(float nivel) {
        WindowManager.LayoutParams a = getWindow().getAttributes();
        a.screenBrightness = nivel < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(0.01f, Math.min(1f, nivel));
        getWindow().setAttributes(a);
    }

    void sair() {
        Posse.soltar(this);
        Intent inicio = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(Intent.createChooser(inicio, "Voltar para"));
    }

    String versao() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return "?"; }
    }

    /** Claridade em lux; -1 enquanto o sensor não falou. */
    float luz() { return luz; }

    /** De madrugada a página recomeça do zero (dias ligada sem parar acumulam sujeira) e o app procura versão nova. */
    private void rotina() {
        Calendar agora = Calendar.getInstance();
        int dia = agora.get(Calendar.DAY_OF_YEAR);
        if (agora.get(Calendar.HOUR_OF_DAY) == 4 && dia != diaDaFaxina) {
            diaDaFaxina = dia;
            web.reload();
            if (Posse.noComando(this)) atualizar(); // sem ser dono do aparelho, o Android pediria confirmação na tela
        }
        relogio.postDelayed(this::rotina, ROTINA_MS);
    }

    @SuppressWarnings("deprecation") // abaixo do Android 11 só existe a forma antiga
    private void telaCheia() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean tem) { super.onWindowFocusChanged(tem); if (tem) telaCheia(); }

    /** Logo ao abrir, o Android ainda pode recusar: insiste até trancar. */
    private void trancar() {
        relogio.removeCallbacks(trancar);
        if (Posse.trancar(this)) relogio.postDelayed(trancar, TRANCAR_MS);
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        telaCheia();
        trancar();
        if (seguindoRosto) rosto.ligar();
        SensorManager sensores = getSystemService(SensorManager.class);
        Sensor claridade = sensores.getDefaultSensor(Sensor.TYPE_LIGHT);
        if (claridade != null) sensores.registerListener(this, claridade, SensorManager.SENSOR_DELAY_NORMAL);
    }

    @Override protected void onPause() {
        super.onPause();
        web.onPause();
        relogio.removeCallbacks(trancar);
        rosto.desligar();
        getSystemService(SensorManager.class).unregisterListener(this);
    }

    @Override protected void onDestroy() {
        relogio.removeCallbacksAndMessages(null);
        getSystemService(ConnectivityManager.class).unregisterNetworkCallback(rede);
        rosto.acabar();
        fio.soltar();
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @SuppressLint({"GestureBackNavigation", "MissingSuperCall"})
    @Override public void onBackPressed() { /* o gesto de voltar não fecha o Kolbi */ }

    @Override public void onSensorChanged(SensorEvent e) { luz = e.values[0]; }
    @Override public void onAccuracyChanged(Sensor s, int precisao) { }
}
