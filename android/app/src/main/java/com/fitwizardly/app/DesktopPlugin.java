package com.fitwizardly.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.Intent;
import android.net.Uri;
import android.view.DragAndDropPermissions;
import android.view.DragEvent;
import android.view.View;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** What large screens and desktop windows expect: files the user places, links beside the app. */
@CapacitorPlugin(name = "Desktop")
public class DesktopPlugin extends Plugin {

    private static final int LARGE_SCREEN_DP = 600;
    private static final int MAX_READ_BYTES = 12 * 1024 * 1024;
    private static final int MAX_DROPPED_FILES = 10;

    @Override
    public void load() {
        getBridge().getWebView().setOnDragListener(this::onDrag);
    }

    /**
     * Lets the user choose where to keep a file the app has written to its cache.
     * Only the path crosses the call: Android saves a pending call with the
     * activity's state, which a whole backup would overflow.
     */
    @PluginMethod
    public void saveFile(PluginCall call) {
        String name = call.getString("name");
        if (name == null || cachedSource(call) == null) {
            call.reject("A name and a file from the app's cache are required");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(call.getString("mimeType", "application/json"))
                .putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "fileChosen");
        } catch (ActivityNotFoundException e) {
            call.reject("No file picker on this device", e);
        }
    }

    @ActivityCallback
    private void fileChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        File source = cachedSource(call);
        try (InputStream in = new java.io.FileInputStream(source);
             OutputStream out = getContext().getContentResolver().openOutputStream(target, "wt")) {
            copy(in, out, MAX_READ_BYTES);
            call.resolve(new JSObject().put("saved", true));
        } catch (Exception e) {
            call.reject("Could not write the file", e);
        }
    }

    /** Opens the second window beside this one, or brings it forward. */
    @PluginMethod
    public void openWindow(PluginCall call) {
        // NO_USER_ACTION: the user has not left the app. Without it, a running rest
        // timer drops the first window into picture-in-picture beside the new one.
        getActivity().startActivity(new Intent(getContext(), WindowActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT
                        | Intent.FLAG_ACTIVITY_NO_USER_ACTION));
        call.resolve();
    }

    @PluginMethod
    public void windowInfo(PluginCall call) {
        call.resolve(new JSObject().put("secondary", getActivity() instanceof WindowActivity));
    }

    /** Reads a text file the user opened with the app. */
    @PluginMethod
    public void readText(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null) {
            call.reject("A uri is required");
            return;
        }
        try {
            call.resolve(new JSObject().put("text", read(Uri.parse(uri))));
        } catch (Exception e) {
            call.reject("Could not read the file", e);
        }
    }

    /** JSON files dragged in from another app. Anything else stays the web view's business. */
    private boolean onDrag(View view, DragEvent event) {
        ClipDescription description = event.getClipDescription();
        if (description == null || !description.hasMimeType("application/json")) return false;
        if (event.getAction() == DragEvent.ACTION_DROP) readDropped(event);
        return true;
    }

    private void readDropped(DragEvent event) {
        Activity activity = getActivity();
        ClipData clip = event.getClipData();
        if (activity == null || clip == null) return;
        // Another app's files can only be read while it has lent permission.
        DragAndDropPermissions permissions = activity.requestDragAndDropPermissions(event);
        JSArray files = new JSArray();
        for (int i = 0; i < Math.min(clip.getItemCount(), MAX_DROPPED_FILES); i++) {
            Uri uri = clip.getItemAt(i).getUri();
            if (uri == null) continue;
            String text = "";
            try {
                text = read(uri);
            } catch (Exception e) {
                // Sent on empty, so the app can say it could not read it.
            }
            files.put(new JSObject().put("text", text));
        }
        if (permissions != null) permissions.release();
        if (files.length() > 0) notifyListeners("filesDropped", new JSObject().put("files", files));
    }

    private String read(Uri uri) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            copy(in, out, MAX_READ_BYTES);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** On a large screen or in split screen, web links open next to the app instead of over it. */
    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String scheme = url.getScheme();
        boolean web = "http".equals(scheme) || "https".equals(scheme);
        String ownHost = Uri.parse(getBridge().getLocalUrl()).getHost();
        Activity activity = getActivity();
        if (!web || url.getHost() == null || url.getHost().equals(ownHost) || activity == null) {
            return null;
        }
        boolean roomBeside = activity.isInMultiWindowMode()
                || activity.getResources().getConfiguration().smallestScreenWidthDp >= LARGE_SCREEN_DP;
        if (!roomBeside) {
            return null;
        }
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, url)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT));
            return true;
        } catch (ActivityNotFoundException e) {
            return null;
        }
    }

    /** The "source" of a save, only if it really is inside the app's cache folder. */
    private File cachedSource(PluginCall call) {
        String source = call.getString("source");
        String path = source == null ? null : Uri.parse(source).getPath();
        if (path == null) return null;
        try {
            File file = new File(path).getCanonicalFile();
            String cache = getContext().getCacheDir().getCanonicalPath() + File.separator;
            return file.isFile() && file.getPath().startsWith(cache) ? file : null;
        } catch (IOException e) {
            return null;
        }
    }

    private static void copy(InputStream in, OutputStream out, int limit) throws IOException {
        if (in == null || out == null) throw new IOException("The file could not be opened");
        byte[] buffer = new byte[64 * 1024];
        int total = 0;
        for (int read = in.read(buffer); read != -1; read = in.read(buffer)) {
            total += read;
            if (total > limit) throw new IOException("The file is too large");
            out.write(buffer, 0, read);
        }
    }
}
