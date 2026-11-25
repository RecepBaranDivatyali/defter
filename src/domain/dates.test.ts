import { afterEach, describe, expect, it } from 'vitest';
import {
  addDays,
  dateFromMonthIndex,
  diffDays,
  eachDate,
  endOfWeek,
  isValidDate,
  isValidTime,
  jsDayToWeekday,
  localNow,
  monthIndex,
  splitLocalIso,
  startOfWeek,
  toLocalIso,
  tryParseLocalIso,
  weekdayOf,
  weekdayToJsDay,
  WEEKDAY_NAMES_TR,
  WEEKDAY_SHORT_TR,
} from './dates';

type ProcLike = { env: Record<string, string | undefined> };
const proc = (globalThis as unknown as { process: ProcLike }).process;
const originalTZ = proc.env.TZ;
afterEach(() => {
  if (originalTZ === undefined) delete proc.env.TZ;
  else proc.env.TZ = originalTZ;
});

describe('weekdayOf: 0 = Pazartesi … 6 = Pazar', () => {
  it('bilinen günler', () => {
    expect(weekdayOf('1970-01-01')).toBe(3); // Perşembe
    expect(weekdayOf('2025-01-06')).toBe(0); // Pazartesi
    expect(weekdayOf('2025-01-07')).toBe(1);
    expect(weekdayOf('2025-01-12')).toBe(6); // Pazar
    expect(weekdayOf('1969-12-31')).toBe(2); // epoch öncesi (negatif) Çarşamba
    expect(weekdayOf('2024-02-29')).toBe(3); // artık gün, Perşembe
  });
  it('startOfWeek/endOfWeek Pazartesi–Pazar', () => {
    expect(startOfWeek('2025-01-12')).toBe('2025-01-06'); // Pazar → önceki Pazartesi
    expect(endOfWeek('2025-01-06')).toBe('2025-01-12');
    expect(startOfWeek('2025-01-08')).toBe('2025-01-06');
  });

  it('B-01: jsDayToWeekday ve weekdayToJsDay dönüşümleri ve Türkçe gün isimleri', () => {
    // JS getDay(): 0 = Pazar, 1 = Pazartesi, ..., 6 = Cumartesi
    // Domain Weekday: 0 = Pazartesi, ..., 5 = Cumartesi, 6 = Pazar
    expect(jsDayToWeekday(0)).toBe(6); // Pazar
    expect(jsDayToWeekday(1)).toBe(0); // Pazartesi
    expect(jsDayToWeekday(2)).toBe(1); // Salı
    expect(jsDayToWeekday(6)).toBe(5); // Cumartesi

    expect(weekdayToJsDay(0)).toBe(1); // Pazartesi -> JS 1
    expect(weekdayToJsDay(6)).toBe(0); // Pazar -> JS 0
    expect(weekdayToJsDay(5)).toBe(6); // Cumartesi -> JS 6

    // Çift yönlü döngü doğrulaması
    for (let js = 0; js <= 6; js++) {
      expect(weekdayToJsDay(jsDayToWeekday(js))).toBe(js);
    }

    expect(WEEKDAY_NAMES_TR).toEqual([
      'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar',
    ]);
    expect(WEEKDAY_SHORT_TR).toEqual(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cts', 'Paz']);
  });
});

describe('tarih aritmetiği', () => {
  it('ay/yıl/artık yıl geçişleri', () => {
    expect(addDays('2025-01-31', 1)).toBe('2025-02-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2025-01-01', -1)).toBe('2024-12-31');
    expect(diffDays('2025-03-01', '2025-02-01')).toBe(28);
  });
  it('eachDate dahil-dahil, ters aralık boş', () => {
    expect(eachDate('2025-02-27', '2025-03-02')).toEqual([
      '2025-02-27', '2025-02-28', '2025-03-01', '2025-03-02',
    ]);
    expect(eachDate('2025-03-02', '2025-03-02')).toEqual(['2025-03-02']);
    expect(eachDate('2025-03-03', '2025-03-02')).toEqual([]);
  });
  it('doğrulama', () => {
    expect(isValidDate('2025-02-29')).toBe(false);
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('2025-13-01')).toBe(false);
    expect(isValidDate('2025-1-1')).toBe(false);
    expect(isValidDate('2025-04-31')).toBe(false);
    expect(isValidDate(20250101)).toBe(false);
    expect(isValidTime('23:59')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('9:00')).toBe(false);
    expect(() => addDays('2025-02-30', 1)).toThrow(RangeError);
  });
  it('ay indeksi: olmayan gün null', () => {
    expect(dateFromMonthIndex(monthIndex('2025-02-01'), 30)).toBeNull();
    expect(dateFromMonthIndex(monthIndex('2025-02-01'), 28)).toBe('2025-02-28');
    expect(dateFromMonthIndex(monthIndex('2024-02-01'), 29)).toBe('2024-02-29');
  });
});

describe('saat dilimi kayması yok', () => {
  const zones = ['UTC', 'Europe/Istanbul', 'America/Los_Angeles', 'Pacific/Auckland', 'Pacific/Kiritimati'];

  it('string aritmetiği saat diliminden bağımsız (DST geçişi haftaları dahil)', () => {
    for (const tz of zones) {
      proc.env.TZ = tz;
      // ABD DST: 2025-03-09, AB DST: 2025-03-30, AB sonu: 2025-10-26, NZ: 2025-04-06
      for (const start of ['2025-03-08', '2025-03-29', '2025-10-25', '2025-04-05']) {
        let d = start;
        for (let i = 0; i < 4; i++) {
          const next = addDays(d, 1);
          expect(diffDays(next, d)).toBe(1);
          expect(weekdayOf(next)).toBe((weekdayOf(d) + 1) % 7);
          d = next;
        }
      }
      expect(addDays('2025-03-30', 1)).toBe('2025-03-31');
      expect(weekdayOf('2025-03-30')).toBe(6);
    }
  });

  it('localNow/toLocalIso yerel bileşenleri kullanır (UTC günü değil)', () => {
    for (const tz of zones) {
      proc.env.TZ = tz;
      const d = new Date(2025, 2, 30, 0, 30, 15); // yerel 30 Mart 00:30:15
      expect(localNow(d)).toEqual({ date: '2025-03-30', time: '00:30' });
      expect(toLocalIso(d)).toBe('2025-03-30T00:30:15');
      const late = new Date(2025, 11, 31, 23, 59);
      expect(localNow(late)).toEqual({ date: '2025-12-31', time: '23:59' });
    }
  });

  it('ofsetli ISO girdisi yerel güne çevrilir; ofsetsiz girdiye dokunulmaz', () => {
    proc.env.TZ = 'Europe/Istanbul'; // UTC+3
    expect(splitLocalIso('2025-03-10T21:30:00Z')).toEqual({ date: '2025-03-11', time: '00:30' });
    proc.env.TZ = 'America/Los_Angeles';
    expect(splitLocalIso('2025-03-10T21:30:00Z')).toEqual({ date: '2025-03-10', time: '14:30' });
    // ofsetsiz: her bölgede aynen
    for (const tz of zones) {
      proc.env.TZ = tz;
      expect(splitLocalIso('2025-03-10T23:30')).toEqual({ date: '2025-03-10', time: '23:30' });
      expect(splitLocalIso('2025-03-10')).toEqual({ date: '2025-03-10' });
    }
  });

  it('geçersiz tarih/saat reddedilir', () => {
    expect(tryParseLocalIso('2025-02-30T10:00')).toBeNull();
    expect(tryParseLocalIso('2025-02-10T25:00')).toBeNull();
    expect(tryParseLocalIso('yarın')).toBeNull();
    expect(tryParseLocalIso(5)).toBeNull();
    expect(() => splitLocalIso('x')).toThrow(RangeError);
  });

  it('B-02: ofsetli ISO dizgisinde geçersiz takvim günü taşmaz (null döner)', () => {
    // 30 Şubat hiçbir saat diliminde geçerli değildir
    expect(tryParseLocalIso('2025-02-30T12:00:00Z')).toBeNull();
    expect(tryParseLocalIso('2025-02-30T12:00:00+03:00')).toBeNull();
    expect(tryParseLocalIso('2025-04-31T09:00:00Z')).toBeNull();
    // Geçerli olanlar doğru parse edilmeye devam eder
    expect(tryParseLocalIso('2025-02-28T12:00:00Z')).not.toBeNull();
  });
});
