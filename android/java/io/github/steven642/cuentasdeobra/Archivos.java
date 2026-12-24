package io.github.steven642.cuentasdeobra;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

/** Presta un archivo de la aplicación a otra (WhatsApp, la cámara), solo mientras dura el envío. */
public class Archivos extends ContentProvider {
    static final String DUENO = "io.github.steven642.cuentasdeobra.archivos";

    /** content://…/salida/3/cuentas.xlsx apunta a cache/salida/3/cuentas.xlsx */
    static Uri uri(Context c, File f) {
        String base = c.getCacheDir().getAbsolutePath() + "/", r = f.getAbsolutePath();
        Uri.Builder u = new Uri.Builder().scheme("content").authority(DUENO);
        for (String p : r.substring(base.length()).split("/")) u.appendPath(p);
        return u.build();
    }

    private File archivo(Uri u) throws FileNotFoundException {
        try {
            File base = getContext().getCacheDir().getCanonicalFile(), f = new File(base, u.getPath()).getCanonicalFile();
            String r = f.getPath();
            if (!r.startsWith(base.getPath() + "/salida/") && !r.startsWith(base.getPath() + "/camara/")) throw new FileNotFoundException(u.toString());
            return f;
        } catch (FileNotFoundException e) {
            throw e;
        } catch (IOException e) {
            throw new FileNotFoundException(u.toString());
        }
    }

    @Override public boolean onCreate() { return true; }

    @Override public ParcelFileDescriptor openFile(Uri u, String modo) throws FileNotFoundException {
        return ParcelFileDescriptor.open(archivo(u), ParcelFileDescriptor.parseMode(modo));
    }

    @Override public String getType(Uri u) {
        String n = u.getLastPathSegment();
        return Rutas.tipo(n == null ? "" : n);
    }

    @Override public Cursor query(Uri u, String[] pide, String que, String[] args, String orden) {
        String[] c = pide == null ? new String[]{"_display_name", "_size"} : pide;
        Object[] v = new Object[c.length];
        try {
            File f = archivo(u);
            for (int i = 0; i < c.length; i++) v[i] = "_display_name".equals(c[i]) ? f.getName() : "_size".equals(c[i]) ? (Object) f.length() : null;
        } catch (FileNotFoundException e) {
            return null;
        }
        MatrixCursor m = new MatrixCursor(c, 1);
        m.addRow(v);
        return m;
    }

    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String q, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String q, String[] a) { return 0; }
}
