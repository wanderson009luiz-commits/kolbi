package br.kolbi.app;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.app.admin.SystemUpdatePolicy;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.UserManager;
import android.provider.Settings;
import android.util.Log;

/** O celular é do Kolbi: abre ao ligar, sem tela de bloqueio, sem barra, sem sair por engano. Só vale se ele for o dono do aparelho. */
final class Posse {
    private static final String LIVRE = "livre";

    private Posse() { }

    private static DevicePolicyManager regras(Context c) { return c.getSystemService(DevicePolicyManager.class); }
    private static ComponentName dono(Context c) { return new ComponentName(c, Dono.class); }

    static boolean noComando(Context c) { return regras(c).isDeviceOwnerApp(c.getPackageName()); }

    static boolean trancado(Context c) {
        return c.getSystemService(ActivityManager.class).getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
    }

    /** O dono pediu o celular de volta por um tempo: o Kolbi não se tranca até ser aberto pelo ícone. */
    static boolean livre(Context c) { return c.getSharedPreferences("posse", Context.MODE_PRIVATE).getBoolean(LIVRE, false); }
    static void livre(Context c, boolean v) { c.getSharedPreferences("posse", Context.MODE_PRIVATE).edit().putBoolean(LIVRE, v).apply(); }

    /** Cada regra vale sozinha: uma que o aparelho recuse não derruba as outras. */
    private static void tentar(String oque, Runnable r) {
        try { r.run(); } catch (RuntimeException e) { Log.w("kolbi", "posse: " + oque + ": " + e.getMessage()); }
    }

    static void assumir(Context c) {
        if (!noComando(c) || livre(c)) return;
        DevicePolicyManager d = regras(c);
        ComponentName eu = dono(c);
        String pacote = c.getPackageName();
        for (String p : new String[] {Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA}) {
            tentar(p, () -> d.setPermissionGrantState(eu, pacote, p, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED));
        }
        tentar("pacotes", () -> d.setLockTaskPackages(eu, new String[] {pacote, "com.android.settings"}));
        tentar("desligar", () -> d.setLockTaskFeatures(eu, DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS)); // o botão de desligar continua
        tentar("bloqueio", () -> d.setKeyguardDisabled(eu, true));
        tentar("barra", () -> d.setStatusBarDisabled(eu, true));
        tentar("avisos", () -> d.addUserRestriction(eu, UserManager.DISALLOW_SYSTEM_ERROR_DIALOGS)); // "o app X parou" não cobre os olhos dele
        tentar("acordado", () -> d.setGlobalSetting(eu, Settings.Global.STAY_ON_WHILE_PLUGGED_IN, "7"));
        tentar("inicio", () -> {
            IntentFilter f = new IntentFilter(Intent.ACTION_MAIN);
            f.addCategory(Intent.CATEGORY_HOME);
            f.addCategory(Intent.CATEGORY_DEFAULT);
            d.addPersistentPreferredActivity(eu, f, new ComponentName(c, Casa.class));
        });
        tentar("sistema", () -> d.setSystemUpdatePolicy(eu, SystemUpdatePolicy.createWindowedInstallPolicy(60, 240))); // 1 h às 4 h
    }

    /** @return true se falta trancar: vale tentar de novo daqui a pouco. */
    static boolean trancar(Activity a) {
        if (!noComando(a) || livre(a) || trancado(a)) return false;
        tentar("trancar", a::startLockTask);
        return true;
    }

    /** Solta a tela e as barras; o celular volta ao normal até o Kolbi ser aberto de novo pelo ícone. */
    static void soltar(Activity a) {
        livre(a, true);
        if (trancado(a)) tentar("destrancar", a::stopLockTask);
        if (!noComando(a)) return;
        DevicePolicyManager d = regras(a);
        ComponentName eu = dono(a);
        tentar("inicio", () -> d.clearPackagePersistentPreferredActivities(eu, a.getPackageName()));
        tentar("barra", () -> d.setStatusBarDisabled(eu, false));
        tentar("avisos", () -> d.clearUserRestriction(eu, UserManager.DISALLOW_SYSTEM_ERROR_DIALOGS));
        tentar("bloqueio", () -> d.setKeyguardDisabled(eu, false));
    }

    /** Deixa de ser dono do aparelho: depois disto o app pode ser desinstalado como qualquer outro. */
    @SuppressWarnings("deprecation") // é a única forma de desfazer sem formatar de novo
    static void devolver(Activity a) {
        soltar(a);
        if (noComando(a)) tentar("devolver", () -> regras(a).clearDeviceOwnerApp(a.getPackageName()));
    }
}
