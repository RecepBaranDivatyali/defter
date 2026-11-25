import { create } from 'zustand';
import {
  localNow,
  isValidDate,
  markAttendance,
  clearAttendance,
  markAllPastPending,
  completeTask,
  reopenTask,
  nextCourseColor,
  nextCategoryColor,
  removeCategoryRefs,
  normalizeAcademicExamDates,
} from '../domain';
import type {
  AppData,
  Course,
  Slot,
  Attendance,
  CalEvent,
  Task,
  Category,
  Exam,
  ExamStatus,
  ISODate,
  AttendanceStatus,
} from '../domain';
import {
  LocalStorageStorage,
  MemoryStorage,
  exportToJson,
  importFromJson,
} from '../storage';
import type { PlannerStorage } from '../storage';
import { createSampleData } from './sampleData';

export type NavigationTab =
  | 'today'
  | 'calendar'
  | 'tasks'
  | 'attendance'
  | 'courses'
  | 'data';

export interface CalendarTarget {
  date: ISODate;
  viewMode?: 'day' | 'week' | 'month';
  openNewEvent?: boolean;
  nonce: number;
}

export interface PlannerStoreState {
  // Veriler
  categories: Category[];
  courses: Course[];
  slots: Slot[];
  attendances: Attendance[];
  events: CalEvent[];
  tasks: Task[];
  exams: Exam[];

  // Navigasyon & Durum
  activeTab: NavigationTab;
  isInitialized: boolean;
  loadError: string | null;
  selectedCourseIdForAttendance: string | null;
  calendarTarget: CalendarTarget | null;

  // Eylemler
  init: () => Promise<void>;
  setActiveTab: (tab: NavigationTab) => void;
  setSelectedCourseIdForAttendance: (id: string | null) => void;
  openCalendarAt: (
    date: ISODate,
    viewMode?: 'day' | 'week' | 'month',
    openNewEvent?: boolean,
  ) => void;
  clearCalendarTarget: () => void;

  // Kategori Eylemleri
  addCategory: (category: Omit<Category, 'id'>) => Category;
  updateCategory: (category: Category) => void;
  deleteCategory: (id: string) => void;

  // Kurs Eylemleri
  addCourse: (course: Omit<Course, 'id'>) => Course;
  updateCourse: (course: Course) => void;
  deleteCourse: (id: string) => void;

  // Slot Eylemleri
  addSlot: (slot: Omit<Slot, 'id'>) => Slot;
  updateSlot: (slot: Slot) => void;
  deleteSlot: (id: string) => void;

  // Devamsızlık Eylemleri
  recordAttendance: (
    slotId: string,
    date: ISODate,
    status: AttendanceStatus,
    note?: string,
    allowTodayFutureTime?: boolean
  ) => { ok: boolean; error?: string };
  removeAttendance: (slotId: string, date: ISODate) => void;
  markAllPast: (status?: AttendanceStatus, courseId?: string) => number;

  // Görev Eylemleri
  addTask: (task: Omit<Task, 'id' | 'done'>) => Task;
  updateTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;

  // Etkinlik Eylemleri
  addEvent: (event: Omit<CalEvent, 'id'>) => CalEvent;
  updateEvent: (event: CalEvent) => void;
  deleteEvent: (id: string) => void;

  // Sınav Eylemleri
  addExam: (exam: Omit<Exam, 'id'>) => Exam;
  updateExam: (exam: Exam) => void;
  deleteExam: (id: string) => void;
  recordExamStatus: (examId: string, status: ExamStatus) => void;

  // Veri ve Yedekleme
  loadSample: () => Promise<void>;
  clearAll: () => Promise<void>;
  exportDataJson: () => string;
  importDataJson: (jsonText: string) => { ok: boolean; count?: number; error?: string };
}

const defaultStorage: PlannerStorage =
  typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage
    ? new LocalStorageStorage()
    : new MemoryStorage();

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const usePlannerStore = create<PlannerStoreState>((set, get) => {
  const persist = async (nextData: Partial<AppData>) => {
    const state = get();
    // F-01 Veri kaybı koruması: Yükleme hatası varsa mevcut veriyi boş veriyle ezmeyi engelle
    if (state.loadError) {
      console.warn('Veri bozulmasını önlemek için kaydetme durduruldu:', state.loadError);
      return;
    }

    const fullData: AppData = {
      schemaVersion: 1,
      categories: nextData.categories ?? state.categories ?? [],
      courses: nextData.courses ?? state.courses,
      slots: nextData.slots ?? state.slots,
      attendances: nextData.attendances ?? state.attendances,
      events: nextData.events ?? state.events,
      tasks: nextData.tasks ?? state.tasks,
      exams: nextData.exams ?? state.exams ?? [],
    };
    try {
      await defaultStorage.save(fullData);
    } catch (e) {
      console.error('Veri kaydedilirken hata oluştu:', e);
    }
  };

  return {
    categories: [],
    courses: [],
    slots: [],
    attendances: [],
    events: [],
    tasks: [],
    exams: [],
    activeTab: 'today',
    isInitialized: false,
    loadError: null,
    selectedCourseIdForAttendance: null,
    calendarTarget: null,

    init: async () => {
      try {
        const data = await defaultStorage.load();
        if (data) {
          const rawExams = data.exams ?? [];
          const normalizedExams = normalizeAcademicExamDates(rawExams, data.slots ?? []);
          const hasExamDateChanged = rawExams.some((re, idx) => re.date !== normalizedExams[idx]?.date);

          set({
            categories: data.categories ?? [],
            courses: data.courses,
            slots: data.slots,
            attendances: data.attendances,
            events: data.events,
            tasks: data.tasks,
            exams: normalizedExams,
            isInitialized: true,
            loadError: null,
          });

          if (hasExamDateChanged) {
            persist({ exams: normalizedExams });
          }
        } else {
          // İlk kez açılıyorsa boş olarak başlat
          set({ isInitialized: true, loadError: null });
        }
      } catch (err) {
        console.error('Storage yüklenemedi:', err);
        // F-01: Hata durumunu kaydet, ezmeyi önle
        set({
          isInitialized: true,
          loadError: (err as Error).message || 'Veri yüklenemedi',
        });
      }
    },

    setActiveTab: (tab) => set({ activeTab: tab }),

    setSelectedCourseIdForAttendance: (id) =>
      set({ selectedCourseIdForAttendance: id }),

    openCalendarAt: (date, viewMode = 'day', openNewEvent = false) =>
      set({
        activeTab: 'calendar',
        calendarTarget: {
          date,
          viewMode,
          openNewEvent,
          nonce: Date.now(),
        },
      }),

    clearCalendarTarget: () => set({ calendarTarget: null }),

    // Kategoriler
    addCategory: (categoryInput) => {
      const trimmedName = categoryInput.name.trim();
      if (!trimmedName) {
        throw new Error('Kategori adı boş olamaz');
      }
      const state = get();
      const color = categoryInput.color || nextCategoryColor(state.categories.length);
      const newCategory: Category = {
        ...categoryInput,
        name: trimmedName,
        color,
        id: generateId('category'),
      };
      const categories = [...state.categories, newCategory];
      set({ categories });
      persist({ categories });
      return newCategory;
    },

    updateCategory: (category) => {
      const trimmedName = category.name.trim();
      if (!trimmedName) {
        throw new Error('Kategori adı boş olamaz');
      }
      const state = get();
      const updatedCategory: Category = { ...category, name: trimmedName };
      const categories = state.categories.map((c) =>
        c.id === category.id ? updatedCategory : c
      );
      set({ categories });
      persist({ categories });
    },

    deleteCategory: (id) => {
      const state = get();
      const fullData: AppData = {
        schemaVersion: 1,
        categories: state.categories,
        courses: state.courses,
        slots: state.slots,
        attendances: state.attendances,
        events: state.events,
        tasks: state.tasks,
      };
      const cleanedData = removeCategoryRefs(fullData, id);
      set({
        categories: cleanedData.categories ?? [],
        tasks: cleanedData.tasks,
        events: cleanedData.events,
      });
      persist({
        categories: cleanedData.categories ?? [],
        tasks: cleanedData.tasks,
        events: cleanedData.events,
      });
    },

    // Dersler
    addCourse: (courseInput) => {
      const trimmedName = courseInput.name.trim();
      if (!trimmedName) {
        throw new Error('Ders adı boş olamaz');
      }
      if (courseInput.absenceLimit !== undefined) {
        if (courseInput.absenceLimit < 0) {
          throw new Error('Devamsızlık limiti negatif olamaz');
        }
        if (courseInput.absenceLimitMode === 'percent' && courseInput.absenceLimit > 100) {
          throw new Error('Yüzde limiti 100’den büyük olamaz');
        }
      }
      const state = get();
      const color = courseInput.color || nextCourseColor(state.courses.length);
      const newCourse: Course = {
        ...courseInput,
        name: trimmedName,
        code: courseInput.code?.trim() || undefined,
        trackAttendance: courseInput.trackAttendance === false ? false : undefined,
        color,
        id: generateId('course'),
      };
      const courses = [...state.courses, newCourse];
      set({ courses });
      persist({ courses });
      return newCourse;
    },

    updateCourse: (course) => {
      const trimmedName = course.name.trim();
      if (!trimmedName) {
        throw new Error('Ders adı boş olamaz');
      }
      if (course.absenceLimit !== undefined) {
        if (course.absenceLimit < 0) {
          throw new Error('Devamsızlık limiti negatif olamaz');
        }
        if (course.absenceLimitMode === 'percent' && course.absenceLimit > 100) {
          throw new Error('Yüzde limiti 100’den büyük olamaz');
        }
      }
      const state = get();
      const updatedCourse: Course = {
        ...course,
        name: trimmedName,
        code: course.code?.trim() || undefined,
        trackAttendance: course.trackAttendance === false ? false : undefined,
      };
      const courses = state.courses.map((c) => (c.id === course.id ? updatedCourse : c));
      set({ courses });
      persist({ courses });
    },

    deleteCourse: (id) => {
      const state = get();
      const courses = state.courses.filter((c) => c.id !== id);
      const remainingSlots = state.slots.filter((s) => s.courseId !== id);
      const deletedSlotIds = new Set(
        state.slots.filter((s) => s.courseId === id).map((s) => s.id)
      );
      const attendances = state.attendances.filter(
        (a) => !deletedSlotIds.has(a.slotId)
      );
      const tasks = state.tasks.map((t) => {
        if (t.courseId !== id) return t;
        const { courseId: _drop, ...rest } = t;
        void _drop;
        return rest;
      });
      const events = state.events.map((e) => {
        if (e.courseId !== id) return e;
        const { courseId: _drop, ...rest } = e;
        void _drop;
        return rest;
      });
      const exams = state.exams.filter((e) => e.courseId !== id);
      const selectedCourseIdForAttendance =
        state.selectedCourseIdForAttendance === id ? null : state.selectedCourseIdForAttendance;
      set({
        courses,
        slots: remainingSlots,
        attendances,
        tasks,
        events,
        exams,
        selectedCourseIdForAttendance,
      });
      persist({ courses, slots: remainingSlots, attendances, tasks, events, exams });
    },

    // Slotlar
    addSlot: (slotInput) => {
      // F-01 Validasyon güvencesi
      if (slotInput.start >= slotInput.end || slotInput.validFrom > slotInput.validTo) {
        throw new Error('Geçersiz slot zaman veya tarih aralığı');
      }

      const state = get();
      const newSlot: Slot = {
        ...slotInput,
        id: generateId('slot'),
      };
      const slots = [...state.slots, newSlot];
      set({ slots });
      persist({ slots });
      return newSlot;
    },

    updateSlot: (slot) => {
      // F-01 Validasyon güvencesi
      if (slot.start >= slot.end || slot.validFrom > slot.validTo) {
        throw new Error('Geçersiz slot zaman veya tarih aralığı');
      }

      const state = get();
      const slots = state.slots.map((s) => (s.id === slot.id ? slot : s));
      set({ slots });
      persist({ slots });
    },

    deleteSlot: (id) => {
      const state = get();
      const slots = state.slots.filter((s) => s.id !== id);
      const attendances = state.attendances.filter((a) => a.slotId !== id);
      set({ slots, attendances });
      persist({ slots, attendances });
    },

    // Devamsızlık
    recordAttendance: (slotId, date, status, note, allowTodayFutureTime = false) => {
      const state = get();
      const rawNow = localNow();
      const now =
        allowTodayFutureTime && date <= rawNow.date
          ? { date: rawNow.date, time: '23:59' }
          : rawNow;
      const res = markAttendance(
        state.attendances,
        state.slots,
        { slotId, date, status, note },
        now,
        state.courses
      );
      if (res.ok) {
        set({ attendances: res.attendances });
        persist({ attendances: res.attendances });
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },

    removeAttendance: (slotId, date) => {
      const state = get();
      const attendances = clearAttendance(state.attendances, slotId, date);
      set({ attendances });
      persist({ attendances });
    },

    markAllPast: (status = 'attended', courseId) => {
      const state = get();
      const now = localNow();
      const nextAttendances = markAllPastPending(
        state.attendances,
        state.slots,
        now,
        status,
        courseId,
        state.courses
      );
      const changedCount = nextAttendances.length - state.attendances.length;
      set({ attendances: nextAttendances });
      persist({ attendances: nextAttendances });
      return Math.max(0, changedCount);
    },

    // Görevler
    addTask: (taskInput) => {
      const trimmedTitle = taskInput.title.trim();
      if (!trimmedTitle) {
        throw new Error('Görev başlığı boş olamaz');
      }
      const state = get();
      const taskCourseId = taskInput.courseId || undefined;
      const taskCategoryId = taskCourseId ? undefined : (taskInput.categoryId || undefined);

      const newTask: Task = {
        ...taskInput,
        title: trimmedTitle,
        courseId: taskCourseId,
        categoryId: taskCategoryId,
        id: generateId('task'),
        done: false,
      };
      const tasks = [...state.tasks, newTask];
      set({ tasks });
      persist({ tasks });
      return newTask;
    },

    updateTask: (task) => {
      const trimmedTitle = task.title.trim();
      if (!trimmedTitle) {
        throw new Error('Görev başlığı boş olamaz');
      }
      const state = get();
      const taskCourseId = task.courseId || undefined;
      const taskCategoryId = taskCourseId ? undefined : (task.categoryId || undefined);

      const sanitizedTask: Task = {
        ...task,
        title: trimmedTitle,
        courseId: taskCourseId,
        categoryId: taskCategoryId,
      };
      const tasks = state.tasks.map((t) => (t.id === task.id ? sanitizedTask : t));
      set({ tasks });
      persist({ tasks });
    },

    deleteTask: (id) => {
      const state = get();
      const tasks = state.tasks.filter((t) => t.id !== id);
      set({ tasks });
      persist({ tasks });
    },

    toggleTask: (id) => {
      const state = get();
      const target = state.tasks.find((t) => t.id === id);
      if (!target) return;
      const updated = target.done
        ? reopenTask(target)
        : completeTask(target, new Date());
      const tasks = state.tasks.map((t) => (t.id === id ? updated : t));
      set({ tasks });
      persist({ tasks });
    },

    // Etkinlikler
    addEvent: (eventInput) => {
      const trimmedTitle = eventInput.title.trim();
      if (!trimmedTitle) {
        throw new Error('Etkinlik başlığı boş olamaz');
      }
      if (!isValidDate(eventInput.start.slice(0, 10)) || !isValidDate(eventInput.end.slice(0, 10))) {
        throw new Error('Geçersiz etkinlik tarihi');
      }
      // F-01 Validasyon güvencesi
      if (eventInput.allDay && eventInput.end.slice(0, 10) < eventInput.start.slice(0, 10)) {
        throw new Error('Geçersiz etkinlik tarih aralığı');
      }
      if (!eventInput.allDay && eventInput.start >= eventInput.end) {
        throw new Error('Geçersiz etkinlik zaman aralığı');
      }

      const state = get();
      const eventCourseId = eventInput.courseId || undefined;
      const eventCategoryId = eventCourseId ? undefined : (eventInput.categoryId || undefined);
      let sanitizedRecurrence = eventInput.recurrence ? { ...eventInput.recurrence } : undefined;
      if (sanitizedRecurrence && !sanitizedRecurrence.until?.trim()) {
        delete sanitizedRecurrence.until;
      }

      const newEvent: CalEvent = {
        ...eventInput,
        title: trimmedTitle,
        courseId: eventCourseId,
        categoryId: eventCategoryId,
        ...(sanitizedRecurrence ? { recurrence: sanitizedRecurrence } : {}),
        id: generateId('event'),
      };
      if (!sanitizedRecurrence) {
        delete newEvent.recurrence;
      }
      const events = [...state.events, newEvent];
      set({ events });
      persist({ events });
      return newEvent;
    },

    updateEvent: (event) => {
      const trimmedTitle = event.title.trim();
      if (!trimmedTitle) {
        throw new Error('Etkinlik başlığı boş olamaz');
      }
      if (!isValidDate(event.start.slice(0, 10)) || !isValidDate(event.end.slice(0, 10))) {
        throw new Error('Geçersiz etkinlik tarihi');
      }
      // F-01 Validasyon güvencesi
      if (event.allDay && event.end.slice(0, 10) < event.start.slice(0, 10)) {
        throw new Error('Geçersiz etkinlik tarih aralığı');
      }
      if (!event.allDay && event.start >= event.end) {
        throw new Error('Geçersiz etkinlik zaman aralığı');
      }

      const state = get();
      const eventCourseId = event.courseId || undefined;
      const eventCategoryId = eventCourseId ? undefined : (event.categoryId || undefined);
      const sanitizedRecurrence = event.recurrence ? { ...event.recurrence } : undefined;
      if (sanitizedRecurrence && !sanitizedRecurrence.until?.trim()) {
        delete sanitizedRecurrence.until;
      }

      const sanitizedEvent: CalEvent = {
        ...event,
        title: trimmedTitle,
        courseId: eventCourseId,
        categoryId: eventCategoryId,
        ...(sanitizedRecurrence ? { recurrence: sanitizedRecurrence } : {}),
      };
      if (!sanitizedRecurrence) {
        delete sanitizedEvent.recurrence;
      }
      const events = state.events.map((e) => (e.id === event.id ? sanitizedEvent : e));
      set({ events });
      persist({ events });
    },

    deleteEvent: (id) => {
      const state = get();
      const events = state.events.filter((e) => e.id !== id);
      set({ events });
      persist({ events });
    },

    // Sınavlar
    addExam: (examInput) => {
      const trimmedTitle = examInput.title.trim();
      if (!trimmedTitle) {
        throw new Error('Sınav başlığı boş olamaz');
      }
      if (examInput.start >= examInput.end) {
        throw new Error('Geçersiz sınav zaman aralığı');
      }

      const state = get();
      const rawExam: Exam = {
        ...examInput,
        title: trimmedTitle,
        id: generateId('exam'),
        status: examInput.status ?? 'upcoming',
      };
      const normalizedExams = normalizeAcademicExamDates([...state.exams, rawExam], state.slots);
      const newExam = normalizedExams.find((e) => e.id === rawExam.id) ?? rawExam;
      set({ exams: normalizedExams });
      persist({ exams: normalizedExams });
      return newExam;
    },

    updateExam: (exam) => {
      const trimmedTitle = exam.title.trim();
      if (!trimmedTitle) {
        throw new Error('Sınav başlığı boş olamaz');
      }
      if (exam.start >= exam.end) {
        throw new Error('Geçersiz sınav zaman aralığı');
      }

      const state = get();
      const updatedRaw: Exam = { ...exam, title: trimmedTitle };
      const mapped = state.exams.map((e) => (e.id === updatedRaw.id ? updatedRaw : e));
      const exams = normalizeAcademicExamDates(mapped, state.slots);
      set({ exams });
      persist({ exams });
    },

    deleteExam: (id) => {
      const state = get();
      const exams = state.exams.filter((e) => e.id !== id);
      set({ exams });
      persist({ exams });
    },

    recordExamStatus: (examId, status) => {
      const state = get();
      const exams = state.exams.map((e) =>
        e.id === examId ? { ...e, status } : e
      );
      set({ exams });
      persist({ exams });
    },

    // Yedekleme ve Örnek Veri
    loadSample: async () => {
      const sample = createSampleData();
      set({
        categories: sample.categories ?? [],
        courses: sample.courses,
        slots: sample.slots,
        attendances: sample.attendances,
        events: sample.events,
        tasks: sample.tasks,
        exams: sample.exams ?? [],
        loadError: null,
      });
      await persist(sample);
    },

    clearAll: async () => {
      await defaultStorage.clear();
      set({
        categories: [],
        courses: [],
        slots: [],
        attendances: [],
        events: [],
        tasks: [],
        exams: [],
        loadError: null,
        selectedCourseIdForAttendance: null,
      });
    },

    exportDataJson: () => {
      const state = get();
      const data: AppData = {
        schemaVersion: 1,
        categories: state.categories,
        courses: state.courses,
        slots: state.slots,
        attendances: state.attendances,
        events: state.events,
        tasks: state.tasks,
        exams: state.exams,
      };
      return exportToJson(data);
    },

    importDataJson: (jsonText: string) => {
      const res = importFromJson(jsonText);
      if (!res.ok) {
        return { ok: false, error: res.errors.join(', ') };
      }
      const normalizedExams = normalizeAcademicExamDates(
        res.data.exams ?? [],
        res.data.slots ?? []
      );
      set({
        categories: res.data.categories ?? [],
        courses: res.data.courses,
        slots: res.data.slots,
        attendances: res.data.attendances,
        events: res.data.events,
        tasks: res.data.tasks,
        exams: normalizedExams,
        loadError: null,
        selectedCourseIdForAttendance: null,
      });
      persist({
        ...res.data,
        exams: normalizedExams,
      });
      const totalCount =
        (res.data.categories?.length ?? 0) +
        res.data.courses.length +
        res.data.slots.length +
        res.data.tasks.length +
        res.data.events.length +
        normalizedExams.length;
      return { ok: true, count: totalCount };
    },
  };
});
