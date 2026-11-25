/**
 * JSON yedekleme: dışa aktarma + doğrulamalı içe aktarma.
 * Zarf biçimi: { format: 'planner-backup', schemaVersion, exportedAt, data: { courses, slots, attendances, events, tasks } }
 * (Zarfsız, doğrudan AppData JSON'u da kabul edilir.)
 */
import type { AppData } from '../domain/types';
import { CURRENT_SCHEMA_VERSION, migrate, validateAppData, type Migrations, MIGRATIONS } from './schema';

export const BACKUP_FORMAT = 'planner-backup';

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  /** Mutlak an (UTC ISO) — yalnızca bilgi amaçlı, iş mantığında kullanılmaz. */
  exportedAt: string;
  data: Omit<AppData, 'schemaVersion'>;
}

export function exportToJson(data: AppData, exportedAt: Date = new Date()): string {
  const { categories = [], courses, slots, attendances, events, tasks, exams = [] } = data;
  const env: BackupEnvelope = {
    format: BACKUP_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: exportedAt.toISOString(),
    data: { categories, courses, slots, attendances, events, tasks, exams },
  };
  return JSON.stringify(env, null, 2);
}

export type ImportResult =
  | { ok: true; data: AppData; warnings: string[]; fromVersion: number }
  | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** JSON metnini ayrıştırır, gerekirse migre eder, doğrular. Hiçbir şeyi kaydetmez. */
export function importFromJson(
  text: string,
  migrations: Migrations = MIGRATIONS,
  target: number = CURRENT_SCHEMA_VERSION,
): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Dosya geçerli bir JSON değil.'] };
  }
  if (!isObj(parsed)) return { ok: false, errors: ['JSON kökü bir nesne olmalı.'] };

  let candidate: unknown = parsed;
  if (parsed.format === BACKUP_FORMAT) {
    if (!isObj(parsed.data)) return { ok: false, errors: ['Yedek dosyasında "data" alanı yok.'] };
    candidate = { categories: [], exams: [], ...parsed.data, schemaVersion: parsed.schemaVersion };
  } else if (parsed.format !== undefined) {
    return { ok: false, errors: [`Bilinmeyen yedek biçimi: ${String(parsed.format)}`] };
  }

  let m;
  try {
    m = migrate(candidate, migrations, target);
  } catch (e) {
    return { ok: false, errors: [`Migrasyon hatası: ${String(e)}`] };
  }
  if (!m.ok) return { ok: false, errors: [m.message] };

  const v = validateAppData(m.data, target);
  if (!v.ok) return { ok: false, errors: v.errors };
  return { ok: true, data: v.data, warnings: v.warnings, fromVersion: m.fromVersion };
}

