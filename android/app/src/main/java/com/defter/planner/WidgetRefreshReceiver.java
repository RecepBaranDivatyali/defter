package com.defter.planner;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Gece yarısı (AlarmManager / DATE_CHANGED), sistem saati veya saat dilimi değişikliği,
 * cihaz açılışı (BOOT_COMPLETED) ve uygulama güncellemesi (MY_PACKAGE_REPLACED)
 * anlarında tüm Defter widget'larını yeniler ve zamanlayıcıyı canlı tutar.
 */
public class WidgetRefreshReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (WidgetScheduler.ACTION_WIDGET_REFRESH.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_LOCALE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            if (WidgetCore.hasAnyWidget(context)) {
                WidgetCore.refreshAllWidgets(context);
                WidgetScheduler.syncSchedule(context);
            } else {
                WidgetScheduler.cancelAll(context);
            }
        }
    }
}
