package ru.tablebook.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle state) {
        registerPlugin(TableBookUpdates.class);
        registerPlugin(TableBookScanner.class);
        super.onCreate(state);
    }
}
