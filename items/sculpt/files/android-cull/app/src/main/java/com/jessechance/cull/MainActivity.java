package com.jessechance.cull;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Cull (Jesse 2026-12-30): the cull web app in its own window, with the screen held at the brightness he judges
 *  photos at (85%) while the app is in front. Android puts his normal brightness back when he leaves the app. */
public class MainActivity extends Activity {
  static final String URL = "https://sculpt.madlad-taps.workers.dev/review/cull/app/";
  static final float BRIGHT = 0.85f;
  WebView web;

  void bright(float b) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = b; getWindow().setAttributes(p); }

  @Override protected void onCreate(Bundle s) {
    super.onCreate(s);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    bright(BRIGHT);
    web = new WebView(this);
    web.setBackgroundColor(Color.rgb(14, 14, 14));
    WebSettings w = web.getSettings();
    w.setJavaScriptEnabled(true); w.setDomStorageEnabled(true); w.setDatabaseEnabled(true);
    w.setUseWideViewPort(true); w.setLoadWithOverviewMode(false); w.setTextZoom(100); w.setSupportZoom(false);
    w.setUserAgentString(w.getUserAgentString() + " CullApp/1");
    CookieManager.getInstance().setAcceptCookie(true);
    web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
    web.setWebViewClient(new WebViewClient() { @Override public void onPageFinished(WebView v, String u) { CookieManager.getInstance().flush(); } });
    web.addJavascriptInterface(new Object() {
      @JavascriptInterface public void brightness(final int percent) { runOnUiThread(() -> bright(Math.max(5, Math.min(100, percent)) / 100f)); }
    }, "CullNative");
    setContentView(web);
    if (s == null) web.loadUrl(URL); else web.restoreState(s);
  }
  @Override protected void onResume() { super.onResume(); bright(BRIGHT); }
  @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
  @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
