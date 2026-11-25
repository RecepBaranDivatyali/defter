/**
 * Ana ekran widget ailesi (Aylık Takvim, Bugün & Yoklama, Haftalık Program, Sınav & Devamsızlık)
 * için saf veri özeti üreticisi.
 * Tüm ders/oturum/yoklama/sınav/etkinlik/görev kuralları domain katmanında tek yerde hesaplanır.
 */
import { hasSessionStarted, summarizeAllCourses } from './attendance';
import { resolveOwner } from './categories';
import {
  MONTH_SHORT_TR,
  WEEKDAY_SHORT_TR,
  addDays,
  diffDays,
  weekdayOf,
} from './dates';
import { expandEvents } from './events';
import {
  EXAM_STATUS_LABELS_TR,
  EXAM_TYPE_LABELS_TR,
  normalizeAcademicExamDates,
  sortExams,
} from './exams';
import { generateSessions } from './sessions';
import { dueDateOf } from './tasks';
import { isAttendanceTracked } from './types';
import type { AppData, ISODate, LocalNow, SlotKind } from './types';

export type WidgetItemKind = 'session' | 'exam' | 'event' | 'task';

export interface WidgetItem {
  /** Kısa başlık */
  t: string;
  /** Dar ızgara kutuları için kısaltılmış etiket */
  short?: string;
  /** Günlük / seçili gün listesi için alt bilgi (saat · derslik · tür) */
  sub?: string;
  /** '#RRGGBB' */
  c: string;
  k: WidgetItemKind;
  /** 'HH:mm' (tüm gün / saatsiz ise yok) */
  s?: string;
  /** 'HH:mm' bitiş saati */
  e?: string;
  /** Derslik / yer */
  loc?: string;
  /** Kısa rozet: DERS, LAB, REC, VİZE, FİNAL, ETK, GÖREV */
  badge?: string;
  /** Yoklama veya görev durumu: attended | absent | excused | pending | open | done */
  status?: string;
  /** Bu dersin devamsızlık takibi açık mı? (widget tarafında anlık saatle canMark hesabı için) */
  tracked?: boolean;
  /** Bu oturum için şu an yoklama işaretlenebilir mi? (başlamış ve takibi açık ders) */
  canMark?: boolean;
  /** Yoklama işaretlemesi için slot kimliği */
  slotId?: string;
  /** Görev tamamlama için görev kimliği */
  taskId?: string;
  /** Sınav kimliği */
  examId?: string;
  /** Ders kimliği */
  courseId?: string;
}

export interface WidgetExamRow {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  typeLabel: string;
  date: ISODate;
  dateLabel: string;
  location?: string;
  daysLeft: number;
  countdownLabel: string;
  color: string;
  status: string;
}

export interface WidgetAttendanceRow {
  courseId: string;
  name: string;
  code?: string;
  color: string;
  absent: number;
  limit?: number;
  attendancePercent: number;
  headline: string;
  rateText: string;
  subText: string;
  level: 'ok' | 'warn' | 'danger';
}

export interface WidgetSummary {
  version: 1;
  /** Bugün (yerel) */
  today: ISODate;
  /** Özetin kapsadığı ilk / son gün */
  from: ISODate;
  to: ISODate;
  /** Yalnızca öğesi olan günler */
  days: Record<ISODate, WidgetItem[]>;
  /** Sınav sayacı widget'ı için yaklaşan / güncel sınavlar */
  upcomingExams: WidgetExamRow[];
  /** Devamsızlık widget'ı için ders bazlı özetler */
  courseAttendances: WidgetAttendanceRow[];
}

const FALLBACK_COLOR = '#2B3A55';
const HEX = /^#[0-9a-fA-F]{6}$/;
const KIND_RANK: Record<WidgetItemKind, number> = { exam: 0, event: 1, session: 2, task: 3 };

const SLOT_BADGE_TR: Record<SlotKind, string> = {
  lecture: 'DERS',
  recitation: 'REC',
  lab: 'LAB',
  other: 'DERS',
};

const SLOT_NAME_TR: Record<SlotKind, string> = {
  lecture: 'Ders',
  recitation: 'Rec',
  lab: 'Lab',
  other: 'Diğer',
};

function safeColor(c: string | undefined): string {
  return c && HEX.test(c) ? c : FALLBACK_COLOR;
}

function formatShortDateTr(date: ISODate): string {
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const monthName = MONTH_SHORT_TR[m - 1] ?? '';
  const wName = WEEKDAY_SHORT_TR[weekdayOf(date)] ?? '';
  return `${d} ${monthName} ${wName}`;
}

function formatPercent(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded.toFixed(1)}`;
}

/** [from, to] aralığındaki günlük öğeleri ve widget özet tablolarını üretir. */
export function buildWidgetSummary(
  data: AppData,
  nowInput: ISODate | LocalNow,
  from: ISODate,
  to: ISODate,
): WidgetSummary {
  const now: LocalNow =
    typeof nowInput === 'string' ? { date: nowInput, time: '23:59' } : nowInput;
  const today = now.date;

  const categories = data.categories ?? [];
  const rawExams = data.exams ?? [];
  const exams = normalizeAcademicExamDates(rawExams, data.slots);
  const days: Record<ISODate, WidgetItem[]> = {};
  const push = (date: ISODate, item: WidgetItem) => {
    if (date < from || date > to) return;
    (days[date] ??= []).push(item);
  };

  const courseById = new Map(data.courses.map((c) => [c.id, c]));
  const attendanceByKey = new Map(
    data.attendances.map((a) => [`${a.slotId}|${a.date}`, a.status]),
  );

  // 1. Ders oturumları (iptal edilenler gösterilmez)
  for (const s of generateSessions(data.slots, from, to)) {
    const attStatus = attendanceByKey.get(s.key);
    if (attStatus === 'cancelled') continue;
    const course = courseById.get(s.courseId);
    if (!course) continue;

    const badge = SLOT_BADGE_TR[s.kind] ?? 'DERS';
    const timePart = `${s.start}–${s.end}`;
    const locPart = s.location ? ` · ${s.location}` : '';
    const sub = `${timePart}${locPart} · ${badge}`;
    const shortSuffix = s.kind === 'lab' ? ' (L)' : s.kind === 'recitation' ? ' (R)' : '';
    const tracked = isAttendanceTracked(course);
    const canMark = tracked && hasSessionStarted(s, now);

    push(s.date, {
      t: course.name,
      short: `${course.name}${shortSuffix}`,
      sub,
      c: safeColor(course.color),
      k: 'session',
      s: s.start,
      e: s.end,
      ...(s.location ? { loc: s.location } : {}),
      badge,
      status: attStatus ?? 'pending',
      tracked,
      canMark,
      slotId: s.slotId,
      courseId: course.id,
    });
  }

  // 2. Sınavlar (iptal edilenler gösterilmez)
  for (const e of exams) {
    if (e.status === 'cancelled') continue;
    const course = courseById.get(e.courseId);
    const typeLabel = EXAM_TYPE_LABELS_TR[e.type] ?? 'Sınav';
    const courseTitle = course ? course.name : e.title;
    const timePart = `${e.start}–${e.end}`;
    const locPart = e.location ? ` · ${e.location}` : '';
    const sub = `${typeLabel} (${e.title}) · ${timePart}${locPart}`;

    push(e.date, {
      t: courseTitle,
      short: `! ${courseTitle}`,
      sub,
      c: safeColor(course?.color),
      k: 'exam',
      s: e.start,
      e: e.end,
      ...(e.location ? { loc: e.location } : {}),
      badge: typeLabel.toLocaleUpperCase('tr-TR'),
      status: e.status ?? 'upcoming',
      examId: e.id,
      courseId: e.courseId,
    });
  }

  // 3. Etkinlikler (tekrarlar açılmış; çok günlüklerde her güne yazılır)
  for (const occ of expandEvents(data.events, from, to)) {
    const owner = resolveOwner(occ.event, data.courses, categories);
    const color = safeColor(owner.kind !== 'none' && owner.color ? owner.color : occ.event.color);
    const time = occ.allDay ? undefined : occ.start.slice(11, 16);
    const endTime = occ.allDay || !occ.end.includes('T') ? undefined : occ.end.slice(11, 16);
    const timeLabel = occ.allDay ? 'Tüm gün' : endTime ? `${time}–${endTime}` : (time ?? '');
    const ownerLabel = owner.name ? ` · ${owner.name}` : '';
    const locLabel = occ.event.location ? ` · ${occ.event.location}` : '';
    const sub = `${timeLabel}${locLabel}${ownerLabel}`;

    for (let d = occ.startDate; d <= occ.endDate; d = addDays(d, 1)) {
      push(d, {
        t: occ.event.title,
        short: occ.event.title,
        sub,
        c: color,
        k: 'event',
        ...(time ? { s: time } : {}),
        ...(endTime ? { e: endTime } : {}),
        ...(occ.event.location ? { loc: occ.event.location } : {}),
        badge: 'ETK',
      });
    }
  }

  // 4. Son tarihi olan açık görevler
  for (const task of data.tasks) {
    if (task.done) continue;
    const due = dueDateOf(task);
    if (!due) continue;
    const owner = resolveOwner(task, data.courses, categories);
    const time = task.due && task.due.includes('T') ? task.due.slice(11, 16) : undefined;
    const ownerLabel = owner.name ? `${owner.name} · ` : '';
    const sub = `${ownerLabel}${time ? `Son teslim ${time}` : 'Görev teslimi'}`;

    push(due, {
      t: task.title,
      short: `• ${task.title}`,
      sub,
      c: safeColor(owner.kind !== 'none' ? owner.color : undefined),
      k: 'task',
      ...(time ? { s: time } : {}),
      badge: 'GÖREV',
      status: 'open',
      canMark: true,
      taskId: task.id,
      ...(task.courseId ? { courseId: task.courseId } : {}),
    });
  }

  for (const list of Object.values(days)) {
    list.sort(
      (a, b) =>
        KIND_RANK[a.k] - KIND_RANK[b.k] ||
        (a.s ?? '').localeCompare(b.s ?? '') ||
        a.t.localeCompare(b.t),
    );
  }

  // 5. Yaklaşan Sınavlar Özeti (Sınav Sayacı Widget'ı için)
  const activeExams = sortExams(exams.filter((e) => e.status !== 'cancelled'));
  const futureOrTodayExams = activeExams.filter((e) => e.date >= today);
  const pastExams = activeExams.filter((e) => e.date < today);
  const selectedExams = [...futureOrTodayExams, ...pastExams].slice(0, 30);

  const upcomingExams: WidgetExamRow[] = selectedExams.map((e) => {
    const course = courseById.get(e.courseId);
    const courseName = course ? course.name : e.title;
    const typeLabel = EXAM_TYPE_LABELS_TR[e.type] ?? 'Sınav';
    const dLeft = diffDays(e.date, today);
    let countdownLabel: string;
    if (e.status && e.status !== 'upcoming') {
      countdownLabel = EXAM_STATUS_LABELS_TR[e.status] ?? e.status;
    } else if (dLeft === 0) {
      countdownLabel = 'Bugün!';
    } else if (dLeft === 1) {
      countdownLabel = 'Yarın!';
    } else if (dLeft > 1) {
      countdownLabel = `${dLeft} gün`;
    } else {
      countdownLabel = `${Math.abs(dLeft)}g önce`;
    }

    const locSuffix = e.location ? ` · ${e.location}` : '';
    const dateLabel = `${formatShortDateTr(e.date)} · ${e.start}${locSuffix}`;

    return {
      id: e.id,
      courseId: e.courseId,
      courseName,
      title: e.title,
      typeLabel,
      date: e.date,
      dateLabel,
      ...(e.location ? { location: e.location } : {}),
      daysLeft: dLeft,
      countdownLabel,
      color: safeColor(course?.color),
      status: e.status ?? 'upcoming',
    };
  });

  // 6. Ders Bazlı Devamsızlık Özeti (Devamsızlık Widget'ı için)
  const summaries = summarizeAllCourses(data.courses, data.slots, data.attendances, now);

  const courseAttendances: WidgetAttendanceRow[] = summaries
    .filter((s) => s.tracked)
    .map((s) => {
      const course = courseById.get(s.courseId)!;
      const hasEffectiveLimit = s.effectiveLimitCount !== undefined;
      const headline = hasEffectiveLimit
        ? `${s.absent} / ${s.effectiveLimitCount} devamsızlık`
        : `${s.absent} devamsızlık`;
      const rateText = `Katılım: %${formatPercent(s.attendancePercent)}`;

      const kindParts: string[] = [];
      for (const k of ['lecture', 'recitation', 'lab', 'other'] as const) {
        const kb = s.byKind[k];
        if (kb && kb.totalActiveSessions > 0) {
          kindParts.push(`${SLOT_NAME_TR[k]}: ${kb.absent}`);
        }
      }
      const subText = kindParts.length > 0 ? kindParts.join(' · ') : rateText;

      let level: 'ok' | 'warn' | 'danger' = 'ok';
      if (s.limitStatus === 'over' || s.kindLimitBreaches.length > 0) {
        level = 'danger';
      } else if (s.limitStatus === 'atLimit' || s.kindLimitWarnings.length > 0) {
        level = 'warn';
      }

      return {
        courseId: course.id,
        name: course.name,
        ...(course.code ? { code: course.code } : {}),
        color: safeColor(course.color),
        absent: s.absent,
        ...(s.effectiveLimitCount !== undefined ? { limit: s.effectiveLimitCount } : {}),
        attendancePercent: s.attendancePercent,
        headline,
        rateText,
        subText,
        level,
      };
    });

  return {
    version: 1,
    today,
    from,
    to,
    days,
    upcomingExams,
    courseAttendances,
  };
}
