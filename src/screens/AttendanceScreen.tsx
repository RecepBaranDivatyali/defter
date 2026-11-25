import React, { useEffect, useState } from 'react';
import { usePlannerStore } from '../state';
import { STRINGS } from '../strings';
import {
  weekdayOf,
  WEEKDAY_SHORT_TR,
  summarizeAllCourses,
  formatAbsenceSummary,
  listCourseSessions,
  listPendingSessions,
} from '../domain';
import { useLocalNow } from '../hooks';
import type {
  CourseSessionRow,
  CourseAbsenceSummary,
  AttendanceStatus,
  SessionStatus,
  SlotKind,
} from '../domain';
import {
  Stamp,
  Tally,
  AttendanceSegment,
  EmptyState,
} from '../components';

const KIND_NAMES: Record<SlotKind, string> = {
  lecture: STRINGS.attendance.byKindLecture,
  recitation: STRINGS.attendance.byKindRecitation,
  lab: STRINGS.attendance.byKindLab,
  other: STRINGS.attendance.byKindOther,
};

export const AttendanceScreen: React.FC = () => {
  const courses = usePlannerStore((state) => state.courses);
  const slots = usePlannerStore((state) => state.slots);
  const attendances = usePlannerStore((state) => state.attendances);

  const recordAttendance = usePlannerStore((state) => state.recordAttendance);
  const removeAttendance = usePlannerStore((state) => state.removeAttendance);
  const markAllPast = usePlannerStore((state) => state.markAllPast);
  const setActiveTab = usePlannerStore((state) => state.setActiveTab);
  const selectedCourseIdForAttendance = usePlannerStore(
    (state) => state.selectedCourseIdForAttendance
  );
  const setSelectedCourseIdForAttendance = usePlannerStore(
    (state) => state.setSelectedCourseIdForAttendance
  );

  const now = useLocalNow();

  // Açık ders kartları (accordion) - varsayılan olarak kapalı; widget derin bağlantısı varsa açılır
  const [expandedCourseIds, setExpandedCourseIds] = useState<Set<string>>(() =>
    selectedCourseIdForAttendance ? new Set([selectedCourseIdForAttendance]) : new Set()
  );

  useEffect(() => {
    if (!selectedCourseIdForAttendance) return;
    const targetId = selectedCourseIdForAttendance;
    const frame = window.requestAnimationFrame(() => {
      setExpandedCourseIds((prev) => {
        if (prev.has(targetId)) return prev;
        const next = new Set(prev);
        next.add(targetId);
        return next;
      });
      setSelectedCourseIdForAttendance(null);
      document
        .getElementById(`attendance-course-${targetId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedCourseIdForAttendance, setSelectedCourseIdForAttendance]);

  const toggleCourseExpand = (courseId: string) => {
    setExpandedCourseIds((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) {
        next.delete(courseId);
      } else {
        next.add(courseId);
      }
      return next;
    });
  };

  // Mazeret / İptal notu düzenleme durumları
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteInputValue, setNoteInputValue] = useState<string>('');

  const handleStartEditNote = (sessionKey: string, currentNote?: string) => {
    setEditingNoteKey(sessionKey);
    setNoteInputValue(currentNote || '');
  };

  const handleSaveNote = (
    slotId: string,
    date: string,
    currentStatus: SessionStatus
  ) => {
    const status: AttendanceStatus =
      currentStatus === 'attended' ||
      currentStatus === 'absent' ||
      currentStatus === 'excused' ||
      currentStatus === 'cancelled'
        ? currentStatus
        : 'excused';

    recordAttendance(slotId, date, status, noteInputValue.trim());
    setEditingNoteKey(null);
    setNoteInputValue('');
  };

  const handleCancelNote = () => {
    setEditingNoteKey(null);
    setNoteInputValue('');
  };

  // 1. Tüm derslerin devamsızlık özetleri (Yüzdelik ve NA kuralları dahil)
  const summaries: CourseAbsenceSummary[] = summarizeAllCourses(
    courses,
    slots,
    attendances,
    now
  );

  // Takip edilen dersler önce, devamsızlık takibi olmayan dersler listenin sonuna
  const sortedSummaries = [...summaries].sort((a, b) => {
    if (a.tracked === b.tracked) return 0;
    return a.tracked ? -1 : 1;
  });

  // 2. Genel işaretlenmemiş oturumlar
  const allPendingSessions = listPendingSessions(courses, slots, attendances, now);

  const coursesById = new Map(courses.map((c) => [c.id, c]));

  if (courses.length === 0) {
    return (
      <div className="container" style={{ paddingBlock: 'var(--sp-6)' }}>
        <h1 style={{ marginBottom: 'var(--sp-6)' }}>{STRINGS.attendance.title}</h1>
        <EmptyState
          title={STRINGS.attendance.emptyTitle}
          text={STRINGS.attendance.emptyHint}
          actionLabel={STRINGS.attendance.goToCourses}
          onAction={() => setActiveTab('courses')}
        />
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingBlock: 'var(--sp-6)' }}>
      {/* Başlık */}
      <div style={{ marginBottom: 'var(--sp-6)' }}>
        <h1 style={{ margin: 0 }}>{STRINGS.attendance.title}</h1>
        <p className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
          {STRINGS.attendance.subtitle}
        </p>
      </div>

      {/* İşaretlenmemiş geçmiş oturumlar genel uyarısı */}
      {allPendingSessions.length > 0 && (
        <section
          style={{
            marginBottom: 'var(--sp-6)',
            padding: 'var(--sp-3) var(--sp-4)',
            backgroundColor: 'var(--amber-tint)',
            borderLeft: '4px solid var(--amber)',
            borderRadius: 'var(--radius-1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-3)',
          }}
        >
          <div>
            <strong className="t-warn" style={{ fontSize: 'var(--fs-2)' }}>
              {STRINGS.attendance.pendingWarningNotice(allPendingSessions.length)}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={() => markAllPast('attended')}
            style={{
              borderColor: 'var(--amber)',
              color: 'var(--amber)',
              backgroundColor: 'var(--surface)',
            }}
          >
            {STRINGS.attendance.markAllPastAttended}
          </button>
        </section>
      )}

      {/* Ders Devamsızlık Satırları */}
      <div className="stack" style={{ gap: 'var(--sp-6)' }}>
        {sortedSummaries.map((summary) => {
          const course = coursesById.get(summary.courseId);
          if (!course) return null;

          const absenceSentence = formatAbsenceSummary(course.name, summary);

          // Takipsiz derste sayaç/limit/uyarı/oturum geçmişi yok; kartta sade 'Devamsızlık takibi yok' satırı
          if (!summary.tracked) {
            return (
              <div
                key={course.id}
                id={`attendance-course-${course.id}`}
                style={{
                  border: 'var(--bw) solid var(--rule-strong)',
                  backgroundColor: 'var(--surface)',
                  borderRadius: 'var(--radius-1)',
                  overflow: 'hidden',
                }}
              >
                <div
                  className="ledger__row"
                  style={{
                    backgroundColor: 'var(--paper)',
                  }}
                  aria-label={absenceSentence}
                >
                  {/* Marjin: Sayaç rakamı yok, sadece ders pigmenti şeridi */}
                  <div
                    className="ledger__margin"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <span
                      style={{
                        width: '4px',
                        height: '1.25rem',
                        backgroundColor: course.color,
                        display: 'inline-block',
                      }}
                    />
                  </div>

                  {/* Gövde: Sade Devamsızlık takibi yok satırı */}
                  <div
                    className="ledger__body"
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 'var(--sp-2)',
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontFamily: 'var(--font-serif)',
                          fontWeight: 700,
                          fontSize: 'var(--fs-3)',
                        }}
                      >
                        {absenceSentence}
                      </span>
                    </div>

                    <span
                      className="caption"
                      style={{
                        backgroundColor: 'var(--sunken)',
                        padding: '1px var(--sp-2)',
                        borderRadius: 'var(--radius-1)',
                        border: 'var(--bw) solid var(--rule)',
                        color: 'var(--ink-2)',
                      }}
                    >
                      {STRINGS.attendance.noTrackingNote}
                    </span>
                  </div>
                </div>
              </div>
            );
          }

          const isExpanded = expandedCourseIds.has(course.id);
          const sessions = listCourseSessions(course.id, slots, attendances, now);
          const pendingSessionCount = sessions.filter((r) => r.status === 'pending').length;

          // NA Kuralı ihlalleri ('over' - zorunlu katılımın altına düşenler)
          const breachNames = summary.kindLimitBreaches
            .filter((k) => (summary.byKind[k]?.totalActiveSessions ?? 0) > 0)
            .map((k) => KIND_NAMES[k] || k);

          // NA Kuralı sınırda uyarıları ('atLimit' - şartı sağlayan ama kalan hakkı 0 olanlar)
          const warningNames = (summary.kindLimitWarnings || [])
            .filter((k) => (summary.byKind[k]?.totalActiveSessions ?? 0) > 0)
            .map((k) => KIND_NAMES[k] || k);

          // Tür bazında detay metinleri
          const kindBreakdowns: {
            kind: SlotKind;
            label: string;
            text: string;
            warningBadge?: { text: string; color: 'red' | 'amber' };
          }[] = [];

          // Bir derste yalnızca tek bir oturum türü varsa (ör. sadece lecture - İngilizce veya Programlama gibi):
          // Alt satırdaki Ders: ... tekrarı HİÇ GÖSTERİLMESİN (kindsWithSessions.length <= 1 ise kindBreakdowns boş bırakılsın).
          // Yalnızca 2 veya daha fazla farklı tür varsa (ör. Ders + Recitation veya Ders + Lab) tür dökümü gösterilsin!
          const courseSlots = slots.filter((s) => s.courseId === course.id);
          const kindsFromSlots = new Set(courseSlots.map((s) => s.kind));
          const allKinds: SlotKind[] = ['lecture', 'recitation', 'lab', 'other'];
          const kindsWithSessions = allKinds.filter(
            (k) =>
              kindsFromSlots.has(k) ||
              summary.byKind[k].totalActiveSessions > 0 ||
              summary.byKind[k].absent > 0 ||
              summary.byKind[k].kindLimit
          );

          if (kindsWithSessions.length > 1) {
            for (const k of allKinds) {
              const b = summary.byKind[k];
              if (b.totalActiveSessions > 0 || b.absent > 0 || b.kindLimit) {
                const kindName = KIND_NAMES[k];

                let text = '';
                if (b.totalActiveSessions > 0) {
                  if (b.kindLimit && b.kindLimit.mode === 'percent') {
                    const eff = b.effectiveLimitCount ?? 0;
                    text = STRINGS.attendance.kindBreakdownPercent(
                      kindName,
                      b.absent,
                      b.attendancePercent,
                      eff
                    );
                  } else if (b.kindLimit && b.kindLimit.mode === 'count') {
                    text = STRINGS.attendance.kindBreakdownCount(
                      kindName,
                      b.absent,
                      b.kindLimit.limit,
                      b.pastEvaluatedSessions
                    );
                  } else {
                    text = STRINGS.attendance.kindBreakdownUnlimited(
                      kindName,
                      b.absent,
                      b.attendancePercent
                    );
                  }
                } else {
                  if (b.kindLimit && b.kindLimit.mode === 'percent') {
                    text = STRINGS.attendance.kindBreakdownNoSessionsPercent(
                      kindName,
                      b.kindLimit.limit
                    );
                  } else if (b.kindLimit && b.kindLimit.mode === 'count') {
                    text = STRINGS.attendance.kindBreakdownNoSessionsCount(
                      kindName,
                      b.kindLimit.limit
                    );
                  } else {
                    text = STRINGS.attendance.kindBreakdownNoSessions(kindName);
                  }
                }

                let warningBadge: { text: string; color: 'red' | 'amber' } | undefined;
                if (b.totalActiveSessions > 0) {
                  if (b.limitStatus === 'over') {
                    warningBadge = { text: STRINGS.attendance.kindLimitBreachBadge, color: 'red' };
                  } else if (b.limitStatus === 'atLimit') {
                    warningBadge = { text: STRINGS.attendance.kindLimitWarningBadge, color: 'amber' };
                  }
                }

                kindBreakdowns.push({
                  kind: k,
                  label: kindName,
                  text,
                  warningBadge,
                });
              }
            }
          }

          const effectiveLimit =
            summary.absenceLimitMode === 'percent' && summary.totalActiveSessions === 0
              ? undefined
              : summary.effectiveLimitCount;

          const isAtLimit =
            summary.totalActiveSessions > 0 && summary.limitStatus === 'atLimit';
          const isOverLimit =
            summary.totalActiveSessions > 0 && summary.limitStatus === 'over';

          const getSmartStatusBadge = () => {
            const hasKindLimits = allKinds.some((k) => Boolean(summary.byKind[k]?.kindLimit));

            if (effectiveLimit !== undefined && summary.totalActiveSessions > 0) {
              if (isOverLimit) {
                return {
                  text: 'Devamsızlık Sınırı Aşıldı!',
                  bg: '#F6E3DF',
                  color: '#B5452F',
                  border: '#E8A395',
                };
              }
              if (breachNames.length > 0) {
                return {
                  text: `NA Kuralı Aşıldı (${breachNames.join(', ')})`,
                  bg: '#F6E3DF',
                  color: '#B5452F',
                  border: '#E8A395',
                };
              }
              if (isAtLimit || summary.remaining === 0) {
                return {
                  text: 'Sınırda: Devamsızlık Hakkı Doldu (0 hak kaldı)',
                  bg: '#F6E3DF',
                  color: '#B5452F',
                  border: '#E8A395',
                };
              }
              if (warningNames.length > 0) {
                return {
                  text: `Sınırda: ${warningNames.join(', ')} hakkı doldu`,
                  bg: '#F8EDD8',
                  color: '#B97708',
                  border: '#E5C78A',
                };
              }
              if (summary.remaining === 1) {
                return {
                  text: 'Dikkat: Son 1 devamsızlık hakkı kaldı!',
                  bg: '#F8EDD8',
                  color: '#B97708',
                  border: '#E5C78A',
                };
              }
              if (summary.remaining === 2) {
                return {
                  text: 'Uyarı: 2 devamsızlık hakkı kaldı',
                  bg: '#F8EDD8',
                  color: '#B97708',
                  border: '#E5C78A',
                };
              }
              if (summary.absent === 0) {
                return {
                  text: `Mükemmel Devam (${effectiveLimit} hak mevcut)`,
                  bg: '#DFECE5',
                  color: '#2E6F4E',
                  border: '#93C4AB',
                };
              }
              return {
                text: `Güvenli Bölge (${summary.remaining} hak kaldı · En fazla ${effectiveLimit})`,
                bg: '#DFECE5',
                color: '#2E6F4E',
                border: '#93C4AB',
              };
            }

            if (hasKindLimits) {
              if (breachNames.length > 0) {
                return {
                  text: `NA Kuralı Aşıldı (${breachNames.join(', ')})`,
                  bg: '#F6E3DF',
                  color: '#B5452F',
                  border: '#E8A395',
                };
              }
              if (warningNames.length > 0) {
                return {
                  text: `Sınırda: ${warningNames.join(', ')} hakkı doldu`,
                  bg: '#F8EDD8',
                  color: '#B97708',
                  border: '#E5C78A',
                };
              }
              const kindRemainings = allKinds
                .map((k) => summary.byKind[k])
                .filter(
                  (b) =>
                    Boolean(b.kindLimit) &&
                    b.totalActiveSessions > 0 &&
                    b.effectiveLimitCount !== undefined
                )
                .map((b) => Math.max(0, b.effectiveLimitCount! - b.absent));
              const minRem =
                kindRemainings.length > 0 ? Math.min(...kindRemainings) : undefined;

              if (minRem !== undefined && minRem <= 1) {
                return {
                  text: 'Dikkat: Tür bazında son 1 hak kaldı!',
                  bg: '#F8EDD8',
                  color: '#B97708',
                  border: '#E5C78A',
                };
              }
              if (minRem === 2) {
                return {
                  text: 'Uyarı: Tür bazında 2 hak kaldı',
                  bg: '#F8EDD8',
                  color: '#B97708',
                  border: '#E5C78A',
                };
              }
              if (summary.absent === 0) {
                return {
                  text: 'Mükemmel Devam (Tür Bazlı NA Kuralı)',
                  bg: '#DFECE5',
                  color: '#2E6F4E',
                  border: '#93C4AB',
                };
              }
              if (minRem !== undefined) {
                return {
                  text: `Güvenli Bölge (Tür bazında en az ${minRem} hak kaldı)`,
                  bg: '#DFECE5',
                  color: '#2E6F4E',
                  border: '#93C4AB',
                };
              }
              return {
                text: 'Tür Bazlı NA Kuralı Aktif',
                bg: '#DFECE5',
                color: '#2E6F4E',
                border: '#93C4AB',
              };
            }

            if (summary.absent === 0) {
              return {
                text: 'Mükemmel Devam (0 devamsızlık)',
                bg: '#DFECE5',
                color: '#2E6F4E',
                border: '#93C4AB',
              };
            }
            return {
              text: `${summary.absent} devamsızlık (Limit belirlenmedi)`,
              bg: 'var(--sunken)',
              color: 'var(--ink-2)',
              border: 'var(--rule)',
            };
          };

          const smartBadge = getSmartStatusBadge();

          return (
            <div
              key={course.id}
              id={`attendance-course-${course.id}`}
              style={{
                border: 'var(--bw) solid var(--rule-strong)',
                backgroundColor: 'var(--surface)',
                borderRadius: 'var(--radius-1)',
                overflow: 'hidden',
              }}
            >
              {/* Özet Başlık Satırı (.ledger biçiminde marjinli) */}
              <div
                className="ledger__row"
                style={{
                  cursor: 'pointer',
                  backgroundColor: 'var(--paper)',
                  borderBottom: isExpanded
                    ? 'var(--bw) solid var(--rule-strong)'
                    : 'none',
                }}
                onClick={() => toggleCourseExpand(course.id)}
                aria-expanded={isExpanded}
                aria-label={absenceSentence}
              >
                {/* Marjin: Büyük .figure sayaç + ders pigmenti şeridi */}
                <div
                  className="ledger__margin"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 'var(--sp-2)',
                  }}
                >
                  <span
                    style={{
                      width: '4px',
                      height: '1.75rem',
                      backgroundColor: course.color,
                      display: 'inline-block',
                    }}
                  />
                  <span className="figure">{summary.absent}</span>
                </div>

                {/* Gövde: Cümle, Çetele/Hücreler, Yüzdeler, Kırılım */}
                <div
                  className="ledger__body"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--sp-1)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 'var(--sp-2)',
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontFamily: 'var(--font-serif)',
                          fontWeight: 700,
                          fontSize: 'var(--fs-3)',
                        }}
                      >
                        {absenceSentence}
                      </span>
                    </div>

                    {/* Sağ Taraf: İşaretlenmemiş uyarısı ve Aç/Kapa ok */}
                    <div className="cluster" style={{ gap: 'var(--sp-3)' }}>
                      {pendingSessionCount > 0 && (
                        <span className="caption t-warn" style={{ fontWeight: 600 }}>
                          {STRINGS.attendance.unmarkedSessionsLink(pendingSessionCount)}
                        </span>
                      )}
                      <span className="caption faint mono">
                        {isExpanded ? STRINGS.attendance.historyClose : STRINGS.attendance.historyOpen}
                      </span>
                    </div>
                  </div>

                  {/* Limit uyarısı / Çetele / Hücre Şeridi (effectiveLimitCount kullanılır) */}
                  <div className="cluster" style={{ gap: 'var(--sp-3)', alignItems: 'center' }}>
                    <Tally count={summary.absent} limit={effectiveLimit} />

                    {smartBadge && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          backgroundColor: smartBadge.bg,
                          color: smartBadge.color,
                          border: `1px solid ${smartBadge.border}`,
                          fontSize: 'var(--fs-1)',
                          fontWeight: 700,
                          lineHeight: 1.3,
                        }}
                      >
                        {smartBadge.text}
                      </span>
                    )}
                  </div>

                  {/* Canlı Sade Katılım Bilgisi */}
                  <div className="caption faint">
                    {summary.pastEvaluatedSessions === 0
                      ? STRINGS.attendance.noEvaluatedSessions
                      : STRINGS.attendance.evaluatedAttendanceInfo(summary.attendancePercent)}
                  </div>

                  {/* Varsa NA Kuralı İhlal Uyarısı ('over') */}
                  {breachNames.length > 0 && (
                    <div
                      style={{
                        backgroundColor: 'var(--red-tint)',
                        borderLeft: '3px solid var(--red)',
                        padding: '2px var(--sp-2)',
                        borderRadius: 'var(--radius-1)',
                        fontSize: 'var(--fs-1)',
                        fontWeight: 600,
                        color: 'var(--red)',
                        marginTop: '2px',
                        alignSelf: 'flex-start',
                      }}
                    >
                      {STRINGS.attendance.naRuleBreachNotice(breachNames)}
                    </div>
                  )}

                  {/* Varsa NA Kuralı Sınırda Uyarısı ('atLimit') */}
                  {warningNames.length > 0 && (
                    <div
                      style={{
                        backgroundColor: 'var(--amber-tint)',
                        borderLeft: '3px solid var(--amber)',
                        padding: '2px var(--sp-2)',
                        borderRadius: 'var(--radius-1)',
                        fontSize: 'var(--fs-1)',
                        fontWeight: 600,
                        color: 'var(--amber)',
                        marginTop: '2px',
                        alignSelf: 'flex-start',
                      }}
                    >
                      {STRINGS.attendance.naRuleWarningNotice(warningNames)}
                    </div>
                  )}

                  {/* Bilgi amaçlı tür kırılımı ve NA limit durumları */}
                  {kindBreakdowns.length > 0 && (
                    <div
                      className="cluster"
                      style={{
                        gap: 'var(--sp-3)',
                        marginTop: 'var(--sp-1)',
                        fontSize: 'var(--fs-1)',
                      }}
                    >
                      {kindBreakdowns.map((kb) => (
                        <span
                          key={kb.kind}
                          style={{
                            color:
                              kb.warningBadge?.color === 'red'
                                ? 'var(--red)'
                                : kb.warningBadge?.color === 'amber'
                                  ? 'var(--amber)'
                                  : 'var(--ink-2)',
                            fontWeight: kb.warningBadge ? 600 : 400,
                          }}
                        >
                          {kb.text}
                          {kb.warningBadge && (
                            <strong
                              style={{
                                marginLeft: '4px',
                                color:
                                  kb.warningBadge.color === 'red'
                                    ? 'var(--red)'
                                    : 'var(--amber)',
                              }}
                            >
                              [{kb.warningBadge.text}]
                            </strong>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Açılan Oturum Geçmişi Listesi (Yeni -> Eski) */}
              {isExpanded && (
                <div style={{ backgroundColor: 'var(--surface)' }}>
                  {sessions.length === 0 ? (
                    <div style={{ padding: 'var(--sp-4)', textAlign: 'center' }}>
                      <p className="caption faint">
                        {STRINGS.attendance.noPastSessionsTitle} — {STRINGS.attendance.noPastSessionsHint}
                      </p>
                    </div>
                  ) : (
                    <div className="ledger">
                      {sessions.map((item: CourseSessionRow) => {
                        const wDay = weekdayOf(item.session.date);
                        const isPending = item.status === 'pending';
                        const isFuture = false;
                        const sessionKey = `${item.session.slotId}-${item.session.date}`;
                        const isEditingNote = editingNoteKey === sessionKey;

                        return (
                          <div
                            key={sessionKey}
                            className="ledger__row"
                            style={{
                              backgroundColor: isPending ? 'var(--amber-tint)' : 'transparent',
                            }}
                          >
                            {/* Sol Marjin: Tarih */}
                            <div className="ledger__margin">
                              <div className="faint" style={{ whiteSpace: 'nowrap' }}>
                                {WEEKDAY_SHORT_TR[wDay]}
                              </div>
                              <div style={{ whiteSpace: 'nowrap' }}>{item.session.date.slice(5)}</div>
                            </div>

                            {/* Sağ Gövde: Damga + Saat + Yer + Durum Seçici + Not */}
                            <div
                              className="ledger__body"
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 'var(--sp-2)',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 'var(--sp-2)',
                                }}
                              >
                                <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                                  <Stamp kind={item.session.kind} label={item.session.label} />
                                  <span className="mono muted" style={{ fontSize: 'var(--fs-1)' }}>
                                    {item.session.start} – {item.session.end}
                                  </span>
                                  {item.session.location && (
                                    <span className="caption faint">
                                      {item.session.location}
                                    </span>
                                  )}
                                  {isPending && (
                                    <span className="caption t-warn bold">
                                      {STRINGS.attendance.unmarkedSessionBadge}
                                    </span>
                                  )}
                                </div>

                                <AttendanceSegment
                                  name={`att-list-${item.session.slotId}-${item.session.date}`}
                                  status={
                                    item.status === 'attended' ||
                                    item.status === 'absent' ||
                                    item.status === 'excused' ||
                                    item.status === 'cancelled'
                                      ? item.status
                                      : undefined
                                  }
                                  isFuture={isFuture}
                                  onChange={(status: AttendanceStatus) => {
                                    recordAttendance(
                                      item.session.slotId,
                                      item.session.date,
                                      status,
                                      item.note
                                    );
                                  }}
                                  onClear={() => {
                                    removeAttendance(
                                      item.session.slotId,
                                      item.session.date
                                    );
                                  }}
                                />
                              </div>

                              {/* Mazeret / İptal Notu Bölümü */}
                              {isEditingNote ? (
                                <div
                                  className="row"
                                  style={{
                                    gap: 'var(--sp-2)',
                                    marginTop: 'var(--sp-1)',
                                    maxWidth: '420px',
                                    width: '100%',
                                  }}
                                >
                                  <input
                                    type="text"
                                    className="input"
                                    style={{
                                      minHeight: '2rem',
                                      fontSize: 'var(--fs-1)',
                                      padding: '0 var(--sp-2)',
                                    }}
                                    placeholder={STRINGS.attendance.notePlaceholder}
                                    value={noteInputValue}
                                    onChange={(e) => setNoteInputValue(e.target.value)}
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveNote(
                                          item.session.slotId,
                                          item.session.date,
                                          item.status
                                        );
                                      } else if (e.key === 'Escape') {
                                        handleCancelNote();
                                      }
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className="btn btn--sm"
                                    style={{ minHeight: '2rem', padding: '0 var(--sp-3)' }}
                                    onClick={() =>
                                      handleSaveNote(
                                        item.session.slotId,
                                        item.session.date,
                                        item.status
                                      )
                                    }
                                  >
                                    {STRINGS.attendance.saveNoteBtn}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--quiet btn--sm"
                                    style={{ minHeight: '2rem', padding: '0 var(--sp-2)' }}
                                    onClick={handleCancelNote}
                                  >
                                    {STRINGS.common.cancel}
                                  </button>
                                </div>
                              ) : (
                                <div
                                  className="row"
                                  style={{
                                    gap: 'var(--sp-3)',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                  }}
                                >
                                  {item.note && (
                                    <span
                                      className="caption"
                                      style={{
                                        fontStyle: 'italic',
                                        color: 'var(--ink-2)',
                                        backgroundColor: 'var(--paper)',
                                        padding: '1px var(--sp-2)',
                                        borderRadius: 'var(--radius-1)',
                                        borderLeft: '2px solid var(--accent)',
                                      }}
                                    >
                                      {STRINGS.attendance.notePrefix} {item.note}
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    className="btn btn--text btn--sm"
                                    style={{
                                      padding: 0,
                                      fontSize: 'var(--fs-0)',
                                      color: item.note ? 'var(--ink-3)' : 'var(--accent)',
                                      cursor: 'pointer',
                                    }}
                                    onClick={() =>
                                      handleStartEditNote(sessionKey, item.note)
                                    }
                                  >
                                    {item.note
                                      ? STRINGS.attendance.editNoteBtn
                                      : STRINGS.attendance.addNoteBtn}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
