/**
 * Slot × tarih → ders oturumu üretimi.
 * Oturum, kalıcı saklanmayan türetilmiş bir değerdir; Attendance ile (slotId, date) anahtarıyla eşleşir.
 */
import {
  addDays,
  assertDate,
  isValidDate,
  maxDate,
  minDate,
  weekdayOf,
} from './dates';
import type { ISODate, LocalNow, Slot, SlotKind, TimeOfDay, Weekday } from './types';

export interface Session {
  /** `${slotId}|${date}` — Attendance anahtarıyla aynı. */
  key: string;
  slotId: string;
  courseId: string;
  kind: SlotKind;
  label?: string;
  date: ISODate;
  weekday: Weekday;
  start: TimeOfDay;
  end: TimeOfDay;
  location?: string;
}

export function sessionKey(slotId: string, date: ISODate): string {
  return `${slotId}|${date}`;
}

function isWeekday(n: unknown): n is Weekday {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6;
}

function makeSession(slot: Slot, date: ISODate): Session {
  return {
    key: sessionKey(slot.id, date),
    slotId: slot.id,
    courseId: slot.courseId,
    kind: slot.kind,
    label: slot.label,
    date,
    weekday: slot.weekday,
    start: slot.start,
    end: slot.end,
    location: slot.location,
  };
}

/**
 * Bir slotun [from, to] (dahil) aralığındaki oturumları. validFrom/validTo (dahil) dışına ASLA taşmaz.
 * Slot verisi bozuksa (geçersiz dönem tarihi / weekday) boş döner; aralık argümanı geçersizse RangeError.
 */
export function generateSlotSessions(slot: Slot, from: ISODate, to: ISODate): Session[] {
  assertDate(from, 'from');
  assertDate(to, 'to');
  if (!isValidDate(slot.validFrom) || !isValidDate(slot.validTo) || !isWeekday(slot.weekday)) {
    return [];
  }
  const lo = maxDate(from, slot.validFrom);
  const hi = minDate(to, slot.validTo);
  if (lo > hi) return [];
  const offset = (slot.weekday - weekdayOf(lo) + 7) % 7;
  const out: Session[] = [];
  for (let d = addDays(lo, offset); d <= hi; d = addDays(d, 7)) out.push(makeSession(slot, d));
  return out;
}

/** Birden çok slotun oturumları; tarih → başlangıç saati → slotId sıralı. */
export function generateSessions(slots: readonly Slot[], from: ISODate, to: ISODate): Session[] {
  const all = slots.flatMap((s) => generateSlotSessions(s, from, to));
  return all.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.start.localeCompare(b.start) ||
      a.slotId.localeCompare(b.slotId),
  );
}

/** Slot bu tarihte bir oturum üretiyor mu? (weekday eşleşir + dönem içinde) */
export function slotHasSessionOn(slot: Slot, date: ISODate): boolean {
  if (!isValidDate(date)) return false;
  return generateSlotSessions(slot, date, date).length === 1;
}

/**
 * Yeni slot eklerken kullanılacak varsayılan dönem tarihlerini belirler:
 * - Mevcut geçerli slotlar varsa son slotun `validFrom` ve `validTo` değerlerini döner.
 * - Yoksa `now.date` ve `now.date + 90 gün` döner.
 */
export function inferDefaultSemesterDates(
  slots: readonly Slot[],
  now: LocalNow,
): { validFrom: ISODate; validTo: ISODate } {
  for (let i = slots.length - 1; i >= 0; i--) {
    const s = slots[i];
    if (isValidDate(s.validFrom) && isValidDate(s.validTo) && s.validFrom <= s.validTo) {
      return { validFrom: s.validFrom, validTo: s.validTo };
    }
  }
  const validFrom = isValidDate(now.date) ? now.date : '2025-01-01';
  return {
    validFrom,
    validTo: addDays(validFrom, 90),
  };
}

