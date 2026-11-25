import { describe, it, expect, beforeEach } from 'vitest';
import recoveredBackupRaw from '../../../recovered_data.json?raw';
import { summarizeAllCourses } from '../domain';
import { usePlannerStore } from './usePlannerStore';

describe('usePlannerStore', () => {
  beforeEach(() => {
    usePlannerStore.setState({
      courses: [
        { id: 'c1', name: 'Matematik', color: '#B5452F' },
        { id: 'c2', name: 'Fizik', color: '#1F6F85' },
      ],
      categories: [
        { id: 'cat1', name: 'Spor', color: '#2E7A5B' },
      ],
      slots: [
        {
          id: 's1',
          courseId: 'c1',
          kind: 'lecture',
          weekday: 0,
          start: '09:00',
          end: '11:00',
          validFrom: '2026-09-01',
          validTo: '2026-12-31',
        },
      ],
      attendances: [
        { slotId: 's1', date: '2026-09-07', status: 'attended' },
      ],
      tasks: [
        { id: 't1', title: 'Ödev', done: false, priority: 'high', courseId: 'c1' },
        { id: 't2', title: 'Fizik Deney', done: false, priority: 'medium', courseId: 'c2' },
        { id: 't3', title: 'Antrenman', done: false, priority: 'low', categoryId: 'cat1' },
      ],
      events: [
        {
          id: 'e1',
          title: 'Mat Etüt',
          start: '2026-09-10T14:00',
          end: '2026-09-10T15:00',
          allDay: false,
          courseId: 'c1',
        },
        {
          id: 'e2',
          title: 'Fitness',
          start: '2026-09-10T18:00',
          end: '2026-09-10T19:00',
          allDay: false,
          categoryId: 'cat1',
          recurrence: {
            freq: 'weekly',
            interval: 1,
            until: '2026-12-31',
            weekdays: [0, 2, 4],
          },
        },
      ],
      exams: [
        {
          id: 'ex1',
          courseId: 'c1',
          title: 'Matematik Vize',
          type: 'midterm',
          date: '2026-11-15',
          start: '10:00',
          end: '12:00',
          location: 'YP-A1',
          status: 'upcoming',
        },
        {
          id: 'ex2',
          courseId: 'c2',
          title: 'Fizik Vize',
          type: 'midterm',
          date: '2026-11-18',
          start: '13:00',
          end: '15:00',
          location: 'Amfi 1',
          status: 'upcoming',
        },
      ],
    });
  });

  it('deleteCourse silinen dersin etkinliklerindeki ve görevlerindeki courseId referansını temizler', () => {
    const { deleteCourse } = usePlannerStore.getState();

    deleteCourse('c1');

    const state = usePlannerStore.getState();
    expect(state.courses.find((c) => c.id === 'c1')).toBeUndefined();
    // Slots and attendances of c1 removed
    expect(state.slots.find((s) => s.courseId === 'c1')).toBeUndefined();
    expect(state.attendances.find((a) => a.slotId === 's1')).toBeUndefined();

    // Task courseId removed
    const task1 = state.tasks.find((t) => t.id === 't1');
    expect(task1).toBeDefined();
    expect(task1?.courseId).toBeUndefined();

    // Task t2 kept
    expect(state.tasks.find((t) => t.id === 't2')?.courseId).toBe('c2');

    // Event courseId removed (P2 fix)
    const event1 = state.events.find((e) => e.id === 'e1');
    expect(event1).toBeDefined();
    expect(event1?.courseId).toBeUndefined();

    // Event e2 kept
    expect(state.events.find((e) => e.id === 'e2')?.categoryId).toBe('cat1');

    // Sınavlar: c1 silindiği için ex1 kaldırılmalı, ex2 kalmalı
    expect(state.exams.find((e) => e.id === 'ex1')).toBeUndefined();
    expect(state.exams.find((e) => e.id === 'ex2')).toBeDefined();
  });

  it('sınav CRUD eylemleri ve yoklama durumu kaydı doğru çalışır', () => {
    const { addExam, updateExam, deleteExam, recordExamStatus } = usePlannerStore.getState();

    // 1. addExam
    const newExam = addExam({
      courseId: 'c2',
      title: 'Fizik Quiz 1',
      type: 'quiz',
      date: '2026-11-20',
      start: '14:00',
      end: '14:45',
      location: 'Derslik 101',
    });
    expect(newExam.id).toBeDefined();
    expect(newExam.status).toBe('upcoming');
    expect(usePlannerStore.getState().exams.find((e) => e.id === newExam.id)).toBeDefined();

    // 2. updateExam
    updateExam({
      ...newExam,
      title: 'Fizik Quiz 1 (Güncel)',
      location: 'Derslik 102',
    });
    const updated = usePlannerStore.getState().exams.find((e) => e.id === newExam.id)!;
    expect(updated.title).toBe('Fizik Quiz 1 (Güncel)');
    expect(updated.location).toBe('Derslik 102');

    // 3. recordExamStatus
    recordExamStatus(newExam.id, 'attended');
    expect(usePlannerStore.getState().exams.find((e) => e.id === newExam.id)?.status).toBe('attended');

    // 4. deleteExam
    deleteExam(newExam.id);
    expect(usePlannerStore.getState().exams.find((e) => e.id === newExam.id)).toBeUndefined();
  });

  it('updateEvent recurrence alanını günceller ve recurrence tanımsız olduğunda tamamen kaldırır', () => {
    const { updateEvent } = usePlannerStore.getState();

    const existingEvent = usePlannerStore.getState().events.find((e) => e.id === 'e2')!;
    expect(existingEvent.recurrence?.until).toBe('2026-12-31');
    expect(existingEvent.recurrence?.interval).toBe(1);

    // recurrence kaldırıldığında
    updateEvent({
      ...existingEvent,
      recurrence: undefined,
    });

    const updated = usePlannerStore.getState().events.find((e) => e.id === 'e2')!;
    expect(updated.recurrence).toBeUndefined();
  });

  it('addEvent / updateEvent geçersiz tarih, boş başlık ve allDay bitiş < başlangıç durumlarını reddeder ve boş until değerini temizler', () => {
    const { addEvent, updateEvent } = usePlannerStore.getState();

    expect(() =>
      addEvent({
        title: '   ',
        start: '2026-11-25',
        end: '2026-11-25',
        allDay: true,
      })
    ).toThrow();

    expect(() =>
      addEvent({
        title: 'Ters Tüm Gün',
        start: '2026-11-26',
        end: '2026-11-25',
        allDay: true,
      })
    ).toThrow();

    const created = addEvent({
      title: '  Tekrarlı Toplantı  ',
      start: '2026-11-25T10:00',
      end: '2026-11-25T11:00',
      allDay: false,
      recurrence: { freq: 'weekly', interval: 1, until: '' },
    });
    expect(created.title).toBe('Tekrarlı Toplantı');
    expect(created.recurrence?.until).toBeUndefined();

    expect(() =>
      updateEvent({
        ...created,
        start: '2026-11-28',
        end: '2026-11-27',
        allDay: true,
      })
    ).toThrow();
  });

  it('deleteCourse ve importDataJson selectedCourseIdForAttendance hedefini temizler', () => {
    const { setSelectedCourseIdForAttendance, deleteCourse, importDataJson } =
      usePlannerStore.getState();

    setSelectedCourseIdForAttendance('c1');
    deleteCourse('c1');
    expect(usePlannerStore.getState().selectedCourseIdForAttendance).toBeNull();

    setSelectedCourseIdForAttendance('c2');
    const json = JSON.stringify({
      schemaVersion: 1,
      courses: [{ id: 'c-fall', name: 'Veri Yapıları', color: '#1F6F85' }],
      categories: [],
      slots: [
        {
          id: 's-fall',
          courseId: 'c-fall',
          kind: 'lecture',
          weekday: 0,
          start: '09:00',
          end: '11:00',
          validFrom: '2026-09-28',
          validTo: '2027-01-15',
        },
      ],
      attendances: [],
      events: [],
      tasks: [],
      exams: [
        {
          id: 'ex-jan',
          courseId: 'c-fall',
          title: 'Final',
          type: 'final',
          date: '2026-01-10',
          start: '10:00',
          end: '12:00',
        },
      ],
    });
    const res = importDataJson(json);
    expect(res.ok).toBe(true);
    expect(usePlannerStore.getState().selectedCourseIdForAttendance).toBeNull();
    // Güz dönemi Ocak sınav yılı 2027'ye normalize edilmiş olmalı
    expect(usePlannerStore.getState().exams[0]?.date).toBe('2027-01-10');
  });

  it('gerçek recovered_data.json yedeğini hatasız içe aktarır ve tür bazlı NA özetlerini hesaplar', () => {
    const res = usePlannerStore.getState().importDataJson(recoveredBackupRaw);
    expect(res.ok).toBe(true);

    const st = usePlannerStore.getState();
    const summaries = summarizeAllCourses(st.courses, st.slots, st.attendances, {
      date: '2026-11-23',
      time: '12:00',
    });

    expect(st.courses.length).toBeGreaterThan(0);
    expect(summaries.some((s) => Object.values(s.byKind).some((b) => Boolean(b.kindLimit)))).toBe(
      true
    );
  });
});
