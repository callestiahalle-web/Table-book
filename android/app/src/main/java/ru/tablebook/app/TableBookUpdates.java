package ru.tablebook.app;

import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.widget.Toast;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.concurrent.*;
import org.json.JSONObject;

@CapacitorPlugin(name = "TableBookUpdates")
public class TableBookUpdates extends Plugin {
    private static final long CHECK_INTERVAL = TimeUnit.HOURS.toMillis(3);
    private final Handler timer = new Handler(Looper.getMainLooper());
    private final Runnable poll = this::scheduleCheck;
    private long nextCheck;
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private boolean busy, foreground, manual;
    private UpdateRelease afterSettings;
    private long pauseCount;
    private Runnable pending;
    private AlertDialog progress;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("app-updates", Context.MODE_PRIVATE);
    }

    @Override protected void handleOnResume() {
        foreground = true;
        if (pending != null) {
            Runnable result = pending;
            pending = null;
            result.run();
        } else if (afterSettings != null) {
            UpdateRelease release = afterSettings;
            afterSettings = null;
            if (canInstall()) prepare(release);
            else toast("Установка не разрешена. Обновление можно повторить позже.");
        }
        scheduleCheck();
    }

    // Check on cold start, keep checking while visible, and catch up on resume.
    private void scheduleCheck() {
        timer.removeCallbacks(poll);
        if (!foreground || busy) return;
        long remaining = nextCheck - SystemClock.elapsedRealtime();
        if (remaining > 0) timer.postDelayed(poll, remaining);
        else startCheck(false);
    }

    @Override protected void handleOnPause() {
        pauseCount++;
        foreground = false;
        timer.removeCallbacks(poll);
    }

    @Override protected void handleOnDestroy() {
        foreground = false;
        timer.removeCallbacks(poll);
        pending = null;
        if (progress != null) progress.dismiss();
    }

    private void ui(Runnable result) {
        getActivity().runOnUiThread(() -> {
            if (getActivity().isFinishing() || getActivity().isDestroyed()) return;
            if (foreground) result.run();
            else pending = result;
        });
    }

    private JSObject availableVersion() {
        JSObject result = new JSObject();
        try {
            PackageInfo app = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            if (prefs().getInt("availableCode", 0) > PackageInfoCompat.getLongVersionCode(app))
                result.put("version", prefs().getString("availableName", ""));
        } catch (PackageManager.NameNotFoundException ignored) {}
        return result;
    }

    @PluginMethod public void available(PluginCall call) {
        call.resolve(availableVersion());
    }

    @PluginMethod public void check(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!busy) startCheck(true);
            else {
                manual = true;
                toast("Проверка уже идёт…");
            }
            call.resolve();
        });
    }

    private void toast(String message) {
        Toast.makeText(getContext(), message, Toast.LENGTH_SHORT).show();
    }

    // Older apps only understand the top-level bridge. The bridge and newer
    // apps read the nested release. Missing/null means that delivery is paused.
    private UpdateRelease published() throws Exception {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        UpdateRelease.fetch(UpdateRelease.MANIFEST, data, 8192);
        JSONObject root = new JSONObject(data.toString("UTF-8"));
        if (root.isNull("current")) return null;
        JSONObject json = root.getJSONObject("current");
        UpdateRelease release = new UpdateRelease(json.getInt("versionCode"), json.getString("versionName"),
                json.getString("sha256"), json.getLong("size"));
        if (release.code <= 53) throw new IOException("Invalid post-bridge release");
        return release;
    }

    private void startCheck(boolean requested) {
        timer.removeCallbacks(poll);
        busy = true;
        manual = requested;
        if (requested) toast("Проверяю обновления…");
        IO.execute(() -> {
            try {
                PackageInfo installed = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
                UpdateRelease release = published();
                boolean newer = release != null && release.code > PackageInfoCompat.getLongVersionCode(installed);
                new File(getContext().getCacheDir(), "tablebook-update.apk").delete();
                if (!newer) apk().delete();
                prefs().edit()
                        .putInt("availableCode", newer ? release.code : 0)
                        .putString("availableName", newer ? release.name : "").apply();
                ui(() -> {
                    finishCheck();
                    notifyListeners("availability", availableVersion());
                    // Automatic checks use the in-app notice. Only a user action opens confirmation.
                    if (manual && newer) offer(release, installed.versionName);
                    else if (manual) toast("Нет доступных обновлений. Установлена версия " + installed.versionName);
                });
            } catch (Exception e) {
                ui(() -> {
                    finishCheck();
                    notifyListeners("availability", availableVersion());
                    if (manual) toast("Не удалось проверить обновления. Проверьте подключение к GitHub.");
                });
            }
        });
    }

    private void finishCheck() {
        busy = false;
        nextCheck = SystemClock.elapsedRealtime() + CHECK_INTERVAL;
        scheduleCheck();
    }

    private void offer(UpdateRelease release, String current) {
        String size = String.format(Locale.getDefault(), "%.1f МБ", release.bytes / 1048576.0);
        new AlertDialog.Builder(getActivity())
            .setTitle("Доступна новая версия Table book " + release.name)
            .setMessage("Сейчас установлена версия " + current + ". Скачать обновление с GitHub (" +
                    size + ")? Установку нужно будет подтвердить в Android.")
            .setNegativeButton("Отмена", null)
            .setPositiveButton("Скачать", (d, w) -> prepare(release)).show();
    }

    private File apk() { return new File(getContext().getCacheDir(), "updates/tablebook-update.apk"); }

    private void prepare(UpdateRelease release) {
        if (busy) return;
        busy = true;
        progress = new AlertDialog.Builder(getActivity()).setTitle("Обновление Table book")
                .setMessage("Загрузка и проверка файла…").setCancelable(false)
                .setNegativeButton("Отмена", null).show();
        AlertDialog active = progress;
        long session = pauseCount;
        Future<?> task = IO.submit(() -> {
            boolean valid = false;
            File file = apk();
            try {
                if (!release.stillCurrent(published())) throw new IOException("Release withdrawn");
                File directory = file.getParentFile();
                if (directory == null || (!directory.isDirectory() && !directory.mkdirs())) {
                    throw new IOException("Update cache unavailable");
                }
                if (!release.intact(file)) {
                    try (OutputStream out = new FileOutputStream(file)) {
                        UpdateRelease.fetch(release.url(), out, release.bytes);
                    }
                }
                valid = release.intact(file) && signedUpgrade(file, release)
                        && release.stillCurrent(published()) && !Thread.currentThread().isInterrupted();
            } catch (Exception ignored) {
                // Fail closed on network errors, invalid archives and unsupported signatures.
            }
            if (!valid) file.delete();
            boolean verified = valid;
            ui(() -> {
                if (progress != active) return;
                progress.dismiss();
                progress = null;
                busy = false;
                if (verified && pauseCount == session) {
                    nextCheck = SystemClock.elapsedRealtime() + CHECK_INTERVAL;
                    install(release);
                } else {
                    nextCheck = 0;
                    toast("Обновление не подтверждено. Установка отменена. Проверьте обновления ещё раз.");
                }
                scheduleCheck();
            });
        });
        progress.getButton(AlertDialog.BUTTON_NEGATIVE).setOnClickListener(v -> {
            task.cancel(true);
            IO.execute(() -> apk().delete());
            progress.dismiss();
            progress = null;
            busy = false;
            scheduleCheck();
        });
    }

    private static String fingerprint(Signature certificate) throws NoSuchAlgorithmException {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(certificate.toByteArray());
        StringBuilder text = new StringBuilder(64);
        for (byte b : digest) text.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        return text.toString();
    }

    @SuppressWarnings("deprecation")
    private boolean signedUpgrade(File file, UpdateRelease release)
            throws PackageManager.NameNotFoundException, NoSuchAlgorithmException {
        PackageManager pm = getContext().getPackageManager();
        String id = getContext().getPackageName();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo own = pm.getPackageInfo(id, flags);
        PackageInfo next = pm.getPackageArchiveInfo(file.getAbsolutePath(), flags);
        if (next == null || !"ru.tablebook.app".equals(id) || next.applicationInfo == null
                || (next.applicationInfo.flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return false;
        if (Build.VERSION.SDK_INT >= 28 && (own.signingInfo == null || next.signingInfo == null
                || own.signingInfo.hasMultipleSigners() || next.signingInfo.hasMultipleSigners())) return false;
        Signature[] a = Build.VERSION.SDK_INT >= 28 ? own.signingInfo.getApkContentsSigners() : own.signatures;
        Signature[] b = Build.VERSION.SDK_INT >= 28 ? next.signingInfo.getApkContentsSigners() : next.signatures;
        if (a == null || a.length != 1 || b == null || b.length != 1) return false;
        Signature[] lineage = Build.VERSION.SDK_INT >= 28
                ? next.signingInfo.getSigningCertificateHistory() : b;
        if (lineage == null || lineage.length > 2) return false;
        String[] history = new String[lineage.length];
        for (int i = 0; i < lineage.length; i++) history[i] = fingerprint(lineage[i]);
        boolean trusted = SigningPolicy.accepts(Build.VERSION.SDK_INT, fingerprint(a[0]), fingerprint(b[0]), history);
        return release.matches(PackageInfoCompat.getLongVersionCode(own), PackageInfoCompat.getLongVersionCode(next),
                next.versionName, next.packageName, id, trusted);
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void install(UpdateRelease release) {
        if (!canInstall()) {
            new AlertDialog.Builder(getActivity()).setTitle("Разрешение Android")
                .setMessage("Чтобы продолжить, разрешите установку из Table book и вернитесь в приложение.")
                .setNegativeButton("Отмена", null)
                .setPositiveButton("В настройки", (d, w) -> {
                    try {
                        afterSettings = release;
                        getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getContext().getPackageName())));
                    } catch (ActivityNotFoundException | SecurityException ex) {
                        afterSettings = null;
                        toast("Настройки установки недоступны на устройстве.");
                    }
                }).show();
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk());
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (ActivityNotFoundException | SecurityException | IllegalArgumentException e) {
            toast("Android не смог открыть установщик.");
        }
    }
}
