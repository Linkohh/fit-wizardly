package com.fitwizardly.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.util.Log;
import android.util.Rational;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.List;

/**
 * Picture-in-picture for a running rest timer or a playing demonstration. The
 * web app says what there is to show; leaving the app then shrinks it into a
 * small window instead of hiding it.
 */
@CapacitorPlugin(name = "Pip")
public class PipPlugin extends Plugin {

    private static final String ACTION = "com.fitwizardly.app.PIP_ACTION";
    private static final String EXTRA_ID = "id";

    private String kind = "none";
    private String skipLabel = "";
    private String addLabel = "";

    private final BroadcastReceiver buttons = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            notifyListeners("action", new JSObject().put("id", intent.getStringExtra(EXTRA_ID)));
        }
    };

    @Override
    public void load() {
        ContextCompat.registerReceiver(getContext(), buttons, new IntentFilter(ACTION), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(buttons);
    }

    @PluginMethod
    public void setContent(PluginCall call) {
        kind = call.getString("kind", "none");
        skipLabel = call.getString("skipLabel", "");
        addLabel = call.getString("addLabel", "");
        Activity activity = getActivity();
        if (activity != null && supported()) {
            activity.runOnUiThread(() -> {
                try {
                    activity.setPictureInPictureParams(params());
                } catch (IllegalStateException e) {
                    // The device refuses it; leaving the app then just hides it.
                    Log.w("Pip", "Picture-in-picture is not available", e);
                }
            });
        }
        call.resolve();
    }

    /** Android 12 and later enter by themselves; older versions are told to when the user leaves. */
    void onUserLeaveHint() {
        Activity activity = getActivity();
        if (activity != null && supported() && wanted() && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            activity.enterPictureInPictureMode(params());
        }
    }

    void onModeChanged(boolean active) {
        notifyListeners("modeChanged", new JSObject().put("active", active));
    }

    private boolean wanted() {
        return !"none".equals(kind);
    }

    private boolean supported() {
        // Only the main window: Android shows one small window, and the second one
        // is not declared for it (asking there would crash the app).
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !(getActivity() instanceof WindowActivity)
                && getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    private PictureInPictureParams params() {
        PictureInPictureParams.Builder builder = new PictureInPictureParams.Builder()
                .setAspectRatio("video".equals(kind) ? new Rational(16, 9) : new Rational(4, 3));
        List<RemoteAction> actions = new ArrayList<>();
        if ("rest".equals(kind)) {
            actions.add(button("skip", skipLabel, android.R.drawable.ic_media_next, 1));
            actions.add(button("add30", addLabel, android.R.drawable.ic_input_add, 2));
        }
        builder.setActions(actions);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setAutoEnterEnabled(wanted());
        }
        return builder.build();
    }

    private RemoteAction button(String id, String label, int icon, int requestCode) {
        Intent intent = new Intent(ACTION).setPackage(getContext().getPackageName()).putExtra(EXTRA_ID, id);
        PendingIntent pending = PendingIntent.getBroadcast(getContext(), requestCode, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new RemoteAction(Icon.createWithResource(getContext(), icon), label, label, pending);
    }
}
