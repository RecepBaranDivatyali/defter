/**
 * Devamsızlık: işaretleme kuralları + ders (course) bazında özet.
 *
 * SAYIM KURALI (kutsal):
 *  - absent    → devamsızlığa SAYILIR
 *  - excused   → devamsızlığa sayılmaz, ayrıca sayılır
 *  - cancelled → hiçbir sayaca girmez (ayrı `cancelled` sayısı yalnızca bilgi içindir; bkz. NOTES)
 *  - attended  → katıldı sayısı
 *  - pending   → oturum BİTMİŞ ve işaretsiz
 *  Toplama DERS bazındadır: dersin tüm slotları (ders/recitation/lab/other) tek sayaçta birleşir.
 *  Tür kırılımı (`byKind`) yalnızca bilgi amaçlıdır.
 *
 * ZAMAN KURALI:
 *  - "Başlamış" oturum (tarih < bugün, ya da bugün ve start <= şimdi) işaretlenebilir ve sayılır.
 *  - Başlamamış (gelecek) oturum işaretlenemez; elde kayıt olsa bile sayılmaz.
 *  - "Bekliyor" yalnızca BİTMİŞ (end <= şimdi) işaretsiz oturumdur. Süren oturum 'inProgress'tir.
 *  - Slot silinmiş / dönem dışında kalmış oturumlara ait kayıtlar (yetim kayıt) hiçbir yerde sayılmaz.
 */
import { isValidDate, compareDates } from './dates';
import { generateSessions, generateSlotSessions, sessionKey, slotHasSessionOn } from './sessions';
import type { Session } from './sessions';
import {
  ATTENDANCE_STATUSES,
  SLOT_KINDS,
  isAttendanceTracked,
  type Attendance,
  type AttendanceStatus,
  type Course,
  type ISODate,
  type KindLimit,
  type LimitMode,
  type LocalNow,
  type Slot,
  type SlotKind,
} from './types';

export type SessionStatus = AttendanceStatus | 'pending' | 'inProgress';

export interface CourseSessionRow {
  session: Session;
  status: SessionStatus;
  note?: string;
  tracked?: boolean;
}

export interface TodaySessionRow {
  session: Session;
  status: SessionStatus | 'upcoming';
  note?: string;
  tracked: boolean;
}

export interface AttendanceCounts {
  attended: number;
  /** Devamsızlığa SAYILAN. */
  absent: number;
  /** Sayılmayan ama ayrıca gösterilen. */
  excused: number;
  /** Hiçbir sayaca girmeyen iptaller (bilgi). */
  cancelled: number;
  /** Geçmiş + işaretsiz. */
  pending: number;
}

export type LimitStatus = 'none' | 'ok' | 'atLimit' | 'over';

export interface KindBreakdown extends AttendanceCounts {
  /** Dönemdeki iptal ve mazeret hariç değerlendirilen toplam planlanan oturum sayısı. */
  totalActiveSessions: number;
  /** Şu ana kadarki (başlamış/bitmiş) iptal edilmemiş aktif oturum sayısı (attended + absent + excused + pending). */
  pastActiveSessions: number;
  /** Katılımın değerlendirildiği oturum sayısı (pastActiveSessions - excused). */
  pastEvaluatedSessions: number;
  /** absent / pastEvaluatedSessions yüzdesi (örn. 25 veya 21.4). pastEvaluatedSessions=0 ise 0. */
  absencePercent: number;
  /** (pastEvaluatedSessions - absent) / pastEvaluatedSessions yüzdesi. pastEvaluatedSessions=0 ise 100. */
  attendancePercent: number;
  kindLimit?: KindLimit;
  /** mode === 'percent' ise Math.floor((totalActiveSessions * limit) / 100), 'count' ise limit */
  effectiveLimitCount?: number;
  limitStatus: LimitStatus;
}

export interface CourseAbsenceSummary extends AttendanceCounts {
  courseId: string;
  tracked: boolean;
  limit?: number;
  /** limit - absent veya effectiveLimitCount - absent; 0'ın altına inmez. limit yoksa undefined. */
  remaining?: number;
  /** none: limit yok · ok: absent < limit · atLimit: absent === limit · over: absent > limit */
  limitStatus: LimitStatus;
  byKind: Record<SlotKind, KindBreakdown>;
  absenceLimitMode: LimitMode;
  /** Tüm slotların dönem içi iptal ve mazeret hariç değerlendirilen toplam oturum sayısı. */
  totalActiveSessions: number;
  /** Şu ana kadarki (başlamış/bitmiş) iptal edilmemiş aktif oturum sayısı (attended + absent + excused + pending). */
  pastActiveSessions: number;
  /** Katılımın değerlendirildiği oturum sayısı (pastActiveSessions - excused). */
  pastEvaluatedSessions: number;
  absencePercent: number;
  attendancePercent: number;
  effectiveLimitCount?: number;
  /** over durumunda olan (zorunlu katılım şartını ihlal eden / NA) slot türleri. */
  kindLimitBreaches: SlotKind[];
  /** atLimit durumunda olan (kalan devamsızlık hakkı 0 olan ama henüz patlamayan) slot türleri. */
  kindLimitWarnings: SlotKind[];
}

export type CourseAttendanceSummary = CourseAbsenceSummary;

const emptyCounts = (): AttendanceCounts => ({
  attended: 0,
  absent: 0,
  excused: 0,
  cancelled: 0,
  pending: 0,
});

// ---------------------------------------------------------------------------
// Zaman kuralları
// ---------------------------------------------------------------------------

/** Oturum başladı mı (işaretlenebilir mi)? */
export function hasSessionStarted(
  session: Pick<Session, 'date' | 'start'>,
  now: LocalNow,
): boolean {
  const c = compareDates(session.date, now.date);
  return c < 0 || (c === 0 && session.start <= now.time);
}

/** Oturum bitti mi (işaretsizse "bekliyor" sayılır mı)? */
export function hasSessionEnded(session: Pick<Session, 'date' | 'end'>, now: LocalNow): boolean {
  const c = compareDates(session.date, now.date);
  return c < 0 || (c === 0 && session.end <= now.time);
}

/** Kabul kriteri 4: gelecekteki oturum işaretlenemez (istisna: önceden tatil/iptal için cancelled izinlidir). */
export function canMarkSession(
  session: Pick<Session, 'date' | 'start'>,
  now: LocalNow,
  status?: AttendanceStatus,
): boolean {
  if (status === 'cancelled') return true;
  return hasSessionStarted(session, now);
}

// ---------------------------------------------------------------------------
// İşaretleme (immutable)
// ---------------------------------------------------------------------------

export interface MarkInput {
  slotId: string;
  date: ISODate;
  status: AttendanceStatus;
  /** undefined → mevcut not korunur; '' → not silinir. */
  note?: string;
}

export type MarkError =
  | 'invalid-date'
  | 'invalid-status'
  | 'slot-not-found'
  | 'not-a-session' // slotun o tarihte oturumu yok (weekday uyuşmuyor ya da dönem dışı)
  | 'future-session'
  | 'not-tracked';

export type MarkResult =
  | { ok: true; attendances: Attendance[] }
  | { ok: false; error: MarkError };

/**
 * (slotId, date) için durumu ayarlar. Aynı anahtarla tekrar işaretleme KAYDI DEĞİŞTİRİR (çiftlenmez).
 * Girdi dizisini değiştirmez.
 */
export function markAttendance(
  attendances: readonly Attendance[],
  slots: readonly Slot[],
  input: MarkInput,
  now: LocalNow,
  courseOrCourses?: readonly Course[] | Pick<Course, 'id' | 'trackAttendance'>,
): MarkResult {
  if (!isValidDate(input.date)) return { ok: false, error: 'invalid-date' };
  if (!ATTENDANCE_STATUSES.includes(input.status)) return { ok: false, error: 'invalid-status' };
  const slot = slots.find((s) => s.id === input.slotId);
  if (!slot) return { ok: false, error: 'slot-not-found' };

  if (courseOrCourses) {
    const course = Array.isArray(courseOrCourses)
      ? courseOrCourses.find((c) => c.id === slot.courseId)
      : 'id' in courseOrCourses && courseOrCourses.id === slot.courseId
        ? courseOrCourses
        : undefined;
    if (course && !isAttendanceTracked(course)) {
      return { ok: false, error: 'not-tracked' };
    }
  }

  if (!slotHasSessionOn(slot, input.date)) return { ok: false, error: 'not-a-session' };
  if (!canMarkSession({ date: input.date, start: slot.start }, now, input.status)) {
    return { ok: false, error: 'future-session' };
  }

  const idx = attendances.findIndex((a) => a.slotId === input.slotId && a.date === input.date);
  const prev = idx >= 0 ? attendances[idx] : undefined;
  const rawNote = input.note !== undefined ? input.note : prev?.note;
  const trimmedNote = rawNote?.trim();
  const note = trimmedNote ? trimmedNote : undefined;
  const record: Attendance = { slotId: input.slotId, date: input.date, status: input.status };
  if (note !== undefined) record.note = note;

  const next = attendances.slice();
  if (idx >= 0) next[idx] = record;
  else next.push(record);
  return { ok: true, attendances: next };
}

/** İşareti kaldırır (oturum yeniden "bekliyor"a döner). Her zaman izinlidir. */
export function clearAttendance(
  attendances: readonly Attendance[],
  slotId: string,
  date: ISODate,
): Attendance[] {
  return attendances.filter((a) => !(a.slotId === slotId && a.date === date));
}

/** Karşılığında üretilebilir oturum olmayan (slot silinmiş / dönem dışı) kayıtlar. */
export function findOrphanAttendances(
  attendances: readonly Attendance[],
  slots: readonly Slot[],
): Attendance[] {
  const byId = new Map(slots.map((s) => [s.id, s]));
  return attendances.filter((a) => {
    const slot = byId.get(a.slotId);
    return !slot || !slotHasSessionOn(slot, a.date);
  });
}

// ---------------------------------------------------------------------------
// Özet
// ---------------------------------------------------------------------------

function attendanceMap(attendances: readonly Attendance[]): Map<string, Attendance> {
  const m = new Map<string, Attendance>();
  for (const a of attendances) m.set(sessionKey(a.slotId, a.date), a);
  return m;
}

/**
 * Bir dersin BAŞLAMIŞ tüm oturumları (yeniden → eskiye), durumlarıyla.
 * Slotsuz ders → boş.
 */
export function listCourseSessions(
  courseId: string,
  slots: readonly Slot[],
  attendances: readonly Attendance[],
  now: LocalNow,
): CourseSessionRow[] {
  const courseSlots = slots.filter(
    (s) => s.courseId === courseId && isValidDate(s.validFrom) && isValidDate(s.validTo),
  );
  if (courseSlots.length === 0) return [];
  const earliest = courseSlots.reduce((m, s) => (s.validFrom < m ? s.validFrom : m), courseSlots[0].validFrom);
  if (earliest > now.date) return [];

  const map = attendanceMap(attendances);
  const rows: CourseSessionRow[] = [];
  for (const session of generateSessions(courseSlots, earliest, now.date)) {
    if (!hasSessionStarted(session, now)) continue;
    const rec = map.get(session.key);
    const status: SessionStatus = rec
      ? rec.status
      : hasSessionEnded(session, now)
        ? 'pending'
        : 'inProgress';
    rows.push({ session, status, note: rec?.note });
  }
  return rows.reverse();
}

/** n: bu oturumun ağırlığı (slot.lessonCount ?? 1) */
function bump(c: AttendanceCounts, status: SessionStatus, n = 1): void {
  if (status === 'inProgress') return;
  c[status] += n;
}

const calcAttendancePercent = (absent: number, evaluated: number): number =>
  evaluated > 0
    ? Math.floor(((evaluated - absent) / evaluated) * 1000 + 1e-9) / 10
    : 100;

const calcAbsencePercent = (absent: number, evaluated: number): number =>
  evaluated > 0
    ? Math.round((100 - calcAttendancePercent(absent, evaluated)) * 10) / 10
    : 0;

export function summarizeCourse(
  course: Pick<Course, 'id'> &
    Partial<Pick<Course, 'absenceLimit' | 'absenceLimitMode' | 'kindLimits' | 'trackAttendance'>>,
  slots: readonly Slot[],
  attendances: readonly Attendance[],
  now: LocalNow,
): CourseAbsenceSummary {
  if (!isAttendanceTracked(course)) {
    const byKind = Object.fromEntries(
      SLOT_KINDS.map((k) => [
        k,
        {
          attended: 0,
          absent: 0,
          excused: 0,
          cancelled: 0,
          pending: 0,
          totalActiveSessions: 0,
          pastActiveSessions: 0,
          pastEvaluatedSessions: 0,
          absencePercent: 0,
          attendancePercent: 100,
          kindLimit: undefined,
          effectiveLimitCount: undefined,
          limitStatus: 'none' as const,
        },
      ]),
    ) as Record<SlotKind, KindBreakdown>;

    return {
      courseId: course.id,
      tracked: false,
      attended: 0,
      absent: 0,
      excused: 0,
      cancelled: 0,
      pending: 0,
      limit: undefined,
      remaining: undefined,
      limitStatus: 'none',
      byKind,
      absenceLimitMode: course.absenceLimitMode ?? 'count',
      totalActiveSessions: 0,
      pastActiveSessions: 0,
      pastEvaluatedSessions: 0,
      absencePercent: 0,
      attendancePercent: 100,
      effectiveLimitCount: undefined,
      kindLimitBreaches: [],
      kindLimitWarnings: [],
    };
  }

  const courseSlots = slots.filter(
    (s) => s.courseId === course.id && isValidDate(s.validFrom) && isValidDate(s.validTo),
  );
  const map = attendanceMap(attendances);

  // Dönem içindeki toplam planlanan ve iptal/mazeret edilmemiş oturum sayıları
  const kindActiveSessions: Record<SlotKind, number> = Object.fromEntries(
    SLOT_KINDS.map((k) => [k, 0]),
  ) as Record<SlotKind, number>;

  // slotId → lessonCount hızlı erişimi
  const slotWeight = new Map<string, number>(
    courseSlots.map((s) => [s.id, Math.max(1, Math.round(s.lessonCount ?? 1))]),
  );

  for (const s of courseSlots) {
    const w = slotWeight.get(s.id) ?? 1;
    const periodSessions = generateSlotSessions(s, s.validFrom, s.validTo);
    for (const sess of periodSessions) {
      const status = map.get(sess.key)?.status;
      if (status === 'cancelled' || status === 'excused') {
        // İptal edilen ve mazeretli oturumlar değerlendirilen toplam saatten düşer
        continue;
      }
      kindActiveSessions[s.kind] += w;
    }
  }

  const totalActiveSessions = Object.values(kindActiveSessions).reduce((a, b) => a + b, 0);

  // Başlamış oturumlardan devamsızlık ve durum sayıları (ağırlıklı)
  const total = emptyCounts();
  const kindCounts = Object.fromEntries(SLOT_KINDS.map((k) => [k, emptyCounts()])) as Record<
    SlotKind,
    AttendanceCounts
  >;
  for (const row of listCourseSessions(course.id, slots, attendances, now)) {
    const w = slotWeight.get(row.session.slotId) ?? 1;
    bump(total, row.status, w);
    bump(kindCounts[row.session.kind], row.status, w);
  }

  // Geçmiş geçerli (iptal hariç) aktif oturum sayısı (ağırlıklı)
  const pastActiveSessions = total.attended + total.absent + total.excused + total.pending;
  // Katılımın değerlendirildiği oturum sayısı (mazeretli oturumlar düşer)
  const pastEvaluatedSessions = Math.max(0, pastActiveSessions - total.excused);

  // Tür kırılımı
  const byKind = {} as Record<SlotKind, KindBreakdown>;
  const kindLimitBreaches: SlotKind[] = [];
  const kindLimitWarnings: SlotKind[] = [];

  for (const k of SLOT_KINDS) {
    const counts = kindCounts[k];
    const active = kindActiveSessions[k];
    const kindPastActive = counts.attended + counts.absent + counts.excused + counts.pending;
    const kindPastEvaluated = Math.max(0, kindPastActive - counts.excused);
    const absencePercent = calcAbsencePercent(counts.absent, kindPastEvaluated);
    const attendancePercent = calcAttendancePercent(counts.absent, kindPastEvaluated);

    const kindLimit = course.kindLimits?.[k];
    let effectiveLimitCount: number | undefined;
    let limitStatus: LimitStatus = 'none';

    if (kindLimit !== undefined) {
      if (active === 0) {
        effectiveLimitCount = undefined;
        limitStatus = 'none';
      } else {
        if (kindLimit.mode === 'percent') {
          // kindLimit.limit zorunlu minimum katılım yüzdesidir (%R devam zorunlu)
          const minRequiredAttended = Math.ceil((active * kindLimit.limit) / 100);
          effectiveLimitCount = Math.max(0, active - minRequiredAttended);
        } else {
          effectiveLimitCount = kindLimit.limit;
        }

        if (counts.absent > effectiveLimitCount) {
          limitStatus = 'over';
          kindLimitBreaches.push(k);
        } else if (counts.absent === effectiveLimitCount) {
          limitStatus = 'atLimit';
          kindLimitWarnings.push(k);
        } else {
          limitStatus = 'ok';
        }
      }
    }

    byKind[k] = {
      ...counts,
      totalActiveSessions: active,
      pastActiveSessions: kindPastActive,
      pastEvaluatedSessions: kindPastEvaluated,
      absencePercent,
      attendancePercent,
      kindLimit,
      effectiveLimitCount,
      limitStatus,
    };
  }

  // Genel ders limiti hesabı
  const absenceLimitMode: LimitMode = course.absenceLimitMode ?? 'count';
  const limit = course.absenceLimit;
  const hasLimit = typeof limit === 'number' && Number.isFinite(limit);

  let effectiveLimitCount: number | undefined;
  let limitStatus: LimitStatus = 'none';

  if (hasLimit) {
    if (absenceLimitMode === 'percent') {
      if (totalActiveSessions === 0) {
        effectiveLimitCount = undefined;
        limitStatus = 'none';
      } else {
        // limit zorunlu minimum katılım yüzdesidir (ör. %80 veya %60 devam zorunlu)
        const minRequiredAttended = Math.ceil((totalActiveSessions * limit) / 100);
        effectiveLimitCount = Math.max(0, totalActiveSessions - minRequiredAttended);
        limitStatus =
          total.absent > effectiveLimitCount
            ? 'over'
            : total.absent === effectiveLimitCount
              ? 'atLimit'
              : 'ok';
      }
    } else {
      // mode === 'count'
      effectiveLimitCount = limit;
      if (totalActiveSessions === 0 && total.absent === 0) {
        limitStatus = 'none';
      } else {
        limitStatus =
          total.absent > effectiveLimitCount
            ? 'over'
            : total.absent === effectiveLimitCount
              ? 'atLimit'
              : 'ok';
      }
    }
  }

  const remaining =
    effectiveLimitCount !== undefined && limitStatus !== 'none'
      ? Math.max(0, effectiveLimitCount - total.absent)
      : undefined;

  const absencePercent = calcAbsencePercent(total.absent, pastEvaluatedSessions);
  const attendancePercent = calcAttendancePercent(total.absent, pastEvaluatedSessions);

  return {
    courseId: course.id,
    tracked: true,
    ...total,
    limit: hasLimit ? limit : undefined,
    remaining,
    limitStatus,
    byKind,
    absenceLimitMode,
    totalActiveSessions,
    pastActiveSessions,
    pastEvaluatedSessions,
    absencePercent,
    attendancePercent,
    effectiveLimitCount,
    kindLimitBreaches,
    kindLimitWarnings,
  };
}

/** Her ders için bir özet (courses sırasıyla). Kabul kriteri 1: ders başına TEK satır. */
export function summarizeAllCourses(
  courses: readonly Course[],
  slots: readonly Slot[],
  attendances: readonly Attendance[],
  now: LocalNow,
): CourseAbsenceSummary[] {
  return courses.map((c) => summarizeCourse(c, slots, attendances, now));
}

/** İşaretlenmemiş (bitmiş) oturumlar; yeniden → eskiye. courseId verilirse yalnızca o ders. Takipsiz dersler dışlanır. */
export function listPendingSessions(
  courses: readonly Course[],
  slots: readonly Slot[],
  attendances: readonly Attendance[],
  now: LocalNow,
  courseId?: string,
): CourseSessionRow[] {
  let targetIds: string[];
  if (courseId) {
    const course = courses.find((c) => c.id === courseId);
    if (course && !isAttendanceTracked(course)) {
      return [];
    }
    targetIds = [courseId];
  } else {
    targetIds = courses.filter(isAttendanceTracked).map((c) => c.id);
  }

  return targetIds
    .flatMap((id) => listCourseSessions(id, slots, attendances, now))
    .filter((r) => r.status === 'pending')
    .sort(
      (a, b) =>
        b.session.date.localeCompare(a.session.date) ||
        b.session.start.localeCompare(a.session.start) ||
        a.session.slotId.localeCompare(b.session.slotId),
    );
}

/**
 * Dönem ortasında başlayan kullanıcılar için geçmişteki tüm işaretsiz (pending)
 * oturumları tek seferde verilen duruma (varsayılan 'attended') getirir.
 * courseId verilirse yalnızca o dersin bekleyen oturumlarını işaretler.
 * Takipsiz dersler dışlanır (tüm dersler modunda ve ders belirtildiğinde).
 */
export function markAllPastPending(
  attendances: readonly Attendance[],
  slots: readonly Slot[],
  now: LocalNow,
  status: AttendanceStatus = 'attended',
  courseIdOrCourses?: string | readonly Course[],
  courses?: readonly Course[],
): Attendance[] {
  let targetCourseId: string | undefined;
  let courseList: readonly Course[] | undefined;

  if (typeof courseIdOrCourses === 'string') {
    targetCourseId = courseIdOrCourses;
    courseList = courses;
  } else if (Array.isArray(courseIdOrCourses)) {
    targetCourseId = undefined;
    courseList = courseIdOrCourses;
  } else {
    courseList = courses;
  }

  let courseIds: string[];
  if (targetCourseId) {
    if (courseList) {
      const c = courseList.find((x) => x.id === targetCourseId);
      if (c && !isAttendanceTracked(c)) return attendances.slice();
    }
    courseIds = [targetCourseId];
  } else if (courseList) {
    courseIds = courseList.filter(isAttendanceTracked).map((c) => c.id);
  } else {
    courseIds = Array.from(new Set(slots.map((s) => s.courseId)));
  }

  const pendingRows = courseIds.flatMap((id) =>
    listCourseSessions(id, slots, attendances, now).filter((r) => r.status === 'pending'),
  );
  if (pendingRows.length === 0) return attendances.slice();

  const newRecords: Attendance[] = pendingRows.map((r) => ({
    slotId: r.session.slotId,
    date: r.session.date,
    status,
  }));

  return [...attendances, ...newRecords];
}

/**
 * Bugün ekranı için: bugünün oturumları + işaret durumu (başlamamışlar status = undefined).
 * Başlamamış ancak önceden 'cancelled' işaretlenmiş olanlar 'cancelled' döner.
 * Takipsiz dersler için status dönmeye devam eder ve tracked: false atanır.
 */
export function listSessionsOn(
  date: ISODate,
  slots: readonly Slot[],
  attendances: readonly Attendance[],
  now: LocalNow,
  courses?: readonly Course[],
): TodaySessionRow[] {
  const map = attendanceMap(attendances);
  const courseMap = courses ? new Map(courses.map((c) => [c.id, c])) : undefined;

  return generateSessions(slots, date, date)
    .map((session) => {
      const course = courseMap?.get(session.courseId);
      const tracked = isAttendanceTracked(course);
      const rec = map.get(session.key);

      if (!hasSessionStarted(session, now)) {
        if (rec && rec.status === 'cancelled') {
          return { session, status: 'cancelled' as const, note: rec.note, tracked };
        }
        return { session, status: 'upcoming' as const, note: rec?.note, tracked };
      }
      const status: SessionStatus = rec
        ? rec.status
        : hasSessionEnded(session, now)
          ? 'pending'
          : 'inProgress';
      return { session, status, note: rec?.note, tracked };
    });
}

/**
 * Ekran metni (SPEC §1.4 & Syllabus gereksinimi):
 *  - takipsiz: "${ders}: devamsızlık takibi yok"
 *  - limit yoksa: "Matematik: 3 devamsızlık"
 *  - count modu: "Matematik: 3 / 6 devamsızlık"
 *  - percent modu: "Matematik: %25 / %50 devamsızlık · 3 / 6 ders"
 */
export function formatAbsenceSummary(
  courseNameOrSummary: string | CourseAbsenceSummary,
  maybeSummary?: CourseAbsenceSummary,
): string {
  const s = typeof courseNameOrSummary === 'string' ? maybeSummary! : courseNameOrSummary;
  const courseName =
    typeof courseNameOrSummary === 'string'
      ? courseNameOrSummary
      : ((s as { courseName?: string }).courseName ?? s.courseId);

  if (s && (s as Partial<CourseAbsenceSummary>).tracked === false) {
    return `${courseName}: devamsızlık takibi yok`;
  }

  if (s.limit === undefined) {
    return `${courseName}: ${s.absent} devamsızlık`;
  }

  if (s.absenceLimitMode === 'percent') {
    if (s.totalActiveSessions === 0 || s.effectiveLimitCount === undefined) {
      return `${courseName}: ${s.absent} devamsızlık (en az %${s.limit} katılım zorunlu)`;
    }
    const eff = s.effectiveLimitCount;
    return `${courseName}: ${s.absent} / ${eff} devamsızlık · %${s.attendancePercent} katılım (en az %${s.limit} zorunlu)`;
  }

  return `${courseName}: ${s.absent} / ${s.limit} devamsızlık`;
}
