package com.lucidmind.sudokuunderthestars;

import android.content.SharedPreferences;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        dropOldGameCache();
        super.onCreate(savedInstanceState);
        // Android Back goes to the game first (window.susBack in game.js: puzzle -> home, map -> home, boards -> where
        // you came from). On the home screen Back leaves the app.
        // Before 1.2.10 the app closed on any Back press, even mid-puzzle.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) { leave(); return; }
                wv.evaluateJavascript("(function(){try{return window.susBack?!!window.susBack():false}catch(e){return false}})()",
                    r -> { if (!"true".equals(r)) leave(); });
            }
            private void leave() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    // After an app update, remove the web view's offline copy of the old game files so the new code runs on
    // the very first open. Saved progress and purchases (Local Storage) are in a different folder and stay.
    private void dropOldGameCache() {
        try {
            long now = getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime;
            SharedPreferences p = getSharedPreferences("sus.native", MODE_PRIVATE);
            if (p.getLong("cacheFor", 0) == now) return;
            wipe(new File(getApplicationInfo().dataDir, "app_webview/Default/Service Worker"));
            p.edit().putLong("cacheFor", now).apply();
        } catch (Exception e) { /* never block the game from opening */ }
    }

    private static void wipe(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) wipe(k);
        f.delete();
    }
}
