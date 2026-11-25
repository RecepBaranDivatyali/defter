package com.defter.planner;

import android.app.job.JobParameters;
import android.app.job.JobService;

/**
 * Periyodik (30 dk) yedek widget yenileme servisi.
 * Cihaz yeniden başlasa veya OEM pil optimizasyonu AlarmManager alarmını erteleseydi bile
 * tüm Defter widget'larının güncel kalmasını ve bir sonraki alarmın kurulmasını sağlar.
 */
public class WidgetRefreshJobService extends JobService {

    @Override
    public boolean onStartJob(JobParameters params) {
        if (WidgetCore.hasAnyWidget(this)) {
            WidgetCore.refreshAllWidgets(this);
            WidgetScheduler.scheduleNextAlarm(this);
        } else {
            WidgetScheduler.cancelAll(this);
        }
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
