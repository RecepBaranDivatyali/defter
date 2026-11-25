/**
 * Şema sürümü, migrasyon kancası ve AppData doğrulaması.
 */
import {
  isValidDate,
  isValidTime,
  tryParseLocalIso,
} from '../domain/dates';
import {
  ATTENDANCE_STATUSES,
  EXAM_STATUSES,
  EXAM_TYPES,
  SLOT_KINDS,
  TASK_PRIORITIES,
  type AppData,
} from '../domain/types';

export const CURRENT_SCHEMA_VERSION = 1;

export function emptyAppData(): AppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    categories: [],
    courses: [],
    slots: [],
    attendances: [],
    events: [],
    tasks: [],
    exams: [],
  };
}

// ---------------------------------------------------------------------------
// Migrasyon
// ---------------------------------------------------------------------------

/** `Migrations[n]`: sürüm n verisini n+1'e çevirir (schemaVersion'ı kendisi günceller). */
export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
export type Migrations = Record<number, Migration>;

/** Gelecekteki şema değişiklikleri buraya eklenir: `1: (d) => ({ ...d, schemaVersion: 2, ... })`. */
export const MIGRATIONS: Migrations = {};

export type MigrateResult =
  | { ok: true; data: Record<string, unknown>; fromVersion: number; migrated: boolean }
  | { ok: false; error: 'not-an-object' | 'no-version' | 'too-new' | 'missing-migration'; message: string };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Ham veriyi `target` sürümüne taşır. Sürüm yoksa/yeniyse/zincir kopuksa hata döner (veri asla sessizce atılmaz).
 * `migrations` ve `target` testlerde enjekte edilebilsin diye parametredir.
 */
export function migrate(
  raw: unknown,
  migrations: Migrations = MIGRATIONS,
  target: number = CURRENT_SCHEMA_VERSION,
): MigrateResult {
  if (!isObj(raw)) return { ok: false, error: 'not-an-object', message: 'Veri bir nesne değil.' };
  const v = raw.schemaVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    return { ok: false, error: 'no-version', message: 'schemaVersion eksik veya geçersiz.' };
  }
  if (v > target) {
    return {
      ok: false,
      error: 'too-new',
      message: `Veri şema sürümü (${v}) bu uygulamanın desteklediğinden (${target}) yeni.`,
    };
  }
  let cur: Record<string, unknown> = raw;
  for (let ver = v; ver < target; ver++) {
    const step = migrations[ver];
    if (!step) {
      return {
        ok: false,
        error: 'missing-migration',
        message: `v${ver} → v${ver + 1} migrasyonu tanımlı değil.`,
      };
    }
    cur = step(cur);
  }
  return { ok: true, data: cur, fromVersion: v, migrated: v !== target };
}

// ---------------------------------------------------------------------------
// Doğrulama
// ---------------------------------------------------------------------------

export type ValidateResult =
  | { ok: true; data: AppData; warnings: string[] }
  | { ok: false; errors: string[] };

const nonEmptyStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const optStr = (v: unknown): boolean => v === undefined || typeof v === 'string';

/** Bir AppData adayını doğrular (referans bütünlüğü dahil). Girdiyi değiştirmez. */
export function validateAppData(raw: unknown, version: number = CURRENT_SCHEMA_VERSION): ValidateResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ['Veri bir nesne değil.'] };

  if (raw.schemaVersion !== version) {
    errors.push(`schemaVersion ${version} olmalı (gelen: ${String(raw.schemaVersion)}).`);
  }

  // Eski veri uyumluluğu: categories ve exams eksikse hata vermeyip [] varsayıyoruz.
  const rawWithDefaults: Record<string, unknown> = {
    ...raw,
    categories: raw.categories === undefined ? [] : raw.categories,
    exams: raw.exams === undefined ? [] : raw.exams,
  };

  const arr = (name: string): unknown[] => {
    const v = rawWithDefaults[name];
    if (!Array.isArray(v)) {
      errors.push(`${name} bir dizi olmalı.`);
      return [];
    }
    return v;
  };
  const categories = arr('categories');
  const courses = arr('courses');
  const slots = arr('slots');
  const attendances = arr('attendances');
  const events = arr('events');
  const tasks = arr('tasks');
  const exams = arr('exams');

  const dupCheck = (name: string, items: unknown[]) => {
    const seen = new Set<string>();
    items.forEach((it, i) => {
      if (isObj(it) && typeof it.id === 'string') {
        if (seen.has(it.id)) errors.push(`${name}[${i}].id "${it.id}" tekrar ediyor.`);
        seen.add(it.id);
      }
    });
    return seen;
  };

  categories.forEach((cat, i) => {
    const p = `categories[${i}]`;
    if (!isObj(cat)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(cat.id)) errors.push(`${p}.id boş olamaz.`);
    if (!nonEmptyStr(cat.name)) errors.push(`${p}.name boş olamaz.`);
    if (typeof cat.color !== 'string') errors.push(`${p}.color string olmalı.`);
  });
  dupCheck('categories', categories);

  courses.forEach((c, i) => {
    const p = `courses[${i}]`;
    if (!isObj(c)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(c.id)) errors.push(`${p}.id boş olamaz.`);
    if (!nonEmptyStr(c.name)) errors.push(`${p}.name boş olamaz.`);
    if (typeof c.color !== 'string') errors.push(`${p}.color string olmalı.`);
    if (!optStr(c.code)) errors.push(`${p}.code string olmalı.`);
    if (c.trackAttendance !== undefined && typeof c.trackAttendance !== 'boolean') {
      errors.push(`${p}.trackAttendance boolean olmalı.`);
    }
    if (c.absenceLimitMode !== undefined) {
      if (c.absenceLimitMode !== 'count' && c.absenceLimitMode !== 'percent') {
        errors.push(`${p}.absenceLimitMode 'count' veya 'percent' olmalı.`);
      }
    }
    if (
      c.absenceLimit !== undefined &&
      !(typeof c.absenceLimit === 'number' && Number.isInteger(c.absenceLimit) && c.absenceLimit >= 0)
    ) {
      errors.push(`${p}.absenceLimit 0 veya pozitif tamsayı olmalı.`);
    } else if (c.absenceLimitMode === 'percent' && c.absenceLimit !== undefined && c.absenceLimit > 100) {
      errors.push(`${p}.absenceLimit yüzdelik modda 0-100 arasında olmalı.`);
    }

    if (c.kindLimits !== undefined) {
      if (!isObj(c.kindLimits)) {
        errors.push(`${p}.kindLimits nesne olmalı.`);
      } else {
        for (const [k, v] of Object.entries(c.kindLimits)) {
          if (!SLOT_KINDS.includes(k as never)) {
            errors.push(`${p}.kindLimits["${k}"] geçersiz slot türü.`);
            continue;
          }
          if (!isObj(v)) {
            errors.push(`${p}.kindLimits["${k}"] nesne olmalı.`);
            continue;
          }
          if (v.mode !== 'count' && v.mode !== 'percent') {
            errors.push(`${p}.kindLimits["${k}"].mode 'count' veya 'percent' olmalı.`);
          }
          if (
            !(typeof v.limit === 'number' && Number.isInteger(v.limit) && v.limit >= 0)
          ) {
            errors.push(`${p}.kindLimits["${k}"].limit 0 veya pozitif tamsayı olmalı.`);
          } else if (v.mode === 'percent' && (v.limit as number) > 100) {
            errors.push(`${p}.kindLimits["${k}"].limit yüzdelik modda 0-100 arasında olmalı.`);
          }
        }
      }
    }
  });
  const courseIds = dupCheck('courses', courses);

  slots.forEach((s, i) => {
    const p = `slots[${i}]`;
    if (!isObj(s)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(s.id)) errors.push(`${p}.id boş olamaz.`);
    if (!nonEmptyStr(s.courseId)) errors.push(`${p}.courseId boş olamaz.`);
    else if (!courseIds.has(s.courseId)) errors.push(`${p}.courseId "${s.courseId}" mevcut bir derse işaret etmiyor.`);
    if (!SLOT_KINDS.includes(s.kind as never)) errors.push(`${p}.kind geçersiz: ${String(s.kind)}.`);
    if (!optStr(s.label)) errors.push(`${p}.label string olmalı.`);
    if (!optStr(s.location)) errors.push(`${p}.location string olmalı.`);
    if (!(typeof s.weekday === 'number' && Number.isInteger(s.weekday) && s.weekday >= 0 && s.weekday <= 6)) {
      errors.push(`${p}.weekday 0-6 tamsayı olmalı (0 = Pazartesi).`);
    }
    const startOk = isValidTime(s.start);
    const endOk = isValidTime(s.end);
    if (!startOk) errors.push(`${p}.start 'HH:mm' olmalı.`);
    if (!endOk) errors.push(`${p}.end 'HH:mm' olmalı.`);
    if (startOk && endOk && (s.start as string) >= (s.end as string)) {
      errors.push(`${p}: bitiş saati başlangıçtan sonra olmalı.`);
    }
    const fromOk = isValidDate(s.validFrom);
    const toOk = isValidDate(s.validTo);
    if (!fromOk) errors.push(`${p}.validFrom geçerli 'YYYY-MM-DD' olmalı.`);
    if (!toOk) errors.push(`${p}.validTo geçerli 'YYYY-MM-DD' olmalı.`);
    if (fromOk && toOk && (s.validFrom as string) > (s.validTo as string)) {
      errors.push(`${p}: validFrom validTo'dan sonra olamaz.`);
    }
    if (s.lessonCount !== undefined) {
      if (
        !(typeof s.lessonCount === 'number' && Number.isInteger(s.lessonCount) && s.lessonCount >= 1)
      ) {
        errors.push(`${p}.lessonCount tanımlıysa 1 veya daha büyük tamsayı olmalı.`);
      }
    }
  });
  const slotIds = dupCheck('slots', slots);

  const attKeys = new Set<string>();
  attendances.forEach((a, i) => {
    const p = `attendances[${i}]`;
    if (!isObj(a)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(a.slotId)) errors.push(`${p}.slotId boş olamaz.`);
    if (!isValidDate(a.date)) errors.push(`${p}.date geçerli 'YYYY-MM-DD' olmalı.`);
    if (!ATTENDANCE_STATUSES.includes(a.status as never)) errors.push(`${p}.status geçersiz: ${String(a.status)}.`);
    if (!optStr(a.note)) errors.push(`${p}.note string olmalı.`);
    if (typeof a.slotId === 'string' && typeof a.date === 'string') {
      const k = `${a.slotId}|${a.date}`;
      if (attKeys.has(k)) errors.push(`${p}: (${a.slotId}, ${a.date}) için birden fazla kayıt var.`);
      attKeys.add(k);
      if (!slotIds.has(a.slotId)) warnings.push(`${p}: slotId "${a.slotId}" mevcut bir slota işaret etmiyor (yetim kayıt).`);
    }
  });

  events.forEach((e, i) => {
    const p = `events[${i}]`;
    if (!isObj(e)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(e.id)) errors.push(`${p}.id boş olamaz.`);
    if (!nonEmptyStr(e.title)) errors.push(`${p}.title boş olamaz.`);
    if (typeof e.allDay !== 'boolean') errors.push(`${p}.allDay boolean olmalı.`);
    const st = tryParseLocalIso(e.start);
    const en = tryParseLocalIso(e.end);
    if (!st) errors.push(`${p}.start geçerli tarih/saat olmalı.`);
    if (!en) errors.push(`${p}.end geçerli tarih/saat olmalı.`);
    if (st && en) {
      const a = `${st.date}T${st.time ?? '00:00'}`;
      const b = `${en.date}T${en.time ?? '00:00'}`;
      if (e.allDay === true ? en.date < st.date : b < a) errors.push(`${p}: bitiş başlangıçtan önce olamaz.`);
    }
    if (!optStr(e.color)) errors.push(`${p}.color string olmalı.`);
    if (!optStr(e.location)) errors.push(`${p}.location string olmalı.`);
    if (!optStr(e.notes)) errors.push(`${p}.notes string olmalı.`);
    if (!optStr(e.courseId)) errors.push(`${p}.courseId string olmalı.`);
    if (!optStr(e.categoryId)) errors.push(`${p}.categoryId string olmalı.`);
    if (nonEmptyStr(e.courseId) && nonEmptyStr(e.categoryId)) {
      errors.push(`${p}: courseId ve categoryId ikisi birden dolu olamaz (en fazla birine bağlı olabilir).`);
    }
    if (e.recurrence !== undefined) {
      const r = e.recurrence;
      if (!isObj(r)) errors.push(`${p}.recurrence nesne olmalı.`);
      else {
        if (!['daily', 'weekly', 'monthly'].includes(r.freq as string)) errors.push(`${p}.recurrence.freq geçersiz.`);
        if (r.interval !== undefined && !(typeof r.interval === 'number' && Number.isInteger(r.interval) && r.interval >= 1)) {
          errors.push(`${p}.recurrence.interval ≥1 tamsayı olmalı.`);
        }
        if (r.until !== undefined && !isValidDate(r.until)) errors.push(`${p}.recurrence.until geçerli 'YYYY-MM-DD' olmalı.`);
        if (r.weekdays !== undefined) {
          if (r.freq !== 'weekly') {
            errors.push(`${p}.recurrence.weekdays yalnızca freq 'weekly' iken kullanılabilir.`);
          }
          if (!Array.isArray(r.weekdays)) {
            errors.push(`${p}.recurrence.weekdays bir dizi olmalı.`);
          } else if (r.weekdays.length === 0) {
            errors.push(`${p}.recurrence.weekdays boş olamaz.`);
          } else {
            const seenWd = new Set<number>();
            let hasWdError = false;
            for (let wi = 0; wi < r.weekdays.length; wi++) {
              const wd = r.weekdays[wi];
              if (!(typeof wd === 'number' && Number.isInteger(wd) && wd >= 0 && wd <= 6)) {
                if (!hasWdError) {
                  errors.push(`${p}.recurrence.weekdays elemanları 0-6 tamsayı olmalı (0 = Pazartesi).`);
                  hasWdError = true;
                }
              } else {
                if (seenWd.has(wd)) {
                  errors.push(`${p}.recurrence.weekdays elemanları benzersiz olmalı ("${wd}" tekrar ediyor).`);
                }
                seenWd.add(wd);
              }
            }
          }
        }
      }
    }
  });
  dupCheck('events', events);

  tasks.forEach((t, i) => {
    const p = `tasks[${i}]`;
    if (!isObj(t)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(t.id)) errors.push(`${p}.id boş olamaz.`);
    if (!nonEmptyStr(t.title)) errors.push(`${p}.title boş olamaz.`);
    if (!optStr(t.notes)) errors.push(`${p}.notes string olmalı.`);
    if (!optStr(t.courseId)) errors.push(`${p}.courseId string olmalı.`);
    if (!optStr(t.categoryId)) errors.push(`${p}.categoryId string olmalı.`);
    if (nonEmptyStr(t.courseId) && nonEmptyStr(t.categoryId)) {
      errors.push(`${p}: courseId ve categoryId ikisi birden dolu olamaz (en fazla birine bağlı olabilir).`);
    }
    if (!TASK_PRIORITIES.includes(t.priority as never)) errors.push(`${p}.priority geçersiz: ${String(t.priority)}.`);
    if (typeof t.done !== 'boolean') errors.push(`${p}.done boolean olmalı.`);
    if (t.due !== undefined && !tryParseLocalIso(t.due)) errors.push(`${p}.due geçerli tarih/saat olmalı.`);
    if (t.doneAt !== undefined && !tryParseLocalIso(t.doneAt)) errors.push(`${p}.doneAt geçerli tarih/saat olmalı.`);
  });
  dupCheck('tasks', tasks);

  exams.forEach((ex, i) => {
    const p = `exams[${i}]`;
    if (!isObj(ex)) return void errors.push(`${p} nesne olmalı.`);
    if (!nonEmptyStr(ex.id)) errors.push(`${p}.id boş olamaz.`);
    if (!nonEmptyStr(ex.courseId)) errors.push(`${p}.courseId boş olamaz.`);
    else if (!courseIds.has(ex.courseId)) {
      errors.push(`${p}.courseId "${ex.courseId}" mevcut bir derse işaret etmiyor.`);
    }
    if (!nonEmptyStr(ex.title)) errors.push(`${p}.title boş olamaz.`);
    if (!EXAM_TYPES.includes(ex.type as never)) {
      errors.push(`${p}.type geçersiz: ${String(ex.type)}.`);
    }
    if (!isValidDate(ex.date)) errors.push(`${p}.date geçerli 'YYYY-MM-DD' olmalı.`);
    const startOk = isValidTime(ex.start);
    const endOk = isValidTime(ex.end);
    if (!startOk) errors.push(`${p}.start 'HH:mm' olmalı.`);
    if (!endOk) errors.push(`${p}.end 'HH:mm' olmalı.`);
    if (startOk && endOk && (ex.start as string) >= (ex.end as string)) {
      errors.push(`${p}: bitiş saati başlangıçtan sonra olmalı.`);
    }
    if (!optStr(ex.location)) errors.push(`${p}.location string olmalı.`);
    if (!optStr(ex.notes)) errors.push(`${p}.notes string olmalı.`);
    if (ex.status !== undefined && !EXAM_STATUSES.includes(ex.status as never)) {
      errors.push(`${p}.status geçersiz: ${String(ex.status)}.`);
    }
  });
  dupCheck('exams', exams);

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: rawWithDefaults as unknown as AppData, warnings };
}

