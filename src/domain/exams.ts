/**
 * Sınav takip sistemi saf fonksiyonları (SPEC §2, Talimat #2).
 *
 * Kurallar:
 *  - Tarih/saat yerel duvar saatidir.
 *  - Sınav işaretleme (canMarkExam): İptal her an işaretlenebilir; diğer durumlar
 *    (attended, absent, excused) yalnızca sınav başlangıç zamanı geldikten sonra işaretlenebilir.
 *  - Efektif durum (getExamEffectiveStatus): exam.status tanımlıysa o döner;
 *    tanımsız ise kullanıcı işaretleyene kadar 'upcoming' döner.
 *  - Bekleyen sınav (isExamPending): Durumu 'upcoming' olan ya da tanımsız olan
 *    ve bitiş saati geçmiş sınavlar kullanıcı incelemesi bekleyen durumlardır.
 */
import { compareDates } from './dates';
import type { Exam, ExamStatus, ExamType, ISODate, LocalNow, Slot } from './types';

export const EXAM_TYPE_LABELS_TR: Record<ExamType, string> = {
  midterm: 'Vize',
  final: 'Final',
  quiz: 'Quiz',
  makeup: 'Mazeret',
  resit: 'Bütünleme',
  other: 'Diğer',
};

export const EXAM_STATUS_LABELS_TR: Record<ExamStatus, string> = {
  upcoming: 'Yaklaşan',
  attended: 'Girildi',
  absent: 'Girilmedi',
  excused: 'Mazeretli',
  cancelled: 'İptal',
};

export interface CourseExamSummary {
  /** Toplam sınav adedi */
  total: number;
  /** Girildi olarak işaretlenenler */
  attended: number;
  /** Girilmedi olarak işaretlenenler */
  absent: number;
  /** Mazeretli olarak işaretlenenler */
  excused: number;
  /** İptal edilenler */
  cancelled: number;
  /** Henüz gerçekleşmemiş veya işaretsiz yaklaşanlar */
  upcoming: number;
  /** Sınav bitmiş ancak henüz durumu girilmemiş (bekleyen) sınav sayısı */
  pending: number;
  /** Girilmeyen vize veya final var mı? */
  hasMissedExam: boolean;
}

/**
 * Belirli bir derse ait sınavları filtreler.
 */
export function filterExamsByCourse(exams: readonly Exam[], courseId: string): Exam[] {
  return exams.filter((e) => e.courseId === courseId);
}

/**
 * Güz dönemine ait olup sehven dönem başlangıç yılıyla (örn. 2026-01-07) girilmiş
 * Ocak-Temmuz sınav tarihlerini gerçek akademik takvim yılına (örn. 2027-01-07) normalize eder.
 *
 * Kurallar:
 * 1. Dersin slotları varsa ve en erken slot başlangıcı sonbaharda (ay >= 8) ise:
 *    Başlangıç yılı `refYear` kabul edilir.
 * 2. Slot yoksa aynı derse ait diğer sınavların aylarına bakılır; sonbahar (ay >= 8) sınavı
 *    varsa onun yılı `refYear` kabul edilir.
 * 3. Sınavın yılı `refYear` ve ayı Ocak..Temmuz (1..7) ise, bu sınav yılbaşından sonraya (yeni yıla)
 *    aittir ve yılı `refYear + 1` olarak düzeltilir.
 */
export function normalizeAcademicExamDates(
  exams: readonly Exam[],
  slots?: readonly Slot[],
): Exam[] {
  if (!exams || exams.length === 0) return [];

  return exams.map((exam) => {
    const courseSlots = slots ? slots.filter((s) => s.courseId === exam.courseId) : [];
    let refYear: number | null = null;
    let isFall = false;

    if (courseSlots.length > 0) {
      const minFrom = courseSlots.reduce(
        (min, s) => (s.validFrom < min ? s.validFrom : min),
        courseSlots[0].validFrom,
      );
      const m = parseInt(minFrom.slice(5, 7), 10);
      const y = parseInt(minFrom.slice(0, 4), 10);
      if (m >= 8) {
        isFall = true;
        refYear = y;
      }
    }

    if (!isFall) {
      const siblings = exams.filter((e) => e.courseId === exam.courseId);
      for (const sib of siblings) {
        const sm = parseInt(sib.date.slice(5, 7), 10);
        if (sm >= 8) {
          isFall = true;
          refYear = parseInt(sib.date.slice(0, 4), 10);
          break;
        }
      }
    }

    if (isFall && refYear !== null) {
      const examYear = parseInt(exam.date.slice(0, 4), 10);
      const examMonth = parseInt(exam.date.slice(5, 7), 10);
      if (examYear === refYear && examMonth < 8) {
        return {
          ...exam,
          date: `${refYear + 1}-${exam.date.slice(5)}`,
        };
      }
    }

    return exam;
  });
}

/**
 * Sınavları tarih ve saate göre artan sırada sıralar (aynı anda olanlar title/id'ye göre sıralanır).
 */
export function sortExams(exams: readonly Exam[]): Exam[] {
  return [...exams].sort((a, b) => {
    const dComp = compareDates(a.date, b.date);
    if (dComp !== 0) return dComp;

    const sComp = a.start.localeCompare(b.start);
    if (sComp !== 0) return sComp;

    const eComp = a.end.localeCompare(b.end);
    if (eComp !== 0) return eComp;

    const tComp = a.title.localeCompare(b.title);
    if (tComp !== 0) return tComp;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Bir dersin sınavlarını akademik takvim sırasına ve kronolojik sıraya göre artan sırada sıralar.
 * Özellikle Güz döneminde (Eylül-Ocak) takvim yılı sehven aynı kalmış olsa dahi Ocak finallerinin
 * Ekim/Kasım vizelerinden sonra doğru sırada yer almasını garanti eder.
 */
export function sortCourseExams(exams: readonly Exam[], slots?: readonly Slot[]): Exam[] {
  if (exams.length <= 1) return [...exams];

  const normalized = normalizeAcademicExamDates(exams, slots);
  const normMap = new Map<string, Exam>();
  for (const n of normalized) {
    normMap.set(n.id, n);
  }

  return [...exams].sort((a, b) => {
    const nA = normMap.get(a.id) ?? a;
    const nB = normMap.get(b.id) ?? b;

    const dComp = compareDates(nA.date, nB.date);
    if (dComp !== 0) return dComp;

    const sComp = a.start.localeCompare(b.start);
    if (sComp !== 0) return sComp;

    const eComp = a.end.localeCompare(b.end);
    if (eComp !== 0) return eComp;

    const tComp = a.title.localeCompare(b.title);
    if (tComp !== 0) return tComp;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Belirli bir güne (örn. bugün) ait sınavları kronolojik sıralı döndürür.
 */
export function getTodayExams(exams: readonly Exam[], date: ISODate): Exam[] {
  const onDate = exams.filter((e) => e.date === date);
  return sortExams(onDate);
}

/**
 * Bir sınavın geçerli (efektif) durumunu verir.
 * Eğer exam.status açıkça girilmişse o döner; girilmemişse kullanıcı işaretleyene kadar 'upcoming' döner.
 */
export function getExamEffectiveStatus(exam: Exam, _now?: LocalNow): ExamStatus {
  return exam.status ?? 'upcoming';
}

/**
 * Bir sınavın süresi bitmiş olmasına rağmen henüz nihai sonucu girilmemiş (bekleyen) olup olmadığını belirler.
 * Durumu 'attended', 'absent', 'excused' veya 'cancelled' olarak kesinleşmiş sınavlar pending sayılmaz.
 */
export function isExamPending(exam: Exam, now: LocalNow): boolean {
  if (
    exam.status === 'attended' ||
    exam.status === 'absent' ||
    exam.status === 'excused' ||
    exam.status === 'cancelled'
  ) {
    return false;
  }

  // Sınav bitmiş mi?
  const dComp = compareDates(exam.date, now.date);
  if (dComp < 0) return true;
  if (dComp === 0 && exam.end <= now.time) return true;

  return false;
}

/**
 * Sınavın belirtilen duruma işaretlenip işaretlenemeyeceğini denetler.
 * - 'cancelled' her zaman işaretlenebilir (önceden iptal duyurusu vs.).
 * - Diğer durumlar (attended, absent, excused) yalnızca sınav başlangıç saati geldikten sonra işaretlenebilir.
 * Eğer status parametresi verilmezse genel olarak girilip girilemeyeceğini (başlamış olup olmadığını) test eder.
 */
export function canMarkExam(exam: Exam, now: LocalNow, status?: ExamStatus): boolean {
  if (status === 'cancelled') return true;

  // Sınav başlamış mı?
  const dComp = compareDates(exam.date, now.date);
  if (dComp < 0) return true;
  if (dComp === 0 && exam.start <= now.time) return true;

  return false;
}

/**
 * Bir dersin sınav istatistikleri özetini çıkarır.
 * - total: toplam sınav adedi
 * - attended: girildi sayısı
 * - absent: girilmedi sayısı
 * - excused: mazeretli sayısı
 * - cancelled: iptal sayısı
 * - upcoming: yaklaşan (durumu açıkça girilmemiş veya 'upcoming' olanlar)
 * - pending: süresi bitmiş ancak henüz işaretlenmemiş olanlar (now verilmişse)
 * - hasMissedExam: girilmeyen vize veya final var mı (status === 'absent' ve type === 'midterm' | 'final')
 */
export function getCourseExamSummary(
  exams: readonly Exam[],
  courseId: string,
  now?: LocalNow,
): CourseExamSummary {
  const courseExams = filterExamsByCourse(exams, courseId);

  let attended = 0;
  let absent = 0;
  let excused = 0;
  let cancelled = 0;
  let upcoming = 0;
  let pending = 0;
  let hasMissedExam = false;

  for (const ex of courseExams) {
    const st = ex.status ?? 'upcoming';
    switch (st) {
      case 'attended':
        attended++;
        break;
      case 'absent':
        absent++;
        if (ex.type === 'midterm' || ex.type === 'final') {
          hasMissedExam = true;
        }
        break;
      case 'excused':
        excused++;
        break;
      case 'cancelled':
        cancelled++;
        break;
      case 'upcoming':
        upcoming++;
        break;
    }

    if (now && isExamPending(ex, now)) {
      pending++;
    }
  }

  return {
    total: courseExams.length,
    attended,
    absent,
    excused,
    cancelled,
    upcoming,
    pending,
    hasMissedExam,
  };
}
