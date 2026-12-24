package io.github.steven642.cuentasdeobra;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Muestra Cuentas de obra. La aplicación viene completa dentro del APK (assets/app) y se abre bajo una dirección
 * fija, así las cuentas guardadas siguen en su sitio al actualizar. Aquí solo está lo que la página no puede hacer
 * sola: la cámara, la voz, guardar en Descargas, enviar a WhatsApp, recibir archivos y el botón Atrás.
 */
public class Inicio extends Activity {
    static final int FOTO = 1, VOZ = 2, GUARDA = 3, MINIMO = 106;
    static final String CARPETA = "Cuentas de obra";

    private WebView web;
    private ValueCallback<Uri[]> espera;
    private String camara;
    private String porGuardar;
    private boolean lista;
    private int cuenta;
    private final List<String> llegadas = new ArrayList<String>();

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle antes) {
        super.onCreate(antes);
        if (antes != null) { camara = antes.getString("camara"); porGuardar = antes.getString("porGuardar"); }
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // el componente que muestra páginas falta o se está actualizando
            TextView t = new TextView(this);
            t.setText(R.string.sinweb);
            t.setTextSize(20);
            t.setPadding(60, 120, 60, 60);
            setContentView(t);
            return;
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setUseWideViewPort(true);
        s.setSupportMultipleWindows(false);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        if (s.getTextZoom() > 130) s.setTextZoom(130); // letra grande del celular, hasta donde todo sigue cabiendo
        web.setBackgroundColor(Color.parseColor("#ff6a2b"));
        web.setWebViewClient(new Paginas());
        web.setWebChromeClient(new Escoge());
        web.addJavascriptInterface(new Puente(), "Android");
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        String dir = antes == null ? null : antes.getString("dir");
        web.loadUrl(dir != null && dir.startsWith(Rutas.SITIO + Rutas.RUTA) ? dir : Rutas.SITIO + Rutas.RUTA);
        int m = Rutas.motor(s.getUserAgentString());
        if (m > 0 && m < MINIMO) avisaViejo();
        if (antes == null) { limpiaCache(); mira(getIntent()); }
    }

    private void avisaViejo() {
        new AlertDialog.Builder(this).setTitle(R.string.viejo).setMessage(R.string.viejo2)
            .setPositiveButton(R.string.actualizar, new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface d, int k) { abre(Uri.parse("market://details?id=com.google.android.webview")); }
            }).setNegativeButton(R.string.luego, null).show();
    }

    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putString("camara", camara);
        b.putString("porGuardar", porGuardar);
        if (web != null) b.putString("dir", web.getUrl());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); mira(i); }

    @Override protected void onDestroy() {
        if (espera != null) { espera.onReceiveValue(null); espera = null; }
        if (web != null) {
            if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        String u = web.getUrl();
        if (u != null && u.startsWith(Rutas.SITIO) && !enInicio(u) && web.canGoBack()) { web.goBack(); return; } // nota de privacidad
        web.evaluateJavascript("window.atras?window.atras():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); }
        });
    }

    private static boolean enInicio(String u) {
        int k = u.indexOf('#');
        String b = k < 0 ? u : u.substring(0, k);
        return b.equals(Rutas.SITIO + Rutas.RUTA) || b.equals(Rutas.SITIO + Rutas.RUTA + "index.html");
    }

    private void abre(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { aviso(R.string.nada); }
    }

    private void aviso(int t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    // ---------- La página: sale de dentro del APK ----------
    private class Paginas extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!Rutas.SITIO.equals(u.getScheme() + "://" + u.getHost())) return null;
            String r = Rutas.limpia(u.getPath());
            if (r == null) return nada();
            try {
                if (r.equals("_respaldo.json")) return da(r, new FileInputStream(respaldo()));
                if (r.startsWith("_entra/")) return da(r, new FileInputStream(new File(new File(getCacheDir(), "entra"), Rutas.nombre(r.substring(7), "x"))));
                return da(r, getAssets().open("app/" + r));
            } catch (IOException e) {
                return nada();
            }
        }

        private WebResourceResponse da(String r, InputStream e) {
            String t = Rutas.tipo(r);
            Map<String, String> c = new HashMap<String, String>();
            c.put("Cache-Control", "no-cache");
            c.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(t, Rutas.esTexto(t) ? "utf-8" : null, 200, "OK", c, e);
        }

        private WebResourceResponse nada() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        // Los enlaces de afuera (WhatsApp, la tienda) se abren en su propia aplicación (Android 7 en adelante)
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (u.toString().startsWith(Rutas.SITIO + Rutas.RUTA)) return false;
            String e = u.getScheme();
            if ("https".equals(e) || "http".equals(e) || "mailto".equals(e) || "tel".equals(e)) abre(u);
            return true;
        }

        @Override public void onPageStarted(WebView v, String u, android.graphics.Bitmap b) { lista = false; }

        @Override public void onPageFinished(WebView v, String u) { if (enInicio(u)) { lista = true; entrega(); } }

        // Si al celular le falta memoria y cierra la página, se vuelve a abrir en vez de caerse
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (web != null) {
                if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
                web.destroy();
                web = null;
            }
            recreate();
            return true;
        }
    }

    // ---------- Tomar la foto o escoger un archivo ----------
    private class Escoge extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (espera != null) espera.onReceiveValue(null);
            espera = cb;
            boolean copia = false;
            if (p.getAcceptTypes() != null) for (String a : p.getAcceptTypes()) if (a != null && a.contains("json")) copia = true;
            try {
                if (p.isCaptureEnabled() && !copia) {
                    File d = new File(getCacheDir(), "camara");
                    d.mkdirs();
                    File f = new File(d, "foto-" + System.currentTimeMillis() + ".jpg");
                    camara = f.getAbsolutePath();
                    Uri u = Archivos.uri(Inicio.this, f);
                    Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    i.putExtra(MediaStore.EXTRA_OUTPUT, u);
                    i.setClipData(ClipData.newRawUri("", u));
                    i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(i, FOTO);
                } else {
                    camara = null;
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(copia ? "*/*" : "image/*");
                    startActivityForResult(Intent.createChooser(i, getString(copia ? R.string.escogecopia : R.string.escogefoto)), FOTO);
                }
            } catch (ActivityNotFoundException e) {
                camara = null;
                espera = null;
                cb.onReceiveValue(null);
                aviso(R.string.nada);
            }
            return true;
        }
    }

    @Override protected void onActivityResult(int que, int bien, Intent d) {
        super.onActivityResult(que, bien, d);
        if (que == FOTO) {
            Uri u = null;
            File f = camara == null ? null : new File(camara);
            if (bien == RESULT_OK) u = f != null && f.length() > 0 ? Archivos.uri(this, f) : d == null ? null : d.getData();
            camara = null;
            if (espera != null) {
                espera.onReceiveValue(u == null ? null : new Uri[]{u});
                espera = null;
            } else if (u != null) recibe(u, "image/jpeg"); // el celular cerró la aplicación mientras se tomaba la foto
        } else if (que == VOZ) {
            ArrayList<String> l = bien == RESULT_OK && d != null ? d.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            dile("window.nube&&nube.dicho&&nube.dicho(" + Rutas.js(l == null || l.isEmpty() ? "" : l.get(0)) + ",'')");
        } else if (que == GUARDA) {
            Uri u = bien == RESULT_OK && d != null ? d.getData() : null;
            if (u != null && porGuardar != null) {
                try {
                    copia(new FileInputStream(porGuardar), getContentResolver().openOutputStream(u));
                    aviso(R.string.guardado);
                } catch (Exception e) {
                    aviso(R.string.noguardado);
                }
            }
            porGuardar = null;
        }
    }

    private void dile(final String js) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(js, null); } });
    }

    // ---------- Lo que otra aplicación nos manda ----------
    private void mira(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        Uri u = null;
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            Object o = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (o instanceof Uri) u = (Uri) o;
        } else if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
        if (u != null && "content".equals(u.getScheme()) && !Archivos.DUENO.equals(u.getAuthority())) recibe(u, i.getType());
    }

    private void recibe(final Uri u, final String tipo) {
        new Thread(new Runnable() {
            @Override public void run() {
                String n = null, t = null;
                try { t = getContentResolver().getType(u); } catch (RuntimeException e) { }
                if (t == null) t = tipo;
                try {
                    Cursor c = getContentResolver().query(u, new String[]{"_display_name"}, null, null, null);
                    if (c != null) { try { if (c.moveToFirst()) n = c.getString(0); } finally { c.close(); } }
                } catch (RuntimeException e) { }
                try {
                    File d = new File(getCacheDir(), "entra");
                    d.mkdirs();
                    String k = String.valueOf(System.currentTimeMillis()) + "-" + (++cuenta);
                    copia(getContentResolver().openInputStream(u), new FileOutputStream(new File(d, k)));
                    final String js = "window.nube&&nube.llega(" + Rutas.js("_entra/" + k) + "," + Rutas.js(t) + "," + Rutas.js(n) + ")";
                    runOnUiThread(new Runnable() { @Override public void run() { llegadas.add(js); entrega(); } });
                } catch (Exception e) {
                    runOnUiThread(new Runnable() { @Override public void run() { aviso(R.string.noabre); } });
                }
            }
        }).start();
    }

    private void entrega() {
        if (!lista || web == null) return;
        for (String js : llegadas) web.evaluateJavascript(js, null);
        llegadas.clear();
    }

    // ---------- Archivos ----------
    private File respaldo() { return new File(new File(getFilesDir(), "respaldo"), "copia.json"); }

    static void copia(InputStream e, OutputStream s) throws IOException {
        if (e == null || s == null) throw new IOException("sin acceso");
        try {
            byte[] b = new byte[65536];
            int k;
            while ((k = e.read(b)) > 0) s.write(b, 0, k);
            s.flush();
        } finally {
            try { e.close(); } finally { s.close(); }
        }
    }

    static void borra(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) borra(x);
        f.delete();
    }

    private void limpiaCache() { for (String d : new String[]{"salida", "entra", "camara"}) borra(new File(getCacheDir(), d)); }

    /** Android 10 en adelante: a Descargas, sin pedir permiso. */
    private Uri enDescargas(File f) {
        ContentResolver r = getContentResolver();
        ContentValues v = new ContentValues();
        v.put("_display_name", f.getName());
        v.put("mime_type", Rutas.tipo(f.getName()));
        v.put("relative_path", "Download/" + CARPETA);
        v.put("is_pending", 1);
        Uri u = null;
        try {
            u = r.insert(Uri.parse("content://media/external/downloads"), v);
            if (u == null) return null;
            copia(new FileInputStream(f), r.openOutputStream(u));
            v.clear();
            v.put("is_pending", 0);
            r.update(u, v, null, null);
            return u;
        } catch (Exception e) {
            if (u != null) try { r.delete(u, null, null); } catch (RuntimeException x) { }
            return null;
        }
    }

    /** Lo que la página puede pedirle al celular. Se llama como window.Android. */
    public class Puente {
        private int n;

        private File archivo(String id) {
            if (id == null || !id.matches("s\\d+")) return null;
            File[] l = new File(new File(getCacheDir(), "salida"), id).listFiles();
            return l == null || l.length == 0 ? null : l[0];
        }

        @JavascriptInterface public synchronized String abre(String nombre, String tipo) {
            String id = "s" + (++n);
            File d = new File(new File(getCacheDir(), "salida"), id);
            borra(d);
            try {
                return d.mkdirs() && new File(d, Rutas.nombre(nombre, "archivo")).createNewFile() ? id : "";
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface public boolean trozo(String id, String b64) {
            File f = archivo(id);
            if (f == null) return false;
            try {
                FileOutputStream o = new FileOutputStream(f, true);
                try { o.write(Base64.decode(b64, Base64.DEFAULT)); } finally { o.close(); }
                return true;
            } catch (IOException e) {
                return false;
            }
        }

        @JavascriptInterface public String guarda(String id) {
            final File f = archivo(id);
            if (f == null) return "No se pudo guardar el archivo.";
            if (Build.VERSION.SDK_INT >= 29) return enDescargas(f) != null ? "ok" : "No se pudo guardar. Revisa si queda espacio en el celular.";
            porGuardar = f.getAbsolutePath(); // en celulares más viejos la persona escoge dónde
            final Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(Rutas.tipo(f.getName()));
            i.putExtra(Intent.EXTRA_TITLE, f.getName());
            lanza(i, GUARDA);
            return "elige";
        }

        @JavascriptInterface public void comparte(String id) {
            File f = archivo(id);
            if (f == null) return;
            Uri u = Archivos.uri(Inicio.this, f);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType(Rutas.tipo(f.getName()));
            i.putExtra(Intent.EXTRA_STREAM, u);
            i.setClipData(ClipData.newRawUri(f.getName(), u));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            lanza(Intent.createChooser(i, getString(R.string.enviar)), 0);
        }

        /** Un mensaje para WhatsApp; si no está, para la aplicación que la persona escoja. */
        @JavascriptInterface public void texto(final String t) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, t);
                    for (String p : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
                        try { startActivity(new Intent(i).setPackage(p)); return; } catch (ActivityNotFoundException e) { }
                    }
                    try { startActivity(Intent.createChooser(i, getString(R.string.enviar))); } catch (ActivityNotFoundException e) { aviso(R.string.nada); }
                }
            });
        }

        /** Copia de cada día, sin fotos: una dentro de la aplicación y otra en Descargas, que reemplaza la de hace una semana. */
        @JavascriptInterface public String auto(String id) {
            File f = archivo(id);
            if (f == null) return "no";
            File c = respaldo(), t = new File(c.getParentFile(), "copia.tmp");
            c.getParentFile().mkdirs();
            try { copia(new FileInputStream(f), new FileOutputStream(t)); } catch (IOException e) { return "no"; }
            if (!t.renameTo(c)) return "no";
            if (Build.VERSION.SDK_INT < 29) return "ok";
            SharedPreferences p = getSharedPreferences("copias", MODE_PRIVATE);
            String ant = p.getString(f.getName(), null);
            if (ant != null) try { getContentResolver().delete(Uri.parse(ant), null, null); } catch (RuntimeException e) { }
            Uri u = enDescargas(f);
            p.edit().putString(f.getName(), u == null ? null : u.toString()).apply();
            return u == null ? "no" : "ok";
        }

        @JavascriptInterface public boolean hayRespaldo() { return respaldo().length() > 2; }

        @JavascriptInterface public void olvida() { borra(respaldo().getParentFile()); }

        @JavascriptInterface public boolean tieneVoz() { return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).resolveActivity(getPackageManager()) != null; }

        @JavascriptInterface public boolean escucha() {
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-CO");
            i.putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.habla));
            lanza(i, VOZ);
            return true;
        }

        private void lanza(final Intent i, final int que) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        if (que == 0) startActivity(i); else startActivityForResult(i, que);
                    } catch (ActivityNotFoundException e) {
                        aviso(R.string.nada);
                        if (que == VOZ) dile("window.nube&&nube.dicho&&nube.dicho('','')");
                    }
                }
            });
        }
    }
}
