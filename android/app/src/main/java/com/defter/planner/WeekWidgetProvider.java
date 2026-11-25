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

/**
 * WIDGET 3: Defter · Haftalık Program (5×3)
 * - Pazartesi'den Pazar'a 7 sütunlu haftalık ders, derslik ve sınav tablosu
 * - ‹ Bu Hafta › ile haftalar arası gezinti
 * - Herhangi bir gün sütununa dokununca uygulamada doğrudan o günün Takvim görünümünü açma
 */
public class WeekWidgetProvider extends AppWidgetProvider {

    private static final String KEY_WEEK_OFFSET = "week_offset";
    private static final String KEY_WEEK_ANCHOR = "week_anchor";

    public static final String ACTION_PREV = "com.defter.planner.week.PREV";
    public static final String ACTION_NEXT = "com.defter.planner.week.NEXT";
    public static final String ACTION_RESET = "com.defter.planner.week.RESET";

    private static final int COLS = 7;
    private static final int MAX_CARDS = 5;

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
                    .putInt(KEY_WEEK_OFFSET, offset)
                    .putString(KEY_WEEK_ANCHOR, today)
                    .apply();
            refreshAll(context);
            WidgetScheduler.syncSchedule(context);
            return;
        }

        super.onReceive(context, intent);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, WeekWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids.length == 0) return;
        RemoteViews views = build(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    private static RemoteViews build(Context context) {
        SharedPreferences prefs = WidgetCore.prefs(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_week);

        String today = WidgetCore.todayString();
        int offset = currentOffset(prefs, today);

        Calendar monday = WidgetCore.parseDate(today);
        int monIdx = WidgetCore.mondayIndex(monday);
        monday.add(Calendar.DAY_OF_MONTH, -monIdx + (offset * 7));

        Calendar sunday = (Calendar) monday.clone();
        sunday.add(Calendar.DAY_OF_MONTH, 6);

        String weekStartIso = WidgetCore.formatDate(monday);
        String rangeTitle = formatWeekRange(monday, sunday, offset);
        views.setTextViewText(R.id.week_title, rangeTitle);

        views.setOnClickPendingIntent(R.id.week_prev, nav(context, ACTION_PREV, 301));
        views.setOnClickPendingIntent(R.id.week_next, nav(context, ACTION_NEXT, 302));
        views.setOnClickPendingIntent(R.id.week_reset, nav(context, ACTION_RESET, 303));
        views.setOnClickPendingIntent(R.id.week_title,
                WidgetCore.openAppIntent(context, 304, "calendar", weekStartIso, "week", false, null));
        views.setOnClickPendingIntent(R.id.week_add,
                WidgetCore.openAppIntent(context, 305, "calendar", weekStartIso, "week", true, null));

        JSONObject days = WidgetCore.readDays(context);
        Calendar cursor = (Calendar) monday.clone();

        for (int c = 0; c < COLS; c++) {
            String date = WidgetCore.formatDate(cursor);
            boolean isToday = date.equals(today);
            int colId = WidgetCore.idOf(context, "wcol_" + c);
            int dayNumId = WidgetCore.idOf(context, "wday_num_" + c);

            views.setInt(colId, "setBackgroundResource",
                    isToday ? R.drawable.widget_cell_today : R.drawable.widget_cell_normal);
            views.setTextViewText(dayNumId, String.valueOf(cursor.get(Calendar.DAY_OF_MONTH)));
            if (isToday) {
                views.setInt(dayNumId, "setBackgroundResource", R.drawable.widget_today);
                views.setTextColor(dayNumId, Color.WHITE);
            } else {
                views.setInt(dayNumId, "setBackgroundResource", 0);
                views.setTextColor(dayNumId, context.getColor(R.color.widget_ink));
            }

            PendingIntent openDay = WidgetCore.openAppIntent(
                    context, 310 + c, "calendar", date, "day", false, null);
            views.setOnClickPendingIntent(colId, openDay);

            JSONArray items = days == null ? null : days.optJSONArray(date);
            int count = items == null ? 0 : items.length();

            for (int k = 0; k < MAX_CARDS; k++) {
                int cardId = WidgetCore.idOf(context, "wcard_" + c + k);
                int timeId = WidgetCore.idOf(context, "wtime_" + c + k);
                int titleId = WidgetCore.idOf(context, "wtitle_" + c + k);

                if (k < count) {
                    JSONObject it = items.optJSONObject(k);
                    if (it == null) {
                        views.setViewVisibility(cardId, View.GONE);
                        continue;
                    }
                    views.setViewVisibility(cardId, View.VISIBLE);
                    String kind = it.optString("k", "");
                    String time = it.optString("s", "");
                    String loc = it.optString("loc", "");
                    String title = it.optString("short", it.optString("t", ""));
                    String hex = it.optString("c", null);

                    String topLine = time.isEmpty() ? it.optString("badge", "") : time;
                    if (!loc.isEmpty()) {
                        topLine = topLine + " · " + loc;
                    }
                    views.setInt(cardId, "setBackgroundResource",
                            "exam".equals(kind) ? R.drawable.widget_pill_11 : WidgetCore.pillDrawableForColor(hex));
                    views.setTextViewText(timeId, topLine);
                    views.setTextViewText(titleId, title);
                } else {
                    views.setViewVisibility(cardId, View.GONE);
                    views.setTextViewText(timeId, "");
                    views.setTextViewText(titleId, "");
                }
            }

            cursor.add(Calendar.DAY_OF_MONTH, 1);
        }

        return views;
    }

    private static String formatWeekRange(Calendar mon, Calendar sun, int offset) {
        int d1 = mon.get(Calendar.DAY_OF_MONTH);
        int d2 = sun.get(Calendar.DAY_OF_MONTH);
        String m1 = WidgetCore.MONTHS_SHORT_TR[mon.get(Calendar.MONTH)];
        String m2 = WidgetCore.MONTHS_SHORT_TR[sun.get(Calendar.MONTH)];
        String range = (mon.get(Calendar.MONTH) == sun.get(Calendar.MONTH))
                ? (d1 + "–" + d2 + " " + WidgetCore.MONTHS_TR[mon.get(Calendar.MONTH)])
                : (d1 + " " + m1 + " – " + d2 + " " + m2);
        return (offset == 0) ? ("Bu Hafta · " + range) : range;
    }

    private static PendingIntent nav(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, WeekWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent, WidgetCore.flags());
    }

    private static int currentOffset(SharedPreferences prefs, String today) {
        String anchor = prefs.getString(KEY_WEEK_ANCHOR, null);
        if (anchor == null || !anchor.equals(today)) return 0;
        return prefs.getInt(KEY_WEEK_OFFSET, 0);
    }
}
