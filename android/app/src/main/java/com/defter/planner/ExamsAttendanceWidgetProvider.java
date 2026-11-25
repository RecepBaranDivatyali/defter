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

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * WIDGET 4: Defter · Sınav & Devamsızlık (4×2)
 * - Üstteki sekmelerden "Sınav Sayacı" ve "Devamsızlık" görünümleri arasında tek dokunuşla geçiş
 * - Sınav Sayacı: Yaklaşan sınavlar, tarih/saat/derslik ve kalan gün rozeti
 * - Devamsızlık: Ders bazlı güncel devamsızlık sayısı, katılım yüzdesi ve risk rozeti
 */
public class ExamsAttendanceWidgetProvider extends AppWidgetProvider {

    private static final String KEY_MODE = "ea_mode"; // "exams" | "attendance"

    public static final String ACTION_TAB_EXAMS = "com.defter.planner.ea.TAB_EXAMS";
    public static final String ACTION_TAB_ATT = "com.defter.planner.ea.TAB_ATT";

    private static final int MAX_ROWS = 4;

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

        if (ACTION_TAB_EXAMS.equals(action) || ACTION_TAB_ATT.equals(action)) {
            String mode = ACTION_TAB_ATT.equals(action) ? "attendance" : "exams";
            prefs.edit().putString(KEY_MODE, mode).apply();
            refreshAll(context);
            WidgetScheduler.syncSchedule(context);
            return;
        }

        super.onReceive(context, intent);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, ExamsAttendanceWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids.length == 0) return;
        RemoteViews views = build(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    private static RemoteViews build(Context context) {
        SharedPreferences prefs = WidgetCore.prefs(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_exams_attendance);

        String mode = prefs.getString(KEY_MODE, "exams");
        boolean isExams = !"attendance".equals(mode);

        // Sekme düğmeleri görünümü
        views.setInt(R.id.ea_tab_exams, "setBackgroundResource",
                isExams ? R.drawable.widget_btn_ink : R.drawable.widget_btn_outline);
        views.setTextColor(R.id.ea_tab_exams,
                isExams ? Color.WHITE : context.getColor(R.color.widget_ink));

        views.setInt(R.id.ea_tab_att, "setBackgroundResource",
                !isExams ? R.drawable.widget_btn_ink : R.drawable.widget_btn_outline);
        views.setTextColor(R.id.ea_tab_att,
                !isExams ? Color.WHITE : context.getColor(R.color.widget_ink));

        views.setOnClickPendingIntent(R.id.ea_tab_exams, tabIntent(context, ACTION_TAB_EXAMS, 401));
        views.setOnClickPendingIntent(R.id.ea_tab_att, tabIntent(context, ACTION_TAB_ATT, 402));

        String targetTab = isExams ? "courses" : "attendance";
        views.setOnClickPendingIntent(R.id.ea_open_btn,
                WidgetCore.openAppIntent(context, 403, targetTab, null, null, false, null));

        JSONObject summary = WidgetCore.readSummary(context);
        if (isExams) {
            JSONArray exams = summary == null ? null : summary.optJSONArray("upcomingExams");
            drawExams(context, views, exams);
        } else {
            JSONArray atts = summary == null ? null : summary.optJSONArray("courseAttendances");
            drawAttendances(context, views, atts);
        }

        return views;
    }

    private static void drawExams(Context context, RemoteViews views, JSONArray exams) {
        int rawCount = exams == null ? 0 : exams.length();
        String today = WidgetCore.todayString();

        // Bugünün tarihine göre yaklaşan ve geçmiş sınavları canlı yeniden sırala
        List<JSONObject> futureOrToday = new ArrayList<>();
        List<JSONObject> past = new ArrayList<>();
        for (int i = 0; i < rawCount; i++) {
            JSONObject ex = exams.optJSONObject(i);
            if (ex == null) continue;
            String d = ex.optString("date", "");
            if (d.isEmpty() || d.compareTo(today) >= 0) {
                futureOrToday.add(ex);
            } else {
                past.add(ex);
            }
        }
        Comparator<JSONObject> byDateAsc = (a, b) ->
                a.optString("date", "").compareTo(b.optString("date", ""));
        Collections.sort(futureOrToday, byDateAsc);
        Collections.sort(past, byDateAsc);

        List<JSONObject> ordered = new ArrayList<>(futureOrToday.size() + past.size());
        ordered.addAll(futureOrToday);
        ordered.addAll(past);

        int count = ordered.size();
        if (count == 0) {
            views.setViewVisibility(R.id.ea_empty, View.VISIBLE);
            views.setTextViewText(R.id.ea_empty, "Yaklaşan sınav bulunmuyor · Dersler sekmesinden ekleyebilirsin.");
            views.setOnClickPendingIntent(R.id.ea_empty,
                    WidgetCore.openAppIntent(context, 410, "courses", null, null, false, null));
            for (int k = 0; k < MAX_ROWS; k++) {
                views.setViewVisibility(WidgetCore.idOf(context, "earow_" + k), View.GONE);
            }
            return;
        }

        views.setViewVisibility(R.id.ea_empty, View.GONE);
        for (int k = 0; k < MAX_ROWS; k++) {
            int rowId = WidgetCore.idOf(context, "earow_" + k);
            int dotId = WidgetCore.idOf(context, "earow_dot_" + k);
            int titleId = WidgetCore.idOf(context, "earow_title_" + k);
            int subId = WidgetCore.idOf(context, "earow_sub_" + k);
            int badgeId = WidgetCore.idOf(context, "earow_badge_" + k);

            if (k >= count) {
                views.setViewVisibility(rowId, View.GONE);
                continue;
            }
            JSONObject ex = ordered.get(k);
            if (ex == null) {
                views.setViewVisibility(rowId, View.GONE);
                continue;
            }
            views.setViewVisibility(rowId, View.VISIBLE);

            String courseName = ex.optString("courseName", "");
            String title = ex.optString("title", "");
            String typeLabel = ex.optString("typeLabel", "Sınav");
            String dateLabel = ex.optString("dateLabel", "");
            String hex = ex.optString("c", ex.optString("color", null));
            String examDate = ex.optString("date", null);
            String status = ex.optString("status", "upcoming");

            int daysLeft = (examDate != null && examDate.length() >= 10)
                    ? WidgetCore.diffDays(examDate, today)
                    : ex.optInt("daysLeft", 99);
            String countdown;
            if (!status.isEmpty() && !"upcoming".equals(status)) {
                countdown = ex.optString("countdownLabel", status);
            } else if (daysLeft == 0) {
                countdown = "Bugün!";
            } else if (daysLeft == 1) {
                countdown = "Yarın!";
            } else if (daysLeft > 1) {
                countdown = daysLeft + " gün";
            } else {
                countdown = Math.abs(daysLeft) + "g önce";
            }

            views.setInt(dotId, "setBackgroundResource", WidgetCore.pillDrawableForColor(hex));
            views.setTextViewText(titleId, courseName + " · " + title + " (" + typeLabel + ")");
            views.setTextViewText(subId, dateLabel);
            views.setTextViewText(badgeId, countdown);

            int statusBg = R.drawable.widget_status_ok;
            if ("upcoming".equals(status) || status.isEmpty()) {
                if (daysLeft >= 0 && daysLeft <= 2) {
                    statusBg = R.drawable.widget_status_danger;
                } else if (daysLeft > 2 && daysLeft <= 7) {
                    statusBg = R.drawable.widget_status_warn;
                }
            }
            views.setInt(badgeId, "setBackgroundResource", statusBg);

            if (examDate != null && !examDate.isEmpty()) {
                views.setOnClickPendingIntent(rowId,
                        WidgetCore.openAppIntent(context, 420 + k, "calendar", examDate, "day", false, null));
            } else {
                views.setOnClickPendingIntent(rowId,
                        WidgetCore.openAppIntent(context, 420 + k, "courses", null, null, false, null));
            }
        }
    }

    private static void drawAttendances(Context context, RemoteViews views, JSONArray atts) {
        int count = atts == null ? 0 : atts.length();
        if (count == 0) {
            views.setViewVisibility(R.id.ea_empty, View.VISIBLE);
            views.setTextViewText(R.id.ea_empty, "Devamsızlık takibi yapılan ders bulunmuyor.");
            views.setOnClickPendingIntent(R.id.ea_empty,
                    WidgetCore.openAppIntent(context, 430, "attendance", null, null, false, null));
            for (int k = 0; k < MAX_ROWS; k++) {
                views.setViewVisibility(WidgetCore.idOf(context, "earow_" + k), View.GONE);
            }
            return;
        }

        views.setViewVisibility(R.id.ea_empty, View.GONE);
        for (int k = 0; k < MAX_ROWS; k++) {
            int rowId = WidgetCore.idOf(context, "earow_" + k);
            int dotId = WidgetCore.idOf(context, "earow_dot_" + k);
            int titleId = WidgetCore.idOf(context, "earow_title_" + k);
            int subId = WidgetCore.idOf(context, "earow_sub_" + k);
            int badgeId = WidgetCore.idOf(context, "earow_badge_" + k);

            if (k >= count) {
                views.setViewVisibility(rowId, View.GONE);
                continue;
            }
            JSONObject att = atts.optJSONObject(k);
            if (att == null) {
                views.setViewVisibility(rowId, View.GONE);
                continue;
            }
            views.setViewVisibility(rowId, View.VISIBLE);

            String courseId = att.optString("courseId", null);
            String name = att.optString("name", "");
            String headline = att.optString("headline", "");
            String subText = att.optString("subText", "");
            String rateText = att.optString("rateText", "");
            String hex = att.optString("color", null);
            String level = att.optString("level", "ok");

            views.setInt(dotId, "setBackgroundResource", WidgetCore.pillDrawableForColor(hex));
            views.setTextViewText(titleId, name + " · " + headline);
            views.setTextViewText(subId, subText);
            views.setTextViewText(badgeId, rateText);

            int statusBg = R.drawable.widget_status_ok;
            if ("danger".equals(level)) {
                statusBg = R.drawable.widget_status_danger;
            } else if ("warn".equals(level)) {
                statusBg = R.drawable.widget_status_warn;
            }
            views.setInt(badgeId, "setBackgroundResource", statusBg);

            views.setOnClickPendingIntent(rowId,
                    WidgetCore.openAppIntent(context, 440 + k, "attendance", null, null, false, courseId));
        }
    }

    private static PendingIntent tabIntent(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, ExamsAttendanceWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent, WidgetCore.flags());
    }
}
