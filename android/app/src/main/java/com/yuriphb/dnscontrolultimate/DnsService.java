package com.yuriphb.dnscontrolultimate;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.content.Context;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.SocketTimeoutException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Servidor DNS UDP LAN sob demanda, na porta 5300 (sem root).
 * A porta 53 do roteador requer redirecionamento/proxy externo.
 */
public final class DnsService extends Service {
    public static final String ACTION_START = "com.yuriphb.dnscontrolultimate.START_DNS";
    public static final String ACTION_STOP = "com.yuriphb.dnscontrolultimate.STOP_DNS";
    public static final int PORT = 5300;
    private static final String CHANNEL = "dns_server";
    private volatile boolean running;
    private DatagramSocket listener;
    private Thread worker;
    private ThreadPoolExecutor pool;

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        if (ACTION_STOP.equals(intent.getAction())) {
            stopServer();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!ACTION_START.equals(intent.getAction())) return START_NOT_STICKY;
        if (running) return START_NOT_STICKY;
        showNotification();
        running = true;
        pool = new ThreadPoolExecutor(2, 4, 30, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(32), new ThreadPoolExecutor.DiscardPolicy());
        worker = new Thread(this::listen, "dcu-android-dns");
        worker.start();
        return START_NOT_STICKY;
    }

    private void showNotification() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL,
                    "Servidor DNS Control", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent action = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Notification notice = builder.setContentTitle("DNS Control Ultimate")
                .setContentText("Servidor DNS LAN ativo na porta " + PORT)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentIntent(action).setOngoing(true).build();
        startForeground(17, notice);
    }

    private void listen() {
        try (DatagramSocket socket = new DatagramSocket(null)) {
            socket.setReuseAddress(false);
            socket.bind(new InetSocketAddress("0.0.0.0", PORT));
            listener = socket;
            while (running) {
                DatagramPacket incoming = new DatagramPacket(new byte[4096], 4096);
                try {
                    socket.receive(incoming);
                    InetAddress client = incoming.getAddress();
                    if (client == null || !(client.isSiteLocalAddress() ||
                            client.isLoopbackAddress())) continue;
                    byte[] data = Arrays.copyOf(incoming.getData(), incoming.getLength());
                    int port = incoming.getPort();
                    pool.execute(() -> handle(client, port, data));
                } catch (java.net.SocketException e) {
                    if (!running) break;
                }
            }
        } catch (Exception e) {
            android.util.Log.e("DnsControl", "DNS LAN indisponivel", e);
        } finally {
            listener = null;
            running = false;
            stopSelf();
        }
    }

    private void handle(InetAddress client, int port, byte[] query) {
        try {
            DnsQuestion parsed = parseQuestion(query);
            if (parsed == null) return;
            byte[] response = isBlocked(parsed.name) ? errorResponse(query, parsed.end, 3)
                    : upstreamResponse(query);
            if (response == null) response = errorResponse(query, parsed.end, 2);
            DatagramSocket active = listener;
            if (active != null && !active.isClosed() && response != null)
                active.send(new DatagramPacket(response, response.length, client, port));
        } catch (Exception ignored) { }
    }

    private boolean isBlocked(String domain) {
        String csv = getSharedPreferences("dns", MODE_PRIVATE).getString(
                "blocked", "doubleclick.net,googlesyndication.com");
        Set<String> blocked = new HashSet<>();
        for (String raw : csv.split(",")) {
            String normalized = raw.trim().toLowerCase(Locale.ROOT);
            if (normalized.length() >= 3 && normalized.length() <= 253)
                blocked.add(normalized);
        }
        for (String base : blocked)
            if (domain.equals(base) || domain.endsWith("." + base)) return true;
        return false;
    }

    static final class DnsQuestion {
        final String name;
        final int end;
        DnsQuestion(String name, int end) { this.name = name; this.end = end; }
    }

    static DnsQuestion parseQuestion(byte[] query) {
        if (query == null || query.length < 17 || (query[2] & 0x80) != 0
                || (query[4] & 255) != 0 || (query[5] & 255) != 1)
            return null;
        int cursor = 12;
        StringBuilder name = new StringBuilder();
        int pieces = 0;
        while (cursor < query.length) {
            int length = query[cursor++] & 255;
            if (length == 0) break;
            if (length > 63 || length > query.length - cursor || ++pieces > 40)
                return null;
            if (name.length() > 0) name.append('.');
            for (int i=0; i<length; i++) {
                int ch = query[cursor+i] & 255;
                if (!((ch>='a' && ch<='z') || (ch>='A' && ch<='Z') ||
                        (ch>='0' && ch<='9') || ch=='-' || ch=='_')) return null;
                name.append((char)ch);
            }
            cursor += length;
        }
        if (name.length()==0 || name.length()>253 || cursor+4>query.length)
            return null;
        return new DnsQuestion(name.toString().toLowerCase(Locale.ROOT), cursor+4);
    }

    static byte[] errorResponse(byte[] request, int end, int code) {
        if (end > request.length || end < 17) return null;
        byte[] result = Arrays.copyOf(request, end);
        result[2] = (byte)(0x80 | (request[2] & 1));
        result[3] = (byte)(0x80 | code);
        result[6]=result[7]=result[8]=result[9]=result[10]=result[11]=0;
        return result;
    }

    private byte[] upstreamResponse(byte[] query) {
        try (DatagramSocket upstream = new DatagramSocket()) {
            upstream.connect(InetAddress.getByName("1.1.1.1"), 53);
            upstream.setSoTimeout(2000);
            upstream.send(new DatagramPacket(query, query.length));
            DatagramPacket response = new DatagramPacket(new byte[4096],4096);
            upstream.receive(response);
            byte[] reply = Arrays.copyOf(response.getData(), response.getLength());
            return reply.length >= 12 && reply[0] == query[0] && reply[1] == query[1]
                    ? reply : null;
        } catch (Exception e) { return null; }
    }

    private void stopServer() {
        running = false;
        if (listener != null) listener.close();
        if (pool != null) pool.shutdownNow();
        stopForeground(true);
    }

    @Override public void onDestroy() {
        stopServer();
        super.onDestroy();
    }
}
