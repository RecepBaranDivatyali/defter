/**
 * Planner veri modeli (docs/SPEC.md §2).
 *
 * TARİH/SAAT KURALLARI (kutsal):
 *  - `YYYY-MM-DD` alanları YEREL takvim günüdür. Asla UTC'ye çevrilip gün kaydırılmaz.
 *  - `HH:mm` alanları yerel duvar saatidir (24 saat, "24:00" geçersiz).
 *  - `ISO` alanları (CalEvent.start/end, Task.due/doneAt) yerel duvar saati olarak
 *    `YYYY-MM-DDTHH:mm[:ss]` biçiminde yazılır (saat dilimi eki YOK). Tüm gün / saatsiz
 *    değerlerde yalnızca `YYYY-MM-DD` olabilir. Okurken `Z` / `+03:00` ekli değerler de
 *    kabul edilir ve yerel saate çevrilir (bkz. dates.ts → splitLocalIso).
 *  - weekday: 0 = Pazartesi, 1 = Salı, … 6 = Pazar  (JS getDay() DEĞİL; bkz. NOTES.md).
 */

export type ISODate = string; // 'YYYY-MM-DD'
export type TimeOfDay = string; // 'HH:mm'
export type LocalISO = string; // 'YYYY-MM-DD' | 'YYYY-MM-DDTHH:mm[:ss]' (yerel)

/** 0 = Pazartesi … 6 = Pazar */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type SlotKind = 'lecture' | 'recitation' | 'lab' | 'other';
export const SLOT_KINDS: readonly SlotKind[] = ['lecture', 'recitation', 'lab', 'other'];

export type AttendanceStatus = 'attended' | 'absent' | 'excused' | 'cancelled';
export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'attended',
  'absent',
  'excused',
  'cancelled',
];

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export const TASK_PRIORITIES: readonly TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

export type LimitMode = 'count' | 'percent';

export interface KindLimit {
  readonly limit: number;
  readonly mode: LimitMode;
}

export type KindLimits = Partial<Record<SlotKind, KindLimit>>;

export interface Course {
  id: string;
  name: string;
  code?: string;
  color: string;
  /**
   * Devamsızlık takibi yapılsın mı?
   * undefined veya true ise takip edilir (varsayılan); false ise devamsızlık takibi yapılmaz.
   */
  trackAttendance?: boolean;
  /**
   * İzin verilen devamsızlık limiti (sayı modunda izin verilen maks devamsızlık adedi;
   * yüzde modunda ise zorunlu minimum katılım yüzdesidir, örn. 80 = %80 devam zorunlu).
   * 0 geçerlidir. undefined = limit yok.
   */
  absenceLimit?: number;
  /** Devamsızlık limiti modu: 'count' (varsayılan) veya 'percent' (zorunlu katılım yüzdesi, 0..100). */
  readonly absenceLimitMode?: LimitMode;
  /** Opsiyonel tür bazında limitler (ör. { lecture: { limit: 50, mode: 'percent' }, lab: { limit: 50, mode: 'percent' } }). */
  readonly kindLimits?: KindLimits;
}

/**
 * Bir dersin devamsızlık takibinin yapılıp yapılmadığını belirler.
 * undefined veya true ise takip edilir (varsayılan); açıkça false ise takip edilmez.
 */
export function isAttendanceTracked(
  course?: Pick<Course, 'trackAttendance'> | null,
): boolean {
  return course?.trackAttendance !== false;
}

export interface Slot {
  id: string;
  courseId: string;
  kind: SlotKind;
  label?: string;
  weekday: Weekday;
  start: TimeOfDay;
  end: TimeOfDay;
  location?: string;
  /** Dönemin ilk günü (dahil). */
  validFrom: ISODate;
  /** Dönemin son günü (dahil). */
  validTo: ISODate;
  /**
   * Bu slot devamsızlık için kaç ders saati sayılır? Varsayılan: 1.
   * Örn. 50dk+50dk = 100dk'lık blok için 2 girilirse 1 devamsızlık → 2 ders saati eksilir.
   */
  lessonCount?: number;
}

/** Anahtar: slotId + date */
export interface Attendance {
  slotId: string;
  date: ISODate;
  status: AttendanceStatus;
  note?: string;
}

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly';

export interface Recurrence {
  freq: RecurrenceFreq;
  /** Her N günde/haftada/ayda bir. Varsayılan 1. */
  interval?: number;
  /** Son tekrar günü (dahil). Yoksa sınırsız. */
  until?: ISODate;
  /**
   * Yalnızca freq === 'weekly' ile geçerli.
   * Haftanın seçilen günlerinde tekrar eder (0 = Pazartesi … 6 = Pazar).
   * Tanımlıysa boş olamaz ve elemanlar benzersiz olmalıdır.
   */
  weekdays?: Weekday[];
}

export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface CalEvent {
  id: string;
  title: string;
  start: LocalISO;
  /** allDay ise bitiş günü DAHİLDİR (tek günlük etkinlikte end === start günü). */
  end: LocalISO;
  allDay: boolean;
  color?: string;
  location?: string;
  notes?: string;
  /** undefined = tekrar yok. */
  recurrence?: Recurrence;
  /** Opsiyonel ders bağı (courseId XOR categoryId kuralı geçerlidir). */
  courseId?: string;
  /** Opsiyonel kategori bağı (courseId XOR categoryId kuralı geçerlidir). */
  categoryId?: string;
}

export type ExamType = 'midterm' | 'final' | 'quiz' | 'makeup' | 'resit' | 'other';
export const EXAM_TYPES: readonly ExamType[] = [
  'midterm',
  'final',
  'quiz',
  'makeup',
  'resit',
  'other',
];

export type ExamStatus = 'upcoming' | 'attended' | 'absent' | 'excused' | 'cancelled';
export const EXAM_STATUSES: readonly ExamStatus[] = [
  'upcoming',
  'attended',
  'absent',
  'excused',
  'cancelled',
];

export interface Exam {
  id: string;
  courseId: string;
  title: string;
  type: ExamType;
  date: ISODate;
  start: TimeOfDay;
  end: TimeOfDay;
  location?: string;
  notes?: string;
  status?: ExamStatus;
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  priority: TaskPriority;
  /** Yalnızca tarih ise o günün sonuna kadar süre var demektir. */
  due?: LocalISO;
  done: boolean;
  doneAt?: LocalISO;
  readonly courseId?: string;
  readonly categoryId?: string;
}

/** Uygulamanın kalıcı durumu (storage katmanı bunu saklar). */
export interface AppData {
  schemaVersion: number;
  categories?: Category[];
  courses: Course[];
  slots: Slot[];
  attendances: Attendance[];
  events: CalEvent[];
  tasks: Task[];
  exams?: Exam[];
}

/** "Şimdi" — saf fonksiyonlara enjekte edilir (testlenebilirlik + saat dilimi güvenliği). */
export interface LocalNow {
  date: ISODate;
  time: TimeOfDay;
}
