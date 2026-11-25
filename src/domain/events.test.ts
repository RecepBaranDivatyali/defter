import { describe, expect, it } from 'vitest';
import { addDays, eachDate } from './dates';
import { expandEvent, expandEvents } from './events';
import type { CalEvent } from './types';

const ev = (over: Partial<CalEvent> = {}): CalEvent => ({
  id: 'e',
  title: 'Etkinlik',
  start: '2025-03-10T09:00',
  end: '2025-03-10T10:00',
  allDay: false,
  ...over,
});
const dates = (e: CalEvent, from: string, to: string) => expandEvent(e, from, to).map((o) => o.startDate);

describe('tekrarsız etkinlik', () => {
  it('aralıkta ise bir kez, dışında ise hiç', () => {
    expect(dates(ev(), '2025-03-01', '2025-03-31')).toEqual(['2025-03-10']);
    expect(dates(ev(), '2025-03-10', '2025-03-10')).toEqual(['2025-03-10']);
    expect(dates(ev(), '2025-03-11', '2025-03-31')).toEqual([]);
    expect(dates(ev(), '2025-03-01', '2025-03-09')).toEqual([]);
  });
  it('oluşum alanları', () => {
    const [o] = expandEvent(ev(), '2025-03-01', '2025-03-31');
    expect(o).toMatchObject({
      key: 'e|2025-03-10', eventId: 'e', startDate: '2025-03-10', endDate: '2025-03-10',
      start: '2025-03-10T09:00', end: '2025-03-10T10:00', allDay: false,
    });
  });
  it('tüm gün: bitiş günü dahil; çok günlü etkinlik aralığa kısmen değerse döner', () => {
    const e = ev({ allDay: true, start: '2025-03-10', end: '2025-03-12' });
    const [o] = expandEvent(e, '2025-03-01', '2025-03-31');
    expect(o).toMatchObject({ startDate: '2025-03-10', endDate: '2025-03-12', start: '2025-03-10', end: '2025-03-12' });
    expect(dates(e, '2025-03-12', '2025-03-20')).toEqual(['2025-03-10']); // yalnızca son gün aralıkta
    expect(dates(e, '2025-03-13', '2025-03-20')).toEqual([]);
    expect(dates(e, '2025-03-01', '2025-03-09')).toEqual([]);
  });
  it('tek günlük tüm gün (start === end)', () => {
    const e = ev({ allDay: true, start: '2025-03-10', end: '2025-03-10' });
    expect(dates(e, '2025-03-10', '2025-03-10')).toEqual(['2025-03-10']);
    expect(dates(e, '2025-03-11', '2025-03-11')).toEqual([]);
  });
  it('gece yarısını aşan saatli etkinlik iki günde görünür; 00:00 biten ertesi güne taşmaz', () => {
    const over = ev({ start: '2025-03-10T22:00', end: '2025-03-11T01:00' });
    expect(expandEvent(over, '2025-03-11', '2025-03-11')).toHaveLength(1);
    const exact = ev({ start: '2025-03-10T22:00', end: '2025-03-11T00:00' });
    expect(expandEvent(exact, '2025-03-11', '2025-03-11')).toHaveLength(0);
    expect(expandEvent(exact, '2025-03-10', '2025-03-10')[0].endDate).toBe('2025-03-10');
  });
  it('bozuk veri: bitiş < başlangıç → başlangıca eşitlenir', () => {
    const [o] = expandEvent(ev({ start: '2025-03-10T09:00', end: '2025-03-09T08:00' }), '2025-03-01', '2025-03-31');
    expect(o).toMatchObject({ endDate: '2025-03-10', end: '2025-03-10T09:00' });
  });
  it('ters / geçersiz aralık', () => {
    expect(expandEvent(ev(), '2025-03-31', '2025-03-01')).toEqual([]);
    expect(() => expandEvent(ev(), '2025-02-30', '2025-03-01')).toThrow(RangeError);
  });
});

describe('günlük / haftalık / aylık', () => {
  it('günlük + until (dahil)', () => {
    const e = ev({ recurrence: { freq: 'daily', until: '2025-03-13' } });
    expect(dates(e, '2025-03-01', '2025-03-31')).toEqual(['2025-03-10', '2025-03-11', '2025-03-12', '2025-03-13']);
  });
  it('günlük interval=3', () => {
    const e = ev({ recurrence: { freq: 'daily', interval: 3 } });
    expect(dates(e, '2025-03-10', '2025-03-20')).toEqual(['2025-03-10', '2025-03-13', '2025-03-16', '2025-03-19']);
    // başlangıçtan sonra başlayan pencere aynı ızgarayı korur
    expect(dates(e, '2025-03-14', '2025-03-20')).toEqual(['2025-03-16', '2025-03-19']);
  });
  it('haftalık: aynı weekday; başlangıçtan önceki pencere boş', () => {
    const e = ev({ recurrence: { freq: 'weekly' } }); // Pazartesi
    expect(dates(e, '2025-03-01', '2025-04-07')).toEqual([
      '2025-03-10', '2025-03-17', '2025-03-24', '2025-03-31', '2025-04-07',
    ]);
    expect(dates(e, '2025-03-01', '2025-03-09')).toEqual([]);
  });
  it('haftalık iki haftada bir', () => {
    const e = ev({ recurrence: { freq: 'weekly', interval: 2 } });
    expect(dates(e, '2025-03-01', '2025-04-15')).toEqual(['2025-03-10', '2025-03-24', '2025-04-07']);
  });
  it('B-04: aylık: aynı gün; 31 çekmeyen aylar ayın son gününe yuvarlanır (28/29 Şubat, 30 Nisan)', () => {
    const e31 = ev({ start: '2025-01-31T09:00', end: '2025-01-31T10:00', recurrence: { freq: 'monthly' } });
    expect(dates(e31, '2025-01-01', '2025-06-30')).toEqual([
      '2025-01-31',
      '2025-02-28', // 2025 artık yıl değil, 28'e yuvarlandı
      '2025-03-31',
      '2025-04-30', // 30 çeken ay
      '2025-05-31',
      '2025-06-30', // 30 çeken ay
    ]);
    const e29 = ev({ start: '2024-01-29T09:00', end: '2024-01-29T10:00', recurrence: { freq: 'monthly' } });
    expect(dates(e29, '2024-02-01', '2024-03-31')).toEqual(['2024-02-29', '2024-03-29']); // 2024 artık yıl
    expect(dates(e29, '2025-02-01', '2025-02-28')).toEqual(['2025-02-28']); // 2025 normal yıl, 28'e yuvarlandı
  });
  it('aylık interval=3 ve yıl geçişi', () => {
    const e = ev({ start: '2025-11-15T09:00', end: '2025-11-15T10:00', recurrence: { freq: 'monthly', interval: 3 } });
    expect(dates(e, '2025-11-01', '2026-12-31')).toEqual(['2025-11-15', '2026-02-15', '2026-05-15', '2026-08-15', '2026-11-15']);
  });
  it('tekrar eden çok günlü etkinlik: önceki tekrarın kuyruğu aralığa taşar', () => {
    const e = ev({ allDay: true, start: '2025-03-10', end: '2025-03-12', recurrence: { freq: 'weekly' } });
    // 17 Mart tekrarı 17–19; pencere 19'u içeriyor
    expect(dates(e, '2025-03-19', '2025-03-19')).toEqual(['2025-03-17']);
    expect(dates(e, '2025-03-20', '2025-03-23')).toEqual([]);
  });
  it('geçersiz interval güvenli (≥1)', () => {
    const e = ev({ recurrence: { freq: 'daily', interval: 0 } });
    expect(dates(e, '2025-03-10', '2025-03-12')).toHaveLength(3);
  });
});

describe('DST / saat dilimi: duvar saati sabit kalır', () => {
  it('her gün 09:00 etkinliği DST geçişinde de 09:00', () => {
    const e = ev({ start: '2025-03-28T09:00', end: '2025-03-28T10:00', recurrence: { freq: 'daily' } });
    const occ = expandEvent(e, '2025-03-28', '2025-04-02');
    expect(occ.map((o) => o.startDate)).toEqual(eachDate('2025-03-28', '2025-04-02'));
    expect(occ.every((o) => o.start.endsWith('T09:00') && o.end.endsWith('T10:00'))).toBe(true);
  });
  it('haftalık Pazar etkinliği DST haftasında aynı gün', () => {
    const e = ev({ start: '2025-03-23T23:30', end: '2025-03-24T00:30', recurrence: { freq: 'weekly' } });
    expect(dates(e, '2025-03-23', '2025-04-06')).toEqual(['2025-03-23', '2025-03-30', '2025-04-06']);
  });
});

describe('beklenen = kaba kuvvet (atlama optimizasyonu doğruluğu)', () => {
  it('çeşitli pencereler', () => {
    const cases: CalEvent[] = [
      ev({ recurrence: { freq: 'daily', interval: 4 } }),
      ev({ recurrence: { freq: 'weekly', interval: 3 }, allDay: true, start: '2025-03-10', end: '2025-03-14' }),
      ev({ start: '2025-01-30T09:00', end: '2025-02-02T10:00', recurrence: { freq: 'monthly', interval: 2 } }),
      ev({ allDay: true, start: '2025-01-31', end: '2025-02-02', recurrence: { freq: 'monthly' } }),
    ];
    for (const e of cases) {
      const all = expandEvent(e, '2025-01-01', '2027-12-31');
      for (const [from, len] of [['2025-02-14', 1], ['2025-06-01', 20], ['2026-03-05', 40], ['2027-11-20', 5]] as const) {
        const to = addDays(from, len);
        const expected = all.filter((o) => o.startDate <= to && o.endDate >= from).map((o) => o.key);
        expect(expandEvent(e, from, to).map((o) => o.key)).toEqual(expected);
      }
    }
  });
});

describe('haftalık program ve weekdays desteği', () => {
  it('weekdays ile seçilen günlerde üretilir; ilk hafta start tarihinden önceki günler üretilmez', () => {
    // 2025-01-08 Çarşamba (weekday=2)
    // Seçilen günler: 0 (Pzt), 2 (Çar), 4 (Cum)
    const e = ev({
      start: '2025-01-08T10:00',
      end: '2025-01-08T11:00',
      allDay: false,
      recurrence: {
        freq: 'weekly',
        interval: 1,
        weekdays: [0, 2, 4],
      },
    });

    // 2025-01-05 Pazar .. 2025-01-19 Pazar (2 tam hafta)
    const res = dates(e, '2025-01-05', '2025-01-19');
    expect(res).toEqual([
      // Hafta 0: Pazartesi (06 Ocak) start'tan önce olduğu için üretilmez!
      '2025-01-08', // Çarşamba
      '2025-01-10', // Cuma
      // Hafta 1: tüm seçilen günler start'tan sonra olduğu için üretilir
      '2025-01-13', // Pazartesi
      '2025-01-15', // Çarşamba
      '2025-01-17', // Cuma
    ]);
  });

  it('weekdays + interval: 2 ile 2 haftada bir atlayarak üretir', () => {
    const e = ev({
      start: '2025-01-08T10:00',
      end: '2025-01-08T11:00',
      allDay: false,
      recurrence: {
        freq: 'weekly',
        interval: 2,
        weekdays: [0, 2, 4],
      },
    });

    const res = dates(e, '2025-01-01', '2025-01-26');
    expect(res).toEqual([
      // Hafta 0 (06-12 Ocak): Çar ve Cum
      '2025-01-08',
      '2025-01-10',
      // Hafta 1 (13-19 Ocak) atlanır!
      // Hafta 2 (20-26 Ocak): Pzt, Çar, Cum
      '2025-01-20',
      '2025-01-22',
      '2025-01-24',
    ]);
  });

  it('weekdays + until sınırına (dahil) tam olarak uyar', () => {
    const e = ev({
      start: '2025-01-08T10:00',
      end: '2025-01-08T11:00',
      allDay: false,
      recurrence: {
        freq: 'weekly',
        interval: 1,
        weekdays: [0, 2, 4],
        until: '2025-01-15',
      },
    });

    const res = dates(e, '2025-01-01', '2025-01-31');
    expect(res).toEqual([
      '2025-01-08',
      '2025-01-10',
      '2025-01-13',
      '2025-01-15', // until dahil, 17 Ocak ve sonrası üretilmez
    ]);
  });

  it('çok günlü (allDay span > 0) etkinlikte weekdays tanımlı olsa bile tek günlük kuralı gereği normal haftalık davranır', () => {
    const e = ev({
      start: '2025-01-08',
      end: '2025-01-10', // 3 günlük allDay
      allDay: true,
      recurrence: {
        freq: 'weekly',
        interval: 1,
        weekdays: [0, 2, 4],
      },
    });

    // span > 0 olduğu için weekdays yoksayılır ve standart weekly (her 7 günde bir s.date) çalışır
    const res = dates(e, '2025-01-01', '2025-01-25');
    expect(res).toEqual([
      '2025-01-08',
      '2025-01-15',
      '2025-01-22',
    ]);
  });

  it('gece yarısını aşan saatli etkinlikte weekdays açılımı çalışır ve bitiş süresi korunur (23:30→01:00, weekdays [0,2], until, interval 2)', () => {
    // 2025-01-06 Pazartesi 23:30 -> 2025-01-07 Salı 01:00 (span = 1, allDay = false)
    const e = ev({
      id: 'e-overnight',
      start: '2025-01-06T23:30',
      end: '2025-01-07T01:00',
      allDay: false,
      recurrence: {
        freq: 'weekly',
        interval: 2,
        weekdays: [0, 2], // Pazartesi ve Çarşamba
        until: '2025-01-25',
      },
    });

    const occ = expandEvent(e, '2025-01-01', '2025-01-31');
    expect(occ.map((o) => o.startDate)).toEqual([
      '2025-01-06', // Hafta 0 Pazartesi
      '2025-01-08', // Hafta 0 Çarşamba
      // Hafta 1 (13-19 Ocak) interval: 2 nedeniyle atlanır
      '2025-01-20', // Hafta 2 Pazartesi
      '2025-01-22', // Hafta 2 Çarşamba
      // until: 2025-01-25 sonrası üretilmez
    ]);

    // Bitiş tarihi ve saati, başlangıca eklenen süre kadar (+1 gün, 01:00) kaydırılmış olmalıdır
    expect(occ[0]).toMatchObject({
      startDate: '2025-01-06',
      endDate: '2025-01-07',
      start: '2025-01-06T23:30',
      end: '2025-01-07T01:00',
      allDay: false,
    });
    expect(occ[1]).toMatchObject({
      startDate: '2025-01-08',
      endDate: '2025-01-09',
      start: '2025-01-08T23:30',
      end: '2025-01-09T01:00',
      allDay: false,
    });
    expect(occ[2]).toMatchObject({
      startDate: '2025-01-20',
      endDate: '2025-01-21',
      start: '2025-01-20T23:30',
      end: '2025-01-21T01:00',
      allDay: false,
    });
    expect(occ[3]).toMatchObject({
      startDate: '2025-01-22',
      endDate: '2025-01-23',
      start: '2025-01-22T23:30',
      end: '2025-01-23T01:00',
      allDay: false,
    });

    // Gece yarısını aştığı için ertesi gün sorgulandığında da aralığa dahil olur
    const tuesdayOnly = expandEvent(e, '2025-01-07', '2025-01-07');
    expect(tuesdayOnly).toHaveLength(1);
    expect(tuesdayOnly[0].key).toBe('e-overnight|2025-01-06');
  });
});

describe('expandEvents', () => {
  it('birleştirir ve başlangıca göre sıralar', () => {
    const a = ev({ id: 'a', start: '2025-03-10T15:00', end: '2025-03-10T16:00' });
    const b = ev({ id: 'b', start: '2025-03-10T08:00', end: '2025-03-10T09:00', recurrence: { freq: 'daily' } });
    const r = expandEvents([a, b], '2025-03-10', '2025-03-11');
    expect(r.map((o) => o.key)).toEqual(['b|2025-03-10', 'a|2025-03-10', 'b|2025-03-11']);
  });
});
