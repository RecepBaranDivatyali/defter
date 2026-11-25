/**
 * Hayat odaklı planlayıcı kategorileri ve sahiplik (ownership) iş mantığı.
 *
 * Her görev ve etkinlik en fazla bir sahibe bağlanabilir (courseId XOR categoryId).
 * Sahiplik çözümlemesi ve filtrelemeleri burada saf fonksiyonlar olarak yer alır.
 */
import { nextCourseColor } from './palette';
import type { AppData, CalEvent, Category, Course, Task } from './types';

/** Mevcut kategori sayısına göre sıradaki pigmenti döner (palette.ts ile tam uyumlu döngüsel seçim). */
export function nextCategoryColor(
  existing: number | readonly Category[] | readonly { color?: string }[],
): string {
  const count = typeof existing === 'number' ? existing : existing.length;
  return nextCourseColor(count);
}

export type OwnerKind = 'course' | 'category' | 'none';

export interface ResolvedOwner {
  kind: OwnerKind;
  /** Varsa ders veya kategori adı; kind === 'none' veya yetim referanslarda undefined. */
  name?: string;
  /**
   * Çözümlenen renk:
   * 1. Kursa bağlıysa kurs rengi (kurs bulunamazsa öğenin kendi rengi)
   * 2. Kategoriye bağlıysa kategori rengi (kategori bulunamazsa öğenin kendi rengi)
   * 3. Sahipsizse öğenin kendi rengi (varsa)
   */
  color?: string;
}

export interface OwnableItem {
  courseId?: string;
  categoryId?: string;
  color?: string;
}

/**
 * Bir görevin veya etkinliğin sahibini ve rengini tek bir kaynaktan belirler.
 * Yetim referanslar tolere edilir (isim undefined döner, öğe rengine geri düşülür).
 */
export function resolveOwner(
  item: OwnableItem,
  courses: readonly Course[],
  categories: readonly Category[],
): ResolvedOwner {
  if (item.courseId) {
    const course = courses.find((c) => c.id === item.courseId);
    return {
      kind: 'course',
      name: course?.name,
      color: course?.color ?? item.color,
    };
  }
  if (item.categoryId) {
    const category = categories.find((c) => c.id === item.categoryId);
    return {
      kind: 'category',
      name: category?.name,
      color: category?.color ?? item.color,
    };
  }
  return {
    kind: 'none',
    name: undefined,
    color: item.color,
  };
}

export type OwnerFilter =
  | 'all'
  | { courseId: string }
  | { categoryId: string }
  | 'none';

/** Bir öğenin verilen sahiplik filtresine uyup uymadığını sınar. */
export function matchesOwnerFilter(
  item: OwnableItem,
  filter?: OwnerFilter,
): boolean {
  if (!filter || filter === 'all') return true;
  if (filter === 'none') {
    return !item.courseId && !item.categoryId;
  }
  if ('courseId' in filter) {
    return item.courseId === filter.courseId;
  }
  if ('categoryId' in filter) {
    return item.categoryId === filter.categoryId;
  }
  return true;
}

/**
 * Görev ve etkinlik listesini ortak sahiplik filtresine göre filtreler.
 * 'all' veya undefined durumunda listenin sığ bir kopyasını döner.
 */
export function filterByOwner<T extends OwnableItem>(
  items: readonly T[],
  filter?: OwnerFilter,
): T[] {
  if (!filter || filter === 'all') return items.slice();
  return items.filter((item) => matchesOwnerFilter(item, filter));
}

/** Görevleri sahiplik filtresine göre filtreler. */
export function filterTasksByOwner(
  tasks: readonly Task[],
  filter?: OwnerFilter,
): Task[] {
  return filterByOwner(tasks, filter);
}

/** Etkinlikleri sahiplik filtresine göre filtreler. */
export function filterEventsByOwner(
  events: readonly CalEvent[],
  filter?: OwnerFilter,
): CalEvent[] {
  return filterByOwner(events, filter);
}

/**
 * Bir kategori silindiğinde veri modelindeki referanslarını temizler (saf fonksiyon).
 * - `categories` dizisinden kategoriyi çıkarır.
 * - Bu kategoriye bağlı `Task` ve `CalEvent` öğelerinin `categoryId` alanını siler.
 * - Orijinal `data` nesnesini değiştirmez, yeni bir kopyasını döner.
 */
export function removeCategoryRefs(data: AppData, categoryId: string): AppData {
  const categories = (data.categories ?? []).filter((c) => c.id !== categoryId);
  const tasks = data.tasks.map((task) => {
    if (task.categoryId === categoryId) {
      const { categoryId: _drop, ...rest } = task;
      void _drop;
      return rest;
    }
    return task;
  });
  const events = data.events.map((event) => {
    if (event.categoryId === categoryId) {
      const { categoryId: _drop, ...rest } = event;
      void _drop;
      return rest;
    }
    return event;
  });

  return {
    ...data,
    categories,
    tasks,
    events,
  };
}
