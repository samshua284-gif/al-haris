package com.hilalsameer.guardian;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.telephony.PhoneStateListener;
import android.telephony.ServiceState;
import android.telephony.TelephonyManager;
import android.content.res.AssetFileDescriptor;
import android.media.MediaPlayer;

/** The tireless watcher: keeps location warm, catches the first signal, looses the bow. */
public class WatchService extends Service {
    private Handler h = new Handler(Looper.getMainLooper());
    private LocationManager lm;
    private MediaPlayer salPlayer;
    private boolean wasNoService = false;
    /* 1.179: a signal the accuracy gate refused (fix coarser than 300 m)
       stays pending — retried on later ticks while the service lasts, so
       the pin is planted by the first good fix instead of being lost. */
    private boolean whisperPending = false;
    private long whisperPendingSince = 0;
    /* 1.209: a NEW_CELL discovery whose log entry the accuracy gate
       refused stays pending like a signal — retried on later ticks so
       the pin is planted by the first good fix, never a guessed one.
       1.218: the pending slot now carries the WHOLE discovery event
       (kind, fingerprint, technology, dBm, event time) for BOTH event
       kinds — a signal return is logged from the same sample as its
       alert, and a gate refusal keeps that sample pending instead of
       letting a generic re-sample stand in for the event. */
    private String discoveryPendingKind = null;
    private String discoveryPendingFp = null;
    private String discoveryPendingTech = null;
    private int discoveryPendingDbm = 0;
    private boolean discoveryPendingHasDbm = false;
    private long discoveryPendingAt = 0;
    private long discoveryPendingSince = 0;
    /* 1.216: the discovery alert is event-driven — a service-state
       listener (registered in onCreate) posts discoveryTick() the
       moment the radio reports a change, instead of the alert waiting
       for the next 8 s / 30 s poll. The poll stays as backstop. */
    private android.telephony.TelephonyCallback discoveryCb;
    private PhoneStateListener discoveryPsl;
    private final Runnable discoveryTickTask = new Runnable() {
        @Override public void run() { discoveryTick(); }
    };
    /* 1.216: identity deferral. When service returns but the serving
       cell's identity is not yet decision-grade, the decision is
       deferred ONCE by 3 s (see discoveryTick) — at most one deferral
       may be pending, and only for the return currently observed. */
    private boolean discoveryDeferPending = false;
    private final Runnable discoveryDeferredTick = new Runnable() {
        @Override public void run() {
            discoveryDeferPending = false;
            discoveryTick(true);
        }
    };

    private final LocationListener locListener = new LocationListener() {
        @Override public void onLocationChanged(Location l) { G.saveFix(WatchService.this, l); }
        @Override public void onStatusChanged(String p, int s, Bundle e) {}
        @Override public void onProviderEnabled(String p) {}
        @Override public void onProviderDisabled(String p) {}
    };

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            boolean armed = G.armed(WatchService.this);
            boolean svc = G.hasService(WatchService.this);
            if (svc && (wasNoService || whisperPending)) {
                if (G.logWhisper(WatchService.this, "إشارة")) { whisperPending = false; }
                else {
                    if (!whisperPending) whisperPendingSince = System.currentTimeMillis();
                    whisperPending = System.currentTimeMillis() - whisperPendingSince < 900000L;
                }
            }
            if (!svc) { wasNoService = true; whisperPending = false; } else wasNoService = false;
            discoveryTick();
            // 1.204: no tryFire here — under Hilal's reopened SOS spec
            // (one message, at the press only, never automatically)
            // nothing in the app sends without a press; the watcher
            // only watches, logs signals and minds the salawat.
            updateNotification();
            h.postDelayed(this, armed ? 8000 : 30000);
        }
    };

    /* 1.209: background first-signal / new-cell discovery. The pure
       state machine (DiscoveryLogic) is fed the radio's own state plus
       the serving cell's fingerprint; its state and the known-cell set
       persist in prefs so a service restart invents no transition. */
    private DiscoveryLogic loadLogic() {
        java.util.Set<String> known = new java.util.HashSet<>(
            G.p(this).getStringSet("discovery_known", new java.util.HashSet<String>()));
        return new DiscoveryLogic(known,
            G.p(this).getBoolean("disc_in", false),
            G.p(this).getBoolean("disc_out", false));
    }
    private void saveLogic(DiscoveryLogic dl) {
        G.p(this).edit()
            .putStringSet("discovery_known", new java.util.HashSet<>(dl.known()))
            .putBoolean("disc_in", dl.inStretch())
            .putBoolean("disc_out", dl.sawOutage())
            .apply();
    }

    private void discoveryTick() { discoveryTick(false); }

    /* deferredDecision=true marks the single confirmation pass after
       an identity deferral: it decides with whatever identity exists
       by then and may not defer again. */
    private void discoveryTick(boolean deferredDecision) {
        try {
            DiscoveryLogic.State st = G.serviceStateKind(this);
            DiscoveryLogic dl = loadLogic();
            if (!G.discoveryOn(this)) { cancelDiscoveryDeferral(); dl.prime(st); saveLogic(dl); return; }
            G.Serving sv = st == DiscoveryLogic.State.IN_SERVICE ? G.servingCell(this) : null;
            if (st != DiscoveryLogic.State.IN_SERVICE) {
                // Service is (still) away: a pending deferral is moot —
                // cancel it and let the machine record the outage below.
                cancelDiscoveryDeferral();
            } else if (!deferredDecision && dl.sawOutage() && !dl.inStretch()
                    && (sv == null || !sv.identityValid || sv.fingerprint == null)) {
                // 1.216: a fresh return, but the serving identity is
                // not decision-grade yet (the radio often reports
                // service a moment before the cell identity is
                // readable). Deciding now would misreport a brand-new
                // cell as a plain return and lose it, so the decision
                // waits ONE 3 s beat for a confirmation read; nothing
                // is persisted meanwhile, so the machine keeps holding
                // the armed outage. If a deferral is already pending
                // for this same return, stand down — it will decide.
                if (!discoveryDeferPending) {
                    discoveryDeferPending = true;
                    h.postDelayed(discoveryDeferredTick, 3000);
                }
                return;
            } else {
                // A decision is made below, so any pending
                // confirmation for this return is moot.
                cancelDiscoveryDeferral();
            }
            DiscoveryLogic.Event ev = dl.tick(st,
                sv != null ? sv.fingerprint : null, sv != null && sv.identityValid);
            saveLogic(dl);
            if (st == DiscoveryLogic.State.IN_SERVICE && discoveryPendingKind != null) plantPendingDiscovery();
            if (ev == DiscoveryLogic.Event.SIGNAL_RETURN) {
                alertDiscovery(false, sv);
                /* 1.218: the return is LOGGED from the same sample
                   that produced the alert — before 1.218 this branch
                   wrote nothing, and the log's nearest entry was a
                   legacy generic re-sample that disagreed with the
                   alert (field report 2026-11-29 13:08). */
                discoveryPendingKind = "إشارة";
                discoveryPendingFp = sv != null ? sv.fingerprint : null;
                discoveryPendingTech = sv != null ? sv.tech : null;
                discoveryPendingDbm = sv != null ? sv.dbm : 0;
                discoveryPendingHasDbm = sv != null && sv.hasDbm;
                discoveryPendingAt = System.currentTimeMillis();
                discoveryPendingSince = discoveryPendingAt;
                plantPendingDiscovery();
            } else if (ev == DiscoveryLogic.Event.NEW_CELL && sv != null) {
                alertDiscovery(true, sv);
                discoveryPendingKind = "خلية جديدة";
                discoveryPendingFp = sv.fingerprint;
                discoveryPendingTech = sv.tech;
                discoveryPendingDbm = sv.dbm;
                discoveryPendingHasDbm = sv.hasDbm;
                discoveryPendingAt = System.currentTimeMillis();
                discoveryPendingSince = discoveryPendingAt;
                plantPendingDiscovery();
            }
        } catch (Exception ignored) {}
    }

    private void cancelDiscoveryDeferral() {
        if (discoveryDeferPending) {
            discoveryDeferPending = false;
            h.removeCallbacks(discoveryDeferredTick);
        }
    }

    /* 1.216: service-state listener — the event-driven trigger for
       discoveryTick. API 31+ uses TelephonyCallback (the idiom G's
       FreshCb/LiveCb established); older APIs use PhoneStateListener.
       The callback is only a doorbell: the tick itself is posted to
       the service's main-looper Handler, so every discoveryTick —
       from listener, poll or deferral — executes on the main thread,
       serialized; together with the state machine's one-event-per-
       stretch rule, listener + poll can never double-fire. */
    private class DiscoveryCb extends android.telephony.TelephonyCallback
            implements android.telephony.TelephonyCallback.ServiceStateListener {
        @Override public void onServiceStateChanged(ServiceState ss) {
            h.post(discoveryTickTask);
        }
    }

    private void registerDiscoveryListener() {
        try {
            TelephonyManager tm = (TelephonyManager) getSystemService(TELEPHONY_SERVICE);
            if (tm == null) return;
            if (Build.VERSION.SDK_INT >= 31) {
                discoveryCb = new DiscoveryCb();
                tm.registerTelephonyCallback(getMainExecutor(), discoveryCb);
            } else {
                discoveryPsl = new PhoneStateListener() {
                    @Override public void onServiceStateChanged(ServiceState ss) {
                        h.post(discoveryTickTask);
                    }
                };
                tm.listen(discoveryPsl, PhoneStateListener.LISTEN_SERVICE_STATE);
            }
        } catch (Exception ignored) {}
    }

    private void unregisterDiscoveryListener() {
        try {
            TelephonyManager tm = (TelephonyManager) getSystemService(TELEPHONY_SERVICE);
            if (tm == null) return;
            if (Build.VERSION.SDK_INT >= 31) {
                if (discoveryCb != null) {
                    tm.unregisterTelephonyCallback(discoveryCb);
                    discoveryCb = null;
                }
            } else if (discoveryPsl != null) {
                tm.listen(discoveryPsl, PhoneStateListener.LISTEN_NONE);
                discoveryPsl = null;
            }
        } catch (Exception ignored) {}
    }

    private void plantPendingDiscovery() {
        int r = G.logDiscoveryEvent(this, discoveryPendingKind, discoveryPendingFp,
            discoveryPendingTech, discoveryPendingDbm, discoveryPendingHasDbm, discoveryPendingAt);
        if (r == 0 || r == 1) { clearDiscoveryPending(); }
        else if (System.currentTimeMillis() - discoveryPendingSince > 900000L) {
            clearDiscoveryPending();
        }
    }

    private void clearDiscoveryPending() {
        discoveryPendingKind = null;
        discoveryPendingFp = null;
        discoveryPendingTech = null;
        discoveryPendingDbm = 0;
        discoveryPendingHasDbm = false;
        discoveryPendingAt = 0;
    }

    /* The pocket alert: vibration + a high-importance notification on
       its own channel, so it lands with the UI closed. Text names the
       camped technology and its own dBm when the phone reports them —
       absent readings are simply not claimed. */
    private void alertDiscovery(boolean newCell, G.Serving sv) {
        try {
            String detail = "";
            if (sv != null && sv.tech != null && !sv.tech.isEmpty()) {
                /* 1.218: the alert names the technology with the log's
                   generation label (G.netLabel) — one event, one name
                   in the alert and in the signal map alike. */
                String lab = G.netLabel(sv.tech);
                if (lab.isEmpty()) lab = sv.tech;
                detail = " — " + lab + (sv.hasDbm ? " " + sv.dbm + " dBm" : "");
            }
            String text = en()
                ? (newCell ? "📶 New cell discovered!" : "📶 Signal is back") + detail
                : (newCell ? "📶 خلية جديدة!" : "📶 عادت الإشارة") + detail;
            try {
                android.os.Vibrator v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v != null) v.vibrate(android.os.VibrationEffect.createWaveform(
                    new long[]{0, 300, 120, 300, 120, 600}, -1));
            } catch (Exception ignored) {}
            // 1.335: return into the standing task/activity, never a
            // fresh instance stacked over it (that read as a Recents
            // removal and hid the pin — Hilal's home-screen case).
            PendingIntent pi = PendingIntent.getActivity(this, 9,
                new Intent(this, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP
                        | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE);
            Notification n = new Notification.Builder(this, "discovery3")
                .setContentTitle(en() ? "The Guardian" : "الحارس")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_menu_mylocation)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setVibrate(new long[]{0, 300, 120, 300, 120, 600})
                .build();
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.notify(1009, n);
        } catch (Exception ignored) {}
    }

    /* Salawat (1.97): 60 s heartbeat; plays the chosen clip when the
       configured interval (5/10/15/30 min) has elapsed and the UI is away.
       UI presence is freshness-checked, so a killed app can never mute
       the watcher forever. */
    private final Runnable salawatTick = new Runnable() {
        @Override public void run() {
            try {
                if (G.salawatOn(WatchService.this) && !G.uiAliveFresh(WatchService.this)) {
                    long now = System.currentTimeMillis();
                    if (now - G.salawatLast(WatchService.this) >= G.salawatMin(WatchService.this) * 60000L) {
                        G.setSalawatLast(WatchService.this, now);
                        playSalawat();
                    }
                }
            } catch (Exception ignored) {}
            h.postDelayed(this, 60000);
        }
    };

    private void playSalawat() {
        try {
            if (salPlayer != null) { salPlayer.release(); salPlayer = null; }
            AssetFileDescriptor afd = getAssets().openFd("www/salawat2.mp3");
            final MediaPlayer mp = new MediaPlayer();
            salPlayer = mp;
            mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            mp.setOnCompletionListener(m -> {
                try { m.release(); } catch (Exception ignored) {}
                if (salPlayer == m) salPlayer = null;
            });
            mp.prepare();
            mp.start();
        } catch (Exception ignored) {}
    }

    @Override public void onCreate() {
        super.onCreate();
        G.cancelSalawatAlarm(this);
        h.postDelayed(salawatTick, 60000);
        createChannel();
        startForeground(7, buildNotification(en() ? "The Guardian is watching" : "الحارس يراقب"));
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        try {
            lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 30000, 10, locListener, Looper.getMainLooper());
        } catch (Exception ignored) {}
        try {
            lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 60000, 25, locListener, Looper.getMainLooper());
        } catch (Exception ignored) {}
        try {
            TelephonyManager tm = (TelephonyManager) getSystemService(TELEPHONY_SERVICE);
            tm.listen(new PhoneStateListener() {
                @Override public void onServiceStateChanged(ServiceState ss) {
                    if (ss != null && ss.getState() == ServiceState.STATE_IN_SERVICE) {
                        G.logWhisper(WatchService.this, "إشارة");
                        // 1.204: the signal is logged, never fired —
                        // sends happen only at a button press.
                    }
                }
            }, PhoneStateListener.LISTEN_SERVICE_STATE);
        } catch (Exception ignored) {}
        registerDiscoveryListener();
        h.post(tick);
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(new NotificationChannel(
                "guard", "الحارس", NotificationManager.IMPORTANCE_LOW));
            // 1.209: discovery alerts get their own audible channel.
            // 1.213: that channel never set a sound, so it played the
            // short faint default tone (field report: «صوت الاشعار خفيفه
            // جدأ»). Notification channels are immutable once created,
            // so the loud configuration ships on a NEW id ("discovery2")
            // and the orphaned quiet channel is deleted.
            // 1.214: the alarm-stream tone was judged annoying in the
            // field («الاشعار مزعج») — Hilal ordered a tone lasting
            // exactly 5 seconds. "discovery3" therefore carries the
            // bundled chime (res/raw/disc_tone.wav, exactly 5.000 s)
            // on the notification stream, and both earlier channels
            // are deleted.
            try { nm.deleteNotificationChannel("discovery"); } catch (Exception ignored) {}
            try { nm.deleteNotificationChannel("discovery2"); } catch (Exception ignored) {}
            try {
                NotificationChannel disc = new NotificationChannel(
                    "discovery3", en() ? "Signal discovery" : "اكتشاف الإشارة",
                    NotificationManager.IMPORTANCE_HIGH);
                disc.enableVibration(true);
                disc.setVibrationPattern(new long[]{0, 300, 120, 300, 120, 600});
                android.net.Uri snd = android.net.Uri.parse(
                    "android.resource://" + getPackageName() + "/" + R.raw.disc_tone);
                android.media.AudioAttributes aa = new android.media.AudioAttributes.Builder()
                    .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                disc.setSound(snd, aa);
                nm.createNotificationChannel(disc);
            } catch (Exception ignored) {}
        }
    }

    /* 1.138: the persistent notification follows the UI language. */
    private boolean en() {
        try { return "en".equals(G.p(this).getString("uiLang", "ar")); }
        catch (Exception e) { return false; }
    }

    private Notification buildNotification(String text) {
        // 1.335: same standing-task return as the discovery alert.
        PendingIntent pi = PendingIntent.getActivity(this, 0,
            new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "guard")
            .setContentTitle(en() ? "The Guardian" : "الحارس")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentIntent(pi)
            .build();
    }

    private void updateNotification() {
        String t;
        boolean en = en();
        if (G.armed(this) && !G.delivered(this)) t = en ? "SOS armed — watching the signal" : "الاستغاثة مُسلَّحة — أراقب الإشارة";
        else if (G.armed(this) && G.delivered(this)) t = en ? "The SOS message arrived ✓" : "وصلت رسالة الاستغاثة ✓";
        else if (G.safePending(this)) t = en ? "The I-am-fine message is waiting for signal" : "رسالة الطمأنة تنتظر إشارة";
        else t = en ? "The Guardian is watching" : "الحارس يراقب";
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.notify(7, buildNotification(t));
    }

    @Override public int onStartCommand(Intent i, int flags, int id) { return START_STICKY; }

    /* 1.111: swiping the app away from Recents stops the background watch
       too (Hilal's order) — unless an SOS state needs the watcher, which
       outranks tidiness. The salawat hands over to alarm mode so it still
       arrives with no permanent background presence. Pressing Home or
       locking the screen does NOT fire this: the watch stays, as before.
       1.214: background signal discovery (1.209) joins the keep-alive
       reasons — the discovery alert must be able to arrive exactly when
       the app has been swiped away (field report 2026-11-29: the alert
       only arrived while the app was still in Recents). With the
       discovery toggle OFF, the 1.111 behavior is fully preserved:
       swipe-away still stops the watch unless SOS state needs it.
       1.219: the salawat alarm is armed on EVERY swipe, whatever the
       keep-alive outcome — since 1.214 the watcher usually survives a
       swipe, and when the system later kills the swiped process silently
       (no callbacks) an unarmed alarm leaves nothing behind and the
       salawat never sounds (field report 2026-11-29). Alarm and watcher
       arbitrate through the shared salawatLast stamp, the watcher cancels
       the alarm when it (re)starts, and the UI cancels it on resume, so
       the two never run as parallel chains. */
    @Override public void onTaskRemoved(Intent rootIntent) {
        // 1.332: this swipe-away is the only event that closes the
        // pin task; backgrounding/Home/lock never reach here. Record
        // it synchronously before any stopSelf below, so the next
        // open hides the pin even if the process is killed at once.
        G.setPinTaskOpen(this, false);
        if (G.salawatOn(this)) G.scheduleSalawatAlarm(this);
        if (!G.armed(this) && !G.safePending(this) && !G.discoveryOn(this)) {
            stopForeground(true);
            stopSelf();
        }
        super.onTaskRemoved(rootIntent);
    }
    @Override public void onDestroy() {
        unregisterDiscoveryListener();
        h.removeCallbacks(tick);
        h.removeCallbacks(salawatTick);
        h.removeCallbacks(discoveryDeferredTick);
        h.removeCallbacks(discoveryTickTask);
        discoveryDeferPending = false;
        if (salPlayer != null) { try { salPlayer.release(); } catch (Exception ignored) {} salPlayer = null; }
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
