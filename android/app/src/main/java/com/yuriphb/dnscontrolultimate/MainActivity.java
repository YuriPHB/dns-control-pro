package com.yuriphb.dnscontrolultimate;

import android.app.Activity;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.CookieManager;
import java.net.URI;

/** Cliente Android seguro para painel HTTPS; não é um servidor DNS nativo. */
public class MainActivity extends Activity {
    private WebView web;
    private String baseOrigin;
    private LinearLayout layout;
    private EditText address;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff0b1220);
        layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(20, 20, 20, 20);
        address = new EditText(this);
        address.setSingleLine(true);
        address.setHint("https://servidor-protegido.example");
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        layout.addView(address);
        Button connect = new Button(this);
        connect.setText("Conectar ao painel HTTPS");
        layout.addView(connect);
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String uri = request.getUrl().toString();
                return !isSameOrigin(uri);
            }
        });
        layout.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        connect.setOnClickListener(v -> {
            String candidate = address.getText().toString().trim();
            if (!isSafeServer(candidate)) {
                address.setError("Informe URL HTTPS válida do seu servidor, com certificado confiável.");
                return;
            }
            try {
                URI parsed = URI.create(candidate);
                baseOrigin = parsed.getScheme() + "://" + parsed.getAuthority();
                web.loadUrl(baseOrigin + "/login");
            } catch (Exception e) {
                address.setError("Endereço inválido.");
            }
        });
        setContentView(layout);
    }

    private boolean isSafeServer(String value) {
        try {
            URI uri = URI.create(value);
            return "https".equalsIgnoreCase(uri.getScheme())
                && uri.getHost() != null
                && uri.getRawUserInfo() == null
                && uri.getRawQuery() == null
                && uri.getRawFragment() == null
                && (uri.getPath() == null || uri.getPath().isEmpty() || "/".equals(uri.getPath()));
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isSameOrigin(String candidate) {
        if (baseOrigin == null || !isSafeLink(candidate)) return false;
        try {
            URI a = URI.create(baseOrigin);
            URI b = URI.create(candidate);
            return a.getScheme().equalsIgnoreCase(b.getScheme())
                    && a.getHost().equalsIgnoreCase(b.getHost())
                    && a.getPort() == b.getPort();
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isSafeLink(String candidate) {
        try { return "https".equalsIgnoreCase(URI.create(candidate).getScheme()); }
        catch (Exception e) { return false; }
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (web != null) {
            web.destroy();
        }
        super.onDestroy();
    }
}
