import { describe, expect, it } from 'vitest';
import { COURSE_PALETTE } from './palette';
import {
  filterByOwner,
  filterEventsByOwner,
  filterTasksByOwner,
  matchesOwnerFilter,
  nextCategoryColor,
  removeCategoryRefs,
  resolveOwner,
} from './categories';
import type { AppData, CalEvent, Category, Course, Task } from './types';

describe('categories domain logic', () => {
  const c1: Category = { id: 'cat-work', name: 'İş', color: '#1F6F85' };
  const c2: Category = { id: 'cat-sport', name: 'Spor', color: '#2E7A5B' };
  const categories = [c1, c2];

  const courseMath: Course = { id: 'crs-math', name: 'Matematik', color: '#B5452F' };
  const courses = [courseMath];

  describe('nextCategoryColor', () => {
    it('sayı veya kategori dizisiyle döngüsel pigment döner', () => {
      expect(nextCategoryColor(0)).toBe(COURSE_PALETTE[0].hex);
      expect(nextCategoryColor(1)).toBe(COURSE_PALETTE[1].hex);
      expect(nextCategoryColor([])).toBe(COURSE_PALETTE[0].hex);
      expect(nextCategoryColor(categories)).toBe(COURSE_PALETTE[2].hex);
      expect(nextCategoryColor(10)).toBe(COURSE_PALETTE[0].hex); // döngüsel
    });
  });

  describe('resolveOwner', () => {
    it('ders bağlıysa kind: course, ders adı ve rengini döner', () => {
      const item = { courseId: 'crs-math', color: '#999999' };
      const res = resolveOwner(item, courses, categories);
      expect(res).toEqual({
        kind: 'course',
        name: 'Matematik',
        color: '#B5452F',
      });
    });

    it('kategori bağlıysa kind: category, kategori adı ve rengini döner', () => {
      const item = { categoryId: 'cat-sport' };
      const res = resolveOwner(item, courses, categories);
      expect(res).toEqual({
        kind: 'category',
        name: 'Spor',
        color: '#2E7A5B',
      });
    });

    it('hiçbirine bağlı değilse kind: none döner ve kendi rengini korur', () => {
      const item = { color: '#abcdef' };
      const res = resolveOwner(item, courses, categories);
      expect(res).toEqual({
        kind: 'none',
        name: undefined,
        color: '#abcdef',
      });
    });

    it('yetim kurs referansını tolere eder (name undefined, color öğe rengi)', () => {
      const item = { courseId: 'non-existing', color: '#112233' };
      const res = resolveOwner(item, courses, categories);
      expect(res).toEqual({
        kind: 'course',
        name: undefined,
        color: '#112233',
      });
    });

    it('yetim kategori referansını tolere eder (name undefined, color öğe rengi)', () => {
      const item = { categoryId: 'non-existing', color: '#445566' };
      const res = resolveOwner(item, courses, categories);
      expect(res).toEqual({
        kind: 'category',
        name: undefined,
        color: '#445566',
      });
    });
  });

  describe('ownerFilter and helpers', () => {
    const taskCourse: Task = { id: 't1', title: 'Ödev', priority: 'high', done: false, courseId: 'crs-math' };
    const taskCat: Task = { id: 't2', title: 'Antrenman', priority: 'medium', done: false, categoryId: 'cat-sport' };
    const taskNone: Task = { id: 't3', title: 'Kişisel', priority: 'low', done: false };
    const tasks = [taskCourse, taskCat, taskNone];

    it('matchesOwnerFilter: all, none, courseId, categoryId koşullarını doğru sınar', () => {
      expect(matchesOwnerFilter(taskCourse, 'all')).toBe(true);
      expect(matchesOwnerFilter(taskNone, 'none')).toBe(true);
      expect(matchesOwnerFilter(taskCourse, 'none')).toBe(false);

      expect(matchesOwnerFilter(taskCourse, { courseId: 'crs-math' })).toBe(true);
      expect(matchesOwnerFilter(taskCat, { courseId: 'crs-math' })).toBe(false);

      expect(matchesOwnerFilter(taskCat, { categoryId: 'cat-sport' })).toBe(true);
      expect(matchesOwnerFilter(taskNone, { categoryId: 'cat-sport' })).toBe(false);
    });

    it('filterTasksByOwner ve filterEventsByOwner yardımcıları doğru filtreler', () => {
      expect(filterTasksByOwner(tasks, 'all')).toHaveLength(3);
      expect(filterTasksByOwner(tasks, 'none')).toEqual([taskNone]);
      expect(filterTasksByOwner(tasks, { courseId: 'crs-math' })).toEqual([taskCourse]);
      expect(filterTasksByOwner(tasks, { categoryId: 'cat-sport' })).toEqual([taskCat]);

      const ev1: CalEvent = { id: 'e1', title: 'Ders', start: '2025-02-01', end: '2025-02-01', allDay: true, courseId: 'crs-math' };
      const ev2: CalEvent = { id: 'e2', title: 'Koşu', start: '2025-02-02', end: '2025-02-02', allDay: true, categoryId: 'cat-sport' };
      const events = [ev1, ev2];
      expect(filterEventsByOwner(events, { categoryId: 'cat-sport' })).toEqual([ev2]);
      expect(filterByOwner(events, 'all')).toHaveLength(2);
    });
  });

  describe('removeCategoryRefs', () => {
    it('kategori silinince bağlı görev ve etkinliklerin categoryId alanı silinir ve kategori listeden çıkar', () => {
      const data: AppData = {
        schemaVersion: 1,
        categories: [c1, c2],
        courses: [courseMath],
        slots: [],
        attendances: [],
        events: [
          { id: 'e1', title: 'İş toplantısı', start: '2025-03-01', end: '2025-03-01', allDay: true, categoryId: 'cat-work' },
          { id: 'e2', title: 'Spor', start: '2025-03-02', end: '2025-03-02', allDay: true, categoryId: 'cat-sport' },
          { id: 'e3', title: 'Sınav', start: '2025-03-03', end: '2025-03-03', allDay: true, courseId: 'crs-math' },
        ],
        tasks: [
          { id: 't1', title: 'Rapor', priority: 'high', done: false, categoryId: 'cat-work' },
          { id: 't2', title: 'Koşu', priority: 'low', done: false, categoryId: 'cat-sport' },
          { id: 't3', title: 'Ödev', priority: 'urgent', done: false, courseId: 'crs-math' },
        ],
      };

      const cleaned = removeCategoryRefs(data, 'cat-work');

      // Kategorilerden çıkarıldı mı?
      expect(cleaned.categories).toEqual([c2]);

      // cat-work'e bağlı e1'in categoryId'si kaldırıldı mı?
      expect(cleaned.events.find((e) => e.id === 'e1')?.categoryId).toBeUndefined();
      // cat-sport'a bağlı e2 korundu mu?
      expect(cleaned.events.find((e) => e.id === 'e2')?.categoryId).toBe('cat-sport');
      // ders bağlı e3 korundu mu?
      expect(cleaned.events.find((e) => e.id === 'e3')?.courseId).toBe('crs-math');

      // cat-work'e bağlı t1'in categoryId'si kaldırıldı mı?
      expect(cleaned.tasks.find((t) => t.id === 't1')?.categoryId).toBeUndefined();
      // t2 ve t3 korundu mu?
      expect(cleaned.tasks.find((t) => t.id === 't2')?.categoryId).toBe('cat-sport');
      expect(cleaned.tasks.find((t) => t.id === 't3')?.courseId).toBe('crs-math');

      // Orijinal veri değişmedi (immutability)
      expect(data.categories).toHaveLength(2);
      expect(data.tasks[0].categoryId).toBe('cat-work');
    });
  });
});
