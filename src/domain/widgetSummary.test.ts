import { describe, expect, it } from 'vitest';
import { buildWidgetSummary } from './widgetSummary';
import type { AppData } from './types';

function emptyData(): AppData {
  return {
    schemaVersion: 2,
    courses: [],
    slots: [],
    attendances: [],
    exams: [],
    events: [],
    tasks: [],
    categories: [],
  };
}

describe('buildWidgetSummary', () => {
  it('aggregates sessions, exams, events, open tasks, upcomingExams, and courseAttendances', () => {
    const data: AppData = {
      ...emptyData(),
      courses: [
        { id: 'c1', name: 'Matematik', code: 'MATH 101', color: '#8A5A1E', absenceLimit: 4 },
      ],
      slots: [
        {
          id: 's1',
          courseId: 'c1',
          weekday: 0, // Monday (2026-11-02 & 2026-11-09)
          start: '09:00',
          end: '10:50',
          location: 'YP-A1',
          kind: 'lecture',
          lessonCount: 2,
          validFrom: '2026-11-01',
          validTo: '2026-11-30',
        },
      ],
      attendances: [
        { slotId: 's1', date: '2026-11-02', status: 'absent' },
        { slotId: 's1', date: '2026-11-09', status: 'cancelled' },
      ],
      exams: [
        {
          id: 'ex1',
          courseId: 'c1',
          title: 'Vize 1',
          type: 'midterm',
          date: '2026-11-02',
          start: '14:00',
          end: '16:00',
          location: 'M04',
        },
        {
          id: 'ex2',
          courseId: 'c1',
          title: 'İptal Sınav',
          type: 'quiz',
          date: '2026-11-02',
          start: '10:00',
          end: '11:00',
          status: 'cancelled',
        },
      ],
      events: [
        {
          id: 'ev1',
          title: 'Seminer',
          start: '2026-11-02T11:00',
          end: '2026-11-02T12:00',
          allDay: false,
          color: '#2B3A55',
        },
      ],
      tasks: [
        {
          id: 't1',
          title: 'Ödev 1',
          courseId: 'c1',
          due: '2026-11-02',
          priority: 'high',
          done: false,
        },
        {
          id: 't2',
          title: 'Biten Ödev',
          courseId: 'c1',
          due: '2026-11-02',
          priority: 'medium',
          done: true,
        },
      ],
    };

    const summary = buildWidgetSummary(data, '2026-11-02', '2026-11-01', '2026-11-15');
    expect(summary.version).toBe(1);
    expect(summary.today).toBe('2026-11-02');

    const nov2 = summary.days['2026-11-02'];
    expect(nov2).toBeDefined();
    // Priority order: exam -> event -> session -> task
    expect(nov2.map((i) => i.k)).toEqual(['exam', 'event', 'session', 'task']);
    expect(nov2[0].t).toBe('Matematik');
    expect(nov2[0].badge).toBe('VİZE');
    expect(nov2[1].t).toBe('Seminer');
    expect(nov2[2].t).toBe('Matematik');
    expect(nov2[2].slotId).toBe('s1');
    expect(nov2[2].status).toBe('absent');
    expect(nov2[2].tracked).toBe(true);
    expect(nov2[2].loc).toBe('YP-A1');
    expect(nov2[3].t).toBe('Ödev 1');
    expect(nov2[3].taskId).toBe('t1');

    // Cancelled Monday session on 2026-11-09 should not appear
    expect(summary.days['2026-11-09']).toBeUndefined();

    // Upcoming exams summary
    expect(summary.upcomingExams).toHaveLength(1);
    expect(summary.upcomingExams[0].courseName).toBe('Matematik');
    expect(summary.upcomingExams[0].countdownLabel).toBe('Bugün!');

    // Course attendance summary
    expect(summary.courseAttendances).toHaveLength(1);
    expect(summary.courseAttendances[0].name).toBe('Matematik');
    expect(summary.courseAttendances[0].absent).toBe(2); // lessonCount=2
    expect(summary.courseAttendances[0].headline).toBe('2 / 4 devamsızlık');
  });

  it('marks future tracked sessions with tracked=true even when canMark=false at snapshot time', () => {
    const data: AppData = {
      ...emptyData(),
      courses: [
        { id: 'c1', name: 'Fizik', color: '#2B3A55', trackAttendance: true },
        { id: 'c2', name: 'Seminer', color: '#2E7A5B', trackAttendance: false },
      ],
      slots: [
        {
          id: 's1',
          courseId: 'c1',
          weekday: 1, // Tuesday (2026-11-03)
          start: '09:00',
          end: '10:50',
          kind: 'lecture',
          validFrom: '2026-11-01',
          validTo: '2026-11-30',
        },
        {
          id: 's2',
          courseId: 'c2',
          weekday: 1, // Tuesday (2026-11-03)
          start: '11:00',
          end: '12:00',
          kind: 'lecture',
          validFrom: '2026-11-01',
          validTo: '2026-11-30',
        },
      ],
    };

    const summary = buildWidgetSummary(
      data,
      { date: '2026-11-02', time: '15:00' },
      '2026-11-01',
      '2026-11-10',
    );
    const nov3 = summary.days['2026-11-03'];
    expect(nov3).toHaveLength(2);
    expect(nov3[0].t).toBe('Fizik');
    expect(nov3[0].tracked).toBe(true);
    expect(nov3[0].canMark).toBe(false);
    expect(nov3[1].t).toBe('Seminer');
    expect(nov3[1].tracked).toBe(false);
    expect(nov3[1].canMark).toBe(false);
  });
});
