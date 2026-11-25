package com.defter.planner;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import org.json.JSONException;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        captureWidgetIntent(getIntent());
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (captureWidgetIntent(intent)) {
            dispatchWidgetEventToWebView();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        captureWidgetIntent(getIntent());
        WidgetCore.refreshAllWidgets(this);
        WidgetScheduler.syncSchedule(this);
        SharedPreferences sp = WidgetCore.prefs(this);
        if (sp.contains(WidgetCore.KEY_PENDING_NAV) || sp.contains(WidgetCore.KEY_PENDING_ACTIONS)) {
            dispatchWidgetEventToWebView();
        }
        dispatchAppResumeToWebView();
    }

    private void dispatchWidgetEventToWebView() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() ->
                    getBridge().getWebView().evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('defter:widget-intent'));", null));
        }
    }

    private void dispatchAppResumeToWebView() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() ->
                    getBridge().getWebView().evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('defter:app-resume'));", null));
        }
    }

    private boolean captureWidgetIntent(Intent intent) {
        if (intent == null) return false;
        String tab = intent.getStringExtra(WidgetCore.EXTRA_NAV_TAB);
        String date = intent.getStringExtra(WidgetCore.EXTRA_NAV_DATE);
        String viewMode = intent.getStringExtra(WidgetCore.EXTRA_NAV_VIEW_MODE);
        boolean openNewEvent = intent.getBooleanExtra(WidgetCore.EXTRA_NAV_NEW_EVENT, false);
        String courseId = intent.getStringExtra(WidgetCore.EXTRA_NAV_COURSE_ID);

        if (tab == null && date == null && courseId == null && !openNewEvent) {
            return false;
        }

        try {
            JSONObject nav = new JSONObject();
            if (tab != null) nav.put("tab", tab);
            if (date != null) nav.put("date", date);
            if (viewMode != null) nav.put("viewMode", viewMode);
            if (openNewEvent) nav.put("openNewEvent", true);
            if (courseId != null) nav.put("courseId", courseId);

            SharedPreferences sp = WidgetCore.prefs(this);
            sp.edit().putString(WidgetCore.KEY_PENDING_NAV, nav.toString()).apply();

            intent.removeExtra(WidgetCore.EXTRA_NAV_TAB);
            intent.removeExtra(WidgetCore.EXTRA_NAV_DATE);
            intent.removeExtra(WidgetCore.EXTRA_NAV_VIEW_MODE);
            intent.removeExtra(WidgetCore.EXTRA_NAV_NEW_EVENT);
            intent.removeExtra(WidgetCore.EXTRA_NAV_COURSE_ID);
            return true;
        } catch (JSONException e) {
            return false;
        }
    }
}
