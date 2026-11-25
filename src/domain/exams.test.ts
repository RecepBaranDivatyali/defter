import { describe, expect, it } from 'vitest';
import {
  canMarkExam,
  EXAM_STATUS_LABELS_TR,
  EXAM_TYPE_LABELS_TR,
  filterExamsByCourse,
  getCourseExamSummary,
  getExamEffectiveStatus,
  getTodayExams,
  isExamPending,
  sortExams,
  sortCourseExams,
  normalizeAcademicExamDates,
} from './exams';
import type { Exam, LocalNow, Slot } from './types';

describe('exams domain logic', () => {
  const now: LocalNow = { date: '2025-04-15', time: '14:00' };

  const sampleExams: Exam[] = [
    {
      id: 'ex-1',
      courseId: 'c-math',
      title: 'Vize 1',
      type: 'midterm',
      date: '2025-04-10',
      start: '10:00',
      end: '12:00',
      location: 'Amfi 1',
      status: 'attended',
    },
    {
      id: 'ex-2',
      courseId: 'c-math',
      title: 'Quiz 1',
      type: 'quiz',
      date: '2025-04-15',
      start: '13:00',
      end: '13:45',
      location: 'Derslik 101',
      // status tanımsız -> pending olmalı çünkü bitiş 13:45 < now 14:00
    },
    {
      id: 'ex-3',
      courseId: 'c-math',
      title: 'Quiz 2',
      type: 'quiz',
      date: '2025-04-15',
      start: '15:00',
      end: '15:45',
      location: 'Derslik 101',
      // status tanımsız -> gelecek sınav
    },
    {
      id: 'ex-4',
      courseId: 'c-math',
      title: 'Final',
      type: 'final',
      date: '2025-06-01',
      start: '09:00',
      end: '11:00',
      location: 'Büyük Spor Salonu',
    },
    {
      id: 'ex-5',
      courseId: 'c-phys',
      title: 'Fizik Vize',
      type: 'midterm',
      date: '2025-04-12',
      start: '14:00',
      end: '16:00',
      status: 'absent',
    },
  ];

  it('filterExamsByCourse: derse göre sınavları filtreler', () => {
    const mathExams = filterExamsByCourse(sampleExams, 'c-math');
    expect(mathExams).toHaveLength(4);
    expect(mathExams.every((e) => e.courseId === 'c-math')).toBe(true);

    const physExams = filterExamsByCourse(sampleExams, 'c-phys');
    expect(physExams).toHaveLength(1);
    expect(physExams[0].title).toBe('Fizik Vize');

    const empty = filterExamsByCourse(sampleExams, 'c-none');
    expect(empty).toEqual([]);
  });

  it('sortExams: tarih, başlangıç saati, bitiş saati ve başlığa göre artan sıralar', () => {
    const unsorted: Exam[] = [
      {
        id: 'e-late',
        courseId: 'c1',
        title: 'Geç Sınav',
        type: 'final',
        date: '2025-05-20',
        start: '10:00',
        end: '12:00',
      },
      {
        id: 'e-same-day-late',
        courseId: 'c1',
        title: 'Öğleden Sonra',
        type: 'quiz',
        date: '2025-04-15',
        start: '14:00',
        end: '15:00',
      },
      {
        id: 'e-same-day-early',
        courseId: 'c1',
        title: 'Sabah',
        type: 'quiz',
        date: '2025-04-15',
        start: '09:00',
        end: '10:00',
      },
      {
        id: 'e-same-day-same-start-b',
        courseId: 'c1',
        title: 'B Sınavı',
        type: 'other',
        date: '2025-04-15',
        start: '09:00',
        end: '11:00',
      },
      {
        id: 'e-same-day-same-start-a',
        courseId: 'c1',
        title: 'A Sınavı',
        type: 'other',
        date: '2025-04-15',
        start: '09:00',
        end: '11:00',
      },
    ];

    const sorted = sortExams(unsorted);
    expect(sorted.map((s) => s.id)).toEqual([
      'e-same-day-early', // 09:00 - 10:00
      'e-same-day-same-start-a', // 09:00 - 11:00, title 'A Sınavı'
      'e-same-day-same-start-b', // 09:00 - 11:00, title 'B Sınavı'
      'e-same-day-late', // 14:00 - 15:00
      'e-late', // 2025-05-20
    ]);
  });

  it('getTodayExams: seçilen tarihteki sınavları sıralı döndürür', () => {
    const today = getTodayExams(sampleExams, '2025-04-15');
    expect(today).toHaveLength(2);
    expect(today[0].id).toBe('ex-2'); // 13:00
    expect(today[1].id).toBe('ex-3'); // 15:00

    const noExamDay = getTodayExams(sampleExams, '2025-04-16');
    expect(noExamDay).toEqual([]);
  });

  describe('getExamEffectiveStatus & isExamPending', () => {
    it('getExamEffectiveStatus: durum tanımlıysa o döner, tanımsızsa upcoming döner', () => {
      expect(getExamEffectiveStatus(sampleExams[0], now)).toBe('attended');
      expect(getExamEffectiveStatus(sampleExams[4], now)).toBe('absent');
      // ex-2 ve ex-3 status undefined
      expect(getExamEffectiveStatus(sampleExams[1], now)).toBe('upcoming');
      expect(getExamEffectiveStatus(sampleExams[2], now)).toBe('upcoming');
    });

    it('isExamPending: geçmişte bitmiş ve işaretlenmemiş sınav bekleyen durumdadır', () => {
      // ex-2: 2025-04-15 13:00 - 13:45, now: 2025-04-15 14:00 (bitmiş ve status tanımsız)
      expect(isExamPending(sampleExams[1], now)).toBe(true);

      // ex-3: 2025-04-15 15:00 - 15:45 (henüz başlamadı)
      expect(isExamPending(sampleExams[2], now)).toBe(false);

      // ex-1: geçmişte ama status 'attended' (kesinleşmiş)
      expect(isExamPending(sampleExams[0], now)).toBe(false);

      // ex-5: geçmişte ama status 'absent'
      expect(isExamPending(sampleExams[4], now)).toBe(false);

      // status açıkça 'upcoming' girilmiş ama bitmişse pending sayılır
      const explicitlyUpcomingButPast: Exam = {
        ...sampleExams[1],
        status: 'upcoming',
      };
      expect(isExamPending(explicitlyUpcomingButPast, now)).toBe(true);

      // Tam bitiş saatinde (end === now.time) pending sayılır
      const exactEnd: Exam = {
        id: 'e-exact',
        courseId: 'c1',
        title: 'Tam Bitiş',
        type: 'quiz',
        date: '2025-04-15',
        start: '13:00',
        end: '14:00',
      };
      expect(isExamPending(exactEnd, now)).toBe(true);
    });
  });

  describe('canMarkExam', () => {
    it('iptal her zaman işaretlenebilir (gelecek veya geçmiş)', () => {
      // Gelecekteki bir final sınavı
      const futureExam = sampleExams[3]; // 2025-06-01
      expect(canMarkExam(futureExam, now, 'cancelled')).toBe(true);

      // Geçmişteki sınav
      const pastExam = sampleExams[0];
      expect(canMarkExam(pastExam, now, 'cancelled')).toBe(true);
    });

    it('diğer durumlar (attended, absent, excused) yalnızca sınav başladıktan sonra işaretlenebilir', () => {
      const futureExam = sampleExams[3]; // 2025-06-01
      expect(canMarkExam(futureExam, now, 'attended')).toBe(false);
      expect(canMarkExam(futureExam, now, 'absent')).toBe(false);
      expect(canMarkExam(futureExam, now, 'excused')).toBe(false);
      expect(canMarkExam(futureExam, now)).toBe(false);

      // Bugün henüz başlamamış sınav (15:00, now 14:00)
      const laterToday = sampleExams[2];
      expect(canMarkExam(laterToday, now, 'attended')).toBe(false);

      // Bugün başlamış sınav (13:00, now 14:00)
      const startedToday = sampleExams[1];
      expect(canMarkExam(startedToday, now, 'attended')).toBe(true);
      expect(canMarkExam(startedToday, now, 'absent')).toBe(true);

      // Tam başlangıç saatinde (start === now.time) işaretlenebilir
      const exactStart: Exam = {
        id: 'e-start',
        courseId: 'c1',
        title: 'Yeni Başlayan',
        type: 'quiz',
        date: '2025-04-15',
        start: '14:00',
        end: '15:00',
      };
      expect(canMarkExam(exactStart, now, 'attended')).toBe(true);
    });
  });

  describe('getCourseExamSummary', () => {
    it('tüm durumları ve pending/hasMissedExam bayraklarını doğru hesaplar', () => {
      const mathSummary = getCourseExamSummary(sampleExams, 'c-math', now);
      expect(mathSummary).toEqual({
        total: 4,
        attended: 1, // ex-1
        absent: 0,
        excused: 0,
        cancelled: 0,
        upcoming: 3, // ex-2, ex-3, ex-4 (durumu işaretsiz veya upcoming)
        pending: 1, // ex-2 (süresi geçmiş ve işaretsiz)
        hasMissedExam: false,
      });

      const physSummary = getCourseExamSummary(sampleExams, 'c-phys', now);
      expect(physSummary).toEqual({
        total: 1,
        attended: 0,
        absent: 1, // ex-5 (midterm absent)
        excused: 0,
        cancelled: 0,
        upcoming: 0,
        pending: 0,
        hasMissedExam: true, // Vizeye girilmedi!
      });
    });

    it('hasMissedExam: yalnızca vize veya finalde girilmediğinde true olur', () => {
      const quizMissed: Exam[] = [
        {
          id: 'q1',
          courseId: 'c1',
          title: 'Quiz 1',
          type: 'quiz',
          date: '2025-04-10',
          start: '10:00',
          end: '11:00',
          status: 'absent',
        },
      ];
      expect(getCourseExamSummary(quizMissed, 'c1', now).hasMissedExam).toBe(false);

      const finalMissed: Exam[] = [
        {
          id: 'f1',
          courseId: 'c1',
          title: 'Final',
          type: 'final',
          date: '2025-04-10',
          start: '10:00',
          end: '11:00',
          status: 'absent',
        },
      ];
      expect(getCourseExamSummary(finalMissed, 'c1', now).hasMissedExam).toBe(true);

      const makeupAbsent: Exam[] = [
        {
          id: 'm1',
          courseId: 'c1',
          title: 'Mazeret',
          type: 'makeup',
          date: '2025-04-10',
          start: '10:00',
          end: '11:00',
          status: 'absent',
        },
      ];
      expect(getCourseExamSummary(makeupAbsent, 'c1', now).hasMissedExam).toBe(false);
    });

    it('now parametresi verilmezse pending 0 döner', () => {
      const summaryWithoutNow = getCourseExamSummary(sampleExams, 'c-math');
      expect(summaryWithoutNow.pending).toBe(0);
      expect(summaryWithoutNow.total).toBe(4);
    });
  });

  describe('Türkçe etiket sabitleri', () => {
    it('EXAM_TYPE_LABELS_TR tüm türleri kapsar', () => {
      expect(EXAM_TYPE_LABELS_TR.midterm).toBe('Vize');
      expect(EXAM_TYPE_LABELS_TR.final).toBe('Final');
      expect(EXAM_TYPE_LABELS_TR.quiz).toBe('Quiz');
      expect(EXAM_TYPE_LABELS_TR.makeup).toBe('Mazeret');
      expect(EXAM_TYPE_LABELS_TR.resit).toBe('Bütünleme');
      expect(EXAM_TYPE_LABELS_TR.other).toBe('Diğer');
    });

    it('EXAM_STATUS_LABELS_TR tüm durumları kapsar', () => {
      expect(EXAM_STATUS_LABELS_TR.upcoming).toBe('Yaklaşan');
      expect(EXAM_STATUS_LABELS_TR.attended).toBe('Girildi');
      expect(EXAM_STATUS_LABELS_TR.absent).toBe('Girilmedi');
      expect(EXAM_STATUS_LABELS_TR.excused).toBe('Mazeretli');
      expect(EXAM_STATUS_LABELS_TR.cancelled).toBe('İptal');
    });
  });

  describe('normalizeAcademicExamDates & sortCourseExams (Güz dönemi ve kronolojik sıralama)', () => {
    const mathSlots: Slot[] = [
      {
        id: 's1',
        courseId: 'c-math',
        kind: 'lecture',
        weekday: 1,
        start: '13:40',
        end: '15:30',
        validFrom: '2026-09-29',
        validTo: '2026-12-29',
      },
      {
        id: 's2',
        courseId: 'c-math',
        kind: 'lecture',
        weekday: 3,
        start: '08:40',
        end: '10:30',
        validFrom: '2026-10-01',
        validTo: '2026-12-31',
      },
      {
        id: 's3',
        courseId: 'c-math',
        kind: 'recitation',
        weekday: 4,
        start: '10:40',
        end: '12:30',
        validFrom: '2026-10-01',
        validTo: '2027-01-01',
      },
    ];

    it('Güz döneminde Ocak finali 2026 girilmişse yılı otomatik 2027 yapar', () => {
      const exams: Exam[] = [
        {
          id: 'ex-v1',
          courseId: 'c-math',
          title: 'Midterm 1',
          type: 'midterm',
          date: '2026-10-24',
          start: '11:00',
          end: '12:00',
        },
        {
          id: 'ex-v2',
          courseId: 'c-math',
          title: 'Midterm 2',
          type: 'midterm',
          date: '2026-11-28',
          start: '11:00',
          end: '12:00',
        },
        {
          id: 'ex-fn',
          courseId: 'c-math',
          title: 'Final',
          type: 'final',
          date: '2026-01-07', // Sehven 2026 seçilmiş Ocak sınavı
          start: '09:30',
          end: '12:00',
        },
      ];

      const normalized = normalizeAcademicExamDates(exams, mathSlots);
      const fn = normalized.find((e) => e.id === 'ex-fn')!;
      expect(fn.date).toBe('2027-01-07');
      expect(normalized.find((e) => e.id === 'ex-v1')!.date).toBe('2026-10-24');
    });

    it('sortCourseExams: Güz dönemi sınavlarını kronolojik sırada sıralar (Midterm 1 -> Midterm 2 -> Final)', () => {
      // Final'in tarihi henüz 2026-01-07 olsa dahi vizelerden sonra listelenmelidir
      const exams: Exam[] = [
        {
          id: 'ex-fn',
          courseId: 'c-math',
          title: 'Final',
          type: 'final',
          date: '2026-01-07',
          start: '09:30',
          end: '12:00',
        },
        {
          id: 'ex-v1',
          courseId: 'c-math',
          title: 'Midterm 1',
          type: 'midterm',
          date: '2026-10-24',
          start: '11:00',
          end: '12:00',
        },
        {
          id: 'ex-v2',
          courseId: 'c-math',
          title: 'Midterm 2',
          type: 'midterm',
          date: '2026-11-28',
          start: '11:00',
          end: '12:00',
        },
      ];

      const sorted = sortCourseExams(exams, mathSlots);
      expect(sorted.map((e) => e.title)).toEqual(['Midterm 1', 'Midterm 2', 'Final']);
    });

    it('Bahar dönemi sınav tarihlerine dokunmaz', () => {
      const springSlots: Slot[] = [
        {
          id: 'sp1',
          courseId: 'c-spring',
          kind: 'lecture',
          weekday: 0,
          start: '09:00',
          end: '11:00',
          validFrom: '2027-02-15',
          validTo: '2027-06-15',
        },
      ];

      const exams: Exam[] = [
        {
          id: 'sp-v',
          courseId: 'c-spring',
          title: 'Vize',
          type: 'midterm',
          date: '2027-04-10',
          start: '10:00',
          end: '12:00',
        },
        {
          id: 'sp-f',
          courseId: 'c-spring',
          title: 'Final',
          type: 'final',
          date: '2027-06-05',
          start: '10:00',
          end: '12:00',
        },
      ];

      const normalized = normalizeAcademicExamDates(exams, springSlots);
      expect(normalized[0].date).toBe('2027-04-10');
      expect(normalized[1].date).toBe('2027-06-05');
      const sorted = sortCourseExams(exams, springSlots);
      expect(sorted.map((e) => e.title)).toEqual(['Vize', 'Final']);
    });
  });
});
