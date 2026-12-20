package br.kolbi.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;
import android.os.SharedMemory;
import android.system.ErrnoException;
import android.util.Base64;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** O fio entre a página e a cabeça: leva os pedidos, traz as respostas e segura o que chegar enquanto ela ainda está ligando. */
final class Fio implements ServiceConnection {
    private final Context c;
    private final Consumer<JSONObject> aoContar;
    private final Messenger volta = new Messenger(new Handler(Looper.getMainLooper(), this::chegou));
    private final List<Bundle> esperando = new ArrayList<>();
    private Messenger cabeca;

    Fio(Context c, Consumer<JSONObject> aoContar) {
        this.c = c;
        this.aoContar = aoContar;
        c.bindService(new Intent(c, Cabeca.class), this, Context.BIND_AUTO_CREATE | Context.BIND_IMPORTANT);
    }

    void soltar() { c.unbindService(this); }

    /** @param pedido o que a página escreveu; o som sai do texto e vai à parte */
    synchronized void mandar(String pedido) {
        Bundle b = new Bundle();
        try {
            JSONObject p = new JSONObject(pedido);
            Object som = p.remove("som");
            if (som != null) porSom(b, Base64.decode((String) som, Base64.DEFAULT));
            b.putString("texto", p.toString());
        } catch (JSONException | ErrnoException | RuntimeException e) { Log.w("kolbi", "fio: " + e); return; }
        if (cabeca == null) esperando.add(b); else levar(cabeca, b, volta);
    }

    private boolean chegou(Message m) {
        try {
            JSONObject fato = new JSONObject(m.getData().getString("texto", "{}"));
            byte[] som = tirarSom(m.getData());
            if (som.length > 0) fato.put("som", Base64.encodeToString(som, Base64.NO_WRAP));
            aoContar.accept(fato);
        } catch (JSONException | ErrnoException e) { Log.w("kolbi", "fio: " + e); }
        return true;
    }

    @Override public synchronized void onServiceConnected(ComponentName n, IBinder b) {
        cabeca = new Messenger(b);
        mandar("{\"fazer\":\"situacao\"}"); // ligou agora, ou caiu e voltou: a página precisa saber como ela está
        for (Bundle e : esperando) levar(cabeca, e, volta);
        esperando.clear();
    }

    @Override public synchronized void onServiceDisconnected(ComponentName n) {
        cabeca = null;
        try { aoContar.accept(new JSONObject("{\"caiu\":true,\"situacao\":{\"tem\":false}}")); } catch (JSONException e) { /* texto fixo: não acontece */ }
    }

    // ---- as duas pontas usam isto

    static void levar(Messenger para, Bundle b, Messenger volta) {
        Message m = Message.obtain();
        m.replyTo = volta;
        m.setData(b);
        try { para.send(m); } catch (RemoteException e) { Log.w("kolbi", "fio: " + e); } finally { largarSom(b); }
    }

    /** Som passa do tamanho que uma mensagem aguenta: vai por memória dividida entre os dois processos. */
    static void porSom(Bundle b, byte[] som) throws ErrnoException {
        SharedMemory m = SharedMemory.create("som", som.length);
        ByteBuffer dentro = m.mapReadWrite();
        dentro.put(som);
        SharedMemory.unmap(dentro);
        b.putParcelable("som", m);
        b.putInt("bytes", som.length);
    }

    @SuppressWarnings("deprecation") // a forma nova pede Android 13
    static byte[] tirarSom(Bundle b) throws ErrnoException {
        byte[] som = new byte[b.getInt("bytes")];
        SharedMemory m = b.getParcelable("som");
        if (m == null) return som;
        try {
            ByteBuffer dentro = m.mapReadOnly();
            dentro.get(som);
            SharedMemory.unmap(dentro);
        } finally { m.close(); }
        return som;
    }

    /** Depois de mandar, quem mandou fecha a sua ponta. */
    @SuppressWarnings("deprecation")
    private static void largarSom(Bundle b) {
        SharedMemory m = b.getParcelable("som");
        if (m != null) m.close();
    }
}
