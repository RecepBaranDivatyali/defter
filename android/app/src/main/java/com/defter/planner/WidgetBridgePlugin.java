package com.defter.planner;

import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Web uygulamasından 4 Defter widget'ına çift yönlü veri ve eylem taşıyan Capacitor köprüsü. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("json gerekli");
            return;
        }
        SharedPreferences prefs = WidgetCore.prefs(getContext());
        prefs.edit().putString(WidgetCore.KEY_SUMMARY, json).apply();
        WidgetCore.refreshAllWidgets(getContext());
        WidgetScheduler.syncSchedule(getContext());
        call.resolve(new JSObject());
    }

    @PluginMethod
    public void consumePending(PluginCall call) {
        SharedPreferences prefs = WidgetCore.prefs(getContext());
        String actionsJson = prefs.getString(WidgetCore.KEY_PENDING_ACTIONS, null);
        String navJson = prefs.getString(WidgetCore.KEY_PENDING_NAV, null);

        if (actionsJson != null || navJson != null) {
            SharedPreferences.Editor ed = prefs.edit();
            if (actionsJson != null) ed.remove(WidgetCore.KEY_PENDING_ACTIONS);
            if (navJson != null) ed.remove(WidgetCore.KEY_PENDING_NAV);
            ed.apply();
        }

        JSObject ret = new JSObject();
        if (actionsJson != null) ret.put("actionsJson", actionsJson);
        if (navJson != null) ret.put("navJson", navJson);
        call.resolve(ret);
    }
}
