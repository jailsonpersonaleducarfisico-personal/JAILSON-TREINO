package io.github.jailsonpersonaleducarfisico.jailsontreino;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Jailson Treino: WebView em tela cheia carregando o site publicado na conta
 * do Jailson. Sem internet na primeira abertura, cai para a cópia local em
 * assets/www. Seletor de arquivo (importar ficha JPEG/PDF), compartilhar
 * ficha imagem/PDF pela folha do Android e atualização automática do APK
 * (o Android pede a confirmação final da instalação).
 */
public class MainActivity extends Activity {
    private static final String SITE =
            "https://jailsonpersonaleducarfisico-personal.github.io/JAILSON-TREINO/";
    private static final String LOCAL = "file:///android_asset/www/index.html";
    private static final int REQ_FILE = 41;
    private WebView web;
    private boolean usandoLocal = false;
    private ValueCallback<Uri[]> fileCallback;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 10, 10));
        setContentView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // alunos/finanças salvos no aparelho
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false); // vídeo do exercício no toque

        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public int apkVersionCode() {
                return ApkUpdater.versionCode(MainActivity.this);
            }
            @JavascriptInterface public void updateApk(String url) {
                ApkUpdater.downloadAndInstall(MainActivity.this, url,
                    (pct, st) -> runOnUiThread(() -> web.evaluateJavascript(
                        "window.__apkUpd&&__apkUpd(" + pct + ",'" + st + "')", null)));
            }
            /** Folha de compartilhar do Android com os arquivos gerados no app. */
            @JavascriptInterface public void shareFiles(String json) {
                runOnUiThread(() -> compartilhar(json));
            }
        }, "AndroidBridge");

        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                String[] tipos = params.getAcceptTypes();
                if (tipos != null && tipos.length == 1 && tipos[0].contains("/")) {
                    i.setType(tipos[0]);
                } else {
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_MIME_TYPES,
                            new String[]{"image/*", "application/pdf", "application/json"});
                }
                try {
                    startActivityForResult(Intent.createChooser(i, "Escolher arquivo"), REQ_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(
                    WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String host = url.getHost() == null ? "" : url.getHost();
                if (host.endsWith("github.io") || "file".equals(url.getScheme())) {
                    return false; // app e modo aluno ficam dentro do app
                }
                try { // WhatsApp e demais links abrem no app certo do celular
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Exception ignored) { }
                return true;
            }
            @Override public void onReceivedError(WebView view,
                    WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame() && !usandoLocal) {
                    usandoLocal = true;
                    view.loadUrl(LOCAL);
                }
            }
        });

        if (saved != null) web.restoreState(saved);
        else web.loadUrl(SITE);
    }

    private void compartilhar(String json) {
        try {
            JSONObject o = new JSONObject(json);
            JSONArray files = o.optJSONArray("files");
            String text = o.optString("text", "");
            ArrayList<Uri> uris = new ArrayList<>();
            String mime = "application/octet-stream";
            if (files != null && files.length() > 0) {
                File dir = new File(getCacheDir(), "shared");
                dir.mkdirs();
                for (int i = 0; i < files.length(); i++) {
                    JSONObject f = files.getJSONObject(i);
                    String name = f.optString("name", "arquivo").replaceAll("[^A-Za-z0-9._-]", "_");
                    mime = f.optString("type", mime);
                    File out = new File(dir, name);
                    try (FileOutputStream fos = new FileOutputStream(out)) {
                        fos.write(Base64.decode(f.optString("b64", ""), Base64.DEFAULT));
                    }
                    uris.add(FileProvider.getUriForFile(this,
                            getPackageName() + ".fileprovider", out));
                }
            }
            Intent i;
            if (uris.size() > 1) {
                i = new Intent(Intent.ACTION_SEND_MULTIPLE);
                i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            } else if (uris.size() == 1) {
                i = new Intent(Intent.ACTION_SEND);
                i.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            } else {
                i = new Intent(Intent.ACTION_SEND);
                mime = "text/plain";
            }
            i.setType(mime);
            if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "Compartilhar"));
        } catch (Exception e) {
            Toast.makeText(this, "Não consegui compartilhar neste aparelho",
                    Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onActivityResult(int req, int result, Intent data) {
        super.onActivityResult(req, result, data);
        if (req == REQ_FILE && fileCallback != null) {
            Uri[] uris = null;
            if (result == RESULT_OK && data != null && data.getData() != null) {
                uris = new Uri[]{data.getData()};
            }
            fileCallback.onReceiveValue(uris);
            fileCallback = null;
        }
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        ApkUpdater.checkAndPrompt(this, SITE + "version.json", "apkVersionCode",
                SITE + "Jailson-Treino.apk", "Jailson Treino");
    }
}
