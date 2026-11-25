package com.defter.planner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * WIDGET 2: Defter · Bugün & Hızlı Yoklama (4×3)
 * - Günlük ajanda görünümü (‹ Bugün › ile günler arası gezinti)
 * - Her ders satırında doğrudan tıklanabilir ✓ (Gidildi) ve ✕ (Gidilmedi) yoklama butonları
 * - Görev satırlarında doğrudan tıklanabilir ✓ tamamlama butonu
 */
public class TodayWidgetProvider extends AppWidgetProvider {

    private static final String KEY_DAY_OFFSET = "today_day_offset";
    private static final String KEY_DAY_OFFSET_ANCHOR = "today_day_anchor";

    public static final String ACTION_PREV = "com.defter.planner.today.PREV";
    public static final String ACTION_NEXT = "com.defter.planner.today.NEXT";
    public static final String ACTION_RESET = "com.defter.planner.today.RESET";
    public static final String ACTION_ATTENDANCE = "com.defter.planner.today.ATTENDANCE";
    public static final String ACTION_TASK = "com.defter.planner.today.TASK";

    private static final int MAX_ROWS = 6;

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
                    .putInt(KEY_DAY_OFFSET, offset)
                    .putString(KEY_DAY_OFFSET_ANCHOR, today)
                    .apply();
            refreshAll(context);
            WidgetScheduler.syncSchedule(context);
            return;
        }

        if (ACTION_ATTENDANCE.equals(action)) {
            String slotId = intent.getStringExtra(WidgetCore.EXTRA_SLOT_ID);
            String date = intent.getStringExtra(WidgetCore.EXTRA_DATE);
            String status = intent.getStringExtra(WidgetCore.EXTRA_STATUS);
            WidgetCore.handleQuickAttendance(context, slotId, date, status);
            WidgetScheduler.syncSchedule(context);
            return;
        }

        if (ACTION_TASK.equals(action)) {
            String taskId = intent.getStringExtra(WidgetCore.EXTRA_TASK_ID);
            String date = intent.getStringExtra(WidgetCore.EXTRA_DATE);
            WidgetCore.handleQuickTaskToggle(context, taskId, date);
            WidgetScheduler.syncSchedule(context);
            return;
        }

        super.onReceive(context, intent);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, TodayWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids.length == 0) return;
        RemoteViews views = build(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    private static RemoteViews build(Context context) {
        SharedPreferences prefs = WidgetCore.prefs(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today);

        String today = WidgetCore.todayString();
        String nowTime = WidgetCore.nowTimeString();
        int offset = currentOffset(prefs, today);

        Calendar targetCal = WidgetCore.parseDate(today);
        targetCal.add(Calendar.DAY_OF_MONTH, offset);
        String targetDate = WidgetCore.formatDate(targetCal);
        boolean isFutureDay = targetDate.compareTo(today) > 0;

        views.setTextViewText(R.id.today_title, WidgetCore.formatCompactDateTr(targetDate, today));

        JSONObject days = WidgetCore.readDays(context);
        JSONArray items = days == null ? null : days.optJSONArray(targetDate);
        int count = items == null ? 0 : items.length();

        views.setTextViewText(R.id.today_sub, buildDaySummarySubtitle(items, count));

        PendingIntent openTarget = WidgetCore.openAppIntent(
                context, 200, "calendar", targetDate, "day", false, null);
        views.setOnClickPendingIntent(R.id.today_title, openTarget);
        views.setOnClickPendingIntent(R.id.today_sub, openTarget);
        views.setOnClickPendingIntent(R.id.today_prev, nav(context, ACTION_PREV, 201));
        views.setOnClickPendingIntent(R.id.today_next, nav(context, ACTION_NEXT, 202));
        views.setOnClickPendingIntent(R.id.today_reset, nav(context, ACTION_RESET, 203));
        views.setOnClickPendingIntent(R.id.today_add,
                WidgetCore.openAppIntent(context, 204, "calendar", targetDate, "day", true, null));

        if (count == 0) {
            views.setViewVisibility(R.id.today_empty, View.VISIBLE);
            views.setOnClickPendingIntent(R.id.today_empty,
                    WidgetCore.openAppIntent(context, 205, "calendar", targetDate, "day", true, null));
            for (int k = 0; k < MAX_ROWS; k++) {
                int rowId = WidgetCore.idOf(context, "trow_" + k);
                int okId = WidgetCore.idOf(context, "trow_ok_" + k);
                int noId = WidgetCore.idOf(context, "trow_no_" + k);
                views.setViewVisibility(rowId, View.GONE);
                views.setViewVisibility(okId, View.GONE);
                views.setViewVisibility(noId, View.GONE);
            }
            return views;
        }

        views.setViewVisibility(R.id.today_empty, View.GONE);
        for (int k = 0; k < MAX_ROWS; k++) {
            int rowId = WidgetCore.idOf(context, "trow_" + k);
            int badgeId = WidgetCore.idOf(context, "trow_badge_" + k);
            int titleId = WidgetCore.idOf(context, "trow_title_" + k);
            int subId = WidgetCore.idOf(context, "trow_sub_" + k);
            int okId = WidgetCore.idOf(context, "trow_ok_" + k);
            int noId = WidgetCore.idOf(context, "trow_no_" + k);

            if (k >= count) {
                views.setViewVisibility(rowId, View.GONE);
                views.setViewVisibility(okId, View.GONE);
                views.setViewVisibility(noId, View.GONE);
                continue;
            }
            JSONObject it = items.optJSONObject(k);
            if (it == null) {
                views.setViewVisibility(rowId, View.GONE);
                views.setViewVisibility(okId, View.GONE);
                views.setViewVisibility(noId, View.GONE);
                continue;
            }
            views.setViewVisibility(rowId, View.VISIBLE);

            String kind = it.optString("k", "");
            String badge = it.optString("badge", "DERS");
            String title = it.optString("t", "");
            String sub = it.optString("sub", "");
            String hex = it.optString("c", null);
            String status = it.optString("status", "pending");

            views.setTextViewText(badgeId, badge);
            views.setInt(badgeId, "setBackgroundResource",
                    "exam".equals(kind) ? R.drawable.widget_pill_11 : WidgetCore.pillDrawableForColor(hex));
            views.setTextViewText(titleId, title);
            views.setTextViewText(subId, sub);
            views.setOnClickPendingIntent(rowId, openTarget);

            boolean isTracked = it.has("tracked")
                    ? it.optBoolean("tracked", true)
                    : it.optBoolean("canMark", true);
            String startTime = it.optString("s", "");
            boolean hasStarted = targetDate.compareTo(today) < 0
                    || (targetDate.equals(today) && (startTime.isEmpty() || startTime.compareTo(nowTime) <= 0));

            if ("session".equals(kind) && !isFutureDay && isTracked && hasStarted) {
                String slotId = it.optString("slotId", "");
                boolean isAtt = "attended".equals(status);
                boolean isAbs = "absent".equals(status);

                views.setViewVisibility(okId, View.VISIBLE);
                views.setViewVisibility(noId, View.VISIBLE);

                views.setInt(okId, "setBackgroundResource",
                        isAtt ? R.drawable.widget_btn_attend_active : R.drawable.widget_btn_outline);
                views.setTextColor(okId, isAtt ? Color.WHITE : context.getColor(R.color.widget_ink));

                views.setInt(noId, "setBackgroundResource",
                        isAbs ? R.drawable.widget_btn_absent_active : R.drawable.widget_btn_outline);
                views.setTextColor(noId, isAbs ? Color.WHITE : context.getColor(R.color.widget_ink));

                Intent okIntent = new Intent(context, TodayWidgetProvider.class)
                        .setAction(ACTION_ATTENDANCE)
                        .setData(Uri.parse("defter://today/att/" + slotId + "/" + targetDate + "/attended"))
                        .putExtra(WidgetCore.EXTRA_SLOT_ID, slotId)
                        .putExtra(WidgetCore.EXTRA_DATE, targetDate)
                        .putExtra(WidgetCore.EXTRA_STATUS, "attended");
                views.setOnClickPendingIntent(okId,
                        PendingIntent.getBroadcast(context, 220 + k * 2, okIntent, WidgetCore.flags()));

                Intent noIntent = new Intent(context, TodayWidgetProvider.class)
                        .setAction(ACTION_ATTENDANCE)
                        .setData(Uri.parse("defter://today/att/" + slotId + "/" + targetDate + "/absent"))
                        .putExtra(WidgetCore.EXTRA_SLOT_ID, slotId)
                        .putExtra(WidgetCore.EXTRA_DATE, targetDate)
                        .putExtra(WidgetCore.EXTRA_STATUS, "absent");
                views.setOnClickPendingIntent(noId,
                        PendingIntent.getBroadcast(context, 221 + k * 2, noIntent, WidgetCore.flags()));
            } else if ("task".equals(kind)) {
                String taskId = it.optString("taskId", "");
                boolean isDone = "done".equals(status);
                views.setViewVisibility(okId, View.VISIBLE);
                views.setViewVisibility(noId, View.GONE);
                views.setInt(okId, "setBackgroundResource",
                        isDone ? R.drawable.widget_btn_attend_active : R.drawable.widget_btn_outline);
                views.setTextColor(okId, isDone ? Color.WHITE : context.getColor(R.color.widget_ink));

                Intent taskIntent = new Intent(context, TodayWidgetProvider.class)
                        .setAction(ACTION_TASK)
                        .setData(Uri.parse("defter://today/task/" + taskId + "/" + targetDate))
                        .putExtra(WidgetCore.EXTRA_TASK_ID, taskId)
                        .putExtra(WidgetCore.EXTRA_DATE, targetDate);
                views.setOnClickPendingIntent(okId,
                        PendingIntent.getBroadcast(context, 240 + k, taskIntent, WidgetCore.flags()));
            } else {
                views.setViewVisibility(okId, View.GONE);
                views.setViewVisibility(noId, View.GONE);
            }
        }

        return views;
    }

    private static String buildDaySummarySubtitle(JSONArray items, int count) {
        if (items == null || count == 0) return "Kayıt yok · Dokunarak ekle";
        int sessions = 0, exams = 0, events = 0, tasks = 0;
        for (int i = 0; i < count; i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null) continue;
            String k = it.optString("k", "");
            if ("session".equals(k)) sessions++;
            else if ("exam".equals(k)) exams++;
            else if ("event".equals(k)) events++;
            else if ("task".equals(k)) tasks++;
        }
        StringBuilder sb = new StringBuilder();
        if (sessions > 0) sb.append(sessions).append(" ders");
        if (exams > 0) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(exams).append(" sınav");
        }
        if (events > 0) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(events).append(" etkinlik");
        }
        if (tasks > 0) {
            if (sb.length() > 0) sb.append(" · ");
            sb.append(tasks).append(" görev");
        }
        return sb.toString();
    }

    private static PendingIntent nav(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, TodayWidgetProvider.class).setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent, WidgetCore.flags());
    }

    private static int currentOffset(SharedPreferences prefs, String today) {
        String anchor = prefs.getString(KEY_DAY_OFFSET_ANCHOR, null);
        if (anchor == null || !anchor.equals(today)) return 0;
        return prefs.getInt(KEY_DAY_OFFSET, 0);
    }
}
