/**
 * Görev sıralama / filtreleme / takvim (due) girdileri.
 *
 * "Son tarih" semantiği: yalnızca tarih ('YYYY-MM-DD') → o günün sonuna kadar süre var.
 * Saatli ('...THH:mm') → o dakikaya kadar; dakika geçince gecikmiş.
 */
import { endOfWeek, splitLocalIso, toLocalIso } from './dates';
import type { ISODate, LocalNow, Task, TaskPriority } from './types';
import { matchesOwnerFilter, type OwnerFilter } from './categories';

export const PRIORITY_RANK: Record<TaskPriority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  urgent: 3,
};

export const PRIORITY_LEVEL: Record<TaskPriority, 1 | 2 | 3 | 4> = {
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
};

export function priorityLevel(p: TaskPriority): 1 | 2 | 3 | 4 {
  return PRIORITY_LEVEL[p];
}

export type TaskFilter =
  | 'all' // her şey (tamamlananlar dahil)
  | 'active' // tamamlanmamış
  | 'today' // tamamlanmamış, son tarihi bugün
  | 'thisWeek' // tamamlanmamış, son tarihi [bugün, haftanın Pazar'ı]
  | 'overdue' // tamamlanmamış, son tarihi geçmiş
  | 'completed'; // tamamlanmış

export type TaskSortOrder =
  | 'priority' // önem (acil → düşük), sonra son tarih (yakın → uzak, tarihsiz sonda)
  | 'due'; // son tarih (yakın → uzak, tarihsiz sonda), sonra önem

/** Son tarihin tarih kısmı; yoksa undefined. */
export function dueDateOf(task: Pick<Task, 'due'>): ISODate | undefined {
  return task.due ? splitLocalIso(task.due).date : undefined;
}

/** Sıralanabilir anahtar: tarih + 'T' + saat (saat yoksa '24:00' = günün sonu). */
function dueSortKey(task: Pick<Task, 'due'>): string | undefined {
  if (!task.due) return undefined;
  const p = splitLocalIso(task.due);
  return `${p.date}T${p.time ?? '24:00'}`;
}

/** Gecikmiş: tamamlanmamış + son tarihi geçmiş. */
export function isOverdue(task: Task, now: LocalNow): boolean {
  if (task.done || !task.due) return false;
  const p = splitLocalIso(task.due);
  if (p.date < now.date) return true;
  return p.date === now.date && p.time !== undefined && p.time < now.time;
}

export function isDueToday(task: Task, now: LocalNow): boolean {
  return !task.done && dueDateOf(task) === now.date;
}

export function isDueThisWeek(task: Task, now: LocalNow): boolean {
  if (task.done) return false;
  const d = dueDateOf(task);
  return d !== undefined && d >= now.date && d <= endOfWeek(now.date);
}

function toOwnerFilter(filterOrCourseId?: OwnerFilter | string): OwnerFilter | undefined {
  if (!filterOrCourseId) return undefined;
  if (filterOrCourseId === 'all' || filterOrCourseId === 'none') {
    return filterOrCourseId;
  }
  if (typeof filterOrCourseId === 'string') {
    return { courseId: filterOrCourseId };
  }
  return filterOrCourseId;
}

export function filterTasks(
  tasks: readonly Task[],
  filter: TaskFilter,
  now: LocalNow,
  ownerOrCourseId?: OwnerFilter | string,
): Task[] {
  const ownerFilter = toOwnerFilter(ownerOrCourseId);
  const base = ownerFilter ? tasks.filter((t) => matchesOwnerFilter(t, ownerFilter)) : tasks.slice();
  switch (filter) {
    case 'all':
      return base.slice();
    case 'active':
      return base.filter((t) => !t.done);
    case 'completed':
      return base.filter((t) => t.done);
    case 'overdue':
      return base.filter((t) => isOverdue(t, now));
    case 'today':
      return base.filter((t) => isDueToday(t, now));
    case 'thisWeek':
      return base.filter((t) => isDueThisWeek(t, now));
  }
}

/**
 * Görevleri derse göre filtreler.
 * courseId undefined veya '' ise tüm görevlerin kopyasını döner.
 */
export function filterTasksByCourse(tasks: readonly Task[], courseId?: string): Task[] {
  if (!courseId) return tasks.slice();
  return tasks.filter((t) => t.courseId === courseId);
}

function compareDue(a: Task, b: Task): number {
  const ka = dueSortKey(a);
  const kb = dueSortKey(b);
  if (ka === kb) return 0;
  if (ka === undefined) return 1; // tarihsiz en sonda
  if (kb === undefined) return -1;
  return ka < kb ? -1 : 1;
}

const comparePriorityDesc = (a: Task, b: Task) =>
  PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];

/**
 * Karşılaştırıcı. Tamamlanmamışlar önce; tamamlananlar sonda (en son tamamlanan üstte).
 * Eşitlikte başlık (tr), sonra id → deterministik.
 */
export function compareTasks(order: TaskSortOrder = 'priority') {
  return (a: Task, b: Task): number => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.done && b.done) {
      const da = a.doneAt ?? '';
      const db = b.doneAt ?? '';
      if (da !== db) return da < db ? 1 : -1;
    }
    const primary =
      order === 'priority'
        ? comparePriorityDesc(a, b) || compareDue(a, b)
        : compareDue(a, b) || comparePriorityDesc(a, b);
    return primary || a.title.localeCompare(b.title, 'tr') || a.id.localeCompare(b.id);
  };
}

export function sortTasks(tasks: readonly Task[], order: TaskSortOrder = 'priority'): Task[] {
  return tasks.slice().sort(compareTasks(order));
}

/** Filtrele + sırala. */
export function queryTasks(
  tasks: readonly Task[],
  filter: TaskFilter,
  now: LocalNow,
  order: TaskSortOrder = 'priority',
  ownerOrCourseId?: OwnerFilter | string,
): Task[] {
  return sortTasks(filterTasks(tasks, filter, now, ownerOrCourseId), order);
}

/** Tamamla: done=true, doneAt=şimdi (yerel). Girdiyi değiştirmez. */
export function completeTask(task: Task, at: Date = new Date()): Task {
  return { ...task, done: true, doneAt: toLocalIso(at) };
}

/** Geri al: done=false, doneAt silinir. */
export function reopenTask(task: Task): Task {
  const { doneAt: _drop, ...rest } = task;
  void _drop;
  return { ...rest, done: false };
}

export interface TaskDueEntry {
  taskId: string;
  task: Task;
  date: ISODate;
  /** Saatsiz son tarihte undefined. */
  time?: string;
}

export type TaskSectionKey = 'overdue' | 'today' | 'thisWeek' | 'later' | 'undated' | 'done';

export interface TaskSectionGroups {
  overdue: Task[];
  today: Task[];
  thisWeek: Task[];
  later: Task[];
  undated: Task[];
  done: Task[];
}

/**
 * Görevleri DESIGN.md ekranındaki 6 kümeye ayırır:
 *  - done: tamamlananlar (task.done === true)
 *  - overdue: gecikmiş (tamamlanmamış ve son tarihi geçmiş)
 *  - today: bugün (tamamlanmamış, son tarihi bugün ve henüz gecikmemiş)
 *  - thisWeek: bu hafta (tamamlanmamış, son tarihi [yarın .. haftanın Pazar'ı])
 *  - later: sonra (tamamlanmamış, son tarihi bu haftanın Pazar'ından sonra)
 *  - undated: tarihsiz (tamamlanmamış, son tarihi olmayanlar)
 *
 * Her küme kendi içinde sortTasks(..., order) ile sıralanır.
 */
export function groupTasksBySection(
  tasks: readonly Task[],
  now: LocalNow,
  order: TaskSortOrder = 'priority',
  ownerOrCourseId?: OwnerFilter | string,
): TaskSectionGroups {
  const overdue: Task[] = [];
  const today: Task[] = [];
  const thisWeek: Task[] = [];
  const later: Task[] = [];
  const undated: Task[] = [];
  const done: Task[] = [];

  const weekEnd = endOfWeek(now.date);
  const ownerFilter = toOwnerFilter(ownerOrCourseId);
  const filtered = ownerFilter ? tasks.filter((t) => matchesOwnerFilter(t, ownerFilter)) : tasks.slice();

  for (const task of filtered) {
    if (task.done) {
      done.push(task);
      continue;
    }
    if (!task.due) {
      undated.push(task);
      continue;
    }
    if (isOverdue(task, now)) {
      overdue.push(task);
      continue;
    }
    const d = dueDateOf(task)!;
    if (d === now.date) {
      today.push(task);
    } else if (d > now.date && d <= weekEnd) {
      thisWeek.push(task);
    } else {
      later.push(task);
    }
  }

  return {
    overdue: sortTasks(overdue, order),
    today: sortTasks(today, order),
    thisWeek: sortTasks(thisWeek, order),
    later: sortTasks(later, order),
    undated: sortTasks(undated, order),
    done: sortTasks(done, order),
  };
}

/**
 * Takvimde gösterilecek son tarih girdileri ([from, to] dahil). Tamamlananlar varsayılan olarak
 * hariç (SPEC: tamamlanınca vurgudan çıkar); includeDone ile eklenebilir.
 */
export function taskDueEntries(
  tasks: readonly Task[],
  from: ISODate,
  to: ISODate,
  opts: { includeDone?: boolean } = {},
): TaskDueEntry[] {
  const out: TaskDueEntry[] = [];
  for (const task of tasks) {
    if (!task.due || (task.done && !opts.includeDone)) continue;
    const p = splitLocalIso(task.due);
    if (p.date < from || p.date > to) continue;
    out.push({ taskId: task.id, task, date: p.date, time: p.time });
  }
  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time ?? '24:00').localeCompare(b.time ?? '24:00') ||
      a.taskId.localeCompare(b.taskId),
  );
}
