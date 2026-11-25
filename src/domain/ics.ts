/**
 * RFC 5545 uyumlu iCalendar (.ics) dışa aktarma üreticisi.
 *
 * Ders oturumları (Slot), etkinlikler (CalEvent) ve son tarihi olan tamamlanmamış
 * görevleri (Task) VEVENT bileşenlerine dönüştürür.
 */
import { addDays, isValidDate, isValidTime, tryParseLocalIso, weekdayOf } from './dates';
import { slotHasSessionOn } from './sessions';
import type {
  AppData,
  CalEvent,
  Category,
  Course,
  Exam,
  ISODate,
  Slot,
  SlotKind,
  Task,
  TimeOfDay,
  Weekday,
} from './types';

export const ICS_KIND_LABELS: Record<SlotKind, string> = {
  lecture: 'Ders',
  recitation: 'Uygulama',
  lab: 'Lab',
  other: 'Diğer',
};

export const WEEKDAY_TO_ICS_BYDAY: Record<Weekday, string> = {
  0: 'MO',
  1: 'TU',
  2: 'WE',
  3: 'TH',
  4: 'FR',
  5: 'SA',
  6: 'SU',
};

/**
 * RFC 5545 metin kaçışlama (TEXT):
 * `\`, `;`, `,` karakterlerini ters eğik çizgiyle kaçışlar, satır sonlarını `\n` metnine çevirir.
 */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** `'YYYY-MM-DD'` → `'YYYYMMDD'` */
export function formatIcsDate(date: ISODate): string {
  return date.replace(/-/g, '');
}

/** `'YYYY-MM-DD'` + `'HH:mm'` → `'YYYYMMDDTHHMMSS'` (yerel/floating saat) */
export function formatIcsDateTime(date: ISODate, time: TimeOfDay, seconds = '00'): string {
  return `${formatIcsDate(date)}T${time.replace(/:/g, '')}${seconds}`;
}

function buildSlotVEvents(
  slots: readonly Slot[],
  courses: readonly Course[],
  attendances: AppData['attendances'],
  dtstamp: string,
): string[] {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const vevents: string[] = [];

  for (const slot of slots) {
    if (
      !isValidDate(slot.validFrom) ||
      !isValidDate(slot.validTo) ||
      slot.validFrom > slot.validTo ||
      !isValidTime(slot.start) ||
      !isValidTime(slot.end)
    ) {
      continue;
    }

    const offset = (slot.weekday - weekdayOf(slot.validFrom) + 7) % 7;
    const firstDate = addDays(slot.validFrom, offset);
    if (firstDate > slot.validTo) continue;

    const course = courseMap.get(slot.courseId);
    const courseName = course ? course.name : slot.courseId;
    const kindLabel = slot.label?.trim() ? slot.label.trim() : ICS_KIND_LABELS[slot.kind];
    const summary = `${courseName} (${kindLabel})`;

    const lines: string[] = [
      'BEGIN:VEVENT',
      `UID:slot-${escapeIcsText(slot.id)}@defter.local`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${formatIcsDateTime(firstDate, slot.start)}`,
      `DTEND:${formatIcsDateTime(firstDate, slot.end)}`,
      `RRULE:FREQ=WEEKLY;UNTIL=${formatIcsDate(slot.validTo)}T235959`,
      `SUMMARY:${escapeIcsText(summary)}`,
    ];

    if (slot.location && slot.location.trim().length > 0) {
      lines.push(`LOCATION:${escapeIcsText(slot.location.trim())}`);
    }

    const cancelledDates = attendances
      .filter(
        (a) =>
          a.slotId === slot.id &&
          a.status === 'cancelled' &&
          slotHasSessionOn(slot, a.date),
      )
      .map((a) => a.date)
      .sort();

    for (const cDate of cancelledDates) {
      lines.push(`EXDATE:${formatIcsDateTime(cDate, slot.start)}`);
    }

    lines.push('END:VEVENT');
    vevents.push(lines.join('\r\n'));
  }

  return vevents;
}

function buildEventVEvents(
  events: readonly CalEvent[],
  dtstamp: string,
  categories?: readonly Category[],
): string[] {
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));
  const vevents: string[] = [];

  for (const ev of events) {
    const st = tryParseLocalIso(ev.start);
    const en = tryParseLocalIso(ev.end);
    if (!st || !en) continue;

    const lines: string[] = [
      'BEGIN:VEVENT',
      `UID:event-${escapeIcsText(ev.id)}@defter.local`,
      `DTSTAMP:${dtstamp}`,
    ];

    if (ev.allDay) {
      // RFC 5545'te VALUE=DATE için DTEND hariçtir (exclusive), bu yüzden bitiş gününe +1 gün eklenir.
      const endDate = en.date < st.date ? st.date : en.date;
      const exclusiveEnd = addDays(endDate, 1);
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(st.date)}`);
      lines.push(`DTEND;VALUE=DATE:${formatIcsDate(exclusiveEnd)}`);
    } else {
      const startTime = st.time ?? '00:00';
      const rawEndTime = en.time ?? '23:59';
      const endDate = en.date < st.date ? st.date : en.date;
      const endTime = endDate === st.date && rawEndTime < startTime ? startTime : rawEndTime;
      lines.push(`DTSTART:${formatIcsDateTime(st.date, startTime)}`);
      lines.push(`DTEND:${formatIcsDateTime(endDate, endTime)}`);
    }

    if (ev.recurrence) {
      const freq = ev.recurrence.freq.toUpperCase();
      const parts = [`FREQ=${freq}`];
      const interval = ev.recurrence.interval;
      if (interval !== undefined && interval > 1) {
        parts.push(`INTERVAL=${interval}`);
      }
      if (
        ev.recurrence.freq === 'weekly' &&
        ev.recurrence.weekdays &&
        ev.recurrence.weekdays.length > 0
      ) {
        const sortedDays = Array.from(new Set(ev.recurrence.weekdays))
          .sort((a, b) => a - b)
          .map((w) => WEEKDAY_TO_ICS_BYDAY[w]);
        parts.push(`BYDAY=${sortedDays.join(',')}`);
      }
      if (ev.recurrence.until && isValidDate(ev.recurrence.until)) {
        const untilStr = ev.allDay
          ? formatIcsDate(ev.recurrence.until)
          : `${formatIcsDate(ev.recurrence.until)}T235959`;
        parts.push(`UNTIL=${untilStr}`);
      }
      lines.push(`RRULE:${parts.join(';')}`);
    }

    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.location && ev.location.trim().length > 0) {
      lines.push(`LOCATION:${escapeIcsText(ev.location.trim())}`);
    }
    if (ev.categoryId) {
      const cat = categoryMap.get(ev.categoryId);
      if (cat) {
        lines.push(`CATEGORIES:${escapeIcsText(cat.name)}`);
      }
    }
    if (ev.notes && ev.notes.trim().length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.notes.trim())}`);
    }

    lines.push('END:VEVENT');
    vevents.push(lines.join('\r\n'));
  }

  return vevents;
}

function buildTaskVEvents(
  tasks: readonly Task[],
  courses: readonly Course[],
  dtstamp: string,
  categories?: readonly Category[],
): string[] {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c]));
  const vevents: string[] = [];

  for (const task of tasks) {
    if (task.done || !task.due) continue;
    const dueParts = tryParseLocalIso(task.due);
    if (!dueParts) continue;

    const lines: string[] = [
      'BEGIN:VEVENT',
      `UID:task-${escapeIcsText(task.id)}@defter.local`,
      `DTSTAMP:${dtstamp}`,
    ];

    if (dueParts.time) {
      lines.push(`DTSTART:${formatIcsDateTime(dueParts.date, dueParts.time)}`);
      lines.push(`DTEND:${formatIcsDateTime(dueParts.date, dueParts.time)}`);
    } else {
      const exclusiveEnd = addDays(dueParts.date, 1);
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(dueParts.date)}`);
      lines.push(`DTEND;VALUE=DATE:${formatIcsDate(exclusiveEnd)}`);
    }

    const course = task.courseId ? courseMap.get(task.courseId) : undefined;
    const category = task.categoryId ? categoryMap.get(task.categoryId) : undefined;
    const summary = `[Görev] ${task.title}`;
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);

    if (category) {
      lines.push(`CATEGORIES:${escapeIcsText(category.name)}`);
    }

    const descParts: string[] = [];
    if (course) descParts.push(`Ders: ${course.name}`);
    if (category) descParts.push(`Kategori: ${category.name}`);
    if (task.notes && task.notes.trim().length > 0) descParts.push(task.notes.trim());
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    }

    lines.push('END:VEVENT');
    vevents.push(lines.join('\r\n'));
  }

  return vevents;
}

function buildExamVEvents(
  exams: readonly Exam[],
  courses: readonly Course[],
  dtstamp: string,
): string[] {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const vevents: string[] = [];

  for (const exam of exams) {
    if (exam.status === 'cancelled') continue;
    if (
      !isValidDate(exam.date) ||
      !isValidTime(exam.start) ||
      !isValidTime(exam.end) ||
      exam.start >= exam.end
    ) {
      continue;
    }

    const course = courseMap.get(exam.courseId);
    const courseLabel = course ? (course.name || course.code || exam.courseId) : exam.courseId;
    const summary = `[SINAV] ${courseLabel} - ${exam.title}`;

    const lines: string[] = [
      'BEGIN:VEVENT',
      `UID:exam-${escapeIcsText(exam.id)}@defter.local`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${formatIcsDateTime(exam.date, exam.start)}`,
      `DTEND:${formatIcsDateTime(exam.date, exam.end)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
    ];

    if (exam.location && exam.location.trim().length > 0) {
      lines.push(`LOCATION:${escapeIcsText(exam.location.trim())}`);
    }

    if (exam.notes && exam.notes.trim().length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(exam.notes.trim())}`);
    }

    lines.push('END:VEVENT');
    vevents.push(lines.join('\r\n'));
  }

  return vevents;
}

/**
 * Uygulama verisini RFC 5545 uyumlu `.ics` metnine dönüştürür.
 * Satır sonları `\r\n` (CRLF) ile ayrılır.
 */
export function exportToIcs(data: AppData): string {
  const dtstamp = '20250101T000000Z';

  const slotEvents = buildSlotVEvents(data.slots, data.courses, data.attendances, dtstamp);
  const examEvents = buildExamVEvents(data.exams ?? [], data.courses, dtstamp);
  const calEvents = buildEventVEvents(data.events, dtstamp, data.categories);
  const taskEvents = buildTaskVEvents(data.tasks, data.courses, dtstamp, data.categories);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Defter//Planner//TR',
    'CALSCALE:GREGORIAN',
    ...slotEvents,
    ...examEvents,
    ...calEvents,
    ...taskEvents,
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}
