package com.defter.planner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/**
 * WIDGET 1: Defter · Aylık Ajanda (5×4)
 * - 6×7 vektör keskinliğinde tam ekran aylık takvim ızgarası
 * - Her gün kutusunda 6 adet renkli şerit yuvası (bar_rc0..bar_rc5) ile gün içindeki tüm ders,
 *   sınav, etkinlik ve görevleri "+2 daha" ile gizlemeden doğrudan gösterir.
 * - Herhangi bir güne dokunulduğunda doğrudan uygulamada o günün Takvim görünümünü açar.
 * - RemoteViews.reapply() davranışına karşı tüm aktif/pasif view durumlarını açıkça sıfırlar.
 */
public class MonthWidgetProvider extends AppWidgetProvider {

    private static final String KEY_OFFSET = "month_offset";
    private static final String KEY_OFFSET_DAY = "month_offset_day";

    public static final String ACTION_PREV = "com.defter.planner.month.PREV";
    public static final String ACTION_NEXT = "com.defter.planner.month.NEXT";
    public static final String ACTION_RESET = "com.defter.planner.month.RESET";

    private static final int ROWS = 6;
    private static final int COLS = 7;
    private static final int MAX_BARS = 6;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        RemoteViews views = build(context);
        for (int id : appWidgetIds) {
            manager.updateAppWidget(id, views);
        }
        WidgetScheduler.syncSchedule(context);
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        WidgetScheduler.syncSchedule(context);
    }

    @Override
    public void onDeleted(Context context, int[] appWidgetIds) {
        super.onDeleted(context, appWidgetIds);
        WidgetScheduler.syncSchedule(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        WidgetScheduler.syncSchedule(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        SharedPreferences prefs = WidgetCore.prefs(context);
        String today = WidgetCore.todayString();

        if (ACTION_PREV.equals(action) || ACTION_NEXT.equals(action) || ACTION_RESET.equals(action)) {
            int offset;
            if (ACTION_RESET.equals(action)) {
                offset = 0;
            } else {
                offset = currentOffset(prefs, today) + (ACTION_NEXT.equals(action) ? 1 : -1);
            }
            prefs.edit()
                    .putInt(KEY_OFFSET, offset)
                    .putString(KEY_OFFSET_DAY, today)
                    .apply();
            refreshAll(context);
            WidgetScheduler.syncSchedule(context);
            return;
        }

        super.onReceive(context, intent);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, MonthWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids.length == 0) return;
        RemoteViews views = build(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    private static RemoteViews build(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_month);
        try {
            SharedPreferences prefs = WidgetCore.prefs(context);
            String today = WidgetCore.todayString();
            int offset = currentOffset(prefs, today);

            Calendar month = WidgetCore.parseDate(today);
            month.set(Calendar.DAY_OF_MONTH, 1);
            month.add(Calendar.MONTH, offset);
            int viewMonth = month.get(Calendar.MONTH);
            int viewYear = month.get(Calendar.YEAR);

            String monthIso = WidgetCore.formatDate(month);
            String actionTargetDate = (offset == 0) ? today : monthIso;

            String title = WidgetCore.MONTHS_TR[viewMonth] + " " + viewYear;
            views.setTextViewText(R.id.widget_title, title);

            JSONObject days = WidgetCore.readDays(context);

            Calendar cursor = (Calendar) month.clone();
            int mondayBased = WidgetCore.mondayIndex(cursor);
            cursor.add(Calendar.DAY_OF_MONTH, -mondayBased);

            int reqBase = 1000;
            for (int r = 0; r < ROWS; r++) {
                for (int c = 0; c < COLS; c++) {
                    String date = String.format(Locale.US, "%04d-%02d-%02d",
                            cursor.get(Calendar.YEAR), cursor.get(Calendar.MONTH) + 1,
                            cursor.get(Calendar.DAY_OF_MONTH));
                    boolean inMonth = cursor.get(Calendar.MONTH) == viewMonth;
                    boolean isToday = date.equals(today);
                    JSONArray items = days == null ? null : days.optJSONArray(date);

                    drawCell(context, views, r, c, cursor.get(Calendar.DAY_OF_MONTH),
                            date, inMonth, isToday, items, reqBase++);
                    cursor.add(Calendar.DAY_OF_MONTH, 1);
                }
            }

            // Üst Çubuk Dokunma Eylemleri
            views.setOnClickPendingIntent(R.id.widget_prev, broadcastNav(context, ACTION_PREV, 10));
            views.setOnClickPendingIntent(R.id.widget_next, broadcastNav(context, ACTION_NEXT, 11));
            views.setOnClickPendingIntent(R.id.widget_today_btn, broadcastNav(context, ACTION_RESET, 12));
            views.setOnClickPendingIntent(R.id.widget_title,
                    WidgetCore.openAppIntent(context, 13, "calendar", actionTargetDate, "month", false, null));
            views.setOnClickPendingIntent(R.id.widget_add,
                    WidgetCore.openAppIntent(context, 14, "calendar", actionTargetDate, "day", true, null));
        } catch (Throwable ignored) {}
        return views;
    }

    private static void drawCell(Context context, RemoteViews views, int r, int c, int dayOfMonth,
                                 String date, boolean inMonth, boolean isToday,
                                 JSONArray items, int reqCode) {
        int cellId = WidgetCore.idOf(context, "cell_" + r + c);
        int dayId = WidgetCore.idOf(context, "day_" + r + c);

        // Hücre arka planı: RemoteViews.reapply() için her durumda açıkça set edilmeli
        if (isToday) {
            views.setInt(cellId, "setBackgroundResource", R.drawable.widget_cell_today);
        } else if (inMonth) {
            views.setInt(cellId, "setBackgroundResource", R.drawable.widget_cell_normal);
        } else {
            views.setInt(cellId, "setBackgroundResource", R.drawable.widget_cell_other);
        }

        // Hücreye tıklama: doğrudan uygulamada o günün Takvim → Gün görünümünü açar
        views.setOnClickPendingIntent(cellId,
                WidgetCore.openAppIntent(context, reqCode, "calendar", date, "day", false, null));

        // Gün numarası ve rozeti: her durumda açıkça set edilmeli
        views.setTextViewText(dayId, String.valueOf(dayOfMonth));
        if (isToday) {
            views.setInt(dayId, "setBackgroundResource", R.drawable.widget_today);
            views.setTextColor(dayId, Color.WHITE);
        } else {
            views.setInt(dayId, "setBackgroundResource", 0);
            views.setTextColor(dayId, context.getColor(
                    inMonth ? R.color.widget_ink : R.color.widget_ink_faint));
        }

        // Gün içindeki tüm kayıtları (6 şeride kadar) tek tek renkli kutucuk olarak çiz
        int count = items == null ? 0 : items.length();
        for (int k = 0; k < MAX_BARS; k++) {
            int barId = WidgetCore.idOf(context, "bar_" + r + c + k);
            if (k < count) {
                JSONObject it = items.optJSONObject(k);
                String label = it == null ? "" : it.optString("short", it.optString("t", ""));
                String hex = it == null ? null : it.optString("c", null);
                String kind = it == null ? "" : it.optString("k", "");
                int pillRes = "exam".equals(kind)
                        ? R.drawable.widget_pill_11
                        : WidgetCore.pillDrawableForColor(hex);
                views.setViewVisibility(barId, View.VISIBLE);
                views.setTextViewText(barId, label);
                views.setInt(barId, "setBackgroundResource", pillRes);
            } else {
                views.setViewVisibility(barId, View.GONE);
                views.setTextViewText(barId, "");
            }
        }
    }

    private static PendingIntent broadcastNav(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, MonthWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent, WidgetCore.flags());
    }

    private static int currentOffset(SharedPreferences prefs, String today) {
        String day = prefs.getString(KEY_OFFSET_DAY, null);
        if (day == null || !day.equals(today)) return 0;
        return prefs.getInt(KEY_OFFSET, 0);
    }
}
