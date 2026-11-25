import { describe, expect, it } from 'vitest';
import { allSlots, att, math, physics } from '../domain/testkit';
import type { AppData } from '../domain/types';
import { exportToJson, importFromJson } from './backup';
import { CURRENT_SCHEMA_VERSION, emptyAppData, migrate, validateAppData, type Migrations } from './schema';
import {
  DEFAULT_STORAGE_KEY,
  LocalStorageStorage,
  MemoryStorage,
  StorageError,
  type KeyValueStore,
} from './storage';

class FakeKV implements KeyValueStore {
  map = new Map<string, string>();
  failWrites = false;
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

/** Her çağrıda taze kopya (testler birbirini kirletmesin). */
const sample = (): AppData => ({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  categories: [],
  courses: [{ ...math }, { ...physics }],
  slots: allSlots.map((s) => ({ ...s })),
  attendances: [att('m-mon', '2025-02-03', 'absent', 'hasta'), att('m-rec', '2025-02-06', 'excused')],
  events: [
    { id: 'e1', title: 'Doğum günü', start: '2025-03-10', end: '2025-03-10', allDay: true, color: '#c00' },
    {
      id: 'e2', title: 'Spor', start: '2025-03-10T18:00', end: '2025-03-10T19:30', allDay: false,
      recurrence: { freq: 'weekly', interval: 2, until: '2025-06-01' }, notes: 'salon',
    },
  ],
  tasks: [
    { id: 't1', title: 'Ödev', priority: 'urgent', due: '2025-03-12T23:59', done: false },
    { id: 't2', title: 'Kitap', priority: 'low', done: true, doneAt: '2025-03-01T10:00:00', notes: 'n' },
  ],
  exams: [],
});

describe('LocalStorageStorage', () => {
  it('kayıt yoksa boş veri', async () => {
    const s = new LocalStorageStorage({ backend: new FakeKV() });
    expect(await s.load()).toEqual(emptyAppData());
  });

  it('Kabul 6: kaydet, "sayfa yenile" (yeni örnek), aynı veri', async () => {
    const kv = new FakeKV();
    await new LocalStorageStorage({ backend: kv }).save(sample());
    const after = await new LocalStorageStorage({ backend: kv }).load();
    expect(after).toEqual(sample());
    expect(kv.map.has(DEFAULT_STORAGE_KEY)).toBe(true);
  });

  it("save schemaVersion'ı güncel sürümle damgalar", async () => {
    const kv = new FakeKV();
    const s = new LocalStorageStorage({ backend: kv });
    await s.save({ ...sample(), schemaVersion: 0 });
    expect(JSON.parse(kv.map.get(DEFAULT_STORAGE_KEY)!).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('bozuk JSON: StorageError(corrupt), ham veri silinmez, yedek alınır', async () => {
    const kv = new FakeKV();
    kv.map.set(DEFAULT_STORAGE_KEY, '{bozuk');
    const s = new LocalStorageStorage({ backend: kv });
    await expect(s.load()).rejects.toMatchObject({ name: 'StorageError', code: 'corrupt' });
    expect(kv.map.get(DEFAULT_STORAGE_KEY)).toBe('{bozuk');
    expect(kv.map.get(`${DEFAULT_STORAGE_KEY}:backup-corrupt`)).toBe('{bozuk');
  });

  it('daha yeni sürüm: too-new, veri ezilmez', async () => {
    const kv = new FakeKV();
    const text = JSON.stringify({ ...emptyAppData(), schemaVersion: 99 });
    kv.map.set(DEFAULT_STORAGE_KEY, text);
    await expect(new LocalStorageStorage({ backend: kv }).load()).rejects.toMatchObject({ code: 'too-new' });
    expect(kv.map.get(DEFAULT_STORAGE_KEY)).toBe(text);
  });

  it('şemaya uymayan veri: invalid + ayrıntılı hata listesi', async () => {
    const kv = new FakeKV();
    kv.map.set(DEFAULT_STORAGE_KEY, JSON.stringify({ ...emptyAppData(), courses: [{ id: '', name: 'x', color: 1 }] }));
    const err = await new LocalStorageStorage({ backend: kv }).load().catch((e) => e);
    expect(err).toBeInstanceOf(StorageError);
    expect(err.code).toBe('invalid');
    expect(err.details.length).toBeGreaterThan(0);
  });

  it('yazma hatası (kota): StorageError(write-failed)', async () => {
    const kv = new FakeKV();
    kv.failWrites = true;
    await expect(new LocalStorageStorage({ backend: kv }).save(sample())).rejects.toMatchObject({ code: 'write-failed' });
  });

  it('clear', async () => {
    const kv = new FakeKV();
    const s = new LocalStorageStorage({ backend: kv });
    await s.save(sample());
    await s.clear();
    expect(await s.load()).toEqual(emptyAppData());
  });

  it('senkron API ve özel anahtar', () => {
    const kv = new FakeKV();
    const s = new LocalStorageStorage({ backend: kv, key: 'x' });
    s.saveSync(sample());
    expect(kv.map.has('x')).toBe(true);
    expect(s.loadSync()).toEqual(sample());
  });

  it('migrasyon kancası: eski sürüm yüklenince zincir çalışır, yeni sürüm yazılır, eski yedeklenir', () => {
    const migrations: Migrations = {
      1: (d) => ({
        ...d,
        schemaVersion: 2,
        tasks: (d.tasks as AppData['tasks']).map((t) => ({ ...t, title: t.title.toUpperCase() })),
      }),
    };
    const kv = new FakeKV();
    const old = { ...sample(), schemaVersion: 1 };
    kv.map.set(DEFAULT_STORAGE_KEY, JSON.stringify(old));
    const s = new LocalStorageStorage({ backend: kv, migrations, targetVersion: 2 });
    const loaded = s.loadSync();
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.tasks.map((t) => t.title)).toEqual(['ÖDEV', 'KITAP']);
    expect(JSON.parse(kv.map.get(DEFAULT_STORAGE_KEY)!).schemaVersion).toBe(2);
    expect(kv.map.get(`${DEFAULT_STORAGE_KEY}:backup-v1`)).toBe(JSON.stringify(old));
  });

  it('migrasyon zinciri kopuksa veri ezilmez', () => {
    const kv = new FakeKV();
    const text = JSON.stringify({ ...sample(), schemaVersion: 1 });
    kv.map.set(DEFAULT_STORAGE_KEY, text);
    const s = new LocalStorageStorage({ backend: kv, migrations: {}, targetVersion: 2 });
    expect(() => s.loadSync()).toThrow(StorageError);
    expect(kv.map.get(DEFAULT_STORAGE_KEY)).toBe(text);
  });
});

describe('migrate()', () => {
  const m: Migrations = {
    1: (d) => ({ ...d, schemaVersion: 2, a: 1 }),
    2: (d) => ({ ...d, schemaVersion: 3, b: 2 }),
  };
  it('zinciri sırayla uygular', () => {
    const r = migrate({ schemaVersion: 1 }, m, 3);
    expect(r).toMatchObject({ ok: true, fromVersion: 1, migrated: true, data: { schemaVersion: 3, a: 1, b: 2 } });
  });
  it('güncel sürüm: migrated=false', () => {
    expect(migrate({ schemaVersion: 3 }, m, 3)).toMatchObject({ ok: true, migrated: false });
  });
  it('yeni sürüm / sürüm yok / zincir kopuk / nesne değil', () => {
    expect(migrate({ schemaVersion: 4 }, m, 3)).toMatchObject({ ok: false, error: 'too-new' });
    expect(migrate({}, m, 3)).toMatchObject({ ok: false, error: 'no-version' });
    expect(migrate({ schemaVersion: 1.5 }, m, 3)).toMatchObject({ ok: false, error: 'no-version' });
    expect(migrate({ schemaVersion: 1 }, { 1: m[1] }, 3)).toMatchObject({ ok: false, error: 'missing-migration' });
    expect(migrate([], m, 3)).toMatchObject({ ok: false, error: 'not-an-object' });
    expect(migrate(null, m, 3)).toMatchObject({ ok: false, error: 'not-an-object' });
  });
});

describe('MemoryStorage', () => {
  it('derin kopya: dışarıdaki değişiklik içeriye sızmaz', async () => {
    const ms = new MemoryStorage();
    const d = sample();
    await ms.save(d);
    d.tasks.push({ id: 'zz', title: 'z', priority: 'low', done: false });
    expect((await ms.load()).tasks).toHaveLength(2);
  });
});

describe('Kabul 6: JSON dışa aktar, temiz tarayıcıda içe aktar, aynı veri', () => {
  it('gidiş-dönüş eşitliği (iki ayrı depo)', async () => {
    const kvA = new FakeKV();
    const a = new LocalStorageStorage({ backend: kvA });
    await a.save(sample());
    const json = exportToJson(await a.load(), new Date('2025-03-10T10:00:00Z'));

    const env = JSON.parse(json);
    expect(env).toMatchObject({
      format: 'planner-backup',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: '2025-03-10T10:00:00.000Z',
    });

    const kvB = new FakeKV(); // temiz tarayıcı
    const b = new LocalStorageStorage({ backend: kvB });
    const imp = importFromJson(json);
    expect(imp.ok).toBe(true);
    if (!imp.ok) return;
    await b.save(imp.data);
    expect(await b.load()).toEqual(sample());
  });

  it('zarfsız çıplak AppData da kabul edilir', () => {
    expect(importFromJson(JSON.stringify(sample())).ok).toBe(true);
  });

  it('boş veri gidiş-dönüş', () => {
    expect(importFromJson(exportToJson(emptyAppData()))).toMatchObject({ ok: true, data: emptyAppData() });
  });

  it('Türkçe / özel karakterler korunur', () => {
    const d = sample();
    d.courses[0] = { ...d.courses[0], name: 'Çağdaş Sanat — İleri "Düzey" ğüşıöç 🎓' };
    const r = importFromJson(exportToJson(d));
    expect(r.ok && r.data.courses[0].name).toBe(d.courses[0].name);
  });
});

describe('içe aktarma doğrulaması', () => {
  const bad = (mutate: (d: AppData) => void) => {
    const d = sample();
    mutate(d);
    return importFromJson(exportToJson(d));
  };
  const errorsOf = (r: ReturnType<typeof importFromJson>) => (r.ok ? '' : r.errors.join('\n'));

  it('JSON değil / nesne değil / bilinmeyen biçim / data yok', () => {
    expect(importFromJson('{').ok).toBe(false);
    expect(importFromJson('[]').ok).toBe(false);
    expect(importFromJson(JSON.stringify({ format: 'baska' })).ok).toBe(false);
    expect(importFromJson(JSON.stringify({ format: 'planner-backup', schemaVersion: 1 })).ok).toBe(false);
    expect(importFromJson(JSON.stringify({ foo: 1 })).ok).toBe(false);
  });

  it('daha yeni şema sürümü reddedilir', () => {
    const env = JSON.parse(exportToJson(sample()));
    env.schemaVersion = 42;
    const r = importFromJson(JSON.stringify(env));
    expect(r.ok).toBe(false);
    expect(errorsOf(r)).toMatch(/42/);
  });

  it('slot: olmayan ders', () => {
    expect(errorsOf(bad((d) => { d.slots[0] = { ...d.slots[0], courseId: 'yok' }; }))).toMatch(/slots\[0\]\.courseId/);
  });
  it('geçersiz saat, ters saat aralığı, geçersiz weekday', () => {
    const e = errorsOf(bad((d) => {
      d.slots[0] = { ...d.slots[0], start: '25:00' };
      d.slots[1] = { ...d.slots[1], start: '11:00', end: '10:00' };
      d.slots[2] = { ...d.slots[2], weekday: 7 as never };
    }));
    expect(e).toMatch(/slots\[0\]\.start/);
    expect(e).toMatch(/slots\[1\]/);
    expect(e).toMatch(/slots\[2\]\.weekday/);
  });
  it('gerçek olmayan tarih (30 Şubat) ve ters dönem', () => {
    const e = errorsOf(bad((d) => {
      d.slots[0] = { ...d.slots[0], validTo: '2025-02-30' };
      d.slots[1] = { ...d.slots[1], validFrom: '2025-06-01', validTo: '2025-02-01' };
      d.attendances[0] = { ...d.attendances[0], date: '2025-13-01' };
    }));
    expect(e).toMatch(/slots\[0\]\.validTo/);
    expect(e).toMatch(/slots\[1\]: validFrom/);
    expect(e).toMatch(/attendances\[0\]\.date/);
  });
  it('aynı (slotId, date) için çift kayıt reddedilir', () => {
    const r = bad((d) => { d.attendances.push(att('m-mon', '2025-02-03', 'attended')); });
    expect(r.ok).toBe(false);
    expect(errorsOf(r)).toMatch(/attendances\[2\]/);
  });
  it('yetim devamsızlık kaydı: hata değil uyarı', () => {
    const r = bad((d) => { d.attendances.push(att('silinmis', '2025-02-03', 'absent')); });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings.join()).toMatch(/silinmis/);
  });
  it('geçersiz durum / öncelik / tür', () => {
    const e = errorsOf(bad((d) => {
      d.attendances[0] = { ...d.attendances[0], status: 'present' as never };
      d.tasks[0] = { ...d.tasks[0], priority: 'critical' as never };
      d.slots[0] = { ...d.slots[0], kind: 'seminar' as never };
    }));
    expect(e).toMatch(/attendances\[0\]\.status/);
    expect(e).toMatch(/tasks\[0\]\.priority/);
    expect(e).toMatch(/slots\[0\]\.kind/);
  });
  it('etkinlik: ters tarih, bozuk tekrar', () => {
    const e = errorsOf(bad((d) => {
      d.events[0] = { ...d.events[0], start: '2025-03-10', end: '2025-03-09' };
      d.events[1] = { ...d.events[1], recurrence: { freq: 'yearly' as never, interval: 0, until: 'x' } };
    }));
    expect(e).toMatch(/events\[0\]/);
    expect(e).toMatch(/recurrence\.freq/);
    expect(e).toMatch(/recurrence\.interval/);
    expect(e).toMatch(/recurrence\.until/);
  });
  it('görev: geçersiz due; yinelenen id; limit negatif', () => {
    const e = errorsOf(bad((d) => {
      d.tasks[0] = { ...d.tasks[0], due: 'yarın' };
      d.tasks[1] = { ...d.tasks[1], id: d.tasks[0].id };
      d.courses[0] = { ...d.courses[0], absenceLimit: -1 };
    }));
    expect(e).toMatch(/tasks\[0\]\.due/);
    expect(e).toMatch(/tasks\[1\]\.id/);
    expect(e).toMatch(/absenceLimit/);
  });
  it('P1: task.courseId doğrulaması (mevcut ders, silinmiş ders ve geçersiz tip)', () => {
    const valid = bad((d) => {
      d.tasks[0] = { ...d.tasks[0], courseId: 'c-math' };
      d.tasks[1] = { ...d.tasks[1], courseId: 'silinmis-ders-id' };
    });
    expect(valid.ok).toBe(true);

    const invalidType = errorsOf(bad((d) => {
      d.tasks[0] = { ...d.tasks[0], courseId: 123 as never };
    }));
    expect(invalidType).toMatch(/tasks\[0\]\.courseId string olmalı/);
  });
  it('course: absenceLimitMode ve kindLimits doğrulaması', () => {
    // Geçerli yüzdelik ve tür bazlı limitler
    const valid = bad((d) => {
      d.courses[0] = {
        ...d.courses[0],
        absenceLimit: 50,
        absenceLimitMode: 'percent',
        kindLimits: {
          lecture: { limit: 50, mode: 'percent' },
          lab: { limit: 5, mode: 'count' },
        },
      };
    });
    expect(valid.ok).toBe(true);

    // Yüzde 100'ü aşamaz
    const over100 = errorsOf(bad((d) => {
      d.courses[0] = { ...d.courses[0], absenceLimit: 101, absenceLimitMode: 'percent' };
    }));
    expect(over100).toMatch(/courses\[0\]\.absenceLimit yüzdelik modda 0-100 arasında olmalı/);

    // Geçersiz absenceLimitMode
    const badMode = errorsOf(bad((d) => {
      d.courses[0] = { ...d.courses[0], absenceLimitMode: 'invalid' as never };
    }));
    expect(badMode).toMatch(/courses\[0\]\.absenceLimitMode 'count' veya 'percent' olmalı/);

    // Geçersiz kindLimits
    const badKind = errorsOf(bad((d) => {
      d.courses[0] = {
        ...d.courses[0],
        kindLimits: {
          seminar: { limit: 10, mode: 'count' }, // geçersiz kind
          lecture: { limit: 150, mode: 'percent' }, // > 100
        } as never,
      };
    }));
    expect(badKind).toMatch(/courses\[0\]\.kindLimits\["seminar"\] geçersiz slot türü/);
    expect(badKind).toMatch(/courses\[0\]\.kindLimits\["lecture"\]\.limit yüzdelik modda 0-100 arasında olmalı/);
  });
  it('course: trackAttendance doğrulaması (boolean veya undefined olmalı)', () => {
    const valid = bad((d) => {
      d.courses[0] = { ...d.courses[0], trackAttendance: true };
      d.courses[1] = { ...d.courses[1], trackAttendance: false };
    });
    expect(valid.ok).toBe(true);

    const badStr = errorsOf(bad((d) => {
      d.courses[0] = { ...d.courses[0], trackAttendance: 'hayır' as never };
    }));
    expect(badStr).toMatch(/courses\[0\]\.trackAttendance boolean olmalı/);

    const badNum = errorsOf(bad((d) => {
      d.courses[0] = { ...d.courses[0], trackAttendance: 1 as never };
    }));
    expect(badNum).toMatch(/courses\[0\]\.trackAttendance boolean olmalı/);
  });
  it('eksik koleksiyon', () => {
    const env = JSON.parse(exportToJson(sample()));
    delete env.data.tasks;
    expect(errorsOf(importFromJson(JSON.stringify(env)))).toMatch(/tasks/);
  });
  it('validateAppData: tüm hatalar tek seferde döner', () => {
    const r = validateAppData({ schemaVersion: 1, courses: [{}], slots: 'x', attendances: [], events: [], tasks: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeGreaterThanOrEqual(4);
  });

  describe('categories & XOR & weekdays doğrulaması ve geriye dönük uyumluluk', () => {
    it('categories doğrulaması: geçerli kategori geçer, bozuk alanlar ve id tekrarı hata verir', () => {
      const ok = bad((d) => {
        d.categories = [
          { id: 'cat-1', name: 'İş', color: '#1F6F85' },
          { id: 'cat-2', name: 'Spor', color: '#2E7A5B' },
        ];
      });
      expect(ok.ok).toBe(true);

      const errEmpty = errorsOf(bad((d) => {
        d.categories = [{ id: '', name: '   ', color: 123 as never }];
      }));
      expect(errEmpty).toMatch(/categories\[0\]\.id boş olamaz/);
      expect(errEmpty).toMatch(/categories\[0\]\.name boş olamaz/);
      expect(errEmpty).toMatch(/categories\[0\]\.color string olmalı/);

      const errDup = errorsOf(bad((d) => {
        d.categories = [
          { id: 'cat-dup', name: 'A', color: '#111' },
          { id: 'cat-dup', name: 'B', color: '#222' },
        ];
      }));
      expect(errDup).toMatch(/categories\[1\]\.id "cat-dup" tekrar ediyor/);
    });

    it('XOR kuralı: hem courseId hem categoryId doluysa hata verir; sadece biri veya ikisi de boşsa geçer', () => {
      // Task XOR
      const errTask = errorsOf(bad((d) => {
        d.tasks[0] = { ...d.tasks[0], courseId: 'c-math', categoryId: 'cat-1' };
      }));
      expect(errTask).toMatch(/tasks\[0\]: courseId ve categoryId ikisi birden dolu olamaz/);

      // Event XOR
      const errEvent = errorsOf(bad((d) => {
        d.events[0] = { ...d.events[0], courseId: 'c-math', categoryId: 'cat-1' };
      }));
      expect(errEvent).toMatch(/events\[0\]: courseId ve categoryId ikisi birden dolu olamaz/);

      // Sadece biri veya ikisi de boş: geçer
      const okOnlyOne = bad((d) => {
        d.tasks[0] = { ...d.tasks[0], categoryId: 'cat-1', courseId: undefined };
        d.events[0] = { ...d.events[0], courseId: 'c-math', categoryId: undefined };
      });
      expect(okOnlyOne.ok).toBe(true);
    });

    it('recurrence.weekdays doğrulaması: weekly dışında hata, boş dizi veya geçersiz günlerde hata', () => {
      // weekly dışında weekdays tanımlıysa hata
      const errDaily = errorsOf(bad((d) => {
        d.events[0] = {
          ...d.events[0],
          recurrence: { freq: 'daily', weekdays: [0, 2] as never },
        };
      }));
      expect(errDaily).toMatch(/recurrence\.weekdays yalnızca freq 'weekly' iken kullanılabilir/);

      // boş dizi
      const errEmpty = errorsOf(bad((d) => {
        d.events[0] = {
          ...d.events[0],
          recurrence: { freq: 'weekly', weekdays: [] },
        };
      }));
      expect(errEmpty).toMatch(/recurrence\.weekdays boş olamaz/);

      // 0-6 dışı ve tekrarlı eleman
      const errInvalid = errorsOf(bad((d) => {
        d.events[0] = {
          ...d.events[0],
          recurrence: { freq: 'weekly', weekdays: [0, 7, 0] as never },
        };
      }));
      expect(errInvalid).toMatch(/recurrence\.weekdays elemanları 0-6 tamsayı olmalı/);
      expect(errInvalid).toMatch(/recurrence\.weekdays elemanları benzersiz olmalı/);
    });

    it('eski veri uyumluluğu: categories alanı olmayan eski veri hata vermez ve [] atanır', async () => {
      const oldRaw = {
        schemaVersion: 1,
        courses: [{ id: 'c1', name: 'Ders', color: '#111' }],
        slots: [],
        attendances: [],
        events: [],
        tasks: [],
      };

      const val = validateAppData(oldRaw);
      expect(val.ok).toBe(true);
      if (val.ok) {
        expect(val.data.categories).toEqual([]);
      }

      // LocalStorageStorage'a eski JSON metni kaydedildiğinde sorunsuz yüklenmeli
      const kv = new FakeKV();
      kv.map.set(DEFAULT_STORAGE_KEY, JSON.stringify(oldRaw));
      const s = new LocalStorageStorage({ backend: kv });
      const loaded = s.loadSync();
      expect(loaded.categories).toEqual([]);

      // importFromJson ile categories alanı olmayan eski yedek yükleme
      const oldBackup = JSON.stringify({
        format: 'planner-backup',
        schemaVersion: 1,
        exportedAt: '2025-01-01T00:00:00.000Z',
        data: oldRaw,
      });
      const imp = importFromJson(oldBackup);
      expect(imp.ok).toBe(true);
      if (imp.ok) {
        expect(imp.data.categories).toEqual([]);
      }
    });

    it('yetim referans tolere edilir: var olmayan categoryId veya courseId hata üretmez', () => {
      const res = bad((d) => {
        d.tasks[0] = { ...d.tasks[0], categoryId: 'non-existing-cat' };
        d.events[0] = { ...d.events[0], categoryId: 'non-existing-cat-2' };
      });
      expect(res.ok).toBe(true);
    });
  });

  describe('exams & CalEvent.location doğrulaması ve geriye dönük uyumluluk', () => {
    it('CalEvent.location doğrulaması: string kabul edilir, string olmayan tip hata verir', () => {
      const okRes = bad((d) => {
        d.events[0] = { ...d.events[0], location: 'Bina A, Kat 2' };
      });
      expect(okRes.ok).toBe(true);

      const err = errorsOf(bad((d) => {
        d.events[0] = { ...d.events[0], location: 123 as never };
      }));
      expect(err).toMatch(/events\[0\]\.location string olmalı/);
    });

    it('exams doğrulaması: dizi olmalı, id benzersiz olmalı, courseId mevcut derse işaret etmeli', () => {
      const notArr = errorsOf(bad((d) => {
        (d as unknown as Record<string, unknown>).exams = 'invalid';
      }));
      expect(notArr).toMatch(/exams bir dizi olmalı/);

      // Boş id ve id tekrarı
      const dupId = errorsOf(bad((d) => {
        d.exams = [
          { id: 'ex-1', courseId: 'c-math', title: 'Vize', type: 'midterm', date: '2025-04-10', start: '10:00', end: '12:00' },
          { id: 'ex-1', courseId: 'c-math', title: 'Quiz', type: 'quiz', date: '2025-04-12', start: '10:00', end: '11:00' },
        ];
      }));
      expect(dupId).toMatch(/exams\[1\]\.id "ex-1" tekrar ediyor/);

      const emptyId = errorsOf(bad((d) => {
        d.exams = [
          { id: '', courseId: 'c-math', title: 'Vize', type: 'midterm', date: '2025-04-10', start: '10:00', end: '12:00' },
        ];
      }));
      expect(emptyId).toMatch(/exams\[0\]\.id boş olamaz/);

      // Olmayan courseId
      const nonExistentCourse = errorsOf(bad((d) => {
        d.exams = [
          { id: 'ex-1', courseId: 'c-ghost', title: 'Vize', type: 'midterm', date: '2025-04-10', start: '10:00', end: '12:00' },
        ];
      }));
      expect(nonExistentCourse).toMatch(/exams\[0\]\.courseId "c-ghost" mevcut bir derse işaret etmiyor/);
    });

    it('exams doğrulaması: type, date, start < end, location, notes ve status kısıtları', () => {
      // Geçersiz type
      const badType = errorsOf(bad((d) => {
        d.exams = [
          { id: 'ex-1', courseId: 'c-math', title: 'Vize', type: 'invalid-type' as never, date: '2025-04-10', start: '10:00', end: '12:00' },
        ];
      }));
      expect(badType).toMatch(/exams\[0\]\.type geçersiz: invalid-type/);

      // Geçersiz tarih
      const badDate = errorsOf(bad((d) => {
        d.exams = [
          { id: 'ex-1', courseId: 'c-math', title: 'Vize', type: 'midterm', date: '2025-02-30', start: '10:00', end: '12:00' },
        ];
      }));
      expect(badDate).toMatch(/exams\[0\]\.date geçerli 'YYYY-MM-DD' olmalı/);

      // Ters saat (start >= end)
      const badTime = errorsOf(bad((d) => {
        d.exams = [
          { id: 'ex-1', courseId: 'c-math', title: 'Vize', type: 'midterm', date: '2025-04-10', start: '12:00', end: '10:00' },
        ];
      }));
      expect(badTime).toMatch(/exams\[0\]: bitiş saati başlangıçtan sonra olmalı/);

      // Geçersiz status
      const badStatus = errorsOf(bad((d) => {
        d.exams = [
          { id: 'ex-1', courseId: 'c-math', title: 'Vize', type: 'midterm', date: '2025-04-10', start: '10:00', end: '12:00', status: 'unknown-status' as never },
        ];
      }));
      expect(badStatus).toMatch(/exams\[0\]\.status geçersiz: unknown-status/);

      // Geçerli sınav kaydı başarılı geçer
      const valid = bad((d) => {
        d.exams = [
          {
            id: 'ex-1',
            courseId: 'c-math',
            title: '1. Vize',
            type: 'midterm',
            date: '2025-04-10',
            start: '10:00',
            end: '12:00',
            location: 'Amfi 1',
            notes: 'Hesap makinesi serbest',
            status: 'attended',
          },
        ];
      });
      expect(valid.ok).toBe(true);
    });

    it('geriye uyumluluk: exams alanı bulunmayan eski veride otomatik exams: [] normalizasyonu', () => {
      const oldRawWithoutExams = {
        schemaVersion: 1,
        categories: [],
        courses: [{ id: 'c-math', name: 'Matematik', color: '#111' }],
        slots: [],
        attendances: [],
        events: [],
        tasks: [],
      };

      // 1. validateAppData
      const v = validateAppData(oldRawWithoutExams);
      expect(v.ok).toBe(true);
      if (v.ok) {
        expect(v.data.exams).toEqual([]);
      }

      // 2. LocalStorageStorage.loadSync
      const kv = new FakeKV();
      kv.map.set(DEFAULT_STORAGE_KEY, JSON.stringify(oldRawWithoutExams));
      const s = new LocalStorageStorage({ backend: kv });
      const loaded = s.loadSync();
      expect(loaded.exams).toEqual([]);

      // 3. importFromJson
      const oldBackup = JSON.stringify({
        format: 'planner-backup',
        schemaVersion: 1,
        exportedAt: '2025-01-01T00:00:00.000Z',
        data: oldRawWithoutExams,
      });
      const imp = importFromJson(oldBackup);
      expect(imp.ok).toBe(true);
      if (imp.ok) {
        expect(imp.data.exams).toEqual([]);
      }

      // 4. exportToJson
      const jsonStr = exportToJson(loaded);
      const parsedExport = JSON.parse(jsonStr);
      expect(parsedExport.data.exams).toEqual([]);
    });
  });
});
