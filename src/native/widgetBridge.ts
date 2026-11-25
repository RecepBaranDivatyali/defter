/**
 * Android ana ekran widget ailesi köprüsü (çift yönlü).
 * 1) Uygulama verisi değiştikçe 6 aylık özeti ve sınav/devamsızlık tablolarını widget'lara yazar.
 * 2) Widget üzerinden yapılan hızlı yoklama (Gidildi/Gidilmedi), görev tamamlama ve
 *    belirli bir güne/ekrana derin bağlantı (deep-link) isteklerini uygulamaya aktarır.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  buildWidgetSummary,
  dateFromMonthIndex,
  daysInMonth,
  isValidDate,
  localNow,
  monthIndex,
} from '../domain';
import type { AppData } from '../domain';
import { usePlannerStore } from '../state';
import type { NavigationTab } from '../state';

interface ConsumePendingResponse {
  actionsJson?: string;
  navJson?: string;
}

interface WidgetBridgePlugin {
  update(options: { json: string }): Promise<void>;
  consumePending(): Promise<ConsumePendingResponse>;
}

interface PendingWidgetAction {
  type: 'attendance' | 'toggleTask';
  slotId?: string;
  date?: string;
  status?: 'attended' | 'absent' | 'clear';
  taskId?: string;
}

interface PendingWidgetNav {
  tab?: NavigationTab;
  date?: string;
  viewMode?: 'day' | 'week' | 'month';
  openNewEvent?: boolean;
  courseId?: string;
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

/** Bugünden 2 ay önce → 3 ay sonrası (widget ay/hafta gezintisi için). */
function summaryWindow(today: string): { from: string; to: string } {
  const idx = monthIndex(today);
  const from = dateFromMonthIndex(idx - 2, 1)!;
  const lastIdx = idx + 3;
  const to = dateFromMonthIndex(lastIdx, daysInMonth(Math.floor(lastIdx / 12), (lastIdx % 12) + 1))!;
  return { from, to };
}

let lastPushedDate: string | null = null;
let pushTimer: ReturnType<typeof setTimeout> | undefined;

function push(): void {
  if (!Capacitor.isNativePlatform()) return;
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = undefined;
  }
  const s = usePlannerStore.getState();
  if (!s.isInitialized) return;
  const data: AppData = {
    schemaVersion: 1,
    categories: s.categories,
    courses: s.courses,
    slots: s.slots,
    attendances: s.attendances,
    events: s.events,
    tasks: s.tasks,
    exams: s.exams,
  };
  const now = localNow();
  lastPushedDate = now.date;
  const { from, to } = summaryWindow(now.date);
  const summary = buildWidgetSummary(data, now, from, to);
  WidgetBridge.update({ json: JSON.stringify(summary) }).catch((e) =>
    console.warn('Widget güncellenemedi:', e),
  );
}

function schedulePush(delayMs = 200): void {
  if (!Capacitor.isNativePlatform()) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(push, delayMs);
}

let isConsuming = false;

/** Widget'tan gelen bekleyen yoklama/görev işlemlerini ve ekran yönlendirmesini uygular. */
export async function consumeWidgetPending(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  if (isConsuming) return false;
  const store = usePlannerStore.getState();
  if (!store.isInitialized) return false;

  isConsuming = true;
  let mutated = false;
  try {
    const res = await WidgetBridge.consumePending();

    if (res.actionsJson) {
      const actions = JSON.parse(res.actionsJson) as PendingWidgetAction[];
      if (Array.isArray(actions)) {
        for (const act of actions) {
          if (act.type === 'attendance' && act.slotId && act.date && isValidDate(act.date)) {
            if (act.status === 'clear') {
              usePlannerStore.getState().removeAttendance(act.slotId, act.date);
              mutated = true;
            } else if (act.status === 'attended' || act.status === 'absent') {
              usePlannerStore.getState().recordAttendance(act.slotId, act.date, act.status, undefined, true);
              mutated = true;
            }
          } else if (act.type === 'toggleTask' && act.taskId) {
            usePlannerStore.getState().toggleTask(act.taskId);
            mutated = true;
          }
        }
      }
    }

    if (res.navJson) {
      const nav = JSON.parse(res.navJson) as PendingWidgetNav;
      if (nav && typeof nav === 'object') {
        if (nav.tab === 'calendar' && nav.date && isValidDate(nav.date)) {
          usePlannerStore
            .getState()
            .openCalendarAt(nav.date, nav.viewMode ?? 'day', Boolean(nav.openNewEvent));
        } else if (nav.tab === 'attendance') {
          if (nav.courseId) {
            usePlannerStore.getState().setSelectedCourseIdForAttendance(nav.courseId);
          }
          usePlannerStore.getState().setActiveTab('attendance');
        } else if (nav.tab) {
          usePlannerStore.getState().setActiveTab(nav.tab);
        }
      }
    }

    if (mutated) {
      push();
    }
  } catch (e) {
    console.warn('Widget bekleyen işlemleri okunamadı:', e);
  } finally {
    isConsuming = false;
  }
  return mutated;
}

export function syncWidgetNow(): void {
  if (!Capacitor.isNativePlatform()) return;
  void consumeWidgetPending().then((mutated) => {
    if (!mutated) {
      schedulePush(100);
    }
  });
}

let syncStarted = false;

export function startWidgetSync(): void {
  if (!Capacitor.isNativePlatform() || syncStarted) return;
  syncStarted = true;

  usePlannerStore.subscribe(() => schedulePush(250));
  schedulePush(250);

  const onResume = () => {
    // Uygulamaya geri dönüldüğünde (özellikle yeni bir günde) hem bekleyen widget işlemlerini
    // uygula hem de güncel tarih/saatle taze özeti widget'lara gönder.
    syncWidgetNow();
  };
  window.addEventListener('focus', onResume);
  window.addEventListener('defter:widget-intent', onResume);
  window.addEventListener('defter:app-resume', onResume);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      onResume();
    }
  });

  // Uygulama ön planda açıkken gece yarısı geçişi olursa özeti otomatik yenile
  window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const currentDate = localNow().date;
    if (lastPushedDate && currentDate !== lastPushedDate) {
      schedulePush(100);
    }
  }, 60_000);
}
