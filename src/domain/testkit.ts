/** Yalnızca testler için ortak veri üreticileri (uygulama kodu import etmemeli). */
import type { Attendance, Course, LocalNow, Slot } from './types';

export const TERM_FROM = '2025-02-03'; // Pazartesi
export const TERM_TO = '2025-05-30'; // Cuma

export const math: Course = { id: 'c-math', name: 'Matematik', color: '#B5452F', absenceLimit: 6 };
export const physics: Course = { id: 'c-phys', name: 'Fizik', color: '#34569B' };

function slot(
  id: string,
  courseId: string,
  kind: Slot['kind'],
  weekday: Slot['weekday'],
  start: string,
  end: string,
  over: Partial<Slot> = {},
): Slot {
  return { id, courseId, kind, weekday, start, end, validFrom: TERM_FROM, validTo: TERM_TO, ...over };
}

/** Matematik: Pzt/Çar/Cum 2'şer saat ders + Perşembe recitation + Salı lab → 5 şablon. */
export const mathSlots: Slot[] = [
  slot('m-mon', math.id, 'lecture', 0, '09:00', '11:00'),
  slot('m-wed', math.id, 'lecture', 2, '09:00', '11:00'),
  slot('m-fri', math.id, 'lecture', 4, '09:00', '11:00'),
  slot('m-rec', math.id, 'recitation', 3, '13:00', '14:00'),
  slot('m-lab', math.id, 'lab', 1, '14:00', '16:00'),
];

export const physSlots: Slot[] = [slot('p-mon', physics.id, 'lecture', 0, '12:00', '14:00')];

export const allSlots: Slot[] = [...mathSlots, ...physSlots];

export const at = (date: string, time = '12:00'): LocalNow => ({ date, time });

export const att = (
  slotId: string,
  date: string,
  status: Attendance['status'],
  note?: string,
): Attendance => (note === undefined ? { slotId, date, status } : { slotId, date, status, note });
