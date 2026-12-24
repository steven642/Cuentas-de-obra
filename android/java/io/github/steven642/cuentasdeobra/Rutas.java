package io.github.steven642.cuentasdeobra;

/** Lo que no depende de Android: qué archivo se pide y de qué tipo es. */
final class Rutas {
    static final String SITIO = "https://steven642.github.io", RUTA = "/cuentas-de-obra/";

    private Rutas() { }

    static String tipo(String n) {
        String e = n.substring(n.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        switch (e) {
            case "html": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "txt": return "text/plain";
            case "wasm": return "application/wasm";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            case "pdf": return "application/pdf";
            case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            default: return "application/octet-stream";
        }
    }

    static boolean esTexto(String tipo) {
        return tipo.startsWith("text/") || tipo.equals("application/json") || tipo.equals("application/manifest+json") || tipo.equals("image/svg+xml");
    }

    /** De la dirección a la carpeta interna. Vacío es la página principal; null, algo que no se debe entregar. */
    static String limpia(String camino) {
        if (camino == null || !camino.startsWith(RUTA)) return null;
        String r = camino.substring(RUTA.length());
        if (r.contains("..") || r.contains("//") || r.indexOf('\\') >= 0 || r.startsWith("/")) return null;
        return r.isEmpty() ? "index.html" : r;
    }

    /** Un nombre de archivo sin nada que pueda salirse de su carpeta. */
    static String nombre(String n, String siFalta) {
        String s = n == null ? "" : n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", " ").trim();
        while (s.startsWith(".")) s = s.substring(1);
        if (s.length() > 120) s = s.substring(s.length() - 120);
        return s.isEmpty() ? siFalta : s;
    }

    /** Un texto escrito como lo entiende JavaScript. */
    static String js(String s) {
        if (s == null) return "\"\"";
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32 || c == '<' || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }

    /** Versión del motor web del celular; 0 si no se sabe. */
    static int motor(String agente) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrom(?:e|ium)/(\\d+)").matcher(agente == null ? "" : agente);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }
}
