package com.lidlflix.app;

import android.content.Context;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import com.getcapacitor.BridgeActivity;

/**
 * LIDLFLIX Fire TV / Android TV host activity.
 *
 * Adds remote-control support on top of the standard Capacitor bridge:
 *  - OK / D-pad centre  -> JS "Enter" (activates the focused control)
 *  - Media play/pause   -> JS " " (player play/pause shortcut)
 *  - Media rewind/ffwd  -> JS ArrowLeft / ArrowRight (player seek shortcuts)
 *  - Menu button        -> JS "ContextMenu" (opens / focuses the player HUD)
 *  - Back button        -> closes the on-screen keyboard, then JS back handler, then WebView history
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = getWebView();
        if (webView != null) {
            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);
            webView.requestFocus();
        }
    }

    private WebView getWebView() {
        if (getBridge() == null) {
            return null;
        }
        return getBridge().getWebView();
    }

    private static String jsString(String value) {
        return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'";
    }

    private void dispatchJsKey(String key) {
        WebView webView = getWebView();
        if (webView == null) {
            return;
        }
        String keyLiteral = jsString(key);
        String script =
            "window.dispatchEvent(new KeyboardEvent('keydown',{key:" + keyLiteral + ",bubbles:true,cancelable:true}));"
                + "window.dispatchEvent(new KeyboardEvent('keyup',{key:" + keyLiteral + ",bubbles:true,cancelable:true}));";
        webView.evaluateJavascript(script, null);
    }

    private boolean isKeyboardVisible() {
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        return imm != null && imm.isAcceptingText();
    }

    @Override
    public boolean dispatchKeyEvent(@NonNull KeyEvent event) {
        int keyCode = event.getKeyCode();
        int action = event.getAction();

        // While the on-screen keyboard is up, hands off keys so Fire TV's IME can use them.
        if (isKeyboardVisible()) {
            return super.dispatchKeyEvent(event);
        }

        if (action == KeyEvent.ACTION_DOWN) {
            String jsKey = null;
            if (keyCode == KeyEvent.KEYCODE_DPAD_CENTER || keyCode == KeyEvent.KEYCODE_BUTTON_A) {
                jsKey = "Enter";
            } else if (
                keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE ||
                keyCode == KeyEvent.KEYCODE_MEDIA_PLAY ||
                keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE ||
                keyCode == KeyEvent.KEYCODE_MEDIA_STOP ||
                keyCode == KeyEvent.KEYCODE_HEADSETHOOK
            ) {
                jsKey = " ";
            } else if (keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) {
                jsKey = "ArrowRight";
            } else if (keyCode == KeyEvent.KEYCODE_MEDIA_REWIND) {
                jsKey = "ArrowLeft";
            } else if (keyCode == KeyEvent.KEYCODE_MENU) {
                jsKey = "ContextMenu";
            }

            if (jsKey != null) {
                dispatchJsKey(jsKey);
                return true;
            }
        } else if (action == KeyEvent.ACTION_UP) {
            // Swallow the matching key-up for keys we already translated above.
            if (
                keyCode == KeyEvent.KEYCODE_DPAD_CENTER ||
                keyCode == KeyEvent.KEYCODE_BUTTON_A ||
                keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE ||
                keyCode == KeyEvent.KEYCODE_MEDIA_PLAY ||
                keyCode == KeyEvent.KEYCODE_MEDIA_PAUSE ||
                keyCode == KeyEvent.KEYCODE_MEDIA_STOP ||
                keyCode == KeyEvent.KEYCODE_HEADSETHOOK ||
                keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD ||
                keyCode == KeyEvent.KEYCODE_MEDIA_REWIND ||
                keyCode == KeyEvent.KEYCODE_MENU
            ) {
                return true;
            }
        }

        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onBackPressed() {
        WebView webView = getWebView();
        if (webView == null) {
            super.onBackPressed();
            return;
        }

        // First BACK press closes the on-screen keyboard if it is open.
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null && imm.hideSoftInputFromWindow(webView.getWindowToken(), 0)) {
            return;
        }

        String script =
            "(function(){"
                + "try{if(window.__lidlflixTvBack&&window.__lidlflixTvBack())return 'handled';}catch(e){}"
                + "try{if(window.history.length>1){window.history.back();return 'handled';}}catch(e){}"
                + "return 'exit';"
                + "})()";
        webView.evaluateJavascript(
            script,
            value -> {
                if (value != null && value.contains("exit")) {
                    // Already at the app's first screen: drop back to the Fire TV home screen.
                    moveTaskToBack(true);
                }
            }
        );
    }
}
