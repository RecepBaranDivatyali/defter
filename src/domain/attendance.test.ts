import { describe, expect, it } from 'vitest';
import {
  canMarkSession,
  clearAttendance,
  findOrphanAttendances,
  formatAbsenceSummary,
  listCourseSessions,
  listPendingSessions,
  listSessionsOn,
  markAllPastPending,
  markAttendance,
  summarizeAllCourses,
  summarizeCourse,
  type CourseAbsenceSummary,
  type MarkInput,
} from './attendance';
import { allSlots, at, att, math, mathSlots, physics, physSlots } from './testkit';
import { generateSlotSessions } from './sessions';
import { isAttendanceTracked, type Attendance, type Course, type Slot } from './types';

/** Dönemin ilk haftası bitmiş, ikinci hafta henüz başlamamış: Pazar 2025-02-09 12:00. */
const NOW = at('2025-02-09', '12:00');
// İlk hafta oturumları (Matematik): m-mon 02-03, m-lab 02-04, m-wed 02-05, m-rec 02-06, m-fri 02-07

function mark(list: Attendance[], input: MarkInput, now = NOW, slots: Slot[] = allSlots): Attendance[] {
  const r = markAttendance(list, slots, input, now);
  if (!r.ok) throw new Error(`mark failed: ${r.error}`);
  return r.attendances;
}
const summary = (list: Attendance[], now = NOW, course: Course = math) =>
  summarizeCourse(course, allSlots, list, now);

describe('Kabul 1: devamsızlık ekranında ders başına tek satır', () => {
  it('5 slotlu Matematik + Fizik → 2 özet satırı; Matematik tek satır', () => {
    const rows = summarizeAllCourses([math, physics], allSlots, [], NOW);
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.courseId)).toEqual([math.id, physics.id]);
    expect(rows[0].pending).toBe(5); // 5 slotun ilk haftası
    expect(rows[1].pending).toBe(1);
  });
});

describe('Kabul 2: Gelmedi → sayaç +1; Mazeretli yapınca sayaç −1, mazeretli +1', () => {
  it('absent → excused', () => {
    let list: Attendance[] = [];
    expect(summary(list)).toMatchObject({ absent: 0, excused: 0, pending: 5 });

    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'absent' });
    expect(summary(list)).toMatchObject({ absent: 1, excused: 0, pending: 4 });

    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'excused' });
    expect(summary(list)).toMatchObject({ absent: 0, excused: 1, pending: 4 });
    expect(list).toHaveLength(1); // aynı slotta çift işaretleme çiftlemez
  });
});

describe('Kabul 3: recitation/lab Gelmedi → Matematik sayacı artar (ders bazında birleşir)', () => {
  it('ders + recitation + lab tek sayaçta; tür kırılımı bilgi amaçlı', () => {
    let list: Attendance[] = [];
    list = mark(list, { slotId: 'm-rec', date: '2025-02-06', status: 'absent' });
    expect(summary(list).absent).toBe(1);
    expect(summary(list).byKind.recitation.absent).toBe(1);
    expect(summary(list).byKind.lecture.absent).toBe(0);

    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'absent' });
    list = mark(list, { slotId: 'm-lab', date: '2025-02-04', status: 'absent' });
    list = mark(list, { slotId: 'm-wed', date: '2025-02-05', status: 'excused' });
    const s = summary(list);
    expect(s.absent).toBe(3);
    expect(s.excused).toBe(1);
    expect(s.byKind.lecture).toMatchObject({ absent: 1, excused: 1 });
    expect(s.byKind.recitation.absent).toBe(1);
    expect(s.byKind.lab.absent).toBe(1);
    expect(s.byKind.other).toMatchObject({ absent: 0, excused: 0, pending: 0 });
    // kırılım toplamı genel toplama eşit
    const sumKinds = (k: 'absent' | 'excused' | 'pending' | 'attended' | 'cancelled') =>
      Object.values(s.byKind).reduce((a, c) => a + c[k], 0);
    expect(sumKinds('absent')).toBe(s.absent);
    expect(sumKinds('pending')).toBe(s.pending);
    expect(formatAbsenceSummary('Matematik', { ...s, limit: undefined })).toBe(
      'Matematik: 3 devamsızlık',
    );
  });

  it('başka dersin devamsızlığı karışmaz', () => {
    const list = mark([], { slotId: 'p-mon', date: '2025-02-03', status: 'absent' });
    expect(summary(list).absent).toBe(0);
    expect(summary(list, NOW, physics).absent).toBe(1);
  });
});

describe('Kabul 4: gelecek tarihli oturum işaretlenemez (istisna: cancelled)', () => {
  const tryMark = (date: string, now = NOW, slotId = 'm-mon', status: Attendance['status'] = 'absent') =>
    markAttendance([], allSlots, { slotId, date, status }, now);

  it('gelecek gün absent/attended/excused reddedilir; cancelled kabul edilir', () => {
    expect(tryMark('2025-02-10', NOW, 'm-mon', 'absent')).toEqual({ ok: false, error: 'future-session' });
    expect(tryMark('2025-02-10', NOW, 'm-mon', 'attended')).toEqual({ ok: false, error: 'future-session' });
    expect(tryMark('2025-02-10', NOW, 'm-mon', 'excused')).toEqual({ ok: false, error: 'future-session' });

    // B-06: Gelecek oturumun önceden iptal edilmesi serbesttir
    const cancelRes = tryMark('2025-02-10', NOW, 'm-mon', 'cancelled');
    expect(cancelRes.ok).toBe(true);
    if (cancelRes.ok) {
      expect(cancelRes.attendances).toEqual([att('m-mon', '2025-02-10', 'cancelled')]);
    }
  });

  it('bugün: başlamadıysa absent işaretlenemez, başladıysa işaretlenebilir', () => {
    const day = '2025-02-10'; // Pazartesi, m-mon 09:00–11:00
    expect(tryMark(day, at(day, '08:59'), 'm-mon', 'absent').ok).toBe(false);
    expect(tryMark(day, at(day, '09:00'), 'm-mon', 'absent').ok).toBe(true);
    expect(tryMark(day, at(day, '10:00'), 'm-mon', 'absent').ok).toBe(true);
    expect(canMarkSession({ date: day, start: '09:00' }, at(day, '08:59'), 'absent')).toBe(false);
    expect(canMarkSession({ date: day, start: '09:00' }, at(day, '08:59'), 'cancelled')).toBe(true);
  });

  it('başlamış kaydı olan ama gelecekteki oturum (içe aktarılmış bozuk veri) sayılmaz', () => {
    const list = [att('m-mon', '2025-02-10', 'absent')];
    expect(summary(list)).toMatchObject({ absent: 0, pending: 5 });
  });

  it('geçmiş işaretlenebilir', () => {
    expect(tryMark('2025-02-03').ok).toBe(true);
  });
});

describe('işaretleme doğrulamaları', () => {
  it('geçersiz tarih / bilinmeyen slot / oturum olmayan gün / dönem dışı', () => {
    const base = { slotId: 'm-mon', date: '2025-02-03', status: 'absent' as const };
    expect(markAttendance([], allSlots, { ...base, date: '2025-02-30' }, NOW)).toEqual({ ok: false, error: 'invalid-date' });
    expect(markAttendance([], allSlots, { ...base, slotId: 'yok' }, NOW)).toEqual({ ok: false, error: 'slot-not-found' });
    // m-mon Pazartesi; 02-04 Salı
    expect(markAttendance([], allSlots, { ...base, date: '2025-02-04' }, NOW)).toEqual({ ok: false, error: 'not-a-session' });
    // Dönem öncesi Pazartesi ve dönem sonrası Pazartesi
    const late = at('2025-07-01');
    expect(markAttendance([], allSlots, { ...base, date: '2025-01-27' }, late)).toEqual({ ok: false, error: 'not-a-session' });
    expect(markAttendance([], allSlots, { ...base, date: '2025-06-02' }, late)).toEqual({ ok: false, error: 'not-a-session' });
    expect(markAttendance([], allSlots, { ...base, status: 'x' as never }, NOW)).toEqual({ ok: false, error: 'invalid-status' });
  });

  it('girdi dizisini değiştirmez', () => {
    const orig: Attendance[] = [att('m-mon', '2025-02-03', 'absent')];
    const frozen = JSON.stringify(orig);
    mark(orig, { slotId: 'm-mon', date: '2025-02-03', status: 'attended' });
    mark(orig, { slotId: 'm-wed', date: '2025-02-05', status: 'attended' });
    expect(JSON.stringify(orig)).toBe(frozen);
  });

  it('aynı slotta çift işaretleme: son durum geçerli, kayıt tek; not korunur / silinir', () => {
    let list = mark([], { slotId: 'm-mon', date: '2025-02-03', status: 'absent', note: 'hasta' });
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'absent' });
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'absent' });
    expect(list).toEqual([att('m-mon', '2025-02-03', 'absent', 'hasta')]);
    expect(summary(list).absent).toBe(1); // 3 kez işaretlemek 3 saymaz

    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'excused', note: '' });
    expect(list).toEqual([att('m-mon', '2025-02-03', 'excused')]);

    // Sadece boşluk içeren not da undefined olarak normalize edilir, yeni not güncellenir
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'excused', note: '  Raporlu  ' });
    expect(list).toEqual([att('m-mon', '2025-02-03', 'excused', 'Raporlu')]);
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'excused', note: '   ' });
    expect(list).toEqual([att('m-mon', '2025-02-03', 'excused')]);
    expect('note' in list[0]).toBe(false);
  });

  it('clearAttendance oturumu tekrar bekliyor yapar', () => {
    let list = mark([], { slotId: 'm-mon', date: '2025-02-03', status: 'absent' });
    list = clearAttendance(list, 'm-mon', '2025-02-03');
    expect(list).toEqual([]);
    expect(summary(list)).toMatchObject({ absent: 0, pending: 5 });
  });
});

describe('sayım kuralı: attended / cancelled / pending', () => {
  it('cancelled hiçbir sayaca girmez; pending ve absent azalır/artmaz', () => {
    const list = [
      att('m-mon', '2025-02-03', 'cancelled'),
      att('m-lab', '2025-02-04', 'attended'),
    ];
    expect(summary(list)).toMatchObject({
      absent: 0, excused: 0, attended: 1, cancelled: 1, pending: 3,
    });
  });

  it('cancelled bir oturumu gelmedi yapmak sayacı artırır, iptale çevirmek geri alır', () => {
    let list = mark([], { slotId: 'm-mon', date: '2025-02-03', status: 'absent' });
    expect(summary(list).absent).toBe(1);
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'cancelled' });
    expect(summary(list)).toMatchObject({ absent: 0, excused: 0, cancelled: 1 });
  });

  it('süren oturum ne bekliyor ne sayılır (inProgress)', () => {
    const now = at('2025-02-10', '10:00'); // m-mon süruyor
    const rows = listCourseSessions(math.id, allSlots, [], now);
    expect(rows.find((r) => r.session.key === 'm-mon|2025-02-10')?.status).toBe('inProgress');
    expect(summarizeCourse(math, allSlots, [], now).pending).toBe(5);
    // bittiğinde bekliyor
    expect(summarizeCourse(math, allSlots, [], at('2025-02-10', '11:00')).pending).toBe(6);
  });

  it('yetim / dönem dışı / weekday uyuşmayan kayıtlar hiçbir sayaca girmez (Kabul 7)', () => {
    const late = at('2025-07-01');
    const full = summarizeCourse(math, allSlots, [], late);
    const list = [
      att('m-mon', '2025-06-02', 'absent'), // dönem sonrası Pazartesi
      att('m-mon', '2025-01-27', 'absent'), // dönem öncesi Pazartesi
      att('m-mon', '2025-02-04', 'absent'), // Salı: m-mon oturumu yok
      att('silinmis-slot', '2025-02-03', 'absent'),
    ];
    const s = summarizeCourse(math, allSlots, list, late);
    expect(s.absent).toBe(0);
    expect(s.pending).toBe(full.pending);
    expect(findOrphanAttendances(list, allSlots)).toHaveLength(4);
  });

  it('dönem bitince bekleyenler yalnızca dönem içinden (dönem dışı pending üretilmez)', () => {
    const s = summarizeCourse(math, allSlots, [], at('2030-01-01'));
    expect(s.pending).toBe(5 * 17);
  });

  it('dönem öncesi: hiç oturum yok', () => {
    expect(summarizeCourse(math, allSlots, [], at('2025-01-15'))).toMatchObject({
      absent: 0, pending: 0, attended: 0,
    });
  });

  it('slotsuz ders: sıfır özet', () => {
    const c: Course = { id: 'bos', name: 'Boş', color: '#000' };
    const s = summarizeCourse(c, allSlots, [], at('2030-01-01'));
    expect(s).toMatchObject({ absent: 0, excused: 0, attended: 0, cancelled: 0, pending: 0, limitStatus: 'none' });
  });

  it('farklı dönemli slotlar (ders içinde yaz okulu gibi): her slot kendi dönemiyle sınırlı', () => {
    const s1: Slot = { ...mathSlots[0], id: 'a', validFrom: '2025-02-03', validTo: '2025-02-03' }; // tek gün
    const s2: Slot = { ...mathSlots[0], id: 'b', validFrom: '2025-02-10', validTo: '2025-02-17' };
    const out = summarizeCourse(math, [s1, s2], [], at('2025-03-01'));
    expect(out.pending).toBe(1 + 2);
  });
});

describe('limit', () => {
  const lim = (n?: number): Course => ({ id: 'c-math', name: 'Matematik', color: '#000', absenceLimit: n });
  const absents = (n: number): Attendance[] =>
    ['2025-02-03', '2025-02-05', '2025-02-07', '2025-02-10'].slice(0, n).map((d, i) =>
      att(['m-mon', 'm-wed', 'm-fri', 'm-mon'][i], d, 'absent'),
    );
  const now = at('2025-02-12', '12:00');

  it('ok → atLimit → over (limit dahil izinli, aşınca over)', () => {
    const run = (n: number, limit?: number) => summarizeCourse(lim(limit), allSlots, absents(n), now);
    expect(run(1, 2)).toMatchObject({ absent: 1, limit: 2, remaining: 1, limitStatus: 'ok' });
    expect(run(2, 2)).toMatchObject({ absent: 2, remaining: 0, limitStatus: 'atLimit' });
    expect(run(3, 2)).toMatchObject({ absent: 3, remaining: 0, limitStatus: 'over' });
    expect(run(3)).toMatchObject({ limit: undefined, remaining: undefined, limitStatus: 'none' });
  });

  it('limit 0 geçerli bir limittir', () => {
    expect(summarizeCourse(lim(0), allSlots, [], now).limitStatus).toBe('atLimit');
    expect(summarizeCourse(lim(0), allSlots, absents(1), now).limitStatus).toBe('over');
  });

  it('mazeretli limite yaklaştırmaz', () => {
    const list = [att('m-mon', '2025-02-03', 'excused'), att('m-wed', '2025-02-05', 'excused')];
    expect(summarizeCourse(lim(1), allSlots, list, now)).toMatchObject({ absent: 0, excused: 2, limitStatus: 'ok' });
  });

  it('ekran metni (limitli / mazeretsiz)', () => {
    const list = [
      att('m-mon', '2025-02-03', 'absent'),
      att('m-wed', '2025-02-05', 'absent'),
      att('m-fri', '2025-02-07', 'absent'),
      att('m-rec', '2025-02-06', 'excused'),
      att('m-lab', '2025-02-04', 'excused'),
    ];
    const s = summarizeCourse(math, allSlots, list, NOW);
    expect(formatAbsenceSummary('Matematik', s)).toBe('Matematik: 3 / 6 devamsızlık');
    const none = summarizeCourse(math, allSlots, list.slice(0, 3), NOW);
    expect(formatAbsenceSummary('Matematik', none)).toBe('Matematik: 3 / 6 devamsızlık');
  });

  describe('Yüzdelik devamsızlık limiti ve tür bazlı NA kuralı (Syllabus)', () => {
    // 10 haftalık dönem: 2025-02-03 Pazartesi .. 2025-04-11 Cuma
    const termFrom = '2025-02-03';
    const termTo = '2025-04-11';
    const syllabusCourse: Course = {
      id: 'c-syl',
      name: 'Algoritmalar',
      color: '#B5452F',
      absenceLimit: 50,
      absenceLimitMode: 'percent',
      kindLimits: {
        lecture: { limit: 50, mode: 'percent' },
        lab: { limit: 50, mode: 'percent' },
      },
    };
    // 10 adet Pazartesi lecture, 10 adet Cuma lab
    const sylSlots: Slot[] = [
      { id: 's-lec', courseId: syllabusCourse.id, kind: 'lecture', weekday: 0, start: '09:00', end: '11:00', validFrom: termFrom, validTo: termTo },
      { id: 's-lab', courseId: syllabusCourse.id, kind: 'lab', weekday: 4, start: '14:00', end: '16:00', validFrom: termFrom, validTo: termTo },
    ];
    // Dönem sonu anı
    const endNow = at('2025-04-15', '12:00');

    it('iptal edilen oturumlar toplam aktif oturumdan (paydadan) düşer', () => {
      // 2 lecture oturumu iptal edilsin
      const attendances: Attendance[] = [
        att('s-lec', '2025-02-10', 'cancelled'),
        att('s-lec', '2025-02-17', 'cancelled'),
      ];
      const s = summarizeCourse(syllabusCourse, sylSlots, attendances, endNow);
      expect(s.byKind.lecture.totalActiveSessions).toBe(8); // 10 - 2
      expect(s.byKind.lab.totalActiveSessions).toBe(10); // 10 - 0
      expect(s.totalActiveSessions).toBe(18); // 8 + 10
    });

    it('yüzdelik modda effectiveLimitCount ve limitStatus hesabı', () => {
      // 2 lecture iptal -> 18 aktif oturum. %50 limit -> Math.floor(18 * 50 / 100) = 9 ders hakkı
      const lecDates = ['2025-02-03', '2025-02-24', '2025-03-03', '2025-03-10', '2025-03-17', '2025-03-24', '2025-03-31', '2025-04-07'];
      const labDates = ['2025-02-07', '2025-02-14', '2025-02-21', '2025-02-28', '2025-03-07', '2025-03-14', '2025-03-21', '2025-03-28', '2025-04-04', '2025-04-11'];
      const allActivePairs = [
        ...lecDates.map((date) => ({ slotId: 's-lec', date })),
        ...labDates.map((date) => ({ slotId: 's-lab', date })),
      ];

      const makeAbsents = (count: number): Attendance[] => {
        const atts: Attendance[] = [
          att('s-lec', '2025-02-10', 'cancelled'),
          att('s-lec', '2025-02-17', 'cancelled'),
        ];
        for (let i = 0; i < count; i++) {
          atts.push(att(allActivePairs[i].slotId, allActivePairs[i].date, 'absent'));
        }
        return atts;
      };

      const s8 = summarizeCourse(syllabusCourse, sylSlots, makeAbsents(8), endNow);
      expect(s8.effectiveLimitCount).toBe(9);
      expect(s8.absent).toBe(8);
      expect(s8.remaining).toBe(1);
      expect(s8.limitStatus).toBe('ok');

      const s9 = summarizeCourse(syllabusCourse, sylSlots, makeAbsents(9), endNow);
      expect(s9.absent).toBe(9);
      expect(s9.remaining).toBe(0);
      expect(s9.limitStatus).toBe('atLimit');

      const s10 = summarizeCourse(syllabusCourse, sylSlots, makeAbsents(10), endNow);
      expect(s10.absent).toBe(10);
      expect(s10.remaining).toBe(0);
      expect(s10.limitStatus).toBe('over');
    });

    it('tür bazlı NA kuralı (ODTÜ kuralı: 50% lecture, 50% lab): ders genelinde limit aşılmasa da kindLimitBreaches yakalar', () => {
      // Lecture (10 oturum): 2 absent -> %20 (< %50 -> ok)
      // Lab (10 oturum): 6 absent -> %60 (> %50 limit -> over!)
      // Toplam (20 oturum): 8 absent -> %40 (< %50 ders geneli limit -> ok)
      const atts: Attendance[] = [
        att('s-lec', '2025-02-03', 'absent'),
        att('s-lec', '2025-02-10', 'absent'),
        att('s-lab', '2025-02-07', 'absent'),
        att('s-lab', '2025-02-14', 'absent'),
        att('s-lab', '2025-02-21', 'absent'),
        att('s-lab', '2025-02-28', 'absent'),
        att('s-lab', '2025-03-07', 'absent'),
        att('s-lab', '2025-03-14', 'absent'),
      ];

      const s = summarizeCourse(syllabusCourse, sylSlots, atts, endNow);

      // Genel ders durumu
      expect(s.absent).toBe(8);
      expect(s.totalActiveSessions).toBe(20);
      expect(s.absencePercent).toBe(40);
      expect(s.attendancePercent).toBe(60);
      expect(s.effectiveLimitCount).toBe(10);
      expect(s.limitStatus).toBe('ok'); // Ders geneli 8 <= 10

      // Tür bazlı durumlar
      expect(s.byKind.lecture.absent).toBe(2);
      expect(s.byKind.lecture.absencePercent).toBe(20);
      expect(s.byKind.lecture.limitStatus).toBe('ok');

      expect(s.byKind.lab.absent).toBe(6);
      expect(s.byKind.lab.absencePercent).toBe(60);
      expect(s.byKind.lab.effectiveLimitCount).toBe(5);
      expect(s.byKind.lab.limitStatus).toBe('over'); // 6 > 5

      // İhlal listesinde lab yer alır
      expect(s.kindLimitBreaches).toEqual(['lab']);
    });

    it('formatAbsenceSummary yüzdelik mod formatı', () => {
      const summaryMock: CourseAbsenceSummary = {
        courseId: 'c-syl',
        tracked: true,
        attended: 9,
        absent: 3,
        excused: 2,
        cancelled: 0,
        pending: 0,
        limit: 50,
        absenceLimitMode: 'percent',
        totalActiveSessions: 12,
        pastActiveSessions: 12,
        pastEvaluatedSessions: 10,
        absencePercent: 25,
        attendancePercent: 75,
        effectiveLimitCount: 6,
        remaining: 3,
        limitStatus: 'ok',
        kindLimitBreaches: [],
        kindLimitWarnings: [],
        byKind: {} as never,
      };

      expect(formatAbsenceSummary('Matematik', summaryMock)).toBe(
        'Matematik: 3 / 6 devamsızlık · %75 katılım (en az %50 zorunlu)',
      );

      const noExcused = { ...summaryMock, excused: 0 };
      expect(formatAbsenceSummary('Matematik', noExcused)).toBe(
        'Matematik: 3 / 6 devamsızlık · %75 katılım (en az %50 zorunlu)',
      );
    });

    it('Kullanıcı kuralı: N=100, R=60 (%60 katılım zorunlu -> 60 iyi, 59 patlatır)', () => {
      const course60: Course = {
        id: 'c-60',
        name: 'Fizik 101',
        color: '#1F6F85',
        absenceLimit: 60,
        absenceLimitMode: 'percent',
        kindLimits: {
          lecture: { limit: 60, mode: 'percent' },
        },
      };

      // 100 oturumluk slot oluştur (100 gün)
      const slot100: Slot = {
        id: 's-100',
        courseId: course60.id,
        kind: 'lecture',
        weekday: 0,
        start: '09:00',
        end: '10:00',
        validFrom: '2025-01-06',
        validTo: '2026-11-30', // 100 haftadan uzun
      };
      // Tam 100 oturum al
      const all100 = generateSlotSessions(slot100, slot100.validFrom, slot100.validTo).slice(0, 100);
      const slots = [{ ...slot100, validTo: all100[99].date }];
      const now = at('2027-01-01');

      // 40 devamsızlık -> katılım 60/100 = %60 (PATLAMADI, atLimit, kindLimitBreaches boş!)
      const atts40: Attendance[] = all100.slice(0, 40).map((s) => att(s.slotId, s.date, 'absent'));
      const s40 = summarizeCourse(course60, slots, atts40, now);
      expect(s40.totalActiveSessions).toBe(100);
      expect(s40.effectiveLimitCount).toBe(40);
      expect(s40.absent).toBe(40);
      expect(s40.attendancePercent).toBe(60);
      expect(s40.limitStatus).toBe('atLimit'); // 60 iyi, sınırda
      expect(s40.remaining).toBe(0);
      expect(s40.kindLimitBreaches).toEqual([]); // Patlamadı!
      expect(s40.kindLimitWarnings).toEqual(['lecture']);

      // 41 devamsızlık -> katılım 59/100 = %59 (PATLADI, over, kindLimitBreaches: ['lecture'])
      const atts41: Attendance[] = all100.slice(0, 41).map((s) => att(s.slotId, s.date, 'absent'));
      const s41 = summarizeCourse(course60, slots, atts41, now);
      expect(s41.absent).toBe(41);
      expect(s41.attendancePercent).toBe(59);
      expect(s41.limitStatus).toBe('over'); // 59 patlatır!
      expect(s41.remaining).toBe(0);
      expect(s41.kindLimitBreaches).toEqual(['lecture']); // Patladı!
    });

    it('Kullanıcı kuralı: N=14, R=80 (%80 katılım zorunlu -> effectiveLimitCount = 2)', () => {
      const course80: Course = {
        id: 'c-80',
        name: 'Matematik',
        color: '#B5452F',
        absenceLimit: 80,
        absenceLimitMode: 'percent',
      };
      // 14 haftalık slot (14 oturum)
      const slot14: Slot = {
        id: 's-14',
        courseId: course80.id,
        kind: 'lecture',
        weekday: 0,
        start: '09:00',
        end: '10:00',
        validFrom: '2025-02-03',
        validTo: '2025-05-05',
      };
      const sessions = generateSlotSessions(slot14, slot14.validFrom, slot14.validTo);
      expect(sessions).toHaveLength(14);
      const now = at('2025-06-01');

      // Math.ceil(14 * 80 / 100) = Math.ceil(11.2) = 12 katılım şartı -> maks 2 devamsızlık
      // 2 devamsızlık -> 12/14 = %85.7 katılım (atLimit, patlamadı)
      const atts2 = sessions.slice(0, 2).map((s) => att(s.slotId, s.date, 'absent'));
      const s2 = summarizeCourse(course80, [slot14], atts2, now);
      expect(s2.totalActiveSessions).toBe(14);
      expect(s2.effectiveLimitCount).toBe(2);
      expect(s2.absent).toBe(2);
      expect(s2.attendancePercent).toBe(85.7);
      expect(s2.limitStatus).toBe('atLimit');
      expect(s2.remaining).toBe(0);
      expect(formatAbsenceSummary('Matematik', s2)).toBe(
        'Matematik: 2 / 2 devamsızlık · %85.7 katılım (en az %80 zorunlu)',
      );

      // 3 devamsızlık -> 11/14 = %78.57... -> %78.5 katılım (over, patladı!)
      const atts3 = sessions.slice(0, 3).map((s) => att(s.slotId, s.date, 'absent'));
      const s3 = summarizeCourse(course80, [slot14], atts3, now);
      expect(s3.absent).toBe(3);
      expect(s3.attendancePercent).toBe(78.5);
      expect(s3.limitStatus).toBe('over');
    });

    it('R-01: N=21, R=81, absent=4 -> attendancePercent=80.9 (asla 81.0 yuvarlanmaz), limitStatus=over', () => {
      const course81: Course = {
        id: 'c-81',
        name: 'Algoritma',
        color: '#1F6F85',
        absenceLimit: 81,
        absenceLimitMode: 'percent',
      };
      // 21 haftalık slot (Pazartesi günleri)
      const slot21: Slot = {
        id: 's-21',
        courseId: course81.id,
        kind: 'lecture',
        weekday: 0,
        start: '10:00',
        end: '12:00',
        validFrom: '2025-01-06',
        validTo: '2025-05-26',
      };
      const sessions = generateSlotSessions(slot21, slot21.validFrom, slot21.validTo);
      expect(sessions).toHaveLength(21);
      const now = at('2025-06-01');

      // Math.ceil(21 * 81 / 100) = Math.ceil(17.01) = 18 katılım şartı -> effectiveLimitCount = 21 - 18 = 3.
      // 4 devamsızlık -> katılım 17/21 = %80.952...
      // Math.floor ile 80.9 olmalı (81.0'e yukarı yuvarlanmamalı!).
      // absencePercent: 100 - 80.9 = 19.1.
      // 4 > 3 olduğu için limitStatus: 'over' (NA/Kaldı!).
      const atts4 = sessions.slice(0, 4).map((s) => att(s.slotId, s.date, 'absent'));
      const s4 = summarizeCourse(course81, [slot21], atts4, now);
      expect(s4.totalActiveSessions).toBe(21);
      expect(s4.effectiveLimitCount).toBe(3);
      expect(s4.absent).toBe(4);
      expect(s4.attendancePercent).toBe(80.9);
      expect(s4.absencePercent).toBe(19.1);
      expect(s4.limitStatus).toBe('over');
      expect(s4.remaining).toBe(0);
    });

    it('P-01: totalActiveSessions === 0 iken sahte atLimit veya sahte kindLimitBreaches üretilmez', () => {
      // 1. Yeni açılan, henüz slotu olmayan %50 limitli ders
      const emptyCourse: Course = {
        id: 'c-empty',
        name: 'Yeni Ders',
        color: '#1F6F85',
        absenceLimit: 50,
        absenceLimitMode: 'percent',
        kindLimits: {
          lab: { limit: 50, mode: 'percent' },
        },
      };

      const sEmpty = summarizeCourse(emptyCourse, [], [], endNow);
      expect(sEmpty.totalActiveSessions).toBe(0);
      expect(sEmpty.effectiveLimitCount).toBeUndefined();
      expect(sEmpty.limitStatus).toBe('none'); // ASLA atLimit olmamalı!
      expect(sEmpty.kindLimitBreaches).toEqual([]); // ASLA sahte lab ihlali olmamalı!
      expect(sEmpty.byKind.lab.limitStatus).toBe('none');
      expect(sEmpty.byKind.lab.effectiveLimitCount).toBeUndefined();

      // 2. Yalnızca lecture slotu olan bir ders (lab slotu yok), lab için NA limiti tanımlı
      const onlyLectureSlots: Slot[] = [
        { id: 's-lec-only', courseId: syllabusCourse.id, kind: 'lecture', weekday: 0, start: '09:00', end: '11:00', validFrom: termFrom, validTo: termTo },
      ];
      const sLecOnly = summarizeCourse(syllabusCourse, onlyLectureSlots, [], endNow);
      expect(sLecOnly.byKind.lab.totalActiveSessions).toBe(0);
      expect(sLecOnly.byKind.lab.limitStatus).toBe('none'); // Lab oturumu yoksa limit durumu none
      expect(sLecOnly.kindLimitBreaches).toEqual([]); // Lab ihlali listeye girmez

      // 3. Sayısal modda (mode === 'count') limit: 0 iken slotsuz derste atLimit üretilmez
      const zeroToleranceEmpty: Course = {
        id: 'c-zero',
        name: 'Sıfır Tolerans',
        color: '#A82E1C',
        absenceLimit: 0,
        absenceLimitMode: 'count',
      };
      const sZeroEmpty = summarizeCourse(zeroToleranceEmpty, [], [], endNow);
      expect(sZeroEmpty.limitStatus).toBe('none');

      // 4. Sayısal modda limit: 0 iken aktif oturum varsa atLimit üretilir
      const zeroSlots: Slot[] = [
        { ...onlyLectureSlots[0], id: 's-zero-lec', courseId: zeroToleranceEmpty.id },
      ];
      const sZeroWithSlots = summarizeCourse(zeroToleranceEmpty, zeroSlots, [], endNow);
      expect(sZeroWithSlots.totalActiveSessions).toBeGreaterThan(0);
      expect(sZeroWithSlots.limitStatus).toBe('atLimit'); // Aktif oturum var ve 0 hak doldu
    });

    it('P-02: totalActiveSessions === 0 iken formatAbsenceSummary 0 / 0 ders yazmaz', () => {
      const emptySummaryMock: CourseAbsenceSummary = {
        courseId: 'c-empty',
        tracked: true,
        attended: 0,
        absent: 0,
        excused: 0,
        cancelled: 0,
        pending: 0,
        limit: 50,
        absenceLimitMode: 'percent',
        totalActiveSessions: 0,
        pastActiveSessions: 0,
        pastEvaluatedSessions: 0,
        absencePercent: 0,
        attendancePercent: 100,
        effectiveLimitCount: undefined,
        remaining: undefined,
        limitStatus: 'none',
        kindLimitBreaches: [],
        kindLimitWarnings: [],
        byKind: {} as never,
      };

      expect(formatAbsenceSummary('Fizik', emptySummaryMock)).toBe('Fizik: 0 devamsızlık (en az %50 katılım zorunlu)');

      const withExcused = { ...emptySummaryMock, excused: 1 };
      expect(formatAbsenceSummary('Fizik', withExcused)).toBe('Fizik: 0 devamsızlık (en az %50 katılım zorunlu)');
    });

    it('kullanıcı talebi: katılım oranı tüm dönem değil, sadece şu ana kadarki (geçmiş) geçerli dersler üzerinden hesaplanır; iptal ve mazeretli dersler paydadan düşer', () => {
      // 17 haftalık Matematik dersi (toplam 85 aktif oturum)
      // İlk hafta bitmiş (NOW: 2025-02-09 12:00) -> 5 oturum geçmişte:
      // m-mon (02-03), m-lab (02-04), m-wed (02-05), m-rec (02-06), m-fri (02-07)
      // 1 attended (m-mon), 1 absent (m-wed), 1 excused (m-fri), 1 cancelled (m-lab), 1 pending (m-rec)
      const attendances: Attendance[] = [
        att('m-mon', '2025-02-03', 'attended'),
        att('m-lab', '2025-02-04', 'cancelled'),
        att('m-wed', '2025-02-05', 'absent'),
        att('m-fri', '2025-02-07', 'excused'),
        // m-rec 2025-02-06 işaretsiz -> pending kalır
      ];

      const s = summarizeCourse(math, allSlots, attendances, NOW);

      // İptal edilen 1 oturum ve mazeretli 1 oturum dönemlik toplam aktif oturumdan düşer: 85 - 1 - 1 = 83
      expect(s.totalActiveSessions).toBe(83);

      // Geçmiş geçerli oturumlar (iptal hariç): attended(1) + absent(1) + excused(1) + pending(1) = 4
      // İptal edilen oturum (cancelled) ne geldi ne gelmediye sayılmaz; pastActiveSessions'a girmez!
      expect(s.pastActiveSessions).toBe(4);
      // Değerlendirilen geçmiş oturumlar: pastActiveSessions - excused = 4 - 1 = 3
      expect(s.pastEvaluatedSessions).toBe(3);
      expect(s.attended).toBe(1);
      expect(s.absent).toBe(1);
      expect(s.excused).toBe(1);
      expect(s.cancelled).toBe(1);
      expect(s.pending).toBe(1);

      // Katılım oranı değerlendirilen geçmiş oturumlara göredir (mazeretli ders yok hükmündedir):
      // (pastEvaluatedSessions - absent) / pastEvaluatedSessions = (3 - 1) / 3 = 2 / 3 = %66.6
      expect(s.attendancePercent).toBe(66.6);
      expect(s.absencePercent).toBe(33.4);

      // Tür kırılımı (lecture: mon, wed, fri -> 3 oturum: 1 attended, 1 absent, 1 excused)
      const lec = s.byKind.lecture;
      expect(lec.pastActiveSessions).toBe(3);
      expect(lec.pastEvaluatedSessions).toBe(2); // 3 - 1 excused = 2
      expect(lec.absent).toBe(1);
      expect(lec.attendancePercent).toBe(50.0); // (2 - 1) / 2 = 1 / 2 = 50.0%
      expect(lec.absencePercent).toBe(50.0);

      // Tür kırılımı (lab: 1 oturum vardı ve iptal edildi)
      const lab = s.byKind.lab;
      expect(lab.cancelled).toBe(1);
      expect(lab.pastActiveSessions).toBe(0); // İptal olduğu için geçmiş aktif oturum 0
      expect(lab.pastEvaluatedSessions).toBe(0);
      expect(lab.attendancePercent).toBe(100);
      expect(lab.absencePercent).toBe(0);
    });

    it('Kullanıcı kuralı: Mazeretli dersler değerlendirmeye alınan toplam saatten düşer (6 katıldı, 2 devamsızlık, 2 mazeretli -> 6 / 8 = %75.0)', () => {
      // 10 haftalık bir ders, tek slot
      const sampleCourse: Course = {
        id: 'c-excused-test',
        name: 'Kimya',
        color: '#2E7A5B',
        absenceLimit: 70,
        absenceLimitMode: 'percent',
      };
      const sampleSlot: Slot = {
        id: 's-chem',
        courseId: sampleCourse.id,
        kind: 'lecture',
        weekday: 0,
        start: '09:00',
        end: '11:00',
        validFrom: '2025-02-03',
        validTo: '2025-04-07', // 10 hafta (10 oturum)
      };
      const sessions = generateSlotSessions(sampleSlot, sampleSlot.validFrom, sampleSlot.validTo);
      expect(sessions).toHaveLength(10);

      // 6 katıldı, 2 devamsızlık, 2 mazeretli
      const atts: Attendance[] = [
        ...sessions.slice(0, 6).map((s) => att(s.slotId, s.date, 'attended')),
        ...sessions.slice(6, 8).map((s) => att(s.slotId, s.date, 'absent')),
        ...sessions.slice(8, 10).map((s) => att(s.slotId, s.date, 'excused')),
      ];

      const now = at('2025-04-15', '12:00');
      const s = summarizeCourse(sampleCourse, [sampleSlot], atts, now);

      // Toplam aktif/değerlendirilen dönem oturumu: 10 - 2 (mazeretli) = 8
      expect(s.totalActiveSessions).toBe(8);
      // Geçmiş oturumlar (iptal hariç): 10
      expect(s.pastActiveSessions).toBe(10);
      // Değerlendirilen oturumlar (mazeretli düşer): 10 - 2 = 8
      expect(s.pastEvaluatedSessions).toBe(8);
      expect(s.attended).toBe(6);
      expect(s.absent).toBe(2);
      expect(s.excused).toBe(2);

      // Katılım yüzdesi: (8 - 2) / 8 = 6 / 8 = %75.0
      expect(s.attendancePercent).toBe(75.0);
      expect(s.absencePercent).toBe(25.0);

      // %70 devam zorunluydu: Math.ceil(8 * 70 / 100) = Math.ceil(5.6) = 6 katılım şartı
      // effectiveLimitCount = 8 - 6 = 2
      expect(s.effectiveLimitCount).toBe(2);
      // 2 devamsızlık tam sınırda -> atLimit
      expect(s.limitStatus).toBe('atLimit');
      expect(s.remaining).toBe(0);

      // Tür kırılımı
      expect(s.byKind.lecture.pastActiveSessions).toBe(10);
      expect(s.byKind.lecture.pastEvaluatedSessions).toBe(8);
      expect(s.byKind.lecture.attendancePercent).toBe(75.0);
      expect(s.byKind.lecture.absencePercent).toBe(25.0);
    });

    it('Mazeretli dersler: yalnızca mazeretli dersler varsa (pastEvaluatedSessions === 0), katılım %100 döner', () => {
      const sampleCourse: Course = {
        id: 'c-all-excused',
        name: 'Biyoloji',
        color: '#667626',
      };
      const sampleSlot: Slot = {
        id: 's-bio',
        courseId: sampleCourse.id,
        kind: 'lecture',
        weekday: 0,
        start: '09:00',
        end: '11:00',
        validFrom: '2025-02-03',
        validTo: '2025-02-17', // 3 hafta
      };
      const sessions = generateSlotSessions(sampleSlot, sampleSlot.validFrom, sampleSlot.validTo);
      // Tüm oturumlar mazeretli
      const atts: Attendance[] = sessions.map((s) => att(s.slotId, s.date, 'excused'));
      const s = summarizeCourse(sampleCourse, [sampleSlot], atts, at('2025-02-20'));

      expect(s.totalActiveSessions).toBe(0); // 3 - 3 excused = 0
      expect(s.pastActiveSessions).toBe(3);
      expect(s.pastEvaluatedSessions).toBe(0);
      expect(s.attendancePercent).toBe(100);
      expect(s.absencePercent).toBe(0);
    });
  });
});

describe('listeler', () => {
  it('listCourseSessions: yeniden → eskiye, yalnızca başlamışlar, durum + not', () => {
    const list = [att('m-mon', '2025-02-03', 'absent', 'uyudum')];
    const rows = listCourseSessions(math.id, allSlots, list, NOW);
    expect(rows).toHaveLength(5);
    expect(rows[0].session.date).toBe('2025-02-07');
    expect(rows[rows.length - 1]).toMatchObject({ status: 'absent', note: 'uyudum' });
    expect(rows.every((r) => r.session.courseId === math.id)).toBe(true);
  });

  it('listPendingSessions: ders filtresi ve işaretleyince azalma', () => {
    expect(listPendingSessions([math, physics], allSlots, [], NOW)).toHaveLength(6);
    expect(listPendingSessions([math, physics], allSlots, [], NOW, physics.id)).toHaveLength(1);
    const list = mark([], { slotId: 'p-mon', date: '2025-02-03', status: 'attended' });
    expect(listPendingSessions([math, physics], allSlots, list, NOW, physics.id)).toHaveLength(0);
    const p = listPendingSessions([math, physics], allSlots, [], NOW);
    expect(p[0].session.date >= p[p.length - 1].session.date).toBe(true);
  });

  it('listSessionsOn: bugün — upcoming / inProgress / pending / işaretli', () => {
    const day = '2025-02-10';
    const slots = [...mathSlots, ...physSlots]; // m-mon 09-11, p-mon 12-14
    const morning = listSessionsOn(day, slots, [], at(day, '08:00'));
    expect(morning.map((r) => r.status)).toEqual(['upcoming', 'upcoming']);
    const noon = listSessionsOn(day, slots, [att('m-mon', day, 'attended')], at(day, '12:30'));
    expect(noon.map((r) => [r.session.slotId, r.status])).toEqual([
      ['m-mon', 'attended'],
      ['p-mon', 'inProgress'],
    ]);
    const evening = listSessionsOn(day, slots, [], at(day, '20:00'));
    expect(evening.map((r) => r.status)).toEqual(['pending', 'pending']);

    // B-06: Gelecekteki iptal edilmiş oturum listSessionsOn'da 'cancelled' döner
    const withCancel = listSessionsOn(day, slots, [att('m-mon', day, 'cancelled')], at(day, '08:00'));
    expect(withCancel.map((r) => [r.session.slotId, r.status])).toEqual([
      ['m-mon', 'cancelled'],
      ['p-mon', 'upcoming'],
    ]);
  });

  it('B-06: markAllPastPending tüm geçmiş bekleyenleri topluca işaretler', () => {
    // NOW anında 6 bekleyen oturum var (5 matematik, 1 fizik)
    expect(listPendingSessions([math, physics], allSlots, [], NOW)).toHaveLength(6);

    // Tümünü varsayılan 'attended' ile işaretle
    const markedAll = markAllPastPending([], allSlots, NOW);
    expect(markedAll).toHaveLength(6);
    expect(listPendingSessions([math, physics], allSlots, markedAll, NOW)).toHaveLength(0);
    expect(summarizeCourse(math, allSlots, markedAll, NOW).attended).toBe(5);
    expect(summarizeCourse(physics, allSlots, markedAll, NOW).attended).toBe(1);

    // Sadece Matematik dersini 'absent' ile işaretle
    const markedMath = markAllPastPending([], allSlots, NOW, 'absent', math.id);
    expect(markedMath).toHaveLength(5);
    expect(summarizeCourse(math, allSlots, markedMath, NOW).absent).toBe(5);
    expect(summarizeCourse(physics, allSlots, markedMath, NOW).pending).toBe(1);

    // Zaten işaretlenmiş varsa onları bozmaz, sadece bekleyenleri ekler
    const partial = [att('m-mon', '2025-02-03', 'excused')];
    const filled = markAllPastPending(partial, allSlots, NOW, 'attended', math.id);
    expect(filled).toHaveLength(5); // 1 mevcut + 4 yeni
    expect(filled.find((a) => a.slotId === 'm-mon' && a.date === '2025-02-03')?.status).toBe('excused');
  });
});

describe('lessonCount: çoklu ders blokları devamsızlıkta ağırlıklı sayılır', () => {
  it('lessonCount=2 olan slotta 1 gelmedi → 2 devamsızlık; mazeret 2 mazeretli', () => {
    const slots = allSlots.map((s) => (s.id === 'm-mon' ? { ...s, lessonCount: 2 } : s));
    let list: Attendance[] = [];
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'absent' }, NOW, slots);
    list = mark(list, { slotId: 'm-wed', date: '2025-02-05', status: 'absent' }, NOW, slots);
    const s = summarizeCourse(math, slots, list, NOW);
    expect(s.absent).toBe(3); // 2 + 1
    list = mark(list, { slotId: 'm-mon', date: '2025-02-03', status: 'excused' }, NOW, slots);
    const s2 = summarizeCourse(math, slots, list, NOW);
    expect(s2).toMatchObject({ absent: 1, excused: 2 });
  });

  it('lessonCount yoksa davranış değişmez (varsayılan 1)', () => {
    expect(summary([]).totalActiveSessions).toBe(
      summarizeCourse(math, allSlots.map((s) => ({ ...s, lessonCount: 1 })), [], NOW).totalActiveSessions,
    );
  });
});

describe('Devamsızlık takibi yapılmayan dersler (trackAttendance: false)', () => {
  const art: Course = {
    id: 'c-art',
    name: 'Sanat Tarihi',
    color: '#8C4A6B',
    trackAttendance: false,
    absenceLimit: 4,
  };
  const artSlot: Slot = {
    id: 'art-tue',
    courseId: art.id,
    kind: 'lecture',
    weekday: 1, // Salı
    start: '14:00',
    end: '16:00',
    validFrom: '2025-02-03',
    validTo: '2025-05-30',
  };
  const testSlots: Slot[] = [...allSlots, artSlot];

  it('isAttendanceTracked yardımcısı: varsayılan true, undefined true, null true, false false', () => {
    expect(isAttendanceTracked(math)).toBe(true);
    expect(isAttendanceTracked(physics)).toBe(true);
    expect(isAttendanceTracked({ trackAttendance: true })).toBe(true);
    expect(isAttendanceTracked({ trackAttendance: undefined })).toBe(true);
    expect(isAttendanceTracked({})).toBe(true);
    expect(isAttendanceTracked(undefined)).toBe(true);
    expect(isAttendanceTracked(null)).toBe(true);
    expect(isAttendanceTracked(art)).toBe(false);
    expect(isAttendanceTracked({ trackAttendance: false })).toBe(false);
  });

  it('takipsiz ders özeti: sayaçlar 0, limitStatus none, tracked false, breaches/warnings boş', () => {
    const s = summarizeCourse(art, testSlots, [], NOW);
    expect(s.tracked).toBe(false);
    expect(s.attended).toBe(0);
    expect(s.absent).toBe(0);
    expect(s.excused).toBe(0);
    expect(s.cancelled).toBe(0);
    expect(s.pending).toBe(0);
    expect(s.limitStatus).toBe('none');
    expect(s.limit).toBeUndefined();
    expect(s.effectiveLimitCount).toBeUndefined();
    expect(s.remaining).toBeUndefined();
    expect(s.kindLimitBreaches).toEqual([]);
    expect(s.kindLimitWarnings).toEqual([]);
    expect(s.totalActiveSessions).toBe(0);
    expect(s.absencePercent).toBe(0);
    expect(s.attendancePercent).toBe(100);

    for (const k of ['lecture', 'recitation', 'lab', 'other'] as const) {
      expect(s.byKind[k]).toMatchObject({
        attended: 0,
        absent: 0,
        excused: 0,
        cancelled: 0,
        pending: 0,
        totalActiveSessions: 0,
        limitStatus: 'none',
      });
      expect(s.byKind[k].kindLimit).toBeUndefined();
      expect(s.byKind[k].effectiveLimitCount).toBeUndefined();
    }
  });

  it('formatAbsenceSummary: takipsiz için "${ders}: devamsızlık takibi yok" döner', () => {
    const s = summarizeCourse(art, testSlots, [], NOW);
    expect(formatAbsenceSummary(art.name, s)).toBe('Sanat Tarihi: devamsızlık takibi yok');
    expect(formatAbsenceSummary(s)).toBe('c-art: devamsızlık takibi yok');
    expect(formatAbsenceSummary({ ...s, courseName: 'Sanat Tarihi' } as never)).toBe('Sanat Tarihi: devamsızlık takibi yok');
  });

  it('pending dışlama: listPendingSessions takipsiz ders oturumlarını dahil etmez', () => {
    const pendingAll = listPendingSessions([math, physics, art], testSlots, [], NOW);
    expect(pendingAll).toHaveLength(6);
    expect(pendingAll.some((p) => p.session.courseId === art.id)).toBe(false);

    const pendingArt = listPendingSessions([math, physics, art], testSlots, [], NOW, art.id);
    expect(pendingArt).toEqual([]);
  });

  it('markAllPastPending (tüm dersler modunda): takipsiz ders oturumları işaretlenmez', () => {
    const marked = markAllPastPending([], testSlots, NOW, 'attended', [math, physics, art]);
    expect(marked).toHaveLength(6);
    expect(marked.some((a) => a.slotId === artSlot.id)).toBe(false);

    const markedArt = markAllPastPending([], testSlots, NOW, 'attended', art.id, [math, physics, art]);
    expect(markedArt).toHaveLength(0);
  });

  it('markAttendance takipsiz ders için ok: false, error: "not-tracked" dönsün', () => {
    const resWithList = markAttendance(
      [],
      testSlots,
      { slotId: artSlot.id, date: '2025-02-04', status: 'attended' },
      NOW,
      [math, physics, art],
    );
    expect(resWithList).toEqual({ ok: false, error: 'not-tracked' });

    const resWithCourse = markAttendance(
      [],
      testSlots,
      { slotId: artSlot.id, date: '2025-02-04', status: 'attended' },
      NOW,
      art,
    );
    expect(resWithCourse).toEqual({ ok: false, error: 'not-tracked' });
  });

  it('eski attendances kayıtları silinmez; takipsizken sayılmaz, takip tekrar açılınca geri gelir', () => {
    const artTracked: Course = { ...art, trackAttendance: true };
    const pastAtts: Attendance[] = [
      att(artSlot.id, '2025-02-04', 'absent'),
      att(artSlot.id, '2025-02-11', 'attended'),
    ];

    const sTracked = summarizeCourse(artTracked, testSlots, pastAtts, at('2025-02-15'));
    expect(sTracked.tracked).toBe(true);
    expect(sTracked.absent).toBe(1);
    expect(sTracked.attended).toBe(1);

    const artUntracked: Course = { ...art, trackAttendance: false };
    const sUntracked = summarizeCourse(artUntracked, testSlots, pastAtts, at('2025-02-15'));
    expect(sUntracked.tracked).toBe(false);
    expect(sUntracked.absent).toBe(0);
    expect(sUntracked.attended).toBe(0);
    expect(pastAtts).toHaveLength(2);

    const artRestored: Course = { ...art, trackAttendance: undefined };
    const sRestored = summarizeCourse(artRestored, testSlots, pastAtts, at('2025-02-15'));
    expect(sRestored.tracked).toBe(true);
    expect(sRestored.absent).toBe(1);
    expect(sRestored.attended).toBe(1);
  });

  it('listSessionsOn takipsiz ders oturumlarında status dönmeye devam eder, tracked: false eklenir', () => {
    const day = '2025-02-04';
    const sessions = listSessionsOn(day, testSlots, [], at(day, '18:00'), [math, physics, art]);
    const artRow = sessions.find((s) => s.session.courseId === art.id);
    const mathRow = sessions.find((s) => s.session.courseId === math.id);

    expect(artRow).toBeDefined();
    expect(artRow?.status).toBe('pending');
    expect(artRow?.tracked).toBe(false);

    expect(mathRow).toBeDefined();
    expect(mathRow?.status).toBe('pending');
    expect(mathRow?.tracked).toBe(true);
  });
});
