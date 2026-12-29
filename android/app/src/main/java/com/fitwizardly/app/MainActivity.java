package com.fitwizardly.app;

import android.view.InputDevice;
import android.view.View;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(MotionTiltPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onStart() {
        super.onStart();
        hideWebViewScrollIndicators();
    }

    @Override
    public void onResume() {
        super.onResume();
        hideWebViewScrollIndicators();
    }

    private void hideWebViewScrollIndicators() {
        if (bridge == null || bridge.getWebView() == null) {
            return;
        }

        // Touch screens scroll without bars; a mouse or trackpad wants them.
        boolean pointer = hasPointer();
        bridge.getWebView().setVerticalScrollBarEnabled(pointer);
        bridge.getWebView().setHorizontalScrollBarEnabled(pointer);
        bridge.getWebView().setOverScrollMode(View.OVER_SCROLL_NEVER);
    }

    private boolean hasPointer() {
        for (int id : InputDevice.getDeviceIds()) {
            InputDevice device = InputDevice.getDevice(id);
            if (device == null || device.isVirtual()) {
                continue;
            }
            if (device.supportsSource(InputDevice.SOURCE_MOUSE) || device.supportsSource(InputDevice.SOURCE_TOUCHPAD)) {
                return true;
            }
        }
        return false;
    }
}
