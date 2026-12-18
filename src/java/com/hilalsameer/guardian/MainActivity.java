package com.hilalsameer.guardian;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Surface;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    /* 1.281 (Hilal's order — faster pack downloads, same tiles byte for
       byte): ten parallel tile fetches need ten pooled keep-alive
       connections per host, not the runtime's default five idle ones.
       Set at class load, before any HttpURLConnection exists in this
       process, so the pool is born with the larger size. */
    static {
        System.setProperty("http.keepAlive", "true");
        System.setProperty("http.maxConnections", "10");
    }

    /* 1.138: UI language for the native JS-dialog buttons. */
    boolean uiEn() {
        try { return "en".equals(G.p(this).getString("uiLang", "ar")); }
        catch (Exception e) { return false; }
    }

    private WebView web;
    /* 1.332: whether the pin task was already open when this activity
       was created (background/Recents return or recreation), captured
       before this creation records it open again. Consumed once by
       the page; a page reload in this same activity counts as open. */
    private boolean pinTaskWasOpen = true;
    private boolean pinTaskStateConsumed = false;
    /* 1.337: set once this process has created MainActivity. A later
       creation in the SAME process (return from the home screen while
       the task stayed in the active apps, activity recreation) keeps
       the pin; after removal from the active apps the process is gone
       or the record below was closed by the removal itself. */
    private static boolean pinProcessSeen = false;
    private LocationManager lm;
    private Ringtone alarm;
    private boolean alarmOn = false;

    private final LocationListener uiLoc = new LocationListener() {
        @Override public void onLocationChanged(Location l) {
            G.saveFix(MainActivity.this, l);
            /* 1.181: push THIS fix, not the cached one. Since 1.179
               saveFix keeps the BEST fix for the signal/record cache
               and refuses merely-newer ones — but pushLoc() read that
               same cache, so while walking, every live fix with
               slightly worse accuracy than the cached best was
               swallowed and the return-distance counter froze (the
               owner's field report: stuck at 30/20 m, neither falling
               nor rising). The cache keeps its gate for records; the
               live feed now carries the fix that just arrived. */
            pushLoc(l);
        }
        @Override public void onStatusChanged(String p, int s, Bundle e) {}
        @Override public void onProviderEnabled(String p) {}
        @Override public void onProviderDisabled(String p) {}
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        // 1.332: capture the previous task state before marking this
        // task open. False means WatchService saw the task removed
        // from Recents; true means it stayed active in the background.
        // 1.334 (Hilal's screenshot: after closing from the active
        // apps and reopening, the pin stayed on the map): the record
        // alone is not enough — onTaskRemoved only fires while
        // WatchService is running, so a swipe with the service stopped
        // left the record open and the pin standing in every mode.
        // A task removed from Recents starts fresh with a null bundle,
        // so 1.334 also required the saved bundle.
        // 1.335 (Hilal: hiding after removal from the active apps now
        // succeeds in every mode, but KEEPING the pin and its guidance
        // failed when he swiped the app closed to the home screen
        // while its task stayed in the active apps): the null bundle
        // alone is not proof of removal either — returning from the
        // home screen can create a fresh instance over the still-
        // active task (standard launchMode; now singleTask), and a
        // background process kill can discard the saved bundle while
        // the task record stays in Recents. Both still run in the
        // SAME task: not the task root, or the same task id as last
        // time. A removed task relaunches as a NEW task (new id,
        // root, null bundle) and still hides the pin in every mode.
        // 1.336 (Hilal, again, all three modes: keeping the pin and
        // its guidance on closing to the home screen still failed,
        // while hiding after removal from the active apps succeeded):
        // the bundle/task-id conditions above still read a home-screen
        // return as a removal on his phone — a relaunched task need
        // not keep its id or its saved bundle, so every such return
        // hid the pin in saved/return/journey alike. The decision is
        // now the EVENT alone: the pin and its guidance stand unless
        // WatchService.onTaskRemoved recorded the task being removed
        // from the active apps. To make that event reliable, the
        // watcher is (re)started on every resume and pause below, so
        // it is always running to receive the removal; closing to the
        // home screen, locking, process death and relaunch never
        // close the record.
        // 1.337 (Hilal's video: Close-all from the active apps, then
        // the pin and its guidance STILL stood — the وضع was reversed):
        // onTaskRemoved alone did not record that removal on his phone
        // (service not running / Close-all kills without the callback),
        // so event-alone could keep but never hide. Now every removal
        // path closes the record — WatchService.onTaskRemoved AND
        // MainActivity.onDestroy with isFinishing (below) — and a fresh
        // creation keeps the pin only on positive proof the task stayed
        // active: same process, saved bundle, not task root, or the
        // same recorded task id. Closing to the home screen gives that
        // proof (same process/task, guidance re-armed in the page);
        // removal from the active apps gives none of it (record closed,
        // new task, null bundle, new process), so the pin and its
        // guidance hide in saved/return/journey alike.
        // 1.338 (Hilal: hiding after removal from the active apps now
        // succeeds, but keeping the pin + guidance after closing to
        // the home screen still fails, all three modes): 1.337's
        // positive-proof conditions still read some home-screen
        // returns as removals on his phone (activity finished by
        // Back, process/activity recreated with a null bundle and a
        // new task id while the task stayed in the active apps).
        // The decision is the recorded EVENT alone again, as in
        // 1.336 — which kept correctly — but removal recording is
        // now the proven 1.337 pair (onTaskRemoved AND onDestroy
        // isFinishing), and Back no longer finishes the activity
        // (onBackPressed below moves the task to the back, exactly
        // closing to the home screen with the task active), so
        // isFinishing can no longer be a home-screen close in
        // disguise. Only removal from the active apps closes the
        // record; every other return keeps pin + guidance.
        // 1.339 (Hilal: «تعبت والله عدنا الى العملية العكسية», then
        // his own diagnosis «ربما السبب في إخفاء الدبوس يدويًا من
        // زر الإخفاء»): two home-close leaks remained. (a) Predictive
        // back finished the activity without onBackPressed (see
        // registerBackCallback). (b) The map popup's manual
        // «إخفاء من الخريطة» button cleared the armed pin session,
        // so no return could restore pin + guidance. Both closed;
        // the proven removal recorders are untouched.
        // 1.340 (Hilal: «لم يتغير شيء، يبقى الدبوس والإشارة بعد
        // الإغلاق من التطبيقات النشطة»): keeping after the home
        // close now works (1.339), but hiding after removal from
        // the active apps does not — neither removal recorder
        // reaches his phone (Close-all/swipe kills without
        // onTaskRemoved and without onDestroy isFinishing), so the
        // event-alone decision of 1.336/1.338/1.339 can keep but
        // never hide. The bundle/task-id discriminator of
        // 1.334/1.337 DID hide correctly every time; it only broke
        // keeping because Back finished the activity, making a
        // home close indistinguishable from a removal. Back no
        // longer finishes anything (1.338/1.339), so the
        // discriminator is restored on top of that fix: keep only
        // if the record is open AND this creation is provably the
        // same task — a saved bundle (recreation / process death
        // while the task stayed in the active apps) or the same
        // task id as last time. Removal from the active apps
        // relaunches as a NEW task: new id, null bundle, so pin +
        // guidance hide in saved/return/journey alike even when
        // no recorder fired. Same-process is NOT proof: the
        // foreground watcher can keep the process alive across a
        // removal. The recorders stay as a second door.
        int prevPinTaskId = G.pinTaskId(this);
        pinTaskWasOpen = G.pinTaskOpen(this)
            && (b != null || (prevPinTaskId != -1 && getTaskId() == prevPinTaskId));
        G.setPinTaskOpen(this, true);
        G.setPinTaskId(this, getTaskId());
        // 1.282 (Hilal: black screen unchanged at open): the manifest
        // theme GuardianTheme carries a navy window/splash background.
        // The old code reverted to the stock Material theme here —
        // whose window background is black — before the WebView ever
        // painted, which is exactly the black he kept seeing. Keep
        // GuardianTheme for the whole life of the activity, and paint
        // the window navy as a belt to the theme's braces.
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF0A1428));
        web = new WebView(this);
        // 1.282: any pre-paint moment of the WebView itself is the
        // same visible navy as the launch window, never black.
        web.setBackgroundColor(0xFF0A1428);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        // JS dialogs (1.44): without a WebChromeClient, alert() is silently dropped
        // and confirm() returns false — which left every confirm-gated button dead
        // (discard-cancel, clear-all). Show real Android dialogs and resume properly.
        web.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override public boolean onJsAlert(WebView v, String url, String msg,
                    final android.webkit.JsResult res) {
                new android.app.AlertDialog.Builder(MainActivity.this)
                        .setMessage(msg)
                        .setPositiveButton(uiEn() ? "OK" : "حسنًا", (d, w) -> res.confirm())
                        .setOnCancelListener(d -> res.confirm())
                        .show();
                return true;
            }
            @Override public boolean onJsConfirm(WebView v, String url, String msg,
                    final android.webkit.JsResult res) {
                new android.app.AlertDialog.Builder(MainActivity.this)
                        .setMessage(msg)
                        .setPositiveButton(uiEn() ? "Yes" : "نعم", (d, w) -> res.confirm())
                        .setNegativeButton(uiEn() ? "No" : "لا", (d, w) -> res.cancel())
                        .setOnCancelListener(d -> res.cancel())
                        .show();
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                String host = req.getUrl().getHost();
                if ("app.local".equals(host) || "tiles.local".equals(host)) {
                    try {
                        java.util.List<String> p = req.getUrl().getPathSegments();
                        String kind = p.isEmpty() ? "" : p.get(0);
                        if (kind.equals("vec") && p.size() >= 4) {
                            File f = new File(new File(new File(getFilesDir(), "tiles"), "vec"),
                                    p.get(1) + "/" + p.get(2) + "/" + p.get(3) + ".pbf");
                            if (f.exists())
                                return localResp("application/x-protobuf", new FileInputStream(f), 200);
                            return localResp("text/plain", null, 404);
                        }
                        if (kind.equals("glyphs") && p.size() >= 3) {
                            String safe = p.get(1).replaceAll("[^A-Za-z0-9]", "_");
                            File f = new File(new File(new File(getFilesDir(), "glyphs"), safe), p.get(2));
                            if (f.exists())
                                return localResp("application/x-protobuf", new FileInputStream(f), 200);
                            return localResp("text/plain", null, 404);
                        }
                        if (kind.equals("sprites") && p.size() >= 2) {
                            String name = p.get(1);
                            String mime = name.endsWith(".json") ? "application/json" : "image/png";
                            return localResp(mime, getAssets().open("www/sprites/" + name), 200);
                        }
                        if (kind.equals("sat") && p.size() >= 4) {
                            File f = new File(new File(new File(getFilesDir(), "tiles"), "sat"),
                                    p.get(1) + "/" + p.get(2) + "/" + p.get(3) + ".jpg");
                            if (isJpeg(f))
                                return localResp("image/jpeg", new FileInputStream(f), 200);
                            /* 1.298 (Hilal's Adam screenshot: one blurry square
                               at deep zoom, sharp all around, gone on zoom-out):
                               a single missing/corrupt detail tile (z16-18) was
                               served forever as its upscaled z15 ancestor crop.
                               This is NOT Adam-specific: any pack anywhere can
                               lose one tile to a transient fetch failure (the
                               pack still registers as complete) or a corrupt
                               file, and the same square appears. General heal:
                               if the z15 ancestor is on disk the area WAS
                               downloaded, so this child is a hole — fetch it
                               once from the source, cache it, serve it sharp.
                               Offline or source-404 keeps the ancestor crop as
                               before; a per-tile negative cache (10 min) stops
                               repeated attempts from slowing the map, and no
                               tile outside a downloaded area is ever fetched. */
                            try {
                                int hz = Integer.parseInt(p.get(1)), hx = Integer.parseInt(p.get(2)), hy = Integer.parseInt(p.get(3));
                                if (hz > 15) {
                                    int hsh = hz - 15;
                                    File hanc = new File(new File(new File(getFilesDir(), "tiles"), "sat"),
                                            "15/" + (hx >> hsh) + "/" + (hy >> hsh) + ".jpg");
                                    if (isJpeg(hanc) && healSatTile(hz, hx, hy, f))
                                        return localResp("image/jpeg", new FileInputStream(f), 200);
                                }
                            } catch (Exception ignored) {}
                            // 1.123: deep-zoom fallback — where no z16-18 detail tile was
                            // downloaded, serve the z15 ancestor cropped + upscaled, so
                            // the satellite layer stretches as before and never blanks.
                            try {
                                int z = Integer.parseInt(p.get(1)), x = Integer.parseInt(p.get(2)), y = Integer.parseInt(p.get(3));
                                if (z > 15) {
                                    int sh = z - 15, n = 1 << sh, cell = 256 / n;
                                    File anc = new File(new File(new File(getFilesDir(), "tiles"), "sat"),
                                            "15/" + (x >> sh) + "/" + (y >> sh) + ".jpg");
                                    if (anc.exists() && anc.length() > 0) {
                                        android.graphics.Bitmap bmp = android.graphics.BitmapFactory.decodeFile(anc.getPath());
                                        if (bmp != null) {
                                            android.graphics.Bitmap crop = android.graphics.Bitmap.createBitmap(bmp, (x & (n - 1)) * cell, (y & (n - 1)) * cell, cell, cell);
                                            android.graphics.Bitmap up = android.graphics.Bitmap.createScaledBitmap(crop, 256, 256, true);
                                            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
                                            up.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, bos);
                                            return localResp("image/jpeg", new ByteArrayInputStream(bos.toByteArray()), 200);
                                        }
                                    }
                                }
                            } catch (Exception ignored) {}
                            byte[] empty = android.util.Base64.decode(
                                    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
                                    android.util.Base64.DEFAULT);
                            return localResp("image/png", new ByteArrayInputStream(empty), 200);
                        }
                        if ("app.local".equals(host)) {
                            // The app itself is served from assets over this https origin (1.30):
                            // a real https origin lets MapLibre use fetch + Web Workers, which
                            // a file:// page may refuse — the "engine alive, data dead" fault.
                            String path = req.getUrl().getPath();
                            if (path == null || path.equals("/")) path = "/index.html";
                            String mime = mimeFor(path);
                            try {
                                return localResp(mime, getAssets().open("www" + path), 200);
                            } catch (Exception e) {
                                return localResp("text/plain", null, 404);
                            }
                        }
                    } catch (Exception ignored) {}
                    byte[] empty = android.util.Base64.decode(
                            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
                            android.util.Base64.DEFAULT);
                    return localResp("image/png", new ByteArrayInputStream(empty), 200);
                }
                return super.shouldInterceptRequest(v, req);
            }
        });
        web.addJavascriptInterface(new Bridge(), "GN");
        setContentView(web);
        registerBackCallback(); // 1.339: predictive Back = home-screen close, never a finish
        web.loadUrl("https://app.local/index.html");
        requestPerms(); // 1.288: after load starts, not before the WebView exists
        // 1.204: the direct-send verdict receiver (see directPress below).
        try {
            android.content.IntentFilter dsf = new android.content.IntentFilter(DS_ACTION);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(dsReceiver, dsf, Context.RECEIVER_NOT_EXPORTED);
            else registerReceiver(dsReceiver, dsf);
        } catch (Exception ignored) {}
        // 1.28: legacy Esri raster "roads" tiles are obsolete (vector engine now) — reclaim the space.
        new Thread(() -> deleteRecursive(new File(getFilesDir(), "tiles/roads"))).start();
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)
            startWatcher();
    }

    @Override public void onRequestPermissionsResult(int rc, String[] perms, int[] results) {
        super.onRequestPermissionsResult(rc, perms, results);
        for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) { startWatcher(); break; }
        // 1.204: the SOS permission answer goes back to the page, which
        // tells him plainly — granted means "press the button again to
        // send" (the press-again flow: a grant never sends by itself).
        if (rc == DS_PERM_RC) {
            boolean g = false;
            for (int k = 0; k < perms.length; k++)
                if (Manifest.permission.SEND_SMS.equals(perms[k]))
                    g = k < results.length && results[k] == PackageManager.PERMISSION_GRANTED;
            postJs("window.__onSmsPerm&&window.__onSmsPerm(" + g + ")");
        }
    }

    private void requestPerms() {
        String[] want = { Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.SEND_SMS,
            Manifest.permission.READ_PHONE_STATE };
        java.util.List<String> need = new java.util.ArrayList<>();
        for (String s : want) if (checkSelfPermission(s) != PackageManager.PERMISSION_GRANTED) need.add(s);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), 1);
    }

    /* 1.336: the watcher must be running whenever the task might be
       removed from the active apps, or onTaskRemoved never fires and
       the pin would stand after removal. (Re)start it on resume and
       on pause (still visible, so the foreground-service start is
       allowed), whenever location permission is held. */
    private void startWatcherIfPermitted() {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)
            startWatcher();
    }

    private void startWatcher() {
        Intent s = new Intent(this, WatchService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s);
        } catch (Exception ignored) {}
    }

    /* 1.155: a REAL compass feed. The WebView's deviceorientation value on
       Hilal's phone sits a constant ~90 degrees away from the direction the
       phone's front actually faces (proven in the field 2026-11-24: facing
       west 270, the dial read south 180). Android's own rotation-vector
       sensor computes the azimuth properly, so the azimuth is computed
       natively and pushed to window.__onAz; the page prefers it over
       deviceorientation for the dial and both return arrows. */
    private SensorManager smgr;
    private Sensor rotSensor;
    private Sensor gameSensor; /* 1.307: game rotation vector (no magnetometer) — relative-rotation witness */
    private float lastAz = -1f;
    private float lastGameAz = -1f;
    private final float[] rotMat = new float[9];
    private final float[] remapped = new float[9];
    private final float[] orient = new float[3];
    private final SensorEventListener azListener = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) {
            float az;
            if (e.sensor.getType() == Sensor.TYPE_ORIENTATION) {
                az = e.values[0];
            } else {
                SensorManager.getRotationMatrixFromVector(rotMat, e.values);
                int rot = Surface.ROTATION_0;
                try { rot = getWindowManager().getDefaultDisplay().getRotation(); } catch (Exception ignored) {}
                int ax = SensorManager.AXIS_X, ay = SensorManager.AXIS_Y;
                if (rot == Surface.ROTATION_90) { ax = SensorManager.AXIS_Y; ay = SensorManager.AXIS_MINUS_X; }
                else if (rot == Surface.ROTATION_180) { ax = SensorManager.AXIS_MINUS_X; ay = SensorManager.AXIS_MINUS_Y; }
                else if (rot == Surface.ROTATION_270) { ax = SensorManager.AXIS_MINUS_Y; ay = SensorManager.AXIS_X; }
                SensorManager.remapCoordinateSystem(rotMat, ax, ay, remapped);
                SensorManager.getOrientation(remapped, orient);
                az = (float) Math.toDegrees(orient[0]);
            }
            if (az < 0) az += 360f;
            boolean isGame = e.sensor.getType() == Sensor.TYPE_GAME_ROTATION_VECTOR;
            if (isGame) {
                if (lastGameAz >= 0) { float d = Math.abs(az - lastGameAz); if (d > 180) d = 360 - d; if (d < 0.5f) return; }
                lastGameAz = az;
            } else {
                if (lastAz >= 0) { float d = Math.abs(az - lastAz); if (d > 180) d = 360 - d; if (d < 1f) return; }
                lastAz = az;
            }
            if (web == null) return;
            final String js = isGame
                ? "window.__onGameAz&&window.__onGameAz(" + az + ")"
                : "window.__onAz&&window.__onAz(" + az + ")";
            web.post(() -> web.evaluateJavascript(js, null));
        }
        @Override public void onAccuracyChanged(Sensor s, int a) {}
    };

    @Override protected void onResume() {
        super.onResume();
        startWatcherIfPermitted(); // 1.336: watcher alive to record Recents removal
        G.setUiAlive(this, true);
        /* 1.219: the UI is back, so the watcher/UI hold the salawat again —
           cancel any alarm armed at swipe time (no parallel chain). */
        G.cancelSalawatAlarm(this);
        try {
            if (smgr == null) {
                smgr = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
                rotSensor = smgr.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
                if (rotSensor == null) rotSensor = smgr.getDefaultSensor(Sensor.TYPE_ORIENTATION);
                gameSensor = smgr.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
            }
            if (rotSensor != null) smgr.registerListener(azListener, rotSensor, SensorManager.SENSOR_DELAY_UI);
            if (gameSensor != null) smgr.registerListener(azListener, gameSensor, SensorManager.SENSOR_DELAY_UI);
        } catch (Exception ignored) {}
        registerLoc();
        pushLoc();
    }
    @Override protected void onPause() {
        super.onPause();
        startWatcherIfPermitted(); // 1.336: still visible here; keep watcher for onTaskRemoved
        G.setUiAlive(this, false);
        try { if (smgr != null) smgr.unregisterListener(azListener); } catch (Exception ignored) {}
        try { lm.removeUpdates(uiLoc); } catch (Exception ignored) {}
    }

    /* 1.338: Back (button or gesture) closes the app to the home
       screen WITHOUT finishing the activity: the task stays in the
       active apps with the pin and its guidance standing, exactly
       Hilal's home-screen close. Before this, Back at the root
       finished MainActivity, onDestroy saw isFinishing, and the
       1.337 removal recorder read a home-screen close as a removal
       from the active apps. Removal itself still finishes the
       activity, so the recorder below keeps hiding the pin then.
       1.339: onBackPressed alone was not enough on Hilal's phone —
       with predictive back (targetSdk 34, current Samsung Android)
       the system handles Back itself and finishes the root
       activity WITHOUT calling onBackPressed, so his home-screen
       close still read as a removal and the pin + guidance fell,
       while hiding after Recents removal kept succeeding. The
       platform callback below is the path predictive back actually
       delivers; registering it makes Back move the task to the
       back on every Android version, and onBackPressed remains
       the pre-33 / legacy path. Neither finishes anything. */
    @Override public void onBackPressed() {
        moveTaskToBack(true);
    }

    private void registerBackCallback() {
        if (Build.VERSION.SDK_INT < 33) return;
        try {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                () -> moveTaskToBack(true));
        } catch (Exception ignored) {}
    }

    /* 1.337: second removal recorder. Swiping/Close-all from the
       active apps finishes this activity (isFinishing) even when
       WatchService is not running to receive onTaskRemoved — Hilal's
       video case. Closing to the home screen, locking, background
       process death and configuration recreation do NOT finish it,
       so they never close the record and the pin stands. commit()
       inside setPinTaskOpen puts it on disk before any kill. */
    @Override protected void onDestroy() {
        if (isFinishing()) G.setPinTaskOpen(this, false);
        super.onDestroy();
    }

    /* 1.168: smart location cadence — fast (1 s / 1 m) while the map is
       open or guidance is active, relaxed on the other pages, so the
       1.166 responsiveness does not tax the battery all day. The web
       layer asks via GN.setLocFast. */
    private boolean locFast = true;
    private void registerLoc() {
        try { lm.removeUpdates(uiLoc); } catch (Exception ignored) {}
        try {
            if (locFast) {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 1, uiLoc);
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 2000, 2, uiLoc);
            } else {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 4000, 4, uiLoc);
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 8000, 8, uiLoc);
            }
        } catch (Exception ignored) {}
    }
    private void pushLoc() {
        pushLoc(G.lastFix(this));
    }

    private void pushLoc(Location l) {
        if (l == null || web == null) return;
        try {
            JSONObject o = new JSONObject();
            o.put("lat", l.getLatitude()); o.put("lng", l.getLongitude());
            o.put("at", l.getTime()); o.put("acc", l.getAccuracy());
            o.put("prov", l.getProvider()); /* 1.255: the page must tell GPS from the network/signal place */
            final String js = "window.__onLoc&&window.__onLoc(" + o.toString() + ")";
            web.post(() -> web.evaluateJavascript(js, null));
        } catch (Exception ignored) {}
    }

    /* ---------- 1.204 direct send (Hilal's reopened SOS spec) ----------
       «رسالة واحدة تذهب عند الضغط فقط لا تلقائيًا» — one message, sent at
       the press only, never automatically. pressSos/pressSafe (Bridge)
       submit ONE send per configured recipient through G.sendOnce; the
       radio's per-part verdicts land in dsReceiver and are aggregated
       here: «sent» is claimed only when every part of every recipient
       reported RESULT_OK, the first failure verdict is reported at once
       with its code, and 45 s of radio silence is reported as a timeout.
       On any failure the page keeps the composer one tap away, so the
       message is never silently lost. One session at a time: a press
       while a send is in flight is refused ("busy"), in Java as well as
       in the page — one press can never produce two sends. */
    private static final String DS_ACTION = "com.hilalsameer.guardian.DIRECT_SENT";
    private static final int DS_PERM_RC = 9;
    private final Object dsLock = new Object();
    private boolean dsActive = false;
    private int dsToken = 0;
    private String dsKind = "sos";
    /* 1.279: per-recipient verdict bookkeeping for the bounded
       in-press retry (see G.dsRcptRetryable). dsParts = parts per
       recipient; dsOk/dsArrived/dsFail are indexed by recipient. */
    private String dsText = "";
    private java.util.List<String> dsRcpts = new java.util.ArrayList<>();
    private int dsParts = 0, dsAttempt = 1;
    private int[] dsOk = new int[0], dsArrived = new int[0], dsFail = new int[0];
    private java.util.List<Integer> dsRetryRcpts = new java.util.ArrayList<>();
    /* 1.283 (Hilal: the message hangs on «جارٍ الإرسال…»): 1.279 waited
       for EVERY part's verdict before deciding, but when the radio
       rejects a multipart message it may verdict only one part and
       never the rest — so the decision, and the retry, never came and
       the page hung until the 45 s timeout, attempt after attempt.
       Now the press is bounded three ways, and always ends in a clear
       success or failure: (1) a short grace after a failure verdict
       collects any sibling verdicts, then that recipient is settled;
       (2) 15 s of radio silence settles everyone; (3) one hard 45 s
       deadline for the WHOLE press, never reset by a retry. A retry
       still fires only for a recipient with zero parts accepted, so
       nothing delivered is ever resent. */
    private static final long DS_DEADLINE_MS = 45000;
    private static final long DS_SILENCE_MS = 15000;
    private static final long DS_GRACE_MS = 3000;
    private long dsDeadlineAt = 0;
    private final android.os.Handler dsHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private int dsFirstFailLocked() {
        for (int rc = 0; rc < dsRcpts.size(); rc++)
            if (dsFail[rc] != 0) return dsFail[rc];
        return -1;
    }
    private void dsCancelTimersLocked() {
        dsHandler.removeCallbacks(dsTimeout);
        dsHandler.removeCallbacks(dsRetry);
        dsHandler.removeCallbacks(dsGrace);
        dsHandler.removeCallbacks(dsSilence);
    }
    private final Runnable dsTimeout = () -> {
        String js = null;
        synchronized (dsLock) {
            if (dsActive) {
                dsActive = false;
                dsCancelTimersLocked();
                js = directResultJs(dsKind, false, dsFirstFailLocked());
            }
        }
        if (js != null) postJs(js);
    };
    /* Grace: a failure verdict arrived but sibling parts are still
       un-verdicted. Give them DS_GRACE_MS to speak (an accepted part
       arriving here cancels any retry for that recipient — no
       duplicate), then settle the recipient as rejected. */
    private final Runnable dsGrace = () -> {
        String js = null;
        synchronized (dsLock) {
            if (!dsActive) return;
            for (int rc = 0; rc < dsRcpts.size(); rc++)
                if (dsFail[rc] != 0 && dsArrived[rc] < dsParts)
                    dsArrived[rc] = dsParts;
            js = dsEvaluateLocked();
        }
        if (js != null) postJs(js);
    };
    /* Silence: no verdict at all for DS_SILENCE_MS. Settle everyone
       (unanswered = no-answer failure) and decide — retry if the
       radio explicitly rejected with zero parts accepted and the
       press deadline still allows it, else a clear failure. */
    private final Runnable dsSilence = () -> {
        String js = null;
        synchronized (dsLock) {
            if (!dsActive) return;
            for (int rc = 0; rc < dsRcpts.size(); rc++) {
                if (dsArrived[rc] < dsParts) {
                    dsArrived[rc] = dsParts;
                    if (dsFail[rc] == 0 && dsOk[rc] < dsParts) dsFail[rc] = -1;
                }
            }
            js = dsEvaluateLocked();
        }
        if (js != null) postJs(js);
    };
    private final android.content.BroadcastReceiver dsReceiver = new android.content.BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            onDirectSent(i.getIntExtra("tk", -1), i.getIntExtra("rc", -1), getResultCode());
        }
    };

    private void postJs(final String js) {
        if (web == null) return;
        web.post(() -> { try { web.evaluateJavascript(js, null); } catch (Exception ignored) {} });
    }

    private static String directResultJs(String kind, boolean ok, int code) {
        return "window.__onDirectResult&&window.__onDirectResult('" + kind + "'," + ok + "," + code + ")";
    }

    private android.app.PendingIntent dsSentIntent(int rc) {
        Intent i = new Intent(DS_ACTION).setPackage(getPackageName());
        i.putExtra("tk", dsToken);
        i.putExtra("rc", rc);
        return android.app.PendingIntent.getBroadcast(this,
                7000 + rc * 1000 + (dsToken % 1000), i,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT
                        | android.app.PendingIntent.FLAG_IMMUTABLE);
    }

    /* 1.279: the bounded in-press retry. Fires only for recipients the
       radio rejected outright (zero parts accepted, transient code —
       G.dsRcptRetryable); the page still shows «جارٍ الإرسال…», so
       Hilal's one press simply succeeds instead of demanding a second. */
    private final Runnable dsRetry = () -> {
        String js = null;
        synchronized (dsLock) {
            if (!dsActive) return;
            dsAttempt++;
            for (int rc : dsRetryRcpts) {
                dsOk[rc] = 0; dsArrived[rc] = 0; dsFail[rc] = 0;
                int p = G.sendOnceTo(this, dsRcpts.get(rc), dsText, dsSentIntent(rc));
                if (p < 0) { dsArrived[rc] = dsParts; dsFail[rc] = 15; }
                else dsParts = p;
            }
            dsRetryRcpts.clear();
            // 1.283: the whole-press deadline is NOT reset by a retry;
            // only the silence clock restarts for the new attempt.
            dsHandler.removeCallbacks(dsSilence);
            dsHandler.postDelayed(dsSilence, DS_SILENCE_MS);
            js = dsEvaluateLocked();
        }
        if (js != null) postJs(js);
    };

    /* Caller holds dsLock. Returns the verdict JS when the press is
       finished, or null while verdicts are still arriving or a retry
       is scheduled. 1.283: a recipient is settled when every part
       verdicted, or when the grace/silence clocks settle them — a
       retry still requires zero parts accepted for that recipient,
       so it can never duplicate a delivered message, and it is
       scheduled only if the whole-press deadline still leaves room
       for it to answer. */
    private String dsEvaluateLocked() {
        for (int rc = 0; rc < dsRcpts.size(); rc++)
            if (dsArrived[rc] < dsParts) return null;
        java.util.List<Integer> retry = new java.util.ArrayList<>();
        int firstFail = 0;
        for (int rc = 0; rc < dsRcpts.size(); rc++) {
            if (dsFail[rc] != 0) {
                if (firstFail == 0) firstFail = dsFail[rc];
                if (G.dsRcptRetryable(dsOk[rc], dsFail[rc], dsAttempt)) retry.add(rc);
            }
        }
        long remainMs = dsDeadlineAt - android.os.SystemClock.elapsedRealtime();
        if (!retry.isEmpty() && remainMs > G.dsRetryDelayMs(dsAttempt) + 6000) {
            dsRetryRcpts = retry;
            dsHandler.removeCallbacks(dsGrace);
            dsHandler.removeCallbacks(dsSilence);
            dsHandler.postDelayed(dsRetry, G.dsRetryDelayMs(dsAttempt));
            return null;
        }
        dsActive = false;
        dsCancelTimersLocked();
        return directResultJs(dsKind, firstFail == 0, firstFail);
    }

    private void onDirectSent(int tk, int rc, int resultCode) {
        String js = null;
        synchronized (dsLock) {
            if (!dsActive || tk != dsToken) return; // stale or duplicate verdict
            if (rc < 0 || rc >= dsRcpts.size()) return;
            if (dsArrived[rc] >= dsParts) return; // duplicate verdict
            dsArrived[rc]++;
            if (resultCode == Activity.RESULT_OK) dsOk[rc]++;
            else if (dsFail[rc] == 0) dsFail[rc] = resultCode;
            // 1.283: every verdict restarts the silence clock; a
            // failure verdict with siblings still un-verdicted opens
            // the short grace window, then that recipient settles.
            dsHandler.removeCallbacks(dsSilence);
            dsHandler.postDelayed(dsSilence, DS_SILENCE_MS);
            if (dsFail[rc] != 0 && dsArrived[rc] < dsParts) {
                dsHandler.removeCallbacks(dsGrace);
                dsHandler.postDelayed(dsGrace, DS_GRACE_MS);
            }
            js = dsEvaluateLocked();
        }
        if (js != null) postJs(js);
    }

    /* The press itself. Returns a status word the page renders honestly:
       "busy" (a send is already in flight), "norecip" (no recipient
       configured), "needperm" (SEND_SMS not granted — the page explains,
       and the next press asks the system), "sendfail" (the submission
       itself threw), or "sending" (submitted; the verdict arrives via
       __onDirectResult). The composition is the composer's own:
       fillTemplate over the same template — never forked. */
    private String directPress(boolean safe) {
        synchronized (dsLock) {
            if (dsActive) return "busy";
            if (G.recipients(this).isEmpty()) return "norecip";
            if (checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED)
                return "needperm";
            String text = G.fillTemplate(this, safe ? G.safeTemplate(this) : G.template(this));
            dsToken++;
            dsKind = safe ? "safe" : "sos";
            dsText = text;
            dsRcpts = G.recipients(this);
            dsAttempt = 1;
            dsRetryRcpts.clear();
            int n = dsRcpts.size();
            dsOk = new int[n]; dsArrived = new int[n]; dsFail = new int[n];
            dsParts = 0; dsActive = true;
            boolean anySubmitted = false;
            for (int rc = 0; rc < n; rc++) {
                int p = G.sendOnceTo(this, dsRcpts.get(rc), text, dsSentIntent(rc));
                if (p < 0) { dsFail[rc] = 15; }
                else { dsParts = p; anySubmitted = true; }
            }
            if (!anySubmitted) { dsActive = false; return "sendfail"; }
            for (int rc = 0; rc < n; rc++)
                if (dsFail[rc] != 0) dsArrived[rc] = dsParts;
            // A stale safe_pending from the retired bow is superseded by
            // this very press — the all-clear no longer waits for a signal.
            if (safe) G.p(this).edit().putBoolean("safe_pending", false).apply();
            // 1.283: one hard deadline for the whole press plus the
            // silence clock — «جارٍ الإرسال…» can never hang.
            dsDeadlineAt = android.os.SystemClock.elapsedRealtime() + DS_DEADLINE_MS;
            dsCancelTimersLocked();
            dsHandler.postDelayed(dsTimeout, DS_DEADLINE_MS);
            dsHandler.postDelayed(dsSilence, DS_SILENCE_MS);
            return "sending";
        }
    }

    public class Bridge {
        @JavascriptInterface public String getSignal() { return G.signalJson(MainActivity.this).toString(); }
        @JavascriptInterface public void setSalawatOn(boolean on) { G.setSalawatOn(MainActivity.this, on); }
        /* 1.209: the hunt page's background-discovery toggle. */
        @JavascriptInterface public void setDiscoveryOn(boolean on) { G.setDiscoveryOn(MainActivity.this, on); }
        @JavascriptInterface public boolean getDiscoveryOn() { return G.discoveryOn(MainActivity.this); }
        /* 1.284: the caravan motion toggle, persisted natively. */
        @JavascriptInterface public void setMotionOn(boolean on) { G.setMotionOn(MainActivity.this, on); }
        @JavascriptInterface public boolean getMotionOn() { return G.motionOn(MainActivity.this); }
        /* 1.332: one answer per activity for hidePinsOnStartup. A
           reload of the page inside this activity is still the same
           active task, so after the first answer it reports open. */
        @JavascriptInterface public boolean consumePinTaskWasOpen() {
            boolean wasOpen = pinTaskStateConsumed || pinTaskWasOpen;
            pinTaskStateConsumed = true;
            return wasOpen;
        }
        /* 1.138: the UI language, shared with the WatchService so its
           persistent notification speaks the same language. */
        @JavascriptInterface public void setUiLang(String l) {
            try { G.p(MainActivity.this).edit()
                    .putString("uiLang", "en".equals(l) ? "en" : "ar").apply(); }
            catch (Exception ignored) {}
        }

        @JavascriptInterface public String getSalawatState() {
            try {
                JSONObject o = new JSONObject();
                o.put("on", G.salawatOn(MainActivity.this));
                o.put("min", G.salawatMin(MainActivity.this));
                o.put("last", G.salawatLast(MainActivity.this));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void setSalawatInterval(int m) { G.setSalawatMin(MainActivity.this, m); }
        @JavascriptInterface public void markSalawatPlayed() { G.setSalawatLast(MainActivity.this, System.currentTimeMillis()); }
        @JavascriptInterface public void playBell() { G.playBellClip(MainActivity.this); }
        @JavascriptInterface public void setLocFast(final boolean fast) {
            if (fast == locFast) return;
            locFast = fast;
            runOnUiThread(() -> registerLoc());
        }
        @JavascriptInterface public void uiPing() { G.uiPing(MainActivity.this); }
        @JavascriptInterface public void setImmersive(final boolean on) {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= 30) {
                        WindowInsetsController c = getWindow().getInsetsController();
                        if (c != null) {
                            if (on) { c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); }
                            else c.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                        }
                    } else {
                        View d = getWindow().getDecorView();
                        d.setSystemUiVisibility(on
                            ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            : View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
                    }
                } catch (Exception e) {}
            });
        }

        @JavascriptInterface public void requestLocation() {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                        || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION }, 7);
                else startWatcher();
            });
        }

        @JavascriptInterface public String getLocation() {
            Location l = G.lastFix(MainActivity.this);
            if (l == null) return "{}";
            try {
                JSONObject o = new JSONObject();
                o.put("lat", l.getLatitude()); o.put("lng", l.getLongitude());
                o.put("at", l.getTime()); o.put("acc", l.getAccuracy());
                o.put("prov", l.getProvider()); /* 1.255: GPS vs network/signal place */
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface public String getState() {
            try {
                JSONObject o = new JSONObject();
                android.content.SharedPreferences sp = G.p(MainActivity.this);
                o.put("name", G.name(MainActivity.this));
                o.put("recipients", sp.getString("recipients", ""));
                o.put("template", G.template(MainActivity.this));
                o.put("safeTemplate", G.safeTemplate(MainActivity.this));
                o.put("armed", G.armed(MainActivity.this));
                o.put("armedAt", sp.getLong("armed_at", 0));
                o.put("delivered", G.delivered(MainActivity.this));
                o.put("deliveredAt", sp.getLong("delivered_at", 0));
                o.put("sent", G.sent(MainActivity.this));
                o.put("sentAt", sp.getLong("sent_at", 0));
                o.put("sendError", G.sendError(MainActivity.this));
                o.put("safePending", G.safePending(MainActivity.this));
                o.put("safeSent", sp.getBoolean("safe_sent", false));
                o.put("places", new JSONArray(sp.getString("places", "[]")));
                o.put("whispers", new JSONArray(sp.getString("whispers", "[]")));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface public void saveSetup(String name, String recipients, String tpl, String safeTpl) {
            G.p(MainActivity.this).edit()
                .putString("name", name == null ? "" : name.trim())
                .putString("recipients", recipients == null ? "" : recipients.trim())
                .putString("template", tpl == null ? "" : tpl)
                .putString("safe_template", safeTpl == null ? "" : safeTpl)
                .apply();
        }

        @JavascriptInterface public void savePlaces(String json) {
            // 1.333: commit, not apply — a background process kill could
            // lose the un-hide write, so a saved pin he had just opened
            // came back hidden after returning from Recents.
            G.p(MainActivity.this).edit().putString("places", json).commit();
        }
        /* 1.333: armed pin session, native + synchronous (see G). */
        @JavascriptInterface public void savePinSession(String json) { G.setPinSession(MainActivity.this, json); }
        @JavascriptInterface public String getPinSession() { return G.pinSession(MainActivity.this); }
        @JavascriptInterface public void clearPinSession() { G.setPinSession(MainActivity.this, ""); }


        @JavascriptInterface public void cancelSos() {
            // 1.204: a cancel press now ONLY cancels. The retired bow used
            // to queue «أنا بخير» here (safe_pending, if the SOS had been
            // delivered or merely sent — 1.50) and fire it automatically
            // at the next signal via tryFire. Under Hilal's reopened
            // spec — one message, at the press only, never automatically —
            // the all-clear is sent solely by its own button (pressSafe),
            // so nothing is queued and nothing is fired from here.
            G.p(MainActivity.this).edit()
                .putBoolean("armed", false).putBoolean("safe_pending", false).apply();
            startWatcher();
        }

        @JavascriptInterface public String addWhisper() { return String.valueOf(G.logWhisperEx(MainActivity.this, "يدوي")); }

        @JavascriptInterface public void beacon(boolean on) {
            runOnUiThread(() -> {
                try {
                    AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                    if (on && !alarmOn) {
                        am.setStreamVolume(AudioManager.STREAM_ALARM,
                            am.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0);
                        Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                        alarm = RingtoneManager.getRingtone(MainActivity.this, uri);
                        if (Build.VERSION.SDK_INT >= 28) alarm.setLooping(true);
                        alarm.play(); alarmOn = true;
                    } else if (!on && alarmOn) {
                        if (alarm != null) alarm.stop();
                        alarmOn = false;
                    }
                } catch (Exception ignored) {}
            });
        }

        /** Silent disarm (1.59): clear an armed state WITHOUT queueing the
            «أنا بخير» message — used when the SOS button became a pure
            composer opener at Hilal's order, so no send of any kind remains. */
        @JavascriptInterface public void disarmSilent() {
            G.p(MainActivity.this).edit()
                .putBoolean("armed", false).putBoolean("safe_pending", false).apply();
        }

        /** 1.57 fallback: hand the ready-built SOS to the stock Messages app —
            the one channel proven to send on every phone. One tap here opens
            its composer with text + recipients filled; his tap on Send fires. */
        /** Force a fresh modem measurement (1.61) — the meter's refresh button. */
        @JavascriptInterface public void refreshSignal() { G.requestFreshCells(MainActivity.this); }

        @JavascriptInterface public void sendViaComposer() {
            try {
                java.util.List<String> rcpts = G.recipients(MainActivity.this);
                if (rcpts.isEmpty()) return;
                String addr = android.text.TextUtils.join(";", rcpts);
                Intent i = new Intent(Intent.ACTION_SENDTO,
                        android.net.Uri.parse("smsto:" + addr));
                i.putExtra("sms_body", G.fillTemplate(MainActivity.this, G.template(MainActivity.this)));
                startActivity(i);
            } catch (Exception ignored) {}
        }

        /* 1.142 (Hilal's order): the all-clear gets the same honest
           channel as the SOS — a button that opens the stock Messages
           composer with the SAFE template built and addressed; his own
           tap on Send there is the only send. Until now the safe text
           had no living send path at all: its only sender was the
           retired automatic bow (safe_pending), whose trigger state a
           composer-sent SOS never sets. */
        @JavascriptInterface public void sendSafeViaComposer() {
            try {
                java.util.List<String> rcpts = G.recipients(MainActivity.this);
                if (rcpts.isEmpty()) return;
                String addr = android.text.TextUtils.join(";", rcpts);
                Intent i = new Intent(Intent.ACTION_SENDTO,
                        android.net.Uri.parse("smsto:" + addr));
                i.putExtra("sms_body", G.fillTemplate(MainActivity.this, G.safeTemplate(MainActivity.this)));
                startActivity(i);
            } catch (Exception ignored) {}
        }

        /* 1.204 (Hilal's reopened spec): the SOS button sends the message
           ITSELF at the press — one message per configured recipient, via
           the same SmsManager road Tamanina proved on his own phone. No
           default-SMS role, no automatic anything: these two methods and
           the permission request below are reachable only from the two
           buttons' own press handlers in the page. The verdict returns
           through __onDirectResult; on any failure the composer methods
           above remain one tap away as the fallback. */
        @JavascriptInterface public String pressSos() { return directPress(false); }
        @JavascriptInterface public String pressSafe() { return directPress(true); }

        /* The permission ask is its own press (see the page flow): the
           first press explains, the second press calls this, and after
           the system's answer he presses the send button once more —
           a grant never turns into a send by itself. */
        @JavascriptInterface public void requestSmsPermission() {
            runOnUiThread(() -> requestPermissions(
                    new String[] { Manifest.permission.SEND_SMS }, DS_PERM_RC));
        }

        @JavascriptInterface public void openNetworkSettings() {
            try { startActivity(new Intent(Settings.ACTION_WIRELESS_SETTINGS)); }
            catch (Exception e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
        }

        /* 1.144: the project-repository row — opening hands the URL to
           the phone's browser (this app itself holds no INTERNET
           permission), copying puts it on the clipboard for sharing. */
        @JavascriptInterface public void openRepo() {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW,
                        Uri.parse("https://github.com/samshua284-gif/al-haris")));
            } catch (Exception e) { /* no browser: the visible link text still serves */ }
        }

        @JavascriptInterface public void copyRepoLink() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("al-haris",
                        "https://github.com/samshua284-gif/al-haris"));
            } catch (Exception e) { /* clipboard unavailable */ }
        }

        /* 1.217: generic clipboard for the web layer — a saved place's
           coordinates today; the repo link keeps its own method above. */
        @JavascriptInterface public void copyText(String text) {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null && text != null) cm.setPrimaryClip(ClipData.newPlainText("al-haris", text));
            } catch (Exception e) { /* clipboard unavailable */ }
        }

        /* ---------- offline map packs ---------- */

        /* 1.225 (Hilal's order): worldwide place-name search so a pack can
           be centred on any named place in any country, poor or rich.
           Online geocoding via OpenStreetMap Nominatim; results return
           through __onPlaceSearch. The downloaded pack works offline. */
        @JavascriptInterface public void searchPlace(final String query, final String lang) {
            new Thread(() -> {
                JSONArray out = new JSONArray();
                try {
                    String url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5"
                            + "&accept-language=" + ("en".equals(lang) ? "en" : "ar")
                            + "&q=" + java.net.URLEncoder.encode(query == null ? "" : query, "UTF-8");
                    String body = fetchText(url);
                    if (body != null) {
                        JSONArray arr = new JSONArray(body);
                        for (int i = 0; i < arr.length(); i++) {
                            JSONObject r = arr.getJSONObject(i);
                            JSONObject o = new JSONObject();
                            String disp = r.optString("display_name", "");
                            o.put("name", disp);
                            o.put("short", disp.contains(",") ? disp.substring(0, disp.indexOf(',')).trim() : disp);
                            o.put("lat", r.getDouble("lat"));
                            o.put("lng", r.getDouble("lon"));
                            out.put(o);
                        }
                    }
                } catch (Exception ignored) {}
                try {
                    JSONObject res = new JSONObject();
                    res.put("results", out); res.put("lang", "en".equals(lang) ? "en" : "ar");
                    pushJs("window.__onPlaceSearch&&window.__onPlaceSearch(" + res.toString() + ")");
                } catch (Exception ignored) {}
            }).start();
        }

        /* 1.227 (Hilal's order): reverse-geocode typed coordinates so the
           place name shows beside them as the pack centre. Online via
           OpenStreetMap Nominatim, in the app language; on any failure an
           empty name returns and the coordinates stand alone. */
        @JavascriptInterface public void reversePlace(final double lat, final double lng, final String lang) {
            new Thread(() -> {
                String name = "";
                try {
                    String url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1"
                            + "&accept-language=" + ("en".equals(lang) ? "en" : "ar")
                            + "&lat=" + lat + "&lon=" + lng;
                    String body = fetchText(url);
                    if (body != null) {
                        JSONObject r = new JSONObject(body);
                        name = r.optString("name", "").trim();
                        JSONObject addr = r.optJSONObject("address");
                        if (addr != null) {
                            if (name.isEmpty()) {
                                String[] keys = { "city", "town", "village", "municipality",
                                        "province", "county", "state", "country" };
                                for (String k : keys) {
                                    String v = addr.optString(k, "").trim();
                                    if (!v.isEmpty()) { name = v; break; }
                                }
                            }
                            String country = addr.optString("country", "").trim();
                            if (!name.isEmpty() && !country.isEmpty() && !name.contains(country))
                                name = name + ("en".equals(lang) ? ", " : "، ") + country;
                        }
                    }
                } catch (Exception ignored) { name = ""; }
                try {
                    JSONObject res = new JSONObject();
                    res.put("lat", lat); res.put("lng", lng); res.put("name", name); res.put("lang", "en".equals(lang) ? "en" : "ar");
                    pushJs("window.__onCoordName&&window.__onCoordName(" + res.toString() + ")");
                } catch (Exception ignored) {}
            }).start();
        }

        /* 1.244 (Hilal's order — no duplicate tiles): tiles live in ONE
           shared store (tiles/{vec,sat}/z/x/y), so an overlapping pack
           re-uses every tile already on the phone. The estimate therefore
           counts only what is actually missing (plus known-404 tiles,
           which are never re-fetched), and reports how many tiles are
           already shared with packs downloaded before. */
        /* 1.312 (Hilal's report: after a 500 km «مركز الخريطة الحالي»
           pack the map hung with large navy voids, while «الموقع
           الحالي لا توجد به مشاكل»): the estimate stat-checks every
           tile of the pack (~48k files at the 500 km quality) and it
           ran SYNCHRONOUSLY on the WebView thread — with the map
           centre selected, every moveend (heading-up bearing writes
           included) froze the map again while tiles tried to paint.
           The scan now runs on a background thread, latest request
           wins, and only the finished numbers cross back to JS. */
        private final Object packInfoLock = new Object();
        private boolean packInfoBusy = false;
        private double[] packInfoNext = null;
        private int packInfoNextToken = 0;
        @JavascriptInterface public void packInfoAsync(double lat, double lng, int radiusKm, int token) {
            synchronized (packInfoLock) {
                if (packInfoBusy) {
                    packInfoNext = new double[] { lat, lng, radiusKm };
                    packInfoNextToken = token;
                    return;
                }
                packInfoBusy = true;
            }
            new Thread(() -> {
                double la = lat, ln = lng;
                int rk = radiusKm, tk = token;
                while (true) {
                    String json = packInfoJson(la, ln, rk);
                    pushJs("window.__onPackInfo&&window.__onPackInfo(" + tk + "," + json + ")");
                    synchronized (packInfoLock) {
                        if (packInfoNext == null) { packInfoBusy = false; break; }
                        la = packInfoNext[0]; ln = packInfoNext[1];
                        rk = (int) packInfoNext[2]; tk = packInfoNextToken;
                        packInfoNext = null;
                    }
                }
            }).start();
        }

        @JavascriptInterface public String packInfo(double lat, double lng, int radiusKm) {
            return packInfoJson(lat, lng, radiusKm);
        }

        /* 1.318 (Hilal's report: before downloading his 500 km pack the
           estimate said 802 MB, after download it was 347.8 MB): the
           old flat guess (vec 30 KB / sat 14 KB for EVERY tile)
           grossly over-counted the many small desert/sea tiles.
           Per-layer, per-zoom averages measured 2026-12-18 by sampling
           real tiles from both sources around Adam, Sanaa and Cairo:
           with them Adam's 500 km pack estimates ~350 MB against the
           347.8 MB he actually downloaded, and a dense-city 50 km pack
           still estimates honestly (~162 MB sampled ~144 MB). */
        static long estTileBytes(boolean vec, int z) {
            if (vec) return z <= 9 ? 30000L : z == 10 ? 8000L : z == 11 ? 5000L : 2500L;
            return z <= 10 ? 8000L : z == 11 ? 9000L : z == 12 ? 8000L
                    : z == 13 ? 7000L : z <= 15 ? 13000L : z == 16 ? 15000L
                    : z == 17 ? 11000L : 8000L;
        }

        private String packInfoJson(double lat, double lng, int radiusKm) {
            try {
                int vec = 0, sat = 0, vecNew = 0, satNew = 0, shared = 0;
                long newBytes = 0, totalBytes = 0;
                for (int pass = 0; pass < 2; pass++) {
                    boolean isVec = pass == 0;
                    int zMax = isVec ? 13 : 18;
                    for (int z = 7; z <= zMax; z++) {
                        int[] r = tileRange(lat, lng,
                                isVec ? radiusForZVec(radiusKm, z) : radiusForZSAT(radiusKm, z), z);
                        long per = estTileBytes(isVec, z);
                        for (int x = r[0]; x <= r[1]; x++) for (int y = r[2]; y <= r[3]; y++) {
                            File f = tileFile(isVec ? "vec" : "sat", z, x, y);
                            if (isVec) vec++; else sat++;
                            totalBytes += per;
                            if (tilePresent(f, isVec) || "404".equals(etagFor(f))) shared++;
                            else { if (isVec) vecNew++; else satNew++; newBytes += per; }
                        }
                    }
                }
                int gl = missingGlyphs().size();
                JSONObject o = new JSONObject();
                o.put("tiles", vec + sat + gl);
                o.put("newTiles", vecNew + satNew + gl);
                o.put("sharedTiles", shared);
                o.put("mb", Math.round((newBytes + gl * 89000L) / 104857.6) / 10.0);
                o.put("totalMb", Math.round((totalBytes + gl * 89000L) / 104857.6) / 10.0);
                o.put("glyphs", gl > 0);
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        /* 1.244: one shared tile store — helpers. A tile counts as present
           when its file has bytes, or is a deliberately saved empty vector
           tile (known-empty desert, fingerprinted EMPTY / a real ETag). */
        private File tileFile(String layer, int z, int x, int y) {
            return new File(new File(new File(getFilesDir(), "tiles"), layer),
                    z + "/" + x + "/" + y + ("vec".equals(layer) ? ".pbf" : ".jpg"));
        }
        private boolean tilePresent(File f, boolean vec) {
            if (!f.exists()) return false;
            if (f.length() > 0) return true;
            String et = vec ? etagFor(f) : null;
            return et != null && !"404".equals(et);
        }
        /* Only a tile this session CREATED may be discarded with the
           session. A pre-existing tile that was merely refreshed/updated
           is shared with other packs and must survive a discard. */
        /* 1.245 (Hilal's report): a stopped download must survive the
           app being removed from Recents. The resume state lives in
           SharedPreferences (commit(), below) and the list of tiles
           this download session created lives in an append-only file,
           so «حذف ما نزل» still deletes exactly those tiles — never a
           shared tile — after a cold reopen. */
        private File sessionListFile() {
            return new File(getFilesDir(), "pack-session-files.txt");
        }
        private void noteSessionFile(File f, boolean existedBefore) {
            if (existedBefore) return;
            synchronized (sessionFiles) {
                if (sessionFiles.contains(f)) return;
                sessionFiles.add(f);
                try (FileOutputStream out = new FileOutputStream(sessionListFile(), true)) {
                    out.write((relTilePath(f) + "\n").getBytes("UTF-8"));
                    out.flush();
                } catch (Exception ignored) {}
            }
        }
        private void loadSessionFiles() {
            synchronized (sessionFiles) {
                if (!sessionFiles.isEmpty()) return;
                File list = sessionListFile();
                if (!list.exists()) return;
                try {
                    byte[] buf = new byte[(int) Math.min(list.length(), 4 * 1024 * 1024)];
                    try (FileInputStream in = new FileInputStream(list)) {
                        int n = in.read(buf);
                        if (n <= 0) return;
                        for (String line : new String(buf, 0, n, "UTF-8").split("\n")) {
                            String rel = line.trim();
                            if (rel.startsWith("tiles/")) {
                                File f = new File(getFilesDir(), rel);
                                if (!sessionFiles.contains(f)) sessionFiles.add(f);
                            }
                        }
                    }
                } catch (Exception ignored) {}
            }
        }
        private void clearSessionFilesPersisted() {
            synchronized (sessionFiles) { sessionFiles.clear(); }
            try { sessionListFile().delete(); } catch (Exception ignored) {}
        }
        /* Resume state (search result / centre / radius / progress of a
           stopped pack download), written with commit() — synchronous —
           so removing the app from Recents a moment later cannot lose it. */
        @JavascriptInterface public void savePackResume(String json) {
            try {
                G.p(MainActivity.this).edit()
                        .putString("pack_resume", json == null ? "" : json).commit();
            } catch (Exception ignored) {}
        }
        @JavascriptInterface public String loadPackResume() {
            try { return G.p(MainActivity.this).getString("pack_resume", ""); }
            catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void clearPackResume() {
            try { G.p(MainActivity.this).edit().remove("pack_resume").commit(); }
            catch (Exception ignored) {}
        }
        private String relTilePath(File f) {
            String pp = f.getPath();
            int i = pp.indexOf("/tiles/");
            return i >= 0 ? pp.substring(i + 1) : pp;
        }
        /* Every tile path some registered pack (except exceptIdx) or the
           Oman base skeleton still needs — the keep-set shared by pack
           deletion and session discard, so neither can break another pack. */
        /* 1.316 (Hilal's report): deleting one pack wiped every pack.
           The keep-set must FAIL SAFE: if any other pack entry cannot
           be read exactly, return null and the caller deletes NOTHING —
           a swallowed exception here used to shrink the keep-set and
           shared tiles of the surviving packs were deleted. */
        static boolean validPackEntry(JSONObject e) {
            if (e == null) return false;
            double lat = e.optDouble("lat", Double.NaN);
            double lng = e.optDouble("lng", Double.NaN);
            int r = e.optInt("radiusKm", 0);
            return Double.isFinite(lat) && Double.isFinite(lng)
                    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
                    && (r == 25 || r == 50 || r == 500);
        }
        /* 1.329 (Hilal's order): a pack whose size is zero — every tile
           already shared on the phone, so nothing new was downloaded —
           is refused entry into the downloaded-packs list. The tiles
           themselves stay; only the 0 MB registry row is rejected.
           An entry with no recorded size (legacy) is not zero. */
        static boolean isZeroPackEntry(JSONObject e) {
            return validPackEntry(e) && e.has("mb") && !(e.optDouble("mb", -1) > 0);
        }
        static String packIdentityKey(JSONObject e) {
            return e.optString("name") + "|" + e.optInt("radiusKm") + "|"
                    + Math.round(e.optDouble("lat") * 100) + "|"
                    + Math.round(e.optDouble("lng") * 100);
        }
        private java.util.HashSet<String> keepTilePathsExceptKey(String exceptKey) {
            java.util.HashSet<String> keep = new java.util.HashSet<>();
            try {
                JSONArray packs = new JSONArray(G.p(MainActivity.this).getString("packs", "[]"));
                for (int i = 0; i < packs.length(); i++) {
                    JSONObject e = packs.optJSONObject(i);
                    if (!validPackEntry(e)) return null; // fail safe: delete nothing
                    if (exceptKey != null && packIdentityKey(e).equals(exceptKey)) continue;
                    keep.addAll(packTilePaths(e.optDouble("lat"), e.optDouble("lng"),
                            e.optInt("radiusKm")));
                }
            } catch (Exception ex) { return null; }
            keep.addAll(baseSkeletonPaths());
            return keep;
        }
        private java.util.HashSet<String> keepTilePaths(int exceptIdx) {
            // Legacy index form kept only for session discard (exceptIdx -1
            // = keep every pack); pack deletion uses identity, never index.
            if (exceptIdx >= 0) return null;
            return keepTilePathsExceptKey(null);
        }
        /* Discard = delete this session's new tiles that no registered
           pack needs. A partial download later completed by an
           overlapping pack has become shared and is kept. */
        private void discardSessionFiles() {
            java.util.List<File> mine;
            synchronized (sessionFiles) {
                mine = new java.util.ArrayList<>(sessionFiles);
                sessionFiles.clear();
            }
            if (mine.isEmpty()) return;
            java.util.HashSet<String> keep = keepTilePaths(-1);
            if (keep == null) return; // 1.316: unreadable registry — delete nothing
            for (File f : mine) if (!keep.contains(relTilePath(f))) f.delete();
            try { sessionListFile().delete(); } catch (Exception ignored) {}
        }


        /* 1.281 (Hilal's order): plain pack and base-pack downloads run
           TEN fetches in parallel — the same proven pattern the smart
           update has used since 1.137 — instead of one tile at a time
           with a 30 ms sleep after each. The tiles fetched are the
           identical URLs, stored by the identical fetchTile, so quality
           and content are unchanged; only how many are asked for at
           once changes. A task cancelled/aborted before its fetch does
           NOT count as done, so the resume counter stays honest. */
        private void pushPlainProgress(int done, int total, String layer) {
            pushJs("window.__onPackProgress&&window.__onPackProgress({done:" + done
                    + ",total:" + total + ",layer:'" + layer + "'})");
        }
        private void runPackTasks(java.util.List<Runnable> tasks) {
            if (tasks.isEmpty() || packCancel) return;
            java.util.concurrent.ExecutorService pool =
                    java.util.concurrent.Executors.newFixedThreadPool(10);
            for (Runnable t : tasks) pool.execute(t);
            pool.shutdown();
            try { pool.awaitTermination(60, java.util.concurrent.TimeUnit.MINUTES); }
            catch (Exception ignored) {}
        }
        private Runnable plainSkipTask(final String layer, final int total,
                final java.util.concurrent.atomic.AtomicInteger done,
                final java.util.concurrent.atomic.AtomicBoolean abortedF) {
            return () -> {
                if (packCancel || abortedF.get()) return;
                int d = done.incrementAndGet();
                if (d % 10 == 0 || d == total) pushPlainProgress(d, total, layer);
            };
        }
        private Runnable plainFetchTask(final File f, final String url, final String layer,
                final int total, final boolean countFails, final boolean noteSession,
                final java.util.concurrent.atomic.AtomicInteger done,
                final java.util.concurrent.atomic.AtomicInteger fresh,
                final java.util.concurrent.atomic.AtomicInteger fails,
                final java.util.concurrent.atomic.AtomicInteger consecFails,
                final java.util.concurrent.atomic.AtomicLong bytes,
                final java.util.concurrent.atomic.AtomicBoolean abortedF) {
            final boolean existedBefore = f.exists();
            return () -> {
                if (packCancel || abortedF.get()) return;
                long got = fetchTile(url, f);
                if (got >= 0) { bytes.addAndGet(got); consecFails.set(0); fresh.incrementAndGet();
                    if (noteSession) noteSessionFile(f, existedBefore); }
                else if (got == -2) { consecFails.set(0); } // 1.136: a 404 proves the connection works — it must never trip the failure abort
                else if (countFails) { fails.incrementAndGet();
                    if (consecFails.incrementAndGet() >= 30) abortedF.set(true); }
                int d = done.incrementAndGet();
                if (d % 10 == 0 || d == total || "glyphs".equals(layer))
                    pushPlainProgress(d, total, layer);
            };
        }

        @JavascriptInterface public void downloadPack(final String name, final double lat,
                                                       final double lng, final int radiusKm,
                                                       final boolean refresh,
                                                       final boolean smart,
                                                       final boolean resume) {
            if (packThread != null && packThread.isAlive()) return;
            packCancel = false; packDiscard = false;
            /* 1.245: resuming a stopped download keeps its session tile
               list (loaded from disk after a cold reopen); a brand-new
               plain download starts a fresh list. Smart/full updates of
               a registered pack never clear a paused download's list. */
            if (resume) loadSessionFiles();
            else if (!refresh && !smart) clearSessionFilesPersisted();
            packThread = new Thread(() -> {
                if (smart) { smartPackDownload(name, lat, lng, radiusKm); return; }
                String[] layers = { "vec", "sat" };
                final int total = countTiles(lat, lng, radiusKm, true)
                        + countTiles(lat, lng, radiusKm, false) + missingGlyphs().size();
                final java.util.concurrent.atomic.AtomicInteger doneC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicInteger failsC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicInteger consecFailsC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicInteger freshC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicLong bytesC = new java.util.concurrent.atomic.AtomicLong(0);
                final java.util.concurrent.atomic.AtomicBoolean abortedF = new java.util.concurrent.atomic.AtomicBoolean(false);
                String tpl = null; // 1.133: declared at thread level so the completion block can store it as the pack's vec baseline
                try {
                    // Vector tiles live under a dated path published in the TileJSON — learn it first.
                    String tj = fetchText("https://tiles.openfreemap.org/planet");
                    if (tj != null) {
                        try { tpl = new JSONObject(tj).getJSONArray("tiles").getString(0); }
                        catch (Exception ignored) {}
                    }
                    if (tpl == null) abortedF.set(true);
                    if (!abortedF.get()) {
                        // 1.281: one task list — glyphs, then vec, then sat —
                        // run ten at a time by runPackTasks. Skipped (shared /
                        // known-404) tiles count as done without a fetch.
                        java.util.List<Runnable> tasks = new java.util.ArrayList<>();
                        // Label glyphs (Arabic + Latin) — downloaded once per device, kept across packs.
                        for (String[] g : missingGlyphs()) {
                            String url = "https://tiles.openfreemap.org/fonts/"
                                    + g[0].replace(" ", "%20") + "/" + g[1] + ".pbf";
                            tasks.add(plainFetchTask(glyphFile(g[0], g[1]), url, "glyphs", total,
                                    false, false, doneC, freshC, failsC, consecFailsC, bytesC, abortedF));
                        }
                        for (String layer : layers) {
                            boolean vec = layer.equals("vec");
                            int zMax = vec ? 13 : 18;
                            for (int z = 7; z <= zMax; z++) {
                                int[] r = tileRange(lat, lng,
                                        vec ? radiusForZVec(radiusKm, z) : radiusForZSAT(radiusKm, z), z);
                                for (int x = r[0]; x <= r[1]; x++) {
                                    for (int y = r[2]; y <= r[3]; y++) {
                                        File f = new File(new File(new File(getFilesDir(), "tiles"), layer),
                                                z + "/" + x + "/" + y + (vec ? ".pbf" : ".jpg"));
                                        if (!refresh && tilePresent(f, vec)) { tasks.add(plainSkipTask(layer, total, doneC, abortedF)); continue; } // 1.244: shared store — a tile another pack already brought is never re-downloaded (incl. known-empty vec)
                                        if (!refresh && "404".equals(etagFor(f))) { tasks.add(plainSkipTask(layer, total, doneC, abortedF)); continue; } // 1.244: source has no such tile — never re-ask
                                        String url = vec
                                                ? tpl.replace("{z}", "" + z).replace("{x}", "" + x).replace("{y}", "" + y)
                                                : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x;
                                        tasks.add(plainFetchTask(f, url, layer, total,
                                                true, true, doneC, freshC, failsC, consecFailsC, bytesC, abortedF));
                                    }
                                }
                            }
                        }
                        runPackTasks(tasks);
                        /* 1.298: one retry pass for tiles that failed in
                           the main pass — a single lost tile used to stay
                           a blurry square at deep zoom forever while the
                           pack registered as complete. Still-missing,
                           not-known-404 tiles of this pack are fetched
                           once more (same parallel runner); a second
                           failure is left to the on-demand heal at view
                           time. Skipped when cancelled/aborted. */
                        if (!packCancel && !abortedF.get() && failsC.get() > 0) {
                            java.util.List<Runnable> retry = new java.util.ArrayList<>();
                            for (String layer : layers) {
                                boolean vec = layer.equals("vec");
                                int zMax = vec ? 13 : 18;
                                for (int z = 7; z <= zMax; z++) {
                                    int[] r = tileRange(lat, lng,
                                            vec ? radiusForZVec(radiusKm, z) : radiusForZSAT(radiusKm, z), z);
                                    for (int x = r[0]; x <= r[1]; x++) {
                                        for (int y = r[2]; y <= r[3]; y++) {
                                            File f = new File(new File(new File(getFilesDir(), "tiles"), layer),
                                                    z + "/" + x + "/" + y + (vec ? ".pbf" : ".jpg"));
                                            if (tilePresent(f, vec) || "404".equals(etagFor(f))) continue;
                                            String url = vec
                                                    ? tpl.replace("{z}", "" + z).replace("{x}", "" + x).replace("{y}", "" + y)
                                                    : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x;
                                            retry.add(plainFetchTask(f, url, layer, total,
                                                    true, true, doneC, freshC, failsC, consecFailsC, bytesC, abortedF));
                                        }
                                    }
                                }
                            }
                            if (!retry.isEmpty()) runPackTasks(retry);
                        }
                    }
                } catch (Exception ignored) {}
                int done = doneC.get(), fails = failsC.get(), fresh = freshC.get();
                long bytes = bytesC.get();
                boolean aborted = abortedF.get();
                if (packDiscard) discardSessionFiles(); // 1.244: never delete a tile another pack needs
                JSONObject o = new JSONObject();
                try {
                    o.put("ok", !packCancel && !aborted);
                    o.put("cancelled", packCancel);
                    o.put("discarded", packDiscard);
                    o.put("tiles", done);
                    o.put("fresh", fresh);
                    o.put("fails", fails);
                    if (!packCancel && !aborted) {
                        android.content.SharedPreferences sp = G.p(MainActivity.this);
                        JSONArray packs = new JSONArray(sp.getString("packs", "[]"));
                        JSONObject pk = new JSONObject();
                        pk.put("name", name); pk.put("lat", lat); pk.put("lng", lng);
                        try { pk.put("vecTpl", tpl); } catch (Exception ignored) {} // 1.133: baseline for smart checks
                        pk.put("radiusKm", radiusKm); pk.put("at", System.currentTimeMillis());
                        double packMb = Math.round(bytes / 104857.6) / 10.0;
                        pk.put("mb", packMb);
                        /* 1.329 (Hilal's order): size zero = refused. The
                           new row is never placed; an identical pack
                           already listed with a real size keeps its row
                           untouched, and an identical 0 MB row (from
                           before this rule) is dropped. Tiles stay. */
                        boolean zeroRejected = !(packMb > 0);
                        o.put("zeroRejected", zeroRejected);
                        // Dedupe (1.42): an identical pack (same centre + radius) is
                        // refreshed, not appended as a duplicate row.
                        // 1.314 (Hilal's order): a refreshed pack keeps its
                        // original place in the list — replaced in position,
                        // never moved to the end, even on a real update.
                        String key = name + "|" + radiusKm + "|"
                                + Math.round(lat * 100) + "|" + Math.round(lng * 100);
                        JSONArray kept = new JSONArray();
                        boolean placed = false;
                        for (int i = 0; i < packs.length(); i++) {
                            JSONObject e = packs.optJSONObject(i);
                            // 1.316 general: an entry we cannot read is
                            // preserved verbatim, never silently dropped.
                            if (!validPackEntry(e)) { kept.put(packs.opt(i)); continue; }
                            String ek = e.optString("name") + "|" + e.optInt("radiusKm") + "|"
                                    + Math.round(e.optDouble("lat") * 100) + "|"
                                    + Math.round(e.optDouble("lng") * 100);
                            if (ek.equals(key)) {
                                if (zeroRejected) { if (!isZeroPackEntry(e) && !placed) { kept.put(e); placed = true; } }
                                else if (!placed) { kept.put(pk); placed = true; }
                            }
                            else kept.put(e);
                        }
                        if (!placed && !zeroRejected) kept.put(pk);
                        sp.edit().putString("packs", kept.toString()).apply();
                        o.put("mb", packMb);
                    }
                } catch (Exception ignored) {}
                if (!packCancel && !aborted && !packDiscard) clearSessionFilesPersisted(); // 1.245: completed — nothing left to discard
                saveTileETags(); // 1.133: persist sat fingerprints gathered this run
                saveTileVerified(); // 1.141
            pushJs("window.__onPackDone&&window.__onPackDone(" + o.toString() + ")");
            });
            packThread.start();
        }

        /* ---- Smart update (1.133; ONE PASS since 1.137): every tile of
           the pack is classified and, when needed, fetched in a single
           pass — one progress counter, no phases. Vector sync is decided
           by the published build stamp inside the TileJSON template;
           satellite tiles are verified by HEAD/ETag and re-fetched in
           place when changed; tiles the source answered 404 for are
           remembered and skipped; legitimately empty vector tiles are
           valid tiles, not failures. ---- */
        private void smartPackDownload(final String name, final double lat,
                                       final double lng, final int radiusKm) {
            final java.util.concurrent.atomic.AtomicInteger processed = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger updated = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger newC = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger changedC = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger syncedC = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger unverifiable = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger fastC = new java.util.concurrent.atomic.AtomicInteger(0); // 1.141
            final java.util.concurrent.atomic.AtomicInteger sourceMissing = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger fails = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicInteger consecFails = new java.util.concurrent.atomic.AtomicInteger(0);
            final java.util.concurrent.atomic.AtomicLong bytes = new java.util.concurrent.atomic.AtomicLong(0);
            final java.util.concurrent.atomic.AtomicBoolean abortedF = new java.util.concurrent.atomic.AtomicBoolean(false);
            boolean baseline = false;
            String tplNow = null, storedTpl = null;
            double storedMb = -1;
            int planTotal = 0;
            try {
                String tj = null;
                for (int attempt = 0; attempt < 2 && tj == null; attempt++) {
                    tj = fetchText("https://tiles.openfreemap.org/planet");
                    if (tj == null && attempt == 0) { try { Thread.sleep(1500); } catch (Exception ignored) {} }
                }
                if (tj != null) {
                    try { tplNow = new JSONObject(tj).getJSONArray("tiles").getString(0); }
                    catch (Exception ignored) {}
                }
                if (tplNow == null) abortedF.set(true);
                if (!abortedF.get()) {
                    for (String[] g : missingGlyphs()) {
                        if (packCancel) break;
                        String url = "https://tiles.openfreemap.org/fonts/"
                                + g[0].replace(" ", "%20") + "/" + g[1] + ".pbf";
                        long got = fetchTile(url, glyphFile(g[0], g[1]));
                        if (got >= 0) bytes.addAndGet(got);
                    }
                }
                android.content.SharedPreferences sp = G.p(MainActivity.this);
                JSONArray packs0 = new JSONArray(sp.getString("packs", "[]"));
                String key = name + "|" + radiusKm + "|"
                        + Math.round(lat * 100) + "|" + Math.round(lng * 100);
                for (int i = 0; i < packs0.length(); i++) {
                    JSONObject e = packs0.optJSONObject(i); if (e == null) continue;
                    String ek = e.optString("name") + "|" + e.optInt("radiusKm") + "|"
                            + Math.round(e.optDouble("lat") * 100) + "|" + Math.round(e.optDouble("lng") * 100);
                    if (ek.equals(key)) {
                        if (e.has("vecTpl")) storedTpl = e.optString("vecTpl");
                        storedMb = e.optDouble("mb", -1);
                    }
                }
                baseline = (storedTpl == null);
                final boolean vecChanged = !baseline && !storedTpl.equals(tplNow);
                final String tplF = tplNow;
                final int planHolder[] = new int[1];
                java.util.List<Runnable> tasks = new java.util.ArrayList<>();
                if (!abortedF.get()) {
                    for (int pass = 0; pass < 2; pass++) {
                        final boolean vec = pass == 0;
                        int zMax = vec ? 13 : 18;
                        for (int z = 7; z <= zMax; z++) {
                            int[] r = tileRange(lat, lng,
                                    vec ? radiusForZVec(radiusKm, z) : radiusForZSAT(radiusKm, z), z);
                            for (int x = r[0]; x <= r[1]; x++) {
                                for (int y = r[2]; y <= r[3]; y++) {
                                    planTotal++;
                                    final File f = new File(new File(new File(getFilesDir(), "tiles"), vec ? "vec" : "sat"),
                                            z + "/" + x + "/" + y + (vec ? ".pbf" : ".jpg"));
                                    final String url = vec
                                            ? tplF.replace("{z}", "" + z).replace("{x}", "" + x).replace("{y}", "" + y)
                                            : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x;
                                    boolean missing = !tilePresent(f, vec); // 1.137/1.244: a known-empty vec tile is present, not missing
                                    if (missing && "404".equals(etagFor(f)) && vec && !vecChanged) {
                                        // Vec 404 inside the same published build is still 404.
                                        sourceMissing.incrementAndGet(); processed.incrementAndGet();
                                    } else if (vec && !missing && !vecChanged && !baseline) {
                                        syncedC.incrementAndGet(); processed.incrementAndGet();
                                    } else if (missing) {
                                        /* 1.324 (Hilal's report: the new items were
                                           not downloaded after Update on a copied-
                                           coordinate pack): a MISSING tile is fetched
                                           directly, even when an old 404 record from
                                           an earlier pack/area sits on it. Routing it
                                           through the HEAD verification let a failed
                                           HEAD count it «unverifiable» and leave the
                                           new tile undownloaded; the fetch itself
                                           re-records 404 if the source still has
                                           nothing. (Vec 404 inside the same build is
                                           still skipped above — the estimate does
                                           not count those as new either.) */
                                        newC.incrementAndGet();
                                        tasks.add(() -> fetchSmartTile(f, url, processed, updated, newC, changedC, sourceMissing, bytes, fails, consecFails, abortedF, planHolder[0]));
                                    } else {
                                        /* 1.244 (Hilal: real tile updates): every other
                                           tile is verified against the server by its
                                           own fingerprint (HEAD ETag) and only a
                                           changed / unfingerprinted / newly-appeared
                                           tile is fetched. This covers: vec tiles
                                           after a build change (was: re-fetch all),
                                           baseline vec tiles (was: blind trust),
                                           satellite tiles with no fingerprint (was:
                                           never checked), and known-404 satellite
                                           tiles (was: skipped forever). */
                                        tasks.add(() -> verifySmartTile(f, url, vec, processed, updated, newC, changedC, syncedC, fastC, unverifiable, sourceMissing, bytes, fails, consecFails, abortedF, planHolder[0]));
                                    }
                                }
                            }
                        }
                    }
                }
                planHolder[0] = planTotal;
                if (!abortedF.get() && !tasks.isEmpty() && !packCancel) {
                    java.util.concurrent.ExecutorService pool =
                            java.util.concurrent.Executors.newFixedThreadPool(10);
                    for (Runnable t : tasks) pool.execute(t);
                    pool.shutdown();
                    try { pool.awaitTermination(60, java.util.concurrent.TimeUnit.MINUTES); }
                    catch (Exception ignored) {}
                }
            } catch (Exception ignored) {}
            if (packDiscard) discardSessionFiles(); // 1.244: shared tiles survive
            saveTileETags();
            saveTileVerified();
            JSONObject o = new JSONObject();
            try {
                boolean aborted = abortedF.get();
                o.put("ok", !packCancel && !aborted);
                o.put("cancelled", packCancel);
                o.put("discarded", packDiscard);
                o.put("smart", true);
                o.put("tiles", planTotal);
                o.put("fresh", updated.get());
                o.put("fails", fails.get());
                o.put("ready", newC.get() + changedC.get());
                o.put("newTiles", newC.get());
                o.put("changedTiles", changedC.get());
                o.put("synced", syncedC.get());
                o.put("unverifiable", unverifiable.get());
                o.put("fast", fastC.get());
                o.put("sourceMissing", sourceMissing.get());
                o.put("baseline", baseline);
                if (!packCancel && !aborted) {
                    android.content.SharedPreferences sp = G.p(MainActivity.this);
                    JSONArray packs = new JSONArray(sp.getString("packs", "[]"));
                    JSONObject pk = new JSONObject();
                    pk.put("name", name); pk.put("lat", lat); pk.put("lng", lng);
                    pk.put("radiusKm", radiusKm); pk.put("at", System.currentTimeMillis());
                    pk.put("vecTpl", tplNow);
                    /* 1.329: a stored 0 MB row does not resurrect through
                       an update — only a real fetched size re-places it. */
                    double mb = storedMb > 0 ? storedMb : Math.round(bytes.get() / 104857.6) / 10.0;
                    pk.put("mb", mb);
                    boolean zeroRejected = !(mb > 0);
                    o.put("zeroRejected", zeroRejected);
                    String key = name + "|" + radiusKm + "|"
                            + Math.round(lat * 100) + "|" + Math.round(lng * 100);
                    JSONArray kept = new JSONArray();
                    java.util.HashSet<String> myVec = vecTilePaths(lat, lng, radiusKm);
                    /* 1.314 (Hilal's order): the updated pack keeps its
                       original place in the list, replaced in position and
                       never moved to the end, even when the update really
                       fetched new tiles. */
                    boolean placed = false;
                    for (int i = 0; i < packs.length(); i++) {
                        JSONObject e = packs.optJSONObject(i);
                        if (!validPackEntry(e)) { kept.put(packs.opt(i)); continue; } // 1.316: preserve unreadable entries
                        String ek = e.optString("name") + "|" + e.optInt("radiusKm") + "|"
                                + Math.round(e.optDouble("lat") * 100) + "|" + Math.round(e.optDouble("lng") * 100);
                        if (ek.equals(key)) { if (!placed && !zeroRejected) { kept.put(pk); placed = true; } }
                        else {
                            /* 1.244: a pack whose vector tiles are a subset of
                               this just-verified pack shares those very tiles,
                               so its build baseline advances too — updating it
                               later will not re-fetch the same tiles again. */
                            if (isSubsetPaths(vecTilePaths(e.optDouble("lat"),
                                    e.optDouble("lng"), e.optInt("radiusKm")), myVec))
                                e.put("vecTpl", tplNow);
                            kept.put(e);
                        }
                    }
                    if (!placed && !zeroRejected) kept.put(pk);
                    sp.edit().putString("packs", kept.toString()).apply();
                    o.put("mb", mb);
                }
            } catch (Exception ignored) {}
            pushJs("window.__onPackDone&&window.__onPackDone(" + o.toString() + ")");
        }

        private void pushSmartProgress(int done, int total, int updatedCount) {
            pushJs("window.__onPackProgress&&window.__onPackProgress({done:" + done
                    + ",total:" + total + ",updated:" + updatedCount + "})");
        }

        private void fetchSmartTile(File f, String url,
                java.util.concurrent.atomic.AtomicInteger processed,
                java.util.concurrent.atomic.AtomicInteger updated,
                java.util.concurrent.atomic.AtomicInteger newC,
                java.util.concurrent.atomic.AtomicInteger changedC,
                java.util.concurrent.atomic.AtomicInteger sourceMissing,
                java.util.concurrent.atomic.AtomicLong bytes,
                java.util.concurrent.atomic.AtomicInteger fails,
                java.util.concurrent.atomic.AtomicInteger consecFails,
                java.util.concurrent.atomic.AtomicBoolean abortedF,
                int planTotal) {
            if (!packCancel && !abortedF.get()) {
                boolean existedBefore = f.exists();
                long got = fetchTile(url, f);
                if (got >= 0) { bytes.addAndGet(got); updated.incrementAndGet(); consecFails.set(0);
                    noteSessionFile(f, existedBefore); }
                else if (got == -2) { consecFails.set(0); sourceMissing.incrementAndGet(); }
                else { fails.incrementAndGet(); if (consecFails.incrementAndGet() >= 30) abortedF.set(true); }
            }
            int d = processed.incrementAndGet();
            if (d % 10 == 0) pushSmartProgress(d, planTotal, updated.get());
        }

        /* 1.244: verify one existing (or known-404) tile against the
           server with a HEAD request and fetch it only when it really
           changed, has no fingerprint to compare, or has appeared at the
           source since it 404'd. Satellite tiles verified within 7 days
           keep their fast path (1.141). A tile the source no longer has
           is kept locally — offline it is still the best map available. */
        private void verifySmartTile(File f, String url, boolean vec,
                java.util.concurrent.atomic.AtomicInteger processed,
                java.util.concurrent.atomic.AtomicInteger updated,
                java.util.concurrent.atomic.AtomicInteger newC,
                java.util.concurrent.atomic.AtomicInteger changedC,
                java.util.concurrent.atomic.AtomicInteger syncedC,
                java.util.concurrent.atomic.AtomicInteger fastC,
                java.util.concurrent.atomic.AtomicInteger unverifiable,
                java.util.concurrent.atomic.AtomicInteger sourceMissing,
                java.util.concurrent.atomic.AtomicLong bytes,
                java.util.concurrent.atomic.AtomicInteger fails,
                java.util.concurrent.atomic.AtomicInteger consecFails,
                java.util.concurrent.atomic.AtomicBoolean abortedF,
                int planTotal) {
            boolean fetched = false;
            if (!packCancel && !abortedF.get()) {
                boolean present = tilePresent(f, vec);
                Long va = vec ? null : verifiedAt(f);
                if (present && va != null
                        && System.currentTimeMillis() - va.longValue() < VERIFIED_TTL_MS) {
                    fastC.incrementAndGet(); syncedC.incrementAndGet();
                } else {
                    String[] head = headInfo(url); // {status, etag, length}
                    String stored = etagFor(f);
                    if (head == null && !present) {
                        // 1.324: no local copy and HEAD unreachable — try
                        // the fetch itself rather than leaving a new tile
                        // undownloaded after an update.
                        newC.incrementAndGet();
                        fetchSmartTile(f, url, processed, updated, newC, changedC, sourceMissing, bytes, fails, consecFails, abortedF, planTotal);
                        fetched = true;
                    } else if (head == null) {
                        // Server unreachable for this tile: keep the local
                        // copy, count it honestly, never claim sync.
                        unverifiable.incrementAndGet();
                    } else if ("404".equals(head[0])) {
                        recordTile404(f);
                        sourceMissing.incrementAndGet();
                        if (present) syncedC.incrementAndGet(); // local copy kept
                    } else if (!present) {
                        // Known-404 tile has appeared at the source.
                        newC.incrementAndGet();
                        fetchSmartTile(f, url, processed, updated, newC, changedC, sourceMissing, bytes, fails, consecFails, abortedF, planTotal);
                        fetched = true;
                    } else if (vec && f.length() == 0 && "0".equals(head[2])) {
                        syncedC.incrementAndGet(); // still a legitimately empty vec tile
                    } else if (stored != null && !"404".equals(stored)
                            && !"EMPTY".equals(stored) && stored.equals(head[1])) {
                        if (!vec) recordVerified(f);
                        syncedC.incrementAndGet();
                    } else {
                        // Changed, or no fingerprint to prove otherwise:
                        // fetch it once — the fetch plants the fingerprint.
                        if (stored == null || "EMPTY".equals(stored)) unverifiable.incrementAndGet();
                        changedC.incrementAndGet();
                        fetchSmartTile(f, url, processed, updated, newC, changedC, sourceMissing, bytes, fails, consecFails, abortedF, planTotal);
                        fetched = true;
                    }
                }
            }
            if (!fetched) {
                int d = processed.incrementAndGet();
                if (d % 25 == 0) pushSmartProgress(d, planTotal, updated.get());
            }
        }

        /* ---- Country base pack (1.34): all of Oman at wide zooms only, so zooming out
           beyond a detailed pack still shows the country. vec z7-10, sat z7-9. ---- */
        private int[] tileRangeBbox(int z) {
            return new int[]{ tileX(52.0, z), tileX(59.9, z), tileY(26.6, z), tileY(16.4, z) };
        }

        private int countBbox(boolean vec) {
            int t = 0;
            int zMax = vec ? 10 : 9;
            for (int z = 7; z <= zMax; z++) {
                int[] r = tileRangeBbox(z);
                t += (r[1] - r[0] + 1) * (r[3] - r[2] + 1);
            }
            return t;
        }

        @JavascriptInterface public void downloadBase() {
            if (packThread != null && packThread.isAlive()) return;
            packCancel = false; packDiscard = false;
            clearSessionFilesPersisted();
            packThread = new Thread(() -> {
                final int total = countBbox(true) + countBbox(false) + missingGlyphs().size();
                final java.util.concurrent.atomic.AtomicInteger doneC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicInteger failsC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicInteger consecFailsC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicInteger freshC = new java.util.concurrent.atomic.AtomicInteger(0);
                final java.util.concurrent.atomic.AtomicLong bytesC = new java.util.concurrent.atomic.AtomicLong(0);
                final java.util.concurrent.atomic.AtomicBoolean abortedF = new java.util.concurrent.atomic.AtomicBoolean(false);
                try {
                    String tpl = null;
                    String tj = fetchText("https://tiles.openfreemap.org/planet");
                    if (tj != null) {
                        try { tpl = new JSONObject(tj).getJSONArray("tiles").getString(0); }
                        catch (Exception ignored) {}
                    }
                    if (tpl == null) abortedF.set(true);
                    if (!abortedF.get()) {
                        // 1.281: same ten-at-a-time task list as downloadPack.
                        java.util.List<Runnable> tasks = new java.util.ArrayList<>();
                        for (String[] g : missingGlyphs()) {
                            String url = "https://tiles.openfreemap.org/fonts/"
                                    + g[0].replace(" ", "%20") + "/" + g[1] + ".pbf";
                            tasks.add(plainFetchTask(glyphFile(g[0], g[1]), url, "glyphs", total,
                                    false, false, doneC, freshC, failsC, consecFailsC, bytesC, abortedF));
                        }
                        String[] layers = { "vec", "sat" };
                        for (String layer : layers) {
                            boolean vec = layer.equals("vec");
                            int zMax = vec ? 10 : 9;
                            for (int z = 7; z <= zMax; z++) {
                                int[] r = tileRangeBbox(z);
                                for (int x = r[0]; x <= r[1]; x++) {
                                    for (int y = r[2]; y <= r[3]; y++) {
                                        File f = new File(new File(new File(getFilesDir(), "tiles"), layer),
                                                z + "/" + x + "/" + y + (vec ? ".pbf" : ".jpg"));
                                        if (tilePresent(f, vec) || "404".equals(etagFor(f))) { tasks.add(plainSkipTask(layer, total, doneC, abortedF)); continue; } // 1.244: shared store + known-404 — never re-download
                                        String url = vec
                                                ? tpl.replace("{z}", "" + z).replace("{x}", "" + x).replace("{y}", "" + y)
                                                : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x;
                                        tasks.add(plainFetchTask(f, url, layer, total,
                                                true, true, doneC, freshC, failsC, consecFailsC, bytesC, abortedF));
                                    }
                                }
                            }
                        }
                        runPackTasks(tasks);
                    }
                } catch (Exception ignored) {}
                int done = doneC.get(), fails = failsC.get(), fresh = freshC.get();
                boolean aborted = abortedF.get();
                if (packDiscard) discardSessionFiles(); // 1.244: never delete a tile another pack needs
                JSONObject o = new JSONObject();
                try {
                    o.put("ok", !packCancel && !aborted);
                    o.put("cancelled", packCancel);
                    o.put("base", true);
                    o.put("tiles", done);
                    o.put("fresh", fresh);
                    o.put("fails", fails);
                } catch (Exception ignored) {}
                pushJs("window.__onPackDone&&window.__onPackDone(" + o.toString() + ")");
            });
            packThread.start();
        }

        @JavascriptInterface public void cancelPack() { packCancel = true; }

        @JavascriptInterface public void cancelPackDiscard() {
            if (packThread != null && packThread.isAlive()) {
                packDiscard = true; packCancel = true;
            } else {
                loadSessionFiles(); // 1.245: after a cold reopen the list is on disk
                discardSessionFiles(); // 1.244: shared tiles survive
            }
        }

        @JavascriptInterface public void openLocationSettings() {
            try { startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); }
            catch (Exception e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
        }

        @JavascriptInterface public String mapStats() {
            try {
                JSONObject o = new JSONObject();
                o.put("vec", countFiles(new File(getFilesDir(), "tiles/vec")));
                o.put("sat", countFiles(new File(getFilesDir(), "tiles/sat")));
                o.put("glyphs", countFiles(new File(getFilesDir(), "glyphs")));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface public String listPacks() {
            try {
                JSONObject o = new JSONObject();
                android.content.SharedPreferences sp = G.p(MainActivity.this);
                // Dedupe (1.42) for DISPLAY only. 1.316 general: listing
                // never rewrites the registry — a read path must not be
                // able to drop a pack entry. Deletion is by identity.
                // 1.329 (Hilal's order) is the one deliberate exception:
                // a 0 MB row registered before the zero-size refusal is
                // dropped from the list (registry + display); its tiles
                // are not touched, and unreadable entries are preserved
                // verbatim exactly as in 1.316.
                JSONArray rawPacks = new JSONArray(sp.getString("packs", "[]"));
                java.util.LinkedHashMap<String, JSONObject> byKey = new java.util.LinkedHashMap<>();
                JSONArray keptRaw = new JSONArray();
                boolean droppedZero = false;
                for (int i = 0; i < rawPacks.length(); i++) {
                    JSONObject e = rawPacks.optJSONObject(i);
                    if (isZeroPackEntry(e)) { droppedZero = true; continue; }
                    keptRaw.put(rawPacks.opt(i));
                    if (e == null) continue;
                    String k = e.optString("name") + "|" + e.optInt("radiusKm") + "|"
                            + Math.round(e.optDouble("lat") * 100) + "|"
                            + Math.round(e.optDouble("lng") * 100);
                    byKey.remove(k); byKey.put(k, e);
                }
                if (droppedZero)
                    sp.edit().putString("packs", keptRaw.toString()).apply();
                JSONArray packs = new JSONArray();
                for (JSONObject e : byKey.values()) packs.put(e);
                o.put("packs", packs);
                o.put("tilesMB", Math.round(dirSize(new File(getFilesDir(), "tiles")) / 104857.6) / 10.0);
                loadSessionFiles(); // 1.245: partial count survives Recents removal
                int partial = 0;
                synchronized (sessionFiles) { for (File f : sessionFiles) if (f.exists()) partial++; }
                o.put("partialTiles", partial);
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        /* Every tile path a regular pack (centre + radius) can own — mirrors the
           downloadPack loops, plus legacy vec z14 from the 1.28–1.31 packs. */
        static java.util.HashSet<String> packTilePaths(double lat, double lng, int radiusKm) {
            java.util.HashSet<String> out = new java.util.HashSet<>();
            for (int z = 7; z <= 14; z++) {
                int[] r = tileRange(lat, lng, radiusForZVec(radiusKm, z), z);
                for (int x = r[0]; x <= r[1]; x++) for (int y = r[2]; y <= r[3]; y++)
                    out.add("tiles/vec/" + z + "/" + x + "/" + y + ".pbf");
            }
            for (int z = 7; z <= 18; z++) {
                int[] r = tileRange(lat, lng, radiusForZSAT(radiusKm, z), z);
                for (int x = r[0]; x <= r[1]; x++) for (int y = r[2]; y <= r[3]; y++)
                    out.add("tiles/sat/" + z + "/" + x + "/" + y + ".jpg");
            }
            return out;
        }

        /* Vector tile paths a pack's smart update verifies (z7–13). */
        static java.util.HashSet<String> vecTilePaths(double lat, double lng, int radiusKm) {
            java.util.HashSet<String> out = new java.util.HashSet<>();
            for (int z = 7; z <= 13; z++) {
                int[] r = tileRange(lat, lng, radiusForZVec(radiusKm, z), z);
                for (int x = r[0]; x <= r[1]; x++) for (int y = r[2]; y <= r[3]; y++)
                    out.add("tiles/vec/" + z + "/" + x + "/" + y + ".pbf");
            }
            return out;
        }
        static boolean isSubsetPaths(java.util.Set<String> a, java.util.Set<String> b) {
            return b.containsAll(a);
        }

        /* Real pack deletion (1.43): stops a running download first, then deletes the
           tiles that belong ONLY to this pack. Tiles shared with other registered packs
           and the shared far-zoom skeleton (vec z7–10 / sat z7–9 over the Oman bbox,
           which the base pack also uses) are kept — «مسح الكل» remains the nuclear option. */
        /* 1.316 (Hilal's report): deletion is by pack IDENTITY
           (name+radius+centre), never by list index — an index taken
           from a rendered list can point at a different pack after a
           download finishes or the list is deduped, and one tap then
           removes the wrong pack. Only entries with that exact identity
           leave the registry; every other pack stays, and only tiles
           no surviving pack (or the base skeleton) needs are deleted.
           The registry is committed BEFORE any tile is touched, so a
           failure mid-way can only leave orphan tiles, never a pack
           whose tiles are gone. */
        @JavascriptInterface public String deletePackTiles(String identityJson) {
            if (packThread != null && packThread.isAlive()) {
                packCancel = true;
                try { packThread.join(4000); } catch (Exception ignored) {}
                if (packThread.isAlive()) return "{\"ok\":false}";
            }
            try {
                JSONObject want = new JSONObject(identityJson);
                if (!validPackEntry(want)) return "{\"ok\":false}";
                String key = packIdentityKey(want);
                android.content.SharedPreferences sp = G.p(MainActivity.this);
                JSONArray packs = new JSONArray(sp.getString("packs", "[]"));
                JSONObject victim = null;
                JSONArray keptPacks = new JSONArray();
                for (int i = 0; i < packs.length(); i++) {
                    JSONObject e = packs.optJSONObject(i);
                    if (!validPackEntry(e)) return "{\"ok\":false}"; // fail safe
                    if (packIdentityKey(e).equals(key)) { if (victim == null) victim = e; }
                    else keptPacks.put(e);
                }
                if (victim == null) return "{\"ok\":false}";
                java.util.HashSet<String> keep = keepTilePathsExceptKey(key);
                if (keep == null) return "{\"ok\":false}";
                java.util.HashSet<String> mine = packTilePaths(victim.optDouble("lat"),
                        victim.optDouble("lng"), victim.optInt("radiusKm"));
                mine.removeAll(keep);
                if (!sp.edit().putString("packs", keptPacks.toString()).commit())
                    return "{\"ok\":false}";
                long freed = 0; int del = 0;
                File root = getFilesDir();
                for (String rel : mine) {
                    File f = new File(root, rel);
                    if (f.exists()) { freed += f.length(); if (f.delete()) del++; }
                }
                JSONObject o = new JSONObject();
                o.put("ok", true); o.put("deleted", del);
                o.put("remainingPacks", keptPacks.length());
                o.put("mb", Math.round(freed / 104857.6) / 10.0);
                return o.toString();
            } catch (Exception e) { return "{\"ok\":false}"; }
        }

        /* 1.316 general: erasing EVERYTHING needs the explicit token
           the two-step armed button sends; a stray call does nothing. */
        @JavascriptInterface public void clearTiles(String confirmToken) {
            if (!"ERASE_ALL_PACKS".equals(confirmToken)) return;
            deleteRecursive(new File(getFilesDir(), "tiles"));
            // 1.244: fingerprints describe tiles that no longer exist —
            // a stale 404/ETag must never block a fresh download.
            synchronized (etagMap()) { etagMap().clear(); }
            synchronized (verifiedMap()) { verifiedMap().clear(); }
            new File(getFilesDir(), "tile-etags.json").delete();
            new File(getFilesDir(), "tile-verified.json").delete();
            verifiedDirty = false;
            clearSessionFilesPersisted(); // 1.245
            G.p(MainActivity.this).edit().putString("packs", "[]")
                    .remove("pack_resume").commit();
        }
    }

    /* ---------- map helpers ---------- */
    private volatile boolean packCancel = false;
    private volatile boolean packDiscard = false;
    private Thread packThread = null;
    private final java.util.List<File> sessionFiles = new java.util.ArrayList<>();

    /* MapLibre fetches tiles/glyphs via fetch/XHR from a file:// page — without an
       Access-Control-Allow-Origin header the WebView refuses the intercepted
       responses as cross-origin and the map stays blank. Every local response
       therefore carries ACAO:* (1.29). */
    private static String mimeFor(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    private WebResourceResponse localResp(String mime, InputStream data, int status) {
        java.util.Map<String, String> h = new java.util.HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse(mime, null, status,
                status == 200 ? "OK" : "Not Found", h, data);
    }

    private void pushJs(final String js) {
        if (web == null) return;
        web.post(() -> { try { web.evaluateJavascript(js, null); } catch (Exception ignored) {} });
    }

    /* 1.244: the shared far-zoom skeleton (Oman base pack) tile paths —
       kept by pack deletion and session discard alike. */
    static java.util.HashSet<String> baseSkeletonPaths() {
        java.util.HashSet<String> keep = new java.util.HashSet<>();
        for (int z = 7; z <= 10; z++) {
            int[] r = new int[]{ tileX(52.0, z), tileX(59.9, z), tileY(26.6, z), tileY(16.4, z) };
            for (int x = r[0]; x <= r[1]; x++) for (int y = r[2]; y <= r[3]; y++)
                keep.add("tiles/vec/" + z + "/" + x + "/" + y + ".pbf");
        }
        for (int z = 7; z <= 9; z++) {
            int[] r = new int[]{ tileX(52.0, z), tileX(59.9, z), tileY(26.6, z), tileY(16.4, z) };
            for (int x = r[0]; x <= r[1]; x++) for (int y = r[2]; y <= r[3]; y++)
                keep.add("tiles/sat/" + z + "/" + x + "/" + y + ".jpg");
        }
        return keep;
    }

    /* 1.291 (Hilal's order): high quality (sat z14-15) reaches 50 km in
       both the 50 km and 500 km packs; medium quality (sat z11-13) reaches
       300 km in the 500 km pack. Measured around Sanaa with the app's own
       estimate (vec 30 KB / sat 14 KB per tile): 50 km pack 55 -> 169 MB,
       500 km pack 150 -> 745 MB (43,821 tiles); around Adam 59 -> 183 MB
       and 168 -> 809 MB. The estimate shown before download declares the
       real size, and shared tiles are never re-downloaded. */
    static double radiusForZ(int radiusKm, int z) {
        if (radiusKm >= 500) return z <= 10 ? 500 : 300;
        return radiusKm;
    }

    /* Vector taper follows the same tiers: street detail z14 to 50 km,
       z13 to 150 km, z11-12 medium detail to 300 km. */
    static double radiusForZVec(int radiusKm, int z) {
        if (z >= 14) return Math.min(radiusKm, 50);
        if (z == 13) return Math.min(radiusKm, 150);
        if (z >= 11) return Math.min(radiusKm, 300);
        return radiusKm;
    }

    /* Satellite depth: medium z11-13 to 300 km in the 500 km pack (full
       radius in smaller packs), high z14-15 to 50 km.
       1.123: building-level detail z16-18 within 2 km of the centre — Esri serves
       native imagery there (measured ~2.3x the detail of an upscaled parent). */
    static double radiusForZSAT(int radiusKm, int z) {
        if (z >= 16) return Math.min(radiusKm, 2);
        if (z >= 14) return Math.min(radiusKm, 50);
        return radiusForZ(radiusKm, z);
    }

    private int countTiles(double lat, double lng, int radiusKm, boolean vec) {
        int t = 0;
        int zMax = vec ? 13 : 18;
        for (int z = 7; z <= zMax; z++) {
            int[] r = tileRange(lat, lng, vec ? radiusForZVec(radiusKm, z) : radiusForZSAT(radiusKm, z), z);
            t += (r[1] - r[0] + 1) * (r[3] - r[2] + 1);
        }
        return t;
    }

    /* ---------- label glyphs (downloaded once per device) ---------- */
    static final String[] GLYPH_FONTS = { "Noto Sans Regular", "Noto Sans Bold", "Noto Sans Italic" };
    static final String[] GLYPH_RANGES = { "0-255", "256-511", "512-767", "768-1023", "1024-1279",
            "1280-1535", "1536-1791", "1792-2047", "2048-2303", "2304-2559", "2560-2815", "8192-8447",
            "8448-8703", "8704-8959", "64256-64511", "64512-64767", "64768-65023", "65024-65279",
            "65280-65535" };

    private File glyphFile(String font, String range) {
        return new File(new File(new File(getFilesDir(), "glyphs"),
                font.replaceAll("[^A-Za-z0-9]", "_")), range + ".pbf");
    }

    private java.util.List<String[]> missingGlyphs() {
        java.util.List<String[]> out = new java.util.ArrayList<>();
        for (String f : GLYPH_FONTS) for (String r : GLYPH_RANGES)
            if (!glyphFile(f, r).exists()) out.add(new String[] { f, r });
        return out;
    }

    private String fetchText(String url) {
        HttpURLConnection c = null;
        boolean reusable = false; // 1.281: body fully read -> pooled connection is reused, no fresh TLS handshake
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(12000); c.setReadTimeout(12000);
            c.setRequestProperty("User-Agent", "AlHaris-Guardian/1.28 (free offline safety maps)");
            c.setRequestProperty("Accept-Encoding", "identity"); // 1.67: server declares the gzip-compressed length (631) while the stream delivers the raw tile (729) — transparent gzip made the 1.66 length check fail every tile and abort packs
            if (c.getResponseCode() != 200) { drainQuietly(c); reusable = true; return null; }
            InputStream in = c.getInputStream();
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int r;
            while ((r = in.read(buf)) > 0) bos.write(buf, 0, r);
            in.close(); reusable = true;
            return bos.toString("UTF-8");
        } catch (Exception e) { return null; }
        finally { if (c != null && !reusable) c.disconnect(); }
    }

    /* 1.281: consume an error body so its keep-alive connection returns
       to the pool instead of being torn down. */
    private static void drainQuietly(HttpURLConnection c) {
        try {
            InputStream in = c.getErrorStream();
            if (in == null) return;
            byte[] buf = new byte[4096];
            while (in.read(buf) > 0) { /* discard */ }
            in.close();
        } catch (Exception ignored) {}
    }

    static int tileX(double lng, int z) {
        int n = 1 << z;
        return Math.max(0, Math.min(n - 1, (int) Math.floor((lng + 180) / 360.0 * n)));
    }

    static int tileY(double lat, int z) {
        int n = 1 << z;
        return Math.max(0, Math.min(n - 1, (int) Math.floor((1 - Math.log(Math.tan(Math.toRadians(lat))
                + 1 / Math.cos(Math.toRadians(lat))) / Math.PI) / 2 * n)));
    }

    static int[] tileRange(double lat, double lng, double rKm, int z) {
        double dLat = rKm / 111.32;
        double dLng = rKm / (111.32 * Math.cos(Math.toRadians(lat)));
        int n = 1 << z;
        int x0 = (int) Math.floor((lng - dLng + 180) / 360.0 * n);
        int x1 = (int) Math.floor((lng + dLng + 180) / 360.0 * n);
        int y0 = (int) Math.floor((1 - Math.log(Math.tan(Math.toRadians(lat + dLat))
                + 1 / Math.cos(Math.toRadians(lat + dLat))) / Math.PI) / 2 * n);
        int y1 = (int) Math.floor((1 - Math.log(Math.tan(Math.toRadians(lat - dLat))
                + 1 / Math.cos(Math.toRadians(lat - dLat))) / Math.PI) / 2 * n);
        x0 = Math.max(0, Math.min(n - 1, x0)); x1 = Math.max(0, Math.min(n - 1, x1));
        y0 = Math.max(0, Math.min(n - 1, y0)); y1 = Math.max(0, Math.min(n - 1, y1));
        return new int[] { x0, x1, y0, y1 };
    }

    /* 1.137: one automatic retry for transient failures — on a flaky
       connection a single dropped fetch used to fail a tile until the
       next manual run. 404s are definitive and never retried. */
    /* 1.298: a sat tile counts as present only if it is really a JPEG
       (magic FF D8) — a truncated/corrupt file served as-is renders as
       a blank or parent-stretched square at deep zoom. */
    private static boolean isJpeg(File f) {
        try {
            if (!f.exists() || f.length() < 3) return false;
            FileInputStream in = new FileInputStream(f);
            int a = in.read(), b = in.read();
            in.close();
            return a == 0xFF && b == 0xD8;
        } catch (Exception e) { return false; }
    }

    /* 1.298: negative cache for on-demand hole healing — one attempt
       per tile per 10 minutes, so offline panning never stalls on
       repeated fetches of a tile the source does not have. */
    private static final java.util.concurrent.ConcurrentHashMap<String, Long> healTried =
            new java.util.concurrent.ConcurrentHashMap<>();
    private boolean healSatTile(int z, int x, int y, File dest) {
        String k = z + "/" + x + "/" + y;
        long now = System.currentTimeMillis();
        Long last = healTried.get(k);
        if (last != null && now - last < 10 * 60 * 1000L) return false;
        healTried.put(k, now);
        String url = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/"
                + z + "/" + y + "/" + x;
        long got = fetchTileOnce(url, dest, 4000, 6000);
        if (got >= 0 && isJpeg(dest)) { saveTileETags(); saveTileVerified(); return true; }
        return false;
    }

    private long fetchTile(String url, File dest) {
        long r = fetchTileOnce(url, dest);
        if (r == -1) {
            try { Thread.sleep(700); } catch (Exception ignored) {}
            r = fetchTileOnce(url, dest);
        }
        return r;
    }

    private long fetchTileOnce(String url, File dest) { return fetchTileOnce(url, dest, 12000, 12000); }

    private long fetchTileOnce(String url, File dest, int connMs, int readMs) {
        HttpURLConnection c = null;
        boolean reusable = false; // 1.281: as fetchText — a fully-read body returns its connection to the pool
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(connMs); c.setReadTimeout(readMs);
            c.setRequestProperty("User-Agent", "AlHaris-Guardian/1.28 (free offline safety maps)");
            c.setRequestProperty("Accept-Encoding", "identity"); // 1.67: same as fetchTile
            int rc = c.getResponseCode();
            if (rc != 200) { drainQuietly(c); reusable = true; if (rc == 404) { recordTile404(dest); return -2; } return -1; } // 1.136: -2 = the source simply has no such tile (desert zooms beyond Esri/OSM coverage) — recorded so checks skip it forever
            final String etagHdr = c.getHeaderField("ETag"); // 1.133: sat-tile fingerprint for smart updates
            long declared = c.getContentLengthLong();
            dest.getParentFile().mkdirs();
            File tmp = new File(dest.getPath() + ".tmp");
            InputStream in = c.getInputStream();
            FileOutputStream out = new FileOutputStream(tmp);
            byte[] buf = new byte[8192]; int r; long total = 0;
            while ((r = in.read(buf)) > 0) { out.write(buf, 0, r); total += r; }
            out.close(); in.close(); reusable = true;
            // 1.66: a connection that dies mid-body ends the stream quietly —
            // without this check the truncated half-tile was saved as complete
            // and rendered as a permanently blank map tile (undecodable .pbf).
            if (declared > 0 && total != declared) { tmp.delete(); return -1; }
            // 1.65: an empty body is a FAILED fetch, never a tile — a 0-byte
            // .pbf saved as "done" renders as a permanently blank map tile.
            if (total == 0 && !dest.getPath().contains("/tiles/vec/")) { tmp.delete(); return -1; } // 1.137: a 0-byte VECTOR tile is a legitimate empty tile (nothing mapped there — measured: exactly the 13 perpetually failing z13 desert tiles); sat/glyph empties stay failures. A mid-body drop is still caught by the declared-length check above or by an exception.
            if (!tmp.renameTo(dest)) { tmp.delete(); return -1; }
            if (etagHdr != null) recordTileETag(dest, etagHdr); // 1.133
            if (dest.getPath().contains("/tiles/sat/")) recordVerified(dest); // 1.141: freshly fetched = verified now
            else if (total == 0) recordTileETag(dest, "EMPTY"); // 1.137: a deliberately saved empty vec tile
            return total;

        } catch (Exception e) { return -1; }
        finally { if (c != null && !reusable) c.disconnect(); }
    }

    /* ---- Tile fingerprints (1.133): ETags of satellite tiles, recorded at
       fetch time so a later smart update can verify each tile with a HEAD
       request instead of re-downloading it. ---- */
    private java.util.Map<String, String> tileETags = null;

    private synchronized java.util.Map<String, String> etagMap() {
        if (tileETags == null) {
            tileETags = new java.util.HashMap<>();
            try {
                File f = new File(getFilesDir(), "tile-etags.json");
                if (f.exists()) {
                    java.io.FileInputStream in = new java.io.FileInputStream(f);
                    byte[] buf = new byte[(int) f.length()];
                    int off = 0, r;
                    while ((r = in.read(buf, off, buf.length - off)) > 0) off += r;
                    in.close();
                    JSONObject o = new JSONObject(new String(buf, "UTF-8"));
                    java.util.Iterator<String> it = o.keys();
                    while (it.hasNext()) { String k = it.next(); tileETags.put(k, o.optString(k)); }
                }
            } catch (Exception ignored) {}
        }
        return tileETags;
    }

    private static String etagKeyFor(File dest) {
        String pp = dest.getPath();
        int i = pp.indexOf("/tiles/sat/");
        if (i >= 0) return "sat/" + pp.substring(i + 11).replace(".jpg", "");
        i = pp.indexOf("/tiles/vec/");
        if (i >= 0) return "vec/" + pp.substring(i + 11).replace(".pbf", "");
        return null;
    }

    /* 1.136: tiles the source answered 404 for are remembered under the
       sentinel etag "404" so future checks/downloads skip them at once. */
    private void recordTile404(File dest) {
        String k = etagKeyFor(dest);
        if (k == null) return;
        synchronized (etagMap()) { etagMap().put(k, "404"); }
    }

    private void recordTileETag(File dest, String etag) {
        String k = etagKeyFor(dest);
        if (k == null) return;
        synchronized (etagMap()) { etagMap().put(k, etag); }
    }

    private String etagFor(File dest) {
        String k = etagKeyFor(dest);
        if (k == null) return null;
        synchronized (etagMap()) { return etagMap().get(k); }
    }

    /* 1.141: satellite verification cache (approved by Hilal in the
       1.140 audit). Esri offers no change feed, so a smart check HEADs
       every fingerprinted sat tile — minutes on a 500 km pack. A tile
       whose HEAD matched, or which was freshly fetched, within the
       last 7 days is trusted without asking the server. The first
       check on a device still verifies everything once and plants
       the stamps; a failed HEAD never plants one. */
    private java.util.Map<String, Long> verifiedMap;
    private volatile boolean verifiedDirty;
    private static final long VERIFIED_TTL_MS = 7L * 24 * 3600 * 1000;
    private synchronized java.util.Map<String, Long> verifiedMap() {
        if (verifiedMap == null) {
            verifiedMap = new java.util.HashMap<>();
            try {
                File f = new File(getFilesDir(), "tile-verified.json");
                if (f.isFile()) {
                    byte[] b = new byte[(int) f.length()];
                    java.io.FileInputStream in = new java.io.FileInputStream(f);
                    int off = 0;
                    while (off < b.length) { int r = in.read(b, off, b.length - off); if (r < 0) break; off += r; }
                    in.close();
                    JSONObject o = new JSONObject(new String(b, "UTF-8"));
                    java.util.Iterator<String> it = o.keys();
                    while (it.hasNext()) { String k = it.next(); verifiedMap.put(k, o.optLong(k, 0)); }
                }
            } catch (Exception ignored) {}
        }
        return verifiedMap;
    }
    private Long verifiedAt(File dest) {
        String k = etagKeyFor(dest);
        if (k == null) return null;
        synchronized (verifiedMap()) { return verifiedMap().get(k); }
    }
    private void recordVerified(File dest) {
        String k = etagKeyFor(dest);
        if (k == null) return;
        synchronized (verifiedMap()) { verifiedMap().put(k, System.currentTimeMillis()); }
        verifiedDirty = true;
    }
    private void saveTileVerified() {
        if (!verifiedDirty) return;
        try {
            java.util.Map<String, Long> m;
            synchronized (verifiedMap()) { m = new java.util.HashMap<>(verifiedMap()); }
            JSONObject o = new JSONObject();
            for (java.util.Map.Entry<String, Long> e : m.entrySet())
                o.put(e.getKey(), e.getValue().longValue());
            File f = new File(getFilesDir(), "tile-verified.json");
            java.io.FileOutputStream out = new java.io.FileOutputStream(f);
            out.write(o.toString().getBytes("UTF-8"));
            out.close();
            verifiedDirty = false;
        } catch (Exception ignored) {}
    }

    private void saveTileETags() {
        try {
            java.util.Map<String, String> m;
            synchronized (etagMap()) { m = new java.util.HashMap<>(etagMap()); }
            JSONObject o = new JSONObject(m);
            File f = new File(getFilesDir(), "tile-etags.json");
            java.io.FileOutputStream out = new java.io.FileOutputStream(f);
            out.write(o.toString().getBytes("UTF-8"));
            out.close();
        } catch (Exception ignored) {}
    }

    /* 1.244: HEAD with status — {status, etag, contentLength}, or null
       when the server could not be reached at all. Distinguishing a real
       404 from a dead connection is what makes tile updates honest. */
    private String[] headInfo(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("HEAD");
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", "AlHaris-Guardian/1.244 (smart map update check)");
            int rc = c.getResponseCode();
            if (rc == 404) return new String[]{ "404", null, null };
            if (rc != 200) return null;
            return new String[]{ "200", c.getHeaderField("ETag"),
                    String.valueOf(c.getContentLengthLong()) };
        } catch (Exception e) { return null; }
        finally { /* pooled connection reuse, as headETag */ }
    }

    private String headETag(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("HEAD");
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", "AlHaris-Guardian/1.133 (smart map update check)");
            if (c.getResponseCode() != 200) return null;
            return c.getHeaderField("ETag");
        } catch (Exception e) { return null; }
        finally { /* 1.136: no disconnect() — the runtime pools the connection, so the next HEAD to the same host reuses it instead of a fresh TLS handshake */ }
    }

    static int countFiles(File f) {
        if (f == null || !f.exists()) return 0;
        if (f.isFile()) return 1;
        int n = 0;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) n += countFiles(k);
        return n;
    }

    static long dirSize(File f) {
        if (f == null || !f.exists()) return 0;
        if (f.isFile()) return f.length();
        long s = 0;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) s += dirSize(k);
        return s;
    }

    static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) for (File k : kids) deleteRecursive(k);
        }
        f.delete();
    }
}
