import { describe, expect, it } from 'vitest';
import {
  generateSessions,
  generateSlotSessions,
  inferDefaultSemesterDates,
  slotHasSessionOn,
} from './sessions';
import { allSlots, at, mathSlots, TERM_FROM, TERM_TO } from './testkit';
import type { Slot } from './types';

const slotOf = (over: Partial<Slot> = {}): Slot => ({
  id: 's',
  courseId: 'c',
  kind: 'lecture',
  weekday: 0,
  start: '09:00',
  end: '10:00',
  validFrom: '2025-02-03',
  validTo: '2025-02-24',
  ...over,
});

describe('generateSlotSessions', () => {
  it('haftalık: dönem içindeki tüm Pazartesiler, validFrom/validTo dahil', () => {
    const s = generateSlotSessions(slotOf(), '2025-01-01', '2025-12-31');
    expect(s.map((x) => x.date)).toEqual(['2025-02-03', '2025-02-10', '2025-02-17', '2025-02-24']);
    expect(s[0]).toMatchObject({ key: 's|2025-02-03', slotId: 's', courseId: 'c', weekday: 0, start: '09:00' });
  });

  it('aralık dönemden dardır: yalnızca aralık', () => {
    const s = generateSlotSessions(slotOf(), '2025-02-10', '2025-02-16');
    expect(s.map((x) => x.date)).toEqual(['2025-02-10']);
  });

  it('dönem dışı: öncesi/sonrası üretilmez', () => {
    expect(generateSlotSessions(slotOf(), '2024-01-01', '2025-02-02')).toEqual([]);
    expect(generateSlotSessions(slotOf(), '2025-02-25', '2026-01-01')).toEqual([]);
    // Dönem bitişinden sonraki Pazartesi
    expect(slotHasSessionOn(slotOf(), '2025-03-03')).toBe(false);
    expect(slotHasSessionOn(slotOf(), '2025-01-27')).toBe(false);
  });

  it('dönem sınırları dahil: validFrom ve validTo günü weekday ile eşleşiyorsa oturum var', () => {
    const s = slotOf({ validFrom: '2025-02-03', validTo: '2025-02-10' });
    expect(slotHasSessionOn(s, '2025-02-03')).toBe(true);
    expect(slotHasSessionOn(s, '2025-02-10')).toBe(true);
    expect(slotHasSessionOn(s, '2025-02-17')).toBe(false);
  });

  it('weekday validFrom ile eşleşmiyorsa ilk oturum sonraki eşleşen gün', () => {
    // validFrom Salı, slot Cuma
    const s = slotOf({ weekday: 4, validFrom: '2025-02-04', validTo: '2025-02-28' });
    expect(generateSlotSessions(s, '2025-01-01', '2025-12-31').map((x) => x.date)).toEqual([
      '2025-02-07', '2025-02-14', '2025-02-21', '2025-02-28',
    ]);
  });

  it('tek gün: validFrom === validTo', () => {
    const hit = slotOf({ validFrom: '2025-02-05', validTo: '2025-02-05', weekday: 2 }); // Çarşamba
    expect(generateSlotSessions(hit, '2025-01-01', '2025-12-31').map((x) => x.date)).toEqual(['2025-02-05']);
    const miss = slotOf({ validFrom: '2025-02-05', validTo: '2025-02-05', weekday: 0 });
    expect(generateSlotSessions(miss, '2025-01-01', '2025-12-31')).toEqual([]);
  });

  it('tek günlük aralık', () => {
    expect(generateSlotSessions(slotOf(), '2025-02-10', '2025-02-10')).toHaveLength(1);
    expect(generateSlotSessions(slotOf(), '2025-02-11', '2025-02-11')).toHaveLength(0);
  });

  it('bozuk slot (validFrom > validTo, geçersiz weekday) → boş', () => {
    expect(generateSlotSessions(slotOf({ validFrom: '2025-03-01', validTo: '2025-02-01' }), '2025-01-01', '2025-12-31')).toEqual([]);
    expect(generateSlotSessions(slotOf({ weekday: 7 as never }), '2025-01-01', '2025-12-31')).toEqual([]);
    expect(generateSlotSessions(slotOf({ validTo: '2025-02-30' }), '2025-01-01', '2025-12-31')).toEqual([]);
  });

  it('geçersiz aralık argümanı RangeError; ters aralık boş', () => {
    expect(() => generateSlotSessions(slotOf(), '2025-02-30', '2025-03-01')).toThrow(RangeError);
    expect(generateSlotSessions(slotOf(), '2025-03-01', '2025-02-01')).toEqual([]);
  });

  it('DST haftalarında oturum günleri 7 gün arayla ve aynı weekday', () => {
    for (const w of [0, 6] as const) {
      const s = slotOf({ weekday: w, validFrom: '2025-03-01', validTo: '2025-11-30' });
      const dates = generateSlotSessions(s, '2025-01-01', '2025-12-31').map((x) => x.date);
      expect(dates.length).toBeGreaterThan(30);
      for (let i = 1; i < dates.length; i++) {
        expect(Date.parse(dates[i] + 'T00:00:00Z') - Date.parse(dates[i - 1] + 'T00:00:00Z')).toBe(7 * 86400000);
      }
    }
  });
});

describe('generateSessions (Kabul 1: 5 ayrı şablon)', () => {
  it('Matematik haftasında 5 ayrı slot oturumu', () => {
    const week = generateSessions(mathSlots, '2025-02-03', '2025-02-09');
    expect(week).toHaveLength(5);
    expect(new Set(week.map((x) => x.slotId)).size).toBe(5);
    expect(week.map((x) => x.kind).sort()).toEqual(['lab', 'lecture', 'lecture', 'lecture', 'recitation']);
    // tarih sıralı
    expect(week.map((x) => x.date)).toEqual([...week.map((x) => x.date)].sort());
  });

  it('dönem boyunca (16 hafta) her slot 16 oturum; dönem dışı aralık 0', () => {
    const all = generateSessions(mathSlots, TERM_FROM, TERM_TO);
    expect(all).toHaveLength(5 * 17); // 3 Şub – 30 May = 17 hafta (Pzt..Cum dahil)
    expect(generateSessions(allSlots, '2025-06-01', '2025-12-31')).toEqual([]);
    expect(generateSessions(allSlots, '2024-01-01', '2025-02-02')).toEqual([]);
  });
});

describe('inferDefaultSemesterDates (P1: ortak dönem tarihi varsayılanı)', () => {
  it('mevcut slotlar varsa son geçerli slotun validFrom/validTo değerini döner', () => {
    const slots: Slot[] = [
      slotOf({ id: 's1', validFrom: '2025-02-03', validTo: '2025-05-30' }),
      slotOf({ id: 's2', validFrom: '2025-09-15', validTo: '2026-01-09' }),
    ];
    expect(inferDefaultSemesterDates(slots, at('2025-03-01'))).toEqual({
      validFrom: '2025-09-15',
      validTo: '2026-01-09',
    });
  });

  it('hiç slot yoksa now.date ve +90 gün döner', () => {
    expect(inferDefaultSemesterDates([], at('2025-03-01'))).toEqual({
      validFrom: '2025-03-01',
      validTo: '2025-05-30',
    });
  });
});

