package br.kolbi.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Quando o app é atualizado, o Android o fecha e nem sempre abre de novo: o dono do aparelho volta por conta própria. */
public final class Voltar extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (!Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction()) || !Posse.noComando(c) || Posse.livre(c)) return;
        c.startActivity(new Intent(c, Casa.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
}
