package ru.tablebook.app;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle state) {
        registerPlugin(TableBookUpdates.class);
        registerPlugin(TableBookScanner.class);
        super.onCreate(state);

        // A hardware back gesture should dismiss an open sheet before leaving the room.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            private boolean pending;

            @Override
            public void handleOnBackPressed() {
                if (pending) return;
                pending = true;
                getBridge().getWebView().evaluateJavascript(
                    "Boolean(window.tableBookKitchen?.back())", handled -> {
                        pending = false;
                        if ("true".equals(handled) || isFinishing() || isDestroyed()) return;
                        setEnabled(false);
                        try {
                            getOnBackPressedDispatcher().onBackPressed();
                        } finally {
                            setEnabled(true);
                        }
                    });
            }
        });
    }
}
