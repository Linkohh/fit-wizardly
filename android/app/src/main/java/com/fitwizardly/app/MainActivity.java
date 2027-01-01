package com.fitwizardly.app;

import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.hardware.input.InputManager;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // A mouse or trackpad can arrive or leave while the app is on screen.
    private final InputManager.InputDeviceListener pointerListener = new InputManager.InputDeviceListener() {
        @Override
        public void onInputDeviceAdded(int deviceId) {
            hideWebViewScrollIndicators();
        }

        @Override
        public void onInputDeviceRemoved(int deviceId) {
            hideWebViewScrollIndicators();
        }

        @Override
        public void onInputDeviceChanged(int deviceId) {
            hideWebViewScrollIndicators();
        }
    };

    private FullscreenChromeClient chromeClient;

    @Override
    protected void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(MotionTiltPlugin.class);
        registerPlugin(DesktopPlugin.class);
        registerPlugin(PipPlugin.class);
        // Reopened from recent apps, Android hands over the link or file the app was
        // first started with. It was dealt with then, so it is dropped now.
        Intent intent = getIntent();
        boolean reopened = savedInstanceState != null
                || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (reopened && Intent.ACTION_VIEW.equals(intent.getAction())) {
            setIntent(new Intent(Intent.ACTION_MAIN));
        }
        super.onCreate(savedInstanceState);
        if (bridge != null) {
            chromeClient = new FullscreenChromeClient(bridge, this);
            bridge.getWebView().setWebChromeClient(chromeClient);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // Handled here so a new text size does not restart the screen and lose what was typed.
        if (bridge != null) {
            bridge.getWebView().getSettings().setTextZoom(Math.round(newConfig.fontScale * 100));
        }
    }

    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        PipPlugin pip = pipPlugin();
        if (pip != null) pip.onUserLeaveHint();
    }

    @Override
    public void onPictureInPictureModeChanged(boolean active, Configuration newConfig) {
        super.onPictureInPictureModeChanged(active, newConfig);
        PipPlugin pip = pipPlugin();
        if (pip != null) pip.onModeChanged(active);
    }

    private PipPlugin pipPlugin() {
        if (bridge == null || bridge.getPlugin("Pip") == null) return null;
        return (PipPlugin) bridge.getPlugin("Pip").getInstance();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Esc leaves a full screen video, as it does on the web.
        if (event.getKeyCode() == KeyEvent.KEYCODE_ESCAPE && event.getAction() == KeyEvent.ACTION_UP
                && chromeClient != null && chromeClient.exitFullscreen()) {
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onStart() {
        super.onStart();
        ((InputManager) getSystemService(Context.INPUT_SERVICE)).registerInputDeviceListener(pointerListener, null);
        hideWebViewScrollIndicators();
    }

    @Override
    public void onStop() {
        ((InputManager) getSystemService(Context.INPUT_SERVICE)).unregisterInputDeviceListener(pointerListener);
        super.onStop();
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
