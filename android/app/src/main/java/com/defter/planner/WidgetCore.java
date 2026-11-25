package com.defter.planner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.util.Calendar;
import java.util.Locale;

/**
 * Tüm Defter widget'ları (Aylık, Bugün & Yoklama, Haftalık, Sınav & Devamsızlık)
 * için ortak veri, renk eşleme, hızlı eylem (yoklama/görev) ve derin bağlantı yardımcısı.
 */
public final class WidgetCore {

    public static final String PREFS = "defter_widget";
    public static final String KEY_SUMMARY = "summary";
    public static final String KEY_PENDING_ACTIONS = "pendingActions";
    public static final String KEY_PENDING_NAV = "pendingNav";

    public static final String ACTION_QUICK_ATTENDANCE = "com.defter.planner.widget.QUICK_ATTENDANCE";
    public static final String ACTION_QUICK_TASK = "com.defter.planner.widget.QUICK_TASK";

    public static final String EXTRA_SLOT_ID = "slotId";
    public static final String EXTRA_DATE = "date";
    public static final String EXTRA_STATUS = "status";
    public static final String EXTRA_TASK_ID = "taskId";

    public static final String EXTRA_NAV_TAB = "defter_nav_tab";
    public static final String EXTRA_NAV_DATE = "defter_nav_date";
    public static final String EXTRA_NAV_VIEW_MODE = "defter_nav_view_mode";
    public static final String EXTRA_NAV_NEW_EVENT = "defter_nav_new_event";
    public static final String EXTRA_NAV_COURSE_ID = "defter_nav_course_id";

    public static final String[] MONTHS_TR = {
        "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
        "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
    };

    public static final String[] MONTHS_SHORT_TR = {
        "Oca", "Şub", "Mar", "Nis", "May", "Haz",
        "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"
    };

    public static final String[] WEEKDAYS_TR = {
        "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"
    };

    public static final String[] WEEKDAYS_SHORT_TR = {
        "Pzt", "Sal", "Çar", "Per", "Cum", "Cts", "Paz"
    };

    private static final String[] PALETTE_HEX = {
        "#B5452F", // 0 Kiremit
        "#B97708", // 1 Hardal
        "#667626", // 2 Zeytin
        "#2E7A5B", // 3 Çam
        "#1F6F85", // 4 Petrol
        "#34569B", // 5 Lacivert
        "#8C4A6B", // 6 Erik
        "#85603F", // 7 Kahve
        "#5E6B73", // 8 Kurşun
        "#B04A6A", // 9 Gül
        "#2B3A55", // 10 Mürekkep
        "#C4553F"  // 11 Kenar Kırmızısı
    };

    private static final int[] PILL_RES = {
        R.drawable.widget_pill_0,
        R.drawable.widget_pill_1,
        R.drawable.widget_pill_2,
        R.drawable.widget_pill_3,
        R.drawable.widget_pill_4,
        R.drawable.widget_pill_5,
        R.drawable.widget_pill_6,
        R.drawable.widget_pill_7,
        R.drawable.widget_pill_8,
        R.drawable.widget_pill_9,
        R.drawable.widget_pill_10,
        R.drawable.widget_pill_11
    };

    private WidgetCore() {}

    public static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static String todayString() {
        Calendar n = Calendar.getInstance();
        return formatDate(n);
    }

    /** Yerel duvar saati 'HH:mm' biçiminde. */
    public static String nowTimeString() {
        Calendar n = Calendar.getInstance();
        return String.format(Locale.US, "%02d:%02d",
                n.get(Calendar.HOUR_OF_DAY), n.get(Calendar.MINUTE));
    }

    /** isoDateA - isoDateB gün farkı (A sonra ise pozitif). DST değişimlerinden etkilenmez. */
    public static int diffDays(String isoDateA, String isoDateB) {
        long a = toEpochDay(isoDateA);
        long b = toEpochDay(isoDateB);
        if (a == Long.MIN_VALUE || b == Long.MIN_VALUE) return 0;
        return (int) (a - b);
    }

    private static long toEpochDay(String isoDate) {
        if (isoDate == null || isoDate.length() < 10) return Long.MIN_VALUE;
        try {
            int y = Integer.parseInt(isoDate.substring(0, 4));
            int m = Integer.parseInt(isoDate.substring(5, 7));
            int d = Integer.parseInt(isoDate.substring(8, 10));
            return LocalDate.of(y, m, d).toEpochDay();
        } catch (Exception e) {
            return Long.MIN_VALUE;
        }
    }

    /** Ana ekranda en az bir adet Defter widget'ı aktif mi? */
    public static boolean hasAnyWidget(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            if (manager == null) return false;
            Class<?>[] providers = {
                MonthWidgetProvider.class,
                TodayWidgetProvider.class,
                WeekWidgetProvider.class,
                ExamsAttendanceWidgetProvider.class
            };
            for (Class<?> cls : providers) {
                int[] ids = manager.getAppWidgetIds(new ComponentName(context, cls));
                if (ids != null && ids.length > 0) {
                    return true;
                }
            }
        } catch (Exception ignored) {}
        return false;
    }

    public static String formatDate(Calendar cal) {
        return String.format(Locale.US, "%04d-%02d-%02d",
                cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH));
    }

    public static Calendar parseDate(String isoDate) {
        Calendar cal = Calendar.getInstance();
        if (isoDate != null && isoDate.length() >= 10) {
            try {
                int y = Integer.parseInt(isoDate.substring(0, 4));
                int m = Integer.parseInt(isoDate.substring(5, 7)) - 1;
                int d = Integer.parseInt(isoDate.substring(8, 10));
                cal.set(y, m, d, 12, 0, 0);
                cal.set(Calendar.MILLISECOND, 0);
                return cal;
            } catch (NumberFormatException ignored) {}
        }
        return cal;
    }

    /** 0 = Pazartesi … 6 = Pazar */
    public static int mondayIndex(Calendar cal) {
        return (cal.get(Calendar.DAY_OF_WEEK) + 5) % 7;
    }

    public static String formatFullDateTr(String isoDate, String today) {
        Calendar cal = parseDate(isoDate);
        int day = cal.get(Calendar.DAY_OF_MONTH);
        String month = MONTHS_TR[cal.get(Calendar.MONTH)];
        String weekday = WEEKDAYS_TR[mondayIndex(cal)];
        String prefix = "";
        if (isoDate.equals(today)) {
            prefix = "Bugün · ";
        }
        return prefix + day + " " + month + " " + weekday;
    }

    public static String formatCompactDateTr(String isoDate, String today) {
        Calendar cal = parseDate(isoDate);
        int day = cal.get(Calendar.DAY_OF_MONTH);
        String month = MONTHS_SHORT_TR[cal.get(Calendar.MONTH)];
        String weekday = WEEKDAYS_SHORT_TR[mondayIndex(cal)];
        if (isoDate.equals(today)) {
            return "Bugün · " + day + " " + month + " " + weekday;
        }
        return day + " " + month + " " + weekday;
    }

    /** Verilen #RRGGBB rengine en yakın vektör şerit drawable kaynağını döndürür. */
    public static int pillDrawableForColor(String hex) {
        if (hex == null || hex.isEmpty()) return R.drawable.widget_pill_10;
        for (int i = 0; i < PALETTE_HEX.length; i++) {
            if (PALETTE_HEX[i].equalsIgnoreCase(hex)) {
                return PILL_RES[i];
            }
        }
        try {
            int target = Color.parseColor(hex);
            int tr = Color.red(target);
            int tg = Color.green(target);
            int tb = Color.blue(target);
            int bestIdx = 10;
            int bestDist = Integer.MAX_VALUE;
            for (int i = 0; i < PALETTE_HEX.length; i++) {
                int c = Color.parseColor(PALETTE_HEX[i]);
                int dr = tr - Color.red(c);
                int dg = tg - Color.green(c);
                int db = tb - Color.blue(c);
                int dist = dr * dr + dg * dg + db * db;
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = i;
                }
            }
            return PILL_RES[bestIdx];
        } catch (IllegalArgumentException e) {
            return R.drawable.widget_pill_10;
        }
    }

    public static JSONObject readSummary(Context context) {
        String raw = prefs(context).getString(KEY_SUMMARY, null);
        if (raw == null || raw.isEmpty()) return null;
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return null;
        }
    }

    public static JSONObject readDays(Context context) {
        JSONObject s = readSummary(context);
        return s == null ? null : s.optJSONObject("days");
    }

    public static int idOf(Context context, String name) {
        return context.getResources().getIdentifier(name, "id", context.getPackageName());
    }

    public static int flags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
    }

    /** Uygulamayı belirli bir sekme / tarih / modal ile açan benzersiz PendingIntent üretir. */
    public static PendingIntent openAppIntent(Context context, int requestCode,
                                              String tab, String date, String viewMode,
                                              boolean openNewEvent, String courseId) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("com.defter.planner.OPEN_" + requestCode);
        String uriStr = "defter://nav/" + requestCode
                + "/" + (tab != null ? tab : "")
                + "/" + (date != null ? date : "")
                + "/" + (viewMode != null ? viewMode : "")
                + "/" + (openNewEvent ? "1" : "0")
                + "/" + (courseId != null ? courseId : "");
        intent.setData(Uri.parse(uriStr));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (tab != null) intent.putExtra(EXTRA_NAV_TAB, tab);
        if (date != null) intent.putExtra(EXTRA_NAV_DATE, date);
        if (viewMode != null) intent.putExtra(EXTRA_NAV_VIEW_MODE, viewMode);
        intent.putExtra(EXTRA_NAV_NEW_EVENT, openNewEvent);
        if (courseId != null) intent.putExtra(EXTRA_NAV_COURSE_ID, courseId);
        return PendingIntent.getActivity(context, requestCode, intent, flags());
    }

    /** Widget içinden hızlı yoklama (Gidildi / Gidilmedi) işaretler ve tüm widget'ları yeniler. */
    public static void handleQuickAttendance(Context context, String slotId, String date, String clickedStatus) {
        if (slotId == null || date == null || clickedStatus == null) return;
        SharedPreferences sp = prefs(context);
        String finalStatus = clickedStatus;

        try {
            String raw = sp.getString(KEY_SUMMARY, null);
            if (raw != null) {
                JSONObject summary = new JSONObject(raw);
                JSONObject days = summary.optJSONObject("days");
                if (days != null) {
                    JSONArray items = days.optJSONArray(date);
                    if (items != null) {
                        for (int i = 0; i < items.length(); i++) {
                            JSONObject it = items.optJSONObject(i);
                            if (it != null && "session".equals(it.optString("k"))
                                    && slotId.equals(it.optString("slotId"))) {
                                String cur = it.optString("status", "pending");
                                if (clickedStatus.equals(cur)) {
                                    finalStatus = "clear";
                                    it.put("status", "pending");
                                } else {
                                    finalStatus = clickedStatus;
                                    it.put("status", clickedStatus);
                                }
                                break;
                            }
                        }
                    }
                }
                sp.edit().putString(KEY_SUMMARY, summary.toString()).apply();
            }

            JSONArray queue = readQueue(sp);
            JSONObject act = new JSONObject();
            act.put("type", "attendance");
            act.put("slotId", slotId);
            act.put("date", date);
            act.put("status", finalStatus);
            queue.put(act);
            sp.edit().putString(KEY_PENDING_ACTIONS, queue.toString()).apply();
        } catch (JSONException ignored) {}

        refreshAllWidgets(context);
    }

    /** Widget içinden hızlı görev tamamlama yapar ve tüm widget'ları yeniler. */
    public static void handleQuickTaskToggle(Context context, String taskId, String date) {
        if (taskId == null) return;
        SharedPreferences sp = prefs(context);
        try {
            String raw = sp.getString(KEY_SUMMARY, null);
            if (raw != null && date != null) {
                JSONObject summary = new JSONObject(raw);
                JSONObject days = summary.optJSONObject("days");
                if (days != null) {
                    JSONArray items = days.optJSONArray(date);
                    if (items != null) {
                        for (int i = 0; i < items.length(); i++) {
                            JSONObject it = items.optJSONObject(i);
                            if (it != null && "task".equals(it.optString("k"))
                                    && taskId.equals(it.optString("taskId"))) {
                                String cur = it.optString("status", "open");
                                it.put("status", "done".equals(cur) ? "open" : "done");
                                break;
                            }
                        }
                    }
                }
                sp.edit().putString(KEY_SUMMARY, summary.toString()).apply();
            }

            JSONArray queue = readQueue(sp);
            JSONObject act = new JSONObject();
            act.put("type", "toggleTask");
            act.put("taskId", taskId);
            queue.put(act);
            sp.edit().putString(KEY_PENDING_ACTIONS, queue.toString()).apply();
        } catch (JSONException ignored) {}

        refreshAllWidgets(context);
    }

    private static JSONArray readQueue(SharedPreferences sp) {
        String q = sp.getString(KEY_PENDING_ACTIONS, null);
        if (q == null || q.isEmpty()) return new JSONArray();
        try {
            return new JSONArray(q);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** Ana ekrandaki 4 Defter widget türünün tamamını yeniler. */
    public static void refreshAllWidgets(Context context) {
        MonthWidgetProvider.refreshAll(context);
        TodayWidgetProvider.refreshAll(context);
        WeekWidgetProvider.refreshAll(context);
        ExamsAttendanceWidgetProvider.refreshAll(context);
    }
}
