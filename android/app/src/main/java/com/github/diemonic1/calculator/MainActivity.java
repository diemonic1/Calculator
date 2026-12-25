package com.github.diemonic1.calculator;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(ShellPlugin.class);
        super.onCreate(savedInstanceState);
        // «Назад» закрывает панель и возвращает в прежний раздел, как в браузере; некуда — сворачивает приложение
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView page = getBridge() == null ? null : getBridge().getWebView();
                if (page != null && page.canGoBack()) page.goBack();
                else moveTaskToBack(true);
            }
        });
    }
}
