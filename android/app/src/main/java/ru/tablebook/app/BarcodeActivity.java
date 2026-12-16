package ru.tablebook.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.PointF;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Size;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.core.CameraInfo;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.TorchState;
import androidx.camera.core.ZoomState;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.mlkit.vision.MlKitAnalyzer;
import androidx.camera.view.CameraController;
import androidx.camera.view.LifecycleCameraController;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.lifecycle.Lifecycle;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.ZoomSuggestionOptions;
import com.google.mlkit.vision.barcode.common.Barcode;

import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class BarcodeActivity extends AppCompatActivity {
    private final ExecutorService analyzer = Executors.newSingleThreadExecutor();
    private final BarcodeMatch match = new BarcodeMatch();
    private LifecycleCameraController controller;
    private BarcodeScanner scanner;
    private PreviewView preview;
    private ScanGuide guide;
    private TextView hint;
    private Button torch, ratio;
    private long manualZoomUntil;
    private int failures;
    private boolean multiple;
    private boolean done;
    private final ActivityResultLauncher<String> permission = registerForActivityResult(
        new ActivityResultContracts.RequestPermission(), allowed -> {
            if (allowed) startCamera();
            else reply("denied", null);
        });

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        setContentView(R.layout.activity_barcode);
        View root = findViewById(R.id.scannerRoot);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return insets;
        });
        preview = findViewById(R.id.preview);
        guide = findViewById(R.id.guide);
        hint = findViewById(R.id.hint);
        torch = findViewById(R.id.torch);
        ratio = findViewById(R.id.ratio);
        findViewById(R.id.back).setOnClickListener(v -> finish());
        findViewById(R.id.digits).setOnClickListener(v -> reply("digits", null));
        findViewById(R.id.minus).setOnClickListener(v -> changeZoom(-.5f));
        findViewById(R.id.plus).setOnClickListener(v -> changeZoom(.5f));
        ratio.setOnClickListener(v -> changeZoom(0));
        torch.setOnClickListener(v -> controller.enableTorch(!isLit()));
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            startCamera();
        } else if (state == null) {
            permission.launch(Manifest.permission.CAMERA);
        }
    }

    private boolean active() {
        return !done && !isFinishing() && !isDestroyed();
    }

    private void startCamera() {
        if (!active() || controller != null) return;
        try {
            controller = new LifecycleCameraController(this);
            ListenableFuture<Void> ready = controller.getInitializationFuture();
            ready.addListener(() -> {
                if (!active()) return;
                try {
                    ready.get();
                    if (!controller.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)) {
                        reply("unavailable", null);
                        return;
                    }
                    bindScanner();
                } catch (Exception e) {
                    reply("unavailable", null);
                }
            }, ContextCompat.getMainExecutor(this));
        } catch (RuntimeException e) {
            reply("unavailable", null);
        }
    }

    private void bindScanner() {
        controller.setCameraSelector(CameraSelector.DEFAULT_BACK_CAMERA);
        controller.setEnabledUseCases(CameraController.IMAGE_ANALYSIS);
        controller.setTapToFocusEnabled(true);
        controller.setPinchToZoomEnabled(true);
        controller.setImageAnalysisBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST);
        controller.setImageAnalysisResolutionSelector(new ResolutionSelector.Builder()
            .setResolutionStrategy(new ResolutionStrategy(new Size(1920, 1080),
                ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build());

        BarcodeScannerOptions options = new BarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8,
                Barcode.FORMAT_UPC_A, Barcode.FORMAT_ITF)
            .setZoomSuggestionOptions(new ZoomSuggestionOptions.Builder(this::autoZoom)
                .setMaxSupportedZoomRatio(3f).build())
            .build();
        scanner = BarcodeScanning.getClient(options);
        // CameraX transforms ML Kit bounds into the coordinates of the visible preview.
        controller.setImageAnalysisAnalyzer(analyzer, new MlKitAnalyzer(
            Collections.singletonList(scanner), ImageAnalysis.COORDINATE_SYSTEM_VIEW_REFERENCED,
            ContextCompat.getMainExecutor(this), this::onFrame));
        preview.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        preview.setController(controller);
        controller.bindToLifecycle(this);
        controller.getTapToFocusInfoState().observe(this, info -> {
            if (info == null) return;
            PointF point = info.getTapPoint();
            int state = info.getFocusState();
            if (state == CameraController.TAP_TO_FOCUS_STARTED && point != null) guide.mark(point.x, point.y);
            if (state == CameraController.TAP_TO_FOCUS_NOT_FOCUSED || state == CameraController.TAP_TO_FOCUS_FAILED)
                hint.setText(R.string.scan_focus_retry);
            else if (state == CameraController.TAP_TO_FOCUS_FOCUSED) hint.setText(R.string.scan_focus);
        });
        controller.getZoomState().observe(this, zoom -> {
            if (zoom == null) return;
            ratio.setText(getString(R.string.scan_scale, zoom.getZoomRatio()));
            findViewById(R.id.minus).setEnabled(zoom.getZoomRatio() > 1f);
            findViewById(R.id.plus).setEnabled(zoom.getZoomRatio() < zoom.getMaxZoomRatio());
            CameraInfo camera = controller.getCameraInfo();
            torch.setVisibility(camera != null && camera.hasFlashUnit() ? View.VISIBLE : View.INVISIBLE);
        });
        controller.getTorchState().observe(this, value ->
            torch.setText(isLit() ? R.string.scan_light_off : R.string.scan_light));
    }

    private boolean isLit() {
        return Integer.valueOf(TorchState.ON).equals(controller.getTorchState().getValue());
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (event.getPointerCount() > 1) manualZoomUntil = SystemClock.elapsedRealtime() + 6000;
        return super.dispatchTouchEvent(event);
    }

    private void changeZoom(float delta) {
        if (controller == null) return;
        ZoomState zoom = controller.getZoomState().getValue();
        if (zoom == null) return;
        manualZoomUntil = SystemClock.elapsedRealtime() + 6000;
        float value = delta == 0 ? 1f : zoom.getZoomRatio() + delta;
        controller.setZoomRatio(Math.max(1f, Math.min(zoom.getMaxZoomRatio(), value)));
    }

    private boolean autoZoom(float suggested) {
        if (!active() || SystemClock.elapsedRealtime() < manualZoomUntil) return false;
        ZoomState zoom = controller.getZoomState().getValue();
        if (zoom == null || !Float.isFinite(suggested)) return false;
        controller.setZoomRatio(Math.max(1f, Math.min(zoom.getMaxZoomRatio(), suggested)));
        return true;
    }

    private void onFrame(MlKitAnalyzer.Result result) {
        if (!active() || !getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)) return;
        List<Barcode> found = result.getValue(scanner);
        if (found == null) {
            if (++failures >= 5) reply("unavailable", null);
            return;
        }
        failures = 0;
        Set<String> codes = new HashSet<>();
        for (Barcode barcode : found) {
            if (guide.containsCenter(barcode.getBoundingBox()) && BarcodeMatch.valid(barcode.getRawValue())) {
                codes.add(barcode.getRawValue());
            }
        }
        if (multiple != (codes.size() > 1)) {
            multiple = !multiple;
            hint.setText(multiple ? R.string.scan_multiple : R.string.scan_focus);
        }
        String code = match.observe(codes, SystemClock.elapsedRealtime());
        if (code != null) reply("found", code);
    }

    private void reply(String status, String code) {
        if (!active()) return;
        done = true;
        setResult(RESULT_OK, new Intent().putExtra("status", status).putExtra("code", code));
        finish();
    }

    @Override protected void onPause() {
        match.observe(Collections.emptySet(), SystemClock.elapsedRealtime());
        super.onPause();
    }

    @Override protected void onDestroy() {
        if (controller != null) {
            controller.clearImageAnalysisAnalyzer();
            preview.setController(null);
            controller.unbind();
        }
        if (scanner != null) scanner.close();
        analyzer.shutdown();
        super.onDestroy();
    }
}
