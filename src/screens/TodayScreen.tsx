import React from 'react';
import { usePlannerStore } from '../state';
import { STRINGS } from '../strings';
import {
  weekdayOf,
  WEEKDAY_NAMES_TR,
  listSessionsOn,
  listPendingSessions,
  expandEvents,
  groupTasksBySection,
  resolveOwner,
  getTodayExams,
  canMarkExam,
  EXAM_TYPE_LABELS_TR,
} from '../domain';
import { useLocalNow } from '../hooks';
import type {
  Task,
  EventOccurrence,
} from '../domain';
import {
  Stamp,
  PriorityIndicator,
  AttendanceSegment,
  EmptyState,
} from '../components';

const MONTH_NAMES_TR = [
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
];

export const TodayScreen: React.FC = () => {
  const courses = usePlannerStore((state) => state.courses);
  const categories = usePlannerStore((state) => state.categories);
  const slots = usePlannerStore((state) => state.slots);
  const attendances = usePlannerStore((state) => state.attendances);
  const events = usePlannerStore((state) => state.events);
  const tasks = usePlannerStore((state) => state.tasks);
  const exams = usePlannerStore((state) => state.exams);

  const recordAttendance = usePlannerStore((state) => state.recordAttendance);
  const removeAttendance = usePlannerStore((state) => state.removeAttendance);
  const recordExamStatus = usePlannerStore((state) => state.recordExamStatus);
  const markAllPast = usePlannerStore((state) => state.markAllPast);
  const toggleTask = usePlannerStore((state) => state.toggleTask);
  const setActiveTab = usePlannerStore((state) => state.setActiveTab);

  const now = useLocalNow();

  const today = now.date;
  const dayNum = parseInt(today.slice(8, 10), 10);
  const monthNum = parseInt(today.slice(5, 7), 10) - 1;
  const monthName = MONTH_NAMES_TR[monthNum];
  const weekdayName = WEEKDAY_NAMES_TR[weekdayOf(today)];

  // 1. Bugünün sınavları
  const todayExams = getTodayExams(exams, today);

  // 2. Bugünün ders oturumları
  const todaySessions = listSessionsOn(today, slots, attendances, now, courses);

  // 3. İşaretlenmemiş geçmiş oturumlar
  const pendingSessions = listPendingSessions(courses, slots, attendances, now);

  // 4. Bugünün etkinlikleri
  const todayEvents = expandEvents(events, today, today);

  // 5. Görevler (Gecikmiş ve Bugün)
  const taskGroups = groupTasksBySection(tasks, now);
  const overdueTasks = taskGroups.overdue;
  const todayTasks = taskGroups.today;

  const hasAnyItems =
    todayExams.length > 0 ||
    todaySessions.length > 0 ||
    todayEvents.length > 0 ||
    overdueTasks.length > 0 ||
    todayTasks.length > 0;

  const coursesById = new Map(courses.map((c) => [c.id, c]));

  return (
    <div className="container" style={{ paddingBlock: 'var(--sp-6)' }}>
      {/* Başlık ve Tarih Şeridi */}
      <header style={{ marginBottom: 'var(--sp-6)' }}>
        <h1 style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)' }}>
          <span>{weekdayName},</span>
          <span className="today-mark">{dayNum}</span>
          <span>{monthName}</span>
        </h1>
        <p className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
          {STRINGS.app.title} — {STRINGS.app.subtitle}
        </p>
      </header>

      {/* Geçmişte işaretlenmemiş oturumlar uyarısı */}
      {pendingSessions.length > 0 && (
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
              {STRINGS.today.pendingWarning(pendingSessions.length)}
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
            {STRINGS.today.markAllAttended}
          </button>
        </section>
      )}

      {/* Bugünün Sınavları (Önemli Vurgu) */}
      {todayExams.length > 0 && (
        <section
          style={{
            marginBottom: 'var(--sp-6)',
            border: 'var(--bw) solid var(--rule-strong)',
            backgroundColor: 'var(--surface)',
            borderRadius: 'var(--radius-1)',
            padding: 'var(--sp-4)',
          }}
        >
          <div
            className="eyebrow"
            style={{
              marginBottom: 'var(--sp-3)',
              color: 'var(--ink)',
              fontWeight: 700,
            }}
          >
            {STRINGS.exams.todayExamsHeading}
          </div>

          <div className="ledger">
            {todayExams.map((ex) => {
              const course = coursesById.get(ex.courseId);
              const courseColor = course?.color || 'var(--course-1)';
              const canMarkNonCancelled = canMarkExam(ex, now, 'attended');
              const currentStatus = ex.status ?? 'upcoming';

              return (
                <div key={ex.id} className="ledger__row">
                  <div className="ledger__margin">
                    <span style={{ fontWeight: 700 }}>{ex.start}</span>
                    <div className="faint">{ex.end}</div>
                  </div>

                  <div className="ledger__body">
                    <div
                      className={`block${currentStatus === 'cancelled' ? ' block--cancelled' : ''}`}
                      style={{
                        '--c': courseColor,
                        marginBottom: 'var(--sp-2)',
                      } as React.CSSProperties}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 'var(--sp-2)',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                          <span className="block__title" style={{ fontSize: 'var(--fs-2)' }}>
                            {ex.title}
                          </span>
                          <Stamp kind="exam" label="SINAV" />
                          <span
                            className="tag"
                            style={{
                              borderColor: courseColor,
                              borderLeft: `3px solid ${courseColor}`,
                              color: 'var(--ink)',
                            }}
                          >
                            {course?.name || 'Ders'}
                          </span>
                          <span className="caption faint">
                            ({EXAM_TYPE_LABELS_TR[ex.type]})
                          </span>
                        </div>

                        <span className="block__time mono">
                          {ex.start} – {ex.end}
                        </span>
                      </div>

                      {ex.location && (
                        <div className="caption muted" style={{ marginTop: 'var(--sp-1)' }}>
                          <strong>Yer:</strong> {ex.location}
                        </div>
                      )}

                      {ex.notes && (
                        <div className="caption faint" style={{ marginTop: '2px', fontStyle: 'italic' }}>
                          {ex.notes}
                        </div>
                      )}
                    </div>

                    {/* Sınav Yoklama Butonları (Girildi / Girilmedi / Mazeretli / İptal) */}
                    <div style={{ marginTop: 'var(--sp-2)' }}>
                      <div className="row" style={{ flexWrap: 'wrap', gap: 'var(--sp-2)', alignItems: 'center' }}>
                        <div className="seg" role="radiogroup" aria-label="Sınav Yoklama Durumu">
                          {(
                            [
                              { key: 'attended', label: STRINGS.exams.statuses.attended },
                              { key: 'absent', label: STRINGS.exams.statuses.absent },
                              { key: 'excused', label: STRINGS.exams.statuses.excused },
                              { key: 'cancelled', label: STRINGS.exams.statuses.cancelled },
                            ] as const
                          ).map((opt) => {
                            const isSelected = currentStatus === opt.key;
                            const isDisabled = opt.key !== 'cancelled' && !canMarkNonCancelled;

                            return (
                              <button
                                key={opt.key}
                                type="button"
                                className="seg__opt"
                                role="radio"
                                aria-checked={isSelected}
                                data-status={opt.key}
                                disabled={isDisabled}
                                title={
                                  isDisabled
                                    ? STRINGS.exams.cannotMarkFutureNotice
                                    : undefined
                                }
                                onClick={() => {
                                  if (isSelected) {
                                    recordExamStatus(ex.id, 'upcoming');
                                  } else {
                                    recordExamStatus(ex.id, opt.key);
                                  }
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        {!canMarkNonCancelled && (
                          <span className="caption faint" style={{ fontStyle: 'italic' }}>
                            {STRINGS.exams.futureExamHint}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!hasAnyItems && pendingSessions.length === 0 ? (
        <EmptyState
          title={STRINGS.today.noEventsOrTasks}
          text={STRINGS.today.noEventsOrTasksHint}
          actionLabel={STRINGS.today.addTask}
          onAction={() => setActiveTab('tasks')}
        />
      ) : (
        <div className="stack" style={{ gap: 'var(--sp-7)' }}>
          {/* Bugünün Programı (Dersler ve Etkinlikler) */}
          {(todaySessions.length > 0 || todayEvents.length > 0) && (
            <section>
              <div className="eyebrow" style={{ marginBottom: 'var(--sp-3)' }}>
                {STRINGS.today.scheduleHeading}
              </div>

              <div className="ledger">
                {/* Ders Oturumları */}
                {todaySessions.map((item) => {
                  const course = coursesById.get(item.session.courseId);
                  const isFuture = item.status === 'upcoming';
                  const isInProgress = item.status === 'inProgress';
                  const isAbsent = item.status === 'absent';
                  const isCancelled = item.status === 'cancelled';
                  const isPending = item.tracked && item.status === 'pending';

                  let blockClass = 'block';
                  if (isInProgress) blockClass += ' block--in-progress';
                  if (isAbsent) blockClass += ' block--absent';
                  if (isCancelled) blockClass += ' block--cancelled';
                  if (isPending) blockClass += ' block--pending';

                  return (
                    <div key={`${item.session.slotId}-${item.session.date}`} className="ledger__row">
                      <div className="ledger__margin">
                        {item.session.start}
                      </div>
                      <div className="ledger__body">
                        <div
                          className={blockClass}
                          style={{
                            '--c': course?.color || 'var(--course-1)',
                            marginBottom: item.tracked ? 'var(--sp-2)' : '0',
                          } as React.CSSProperties}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)' }}>
                            <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                              <span className="block__title">{course?.name || 'Ders'}</span>
                              <Stamp kind={item.session.kind} label={item.session.label} />
                            </div>
                            <span className="block__time">
                              {item.session.start} – {item.session.end}
                            </span>
                          </div>

                          {item.session.location && (
                            <div className="caption muted" style={{ marginTop: '2px' }}>
                              {item.session.location}
                            </div>
                          )}
                        </div>

                        {/* Durum Seçici - Sadece takipli ders oturumları için */}
                        {item.tracked && (
                          <div style={{ marginTop: 'var(--sp-1)' }}>
                            <AttendanceSegment
                              name={`att-${item.session.slotId}-${item.session.date}`}
                              status={
                                item.status === 'attended' ||
                                item.status === 'absent' ||
                                item.status === 'excused' ||
                                item.status === 'cancelled'
                                  ? item.status
                                  : undefined
                              }
                              isFuture={isFuture}
                              onChange={(status) => {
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
                            {item.note && (
                              <div
                                className="caption faint"
                                style={{
                                  marginTop: 'var(--sp-1)',
                                  fontStyle: 'italic',
                                  color: 'var(--ink-2)',
                                }}
                              >
                                {STRINGS.attendance.notePrefix} {item.note}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Etkinlikler */}
                {todayEvents.map((ev: EventOccurrence) => {
                  const owner = resolveOwner(ev.event, courses, categories);
                  const effectiveColor =
                    owner.kind !== 'none' && owner.color
                      ? owner.color
                      : ev.event.color || 'var(--ink)';
                  const startTime = ev.allDay
                    ? STRINGS.calendar.allDay
                    : ev.start.slice(11, 16);
                  const endTime = ev.allDay ? '' : ev.end.slice(11, 16);

                  return (
                    <div key={ev.key} className="ledger__row">
                      <div className="ledger__margin">
                        {startTime}
                      </div>
                      <div className="ledger__body">
                        <div
                          className="block block--event"
                          style={{
                            '--c': effectiveColor,
                          } as React.CSSProperties}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-2)' }}>
                            <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                              <span className="block__title">{ev.event.title}</span>
                              {owner.name && (
                                <span
                                  className="tag"
                                  style={{
                                    borderLeft: `3px solid ${owner.color || 'var(--ink)'}`,
                                    borderColor: owner.color || 'var(--ink)',
                                    color: 'var(--ink)',
                                  }}
                                >
                                  {owner.name}
                                </span>
                              )}
                            </div>
                            {!ev.allDay && endTime && (
                              <span className="block__time">
                                {startTime} – {endTime}
                              </span>
                            )}
                          </div>
                          {ev.event.location && (
                            <div className="caption muted" style={{ marginTop: '2px' }}>
                              Yer: {ev.event.location}
                            </div>
                          )}
                          {ev.event.notes && (
                            <div className="caption muted" style={{ marginTop: '2px' }}>
                              {ev.event.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Görevler (Gecikmiş ve Bugün) */}
          {(overdueTasks.length > 0 || todayTasks.length > 0) && (
            <section>
              <div className="eyebrow" style={{ marginBottom: 'var(--sp-3)' }}>
                {STRINGS.today.tasksHeading}
              </div>

              <div className="ledger">
                {/* Gecikmiş Görevler */}
                {overdueTasks.map((t: Task) => {
                  const owner = resolveOwner(t, courses, categories);
                  const ownerBadgeText =
                    t.courseId && coursesById.get(t.courseId)?.code
                      ? coursesById.get(t.courseId)!.code
                      : owner.name;

                  return (
                    <div
                      key={t.id}
                      className="ledger__row"
                      style={{ borderLeft: '3px solid var(--red)' }}
                    >
                      <div className="ledger__margin t-danger">
                        Gecikmiş
                      </div>
                      <div className="ledger__body">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--sp-3)',
                          }}
                        >
                          <input
                            type="checkbox"
                            className="check"
                            checked={t.done}
                            onChange={() => toggleTask(t.id)}
                            aria-label={`Görevi tamamla: ${t.title}`}
                          />
                          <div className="grow">
                            <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                              <span style={{ fontWeight: 600 }}>{t.title}</span>
                              {ownerBadgeText && (
                                <span
                                  className="tag"
                                  style={{
                                    borderLeft: `3px solid ${owner.color || 'var(--ink)'}`,
                                    borderColor: owner.color || 'var(--ink)',
                                    color: 'var(--ink)',
                                  }}
                                >
                                  {ownerBadgeText}
                                </span>
                              )}
                            </div>
                            {t.notes && (
                              <div className="caption muted truncate">{t.notes}</div>
                            )}
                          </div>
                          <span className="mono t-danger" style={{ fontSize: 'var(--fs-1)' }}>
                            {t.due ? t.due.slice(0, 10) : ''}
                          </span>
                          <PriorityIndicator priority={t.priority} />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Bugünün Görevleri */}
                {todayTasks.map((t: Task) => {
                  const dueTime =
                    t.due && t.due.includes('T') ? t.due.slice(11, 16) : null;
                  const owner = resolveOwner(t, courses, categories);
                  const ownerBadgeText =
                    t.courseId && coursesById.get(t.courseId)?.code
                      ? coursesById.get(t.courseId)!.code
                      : owner.name;

                  return (
                    <div key={t.id} className="ledger__row">
                      <div className="ledger__margin">
                        {dueTime || 'Bugün'}
                      </div>
                      <div className="ledger__body">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--sp-3)',
                          }}
                        >
                          <input
                            type="checkbox"
                            className="check"
                            checked={t.done}
                            onChange={() => toggleTask(t.id)}
                            aria-label={`Görevi tamamla: ${t.title}`}
                          />
                          <div className="grow">
                            <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                              <span
                                style={{
                                  fontWeight: 600,
                                  textDecoration: t.done ? 'line-through' : 'none',
                                  color: t.done ? 'var(--ink-3)' : 'var(--ink)',
                                }}
                              >
                                {t.title}
                              </span>
                              {ownerBadgeText && (
                                <span
                                  className="tag"
                                  style={{
                                    borderLeft: `3px solid ${owner.color || 'var(--ink)'}`,
                                    borderColor: owner.color || 'var(--ink)',
                                    color: 'var(--ink)',
                                  }}
                                >
                                  {ownerBadgeText}
                                </span>
                              )}
                            </div>
                            {t.notes && (
                              <div className="caption muted truncate">{t.notes}</div>
                            )}
                          </div>
                          {dueTime && (
                            <span className="mono muted" style={{ fontSize: 'var(--fs-1)' }}>
                              {dueTime}
                            </span>
                          )}
                          <PriorityIndicator priority={t.priority} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
