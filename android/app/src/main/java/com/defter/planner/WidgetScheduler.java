package com.defter.planner;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * Tüm Defter widget'larının gece yarısında (00:00), ders başlangıç saatlerinde
 * ve periyodik olarak güncellenmesini garanti altına alan zamanlayıcı.
 *
 * Çift katmanlı koruma:
 *  1) AlarmManager (setAndAllowWhileIdle / setExactAndAllowWhileIdle): Doze modunda
 *     bile gece yarısında ve bugünün sıradaki ders başlangıcında widget'ları yeniler.
 *     Android 12+ için ek özel izin (SCHEDULE_EXACT_ALARM) gerektirmez.
 *  2) JobScheduler (setPeriodic + setPersisted): Cihaz yeniden başlasa veya OEM pil
 *     optimizasyonu alarmı erteleseydi bile periyodik olarak widget'ları yeniler ve
 *     bir sonraki alarmı yeniden kurar.
 */
public final class WidgetScheduler {

    public static final String ACTION_WIDGET_REFRESH = "com.defter.planner.ACTION_WIDGET_REFRESH";

    private static final int ALARM_REQUEST_CODE = 9001;
    private static final int JOB_ID = 9002;
    private static final long PERIODIC_INTERVAL_MS = 30L * 60L * 1000L; // 30 dakika
    private static final long PERIODIC_FLEX_MS = 10L * 60L * 1000L;     // 10 dakika esneklik
    private static final long MIN_ALARM_LEAD_MS = 5L * 1000L;           // En az 5 sn ileriye kur

    private WidgetScheduler() {}

    /** Ana ekranda en az bir Defter widget'ı varsa zamanlayıcıları kurar, yoksa iptal eder. */
    public static void syncSchedule(Context context) {
        if (context == null) return;
        Context appCtx = context.getApplicationContext();
        if (!WidgetCore.hasAnyWidget(appCtx)) {
            cancelAll(appCtx);
            return;
        }
        scheduleNextAlarm(appCtx);
        ensurePeriodicJob(appCtx);
    }

    /** Bir sonraki gece yarısı (00:00:05) veya bugünün sıradaki ders başlangıcına alarm kurar. */
    @SuppressLint("MissingPermission")
    public static void scheduleNextAlarm(Context context) {
        if (context == null) return;
        Context appCtx = context.getApplicationContext();
        AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        long triggerAtMillis = computeNextTriggerMillis(appCtx);
        PendingIntent pi = alarmPendingIntent(
                appCtx, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (pi == null) return;

        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            }
        } catch (SecurityException e) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            } catch (Exception ignored) {}
        } catch (Exception ignored) {}
    }

    /** Periyodik JobScheduler görevini (zaten kurulu değilse) kurar. */
    public static void ensurePeriodicJob(Context context) {
        if (context == null) return;
        Context appCtx = context.getApplicationContext();
        JobScheduler scheduler = (JobScheduler) appCtx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler == null) return;

        if (scheduler.getPendingJob(JOB_ID) != null) {
            return;
        }

        ComponentName service = new ComponentName(appCtx, WidgetRefreshJobService.class);
        try {
            JobInfo job = new JobInfo.Builder(JOB_ID, service)
                    .setPeriodic(PERIODIC_INTERVAL_MS, PERIODIC_FLEX_MS)
                    .setPersisted(true)
                    .build();
            scheduler.schedule(job);
        } catch (Exception e) {
            try {
                JobInfo fallback = new JobInfo.Builder(JOB_ID, service)
                        .setPeriodic(PERIODIC_INTERVAL_MS, PERIODIC_FLEX_MS)
                        .build();
                scheduler.schedule(fallback);
            } catch (Exception ignored) {}
        }
    }

    /** Tüm widget'lar ana ekrandan kaldırıldığında arka plan işlerini temizler. */
    public static void cancelAll(Context context) {
        if (context == null) return;
        Context appCtx = context.getApplicationContext();
        try {
            AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
            PendingIntent pi = alarmPendingIntent(
                    appCtx, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (am != null && pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        } catch (Exception ignored) {}

        try {
            JobScheduler scheduler = (JobScheduler) appCtx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (scheduler != null) {
                scheduler.cancel(JOB_ID);
            }
        } catch (Exception ignored) {}
    }

    private static PendingIntent alarmPendingIntent(Context context, int flags) {
        Intent intent = new Intent(context, WidgetRefreshReceiver.class);
        intent.setAction(ACTION_WIDGET_REFRESH);
        return PendingIntent.getBroadcast(context, ALARM_REQUEST_CODE, intent, flags);
    }

    /**
     * Bir sonraki anlamlı yenileme zamanını hesaplar:
     *  - Bir sonraki gece yarısı + 5 saniye (yeni gün geçişi)
     *  - Bugün henüz başlamamış, yoklama takipli bir ders varsa onun başlangıç zamanı + 5 saniye
     * Hangisi daha yakınsa onu seçer.
     */
    private static long computeNextTriggerMillis(Context context) {
        long nowMs = System.currentTimeMillis();

        Calendar midnight = Calendar.getInstance();
        midnight.setTimeInMillis(nowMs);
        midnight.add(Calendar.DAY_OF_MONTH, 1);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 5);
        midnight.set(Calendar.MILLISECOND, 0);
        long bestTrigger = midnight.getTimeInMillis();

        try {
            Calendar todayCal = Calendar.getInstance();
            todayCal.setTimeInMillis(nowMs);
            String todayIso = WidgetCore.formatDate(todayCal);
            JSONObject days = WidgetCore.readDays(context);
            JSONArray items = days == null ? null : days.optJSONArray(todayIso);
            if (items != null) {
                for (int i = 0; i < items.length(); i++) {
                    JSONObject it = items.optJSONObject(i);
                    if (it == null || !"session".equals(it.optString("k", ""))) continue;
                    boolean tracked = it.has("tracked")
                            ? it.optBoolean("tracked", true)
                            : it.optBoolean("canMark", true);
                    if (!tracked) continue;
                    String start = it.optString("s", "");
                    int colon = start.indexOf(':');
                    if (colon <= 0 || colon + 2 >= start.length()) continue;
                    int h = Integer.parseInt(start.substring(0, colon));
                    int m = Integer.parseInt(start.substring(colon + 1, Math.min(start.length(), colon + 3)));
                    if (h < 0 || h > 23 || m < 0 || m > 59) continue;

                    Calendar sessCal = (Calendar) todayCal.clone();
                    sessCal.set(Calendar.HOUR_OF_DAY, h);
                    sessCal.set(Calendar.MINUTE, m);
                    sessCal.set(Calendar.SECOND, 5);
                    sessCal.set(Calendar.MILLISECOND, 0);
                    long sessMs = sessCal.getTimeInMillis();
                    if (sessMs > nowMs + 1000L && sessMs < bestTrigger) {
                        bestTrigger = sessMs;
                    }
                }
            }
        } catch (Exception ignored) {}

        if (bestTrigger < nowMs + MIN_ALARM_LEAD_MS) {
            bestTrigger = nowMs + MIN_ALARM_LEAD_MS;
        }
        return bestTrigger;
    }
}
