import { describe, expect, it } from 'vitest';
import { addDays, summarizeAllCourses, weekdayOf } from '../domain';
import { createSampleData } from './sampleData';

describe('createSampleData', () => {
  it('haftanın tüm 7 günü için yetim devamsızlık kaydı üretmez ve her kayıt ilgili slotun gününe uyar', () => {
    const monday = '2026-11-23';

    for (let offset = 0; offset < 7; offset++) {
      const today = addDays(monday, offset);
      const data = createSampleData(today);
      const slotsById = new Map(data.slots.map((s) => [s.id, s]));

      expect(data.attendances.length).toBeGreaterThan(0);

      for (const att of data.attendances) {
        const slot = slotsById.get(att.slotId);
        expect(slot, `${today} günü ${att.slotId} slotu bulunamadı`).toBeDefined();
        expect(weekdayOf(att.date)).toBe(slot!.weekday);
        expect(att.date >= slot!.validFrom).toBe(true);
        expect(att.date <= slot!.validTo).toBe(true);
        expect(att.date <= today).toBe(true);
      }

      const summaries = summarizeAllCourses(data.courses, data.slots, data.attendances, {
        date: today,
        time: '23:59',
      });
      const mathSummary = summaries.find((s) => s.courseId === 'sample-course-math');
      // 2 adet slot-math-mon (lessonCount=2 => 4 saat) + 1 adet slot-math-thu-lab (1 saat) = 5 saat
      expect(mathSummary?.absent).toBe(5);
      const physSummary = summaries.find((s) => s.courseId === 'sample-course-phys');
      expect(physSummary?.absent).toBe(1);

      const seminar = data.events.find((e) => e.id === 'event-weekly-seminar');
      expect(seminar).toBeDefined();
      expect(weekdayOf(seminar!.start.slice(0, 10))).toBe(2);
    }
  });
});
