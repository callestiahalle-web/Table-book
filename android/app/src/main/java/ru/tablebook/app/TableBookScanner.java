package ru.tablebook.app;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TableBookScanner")
public class TableBookScanner extends Plugin {
    private boolean scanning;

    @PluginMethod
    public void scan(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (scanning) {
                call.reject("Сканер уже открыт");
                return;
            }
            scanning = true;
            try {
                startActivityForResult(call, new Intent(getActivity(), BarcodeActivity.class), "onScanned");
            } catch (RuntimeException e) {
                scanning = false;
                call.reject("Не удалось открыть сканер", e);
            }
        });
    }

    @ActivityCallback
    private void onScanned(PluginCall call, ActivityResult result) {
        scanning = false;
        if (call == null) return;
        Intent data = result.getData();
        JSObject reply = new JSObject();
        String status = "cancel";
        if (result.getResultCode() == Activity.RESULT_OK && data != null) {
            status = data.getStringExtra("status");
            if ("found".equals(status)) reply.put("code", data.getStringExtra("code"));
        }
        reply.put("status", status);
        call.resolve(reply);
    }
}
