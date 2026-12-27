package it.forge30.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.hardware.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONArray;

/** Contenitore nativo: l'app è tutta dentro il pacchetto, la rete serve solo per caricare il diario su GitHub. */
public class MainActivity extends Activity {
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static volatile boolean visible = false;
  private WebView web;
  private TextToSpeech tts;
  private boolean ttsReady = false;
  private PermissionRequest camera;
  private ValueCallback<Uri[]> files;
  private volatile double heading = Double.NaN; // direzione della camera dietro, in gradi antiorari: serve allo scan video
  private final SensorEventListener turn = new SensorEventListener() {
    private final float[] r = new float[9];
    @Override public void onSensorChanged(SensorEvent e) { SensorManager.getRotationMatrixFromVector(r, e.values); heading = Math.toDegrees(Math.atan2(r[2], -r[5])); }
    @Override public void onAccuracyChanged(Sensor s, int a) { }
  };
  private volatile byte[] shared; // file ricevuto dal menu Condividi, letto una volta sola dall'interfaccia

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    Alarms.channels(this);
    web = new WebView(this);
    web.setBackgroundColor(0xFF0F1214);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(0xFF0F1214);
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    setContentView(root);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      root.setOnApplyWindowInsetsListener((v, w) -> {
        Insets b = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        v.setPadding(b.left, b.top, b.right, b.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
    web.addJavascriptInterface(new Bridge(), "ForgeNative");
    web.setWebViewClient(new Client());
    web.setWebChromeClient(new Chrome());
    tts = new TextToSpeech(this, r -> {
      if (r != TextToSpeech.SUCCESS) return;
      int l = tts.setLanguage(Locale.ITALIAN);
      tts.setSpeechRate(1.1f);
      ttsReady = l >= TextToSpeech.LANG_AVAILABLE;
    });
    if (state == null) receive(getIntent());
    web.loadUrl(HOME);
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); receive(i); }

  @SuppressWarnings("deprecation")
  private void receive(Intent i) {
    if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
    Object x = Intent.ACTION_SEND.equals(i.getAction()) ? i.getParcelableExtra(Intent.EXTRA_STREAM) : Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : null;
    if (!(x instanceof Uri) || !"content".equals(((Uri) x).getScheme())) return;
    Uri u = (Uri) x;
    new Thread(() -> {
      try (InputStream in = getContentResolver().openInputStream(u)) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > 40_000_000) throw new IOException("troppo grande"); }
        shared = o.toByteArray();
        runOnUiThread(() -> web.evaluateJavascript("window.forgeOpen&&window.forgeOpen()", null));
      } catch (Exception e) {
        runOnUiThread(() -> android.widget.Toast.makeText(this, "File non leggibile.", android.widget.Toast.LENGTH_LONG).show());
      }
    }).start();
  }

  private static String type(String p) {
    int i = p.lastIndexOf('.');
    switch (i < 0 ? "" : p.substring(i + 1)) {
      case "html": return "text/html";
      case "js": case "mjs": return "text/javascript";
      case "css": return "text/css";
      case "svg": return "image/svg+xml";
      case "webp": return "image/webp";
      case "png": return "image/png";
      case "woff2": return "font/woff2";
      case "wasm": return "application/wasm";
      case "webmanifest": return "application/manifest+json";
      default: return "application/octet-stream";
    }
  }

  private class Client extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      if (!HOST.equals(u.getHost())) return null;
      String p = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
      if (p.equals("/incoming")) {
        byte[] b = shared; shared = null;
        return b == null ? new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]))
          : new WebResourceResponse("application/octet-stream", null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(b));
      }
      try {
        String t = type(p);
        return new WebResourceResponse(t, t.startsWith("text/") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), getAssets().open("www" + p));
      } catch (IOException e) {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
      }
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
      if (HOST.equals(r.getUrl().getHost())) return false;
      if ("https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* nessun browser */ }
      return true;
    }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
  }

  private class Chrome extends WebChromeClient {
    @Override public void onPermissionRequest(PermissionRequest r) {
      boolean ok = HOST.equals(r.getOrigin().getHost()) && r.getResources().length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0]);
      if (!ok) { r.deny(); return; }
      if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
      else { camera = r; requestPermissions(new String[] {Manifest.permission.CAMERA}, 1); }
    }
    @Override public boolean onJsConfirm(WebView v, String url, String m, JsResult r) {
      new AlertDialog.Builder(MainActivity.this).setMessage(m).setPositiveButton("Sì", (d, w) -> r.confirm()).setNegativeButton("Annulla", (d, w) -> r.cancel()).setOnCancelListener(d -> r.cancel()).show();
      return true;
    }
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (files != null) files.onReceiveValue(null);
      files = cb;
      String t = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/") ? "image/*" : "*/*";
      try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(t), 2); }
      catch (ActivityNotFoundException e) { files = null; return false; }
      return true;
    }
  }

  @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
    if (code == 1 && camera != null) {
      if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) camera.grant(camera.getResources()); else camera.deny();
      camera = null;
    }
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code == 2 && files != null) {
      files.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[] {data.getData()} : null);
      files = null;
    }
  }

  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.forgeBack&&window.forgeBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }

  @Override protected void onResume() { super.onResume(); visible = true; web.onResume(); }
  @Override protected void onPause() { visible = false; compass(false); super.onPause(); }
  private void compass(boolean on) {
    SensorManager m = getSystemService(SensorManager.class);
    m.unregisterListener(turn);
    heading = Double.NaN;
    Sensor s = on ? m.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR) : null;
    if (s != null) m.registerListener(turn, s, SensorManager.SENSOR_DELAY_GAME);
  }
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); }
  @Override protected void onDestroy() { if (tts != null) tts.shutdown(); web.destroy(); super.onDestroy(); }

  /** Funzioni del telefono disponibili all'interfaccia. */
  private class Bridge {
    @JavascriptInterface public String version() {
      try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; }
    }
    @JavascriptInterface public boolean incoming() { return shared != null; }
    @JavascriptInterface public void speak(String t, boolean flush) { if (ttsReady) tts.speak(t, flush ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, "f"); }
    @JavascriptInterface public void hush() { if (ttsReady) tts.stop(); }
    @JavascriptInterface public void vibrate(String pattern) {
      try {
        JSONArray a = new JSONArray(pattern);
        long[] p = new long[a.length() + 1];
        for (int i = 0; i < a.length(); i++) p[i + 1] = Math.min(2000, Math.max(0, a.getLong(i)));
        getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(p, -1));
      } catch (Exception e) { /* vibrazione non disponibile */ }
    }
    @JavascriptInterface public void awake(boolean on) {
      runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
    }
    @JavascriptInterface public void compass(boolean on) { runOnUiThread(() -> MainActivity.this.compass(on)); }
    @JavascriptInterface public double heading() { return heading; }
    @JavascriptInterface public void askNotifications() {
      if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
        runOnUiThread(() -> requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 3));
    }
    @JavascriptInterface public void restStart(double until, String title, String text) { Alarms.rest(MainActivity.this, (long) until, title, text); }
    @JavascriptInterface public void restStop() { Alarms.restStop(MainActivity.this); }
    @JavascriptInterface public void reminders(String json) { Alarms.reminders(MainActivity.this, json); }
    @JavascriptInterface public String save(String name, String text) {
      String n = name.replaceAll("[^A-Za-z0-9._-]", "_");
      byte[] b = text.getBytes(StandardCharsets.UTF_8);
      try {
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues v = new ContentValues();
          v.put(MediaStore.Downloads.DISPLAY_NAME, n);
          v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
          Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
          try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); }
          return "Salvato nella cartella Download.";
        }
        File f = new File(getExternalFilesDir(null), n);
        try (OutputStream o = new FileOutputStream(f)) { o.write(b); }
        return "Salvato in " + f.getPath();
      } catch (Exception e) { return "Salvataggio non riuscito."; }
    }
  }
}
