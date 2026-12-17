package ru.tablebook.app;

import java.io.*;
import java.net.URL;
import java.security.*;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;

/** Only download from our release channel. No arbitrary URLs from the WebView or manifest. */
final class UpdateRelease {
    static final String BASE = "https://github.com/callestiahalle-web/Table-book/releases/";
    static final String MANIFEST = BASE + "latest/download/update.json";
    final int code;
    final String name, hash;
    final long bytes;

    UpdateRelease(int code, String name, String hash, long bytes) throws IOException {
        if (code <= 0 || !name.matches("[0-9]{1,5}[.][0-9]{1,5}[.][0-9]{1,5}")
                || !hash.matches("[a-f0-9]{64}") || bytes <= 0 || bytes > 128L * 1024 * 1024)
            throw new IOException("Invalid release metadata");
        this.code = code;
        this.name = name;
        this.hash = hash;
        this.bytes = bytes;
    }

    String url() {
        return BASE + "download/android-v" + name + "/Table-book-" + name + ".apk";
    }

    boolean matches(long current, long downloaded, String version, String pkg,
                    String expectedPackage, boolean authorizedSigner) {
        return code > current && code == downloaded && name.equals(version)
                && expectedPackage.equals(pkg) && authorizedSigner;
    }

    boolean stillCurrent(UpdateRelease published) {
        return published != null && code == published.code && bytes == published.bytes
                && name.equals(published.name) && hash.equals(published.hash);
    }

    static void fetch(String address, OutputStream out, long limit) throws IOException {
        URL url = new URL(address);
        for (int i = 0; i < 6; i++) {
            String host = url.getHost();
            if (!"https".equals(url.getProtocol()) || !("github.com".equals(host)
                    || "release-assets.githubusercontent.com".equals(host)
                    || "objects.githubusercontent.com".equals(host)))
                throw new IOException("Unexpected redirect");
            HttpsURLConnection c = (HttpsURLConnection) url.openConnection();
            try {
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(12000);
                c.setReadTimeout(25000);
                c.setUseCaches(false);
            c.setRequestProperty("Cache-Control", "no-cache");
                c.setRequestProperty("User-Agent", "TableBook-Android");
                c.setRequestProperty("Accept-Encoding", "identity");
                int status = c.getResponseCode();
                if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                    url = new URL(url, c.getHeaderField("Location"));
                    continue;
                }
                if (status != 200 || c.getContentLengthLong() > limit) throw new IOException("HTTP " + status);
                try (InputStream in = c.getInputStream()) {
                    copy(in, out, limit);
                }
                return;
            } finally {
                c.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    static void copy(InputStream in, OutputStream out, long limit) throws IOException {
        byte[] buffer = new byte[32768];
        for (int n; (n = in.read(buffer)) != -1;) {
            limit -= n;
            if (limit < 0 || Thread.currentThread().isInterrupted()) throw new IOException("Download aborted");
            out.write(buffer, 0, n);
        }
    }

    boolean intact(File apk) throws IOException, NoSuchAlgorithmException {
        if (!apk.isFile() || apk.length() != bytes) return false;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(apk)) {
            byte[] buf = new byte[32768];
            for (int n; (n = in.read(buf)) != -1;) digest.update(buf, 0, n);
        }
        StringBuilder actual = new StringBuilder();
        for (byte b : digest.digest()) actual.append(String.format(Locale.ROOT, "%02x", b & 255));
        return hash.equals(actual.toString());
    }
}
