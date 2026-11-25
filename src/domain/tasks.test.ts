import { describe, expect, it } from 'vitest';
import {
  completeTask,
  filterTasks,
  filterTasksByCourse,
  groupTasksBySection,
  isOverdue,
  priorityLevel,
  PRIORITY_LEVEL,
  queryTasks,
  reopenTask,
  sortTasks,
  taskDueEntries,
} from './tasks';
import type { Task } from './types';
import { at } from './testkit';

const t = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  title: id,
  priority: 'medium',
  done: false,
  ...over,
});

// 2025-03-12 Çarşamba 12:00 → hafta Pzt 03-10 … Paz 03-16
const NOW = at('2025-03-12', '12:00');

describe('Kabul 5: sıralama (önem + son tarih)', () => {
  const tasks = [
    t('low-soon', { priority: 'low', due: '2025-03-13' }),
    t('urgent-late', { priority: 'urgent', due: '2025-03-30' }),
    t('high-soon', { priority: 'high', due: '2025-03-13' }),
    t('high-nodue', { priority: 'high' }),
    t('high-sooner', { priority: 'high', due: '2025-03-12T18:00' }),
    t('urgent-nodue', { priority: 'urgent' }),
  ];
  it("'priority': önem ↓, sonra son tarih ↑, tarihsiz sonda", () => {
    expect(sortTasks(tasks).map((x) => x.id)).toEqual([
      'urgent-late', 'urgent-nodue', 'high-sooner', 'high-soon', 'high-nodue', 'low-soon',
    ]);
  });
  it("'due': son tarih ↑, sonra önem ↓", () => {
    expect(sortTasks(tasks, 'due').map((x) => x.id)).toEqual([
      'high-sooner', 'high-soon', 'low-soon', 'urgent-late', 'urgent-nodue', 'high-nodue',
    ]);
  });
  it('tarih-only, aynı günün saatli görevinden SONRA (günün sonu)', () => {
    const r = sortTasks([t('a', { due: '2025-03-13' }), t('b', { due: '2025-03-13T09:00' })]);
    expect(r.map((x) => x.id)).toEqual(['b', 'a']);
  });
  it('tamamlananlar sonda, en son tamamlanan üstte; girdiyi değiştirmez', () => {
    const input = [
      t('done-old', { done: true, doneAt: '2025-03-01T10:00:00', priority: 'urgent' }),
      t('open', { priority: 'low' }),
      t('done-new', { done: true, doneAt: '2025-03-02T10:00:00' }),
    ];
    const copy = JSON.stringify(input);
    expect(sortTasks(input).map((x) => x.id)).toEqual(['open', 'done-new', 'done-old']);
    expect(JSON.stringify(input)).toBe(copy);
  });
  it('eşitlikte deterministik (başlık, id)', () => {
    const r = sortTasks([t('b'), t('a'), t('c')]);
    expect(r.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('gecikmiş', () => {
  it('yalnızca tarih: bugün gecikmiş DEĞİL, dün gecikmiş', () => {
    expect(isOverdue(t('x', { due: '2025-03-12' }), NOW)).toBe(false);
    expect(isOverdue(t('x', { due: '2025-03-11' }), NOW)).toBe(true);
  });
  it('saatli: dakika geçince gecikmiş', () => {
    expect(isOverdue(t('x', { due: '2025-03-12T11:59' }), NOW)).toBe(true);
    expect(isOverdue(t('x', { due: '2025-03-12T12:00' }), NOW)).toBe(false);
    expect(isOverdue(t('x', { due: '2025-03-12T12:01' }), NOW)).toBe(false);
  });
  it('tamamlanan / tarihsiz asla gecikmiş değil', () => {
    expect(isOverdue(t('x', { due: '2020-01-01', done: true }), NOW)).toBe(false);
    expect(isOverdue(t('x'), NOW)).toBe(false);
  });
});

describe('filtreler', () => {
  const tasks = [
    t('overdue', { due: '2025-03-10' }),
    t('overdue-today-time', { due: '2025-03-12T08:00' }),
    t('today', { due: '2025-03-12' }),
    t('tomorrow', { due: '2025-03-13' }),
    t('sunday', { due: '2025-03-16' }),
    t('next-monday', { due: '2025-03-17' }),
    t('nodue'),
    t('done-today', { due: '2025-03-12', done: true, doneAt: '2025-03-12T09:00:00' }),
    t('done-overdue', { due: '2025-03-01', done: true }),
  ];
  const ids = (f: Parameters<typeof filterTasks>[1]) => filterTasks(tasks, f, NOW).map((x) => x.id);

  it('all / active / completed', () => {
    expect(ids('all')).toHaveLength(9);
    expect(ids('active')).toHaveLength(7);
    expect(ids('completed')).toEqual(['done-today', 'done-overdue']);
  });
  it('overdue', () => expect(ids('overdue')).toEqual(['overdue', 'overdue-today-time']));
  it('today (tamamlananlar hariç, saati geçmiş bugünküler dahil)', () =>
    expect(ids('today')).toEqual(['overdue-today-time', 'today']));
  it('thisWeek: bugün … hafta sonu Pazar (dahil), gelecek Pazartesi hariç', () =>
    expect(ids('thisWeek')).toEqual(['overdue-today-time', 'today', 'tomorrow', 'sunday']));
  it('hafta sınırı: Pazar günü "bu hafta" yalnızca bugün', () => {
    const sun = at('2025-03-16');
    expect(filterTasks(tasks, 'thisWeek', sun).map((x) => x.id)).toEqual(['sunday']);
  });
  it('queryTasks filtre + sıra', () => {
    expect(queryTasks(tasks, 'thisWeek', NOW, 'due').map((x) => x.id)).toEqual([
      'overdue-today-time', 'today', 'tomorrow', 'sunday',
    ]);
  });
});

describe('tamamla / geri al', () => {
  it('completeTask doneAt yerel zaman; reopenTask doneAt siler; girdi değişmez', () => {
    const orig = t('x', { due: '2025-03-12' });
    const done = completeTask(orig, new Date(2025, 2, 12, 23, 59, 5));
    expect(done).toMatchObject({ done: true, doneAt: '2025-03-12T23:59:05' });
    expect(orig.done).toBe(false);
    const back = reopenTask(done);
    expect(back.done).toBe(false);
    expect('doneAt' in back).toBe(false);
    expect(filterTasks([done], 'active', NOW)).toEqual([]);
    expect(filterTasks([done], 'overdue', NOW)).toEqual([]);
  });
});

describe('takvimde son tarih girdileri', () => {
  const tasks = [
    t('a', { due: '2025-03-12T15:00' }),
    t('b', { due: '2025-03-12' }),
    t('c', { due: '2025-03-20' }),
    t('d', { due: '2025-03-12T09:00', done: true }),
    t('e'),
  ];
  it('aralıktakiler, tamamlananlar hariç, saatsiz günün sonunda', () => {
    const r = taskDueEntries(tasks, '2025-03-12', '2025-03-12');
    expect(r.map((x) => [x.taskId, x.date, x.time])).toEqual([
      ['a', '2025-03-12', '15:00'],
      ['b', '2025-03-12', undefined],
    ]);
  });
  it('includeDone', () => {
    expect(taskDueEntries(tasks, '2025-03-12', '2025-03-12', { includeDone: true }).map((x) => x.taskId)).toEqual(['d', 'a', 'b']);
  });
  it('aralık sınırları dahil', () => {
    expect(taskDueEntries(tasks, '2025-03-20', '2025-03-20').map((x) => x.taskId)).toEqual(['c']);
    expect(taskDueEntries(tasks, '2025-03-13', '2025-03-19')).toEqual([]);
  });
});

describe('B-03: priorityLevel (1..4)', () => {
  it('CSS [data-level=1..4] ile tam uyumlu seviyeler döner', () => {
    expect(PRIORITY_LEVEL).toEqual({ low: 1, medium: 2, high: 3, urgent: 4 });
    expect(priorityLevel('low')).toBe(1);
    expect(priorityLevel('medium')).toBe(2);
    expect(priorityLevel('high')).toBe(3);
    expect(priorityLevel('urgent')).toBe(4);
  });
});

describe('B-11: groupTasksBySection', () => {
  // NOW: 2025-03-12 Çarşamba 12:00. Hafta: 03-10 Pzt .. 03-16 Pazar.
  it('görevleri 6 kümeye ayırır ve her kümeyi sıralar', () => {
    const list = [
      t('done-task', { done: true }),
      t('overdue-yesterday', { due: '2025-03-11' }),
      t('overdue-today-past', { due: '2025-03-12T10:00' }),
      t('today-undated-time', { due: '2025-03-12' }),
      t('today-future-time', { due: '2025-03-12T15:00' }),
      t('this-week-thu', { due: '2025-03-13' }),
      t('this-week-sun', { due: '2025-03-16' }),
      t('later-next-mon', { due: '2025-03-17' }),
      t('later-next-year', { due: '2026-01-01' }),
      t('undated-task'),
    ];

    const groups = groupTasksBySection(list, NOW);

    expect(groups.overdue.map((x) => x.id)).toEqual(['overdue-yesterday', 'overdue-today-past']);
    expect(groups.today.map((x) => x.id)).toEqual(['today-future-time', 'today-undated-time']);
    expect(groups.thisWeek.map((x) => x.id)).toEqual(['this-week-thu', 'this-week-sun']);
    expect(groups.later.map((x) => x.id)).toEqual(['later-next-mon', 'later-next-year']);
    expect(groups.undated.map((x) => x.id)).toEqual(['undated-task']);
    expect(groups.done.map((x) => x.id)).toEqual(['done-task']);
  });

  it('P1: courseId ile görevleri derse göre filtreler', () => {
    const list = [
      t('m1', { courseId: 'c-math', due: '2025-03-12' }),
      t('p1', { courseId: 'c-phys', due: '2025-03-12' }),
      t('general', { due: '2025-03-12' }),
    ];

    expect(filterTasksByCourse(list).map((x) => x.id)).toEqual(['m1', 'p1', 'general']);
    expect(filterTasksByCourse(list, '').map((x) => x.id)).toEqual(['m1', 'p1', 'general']);
    expect(filterTasksByCourse(list, 'c-math').map((x) => x.id)).toEqual(['m1']);
    expect(filterTasks(list, 'today', NOW, 'c-phys').map((x) => x.id)).toEqual(['p1']);
    expect(queryTasks(list, 'active', NOW, 'priority', 'c-math').map((x) => x.id)).toEqual(['m1']);

    const mathGroups = groupTasksBySection(list, NOW, 'priority', 'c-math');
    expect(mathGroups.today.map((x) => x.id)).toEqual(['m1']);
    expect(mathGroups.overdue).toEqual([]);
  });

  it('OwnerFilter nesnesiyle ({ categoryId }, { courseId }, "none") filtreleme', () => {
    const list = [
      t('m1', { courseId: 'c-math', due: '2025-03-12' }),
      t('cat1', { categoryId: 'cat-work', due: '2025-03-12' }),
      t('none1', { due: '2025-03-12' }),
    ];

    expect(filterTasks(list, 'today', NOW, { categoryId: 'cat-work' }).map((x) => x.id)).toEqual(['cat1']);
    expect(filterTasks(list, 'today', NOW, { courseId: 'c-math' }).map((x) => x.id)).toEqual(['m1']);
    expect(filterTasks(list, 'today', NOW, 'none').map((x) => x.id)).toEqual(['none1']);

    const catGroups = groupTasksBySection(list, NOW, 'priority', { categoryId: 'cat-work' });
    expect(catGroups.today.map((x) => x.id)).toEqual(['cat1']);
  });
});

