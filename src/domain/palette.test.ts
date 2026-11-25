import { describe, expect, it } from 'vitest';
import { COURSE_PALETTE, nextCourseColor } from './palette';

describe('B-05: COURSE_PALETTE & nextCourseColor', () => {
  it('10 ders pigmenti tokens.css ile tam uyumludur', () => {
    expect(COURSE_PALETTE).toHaveLength(10);
    expect(COURSE_PALETTE.map((c) => c.hex)).toEqual([
      '#B5452F', // Kiremit
      '#B97708', // Hardal
      '#667626', // Zeytin
      '#2E7A5B', // Çam
      '#1F6F85', // Petrol
      '#34569B', // Lacivert
      '#8C4A6B', // Erik
      '#85603F', // Kahve
      '#5E6B73', // Kurşun
      '#B04A6A', // Gül
    ]);
    expect(COURSE_PALETTE.map((c) => c.id)).toEqual([
      'course-1', 'course-2', 'course-3', 'course-4', 'course-5',
      'course-6', 'course-7', 'course-8', 'course-9', 'course-10',
    ]);
  });

  it('nextCourseColor sırayla ve döngüsel renk atar', () => {
    expect(nextCourseColor(0)).toBe('#B5452F');
    expect(nextCourseColor(1)).toBe('#B97708');
    expect(nextCourseColor(9)).toBe('#B04A6A');
    expect(nextCourseColor(10)).toBe('#B5452F'); // 10. derste başa döner
    expect(nextCourseColor(15)).toBe('#34569B'); // 5. renk (lacivert)
    expect(nextCourseColor(-1)).toBe('#B5452F'); // güvenli fallback
  });
});
