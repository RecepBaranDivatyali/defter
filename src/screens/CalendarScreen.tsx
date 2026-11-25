import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { usePlannerStore } from '../state';
import { STRINGS } from '../strings';
import {
  isValidDate,
  weekdayOf,
  addDays,
  startOfWeek,
  endOfWeek,
  eachDate,
  WEEKDAY_SHORT_TR,
  WEEKDAY_NAMES_TR,
  generateSessions,
  expandEvents,
  taskDueEntries,
  COURSE_PALETTE,
  exportToIcs,
  isAttendanceTracked,
  isOverdue,
  resolveOwner,
  filterEventsByOwner,
  filterTasksByOwner,
  sortExams,
  canMarkExam,
  EXAM_TYPE_LABELS_TR,
} from '../domain';
import { useLocalNow } from '../hooks';
import { exportTextFile } from '../native/fileExport';
import type {
  Session,
  CalEvent,
  AttendanceStatus,
  Task,
  Weekday,
  OwnerFilter,
  Recurrence,
  EventOccurrence,
  Exam,
  ExamType,
  ExamStatus,
} from '../domain';
import {
  Stamp,
  PriorityIndicator,
  AttendanceSegment,
  SheetModal,
  ColorPicker,
} from '../components';

type CalendarViewMode = 'day' | 'week' | 'month';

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

function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
}

function formatDuration(startStr: string, endStr: string): string {
  const st = parseTimeToMinutes(startStr);
  let en = parseTimeToMinutes(endStr);
  if (en <= st) {
    en = 1440;
  }
  const diff = en - st;
  if (diff <= 0) return '';
  const hours = diff / 60;
  return hours >= 1
    ? `${hours.toFixed(diff % 60 === 0 ? 0 : 1)} saat`
    : `${diff} dk`;
}

function isPastEvent(
  ev: { start: string; end: string; allDay?: boolean },
  nowDate: string,
  nowTime: string
): boolean {
  if (ev.allDay) {
    const endDate = ev.end.includes('T') ? ev.end.slice(0, 10) : ev.end;
    return endDate < nowDate;
  }
  const endIso = ev.end.includes('T') ? ev.end : `${ev.end}T23:59`;
  const nowIso = `${nowDate}T${nowTime}`;
  return endIso <= nowIso;
}

function isPastTaskDue(
  td: { date: string; time?: string },
  nowDate: string,
  nowTime: string
): boolean {
  if (td.date < nowDate) return true;
  if (td.date === nowDate && td.time && td.time <= nowTime) return true;
  return false;
}

function isTaskPast(
  task: Task,
  td: { date: string; time?: string },
  now: { date: string; time: string }
): boolean {
  if (!task.done && isOverdue(task, now)) {
    return false;
  }
  return isPastTaskDue(td, now.date, now.time);
}

function isEventOccurrenceOnDay(ev: EventOccurrence, dayDate: string): boolean {
  const sDate = ev.start.slice(0, 10);
  const eDate = ev.end.includes('T') ? ev.end.slice(0, 10) : ev.end;
  if (dayDate < sDate || dayDate > eDate) {
    return false;
  }
  if (ev.allDay) {
    return true;
  }
  // Saatli etkinlik:
  if (sDate === eDate) {
    return true;
  }
  // Çok günlü veya gece yarısını aşan saatli etkinlik:
  if (dayDate < eDate) {
    return true;
  }
  // dayDate === eDate: bitiş saati 00:00 ise ertesi gün 0 dakikalık blok çizmemek için kontrol
  const eTime = ev.end.includes('T') ? ev.end.slice(11, 16) : '23:59';
  return eTime > '00:00';
}

function getEventTimesForDay(
  ev: EventOccurrence,
  dayDate: string
): {
  startMinutes: number;
  endMinutes: number;
  startTime: string;
  endTime: string;
} {
  const sDate = ev.start.slice(0, 10);
  const eDate = ev.end.includes('T') ? ev.end.slice(0, 10) : ev.end;
  const sTime = ev.start.includes('T') ? ev.start.slice(11, 16) : '00:00';
  const eTime = ev.end.includes('T') ? ev.end.slice(11, 16) : '23:59';

  let startMinutes: number;
  let startTime: string;
  if (sDate < dayDate) {
    startMinutes = 0;
    startTime = '00:00';
  } else {
    startMinutes = parseTimeToMinutes(sTime);
    startTime = sTime;
  }

  let endMinutes: number;
  let endTime: string;
  if (eDate > dayDate) {
    endMinutes = 1440;
    endTime = '24:00';
  } else {
    const parsedEnd = parseTimeToMinutes(eTime);
    endMinutes = parsedEnd <= startMinutes ? 1440 : parsedEnd;
    endTime = eTime;
  }

  return { startMinutes, endMinutes, startTime, endTime };
}

interface TimedGridEntry {
  id: string;
  startMinutes: number;
  endMinutes: number;
  type: 'session' | 'event' | 'task' | 'exam';
  session?: Session;
  event?: CalEvent;
  eventOccurrence?: EventOccurrence;
  taskDue?: { taskId: string; task: Task; date: string; time?: string };
  exam?: Exam;
  displayStartTime?: string;
  displayEndTime?: string;
}

interface PositionedEntry extends TimedGridEntry {
  top: number;
  height: number;
  leftPercent: number;
  widthPercent: number;
}

function layoutTimedEntries(
  entries: TimedGridEntry[],
  gridStartMinutes: number,
  slotHeight: number
): PositionedEntry[] {
  if (entries.length === 0) return [];

  // Başlangıç saatine göre (eşitlikte daha uzun süren önce) sırala
  const sorted = [...entries].sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
    return (b.endMinutes - b.startMinutes) - (a.endMinutes - a.startMinutes);
  });

  // Çakışan blok kümelerini (clusters) oluştur
  const clusters: TimedGridEntry[][] = [];
  let currentCluster: TimedGridEntry[] = [];
  let clusterEnd = -1;

  for (const entry of sorted) {
    if (currentCluster.length === 0) {
      currentCluster.push(entry);
      clusterEnd = entry.endMinutes;
    } else if (entry.startMinutes < clusterEnd) {
      currentCluster.push(entry);
      clusterEnd = Math.max(clusterEnd, entry.endMinutes);
    } else {
      clusters.push(currentCluster);
      currentCluster = [entry];
      clusterEnd = entry.endMinutes;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedEntry[] = [];

  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const itemCols = new Map<string, number>();

    for (const item of cluster) {
      let placedCol = -1;
      for (let i = 0; i < colEnds.length; i++) {
        if (colEnds[i] <= item.startMinutes) {
          placedCol = i;
          colEnds[i] = item.endMinutes;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = colEnds.length;
        colEnds.push(item.endMinutes);
      }
      itemCols.set(item.id, placedCol);
    }

    const numCols = Math.max(1, colEnds.length);
    const colWidthPercent = 100 / numCols;

    for (const item of cluster) {
      const col = itemCols.get(item.id) ?? 0;
      const top = Math.max(0, ((item.startMinutes - gridStartMinutes) / 60) * slotHeight);
      const rawHeight = ((item.endMinutes - item.startMinutes) / 60) * slotHeight;
      const height = Math.max(24, rawHeight);

      positioned.push({
        ...item,
        top,
        height,
        leftPercent: col * colWidthPercent,
        widthPercent: colWidthPercent,
      });
    }
  }

  return positioned;
}

export const CalendarScreen: React.FC = () => {
  const courses = usePlannerStore((state) => state.courses);
  const categories = usePlannerStore((state) => state.categories);
  const slots = usePlannerStore((state) => state.slots);
  const attendances = usePlannerStore((state) => state.attendances);
  const events = usePlannerStore((state) => state.events);
  const tasks = usePlannerStore((state) => state.tasks);
  const exams = usePlannerStore((state) => state.exams);

  const recordAttendance = usePlannerStore((state) => state.recordAttendance);
  const removeAttendance = usePlannerStore((state) => state.removeAttendance);
  const addEvent = usePlannerStore((state) => state.addEvent);
  const updateEvent = usePlannerStore((state) => state.updateEvent);
  const deleteEvent = usePlannerStore((state) => state.deleteEvent);
  const toggleTask = usePlannerStore((state) => state.toggleTask);
  const deleteTask = usePlannerStore((state) => state.deleteTask);
  const recordExamStatus = usePlannerStore((state) => state.recordExamStatus);
  const deleteExam = usePlannerStore((state) => state.deleteExam);
  const updateExam = usePlannerStore((state) => state.updateExam);
  const calendarTarget = usePlannerStore((state) => state.calendarTarget);
  const clearCalendarTarget = usePlannerStore((state) => state.clearCalendarTarget);

  const now = useLocalNow();
  const isNative = Capacitor.isNativePlatform();

  const [selectedDate, setSelectedDate] = useState<string>(
    () => calendarTarget?.date || now.date
  );
  const [viewMode, setViewMode] = useState<CalendarViewMode>(
    () => calendarTarget?.viewMode || 'week'
  );
  const [rawOwnerFilterKey, setOwnerFilterKey] = useState<string>('all');

  // Silinen kategori veya ders seçili kalmışsa 'Tümü'ne dön (yetim filtre koruması)
  const isOwnerValid = (key: string): boolean => {
    if (key === 'all' || key === 'none') return true;
    if (key.startsWith('course:')) {
      const cid = key.slice(7);
      return courses.some((c) => c.id === cid);
    }
    if (key.startsWith('category:')) {
      const catId = key.slice(9);
      return categories.some((c) => c.id === catId);
    }
    return false;
  };
  const ownerFilterKey = isOwnerValid(rawOwnerFilterKey) ? rawOwnerFilterKey : 'all';

  const parseOwnerFilter = (key: string): OwnerFilter => {
    if (key === 'none') return 'none';
    if (key.startsWith('course:')) return { courseId: key.slice(7) };
    if (key.startsWith('category:')) return { categoryId: key.slice(9) };
    return 'all';
  };

  const getEventEffectiveColor = (ev: CalEvent): string => {
    const owner = resolveOwner(ev, courses, categories);
    if (owner.kind !== 'none' && owner.color) {
      return owner.color;
    }
    return ev.color || 'var(--ink)';
  };

  // Görev Detay Modalı Durumları
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);

  const openTaskDetail = (task: Task) => {
    setSelectedTask(task);
    setIsTaskModalOpen(true);
  };

  // Modal Durumları
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalEvent | null>(null);

  // Form alanları
  const [eventTitle, setEventTitle] = useState('');
  const [eventStartDate, setEventStartDate] = useState(now.date);
  const [eventStartTime, setEventStartTime] = useState('10:00');
  const [eventEndTime, setEventEndTime] = useState('11:00');
  const [eventAllDay, setEventAllDay] = useState(false);
  const [eventColor, setEventColor] = useState(COURSE_PALETTE[4].hex);
  const [eventRecurrence, setEventRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [eventInterval, setEventInterval] = useState<number>(1);
  const [eventUntil, setEventUntil] = useState<string>('');
  const [eventWeekdays, setEventWeekdays] = useState<Weekday[]>([0]);
  const [eventOwnerKey, setEventOwnerKey] = useState<string>('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventNotes, setEventNotes] = useState('');
  const [eventError, setEventError] = useState<string | null>(null);

  // Sınav Detay ve Düzenleme Modalı Durumları
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [isExamDetailModalOpen, setIsExamDetailModalOpen] = useState(false);
  const [isExamEditModalOpen, setIsExamEditModalOpen] = useState(false);

  // Sınav Düzenleme Form State'i
  const [examEditTitle, setExamEditTitle] = useState('');
  const [examEditType, setExamEditType] = useState<ExamType>('midterm');
  const [examEditDate, setExamEditDate] = useState(now.date);
  const [examEditStart, setExamEditStart] = useState('10:00');
  const [examEditEnd, setExamEditEnd] = useState('12:00');
  const [examEditLocation, setExamEditLocation] = useState('');
  const [examEditNotes, setExamEditNotes] = useState('');
  const [examEditStatus, setExamEditStatus] = useState<ExamStatus>('upcoming');
  const [examEditError, setExamEditError] = useState<string | null>(null);

  const openExamDetail = (ex: Exam) => {
    setSelectedExam(ex);
    setIsExamDetailModalOpen(true);
  };

  const openExamEdit = (ex: Exam) => {
    setSelectedExam(ex);
    setExamEditTitle(ex.title);
    setExamEditType(ex.type);
    setExamEditDate(ex.date);
    setExamEditStart(ex.start);
    setExamEditEnd(ex.end);
    setExamEditLocation(ex.location || '');
    setExamEditNotes(ex.notes || '');
    setExamEditStatus(ex.status || 'upcoming');
    setExamEditError(null);
    setIsExamDetailModalOpen(false);
    setIsExamEditModalOpen(true);
  };

  const handleSaveExamEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam) return;
    setExamEditError(null);
    const trimmed = examEditTitle.trim();
    if (!trimmed) {
      setExamEditError(STRINGS.common.requiredField);
      return;
    }
    if (examEditStart >= examEditEnd) {
      setExamEditError(STRINGS.common.timeRangeError);
      return;
    }
    if (!examEditDate) {
      setExamEditError(STRINGS.common.requiredField);
      return;
    }

    const updatedExam: Exam = {
      ...selectedExam,
      title: trimmed,
      type: examEditType,
      date: examEditDate,
      start: examEditStart,
      end: examEditEnd,
      location: examEditLocation.trim() || undefined,
      notes: examEditNotes.trim() || undefined,
      status: examEditStatus,
    };
    updateExam(updatedExam);
    setSelectedExam(updatedExam);
    setIsExamEditModalOpen(false);
  };

  // Oturum Detay / Yoklama Modalı
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [sessionNote, setSessionNote] = useState<string>('');

  const coursesById = new Map(courses.map((c) => [c.id, c]));
  const attendancesByKey = new Map(
    attendances.map((a) => [`${a.slotId}|${a.date}`, a])
  );

  const openSessionDetail = (s: Session) => {
    setSelectedSession(s);
    const attKey = `${s.slotId}|${s.date}`;
    const att = attendancesByKey.get(attKey);
    setSessionNote(att?.note || '');
  };

  const handleDownloadIcs = async () => {
    try {
      const icsContent = exportToIcs({
        schemaVersion: 1,
        categories,
        courses,
        slots,
        attendances,
        events,
        tasks,
        exams,
      });
      await exportTextFile({
        filename: 'defter-takvim.ics',
        content: icsContent,
        mimeType: 'text/calendar;charset=utf-8',
        shareTitle: 'Defter takvimi',
      });
    } catch (err) {
      console.error('ICS dışa aktarma hatası:', err);
    }
  };

  // Navigasyon Fonksiyonları
  const handleToday = () => {
    setSelectedDate(now.date);
  };

  const handlePrev = () => {
    if (viewMode === 'day') {
      setSelectedDate(addDays(selectedDate, -1));
    } else if (viewMode === 'week') {
      setSelectedDate(addDays(selectedDate, -7));
    } else {
      // 1 ay geri
      const y = parseInt(selectedDate.slice(0, 4), 10);
      const m = parseInt(selectedDate.slice(5, 7), 10);
      const prevM = m === 1 ? 12 : m - 1;
      const prevY = m === 1 ? y - 1 : y;
      const mm = String(prevM).padStart(2, '0');
      setSelectedDate(`${prevY}-${mm}-01`);
    }
  };

  const handleNext = () => {
    if (viewMode === 'day') {
      setSelectedDate(addDays(selectedDate, 1));
    } else if (viewMode === 'week') {
      setSelectedDate(addDays(selectedDate, 7));
    } else {
      // 1 ay ileri
      const y = parseInt(selectedDate.slice(0, 4), 10);
      const m = parseInt(selectedDate.slice(5, 7), 10);
      const nextM = m === 12 ? 1 : m + 1;
      const nextY = m === 12 ? y + 1 : y;
      const mm = String(nextM).padStart(2, '0');
      setSelectedDate(`${nextY}-${mm}-01`);
    }
  };

  const handleOwnerChange = (newKey: string) => {
    setEventOwnerKey(newKey);
    if (newKey) {
      let cid: string | undefined;
      let catId: string | undefined;
      if (newKey.startsWith('course:')) cid = newKey.slice(7);
      else if (newKey.startsWith('category:')) catId = newKey.slice(9);
      const o = resolveOwner({ courseId: cid, categoryId: catId }, courses, categories);
      if (o.color) {
        setEventColor(o.color);
      }
    }
  };

  const toggleEventWeekday = (w: Weekday) => {
    setEventWeekdays((prev) =>
      prev.includes(w) ? prev.filter((d) => d !== w) : [...prev, w].sort((a, b) => a - b)
    );
  };

  const handleStartDateChange = (newDate: string) => {
    setEventStartDate(newDate);
    if (isValidDate(newDate)) {
      const startW = weekdayOf(newDate);
      setEventWeekdays((prev) => {
        if (!prev.includes(startW)) {
          return [...prev, startW].sort((a, b) => a - b);
        }
        return prev;
      });
    }
  };

  // Etkinlik Modalını Açma
  const openNewEventModal = (date?: string) => {
    setEditingEvent(null);
    setEventTitle('');
    const startDate = date || selectedDate;
    setEventStartDate(startDate);
    setEventStartTime('10:00');
    setEventEndTime('11:00');
    setEventAllDay(false);
    setEventRecurrence('none');
    setEventInterval(1);
    setEventUntil('');
    const safeStartW = isValidDate(startDate) ? weekdayOf(startDate) : weekdayOf(now.date);
    setEventWeekdays([safeStartW]);
    setEventLocation('');
    setEventNotes('');
    setEventError(null);

    const initialOwner =
      ownerFilterKey !== 'all' && ownerFilterKey !== 'none' ? ownerFilterKey : '';
    setEventOwnerKey(initialOwner);
    if (initialOwner) {
      let cid: string | undefined;
      let catId: string | undefined;
      if (initialOwner.startsWith('course:')) cid = initialOwner.slice(7);
      else if (initialOwner.startsWith('category:')) catId = initialOwner.slice(9);
      const o = resolveOwner({ courseId: cid, categoryId: catId }, courses, categories);
      setEventColor(o.color || COURSE_PALETTE[4].hex);
    } else {
      setEventColor(COURSE_PALETTE[4].hex);
    }

    setIsEventModalOpen(true);
  };

  useEffect(() => {
    if (!calendarTarget) return;
    setSelectedDate(calendarTarget.date);
    if (calendarTarget.viewMode) {
      setViewMode(calendarTarget.viewMode);
    }
    if (calendarTarget.openNewEvent) {
      openNewEventModal(calendarTarget.date);
    }
    clearCalendarTarget();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarTarget?.nonce]);

  const openEditEventModal = (ev: CalEvent) => {
    setEditingEvent(ev);
    setEventTitle(ev.title);
    const startDatePart = ev.start.slice(0, 10);
    setEventStartDate(startDatePart);
    setEventAllDay(ev.allDay);
    if (!ev.allDay && ev.start.includes('T')) {
      setEventStartTime(ev.start.slice(11, 16));
      setEventEndTime(ev.end.slice(11, 16));
    } else {
      setEventStartTime('10:00');
      setEventEndTime('11:00');
    }
    setEventColor(ev.color || getEventEffectiveColor(ev));
    setEventRecurrence(
      ev.recurrence ? (ev.recurrence.freq as 'none' | 'daily' | 'weekly' | 'monthly') : 'none'
    );
    setEventInterval(
      ev.recurrence?.interval && ev.recurrence.interval >= 1 ? ev.recurrence.interval : 1
    );
    setEventUntil(ev.recurrence?.until || '');
    const startW = isValidDate(startDatePart) ? weekdayOf(startDatePart) : weekdayOf(now.date);
    setEventWeekdays(
      ev.recurrence?.weekdays && ev.recurrence.weekdays.length > 0
        ? ev.recurrence.weekdays
        : [startW]
    );
    if (ev.courseId && courses.some((c) => c.id === ev.courseId)) {
      setEventOwnerKey(`course:${ev.courseId}`);
    } else if (ev.categoryId && categories.some((c) => c.id === ev.categoryId)) {
      setEventOwnerKey(`category:${ev.categoryId}`);
    } else {
      setEventOwnerKey('');
    }
    setEventLocation(ev.location || '');
    setEventNotes(ev.notes || '');
    setEventError(null);
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    setEventError(null);
    if (!eventTitle.trim()) return;

    if (!isValidDate(eventStartDate)) {
      setEventError('Geçerli bir başlangıç tarihi seçin.');
      return;
    }

    // F-01 Doğrulama: Tüm gün değilse bitiş saati başlangıç saatinden büyük olmalı
    if (!eventAllDay && eventStartTime >= eventEndTime) {
      setEventError(STRINGS.common.timeRangeError);
      return;
    }

    if (eventRecurrence === 'weekly' && eventWeekdays.length === 0) {
      setEventError(STRINGS.calendar.selectAtLeastOneWeekday);
      return;
    }

    if (eventRecurrence !== 'none' && eventUntil.trim()) {
      if (!isValidDate(eventUntil.trim()) || eventUntil.trim() < eventStartDate) {
        setEventError(STRINGS.calendar.recurrenceUntilError);
        return;
      }
    }

    const startIso = eventAllDay
      ? `${eventStartDate}T00:00`
      : `${eventStartDate}T${eventStartTime}`;
    const endIso = eventAllDay
      ? `${eventStartDate}T23:59`
      : `${eventStartDate}T${eventEndTime}`;

    let recurrenceObj: Recurrence | undefined;
    if (eventRecurrence !== 'none') {
      const safeInterval = Math.max(1, Math.floor(eventInterval || 1));
      const cleanUntil = eventUntil.trim();
      recurrenceObj = {
        freq: eventRecurrence,
        interval: safeInterval,
        ...(cleanUntil ? { until: cleanUntil } : {}),
        ...(eventRecurrence === 'weekly' && eventWeekdays.length > 0
          ? { weekdays: eventWeekdays }
          : {}),
      };
    }

    let courseId: string | undefined;
    let categoryId: string | undefined;
    if (eventOwnerKey.startsWith('course:')) {
      courseId = eventOwnerKey.slice(7);
    } else if (eventOwnerKey.startsWith('category:')) {
      categoryId = eventOwnerKey.slice(9);
    }

    if (editingEvent) {
      const updated: CalEvent = {
        ...editingEvent,
        title: eventTitle.trim(),
        start: startIso,
        end: endIso,
        allDay: eventAllDay,
        color: eventColor,
        location: eventLocation.trim() || undefined,
        recurrence: recurrenceObj,
        notes: eventNotes.trim() || undefined,
        courseId,
        categoryId,
      };
      if (!recurrenceObj) {
        delete updated.recurrence;
      }
      updateEvent(updated);
    } else {
      const created: Omit<CalEvent, 'id'> = {
        title: eventTitle.trim(),
        start: startIso,
        end: endIso,
        allDay: eventAllDay,
        color: eventColor,
        location: eventLocation.trim() || undefined,
        recurrence: recurrenceObj,
        notes: eventNotes.trim() || undefined,
        courseId,
        categoryId,
      };
      if (!recurrenceObj) {
        delete (created as Partial<CalEvent>).recurrence;
      }
      addEvent(created);
    }

    setIsEventModalOpen(false);
  };

  // Başlık Formatı
  const selYear = selectedDate.slice(0, 4);
  const selMonthIndex = parseInt(selectedDate.slice(5, 7), 10) - 1;
  const selMonthName = MONTH_NAMES_TR[selMonthIndex];
  const headerTitle =
    viewMode === 'day'
      ? `${parseInt(selectedDate.slice(8, 10), 10)} ${selMonthName} ${selYear}, ${WEEKDAY_NAMES_TR[weekdayOf(selectedDate)]}`
      : `${selMonthName} ${selYear}`;

  // Tarih aralığını belirleme
  let rangeStart = selectedDate;
  let rangeEnd = selectedDate;

  if (viewMode === 'week') {
    rangeStart = startOfWeek(selectedDate);
    rangeEnd = endOfWeek(selectedDate);
  } else if (viewMode === 'month') {
    const y = parseInt(selectedDate.slice(0, 4), 10);
    const m = parseInt(selectedDate.slice(5, 7), 10);
    const firstDay = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDayNum = new Date(y, m, 0).getDate();
    const lastDay = `${y}-${String(m).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;
    rangeStart = startOfWeek(firstDay);
    rangeEnd = endOfWeek(lastDay);
  }

  // Slot filtreleme (Ders seçiliyse o dersin slotları, kategori/sahipsiz seçiliyse ders oturumları gizlenir, tümü ise hepsi)
  const ownerFilter = parseOwnerFilter(ownerFilterKey);
  let activeSlots = slots;
  if (ownerFilterKey.startsWith('course:')) {
    const cid = ownerFilterKey.slice(7);
    activeSlots = slots.filter((s) => s.courseId === cid);
  } else if (ownerFilterKey.startsWith('category:') || ownerFilterKey === 'none') {
    activeSlots = [];
  }

  // 1. Oturumlar
  const periodSessions = generateSessions(activeSlots, rangeStart, rangeEnd);
  // 2. Etkinlikler (OwnerFilter ile filtrelenir)
  const filteredEvents = filterEventsByOwner(events, ownerFilter);
  const periodEvents = expandEvents(filteredEvents, rangeStart, rangeEnd);
  // 3. Görev son tarihleri (OwnerFilter ile filtrelenir)
  const filteredTasks = filterTasksByOwner(tasks, ownerFilter);
  const periodTaskDues = taskDueEntries(filteredTasks, rangeStart, rangeEnd, {
    includeDone: false,
  });
  // 4. Sınavlar (Ders seçiliyse o dersin sınavları, kategori/sahipsiz seçiliyse gizlenir, tümü ise hepsi)
  let activeExams = exams;
  if (ownerFilterKey.startsWith('course:')) {
    const cid = ownerFilterKey.slice(7);
    activeExams = exams.filter((e) => e.courseId === cid);
  } else if (ownerFilterKey.startsWith('category:') || ownerFilterKey === 'none') {
    activeExams = [];
  }
  const periodExams = sortExams(
    activeExams.filter((e) => e.date >= rangeStart && e.date <= rangeEnd)
  );

  // F-03 Dinamik Saat Aralığı Hesabı (Gün ve Hafta Görünümü)
  const daySessions = periodSessions.filter((s) => s.date === selectedDate);
  const dayEvents = periodEvents.filter(
    (e) => !e.allDay && isEventOccurrenceOnDay(e, selectedDate)
  );
  const dayTasks = periodTaskDues.filter(
    (t) => Boolean(t.time) && t.date === selectedDate
  );
  const dayExams = periodExams.filter((e) => e.date === selectedDate);

  let minHour = 8;
  let maxHour = 22;

  const weekDays = eachDate(rangeStart, rangeEnd);
  const sessionsToScan = viewMode === 'week' ? periodSessions : daySessions;
  const eventsToScan =
    viewMode === 'week' ? periodEvents.filter((e) => !e.allDay) : dayEvents;
  const tasksToScan =
    viewMode === 'week' ? periodTaskDues.filter((t) => Boolean(t.time)) : dayTasks;
  const examsToScan = viewMode === 'week' ? periodExams : dayExams;

  for (const s of sessionsToScan) {
    const sh = parseInt(s.start.slice(0, 2), 10);
    const eh = parseInt(s.end.slice(0, 2), 10);
    if (!Number.isNaN(sh) && sh < minHour) minHour = sh;
    if (!Number.isNaN(eh) && eh > maxHour) maxHour = eh;
  }
  for (const ex of examsToScan) {
    const sh = parseInt(ex.start.slice(0, 2), 10);
    const eh = parseInt(ex.end.slice(0, 2), 10);
    if (!Number.isNaN(sh) && sh < minHour) minHour = sh;
    if (!Number.isNaN(eh) && eh > maxHour) maxHour = eh;
  }
  for (const ev of eventsToScan) {
    if (viewMode === 'day') {
      const times = getEventTimesForDay(ev, selectedDate);
      const sh = Math.floor(times.startMinutes / 60);
      const eh = Math.ceil(times.endMinutes / 60);
      if (!Number.isNaN(sh) && sh < minHour) minHour = sh;
      if (!Number.isNaN(eh) && eh > maxHour) maxHour = Math.min(23, eh);
    } else {
      for (const d of weekDays) {
        if (isEventOccurrenceOnDay(ev, d)) {
          const times = getEventTimesForDay(ev, d);
          const sh = Math.floor(times.startMinutes / 60);
          const eh = Math.ceil(times.endMinutes / 60);
          if (!Number.isNaN(sh) && sh < minHour) minHour = sh;
          if (!Number.isNaN(eh) && eh > maxHour) maxHour = Math.min(23, eh);
        }
      }
    }
  }
  for (const td of tasksToScan) {
    if (td.time) {
      const th = parseInt(td.time.slice(0, 2), 10);
      if (!Number.isNaN(th)) {
        if (th < minHour) minHour = th;
        if (th > maxHour) maxHour = th;
      }
    }
  }

  // 1. Dinamik Saat Bounding (DESIGN_NOW_AND_PAST.md §6.3):
  // Eğer görüntülenen takvim aralığı bugünü içeriyorsa, minHour ve maxHour anlık saati kapsar.
  const isTodayInView =
    (viewMode === 'day' && selectedDate === now.date) ||
    (viewMode === 'week' && weekDays.includes(now.date));

  if (isTodayInView) {
    const nowH = parseInt(now.time.slice(0, 2), 10);
    if (!Number.isNaN(nowH)) {
      if (nowH < minHour) {
        minHour = Math.max(0, nowH - 1);
      }
      if (nowH >= maxHour) {
        maxHour = Math.min(23, nowH + 1);
      }
    }
  }

  const dynamicHours = Array.from(
    { length: maxHour - minHour + 1 },
    (_, i) => minHour + i
  );

  const SLOT_HEIGHT = 48; // px / saat (DESIGN.md: 1 saat = 48px)

  return (
    <div className="container" style={{ paddingBlock: 'var(--sp-5)' }}>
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
          {STRINGS.calendar.printTitle}
        </h1>
        <p className="mono" style={{ fontSize: '9pt', marginTop: '2px' }}>
          Tarih: {now.date}
        </p>
      </div>

      {/* Hafta Görünümü Mobil Uyum ve Yazdırma Stilleri */}
      <style>{`
        @media (max-width: 640px) {
          .cal-week-desktop {
            display: none !important;
          }
          .cal-week-mobile {
            display: flex !important;
            flex-direction: column !important;
            gap: var(--sp-4) !important;
          }
        }
        @media (min-width: 641px) {
          .cal-week-mobile {
            display: none !important;
          }
        }
        @media print {
          .cal-week-mobile {
            display: none !important;
          }
          .cal-week-desktop {
            display: block !important;
          }
        }
      `}</style>

      {/* Üst Araç Çubuğu */}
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
        {/* Navigasyon ve Başlık */}
        <div className="cluster" style={{ gap: 'var(--sp-3)' }}>
          <div className="row" style={{ gap: 'var(--sp-1)' }}>
            <button
              type="button"
              className="btn btn--quiet btn--sm mono"
              onClick={handlePrev}
              aria-label={STRINGS.calendar.prev}
              style={{ padding: '0 var(--sp-2)', fontSize: 'var(--fs-3)' }}
            >
              {STRINGS.calendar.prev}
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={handleToday}
            >
              {STRINGS.calendar.todayBtn}
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--sm mono"
              onClick={handleNext}
              aria-label={STRINGS.calendar.next}
              style={{ padding: '0 var(--sp-2)', fontSize: 'var(--fs-3)' }}
            >
              {STRINGS.calendar.next}
            </button>
          </div>

          <h2 style={{ margin: 0, fontSize: 'var(--fs-4)', letterSpacing: '-0.01em' }}>
            {headerTitle}
          </h2>
        </div>

        {/* Görünüm Modu, Filtre ve Butonlar */}
        <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
          {/* Sahip Filtresi (Ders / Kategori) */}
          <div className="row" style={{ gap: 'var(--sp-2)', alignItems: 'center' }}>
            <span className="caption faint">{STRINGS.calendar.filterLabel}:</span>
            <select
              className="select"
              aria-label={STRINGS.calendar.filterLabel}
              value={ownerFilterKey}
              onChange={(e) => setOwnerFilterKey(e.target.value)}
              style={{ minHeight: '2rem', padding: '0 var(--sp-2)', fontSize: 'var(--fs-1)', width: 'auto' }}
            >
              <option value="all">{STRINGS.calendar.filterAll}</option>
              <option value="none">{STRINGS.calendar.filterUnassigned}</option>
              {courses.length > 0 && (
                <optgroup label={STRINGS.common.coursesGroup}>
                  {courses.map((c) => (
                    <option key={c.id} value={`course:${c.id}`}>
                      {c.code ? `${c.name} (${c.code})` : c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {categories.length > 0 && (
                <optgroup label={STRINGS.common.categoriesGroup}>
                  {categories.map((cat) => (
                    <option key={cat.id} value={`category:${cat.id}`}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="seg" role="radiogroup" aria-label={STRINGS.calendar.viewModeLabel}>
            <label className="seg__opt">
              <input
                type="radio"
                name="cal-view"
                checked={viewMode === 'day'}
                onChange={() => setViewMode('day')}
              />
              <span>{STRINGS.calendar.viewDay}</span>
            </label>
            <label className="seg__opt">
              <input
                type="radio"
                name="cal-view"
                checked={viewMode === 'week'}
                onChange={() => setViewMode('week')}
              />
              <span>{STRINGS.calendar.viewWeek}</span>
            </label>
            <label className="seg__opt">
              <input
                type="radio"
                name="cal-view"
                checked={viewMode === 'month'}
                onChange={() => setViewMode('month')}
              />
              <span>{STRINGS.calendar.viewMonth}</span>
            </label>
          </div>

          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={handleDownloadIcs}
          >
            {STRINGS.calendar.downloadIcs}
          </button>
          {!isNative && (
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => window.print()}
            >
              {STRINGS.calendar.print}
            </button>
          )}
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => openNewEventModal()}
          >
            {STRINGS.calendar.newEvent}
          </button>
        </div>
      </div>

      {/* GÖRÜNÜM: GÜN (Day View) */}
      {viewMode === 'day' && (
        <div
          className={
            selectedDate < now.date
              ? 'cal-col--past'
              : selectedDate === now.date
                ? 'cal-col--today'
                : 'cal-col--future'
          }
          style={{
            border: 'var(--bw) solid var(--rule-strong)',
            backgroundColor:
              selectedDate < now.date
                ? 'var(--paper-past)'
                : selectedDate === now.date
                  ? 'var(--today-wash)'
                  : 'var(--surface)',
          }}
        >
          {/* Tüm Gün Şeridi */}
          {(() => {
            const allDayEvents = periodEvents.filter(
              (e) => e.allDay && isEventOccurrenceOnDay(e, selectedDate)
            );
            const allDayTasks = periodTaskDues.filter(
              (t) => t.date === selectedDate && !t.time
            );

            if (allDayEvents.length === 0 && allDayTasks.length === 0) return null;

            return (
              <div
                style={{
                  display: 'flex',
                  borderBottom: 'var(--bw) solid var(--rule-strong)',
                  backgroundColor:
                    selectedDate < now.date
                      ? 'var(--paper-past)'
                      : selectedDate === now.date
                        ? 'var(--today-wash)'
                        : 'var(--paper)',
                }}
              >
                <div
                  style={{
                    width: 'var(--hour-label-w)',
                    padding: 'var(--sp-2) var(--sp-2)',
                    fontSize: 'var(--fs-0)',
                    color: 'var(--ink-2)',
                    textAlign: 'right',
                    borderRight: 'var(--bw) solid var(--rule)',
                  }}
                >
                  {STRINGS.calendar.allDay}
                </div>
                <div
                  style={{
                    flex: '1 1 auto',
                    padding: 'var(--sp-1) var(--sp-2)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 'var(--sp-1)',
                  }}
                >
                  {allDayEvents.map((ev) => {
                    const isPast = isPastEvent(ev, now.date, now.time);
                    return (
                      <button
                        key={ev.key}
                        type="button"
                        className={`block block--event${isPast ? ' block--past' : ''}`}
                        onClick={() => openEditEventModal(ev.event)}
                        style={{
                          '--c': getEventEffectiveColor(ev.event),
                          cursor: 'pointer',
                          padding: '2px var(--sp-2)',
                        } as React.CSSProperties}
                      >
                        <span className="block__title">{ev.event.title}</span>
                      </button>
                    );
                  })}
                  {allDayTasks.map((td) => {
                    const isPast = isTaskPast(td.task, td, now);
                    return (
                      <button
                        key={td.taskId}
                        type="button"
                        className={`block block--due${isPast ? ' block--past' : ''}`}
                        onClick={() => openTaskDetail(td.task)}
                        style={{
                          padding: '2px var(--sp-2)',
                          cursor: 'pointer',
                          background: 'none',
                          textAlign: 'left',
                        }}
                      >
                        <Stamp isDue />
                        <span className="block__title" style={{ marginLeft: '4px' }}>
                          {td.task.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Dinamik Saat Izgarası (F-03) */}
          <div style={{ position: 'relative' }}>
            {/* Şimdi Çizgisi ve Sol Cetvel Rozeti (Bugün seçiliyse) */}
            {selectedDate === now.date && (() => {
              const [hStr, mStr] = now.time.split(':');
              const curH = parseInt(hStr, 10);
              const curM = parseInt(mStr, 10);
              const curMinutes = curH * 60 + curM;
              const gridStartMinutes = minHour * 60;
              const gridEndMinutes = (maxHour + 1) * 60;
              if (curMinutes >= gridStartMinutes && curMinutes <= gridEndMinutes) {
                const topHours = (curMinutes - gridStartMinutes) / 60;
                const topCalc = `calc(${topHours.toFixed(4)} * var(--hour-h))`;
                return (
                  <>
                    {/* Geçmiş Saatler Gölgesi (Bugün) */}
                    {topHours > 0 && (
                      <div
                        className="cal-today-past-shade"
                        style={{
                          left: 'var(--hour-label-w)',
                          height: topCalc,
                        }}
                      />
                    )}

                    {/* Sol Saat Cetveli "Şimdi" Rozeti */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: 0,
                        width: 'var(--hour-label-w)',
                        pointerEvents: 'none',
                        zIndex: 10,
                      }}
                    >
                      <span
                        className="cal-now-axis-badge"
                        style={{ top: topCalc }}
                        aria-label={`Şu anki saat: ${now.time}`}
                      >
                        {now.time}
                      </span>
                    </div>

                    {/* Kırmızı "Şimdi" Çizgisi */}
                    <div
                      className="cal-now-line"
                      style={{
                        top: topCalc,
                        left: 'var(--hour-label-w)',
                      }}
                    >
                      <span className="cal-now-line__pip" />
                    </div>
                  </>
                );
              }
              return null;
            })()}

            {dynamicHours.map((hour) => {
              const hourStr = `${String(hour).padStart(2, '0')}:00`;

              // Bu saate denk gelen öğeler
              const sessionsInHour = daySessions.filter(
                (s) => parseInt(s.start.slice(0, 2), 10) === hour
              );
              const eventsInHour = dayEvents.filter((e) => {
                const times = getEventTimesForDay(e, selectedDate);
                return Math.floor(times.startMinutes / 60) === hour;
              });
              const tasksInHour = dayTasks.filter(
                (t) => t.time && parseInt(t.time.slice(0, 2), 10) === hour
              );
              const examsInHour = dayExams.filter(
                (ex) => parseInt(ex.start.slice(0, 2), 10) === hour
              );

              return (
                <div
                  key={hour}
                  style={{
                    display: 'flex',
                    minHeight: 'var(--hour-h)',
                    borderBottom: 'var(--bw) solid var(--rule)',
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  {/* Sol Saat Etiketi */}
                  <div
                    className="mono"
                    style={{
                      width: 'var(--hour-label-w)',
                      paddingRight: 'var(--sp-2)',
                      paddingTop: '2px',
                      textAlign: 'right',
                      fontSize: 'var(--fs-0)',
                      color: 'var(--ink-2)',
                      borderRight: 'var(--bw) solid var(--rule)',
                      userSelect: 'none',
                    }}
                  >
                    {hourStr}
                  </div>

                  {/* Sağ İçerik Alanı */}
                  <div
                    style={{
                      flex: '1 1 auto',
                      padding: '2px var(--sp-2)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 'var(--sp-2)',
                      alignItems: 'flex-start',
                      position: 'relative',
                      zIndex: 2,
                    }}
                  >
                    {/* Sınavlar */}
                    {examsInHour.map((ex) => {
                      const course = coursesById.get(ex.courseId);
                      const courseColor = course?.color || 'var(--course-1)';
                      const durationMinutes =
                        parseTimeToMinutes(ex.end) - parseTimeToMinutes(ex.start);
                      const durationLabel = formatDuration(ex.start, ex.end);
                      const blockHeight = Math.max(
                        44,
                        Math.round((durationMinutes / 60) * 48) - 4
                      );
                      const isPast =
                        ex.date < now.date ||
                        (ex.date === now.date && ex.end <= now.time);
                      const isAbsent = ex.status === 'absent';
                      const isCancelled = ex.status === 'cancelled';

                      let blockClass = 'block';
                      if (isAbsent) blockClass += ' block--absent';
                      if (isCancelled) blockClass += ' block--cancelled';
                      if (isPast) blockClass += ' block--past';

                      return (
                        <button
                          key={`exam-${ex.id}`}
                          type="button"
                          className={blockClass}
                          onClick={() => openExamDetail(ex)}
                          style={{
                            '--c': courseColor,
                            cursor: 'pointer',
                            textAlign: 'left',
                            flex: '1 1 200px',
                            minHeight: `${blockHeight}px`,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            zIndex: 2,
                            borderLeft: '4px solid var(--c)',
                          } as React.CSSProperties}
                        >
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 'var(--sp-1)',
                              }}
                            >
                              <span className="block__time mono">
                                {ex.start} – {ex.end}{' '}
                                {durationLabel && (
                                  <span className="faint">({durationLabel})</span>
                                )}
                              </span>
                              <Stamp kind="exam" label="SINAV" />
                            </div>
                            <div className="block__title">
                              {ex.title}{' '}
                              <span className="caption faint">
                                ({course?.name} · {EXAM_TYPE_LABELS_TR[ex.type]})
                              </span>
                            </div>
                          </div>
                          {ex.location && (
                            <div className="caption muted">Yer: {ex.location}</div>
                          )}
                        </button>
                      );
                    })}

                    {/* Ders Oturumları (F-04 Çok Saatlik Süre Gösterimi) */}
                    {sessionsInHour.map((s) => {
                      const course = coursesById.get(s.courseId);
                      const isTracked = isAttendanceTracked(course);
                      const att = attendancesByKey.get(`${s.slotId}|${s.date}`);
                      const isAbsent = att?.status === 'absent';
                      const isCancelled = att?.status === 'cancelled';
                      const isPending =
                        isTracked &&
                        !att &&
                        (s.date < now.date ||
                          (s.date === now.date && s.end <= now.time));

                      const durationMinutes =
                        parseTimeToMinutes(s.end) - parseTimeToMinutes(s.start);
                      const durationLabel = formatDuration(s.start, s.end);
                      // Süreye göre ölçeklenen yükseklik (min 44px, her saat 48px)
                      const blockHeight = Math.max(
                        44,
                        Math.round((durationMinutes / 60) * 48) - 4
                      );

                      let blockClass = 'block';
                      if (isAbsent) blockClass += ' block--absent';
                      if (isCancelled) blockClass += ' block--cancelled';
                      if (isPending) blockClass += ' block--pending';
                      if (s.date < now.date || (s.date === now.date && s.end <= now.time)) {
                        blockClass += ' block--past';
                      } else if (s.date === now.date && s.start <= now.time && now.time < s.end) {
                        blockClass += ' block--in-progress';
                      }

                      return (
                        <button
                          key={`${s.slotId}-${s.date}`}
                          type="button"
                          className={blockClass}
                          onClick={() => openSessionDetail(s)}
                          style={{
                            '--c': course?.color || 'var(--course-1)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            flex: '1 1 200px',
                            minHeight: `${blockHeight}px`,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            zIndex: 2,
                          } as React.CSSProperties}
                        >
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                              }}
                            >
                              <span className="block__time">
                                {s.start} – {s.end}{' '}
                                {durationLabel && (
                                  <span className="faint">({durationLabel})</span>
                                )}
                              </span>
                              <Stamp kind={s.kind} label={s.label} />
                            </div>
                            <div className="block__title">{course?.name}</div>
                          </div>
                          {s.location && (
                            <div className="caption muted">{s.location}</div>
                          )}
                        </button>
                      );
                    })}

                    {/* Etkinlikler (F-04 Süre Gösterimi) */}
                    {eventsInHour.map((ev) => {
                      const times = getEventTimesForDay(ev, selectedDate);
                      const startT = times.startTime;
                      const endT = times.endTime;
                      const durationMinutes = times.endMinutes - times.startMinutes;
                      const durationLabel = formatDuration(startT, endT);
                      const blockHeight = Math.max(
                        44,
                        Math.round((durationMinutes / 60) * 48) - 4
                      );
                      const isPast = isPastEvent(ev, now.date, now.time);

                      return (
                        <button
                          key={`${ev.key}-${selectedDate}`}
                          type="button"
                          className={`block block--event${isPast ? ' block--past' : ''}`}
                          onClick={() => openEditEventModal(ev.event)}
                          style={{
                            '--c': getEventEffectiveColor(ev.event),
                            cursor: 'pointer',
                            textAlign: 'left',
                            flex: '1 1 180px',
                            minHeight: `${blockHeight}px`,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            zIndex: 2,
                          } as React.CSSProperties}
                        >
                          <div>
                            <div className="block__time">
                              {startT} – {endT}{' '}
                              {durationLabel && (
                                <span className="faint">({durationLabel})</span>
                              )}
                            </div>
                            <div className="block__title">{ev.event.title}</div>
                          </div>
                          {ev.event.location && (
                            <div className="caption muted">Yer: {ev.event.location}</div>
                          )}
                        </button>
                      );
                    })}

                    {/* Saatli Görev Son Tarihleri (B-10: 30 dk varsayılan yükseklik) */}
                    {tasksInHour.map((td) => {
                      const isPast = isTaskPast(td.task, td, now);
                      return (
                        <button
                          key={td.taskId}
                          type="button"
                          className={`block block--due${isPast ? ' block--past' : ''}`}
                          onClick={() => openTaskDetail(td.task)}
                          style={{
                            flex: '1 1 160px',
                            minHeight: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 'var(--sp-2)',
                            zIndex: 2,
                            cursor: 'pointer',
                            background: 'none',
                            textAlign: 'left',
                          }}
                        >
                          <Stamp isDue />
                          <span className="block__time mono">{td.time}</span>
                          <span className="block__title truncate">{td.task.title}</span>
                          <PriorityIndicator priority={td.task.priority} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* GÖRÜNÜM: HAFTA (Week View) */}
      {viewMode === 'week' && (() => {
        const hasAnyAllDayInWeek =
          periodEvents.some((e) => e.allDay) ||
          periodTaskDues.some((t) => !t.time);
        const gridHeight = dynamicHours.length * SLOT_HEIGHT;

        return (
          <div>
            {/* Masaüstü: Gerçek Zaman Izgarası (> 640px) */}
            <div
              className="cal-week-desktop"
              style={{
                border: 'var(--bw) solid var(--rule-strong)',
                backgroundColor: 'var(--surface)',
                overflow: 'hidden',
              }}
            >
              {/* 1. Gün Başlıkları Satırı */}
              <div
                style={{
                  display: 'flex',
                  borderBottom: 'var(--bw) solid var(--rule-strong)',
                  backgroundColor: 'var(--paper)',
                }}
              >
                {/* Sol üst köşe boşluğu (Saat ekseni üstü) */}
                <div
                  style={{
                    width: 'var(--hour-label-w)',
                    flexShrink: 0,
                    borderRight: 'var(--bw) solid var(--rule-strong)',
                    backgroundColor: 'var(--paper)',
                  }}
                />

                {/* 7 Gün Başlıkları */}
                <div
                  style={{
                    flex: '1 1 auto',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                  }}
                >
                  {weekDays.map((dayDate) => {
                    const isPast = dayDate < now.date;
                    const isToday = dayDate === now.date;
                    const wDay = weekdayOf(dayDate);
                    const dNum = parseInt(dayDate.slice(8, 10), 10);

                    const headerClass = isPast
                      ? 'cal-day-header--past'
                      : isToday
                        ? 'cal-day-header--today'
                        : 'cal-day-header--future';

                    return (
                      <div
                        key={dayDate}
                        className={headerClass}
                        aria-current={isToday ? 'date' : undefined}
                        style={{
                          padding: 'var(--sp-2) var(--sp-1)',
                          borderRight: 'var(--bw) solid var(--rule)',
                          textAlign: 'center',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '2px',
                        }}
                      >
                        <span className="cal-weekday-text caption">{WEEKDAY_SHORT_TR[wDay]}</span>
                        {isToday ? (
                          <span className="cal-date-badge--today mono">{dNum}</span>
                        ) : (
                          <span className="cal-day-num mono">{dNum}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Tüm Gün Şeridi (Varsa) */}
              {hasAnyAllDayInWeek && (
                <div
                  style={{
                    display: 'flex',
                    borderBottom: 'var(--bw) solid var(--rule-strong)',
                    backgroundColor: 'var(--paper)',
                  }}
                >
                  <div
                    style={{
                      width: 'var(--hour-label-w)',
                      flexShrink: 0,
                      padding: 'var(--sp-2) var(--sp-1)',
                      fontSize: 'var(--fs-0)',
                      color: 'var(--ink-2)',
                      textAlign: 'right',
                      borderRight: 'var(--bw) solid var(--rule-strong)',
                    }}
                  >
                    {STRINGS.calendar.allDay}
                  </div>
                  <div
                    style={{
                      flex: '1 1 auto',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(7, 1fr)',
                    }}
                  >
                    {weekDays.map((dayDate) => {
                      const isPast = dayDate < now.date;
                      const isToday = dayDate === now.date;
                      const colClass = isPast
                        ? 'cal-col--past'
                        : isToday
                          ? 'cal-col--today'
                          : 'cal-col--future';

                      const dayAllDayEvents = periodEvents.filter(
                        (e) => e.allDay && isEventOccurrenceOnDay(e, dayDate)
                      );
                      const dayUntimedTasks = periodTaskDues.filter(
                        (t) => t.date === dayDate && !t.time
                      );

                      return (
                        <div
                          key={dayDate}
                          className={colClass}
                          style={{
                            borderRight: 'var(--bw) solid var(--rule)',
                            padding: '2px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '2px',
                            minHeight: '28px',
                          }}
                        >
                          {dayAllDayEvents.map((ev) => {
                            const isPast = isPastEvent(ev, now.date, now.time);
                            return (
                              <button
                                key={`${ev.key}-${dayDate}`}
                                type="button"
                                className={`block block--event${isPast ? ' block--past' : ''}`}
                                onClick={() => openEditEventModal(ev.event)}
                                style={{
                                  '--c': getEventEffectiveColor(ev.event),
                                  cursor: 'pointer',
                                  padding: '1px var(--sp-1)',
                                  fontSize: 'var(--fs-0)',
                                  textAlign: 'left',
                                } as React.CSSProperties}
                              >
                                <span className="block__title truncate">{ev.event.title}</span>
                              </button>
                            );
                          })}
                          {dayUntimedTasks.map((td) => {
                            const isPast = isTaskPast(td.task, td, now);
                            return (
                              <button
                                key={td.taskId}
                                type="button"
                                className={`block block--due${isPast ? ' block--past' : ''}`}
                                onClick={() => openTaskDetail(td.task)}
                                style={{
                                  padding: '1px var(--sp-1)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                  cursor: 'pointer',
                                  background: 'none',
                                  textAlign: 'left',
                                  width: '100%',
                                }}
                              >
                                <Stamp isDue />
                                <span
                                  className="block__title truncate"
                                  style={{ fontSize: 'var(--fs-0)' }}
                                >
                                  {td.task.title}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Zaman Izgarası Gövdesi (Sol Saatler + Sağ 7 Gün Sütunları) */}
              <div
                style={{
                  display: 'flex',
                  position: 'relative',
                  height: `${gridHeight}px`,
                }}
              >
                {/* Sol Şerit: Saatler Listesi */}
                <div
                  style={{
                    width: 'var(--hour-label-w)',
                    flexShrink: 0,
                    borderRight: 'var(--bw) solid var(--rule-strong)',
                    backgroundColor: 'var(--paper)',
                    position: 'relative',
                  }}
                >
                  {/* Hafta bugünü içeriyorsa sol zaman cetveli anlık dakika rozeti (DESIGN_NOW_AND_PAST.md §6.1) */}
                  {weekDays.includes(now.date) && (() => {
                    const [hStr, mStr] = now.time.split(':');
                    const curH = parseInt(hStr, 10);
                    const curM = parseInt(mStr, 10);
                    const curMinutes = curH * 60 + curM;
                    const gridStartMinutes = minHour * 60;
                    const gridEndMinutes = (maxHour + 1) * 60;
                    if (curMinutes >= gridStartMinutes && curMinutes <= gridEndMinutes) {
                      const topPx = ((curMinutes - gridStartMinutes) / 60) * SLOT_HEIGHT;
                      return (
                        <span
                          className="cal-now-axis-badge"
                          style={{ top: `${topPx}px` }}
                          aria-label={`Şu anki saat: ${now.time}`}
                        >
                          {now.time}
                        </span>
                      );
                    }
                    return null;
                  })()}

                  {dynamicHours.map((h, hIdx) => (
                    <div
                      key={h}
                      style={{
                        position: 'absolute',
                        top: `${hIdx * SLOT_HEIGHT}px`,
                        left: 0,
                        right: 0,
                        height: `${SLOT_HEIGHT}px`,
                        borderBottom: 'var(--bw) solid var(--rule)',
                      }}
                    >
                      <span
                        className="mono"
                        style={{
                          position: 'absolute',
                          top: '-7px',
                          right: 'var(--sp-2)',
                          fontSize: 'var(--fs-0)',
                          color: 'var(--ink-2)',
                          lineHeight: 1,
                        }}
                      >
                        {`${String(h).padStart(2, '0')}:00`}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Sağ Alan: 7 Günlük Sütunlar */}
                <div
                  className="cal-week-grid"
                  style={{
                    flex: '1 1 auto',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    position: 'relative',
                    height: '100%',
                  }}
                >
                  {weekDays.map((dayDate) => {
                    const isPast = dayDate < now.date;
                    const isToday = dayDate === now.date;
                    const colClass = isPast
                      ? 'cal-col--past'
                      : isToday
                        ? 'cal-col--today'
                        : 'cal-col--future';

                    // O güne ait oturumlar
                    const daySessions = periodSessions.filter((s) => s.date === dayDate);
                    // O güne ait saatli etkinlikler
                    const dayTimedEvents = periodEvents.filter(
                      (e) => !e.allDay && isEventOccurrenceOnDay(e, dayDate)
                    );
                    // O güne ait saatli görevler
                    const dayTimedTasks = periodTaskDues.filter(
                      (t) => t.date === dayDate && Boolean(t.time)
                    );
                    // O güne ait sınavlar
                    const dayExams = periodExams.filter((e) => e.date === dayDate);

                    const entries: TimedGridEntry[] = [];
                    for (const ex of dayExams) {
                      const st = parseTimeToMinutes(ex.start);
                      const en = parseTimeToMinutes(ex.end);
                      entries.push({
                        id: `ex-${ex.id}`,
                        startMinutes: st,
                        endMinutes: Math.max(st + 30, en),
                        type: 'exam',
                        exam: ex,
                      });
                    }
                    for (const s of daySessions) {
                      const st = parseTimeToMinutes(s.start);
                      const en = parseTimeToMinutes(s.end);
                      entries.push({
                        id: `s-${s.slotId}-${s.date}`,
                        startMinutes: st,
                        endMinutes: Math.max(st + 30, en),
                        type: 'session',
                        session: s,
                      });
                    }
                    for (const ev of dayTimedEvents) {
                      const times = getEventTimesForDay(ev, dayDate);
                      entries.push({
                        id: `ev-${ev.key}-${dayDate}`,
                        startMinutes: times.startMinutes,
                        endMinutes: Math.max(times.startMinutes + 30, times.endMinutes),
                        type: 'event',
                        event: ev.event,
                        eventOccurrence: ev,
                        displayStartTime: times.startTime,
                        displayEndTime: times.endTime,
                      });
                    }
                    for (const td of dayTimedTasks) {
                      const st = parseTimeToMinutes(td.time!);
                      entries.push({
                        id: `t-${td.taskId}`,
                        startMinutes: st,
                        endMinutes: st + 30,
                        type: 'task',
                        taskDue: td,
                      });
                    }

                    const positioned = layoutTimedEntries(
                      entries,
                      minHour * 60,
                      SLOT_HEIGHT
                    );

                    let todayTopPx: number | null = null;
                    if (isToday) {
                      const [hStr, mStr] = now.time.split(':');
                      const curH = parseInt(hStr, 10);
                      const curM = parseInt(mStr, 10);
                      const curMinutes = curH * 60 + curM;
                      const gridStartMinutes = minHour * 60;
                      const gridEndMinutes = (maxHour + 1) * 60;
                      if (curMinutes >= gridStartMinutes && curMinutes <= gridEndMinutes) {
                        todayTopPx =
                          ((curMinutes - gridStartMinutes) / 60) * SLOT_HEIGHT;
                      }
                    }

                    return (
                      <div
                        key={dayDate}
                        className={colClass}
                        style={{
                          position: 'relative',
                          height: '100%',
                          borderRight: 'var(--bw) solid var(--rule)',
                        }}
                      >
                        {/* Bugün geçmiş saatler gölgesi (DESIGN_NOW_AND_PAST) */}
                        {isToday && todayTopPx !== null && todayTopPx > 0 && (
                          <div
                            className="cal-today-past-shade"
                            style={{ height: `${todayTopPx}px` }}
                          />
                        )}

                        {/* Saat ve Yarım Saat Arka Plan Çizgileri */}
                        {dynamicHours.map((_, hIdx) => (
                          <React.Fragment key={hIdx}>
                            {/* Tam saat çizgisi */}
                            <div
                              style={{
                                position: 'absolute',
                                top: `${hIdx * SLOT_HEIGHT}px`,
                                left: 0,
                                right: 0,
                                height: '1px',
                                borderTop: 'var(--bw) solid var(--rule)',
                                pointerEvents: 'none',
                                zIndex: 1,
                              }}
                            />
                            {/* Yarım saat çizgisi */}
                            <div
                              style={{
                                position: 'absolute',
                                top: `${hIdx * SLOT_HEIGHT + SLOT_HEIGHT / 2}px`,
                                left: 0,
                                right: 0,
                                height: '1px',
                                borderTop: 'var(--bw) dotted var(--rule-faint)',
                                pointerEvents: 'none',
                                zIndex: 1,
                              }}
                            />
                          </React.Fragment>
                        ))}

                        {/* Şimdi Çizgisi (Bugün sütununda) */}
                        {isToday && todayTopPx !== null && (
                          <div
                            className="cal-now-line"
                            style={{ top: `${todayTopPx}px` }}
                          >
                            <span className="cal-now-line__pip" />
                          </div>
                        )}

                        {/* Yerleştirilen Bloklar */}
                        {positioned.map((entry) => {
                          if (entry.type === 'exam' && entry.exam) {
                            const ex = entry.exam;
                            const course = coursesById.get(ex.courseId);
                            const courseColor = course?.color || 'var(--course-1)';
                            const isPast =
                              ex.date < now.date ||
                              (ex.date === now.date && ex.end <= now.time);
                            const isAbsent = ex.status === 'absent';
                            const isCancelled = ex.status === 'cancelled';

                            let blockClass = 'block';
                            if (isAbsent) blockClass += ' block--absent';
                            if (isCancelled) blockClass += ' block--cancelled';
                            if (isPast) blockClass += ' block--past';

                            return (
                              <button
                                key={entry.id}
                                type="button"
                                className={blockClass}
                                onClick={() => openExamDetail(ex)}
                                style={{
                                  position: 'absolute',
                                  top: `${entry.top}px`,
                                  height: `${entry.height}px`,
                                  left: `${entry.leftPercent}%`,
                                  width: `calc(${entry.widthPercent}% - 2px)`,
                                  overflow: 'hidden',
                                  boxSizing: 'border-box',
                                  '--c': courseColor,
                                  borderLeft: '4px solid var(--c)',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  zIndex: 2,
                                  padding: '2px var(--sp-1)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  justifyContent: 'space-between',
                                } as React.CSSProperties}
                              >
                                {entry.height < 36 ? (
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 'var(--sp-1)',
                                      lineHeight: 1,
                                      overflow: 'hidden',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <span
                                      className="block__time mono"
                                      style={{ fontSize: 'var(--fs-0)', flexShrink: 0 }}
                                    >
                                      {ex.start}
                                    </span>
                                    <Stamp kind="exam" label="SINAV" />
                                    <span
                                      className="block__title truncate"
                                      style={{
                                        fontSize: 'var(--fs-0)',
                                        fontWeight: 600,
                                        flex: '1 1 auto',
                                      }}
                                    >
                                      {ex.title}
                                    </span>
                                  </div>
                                ) : (
                                  <>
                                    <div>
                                      <div
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          lineHeight: 1.1,
                                        }}
                                      >
                                        <span
                                          className="block__time mono"
                                          style={{ fontSize: 'var(--fs-0)' }}
                                        >
                                          {ex.start}
                                        </span>
                                        <Stamp kind="exam" label="SINAV" />
                                      </div>
                                      <div
                                        className="block__title truncate"
                                        style={{
                                          fontSize: 'var(--fs-1)',
                                          marginTop: '2px',
                                          fontWeight: 600,
                                        }}
                                      >
                                        {ex.title}
                                      </div>
                                    </div>
                                    {entry.height >= 56 && ex.location && (
                                      <div
                                        className="caption muted truncate"
                                        style={{ fontSize: 'var(--fs-0)' }}
                                      >
                                        Yer: {ex.location}
                                      </div>
                                    )}
                                  </>
                                )}
                              </button>
                            );
                          }

                          if (entry.type === 'session' && entry.session) {
                            const s = entry.session;
                            const course = coursesById.get(s.courseId);
                            const isTracked = isAttendanceTracked(course);
                            const att = attendancesByKey.get(`${s.slotId}|${s.date}`);
                            const isAbsent = att?.status === 'absent';
                            const isCancelled = att?.status === 'cancelled';
                            const isPending =
                              isTracked &&
                              !att &&
                              (s.date < now.date ||
                                (s.date === now.date && s.end <= now.time));

                            let blockClass = 'block';
                            if (isAbsent) blockClass += ' block--absent';
                            if (isCancelled) blockClass += ' block--cancelled';
                            if (isPending) blockClass += ' block--pending';
                            if (s.date < now.date || (s.date === now.date && s.end <= now.time)) {
                              blockClass += ' block--past';
                            } else if (s.date === now.date && s.start <= now.time && now.time < s.end) {
                              blockClass += ' block--in-progress';
                            }

                            return (
                              <button
                                key={entry.id}
                                type="button"
                                className={blockClass}
                                onClick={() => openSessionDetail(s)}
                                style={{
                                  position: 'absolute',
                                  top: `${entry.top}px`,
                                  height: `${entry.height}px`,
                                  left: `${entry.leftPercent}%`,
                                  width: `calc(${entry.widthPercent}% - 2px)`,
                                  overflow: 'hidden',
                                  boxSizing: 'border-box',
                                  '--c': course?.color || 'var(--course-1)',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  zIndex: 2,
                                  padding: '2px var(--sp-1)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  justifyContent: 'space-between',
                                } as React.CSSProperties}
                              >
                                {entry.height < 36 ? (
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 'var(--sp-1)',
                                      lineHeight: 1,
                                      overflow: 'hidden',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <span
                                      className="block__time mono"
                                      style={{ fontSize: 'var(--fs-0)', flexShrink: 0 }}
                                    >
                                      {s.start}
                                    </span>
                                    <span
                                      className="block__title truncate"
                                      style={{
                                        fontSize: 'var(--fs-0)',
                                        fontWeight: 600,
                                        flex: '1 1 auto',
                                      }}
                                    >
                                      {course?.name}
                                    </span>
                                  </div>
                                ) : (
                                  <>
                                    <div>
                                      <div
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          lineHeight: 1.1,
                                        }}
                                      >
                                        <span
                                          className="block__time mono"
                                          style={{ fontSize: 'var(--fs-0)' }}
                                        >
                                          {s.start}
                                        </span>
                                        <Stamp kind={s.kind} label={s.label} />
                                      </div>
                                      <div
                                        className="block__title truncate"
                                        style={{
                                          fontSize: 'var(--fs-1)',
                                          marginTop: '2px',
                                          fontWeight: 600,
                                        }}
                                      >
                                        {course?.name}
                                      </div>
                                    </div>
                                    {entry.height >= 56 && s.location && (
                                      <div
                                        className="caption muted truncate"
                                        style={{ fontSize: 'var(--fs-0)' }}
                                      >
                                        {s.location}
                                      </div>
                                    )}
                                  </>
                                )}
                              </button>
                            );
                          }

                          if (entry.type === 'event' && entry.event) {
                            const ev = entry.event;
                            const startTime = entry.displayStartTime || (ev.start.includes('T')
                              ? ev.start.slice(11, 16)
                              : '');
                            const isPast = isPastEvent(
                              entry.eventOccurrence ?? ev,
                              now.date,
                              now.time
                            );

                            return (
                              <button
                                key={entry.id}
                                type="button"
                                className={`block block--event${isPast ? ' block--past' : ''}`}
                                onClick={() => openEditEventModal(ev)}
                                style={{
                                  position: 'absolute',
                                  top: `${entry.top}px`,
                                  height: `${entry.height}px`,
                                  left: `${entry.leftPercent}%`,
                                  width: `calc(${entry.widthPercent}% - 2px)`,
                                  overflow: 'hidden',
                                  boxSizing: 'border-box',
                                  '--c': getEventEffectiveColor(ev),
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  zIndex: 2,
                                  padding: '2px var(--sp-1)',
                                } as React.CSSProperties}
                              >
                                {entry.height < 36 ? (
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 'var(--sp-1)',
                                      lineHeight: 1,
                                      overflow: 'hidden',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {startTime && (
                                      <span
                                        className="block__time mono"
                                        style={{ fontSize: 'var(--fs-0)', flexShrink: 0 }}
                                      >
                                        {startTime}
                                      </span>
                                    )}
                                    <span
                                      className="block__title truncate"
                                      style={{ fontSize: 'var(--fs-0)', flex: '1 1 auto' }}
                                    >
                                      {ev.title}
                                    </span>
                                  </div>
                                ) : (
                                  <>
                                    {startTime && (
                                      <div
                                        className="block__time mono"
                                        style={{ fontSize: 'var(--fs-0)', lineHeight: 1.1 }}
                                      >
                                        {startTime}
                                      </div>
                                    )}
                                    <div
                                      className="block__title truncate"
                                      style={{ fontSize: 'var(--fs-1)' }}
                                    >
                                      {ev.title}
                                    </div>
                                    {entry.height >= 56 && ev.location && (
                                      <div
                                        className="caption muted truncate"
                                        style={{ fontSize: 'var(--fs-0)' }}
                                      >
                                        Yer: {ev.location}
                                      </div>
                                    )}
                                  </>
                                )}
                              </button>
                            );
                          }

                          if (entry.type === 'task' && entry.taskDue) {
                            const td = entry.taskDue;
                            const isPast = isTaskPast(td.task, td, now);

                            return (
                              <button
                                key={entry.id}
                                type="button"
                                className={`block block--due${isPast ? ' block--past' : ''}`}
                                onClick={() => openTaskDetail(td.task)}
                                style={{
                                  position: 'absolute',
                                  top: `${entry.top}px`,
                                  height: `${entry.height}px`,
                                  left: `${entry.leftPercent}%`,
                                  width: `calc(${entry.widthPercent}% - 2px)`,
                                  overflow: 'hidden',
                                  boxSizing: 'border-box',
                                  zIndex: 2,
                                  padding: '2px var(--sp-1)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 'var(--sp-1)',
                                  cursor: 'pointer',
                                  background: 'none',
                                  textAlign: 'left',
                                }}
                              >
                                <Stamp isDue />
                                <span
                                  className="block__time mono"
                                  style={{ fontSize: 'var(--fs-0)' }}
                                >
                                  {td.time}
                                </span>
                                <span
                                  className="block__title truncate"
                                  style={{ fontSize: 'var(--fs-0)', flex: '1 1 auto' }}
                                >
                                  {td.task.title}
                                </span>
                              </button>
                            );
                          }

                          return null;
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mobil: Dikey Liste / Ajanda Görünümü (<= 640px) */}
            <div className="cal-week-mobile">
              {weekDays.map((dayDate) => {
                const isPast = dayDate < now.date;
                const isToday = dayDate === now.date;
                const wDay = weekdayOf(dayDate);
                const dNum = parseInt(dayDate.slice(8, 10), 10);

                const cardBg = isToday
                  ? 'var(--today-wash)'
                  : isPast
                    ? 'var(--paper-past)'
                    : 'var(--surface)';

                const headerBg = isToday
                  ? 'var(--today-wash)'
                  : isPast
                    ? 'var(--paper-past)'
                    : 'var(--paper)';

                const wSessions = periodSessions.filter((s) => s.date === dayDate);
                const wEvents = periodEvents.filter((e) => isEventOccurrenceOnDay(e, dayDate));
                const wTasks = periodTaskDues.filter((t) => t.date === dayDate);
                const wExams = periodExams.filter((e) => e.date === dayDate);

                const hasItems =
                  wSessions.length > 0 || wEvents.length > 0 || wTasks.length > 0 || wExams.length > 0;

                return (
                  <div
                    key={dayDate}
                    style={{
                      border: 'var(--bw) solid var(--rule-strong)',
                      backgroundColor: cardBg,
                      borderRadius: 'var(--radius-1)',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Gün Başlığı */}
                    <div
                      style={{
                        padding: 'var(--sp-2) var(--sp-3)',
                        borderBottom: 'var(--bw) solid var(--rule)',
                        backgroundColor: headerBg,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--sp-2)',
                      }}
                    >
                      <span
                        className="bold"
                        style={{
                          color: isPast
                            ? 'var(--ink-3)'
                            : isToday
                              ? 'var(--ink)'
                              : 'var(--ink-2)',
                        }}
                      >
                        {WEEKDAY_NAMES_TR[wDay]}
                      </span>
                      {isToday ? (
                        <span className="cal-date-badge--today mono">{dNum}</span>
                      ) : (
                        <span
                          className="mono"
                          style={{
                            color: isPast ? 'var(--ink-3)' : 'var(--ink)',
                            fontWeight: 600,
                          }}
                        >
                          {dNum}
                        </span>
                      )}
                      <span
                        className="caption faint"
                        style={{ color: isPast ? 'var(--ink-3)' : undefined }}
                      >
                        {MONTH_NAMES_TR[parseInt(dayDate.slice(5, 7), 10) - 1]}
                      </span>
                    </div>

                    {/* Günün Öğeleri */}
                    <div
                      style={{
                        padding: 'var(--sp-2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 'var(--sp-2)',
                      }}
                    >
                      {!hasItems ? (
                        <div className="caption faint" style={{ padding: 'var(--sp-1) var(--sp-2)' }}>
                          {STRINGS.calendar.noItemsInDay}
                        </div>
                      ) : (
                        <>
                          {/* Sınavlar */}
                          {wExams.map((ex) => {
                            const course = coursesById.get(ex.courseId);
                            const courseColor = course?.color || 'var(--course-1)';
                            const isPast =
                              ex.date < now.date ||
                              (ex.date === now.date && ex.end <= now.time);
                            const isAbsent = ex.status === 'absent';
                            const isCancelled = ex.status === 'cancelled';

                            let blockClass = 'block';
                            if (isAbsent) blockClass += ' block--absent';
                            if (isCancelled) blockClass += ' block--cancelled';
                            if (isPast) blockClass += ' block--past';

                            return (
                              <button
                                key={`m-exam-${ex.id}`}
                                type="button"
                                className={blockClass}
                                onClick={() => openExamDetail(ex)}
                                style={{
                                  '--c': courseColor,
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  width: '100%',
                                  borderLeft: '4px solid var(--c)',
                                } as React.CSSProperties}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                  }}
                                >
                                  <span className="block__time mono">{ex.start} – {ex.end}</span>
                                  <Stamp kind="exam" label="SINAV" />
                                </div>
                                <div className="block__title truncate">
                                  {ex.title}{' '}
                                  <span className="caption faint">
                                    ({course?.name} · {EXAM_TYPE_LABELS_TR[ex.type]})
                                  </span>
                                </div>
                                {ex.location && (
                                  <div className="caption muted truncate">Yer: {ex.location}</div>
                                )}
                              </button>
                            );
                          })}

                          {/* Oturumlar */}
                          {wSessions.map((s) => {
                            const course = coursesById.get(s.courseId);
                            const isTracked = isAttendanceTracked(course);
                            const att = attendancesByKey.get(`${s.slotId}|${s.date}`);
                            const isAbsent = att?.status === 'absent';
                            const isCancelled = att?.status === 'cancelled';
                            const isPending =
                              isTracked &&
                              !att &&
                              (s.date < now.date ||
                                (s.date === now.date && s.end <= now.time));

                            let blockClass = 'block';
                            if (isAbsent) blockClass += ' block--absent';
                            if (isCancelled) blockClass += ' block--cancelled';
                            if (isPending) blockClass += ' block--pending';
                            if (s.date < now.date || (s.date === now.date && s.end <= now.time)) {
                              blockClass += ' block--past';
                            } else if (s.date === now.date && s.start <= now.time && now.time < s.end) {
                              blockClass += ' block--in-progress';
                            }

                            return (
                              <button
                                key={`${s.slotId}-${s.date}`}
                                type="button"
                                className={blockClass}
                                onClick={() => openSessionDetail(s)}
                                style={{
                                  '--c': course?.color || 'var(--course-1)',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  width: '100%',
                                } as React.CSSProperties}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                  }}
                                >
                                  <span className="block__time mono">{s.start} – {s.end}</span>
                                  <Stamp kind={s.kind} label={s.label} />
                                </div>
                                <div className="block__title truncate">{course?.name}</div>
                                {s.location && (
                                  <div className="caption muted truncate">{s.location}</div>
                                )}
                              </button>
                            );
                          })}

                          {/* Etkinlikler */}
                          {wEvents.map((ev) => {
                            const isPast = isPastEvent(ev, now.date, now.time);
                            const times = getEventTimesForDay(ev, dayDate);
                            return (
                              <button
                                key={`${ev.key}-${dayDate}`}
                                type="button"
                                className={`block block--event${isPast ? ' block--past' : ''}`}
                                onClick={() => openEditEventModal(ev.event)}
                                style={{
                                  '--c': getEventEffectiveColor(ev.event),
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  width: '100%',
                                } as React.CSSProperties}
                              >
                                {!ev.allDay && (
                                  <div className="block__time mono">
                                    {times.startTime} – {times.endTime}
                                  </div>
                                )}
                                <div className="block__title truncate">{ev.event.title}</div>
                                {ev.event.location && (
                                  <div className="caption muted truncate">Yer: {ev.event.location}</div>
                                )}
                              </button>
                            );
                          })}

                          {/* Görevler */}
                          {wTasks.map((td) => {
                            const isPast = isTaskPast(td.task, td, now);
                            return (
                              <button
                                key={td.taskId}
                                type="button"
                                className={`block block--due${isPast ? ' block--past' : ''}`}
                                onClick={() => openTaskDetail(td.task)}
                                style={{
                                  width: '100%',
                                  cursor: 'pointer',
                                  background: 'none',
                                  textAlign: 'left',
                                  padding: '2px var(--sp-1)',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 'var(--sp-1)',
                                  }}
                                >
                                  <Stamp isDue />
                                  {td.time && (
                                    <span className="block__time mono">{td.time}</span>
                                  )}
                                  <span
                                    className="block__title truncate"
                                    style={{ fontSize: 'var(--fs-0)' }}
                                  >
                                    {td.task.title}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* GÖRÜNÜM: AY (Month View) */}
      {viewMode === 'month' && (
        <div
          style={{
            border: 'var(--bw) solid var(--rule-strong)',
            backgroundColor: 'var(--surface)',
          }}
        >
          {/* Gün Başlıkları (Pzt - Paz) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              borderBottom: 'var(--bw) solid var(--rule-strong)',
              backgroundColor: 'var(--paper)',
              textAlign: 'center',
              paddingBlock: 'var(--sp-2)',
            }}
          >
            {WEEKDAY_SHORT_TR.map((name) => (
              <div
                key={name}
                className="caption"
                style={{ fontWeight: 600, minWidth: 0, overflow: 'hidden' }}
              >
                {name}
              </div>
            ))}
          </div>

          {/* Ay Hücreleri Izgarası */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            }}
          >
            {eachDate(rangeStart, rangeEnd).map((dayDate) => {
              const isToday = dayDate === now.date;
              const isCurrentMonth = dayDate.slice(5, 7) === selectedDate.slice(5, 7);
              const dNum = parseInt(dayDate.slice(8, 10), 10);

              const mSessions = periodSessions.filter((s) => s.date === dayDate);
              const mEvents = periodEvents.filter((e) => isEventOccurrenceOnDay(e, dayDate));
              const mTasks = periodTaskDues.filter((t) => t.date === dayDate);
              const mExams = periodExams.filter((e) => e.date === dayDate);

              const totalItems = mSessions.length + mEvents.length + mTasks.length + mExams.length;
              const displayedExams = mExams.slice(0, 1);
              const displayedSessions = mSessions.slice(0, 2 - displayedExams.length);
              const displayedEvents = mEvents.slice(
                0,
                Math.max(0, 3 - displayedExams.length - displayedSessions.length)
              );
              const remainingCount =
                totalItems -
                (displayedExams.length + displayedSessions.length + displayedEvents.length);

              return (
                <div
                  key={dayDate}
                  onClick={() => {
                    setSelectedDate(dayDate);
                    setViewMode('day');
                  }}
                  style={{
                    minWidth: 0,
                    overflow: 'hidden',
                    minHeight: 'var(--month-cell-min-h)',
                    borderRight: 'var(--bw) solid var(--rule)',
                    borderBottom: 'var(--bw) solid var(--rule)',
                    padding: 'var(--sp-1)',
                    backgroundColor: isToday
                      ? 'var(--today-wash)'
                      : isCurrentMonth
                        ? 'var(--surface)'
                        : 'var(--paper)',
                    cursor: 'pointer',
                    opacity: isCurrentMonth ? 1 : 0.6,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    {isToday ? (
                      <span className="cal-date-badge--today mono">{dNum}</span>
                    ) : (
                      <span
                        className="mono"
                        style={{
                          fontWeight: 500,
                          fontSize: 'var(--fs-1)',
                        }}
                      >
                        {dNum}
                      </span>
                    )}
                    {totalItems > 0 && (
                      <span className="caption faint" style={{ fontSize: 'var(--fs-0)' }}>
                        {totalItems}
                      </span>
                    )}
                  </div>

                  {/* Özet Mini Bloklar */}
                  <div
                    style={{
                      marginTop: 'var(--sp-1)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    {displayedExams.map((ex) => {
                      const course = coursesById.get(ex.courseId);
                      return (
                        <div
                          key={`m-exam-${ex.id}`}
                          style={{
                            fontSize: 'var(--fs-0)',
                            lineHeight: 1.2,
                            padding: '1px 3px',
                            borderLeft: `3px solid ${course?.color || 'var(--ink)'}`,
                            backgroundColor: 'var(--ink)',
                            color: 'var(--paper)',
                            fontWeight: 700,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          [SINAV] {ex.title}
                        </div>
                      );
                    })}
                    {displayedSessions.map((s) => {
                      const course = coursesById.get(s.courseId);
                      return (
                        <div
                          key={`${s.slotId}-${s.date}`}
                          style={{
                            fontSize: 'var(--fs-0)',
                            lineHeight: 1.2,
                            padding: '1px 3px',
                            borderLeft: `3px solid ${course?.color || 'var(--ink)'}`,
                            backgroundColor: 'var(--paper)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {s.start} {course?.name}
                        </div>
                      );
                    })}
                    {displayedEvents.map((ev) => (
                      <div
                        key={`${ev.key}-${dayDate}`}
                        style={{
                          fontSize: 'var(--fs-0)',
                          lineHeight: 1.2,
                          padding: '1px 3px',
                          border: `1px solid ${getEventEffectiveColor(ev.event)}`,
                          backgroundColor: 'var(--surface)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {ev.event.title}
                      </div>
                    ))}
                    {remainingCount > 0 && (
                      <div className="caption faint" style={{ fontSize: 'var(--fs-0)' }}>
                        {STRINGS.calendar.moreItems(remainingCount)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ETKİNLİK EKLE / DÜZENLE MODAL (SheetModal) */}
      <SheetModal
        isOpen={isEventModalOpen}
        title={editingEvent ? STRINGS.calendar.editEvent : STRINGS.calendar.newEvent}
        onClose={() => setIsEventModalOpen(false)}
      >
        <form onSubmit={handleSaveEvent} className="stack" style={{ gap: 'var(--sp-4)' }}>
          {eventError && (
            <div
              className="field__error"
              style={{
                padding: 'var(--sp-2) var(--sp-3)',
                backgroundColor: 'var(--red-tint)',
                borderLeft: '3px solid var(--red)',
                borderRadius: 'var(--radius-1)',
              }}
            >
              {eventError}
            </div>
          )}

          <div className="field">
            <label className="field__label">{STRINGS.calendar.eventTitle}</label>
            <input
              type="text"
              className="input"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.calendar.ownerSelectLabel}</label>
            <select
              className="select"
              value={eventOwnerKey}
              onChange={(e) => handleOwnerChange(e.target.value)}
            >
              <option value="">{STRINGS.calendar.filterUnassigned}</option>
              {courses.length > 0 && (
                <optgroup label={STRINGS.common.coursesGroup}>
                  {courses.map((c) => (
                    <option key={c.id} value={`course:${c.id}`}>
                      {c.code ? `${c.name} (${c.code})` : c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {categories.length > 0 && (
                <optgroup label={STRINGS.common.categoriesGroup}>
                  {categories.map((cat) => (
                    <option key={cat.id} value={`category:${cat.id}`}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="row" style={{ gap: 'var(--sp-3)' }}>
            <div className="field grow">
              <label className="field__label">{STRINGS.calendar.startDate}</label>
              <input
                type="date"
                className="input"
                value={eventStartDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="row" style={{ gap: 'var(--sp-3)', alignItems: 'center' }}>
            <label className="row" style={{ gap: 'var(--sp-2)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                className="check"
                checked={eventAllDay}
                onChange={(e) => setEventAllDay(e.target.checked)}
              />
              <span style={{ fontSize: 'var(--fs-1)', fontWeight: 600 }}>
                {STRINGS.calendar.allDay}
              </span>
            </label>
          </div>

          {!eventAllDay && (
            <div className="row" style={{ gap: 'var(--sp-3)' }}>
              <div className="field grow">
                <label className="field__label">{STRINGS.calendar.startTime}</label>
                <input
                  type="time"
                  className="input"
                  value={eventStartTime}
                  onChange={(e) => setEventStartTime(e.target.value)}
                  required
                />
              </div>
              <div className="field grow">
                <label className="field__label">{STRINGS.calendar.endTime}</label>
                <input
                  type="time"
                  className="input"
                  value={eventEndTime}
                  onChange={(e) => setEventEndTime(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="field">
            <label className="field__label">{STRINGS.calendar.color}</label>
            <ColorPicker value={eventColor} onChange={setEventColor} />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.calendar.recurrence}</label>
            <select
              className="select"
              value={eventRecurrence}
              onChange={(e) =>
                setEventRecurrence(
                  e.target.value as 'none' | 'daily' | 'weekly' | 'monthly'
                )
              }
            >
              <option value="none">{STRINGS.calendar.recurrenceNone}</option>
              <option value="daily">{STRINGS.calendar.recurrenceDaily}</option>
              <option value="weekly">{STRINGS.calendar.recurrenceWeekly}</option>
              <option value="monthly">{STRINGS.calendar.recurrenceMonthly}</option>
            </select>
          </div>

          {eventRecurrence !== 'none' && (
            <div className="row" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
              <div className="field" style={{ minWidth: '150px', flex: '1 1 150px' }}>
                <label className="field__label">{STRINGS.calendar.recurrenceInterval}</label>
                <div className="row" style={{ gap: 'var(--sp-2)', alignItems: 'center' }}>
                  <span style={{ fontSize: 'var(--fs-1)', color: 'var(--ink-2)' }}>
                    {STRINGS.calendar.recurrenceIntervalPrefix}
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    className="input"
                    style={{ width: '64px' }}
                    value={eventInterval}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setEventInterval(Number.isFinite(val) && val >= 1 ? val : 1);
                    }}
                  />
                  <span style={{ fontSize: 'var(--fs-1)', color: 'var(--ink-2)' }}>
                    {eventRecurrence === 'daily'
                      ? STRINGS.calendar.recurrenceIntervalDay
                      : eventRecurrence === 'weekly'
                      ? STRINGS.calendar.recurrenceIntervalWeek
                      : STRINGS.calendar.recurrenceIntervalMonth}
                  </span>
                </div>
              </div>

              <div className="field" style={{ minWidth: '180px', flex: '1 1 180px' }}>
                <label className="field__label">{STRINGS.calendar.recurrenceUntil}</label>
                <input
                  type="date"
                  className="input"
                  min={eventStartDate}
                  value={eventUntil}
                  onChange={(e) => setEventUntil(e.target.value)}
                />
                <span className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
                  {STRINGS.calendar.recurrenceUntilHint}
                </span>
              </div>
            </div>
          )}

          {eventRecurrence === 'weekly' && (() => {
            const startW = isValidDate(eventStartDate) ? weekdayOf(eventStartDate) : null;
            const isStartWeekdayIncluded = startW === null || eventWeekdays.includes(startW);
            return (
              <div className="field">
                <label className="field__label">{STRINGS.calendar.recurrenceWeekdays}</label>
                <div className="seg" role="group" aria-label={STRINGS.calendar.recurrenceWeekdays}>
                  {WEEKDAY_SHORT_TR.map((shortName, idx) => {
                    const w = idx as Weekday;
                    const isChecked = eventWeekdays.includes(w);
                    return (
                      <label
                        key={shortName}
                        className="seg__opt"
                        title={WEEKDAY_NAMES_TR[idx]}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleEventWeekday(w)}
                        />
                        <span>{shortName}</span>
                      </label>
                    );
                  })}
                </div>
                {!isStartWeekdayIncluded && startW !== null && (
                  <div
                    className="caption"
                    style={{
                      padding: 'var(--sp-2)',
                      backgroundColor: 'var(--sunken)',
                      borderRadius: 'var(--radius-1)',
                      marginTop: 'var(--sp-2)',
                      color: 'var(--ink-2)',
                    }}
                  >
                    {STRINGS.calendar.recurrenceStartDateMismatch(WEEKDAY_NAMES_TR[startW])}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="field">
            <label className="field__label">{STRINGS.calendar.location}</label>
            <input
              type="text"
              className="input"
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
              placeholder="Örn: Spor Salonu, Kütüphane, Amfi B..."
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.calendar.notes}</label>
            <textarea
              className="textarea"
              value={eventNotes}
              onChange={(e) => setEventNotes(e.target.value)}
              rows={3}
            />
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
            {editingEvent ? (
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  if (window.confirm(STRINGS.calendar.confirmDeleteEvent)) {
                    deleteEvent(editingEvent.id);
                    setIsEventModalOpen(false);
                  }
                }}
              >
                {STRINGS.calendar.deleteEvent}
              </button>
            ) : (
              <div />
            )}

            <div className="row" style={{ gap: 'var(--sp-2)' }}>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setIsEventModalOpen(false)}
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

      {/* DERS OTURUMU DETAY / DEVAMSIZLIK MODAL (SheetModal) */}
      {selectedSession && (() => {
        const course = coursesById.get(selectedSession.courseId);
        const isTracked = isAttendanceTracked(course);
        const attKey = `${selectedSession.slotId}|${selectedSession.date}`;
        const att = attendancesByKey.get(attKey);
        const isFuture =
          selectedSession.date > now.date ||
          (selectedSession.date === now.date && selectedSession.start > now.time);

        return (
          <SheetModal
            isOpen={Boolean(selectedSession)}
            title={course?.name || 'Ders Oturumu'}
            onClose={() => {
              setSelectedSession(null);
              setSessionNote('');
            }}
          >
            <div className="stack" style={{ gap: 'var(--sp-4)' }}>
              <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                <Stamp kind={selectedSession.kind} label={selectedSession.label} />
                <span className="mono bold" style={{ fontSize: 'var(--fs-2)' }}>
                  {selectedSession.date}
                </span>
                <span className="mono muted">
                  {selectedSession.start} – {selectedSession.end}
                </span>
              </div>

              {selectedSession.location && (
                <div>
                  <span className="caption faint">Yer: </span>
                  <strong>{selectedSession.location}</strong>
                </div>
              )}

              {isTracked ? (
                <>
                  <div
                    style={{
                      borderTop: 'var(--bw) solid var(--rule)',
                      paddingTop: 'var(--sp-4)',
                    }}
                  >
                    <label
                      className="field__label"
                      style={{ display: 'block', marginBottom: 'var(--sp-2)' }}
                    >
                      {STRINGS.calendar.attendanceStatus}
                    </label>
                    <AttendanceSegment
                      name={`cal-att-${selectedSession.slotId}-${selectedSession.date}`}
                      status={att?.status}
                      isFuture={isFuture}
                      onChange={(status: AttendanceStatus) => {
                        recordAttendance(
                          selectedSession.slotId,
                          selectedSession.date,
                          status,
                          sessionNote.trim() || undefined
                        );
                      }}
                      onClear={() => {
                        removeAttendance(
                          selectedSession.slotId,
                          selectedSession.date
                        );
                        setSessionNote('');
                      }}
                    />
                  </div>

                  {/* Mazeret / İptal Notu Girişi */}
                  <div
                    className="field"
                    style={{
                      borderTop: 'var(--bw) solid var(--rule)',
                      paddingTop: 'var(--sp-4)',
                    }}
                  >
                    <label className="field__label">{STRINGS.attendance.noteLabel}</label>
                    <div className="row" style={{ gap: 'var(--sp-2)' }}>
                      <input
                        type="text"
                        className="input"
                        value={sessionNote}
                        placeholder={STRINGS.attendance.notePlaceholder}
                        onChange={(e) => setSessionNote(e.target.value)}
                        disabled={isFuture && att?.status !== 'cancelled'}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const curStatus = att?.status || 'excused';
                            recordAttendance(
                              selectedSession.slotId,
                              selectedSession.date,
                              curStatus,
                              sessionNote.trim()
                            );
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn--sm"
                        disabled={isFuture && att?.status !== 'cancelled'}
                        onClick={() => {
                          const curStatus = att?.status || 'excused';
                          recordAttendance(
                            selectedSession.slotId,
                            selectedSession.date,
                            curStatus,
                            sessionNote.trim()
                          );
                        }}
                      >
                        {STRINGS.attendance.saveNoteBtn}
                      </button>
                    </div>
                    {att?.note && (
                      <div
                        className="caption faint"
                        style={{
                          marginTop: 'var(--sp-1)',
                          fontStyle: 'italic',
                          color: 'var(--ink-2)',
                        }}
                      >
                        {STRINGS.attendance.notePrefix} {att.note}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div
                  style={{
                    borderTop: 'var(--bw) solid var(--rule)',
                    paddingTop: 'var(--sp-4)',
                  }}
                >
                  <div
                    className="caption"
                    style={{
                      padding: 'var(--sp-2) var(--sp-3)',
                      backgroundColor: 'var(--sunken)',
                      borderRadius: 'var(--radius-1)',
                      border: 'var(--bw) solid var(--rule)',
                      color: 'var(--ink-2)',
                    }}
                  >
                    {STRINGS.calendar.noTrackingNote}
                  </div>
                </div>
              )}

              <div
                className="row"
                style={{
                  justifyContent: 'flex-end',
                  marginTop: 'var(--sp-4)',
                  borderTop: 'var(--bw) solid var(--rule)',
                  paddingTop: 'var(--sp-4)',
                }}
              >
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => {
                    setSelectedSession(null);
                    setSessionNote('');
                  }}
                >
                  {STRINGS.common.close}
                </button>
              </div>
            </div>
          </SheetModal>
        );
      })()}

      {/* GÖREV DETAY / İŞLEM MODALI (SheetModal) */}
      <SheetModal
        isOpen={isTaskModalOpen}
        title={STRINGS.calendar.taskDetail}
        onClose={() => {
          setIsTaskModalOpen(false);
          setSelectedTask(null);
        }}
      >
        {selectedTask && (() => {
          const owner = resolveOwner(selectedTask, courses, categories);
          const dueTime =
            selectedTask.due && selectedTask.due.includes('T')
              ? selectedTask.due.slice(11, 16)
              : null;
          const dueDate = selectedTask.due ? selectedTask.due.slice(0, 10) : null;

          return (
            <div className="stack" style={{ gap: 'var(--sp-4)' }}>
              {/* Durum & Başlık */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                  <input
                    type="checkbox"
                    className="check"
                    checked={selectedTask.done}
                    onChange={() => {
                      toggleTask(selectedTask.id);
                      setSelectedTask({ ...selectedTask, done: !selectedTask.done });
                    }}
                    id="cal-task-modal-check"
                  />
                  <label
                    htmlFor="cal-task-modal-check"
                    style={{
                      fontSize: 'var(--fs-3)',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textDecoration: selectedTask.done ? 'line-through' : 'none',
                      color: selectedTask.done ? 'var(--ink-3)' : 'var(--ink)',
                    }}
                  >
                    {selectedTask.title}
                  </label>
                </div>
                <div className="caption faint" style={{ marginTop: 'var(--sp-1)', marginLeft: '28px' }}>
                  {selectedTask.done
                    ? STRINGS.calendar.taskStatusDone
                    : STRINGS.calendar.taskStatusOpen}
                </div>
              </div>

              {/* Sahip Bilgisi */}
              {owner.name && (
                <div className="field">
                  <label className="field__label">{STRINGS.calendar.filterLabel}</label>
                  <div>
                    <span
                      className="tag"
                      style={{
                        borderLeft: `3px solid ${owner.color || 'var(--ink)'}`,
                        borderColor: owner.color || 'var(--ink)',
                        color: 'var(--ink)',
                        fontSize: 'var(--fs-1)',
                      }}
                    >
                      {owner.name}
                    </span>
                  </div>
                </div>
              )}

              {/* Son Tarih */}
              {selectedTask.due && (
                <div className="field">
                  <label className="field__label">{STRINGS.tasks.dueDate}</label>
                  <div className="mono bold" style={{ fontSize: 'var(--fs-2)' }}>
                    {dueDate} {dueTime ? `· ${dueTime}` : ''}
                  </div>
                </div>
              )}

              {/* Önem Seviyesi */}
              <div className="field">
                <label className="field__label">{STRINGS.tasks.priority}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                  <PriorityIndicator priority={selectedTask.priority} />
                  <span style={{ fontSize: 'var(--fs-1)', color: 'var(--ink-2)' }}>
                    {selectedTask.priority === 'urgent'
                      ? STRINGS.tasks.priorityUrgent
                      : selectedTask.priority === 'high'
                      ? STRINGS.tasks.priorityHigh
                      : selectedTask.priority === 'medium'
                      ? STRINGS.tasks.priorityMedium
                      : STRINGS.tasks.priorityLow}
                  </span>
                </div>
              </div>

              {/* Notlar */}
              {selectedTask.notes && (
                <div className="field">
                  <label className="field__label">{STRINGS.tasks.notes}</label>
                  <div
                    style={{
                      padding: 'var(--sp-2) var(--sp-3)',
                      backgroundColor: 'var(--paper)',
                      borderRadius: 'var(--radius-1)',
                      border: 'var(--bw) solid var(--rule)',
                      fontSize: 'var(--fs-1)',
                      whiteSpace: 'pre-wrap',
                      color: 'var(--ink-2)',
                    }}
                  >
                    {selectedTask.notes}
                  </div>
                </div>
              )}

              {/* İşlem Butonları */}
              <div
                className="row"
                style={{
                  justifyContent: 'space-between',
                  marginTop: 'var(--sp-4)',
                  borderTop: 'var(--bw) solid var(--rule)',
                  paddingTop: 'var(--sp-4)',
                }}
              >
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={() => {
                    if (window.confirm(STRINGS.tasks.confirmDeleteTask)) {
                      deleteTask(selectedTask.id);
                      setIsTaskModalOpen(false);
                      setSelectedTask(null);
                    }
                  }}
                >
                  {STRINGS.tasks.deleteTask}
                </button>

                <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      setIsTaskModalOpen(false);
                      setSelectedTask(null);
                    }}
                  >
                    {STRINGS.common.close}
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      toggleTask(selectedTask.id);
                      setIsTaskModalOpen(false);
                      setSelectedTask(null);
                    }}
                  >
                    {selectedTask.done
                      ? STRINGS.calendar.reopenTask
                      : STRINGS.calendar.markTaskDone}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </SheetModal>

      {/* SINAV DETAY VE YOKLAMA MODALI (SheetModal) */}
      {selectedExam && (
        <SheetModal
          isOpen={isExamDetailModalOpen}
          title={STRINGS.exams.examDetail}
          onClose={() => {
            setIsExamDetailModalOpen(false);
            setSelectedExam(null);
          }}
        >
          {(() => {
            const course = coursesById.get(selectedExam.courseId);
            const courseColor = course?.color || 'var(--course-1)';
            const canMarkNonCancelled = canMarkExam(selectedExam, now, 'attended');
            const currentStatus = selectedExam.status ?? 'upcoming';

            return (
              <div className="stack" style={{ gap: 'var(--sp-4)' }}>
                {/* Başlık ve Damgalar */}
                <div>
                  <div className="cluster" style={{ gap: 'var(--sp-2)', marginBottom: 'var(--sp-2)' }}>
                    <Stamp kind="exam" label="SINAV" />
                    <span
                      className="tag"
                      style={{
                        borderLeft: `3px solid ${courseColor}`,
                        borderColor: courseColor,
                        color: 'var(--ink)',
                        fontSize: 'var(--fs-1)',
                      }}
                    >
                      {course?.name || 'Ders'}
                    </span>
                    <span className="caption faint">
                      ({EXAM_TYPE_LABELS_TR[selectedExam.type]})
                    </span>
                  </div>

                  <h3 style={{ margin: 0, fontSize: 'var(--fs-4)' }}>
                    {selectedExam.title}
                  </h3>
                </div>

                {/* Tarih, Saat ve Yer */}
                <div
                  className="stack"
                  style={{
                    gap: 'var(--sp-2)',
                    padding: 'var(--sp-3)',
                    backgroundColor: 'var(--paper)',
                    borderRadius: 'var(--radius-1)',
                    border: 'var(--bw) solid var(--rule)',
                  }}
                >
                  <div className="row" style={{ gap: 'var(--sp-2)' }}>
                    <span className="caption faint" style={{ width: '60px' }}>Tarih:</span>
                    <span className="mono bold">{selectedExam.date}</span>
                  </div>

                  <div className="row" style={{ gap: 'var(--sp-2)' }}>
                    <span className="caption faint" style={{ width: '60px' }}>Saat:</span>
                    <span className="mono">{selectedExam.start} – {selectedExam.end}</span>
                  </div>

                  {selectedExam.location && (
                    <div className="row" style={{ gap: 'var(--sp-2)' }}>
                      <span className="caption faint" style={{ width: '60px' }}>Yer:</span>
                      <strong>{selectedExam.location}</strong>
                    </div>
                  )}

                  {selectedExam.notes && (
                    <div className="row" style={{ gap: 'var(--sp-2)', alignItems: 'flex-start' }}>
                      <span className="caption faint" style={{ width: '60px' }}>Notlar:</span>
                      <span className="caption muted" style={{ fontStyle: 'italic' }}>
                        {selectedExam.notes}
                      </span>
                    </div>
                  )}
                </div>

                {/* Yoklama / Durum Seçici */}
                <div style={{ borderTop: 'var(--bw) solid var(--rule)', paddingTop: 'var(--sp-4)' }}>
                  <label
                    className="field__label"
                    style={{ display: 'block', marginBottom: 'var(--sp-2)' }}
                  >
                    {STRINGS.exams.status}
                  </label>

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
                              const nextStatus = isSelected ? 'upcoming' : opt.key;
                              recordExamStatus(selectedExam.id, nextStatus);
                              setSelectedExam({
                                ...selectedExam,
                                status: nextStatus,
                              });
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

                {/* Butonlar: Düzenle, Sil, Kapat */}
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    marginTop: 'var(--sp-4)',
                    borderTop: 'var(--bw) solid var(--rule)',
                    paddingTop: 'var(--sp-4)',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => {
                      if (window.confirm(STRINGS.exams.confirmDeleteExam)) {
                        deleteExam(selectedExam.id);
                        setIsExamDetailModalOpen(false);
                        setSelectedExam(null);
                      }
                    }}
                  >
                    {STRINGS.exams.deleteExam}
                  </button>

                  <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => openExamEdit(selectedExam)}
                    >
                      {STRINGS.common.edit}
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => {
                        setIsExamDetailModalOpen(false);
                        setSelectedExam(null);
                      }}
                    >
                      {STRINGS.common.close}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </SheetModal>
      )}

      {/* SINAV DÜZENLEME MODALI (SheetModal) */}
      {isExamEditModalOpen && selectedExam && (
        <SheetModal
          isOpen={isExamEditModalOpen}
          title={STRINGS.exams.editExam}
          onClose={() => setIsExamEditModalOpen(false)}
        >
          <form onSubmit={handleSaveExamEdit} className="stack" style={{ gap: 'var(--sp-4)' }}>
            {examEditError && (
              <div
                style={{
                  padding: 'var(--sp-2) var(--sp-3)',
                  backgroundColor: 'var(--red-tint)',
                  borderLeft: '3px solid var(--red)',
                  color: 'var(--red)',
                  fontWeight: 600,
                }}
              >
                {examEditError}
              </div>
            )}

            <div className="field">
              <label className="field__label">{STRINGS.exams.examTitle}</label>
              <input
                type="text"
                className="input"
                value={examEditTitle}
                onChange={(e) => setExamEditTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="field">
              <label className="field__label">{STRINGS.exams.examType}</label>
              <select
                className="select"
                value={examEditType}
                onChange={(e) => setExamEditType(e.target.value as ExamType)}
              >
                <option value="midterm">{STRINGS.exams.types.midterm}</option>
                <option value="final">{STRINGS.exams.types.final}</option>
                <option value="quiz">{STRINGS.exams.types.quiz}</option>
                <option value="makeup">{STRINGS.exams.types.makeup}</option>
                <option value="resit">{STRINGS.exams.types.resit}</option>
                <option value="other">{STRINGS.exams.types.other}</option>
              </select>
            </div>

            <div className="field">
              <label className="field__label">{STRINGS.exams.date}</label>
              <input
                type="date"
                className="input"
                value={examEditDate}
                onChange={(e) => setExamEditDate(e.target.value)}
                required
              />
            </div>

            <div className="row" style={{ gap: 'var(--sp-3)' }}>
              <div className="field grow">
                <label className="field__label">{STRINGS.exams.startTime}</label>
                <input
                  type="time"
                  className="input"
                  value={examEditStart}
                  onChange={(e) => setExamEditStart(e.target.value)}
                  required
                />
              </div>
              <div className="field grow">
                <label className="field__label">{STRINGS.exams.endTime}</label>
                <input
                  type="time"
                  className="input"
                  value={examEditEnd}
                  onChange={(e) => setExamEditEnd(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field__label">{STRINGS.exams.location}</label>
              <input
                type="text"
                className="input"
                placeholder={STRINGS.exams.locationPlaceholder}
                value={examEditLocation}
                onChange={(e) => setExamEditLocation(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field__label">{STRINGS.exams.notes}</label>
              <textarea
                className="textarea"
                rows={3}
                placeholder={STRINGS.exams.notesPlaceholder}
                value={examEditNotes}
                onChange={(e) => setExamEditNotes(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field__label">{STRINGS.exams.status}</label>
              <select
                className="select"
                value={examEditStatus}
                onChange={(e) => setExamEditStatus(e.target.value as ExamStatus)}
              >
                <option value="upcoming">{STRINGS.exams.statuses.upcoming}</option>
                <option value="attended">{STRINGS.exams.statuses.attended}</option>
                <option value="absent">{STRINGS.exams.statuses.absent}</option>
                <option value="excused">{STRINGS.exams.statuses.excused}</option>
                <option value="cancelled">{STRINGS.exams.statuses.cancelled}</option>
              </select>
            </div>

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
                <button
                  type="button"
                  className="btn btn--quiet t-danger"
                  onClick={() => {
                    if (window.confirm(STRINGS.exams.confirmDeleteExam)) {
                      deleteExam(selectedExam.id);
                      setIsExamEditModalOpen(false);
                      setSelectedExam(null);
                    }
                  }}
                >
                  {STRINGS.exams.deleteExam}
                </button>
              </div>

              <div className="row" style={{ gap: 'var(--sp-2)' }}>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => setIsExamEditModalOpen(false)}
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
