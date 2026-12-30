package com.fitwizardly.app;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

/** Gives a video's full screen button something to do: Capacitor declines it. */
public class FullscreenChromeClient extends BridgeWebChromeClient {

    private final AppCompatActivity activity;
    private View video;
    private CustomViewCallback callback;
    private boolean askedForDesktopFullscreen;

    // Back leaves full screen before it does anything in the app.
    private final OnBackPressedCallback leaveOnBack = new OnBackPressedCallback(true) {
        @Override
        public void handleOnBackPressed() {
            exitFullscreen();
        }
    };

    FullscreenChromeClient(Bridge bridge, AppCompatActivity activity) {
        super(bridge);
        this.activity = activity;
    }

    @Override
    public void onShowCustomView(View view, CustomViewCallback customViewCallback) {
        if (video != null) {
            customViewCallback.onCustomViewHidden();
            return;
        }
        video = view;
        callback = customViewCallback;
        view.setBackgroundColor(Color.BLACK);
        ViewGroup decor = (ViewGroup) activity.getWindow().getDecorView();
        decor.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(activity.getWindow(), decor);
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());

        // In a desktop window, hiding the bars is not enough: ask for the whole screen.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE && activity.isInMultiWindowMode()) {
            askedForDesktopFullscreen = true;
            activity.requestFullscreenMode(Activity.FULLSCREEN_MODE_REQUEST_ENTER, null);
        }
        activity.getOnBackPressedDispatcher().addCallback(activity, leaveOnBack);
    }

    @Override
    public void onHideCustomView() {
        if (video == null) return;
        ViewGroup decor = (ViewGroup) activity.getWindow().getDecorView();
        decor.removeView(video);
        video = null;
        WindowCompat.getInsetsController(activity.getWindow(), decor).show(WindowInsetsCompat.Type.systemBars());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE && askedForDesktopFullscreen) {
            askedForDesktopFullscreen = false;
            activity.requestFullscreenMode(Activity.FULLSCREEN_MODE_REQUEST_EXIT, null);
        }
        leaveOnBack.remove();
        callback.onCustomViewHidden();
        callback = null;
    }

    /** Whether there was a full screen video to leave. */
    boolean exitFullscreen() {
        if (video == null) return false;
        onHideCustomView();
        return true;
    }
}
