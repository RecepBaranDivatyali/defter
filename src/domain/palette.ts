/**
 * 10 ders pigmenti (docs/DESIGN.md ve src/styles/tokens.css ile birebir uyumlu).
 * Tüm renkler --surface üzerinde en az 3.5:1 kontrast sağlar.
 */
export interface CourseColorItem {
  id: string;
  name: string;
  hex: string;
}

export const COURSE_PALETTE: readonly CourseColorItem[] = [
  { id: 'course-1', name: 'Kiremit', hex: '#B5452F' },
  { id: 'course-2', name: 'Hardal', hex: '#B97708' },
  { id: 'course-3', name: 'Zeytin', hex: '#667626' },
  { id: 'course-4', name: 'Çam', hex: '#2E7A5B' },
  { id: 'course-5', name: 'Petrol', hex: '#1F6F85' },
  { id: 'course-6', name: 'Lacivert', hex: '#34569B' },
  { id: 'course-7', name: 'Erik', hex: '#8C4A6B' },
  { id: 'course-8', name: 'Kahve', hex: '#85603F' },
  { id: 'course-9', name: 'Kurşun', hex: '#5E6B73' },
  { id: 'course-10', name: 'Gül', hex: '#B04A6A' },
] as const;

/** Mevcut ders sayısına göre sıradaki pigmenti döner (döngüsel). */
export function nextCourseColor(existingCount: number): string {
  const count = Math.max(0, Math.floor(existingCount));
  return COURSE_PALETTE[count % COURSE_PALETTE.length].hex;
}
