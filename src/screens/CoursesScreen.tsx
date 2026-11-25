import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { usePlannerStore } from '../state';
import { STRINGS } from '../strings';
import {
  COURSE_PALETTE,
  WEEKDAY_NAMES_TR,
  WEEKDAY_SHORT_TR,
  addDays,
  inferDefaultSemesterDates,
  isAttendanceTracked,
  nextCategoryColor,
  filterExamsByCourse,
  sortCourseExams,
  formatDateShortTr,
  getCourseExamSummary,
  EXAM_TYPE_LABELS_TR,
  EXAM_STATUS_LABELS_TR,
} from '../domain';
import { useLocalNow } from '../hooks';
import type {
  Course,
  Slot,
  SlotKind,
  Weekday,
  LimitMode,
  KindLimits,
  Category,
  Exam,
  ExamType,
  ExamStatus,
} from '../domain';
import {
  Stamp,
  ColorPicker,
  SheetModal,
  EmptyState,
} from '../components';

interface KindLimitFormState {
  enabled: boolean;
  limit: string;
  mode: LimitMode;
}

export const CoursesScreen: React.FC = () => {
  const courses = usePlannerStore((state) => state.courses);
  const slots = usePlannerStore((state) => state.slots);
  const categories = usePlannerStore((state) => state.categories);
  const tasks = usePlannerStore((state) => state.tasks);
  const exams = usePlannerStore((state) => state.exams);

  const addCourse = usePlannerStore((state) => state.addCourse);
  const updateCourse = usePlannerStore((state) => state.updateCourse);
  const deleteCourse = usePlannerStore((state) => state.deleteCourse);

  const addSlot = usePlannerStore((state) => state.addSlot);
  const updateSlot = usePlannerStore((state) => state.updateSlot);
  const deleteSlot = usePlannerStore((state) => state.deleteSlot);

  const addExam = usePlannerStore((state) => state.addExam);
  const updateExam = usePlannerStore((state) => state.updateExam);
  const deleteExam = usePlannerStore((state) => state.deleteExam);

  const addCategory = usePlannerStore((state) => state.addCategory);
  const updateCategory = usePlannerStore((state) => state.updateCategory);
  const deleteCategory = usePlannerStore((state) => state.deleteCategory);

  const now = useLocalNow();
  const isNative = Capacitor.isNativePlatform();

  // Kategori Modal Durumu
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryColor, setCategoryColor] = useState(COURSE_PALETTE[0].hex);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Ders Modal Durumu
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseColor, setCourseColor] = useState(COURSE_PALETTE[0].hex);
  const [trackAttendance, setTrackAttendance] = useState(true);
  const [courseLimit, setCourseLimit] = useState<string>('');
  const [absenceLimitMode, setAbsenceLimitMode] = useState<LimitMode>('count');
  const [courseError, setCourseError] = useState<string | null>(null);

  // Tür Bazında NA Limitleri Form State'i
  const [kindLimitsState, setKindLimitsState] = useState<
    Record<'lecture' | 'recitation' | 'lab', KindLimitFormState>
  >({
    lecture: { enabled: false, limit: '50', mode: 'percent' },
    recitation: { enabled: false, limit: '50', mode: 'percent' },
    lab: { enabled: false, limit: '50', mode: 'percent' },
  });

  // Slot Modal Durumu
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [slotCourseId, setSlotCourseId] = useState<string>('');
  const [editingSlot, setEditingSlot] = useState<Slot | null>(null);
  const [slotKind, setSlotKind] = useState<SlotKind>('lecture');
  const [slotLabel, setSlotLabel] = useState('');
  const [slotWeekday, setSlotWeekday] = useState<Weekday>(0);
  const [selectedWeekdays, setSelectedWeekdays] = useState<Weekday[]>([0]);
  const [slotStartTime, setSlotStartTime] = useState('09:00');
  const [slotEndTime, setSlotEndTime] = useState('11:00');
  const [slotLocation, setSlotLocation] = useState('');
  const [slotLessonCountStr, setSlotLessonCountStr] = useState<string>('1');
  const [slotValidFrom, setSlotValidFrom] = useState(now.date);
  const [slotValidTo, setSlotValidTo] = useState(addDays(now.date, 90));
  const [slotError, setSlotError] = useState<string | null>(null);

  // Sınav Modal Durumu
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examCourseId, setExamCourseId] = useState<string>('');
  const [examTitle, setExamTitle] = useState('');
  const [examType, setExamType] = useState<ExamType>('midterm');
  const [examDate, setExamDate] = useState(now.date);
  const [examStart, setExamStart] = useState('10:00');
  const [examEnd, setExamEnd] = useState('12:00');
  const [examLocation, setExamLocation] = useState('');
  const [examNotes, setExamNotes] = useState('');
  const [examStatus, setExamStatus] = useState<ExamStatus>('upcoming');
  const [examError, setExamError] = useState<string | null>(null);

  const openNewExamModal = (courseId: string) => {
    setEditingExam(null);
    setExamCourseId(courseId);
    setExamTitle('');
    setExamType('midterm');
    setExamDate(now.date);
    setExamStart('10:00');
    setExamEnd('12:00');
    setExamLocation('');
    setExamNotes('');
    setExamStatus('upcoming');
    setExamError(null);
    setIsExamModalOpen(true);
  };

  const openEditExamModal = (exam: Exam) => {
    setEditingExam(exam);
    setExamCourseId(exam.courseId);
    setExamTitle(exam.title);
    setExamType(exam.type);
    setExamDate(exam.date);
    setExamStart(exam.start);
    setExamEnd(exam.end);
    setExamLocation(exam.location || '');
    setExamNotes(exam.notes || '');
    setExamStatus(exam.status || 'upcoming');
    setExamError(null);
    setIsExamModalOpen(true);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    setExamError(null);
    const trimmed = examTitle.trim();
    if (!trimmed) {
      setExamError(STRINGS.common.requiredField);
      return;
    }
    if (examStart >= examEnd) {
      setExamError(STRINGS.common.timeRangeError);
      return;
    }
    if (!examDate) {
      setExamError(STRINGS.common.requiredField);
      return;
    }

    if (editingExam) {
      updateExam({
        ...editingExam,
        courseId: examCourseId,
        title: trimmed,
        type: examType,
        date: examDate,
        start: examStart,
        end: examEnd,
        location: examLocation.trim() || undefined,
        notes: examNotes.trim() || undefined,
        status: examStatus,
      });
    } else {
      addExam({
        courseId: examCourseId,
        title: trimmed,
        type: examType,
        date: examDate,
        start: examStart,
        end: examEnd,
        location: examLocation.trim() || undefined,
        notes: examNotes.trim() || undefined,
        status: examStatus,
      });
    }
    setIsExamModalOpen(false);
  };

  const handleDeleteExam = (id: string) => {
    if (window.confirm(STRINGS.exams.confirmDeleteExam)) {
      deleteExam(id);
      setIsExamModalOpen(false);
    }
  };

  // Kategori Modalını Aç ve Kaydet
  const openNewCategoryModal = () => {
    setEditingCategory(null);
    setCategoryName('');
    setCategoryColor(nextCategoryColor(categories.length));
    setCategoryError(null);
    setIsCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat: Category) => {
    setEditingCategory(cat);
    setCategoryName(cat.name);
    setCategoryColor(cat.color);
    setCategoryError(null);
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryError(null);
    const trimmed = categoryName.trim();
    if (!trimmed) {
      setCategoryError(STRINGS.common.requiredField);
      return;
    }

    if (editingCategory) {
      updateCategory({
        ...editingCategory,
        name: trimmed,
        color: categoryColor,
      });
    } else {
      addCategory({
        name: trimmed,
        color: categoryColor,
      });
    }
    setIsCategoryModalOpen(false);
  };

  const handleDeleteCategory = (catId: string) => {
    if (window.confirm(STRINGS.categories.confirmDeleteCategory)) {
      deleteCategory(catId);
      setIsCategoryModalOpen(false);
    }
  };

  // Ders Formunu Aç
  const openNewCourseModal = () => {
    setEditingCourse(null);
    setCourseName('');
    setCourseCode('');
    setCourseError(null);
    setTrackAttendance(true);
    const nextColor =
      COURSE_PALETTE[courses.length % COURSE_PALETTE.length].hex;
    setCourseColor(nextColor);
    setCourseLimit('');
    setAbsenceLimitMode('count');
    setKindLimitsState({
      lecture: { enabled: false, limit: '50', mode: 'percent' },
      recitation: { enabled: false, limit: '50', mode: 'percent' },
      lab: { enabled: false, limit: '50', mode: 'percent' },
    });
    setIsCourseModalOpen(true);
  };

  const openEditCourseModal = (course: Course) => {
    setEditingCourse(course);
    setCourseName(course.name);
    setCourseCode(course.code || '');
    setCourseColor(course.color);
    setTrackAttendance(course.trackAttendance !== false);
    setCourseLimit(
      course.absenceLimit !== undefined ? String(course.absenceLimit) : ''
    );
    setAbsenceLimitMode(course.absenceLimitMode || 'count');
    setKindLimitsState({
      lecture: {
        enabled: Boolean(course.kindLimits?.lecture),
        limit: course.kindLimits?.lecture ? String(course.kindLimits.lecture.limit) : '50',
        mode: course.kindLimits?.lecture?.mode || 'percent',
      },
      recitation: {
        enabled: Boolean(course.kindLimits?.recitation),
        limit: course.kindLimits?.recitation ? String(course.kindLimits.recitation.limit) : '50',
        mode: course.kindLimits?.recitation?.mode || 'percent',
      },
      lab: {
        enabled: Boolean(course.kindLimits?.lab),
        limit: course.kindLimits?.lab ? String(course.kindLimits.lab.limit) : '50',
        mode: course.kindLimits?.lab?.mode || 'percent',
      },
    });
    setCourseError(null);
    setIsCourseModalOpen(true);
  };

  const handleSaveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    setCourseError(null);
    if (!courseName.trim()) return;

    let limitNum: number | undefined;
    const kindLimits: KindLimits = {};

    if (trackAttendance) {
      if (courseLimit.trim() !== '') {
        limitNum = parseInt(courseLimit, 10);
        if (Number.isNaN(limitNum) || limitNum < 0) {
          setCourseError(STRINGS.common.negativeLimitError);
          return;
        }
        if (absenceLimitMode === 'percent' && limitNum > 100) {
          setCourseError(STRINGS.courses.invalidPercentError);
          return;
        }
      }

      // Tür bazlı NA limitlerini doğrula ve derle
      for (const [k, v] of Object.entries(kindLimitsState) as [
        'lecture' | 'recitation' | 'lab',
        KindLimitFormState
      ][]) {
        if (v.enabled && v.limit.trim() !== '') {
          const lNum = parseInt(v.limit, 10);
          if (Number.isNaN(lNum) || lNum < 0) {
            setCourseError(`${k}: ${STRINGS.common.negativeLimitError}`);
            return;
          }
          if (v.mode === 'percent' && lNum > 100) {
            setCourseError(`${k}: ${STRINGS.courses.invalidPercentError}`);
            return;
          }
          kindLimits[k] = { limit: lNum, mode: v.mode };
        }
      }
    }

    const hasKindLimits = Object.keys(kindLimits).length > 0;

    if (editingCourse) {
      updateCourse({
        ...editingCourse,
        name: courseName.trim(),
        code: courseCode.trim() || undefined,
        color: courseColor,
        trackAttendance: trackAttendance ? undefined : false,
        absenceLimit: trackAttendance ? limitNum : undefined,
        absenceLimitMode: trackAttendance ? absenceLimitMode : undefined,
        kindLimits: trackAttendance && hasKindLimits ? kindLimits : undefined,
      });
    } else {
      addCourse({
        name: courseName.trim(),
        code: courseCode.trim() || undefined,
        color: courseColor,
        trackAttendance: trackAttendance ? undefined : false,
        absenceLimit: trackAttendance ? limitNum : undefined,
        absenceLimitMode: trackAttendance ? absenceLimitMode : undefined,
        kindLimits: trackAttendance && hasKindLimits ? kindLimits : undefined,
      });
    }

    setIsCourseModalOpen(false);
  };

  // Slot Formunu Aç
  const openNewSlotModal = (courseId: string) => {
    const defaultDates = inferDefaultSemesterDates(slots, now);
    setSlotCourseId(courseId);
    setEditingSlot(null);
    setSlotKind('lecture');
    setSlotLabel('');
    setSlotWeekday(0);
    setSelectedWeekdays([0]);
    setSlotStartTime('09:00');
    setSlotEndTime('11:00');
    setSlotLocation('');
    setSlotLessonCountStr('1');
    setSlotValidFrom(defaultDates.validFrom);
    setSlotValidTo(defaultDates.validTo);
    setSlotError(null);
    setIsSlotModalOpen(true);
  };

  const openEditSlotModal = (slot: Slot) => {
    setSlotCourseId(slot.courseId);
    setEditingSlot(slot);
    setSlotKind(slot.kind);
    setSlotLabel(slot.label || '');
    setSlotWeekday(slot.weekday);
    setSelectedWeekdays([slot.weekday]);
    setSlotStartTime(slot.start);
    setSlotEndTime(slot.end);
    setSlotLocation(slot.location || '');
    setSlotLessonCountStr(String(slot.lessonCount ?? 1));
    setSlotValidFrom(slot.validFrom);
    setSlotValidTo(slot.validTo);
    setSlotError(null);
    setIsSlotModalOpen(true);
  };

  const toggleWeekday = (w: Weekday) => {
    setSelectedWeekdays((prev) =>
      prev.includes(w) ? prev.filter((d) => d !== w) : [...prev, w].sort((a, b) => a - b)
    );
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    setSlotError(null);
    if (!slotCourseId) return;

    if (!editingSlot && selectedWeekdays.length === 0) {
      setSlotError(STRINGS.courses.selectAtLeastOneDayError);
      return;
    }

    // F-01 Doğrulama: end > start ve validTo >= validFrom
    if (slotStartTime >= slotEndTime) {
      setSlotError(STRINGS.common.timeRangeError);
      return;
    }

    if (slotValidFrom > slotValidTo) {
      setSlotError(STRINGS.common.dateRangeError);
      return;
    }

    const parsedLessonCount = parseInt(slotLessonCountStr, 10);
    const lessonCount =
      Number.isFinite(parsedLessonCount) && parsedLessonCount >= 1
        ? parsedLessonCount
        : 1;

    if (editingSlot) {
      updateSlot({
        ...editingSlot,
        courseId: slotCourseId,
        kind: slotKind,
        label: slotKind === 'other' ? slotLabel.trim() || undefined : undefined,
        weekday: slotWeekday,
        start: slotStartTime,
        end: slotEndTime,
        location: slotLocation.trim() || undefined,
        lessonCount: lessonCount > 1 ? lessonCount : undefined,
        validFrom: slotValidFrom,
        validTo: slotValidTo,
      });
    } else {
      for (const w of selectedWeekdays) {
        addSlot({
          courseId: slotCourseId,
          kind: slotKind,
          label: slotKind === 'other' ? slotLabel.trim() || undefined : undefined,
          weekday: w,
          start: slotStartTime,
          end: slotEndTime,
          location: slotLocation.trim() || undefined,
          lessonCount: lessonCount > 1 ? lessonCount : undefined,
          validFrom: slotValidFrom,
          validTo: slotValidTo,
        });
      }
    }

    setIsSlotModalOpen(false);
  };

  // Limit yardımcı metni hesabı
  const parsedLimitNum = courseLimit.trim() ? parseInt(courseLimit, 10) : undefined;
  const isPercentValid =
    parsedLimitNum !== undefined &&
    !Number.isNaN(parsedLimitNum) &&
    parsedLimitNum >= 0 &&
    parsedLimitNum <= 100;

  return (
    <div className="container" style={{ paddingBlock: 'var(--sp-6)' }}>
      {/* Yalnızca kağıt çıktısında görünen başlık */}
      <div
        className="print-only"
        style={{
          marginBottom: 'var(--sp-4)',
          paddingBottom: 'var(--sp-2)',
          borderBottom: '2px solid #000',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '16pt' }}>
          {STRINGS.courses.printTitle}
        </h1>
        <p className="mono" style={{ fontSize: '9pt', marginTop: '2px' }}>
          Tarih: {now.date}
        </p>
      </div>

      {/* Üst Başlık ve Yeni Ders Butonu */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--sp-4)',
          marginBottom: 'var(--sp-6)',
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>{STRINGS.courses.screenTitle}</h1>
          <p className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
            {STRINGS.courses.screenSubtitle}
          </p>
        </div>

        <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
          {!isNative && (
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => window.print()}
            >
              {STRINGS.courses.printSchedule}
            </button>
          )}
          <button
            type="button"
            className="btn"
            onClick={openNewCourseModal}
          >
            {STRINGS.courses.newCourse}
          </button>
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          title={STRINGS.courses.emptyTitle}
          text={STRINGS.courses.emptyHint}
          actionLabel={STRINGS.courses.newCourse}
          onAction={openNewCourseModal}
        />
      ) : (
        <div className="stack" style={{ gap: 'var(--sp-6)' }}>
          {courses.map((course) => {
            const courseSlots = slots.filter((s) => s.courseId === course.id);
            const courseExams = sortCourseExams(filterExamsByCourse(exams, course.id), courseSlots);
            const examSummary = getCourseExamSummary(exams, course.id, now);
            const courseOpenTasks = tasks.filter((t) => !t.done && t.courseId === course.id);
            const sortedCourseTasksWithDue = courseOpenTasks
              .filter((t) => Boolean(t.due))
              .sort((a, b) => (a.due! < b.due! ? -1 : 1));
            const nearestDueText = sortedCourseTasksWithDue.length > 0
              ? sortedCourseTasksWithDue[0].due!.slice(0, 10)
              : null;

            // Tür bazında limit metni
            const kindLimitLabels: string[] = [];
            if (course.kindLimits?.lecture) {
              const l = course.kindLimits.lecture;
              kindLimitLabels.push(
                l.mode === 'percent'
                  ? `${STRINGS.courses.slotKindLecture} en az %${l.limit}`
                  : `${STRINGS.courses.slotKindLecture} en fazla ${l.limit} ders`
              );
            }
            if (course.kindLimits?.recitation) {
              const l = course.kindLimits.recitation;
              kindLimitLabels.push(
                l.mode === 'percent'
                  ? `${STRINGS.courses.slotKindRecitation} en az %${l.limit}`
                  : `${STRINGS.courses.slotKindRecitation} en fazla ${l.limit} ders`
              );
            }
            if (course.kindLimits?.lab) {
              const l = course.kindLimits.lab;
              kindLimitLabels.push(
                l.mode === 'percent'
                  ? `${STRINGS.courses.slotKindLab} en az %${l.limit}`
                  : `${STRINGS.courses.slotKindLab} en fazla ${l.limit} ders`
              );
            }

            return (
              <div
                key={course.id}
                style={{
                  border: 'var(--bw) solid var(--rule-strong)',
                  backgroundColor: 'var(--surface)',
                  borderRadius: 'var(--radius-1)',
                  overflow: 'hidden',
                }}
              >
                {/* Ders Başlık Şeridi */}
                <div
                  style={{
                    padding: 'var(--sp-4) var(--sp-5)',
                    backgroundColor: 'var(--paper)',
                    borderBottom: 'var(--bw) solid var(--rule)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 'var(--sp-3)',
                  }}
                >
                  <div className="cluster" style={{ gap: 'var(--sp-3)' }}>
                    <span
                      style={{
                        width: '1rem',
                        height: '1rem',
                        backgroundColor: course.color,
                        display: 'inline-block',
                        border: '1px solid var(--ink-2)',
                      }}
                    />
                    <div>
                      <h2
                        style={{
                          fontSize: 'var(--fs-3)',
                          display: 'inline',
                          marginRight: 'var(--sp-2)',
                        }}
                      >
                        {course.name}
                      </h2>
                      {course.code && (
                        <span className="mono muted">({course.code})</span>
                      )}
                    </div>

                    {/* Açık Görev Bilgisi ve En Yakın Son Tarih */}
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
                      {courseOpenTasks.length > 0
                        ? `${STRINGS.courses.openTasksBadge(courseOpenTasks.length)}${
                            nearestDueText ? ` · ${STRINGS.courses.nextDueBadge(nearestDueText)}` : ''
                          }`
                        : STRINGS.courses.noOpenTasks}
                    </span>

                    {/* Devamsızlık Takibi Durumu veya Limit Gösterimi */}
                    {!isAttendanceTracked(course) ? (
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
                        {STRINGS.courses.noAttendanceTracking}
                      </span>
                    ) : (
                      <>
                        {course.absenceLimit !== undefined && (
                          <span className="caption faint">
                            ·{' '}
                            {course.absenceLimitMode === 'percent'
                              ? STRINGS.courses.cardRequiredAttendance(course.absenceLimit)
                              : STRINGS.courses.cardAbsenceLimitCount(course.absenceLimit)}
                          </span>
                        )}

                        {/* Varsa NA Tür Limitleri */}
                        {kindLimitLabels.length > 0 && (
                          <span
                            className="caption bold"
                            style={{
                              backgroundColor: 'var(--sunken)',
                              padding: '1px var(--sp-2)',
                              borderRadius: 'var(--radius-1)',
                              border: 'var(--bw) solid var(--rule-strong)',
                            }}
                          >
                            {STRINGS.courses.cardNaRulePrefix}: {kindLimitLabels.join(' · ')}
                          </span>
                        )}
                      </>
                    )}

                    {/* Vize / Final Kaçırıldı Uyarısı */}
                    {examSummary.hasMissedExam && (
                      <span
                        className="tag"
                        style={{
                          border: '1px solid var(--red)',
                          color: 'var(--red)',
                          backgroundColor: 'var(--red-tint)',
                          fontWeight: 700,
                        }}
                      >
                        {STRINGS.exams.missedExamAlert}
                      </span>
                    )}
                  </div>

                  <div className="row" style={{ gap: 'var(--sp-2)' }}>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => openEditCourseModal(course)}
                    >
                      {STRINGS.common.edit}
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => openNewExamModal(course.id)}
                    >
                      {STRINGS.exams.newExam}
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => openNewSlotModal(course.id)}
                    >
                      {STRINGS.courses.newSlot}
                    </button>
                  </div>
                </div>

                {/* Slotlar (Oturum Şablonları) Listesi */}
                <div style={{ padding: 'var(--sp-4) var(--sp-5)' }}>
                  {courseSlots.length === 0 ? (
                    <div style={{ padding: 'var(--sp-2) 0' }}>
                      <p className="caption faint">
                        {STRINGS.courses.emptySlotsTitle} — {STRINGS.courses.emptySlotsHint}
                      </p>
                    </div>
                  ) : (
                    <div className="ledger">
                      {courseSlots.map((slot) => {
                        const dayName = WEEKDAY_NAMES_TR[slot.weekday];

                        return (
                          <div
                            key={slot.id}
                            className="ledger__row"
                            style={{ cursor: 'pointer' }}
                            onClick={() => openEditSlotModal(slot)}
                          >
                            {/* Sol Marjin: Gün ve Saat */}
                            <div className="ledger__margin">
                              <div style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                                <span className="only-desktop-inline">{dayName}</span>
                                <span className="only-mobile-inline">
                                  {WEEKDAY_SHORT_TR[slot.weekday]}
                                </span>
                              </div>
                              <div className="faint" style={{ whiteSpace: 'nowrap' }}>
                                {slot.start}
                              </div>
                              <div className="faint" style={{ whiteSpace: 'nowrap' }}>
                                {slot.end}
                              </div>
                            </div>

                            {/* Sağ Gövde: Damga + Yer + Geçerlilik + Silme Butonu */}
                            <div
                              className="ledger__body"
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 'var(--sp-2)',
                              }}
                            >
                              <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                                <Stamp kind={slot.kind} label={slot.label} />
                                {slot.location && (
                                  <span className="caption muted">
                                    Yer: {slot.location}
                                  </span>
                                )}
                                {(slot.lessonCount ?? 1) > 1 && (
                                  <span className="caption mono" style={{ color: 'var(--ink-2)' }}>
                                    {STRINGS.courses.lessonCountBadge(slot.lessonCount!)}
                                  </span>
                                )}
                                <span className="caption faint mono">
                                  ({slot.validFrom.slice(5)} / {slot.validTo.slice(5)})
                                </span>
                              </div>

                              <button
                                type="button"
                                className="btn btn--quiet btn--sm t-danger"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm(STRINGS.courses.confirmDeleteSlot)) {
                                    deleteSlot(slot.id);
                                  }
                                }}
                              >
                                {STRINGS.common.delete}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Sınavlar Listesi */}
                <div style={{ padding: 'var(--sp-4) var(--sp-5)', borderTop: 'var(--bw) solid var(--rule)' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 'var(--sp-2)',
                    }}
                  >
                    <div className="eyebrow" style={{ margin: 0 }}>
                      {STRINGS.exams.courseExamsHeading} ({courseExams.length})
                    </div>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => openNewExamModal(course.id)}
                    >
                      {STRINGS.exams.newExam}
                    </button>
                  </div>

                  {courseExams.length === 0 ? (
                    <div style={{ padding: 'var(--sp-2) 0' }}>
                      <p className="caption faint">
                        {STRINGS.exams.noExams}
                      </p>
                    </div>
                  ) : (
                    <div className="ledger">
                      {courseExams.map((exam) => {
                        const effectiveStatus = exam.status ?? 'upcoming';
                        const statusLabel = EXAM_STATUS_LABELS_TR[effectiveStatus];

                        let statusColor = 'var(--ink-2)';
                        let statusBg = 'transparent';
                        if (effectiveStatus === 'attended') {
                          statusColor = 'var(--green)';
                          statusBg = 'var(--green-tint)';
                        } else if (effectiveStatus === 'absent') {
                          statusColor = 'var(--red)';
                          statusBg = 'var(--red-tint)';
                        } else if (effectiveStatus === 'excused') {
                          statusColor = 'var(--amber)';
                          statusBg = 'var(--amber-tint)';
                        } else if (effectiveStatus === 'cancelled') {
                          statusColor = 'var(--slate)';
                        }

                        return (
                          <div
                            key={exam.id}
                            className="ledger__row"
                            style={{ cursor: 'pointer' }}
                            onClick={() => openEditExamModal(exam)}
                          >
                            {/* Sol Marjin: Tarih ve Saat */}
                            <div className="ledger__margin">
                              <div style={{ fontWeight: 600 }}>{formatDateShortTr(exam.date)}</div>
                              <div className="faint" style={{ whiteSpace: 'nowrap' }}>
                                {exam.start}
                              </div>
                              <div className="faint" style={{ whiteSpace: 'nowrap' }}>
                                {exam.end}
                              </div>
                            </div>

                            {/* Sağ Gövde: Damga + Başlık + Tür + Durum Rozeti + Yer + Aksiyonlar */}
                            <div
                              className="ledger__body"
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 'var(--sp-2)',
                              }}
                            >
                              <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                                <Stamp kind="exam" label="SINAV" />
                                <span style={{ fontWeight: 600 }}>{exam.title}</span>
                                <span className="caption faint">
                                  ({EXAM_TYPE_LABELS_TR[exam.type]})
                                </span>
                                <span
                                  className="tag"
                                  style={{
                                    borderColor: statusColor,
                                    color: statusColor,
                                    backgroundColor: statusBg,
                                    fontWeight: 600,
                                  }}
                                >
                                  {statusLabel}
                                </span>
                                {exam.location && (
                                  <span className="caption muted">
                                    Yer: {exam.location}
                                  </span>
                                )}
                                {exam.notes && (
                                  <span
                                    className="caption faint truncate"
                                    style={{ maxWidth: '240px', fontStyle: 'italic' }}
                                  >
                                    {exam.notes}
                                  </span>
                                )}
                              </div>

                              <div className="row" style={{ gap: 'var(--sp-2)' }}>
                                <button
                                  type="button"
                                  className="btn btn--quiet btn--sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditExamModal(exam);
                                  }}
                                >
                                  {STRINGS.common.edit}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--quiet btn--sm t-danger"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (window.confirm(STRINGS.exams.confirmDeleteExam)) {
                                      deleteExam(exam.id);
                                    }
                                  }}
                                >
                                  {STRINGS.common.delete}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* KATEGORİLER BÖLÜMÜ */}
      <section
        style={{
          marginTop: 'var(--sp-8)',
          borderTop: 'var(--bw) solid var(--rule-strong)',
          paddingTop: 'var(--sp-6)',
        }}
      >
        <div
          className="no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--sp-4)',
            marginBottom: 'var(--sp-5)',
          }}
        >
          <div>
            <h2 style={{ fontSize: 'var(--fs-4)', margin: 0 }}>
              {STRINGS.categories.title}
            </h2>
            <p className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
              {STRINGS.categories.subtitle}
            </p>
          </div>

          <button
            type="button"
            className="btn btn--sm"
            onClick={openNewCategoryModal}
          >
            {STRINGS.categories.newCategory}
          </button>
        </div>

        {categories.length === 0 ? (
          <EmptyState
            title={STRINGS.categories.emptyTitle}
            text={STRINGS.categories.emptyHint}
            actionLabel={STRINGS.categories.newCategory}
            onAction={openNewCategoryModal}
          />
        ) : (
          <div
            className="ledger"
            style={{
              border: 'var(--bw) solid var(--rule-strong)',
              backgroundColor: 'var(--surface)',
              borderRadius: 'var(--radius-1)',
              overflow: 'hidden',
            }}
          >
            {categories.map((cat) => {
              const catOpenTasks = tasks.filter(
                (t) => !t.done && t.categoryId === cat.id
              );
              const sortedCatWithDue = catOpenTasks
                .filter((t) => Boolean(t.due))
                .sort((a, b) => (a.due! < b.due! ? -1 : 1));
              const nearestDueText =
                sortedCatWithDue.length > 0
                  ? sortedCatWithDue[0].due!.slice(0, 10)
                  : null;

              return (
                <div
                  key={cat.id}
                  className="ledger__row"
                  style={{ cursor: 'pointer' }}
                  onClick={() => openEditCategoryModal(cat)}
                >
                  <div
                    className="ledger__margin"
                    style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}
                  >
                    <span
                      style={{
                        width: '1rem',
                        height: '1rem',
                        backgroundColor: cat.color,
                        display: 'inline-block',
                        border: '1px solid var(--ink-2)',
                      }}
                    />
                  </div>

                  <div
                    className="ledger__body"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 'var(--sp-3)',
                    }}
                  >
                    <div className="cluster" style={{ gap: 'var(--sp-3)' }}>
                      <strong style={{ fontSize: 'var(--fs-3)' }}>{cat.name}</strong>
                      <span className="caption faint">
                        ·{' '}
                        {catOpenTasks.length > 0
                          ? `${STRINGS.categories.openTasksCount(catOpenTasks.length)}${
                              nearestDueText ? ` (${STRINGS.courses.nextDueBadge(nearestDueText)})` : ''
                            }`
                          : STRINGS.categories.noOpenTasks}
                      </span>
                    </div>

                    <div className="row" style={{ gap: 'var(--sp-2)' }}>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditCategoryModal(cat);
                        }}
                      >
                        {STRINGS.common.edit}
                      </button>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm t-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCategory(cat.id);
                        }}
                      >
                        {STRINGS.common.delete}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* DERS EKLE / DÜZENLE MODALI (SheetModal) */}
      <SheetModal
        isOpen={isCourseModalOpen}
        title={editingCourse ? STRINGS.courses.editCourse : STRINGS.courses.newCourse}
        onClose={() => setIsCourseModalOpen(false)}
      >
        <form onSubmit={handleSaveCourse} className="stack" style={{ gap: 'var(--sp-4)' }}>
          {courseError && (
            <div
              className="field__error"
              style={{
                padding: 'var(--sp-2) var(--sp-3)',
                backgroundColor: 'var(--red-tint)',
                borderLeft: '3px solid var(--red)',
                borderRadius: 'var(--radius-1)',
              }}
            >
              {courseError}
            </div>
          )}

          <div className="field">
            <label className="field__label">{STRINGS.courses.courseName}</label>
            <input
              type="text"
              className="input"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Örn: Matematik"
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.courses.courseCode}</label>
            <input
              type="text"
              className="input"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Örn: MATH 101"
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.courses.color}</label>
            <ColorPicker value={courseColor} onChange={setCourseColor} />
          </div>

          {/* Devamsızlık Takip Edilir Onay Kutusu */}
          <div className="field">
            <label className="row" style={{ gap: 'var(--sp-2)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                className="check"
                checked={trackAttendance}
                onChange={(e) => setTrackAttendance(e.target.checked)}
              />
              <span style={{ fontSize: 'var(--fs-2)', fontWeight: 600 }}>
                {STRINGS.courses.trackAttendanceLabel}
              </span>
            </label>
          </div>

          {trackAttendance && (
            <>
              {/* Limit Modu ve Değeri */}
              <div
                style={{
                  padding: 'var(--sp-3)',
                  backgroundColor: 'var(--paper)',
                  borderRadius: 'var(--radius-1)',
                  border: 'var(--bw) solid var(--rule)',
                }}
              >
            <div className="field" style={{ marginBottom: 'var(--sp-3)' }}>
              <label className="field__label">{STRINGS.courses.absenceLimitMode}</label>
              <div className="seg" role="radiogroup" aria-label="Limit Türü">
                <label className="seg__opt">
                  <input
                    type="radio"
                    name="course-limit-mode"
                    checked={absenceLimitMode === 'count'}
                    onChange={() => setAbsenceLimitMode('count')}
                  />
                  <span>{STRINGS.courses.limitModeCount}</span>
                </label>
                <label className="seg__opt">
                  <input
                    type="radio"
                    name="course-limit-mode"
                    checked={absenceLimitMode === 'percent'}
                    onChange={() => setAbsenceLimitMode('percent')}
                  />
                  <span>{STRINGS.courses.limitModePercent}</span>
                </label>
              </div>
            </div>

            <div className="field">
              <label className="field__label">
                {absenceLimitMode === 'percent'
                  ? STRINGS.courses.absenceLimitLabelPercent
                  : STRINGS.courses.absenceLimitLabelCount}
              </label>
              <input
                type="number"
                min="0"
                max={absenceLimitMode === 'percent' ? 100 : undefined}
                className="input"
                value={courseLimit}
                onChange={(e) => setCourseLimit(e.target.value)}
                placeholder={
                  absenceLimitMode === 'percent'
                    ? STRINGS.courses.absenceLimitPlaceholderPercent
                    : STRINGS.courses.absenceLimitPlaceholderCount
                }
              />
              {/* Canlı Yardımcı Metin */}
              {absenceLimitMode === 'percent' && isPercentValid && (
                <div
                  className="caption"
                  style={{
                    color: 'var(--accent)',
                    fontWeight: 600,
                    marginTop: 'var(--sp-1)',
                  }}
                >
                  {STRINGS.courses.percentLimitHelper(parsedLimitNum!)}
                </div>
              )}
              {absenceLimitMode === 'count' && (
                <div
                  className="caption faint"
                  style={{
                    marginTop: 'var(--sp-1)',
                  }}
                >
                  {STRINGS.courses.blockLessonCountHint}
                </div>
              )}
            </div>
          </div>

          {/* Tür Bazında Ayrı Limit (NA Kuralı) */}
          <div
            style={{
              padding: 'var(--sp-3)',
              backgroundColor: 'var(--paper)',
              borderRadius: 'var(--radius-1)',
              border: 'var(--bw) solid var(--rule)',
            }}
          >
            <div style={{ marginBottom: 'var(--sp-2)' }}>
              <strong style={{ fontSize: 'var(--fs-1)', display: 'block' }}>
                {STRINGS.courses.kindLimitsTitle}
              </strong>
              <span className="caption faint">
                {STRINGS.courses.kindLimitsHint}
              </span>
            </div>

            {/* Lecture Limit */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 'var(--sp-2)',
                paddingBlock: 'var(--sp-2)',
                borderBottom: 'var(--bw) solid var(--rule-faint)',
              }}
            >
              <label className="row" style={{ gap: 'var(--sp-2)', minWidth: '130px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="check"
                  checked={kindLimitsState.lecture.enabled}
                  onChange={(e) =>
                    setKindLimitsState((prev) => ({
                      ...prev,
                      lecture: { ...prev.lecture, enabled: e.target.checked },
                    }))
                  }
                />
                <span style={{ fontSize: 'var(--fs-1)', fontWeight: 600 }}>
                  {STRINGS.courses.slotKindLecture}
                </span>
              </label>

              {kindLimitsState.lecture.enabled && (
                <div className="row grow" style={{ gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="0"
                    max={kindLimitsState.lecture.mode === 'percent' ? 100 : undefined}
                    className="input"
                    style={{ width: '80px', minHeight: '2rem' }}
                    value={kindLimitsState.lecture.limit}
                    placeholder={kindLimitsState.lecture.mode === 'percent' ? '80' : '4'}
                    onChange={(e) =>
                      setKindLimitsState((prev) => ({
                        ...prev,
                        lecture: { ...prev.lecture, limit: e.target.value },
                      }))
                    }
                  />
                  <select
                    className="select"
                    style={{ minHeight: '2rem', width: 'auto', padding: '0 var(--sp-2)' }}
                    value={kindLimitsState.lecture.mode}
                    onChange={(e) =>
                      setKindLimitsState((prev) => ({
                        ...prev,
                        lecture: {
                          ...prev.lecture,
                          mode: e.target.value as LimitMode,
                        },
                      }))
                    }
                  >
                    <option value="percent">{STRINGS.courses.kindLimitModePercentOption}</option>
                    <option value="count">{STRINGS.courses.kindLimitModeCountOption}</option>
                  </select>
                  {kindLimitsState.lecture.mode === 'percent' && kindLimitsState.lecture.limit.trim() && (
                    <span className="caption faint">
                      {STRINGS.courses.kindLimitMinRequired(kindLimitsState.lecture.limit)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Recitation Limit */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 'var(--sp-2)',
                paddingBlock: 'var(--sp-2)',
                borderBottom: 'var(--bw) solid var(--rule-faint)',
              }}
            >
              <label className="row" style={{ gap: 'var(--sp-2)', minWidth: '130px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="check"
                  checked={kindLimitsState.recitation.enabled}
                  onChange={(e) =>
                    setKindLimitsState((prev) => ({
                      ...prev,
                      recitation: { ...prev.recitation, enabled: e.target.checked },
                    }))
                  }
                />
                <span style={{ fontSize: 'var(--fs-1)', fontWeight: 600 }}>
                  {STRINGS.courses.slotKindRecitation}
                </span>
              </label>

              {kindLimitsState.recitation.enabled && (
                <div className="row grow" style={{ gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="0"
                    max={kindLimitsState.recitation.mode === 'percent' ? 100 : undefined}
                    className="input"
                    style={{ width: '80px', minHeight: '2rem' }}
                    value={kindLimitsState.recitation.limit}
                    placeholder={kindLimitsState.recitation.mode === 'percent' ? '80' : '4'}
                    onChange={(e) =>
                      setKindLimitsState((prev) => ({
                        ...prev,
                        recitation: { ...prev.recitation, limit: e.target.value },
                      }))
                    }
                  />
                  <select
                    className="select"
                    style={{ minHeight: '2rem', width: 'auto', padding: '0 var(--sp-2)' }}
                    value={kindLimitsState.recitation.mode}
                    onChange={(e) =>
                      setKindLimitsState((prev) => ({
                        ...prev,
                        recitation: {
                          ...prev.recitation,
                          mode: e.target.value as LimitMode,
                        },
                      }))
                    }
                  >
                    <option value="percent">{STRINGS.courses.kindLimitModePercentOption}</option>
                    <option value="count">{STRINGS.courses.kindLimitModeCountOption}</option>
                  </select>
                  {kindLimitsState.recitation.mode === 'percent' && kindLimitsState.recitation.limit.trim() && (
                    <span className="caption faint">
                      {STRINGS.courses.kindLimitMinRequired(kindLimitsState.recitation.limit)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Lab Limit */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 'var(--sp-2)',
                paddingBlock: 'var(--sp-2)',
              }}
            >
              <label className="row" style={{ gap: 'var(--sp-2)', minWidth: '130px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="check"
                  checked={kindLimitsState.lab.enabled}
                  onChange={(e) =>
                    setKindLimitsState((prev) => ({
                      ...prev,
                      lab: { ...prev.lab, enabled: e.target.checked },
                    }))
                  }
                />
                <span style={{ fontSize: 'var(--fs-1)', fontWeight: 600 }}>
                  {STRINGS.courses.slotKindLab}
                </span>
              </label>

              {kindLimitsState.lab.enabled && (
                <div className="row grow" style={{ gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="0"
                    max={kindLimitsState.lab.mode === 'percent' ? 100 : undefined}
                    className="input"
                    style={{ width: '80px', minHeight: '2rem' }}
                    value={kindLimitsState.lab.limit}
                    placeholder={kindLimitsState.lab.mode === 'percent' ? '80' : '4'}
                    onChange={(e) =>
                      setKindLimitsState((prev) => ({
                        ...prev,
                        lab: { ...prev.lab, limit: e.target.value },
                      }))
                    }
                  />
                  <select
                    className="select"
                    style={{ minHeight: '2rem', width: 'auto', padding: '0 var(--sp-2)' }}
                    value={kindLimitsState.lab.mode}
                    onChange={(e) =>
                      setKindLimitsState((prev) => ({
                        ...prev,
                        lab: {
                          ...prev.lab,
                          mode: e.target.value as LimitMode,
                        },
                      }))
                    }
                  >
                    <option value="percent">{STRINGS.courses.kindLimitModePercentOption}</option>
                    <option value="count">{STRINGS.courses.kindLimitModeCountOption}</option>
                  </select>
                  {kindLimitsState.lab.mode === 'percent' && kindLimitsState.lab.limit.trim() && (
                    <span className="caption faint">
                      {STRINGS.courses.kindLimitMinRequired(kindLimitsState.lab.limit)}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          </>
          )}

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              marginTop: 'var(--sp-4)',
              borderTop: 'var(--bw) solid var(--rule)',
              paddingTop: 'var(--sp-4)',
            }}
          >
            {editingCourse ? (
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  if (window.confirm(STRINGS.courses.confirmDeleteCourse)) {
                    deleteCourse(editingCourse.id);
                    setIsCourseModalOpen(false);
                  }
                }}
              >
                {STRINGS.courses.deleteCourse}
              </button>
            ) : (
              <div />
            )}

            <div className="row" style={{ gap: 'var(--sp-2)' }}>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setIsCourseModalOpen(false)}
              >
                {STRINGS.common.cancel}
              </button>
              <button type="submit" className="btn btn--sm">
                {STRINGS.common.save}
              </button>
            </div>
          </div>
        </form>
      </SheetModal>

      {/* SLOT (OTURUM ŞABLONU) EKLE / DÜZENLE MODALI (SheetModal) */}
      <SheetModal
        isOpen={isSlotModalOpen}
        title={editingSlot ? STRINGS.courses.editSlot : STRINGS.courses.newSlot}
        onClose={() => setIsSlotModalOpen(false)}
      >
        <form onSubmit={handleSaveSlot} className="stack" style={{ gap: 'var(--sp-4)' }}>
          {slotError && (
            <div
              className="field__error"
              style={{
                padding: 'var(--sp-2) var(--sp-3)',
                backgroundColor: 'var(--red-tint)',
                borderLeft: '3px solid var(--red)',
                borderRadius: 'var(--radius-1)',
              }}
            >
              {slotError}
            </div>
          )}

          <div className="field">
            <label className="field__label">{STRINGS.courses.slotKind}</label>
            <div className="seg" role="radiogroup" aria-label="Oturum Türü">
              <label className="seg__opt">
                <input
                  type="radio"
                  name="slot-kind"
                  checked={slotKind === 'lecture'}
                  onChange={() => setSlotKind('lecture')}
                />
                <span>{STRINGS.courses.slotKindLecture}</span>
              </label>
              <label className="seg__opt">
                <input
                  type="radio"
                  name="slot-kind"
                  checked={slotKind === 'recitation'}
                  onChange={() => setSlotKind('recitation')}
                />
                <span>{STRINGS.courses.slotKindRecitation}</span>
              </label>
              <label className="seg__opt">
                <input
                  type="radio"
                  name="slot-kind"
                  checked={slotKind === 'lab'}
                  onChange={() => setSlotKind('lab')}
                />
                <span>{STRINGS.courses.slotKindLab}</span>
              </label>
              <label className="seg__opt">
                <input
                  type="radio"
                  name="slot-kind"
                  checked={slotKind === 'other'}
                  onChange={() => setSlotKind('other')}
                />
                <span>{STRINGS.courses.slotKindOther}</span>
              </label>
            </div>
          </div>

          {slotKind === 'other' && (
            <div className="field">
              <label className="field__label">{STRINGS.courses.customLabel}</label>
              <input
                type="text"
                maxLength={10}
                className="input"
                value={slotLabel}
                onChange={(e) => setSlotLabel(e.target.value)}
                placeholder="Örn: Seminer"
                required
              />
            </div>
          )}

          <div className="field">
            <label className="field__label">
              {editingSlot ? STRINGS.courses.weekday : STRINGS.courses.weekdaysMulti}
            </label>
            {editingSlot ? (
              <select
                className="select"
                value={slotWeekday}
                onChange={(e) => setSlotWeekday(parseInt(e.target.value, 10) as Weekday)}
              >
                {WEEKDAY_NAMES_TR.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="seg" role="group" aria-label={STRINGS.courses.weekdaysMulti}>
                {WEEKDAY_SHORT_TR.map((shortName, idx) => {
                  const w = idx as Weekday;
                  const isChecked = selectedWeekdays.includes(w);
                  return (
                    <label
                      key={shortName}
                      className="seg__opt"
                      title={WEEKDAY_NAMES_TR[idx]}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleWeekday(w)}
                      />
                      <span>{shortName}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="row" style={{ gap: 'var(--sp-3)' }}>
            <div className="field grow">
              <label className="field__label">{STRINGS.courses.startTime}</label>
              <input
                type="time"
                className="input"
                value={slotStartTime}
                onChange={(e) => setSlotStartTime(e.target.value)}
                required
              />
            </div>
            <div className="field grow">
              <label className="field__label">{STRINGS.courses.endTime}</label>
              <input
                type="time"
                className="input"
                value={slotEndTime}
                onChange={(e) => setSlotEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.courses.location}</label>
            <input
              type="text"
              className="input"
              value={slotLocation}
              onChange={(e) => setSlotLocation(e.target.value)}
              placeholder="Örn: B-204"
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.courses.lessonCount}</label>
            <input
              type="number"
              className="input"
              min={1}
              max={10}
              step={1}
              value={slotLessonCountStr}
              onChange={(e) => setSlotLessonCountStr(e.target.value)}
              onBlur={() => {
                const v = parseInt(slotLessonCountStr, 10);
                if (!Number.isFinite(v) || v < 1) {
                  setSlotLessonCountStr('1');
                } else {
                  setSlotLessonCountStr(String(v));
                }
              }}
            />
            <span className="field__hint">{STRINGS.courses.lessonCountHint}</span>
          </div>

          <div className="row" style={{ gap: 'var(--sp-3)' }}>
            <div className="field grow">
              <label className="field__label">{STRINGS.courses.validFrom}</label>
              <input
                type="date"
                className="input"
                value={slotValidFrom}
                onChange={(e) => setSlotValidFrom(e.target.value)}
                required
              />
            </div>
            <div className="field grow">
              <label className="field__label">{STRINGS.courses.validTo}</label>
              <input
                type="date"
                className="input"
                value={slotValidTo}
                onChange={(e) => setSlotValidTo(e.target.value)}
                required
              />
            </div>
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              marginTop: 'var(--sp-4)',
              borderTop: 'var(--bw) solid var(--rule)',
              paddingTop: 'var(--sp-4)',
            }}
          >
            {editingSlot ? (
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  if (window.confirm(STRINGS.courses.confirmDeleteSlot)) {
                    deleteSlot(editingSlot.id);
                    setIsSlotModalOpen(false);
                  }
                }}
              >
                {STRINGS.courses.deleteSlot}
              </button>
            ) : (
              <div />
            )}

            <div className="row" style={{ gap: 'var(--sp-2)' }}>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setIsSlotModalOpen(false)}
              >
                {STRINGS.common.cancel}
              </button>
              <button type="submit" className="btn btn--sm">
                {STRINGS.common.save}
              </button>
            </div>
          </div>
        </form>
      </SheetModal>

      {/* KATEGORİ EKLE / DÜZENLE MODALI */}
      <SheetModal
        isOpen={isCategoryModalOpen}
        title={editingCategory ? STRINGS.categories.editCategory : STRINGS.categories.newCategory}
        onClose={() => setIsCategoryModalOpen(false)}
      >
        <form onSubmit={handleSaveCategory} className="stack" style={{ gap: 'var(--sp-4)' }}>
          {categoryError && (
            <div
              className="field__error"
              style={{
                padding: 'var(--sp-2) var(--sp-3)',
                backgroundColor: 'var(--red-tint)',
                borderLeft: '3px solid var(--red)',
                borderRadius: 'var(--radius-1)',
              }}
            >
              {categoryError}
            </div>
          )}

          <div className="field">
            <label className="field__label">{STRINGS.categories.categoryName}</label>
            <input
              type="text"
              className="input"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="Örn: İş, Spor, Kişisel..."
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.categories.categoryColor}</label>
            <ColorPicker value={categoryColor} onChange={setCategoryColor} />
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              marginTop: 'var(--sp-4)',
              borderTop: 'var(--bw) solid var(--rule)',
              paddingTop: 'var(--sp-4)',
            }}
          >
            {editingCategory ? (
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => handleDeleteCategory(editingCategory.id)}
              >
                {STRINGS.categories.deleteCategory}
              </button>
            ) : (
              <div />
            )}

            <div className="row" style={{ gap: 'var(--sp-2)' }}>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setIsCategoryModalOpen(false)}
              >
                {STRINGS.common.cancel}
              </button>
              <button type="submit" className="btn btn--sm">
                {STRINGS.common.save}
              </button>
            </div>
          </div>
        </form>
      </SheetModal>

      {/* Sınav Ekle / Düzenle Modalı */}
      {isExamModalOpen && (
        <SheetModal
          title={editingExam ? STRINGS.exams.editExam : STRINGS.exams.newExam}
          isOpen={isExamModalOpen}
          onClose={() => setIsExamModalOpen(false)}
        >
          <form onSubmit={handleSaveExam} className="stack" style={{ gap: 'var(--sp-4)' }}>
            {examError && (
              <div
                style={{
                  padding: 'var(--sp-2) var(--sp-3)',
                  backgroundColor: 'var(--red-tint)',
                  borderLeft: '3px solid var(--red)',
                  color: 'var(--red)',
                  fontWeight: 600,
                }}
              >
                {examError}
              </div>
            )}

            {/* Sınav Başlığı */}
            <div className="field">
              <label className="field__label">{STRINGS.exams.examTitle}</label>
              <input
                type="text"
                className="input"
                placeholder="Örn. 1. Vize Sınavı"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            {/* Sınav Türü */}
            <div className="field">
              <label className="field__label">{STRINGS.exams.examType}</label>
              <select
                className="select"
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
              >
                <option value="midterm">{STRINGS.exams.types.midterm}</option>
                <option value="final">{STRINGS.exams.types.final}</option>
                <option value="quiz">{STRINGS.exams.types.quiz}</option>
                <option value="makeup">{STRINGS.exams.types.makeup}</option>
                <option value="resit">{STRINGS.exams.types.resit}</option>
                <option value="other">{STRINGS.exams.types.other}</option>
              </select>
            </div>

            {/* Tarih */}
            <div className="field">
              <label className="field__label">{STRINGS.exams.date}</label>
              <input
                type="date"
                className="input"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                required
              />
              {examDate && (
                <span className="caption faint" style={{ marginTop: '2px', display: 'block' }}>
                  {formatDateShortTr(examDate)}
                </span>
              )}
            </div>

            {/* Başlangıç ve Bitiş Saati */}
            <div className="row" style={{ gap: 'var(--sp-3)' }}>
              <div className="field grow">
                <label className="field__label">{STRINGS.exams.startTime}</label>
                <input
                  type="time"
                  className="input"
                  value={examStart}
                  onChange={(e) => setExamStart(e.target.value)}
                  required
                />
              </div>
              <div className="field grow">
                <label className="field__label">{STRINGS.exams.endTime}</label>
                <input
                  type="time"
                  className="input"
                  value={examEnd}
                  onChange={(e) => setExamEnd(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Yer / Derslik */}
            <div className="field">
              <label className="field__label">{STRINGS.exams.location}</label>
              <input
                type="text"
                className="input"
                placeholder={STRINGS.exams.locationPlaceholder}
                value={examLocation}
                onChange={(e) => setExamLocation(e.target.value)}
              />
            </div>

            {/* Notlar */}
            <div className="field">
              <label className="field__label">{STRINGS.exams.notes}</label>
              <textarea
                className="textarea"
                rows={3}
                placeholder={STRINGS.exams.notesPlaceholder}
                value={examNotes}
                onChange={(e) => setExamNotes(e.target.value)}
              />
            </div>

            {/* Yoklama / Durum */}
            <div className="field">
              <label className="field__label">{STRINGS.exams.status}</label>
              <select
                className="select"
                value={examStatus}
                onChange={(e) => setExamStatus(e.target.value as ExamStatus)}
              >
                <option value="upcoming">{STRINGS.exams.statuses.upcoming}</option>
                <option value="attended">{STRINGS.exams.statuses.attended}</option>
                <option value="absent">{STRINGS.exams.statuses.absent}</option>
                <option value="excused">{STRINGS.exams.statuses.excused}</option>
                <option value="cancelled">{STRINGS.exams.statuses.cancelled}</option>
              </select>
            </div>

            {/* Butonlar */}
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                marginTop: 'var(--sp-4)',
                paddingTop: 'var(--sp-3)',
                borderTop: 'var(--bw) solid var(--rule)',
              }}
            >
              <div>
                {editingExam && (
                  <button
                    type="button"
                    className="btn btn--quiet t-danger"
                    onClick={() => handleDeleteExam(editingExam.id)}
                  >
                    {STRINGS.exams.deleteExam}
                  </button>
                )}
              </div>

              <div className="row" style={{ gap: 'var(--sp-2)' }}>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => setIsExamModalOpen(false)}
                >
                  {STRINGS.common.cancel}
                </button>
                <button type="submit" className="btn">
                  {STRINGS.common.save}
                </button>
              </div>
            </div>
          </form>
        </SheetModal>
      )}
    </div>
  );
};
