/**
 * Etkinlik tekrar açılımı. Her şey yerel string aritmetiği; DST / saat dilimi kayması yok:
 * "her gün 09:00" etkinliği DST günlerinde de 09:00 kalır.
 */
import {
  addDays,
  assertDate,
  dateFromMonthIndex,
  daysInMonth,
  diffDays,
  monthIndex,
  splitLocalIso,
  startOfWeek,
} from './dates';
import type { CalEvent, ISODate, LocalISO } from './types';

export interface EventOccurrence {
  /** `${eventId}|${startDate}` — tekrarlarda da benzersiz. */
  key: string;
  eventId: string;
  event: CalEvent;
  /** Bu tekrarın ilk günü. */
  startDate: ISODate;
  /** Bu tekrarın son GÖRÜNEN günü (dahil). */
  endDate: ISODate;
  /** allDay: 'YYYY-MM-DD'; aksi halde 'YYYY-MM-DDTHH:mm' (yerel). */
  start: LocalISO;
  end: LocalISO;
  allDay: boolean;
}

/**
 * [from, to] (dahil) takvim aralığıyla kesişen etkinlik oluşumları; başlangıca göre sıralı.
 *
 * - Çok günlü etkinlik, başlangıcı aralık dışında olsa da aralığa değiyorsa döner.
 * - allDay: bitiş günü dahil. Saatli etkinlikte bitiş 00:00 ve sonraki gündeyse, o gün
 *   görünmez (örn. 22:00 → ertesi 00:00 yalnızca ilk günde görünür).
 * - end < start (bozuk veri) → end = start kabul edilir.
 * - Monthly: ayın aynı günü; o günü olmayan aylarda ayın son gününe yuvarlanır (31'i → Şubat 28/29, Nisan 30).
 * - Tekrar `until` (dahil) ile sınırlanır; yoksa sınırsız (aralıkla sınırlı üretilir).
 */
export function expandEvent(event: CalEvent, from: ISODate, to: ISODate): EventOccurrence[] {
  assertDate(from, 'from');
  assertDate(to, 'to');
  if (from > to) return [];

  const s = splitLocalIso(event.start);
  const e = splitLocalIso(event.end);
  const allDay = event.allDay;
  const startTime = s.time ?? '00:00';
  const endTimeRaw = e.time ?? (allDay ? '00:00' : '23:59');

  let endDate0 = e.date;
  let endTime = endTimeRaw;
  if (endDate0 < s.date) {
    endDate0 = s.date;
    endTime = startTime;
  } else if (endDate0 === s.date && endTime < startTime) {
    endTime = startTime;
  }
  const span = diffDays(endDate0, s.date);
  // Görünen son gün (span gün sonrası; bitişi 00:00 olan saatli etkinlikte bir önceki gün).
  const visibleSpan = !allDay && span > 0 && endTime === '00:00' ? span - 1 : span;

  const rec = event.recurrence;
  const interval = rec ? Math.max(1, Math.floor(rec.interval ?? 1) || 1) : 1;
  const until = rec?.until;

  const occStarts: ISODate[] = [];
  const consider = (d: ISODate): boolean => {
    // true → devam, false → dur
    if (d > to) return false;
    if (until !== undefined && d > until) return false;
    if (addDays(d, visibleSpan) >= from) occStarts.push(d);
    return true;
  };

  if (!rec) {
    consider(s.date);
  } else if (
    rec.freq === 'weekly' &&
    rec.weekdays &&
    rec.weekdays.length > 0 &&
    (!allDay || span === 0)
  ) {
    const sortedWeekdays = Array.from(new Set(rec.weekdays)).sort((a, b) => a - b);
    const baseWeekStart = startOfWeek(s.date);
    const weekStepDays = 7 * interval;
    const gap = diffDays(from, baseWeekStart);
    let k = gap > 0 ? Math.max(0, Math.floor(gap / weekStepDays) - 1) : 0;
    for (; ; k++) {
      const currentWeekStart = addDays(baseWeekStart, k * weekStepDays);
      if (currentWeekStart > to) break;
      if (until !== undefined && currentWeekStart > until) break;

      for (const wd of sortedWeekdays) {
        const d = addDays(currentWeekStart, wd);
        // İlk gün start tarihinden önce üretilmesin
        if (d < s.date) continue;
        if (d > to) break;
        if (until !== undefined && d > until) break;
        if (addDays(d, visibleSpan) >= from) {
          occStarts.push(d);
        }
      }
    }
  } else if (rec.freq === 'daily' || rec.freq === 'weekly') {
    const step = (rec.freq === 'daily' ? 1 : 7) * interval;
    // Aralığın başına atla (görünür aralığa değebilecek ilk k).
    const gap = diffDays(from, s.date) - visibleSpan;
    let k = gap > 0 ? Math.floor(gap / step) : 0;
    for (; ; k++) {
      if (!consider(addDays(s.date, k * step))) break;
    }
  } else if (rec.freq === 'monthly') {
    const baseIdx = monthIndex(s.date);
    const day = Number(s.date.slice(8, 10));
    const gapMonths = monthIndex(from) - baseIdx - Math.ceil((visibleSpan + 1) / 28);
    let k = gapMonths > 0 ? Math.floor(gapMonths / interval) : 0;
    for (; ; k++) {
      const idx = baseIdx + k * interval;
      const y = Math.floor(idx / 12);
      const m = (idx % 12) + 1;
      const targetDay = Math.min(day, daysInMonth(y, m));
      const d = dateFromMonthIndex(idx, targetDay);
      if (d === null) {
        if (dateFromMonthIndex(idx, 1)! > to) break;
        continue;
      }
      if (!consider(d)) break;
    }
  }

  return occStarts.map((d) => {
    const endDate = addDays(d, span);
    return {
      key: `${event.id}|${d}`,
      eventId: event.id,
      event,
      startDate: d,
      endDate: addDays(d, visibleSpan),
      start: allDay ? d : `${d}T${startTime}`,
      end: allDay ? endDate : `${endDate}T${endTime}`,
      allDay,
    };
  });
}

/** Birden çok etkinliğin açılımı; başlangıç zamanına, sonra id'ye göre sıralı. */
export function expandEvents(
  events: readonly CalEvent[],
  from: ISODate,
  to: ISODate,
): EventOccurrence[] {
  return events
    .flatMap((ev) => expandEvent(ev, from, to))
    .sort((a, b) => a.start.localeCompare(b.start) || a.eventId.localeCompare(b.eventId));
}
