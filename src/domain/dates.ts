/**
 * Tarih yardımcıları. Hepsi `YYYY-MM-DD` string aritmetiğiyle çalışır.
 * Gün sayımı "epoch day" (UTC gece yarısı / 86400000) üzerinden yapılır; bu yalnızca
 * saf bir sayaç olarak kullanılır, yerel saat dilimine / DST'ye hiç bağlı değildir.
 * Yerel `Date` yalnızca `localNow` / `formatLocalDate` / `toLocalIso` (Date → string)
 * ve ofsetli ISO girdisinin yerel saate çevrilmesinde kullanılır.
 */
import type { ISODate, LocalNow, TimeOfDay, Weekday } from './types';

const DAY_MS = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;
const LOCAL_ISO_RE = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const OFFSET_ISO_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Gerçek bir takvim günü mü? (yıl 1000–9999, 2025-02-30 geçersiz) */
export function isValidDate(s: unknown): s is ISODate {
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1000 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function assertDate(s: string, what = 'date'): void {
  if (!isValidDate(s)) throw new RangeError(`Geçersiz ${what}: "${s}" (YYYY-MM-DD bekleniyor)`);
}

/** 'HH:mm', 00:00–23:59 */
export function isValidTime(s: unknown): s is TimeOfDay {
  if (typeof s !== 'string') return false;
  const m = TIME_RE.exec(s);
  if (!m) return false;
  return Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

export function daysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function toEpochDay(s: ISODate): number {
  assertDate(s);
  const m = DATE_RE.exec(s)!;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
}

export function fromEpochDay(n: number): ISODate {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(s: ISODate, n: number): ISODate {
  return fromEpochDay(toEpochDay(s) + n);
}

/** a − b gün farkı (a sonra ise pozitif). */
export function diffDays(a: ISODate, b: ISODate): number {
  return toEpochDay(a) - toEpochDay(b);
}

export function compareDates(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export const maxDate = (a: ISODate, b: ISODate): ISODate => (a >= b ? a : b);
export const minDate = (a: ISODate, b: ISODate): ISODate => (a <= b ? a : b);

/**
 * Haftanın günü: 0 = Pazartesi … 6 = Pazar.
 * (1970-01-01 Perşembe'ydi → epochDay 0 → 3.)
 */
export function weekdayOf(s: ISODate): Weekday {
  const e = toEpochDay(s);
  return ((((e + 3) % 7) + 7) % 7) as Weekday;
}

/** JavaScript getDay() (0=Pazar … 6=Cts) → domain Weekday (0=Pazartesi … 6=Pazar). */
export function jsDayToWeekday(jsDay: number): Weekday {
  return ((((jsDay + 6) % 7) + 7) % 7) as Weekday;
}

/** Domain Weekday (0=Pazartesi … 6=Pazar) → JavaScript getDay() (0=Pazar … 6=Cts). */
export function weekdayToJsDay(w: Weekday): number {
  return (w + 1) % 7;
}

export const WEEKDAY_NAMES_TR = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
] as const;

export const WEEKDAY_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cts', 'Paz'] as const;

export const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

export const MONTH_SHORT_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

/**
 * 'YYYY-MM-DD' → '24 Eki 2026' (kısa ve net Türkçe tarih formatı).
 */
export function formatDateShortTr(dateStr: ISODate): string {
  if (!dateStr || dateStr.length < 10) return dateStr || '';
  const mIndex = parseInt(dateStr.slice(5, 7), 10) - 1;
  const day = parseInt(dateStr.slice(8, 10), 10);
  const year = dateStr.slice(0, 4);
  const mName = MONTH_SHORT_TR[mIndex] ?? dateStr.slice(5, 7);
  return `${day} ${mName} ${year}`;
}

/** Verilen günün haftasının Pazartesi'si. */
export function startOfWeek(s: ISODate): ISODate {
  return addDays(s, -weekdayOf(s));
}

/** Verilen günün haftasının Pazar'ı. */
export function endOfWeek(s: ISODate): ISODate {
  return addDays(s, 6 - weekdayOf(s));
}

/** [from, to] (ikisi dahil) tüm günler. from > to ise boş. */
export function eachDate(from: ISODate, to: ISODate): ISODate[] {
  const a = toEpochDay(from);
  const b = toEpochDay(to);
  const out: ISODate[] = [];
  for (let e = a; e <= b; e++) out.push(fromEpochDay(e));
  return out;
}

export function monthIndex(s: ISODate): number {
  assertDate(s);
  return Number(s.slice(0, 4)) * 12 + (Number(s.slice(5, 7)) - 1);
}

/** Ay indeksi + gün → tarih; o ayda böyle bir gün yoksa null (örn. Şubat 30). */
export function dateFromMonthIndex(idx: number, day: number): ISODate | null {
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  if (day > daysInMonth(y, m)) return null;
  return `${pad(y, 4)}-${pad(m)}-${pad(day)}`;
}

// ---------------------------------------------------------------------------
// Date (anlık) → yerel string
// ---------------------------------------------------------------------------

/** Bir `Date`'in YEREL gün/saat bileşenlerinden 'YYYY-MM-DD' üretir (toISOString KULLANMAZ). */
export function formatLocalDate(d: Date): ISODate {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatLocalTime(d: Date): TimeOfDay {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 'YYYY-MM-DDTHH:mm:ss' yerel (ek yok). */
export function toLocalIso(d: Date): string {
  return `${formatLocalDate(d)}T${formatLocalTime(d)}:${pad(d.getSeconds())}`;
}

export function localNow(d: Date = new Date()): LocalNow {
  return { date: formatLocalDate(d), time: formatLocalTime(d) };
}

export interface DateTimeParts {
  date: ISODate;
  /** Saat yoksa (yalnızca tarih girdisi) undefined. */
  time?: TimeOfDay;
}

/** Ayrıştırır; geçersizse null. */
export function tryParseLocalIso(iso: unknown): DateTimeParts | null {
  if (typeof iso !== 'string') return null;
  if (DATE_RE.test(iso)) return isValidDate(iso) ? { date: iso } : null;
  const m = LOCAL_ISO_RE.exec(iso);
  if (m) {
    const time = `${m[2]}:${m[3]}`;
    if (!isValidDate(m[1]) || !isValidTime(time)) return null;
    if (m[4] !== undefined && Number(m[4]) > 59) return null;
    return { date: m[1], time };
  }
  if (OFFSET_ISO_RE.test(iso)) {
    // V8 geçersiz tarihleri (örn. 2025-02-30) sessizce sonraki aya taşır; önce takvim geçerliliğini kontrol et.
    if (!isValidDate(iso.slice(0, 10))) return null;
    // Mutlak an: yerel saate çevirmenin tek meşru yolu.
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return { date: formatLocalDate(d), time: formatLocalTime(d) };
  }
  return null;
}

export function splitLocalIso(iso: string): DateTimeParts {
  const r = tryParseLocalIso(iso);
  if (!r) throw new RangeError(`Geçersiz tarih/saat: "${iso}"`);
  return r;
}
