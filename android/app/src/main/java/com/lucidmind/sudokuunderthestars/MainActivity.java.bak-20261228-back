package com.lucidmind.sudokuunderthestars;

import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        dropOldGameCache();
        super.onCreate(savedInstanceState);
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
