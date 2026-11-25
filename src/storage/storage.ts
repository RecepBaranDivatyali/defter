/**
 * Storage arayüzü + uygulamalar. UI yalnızca `PlannerStorage`'a bağımlı olmalı (ileride bulut/IndexedDB).
 */
import type { AppData } from '../domain/types';
import {
  CURRENT_SCHEMA_VERSION,
  emptyAppData,
  migrate,
  validateAppData,
  type Migrations,
  MIGRATIONS,
} from './schema';

export interface PlannerStorage {
  /** Kayıt yoksa boş AppData. Bozuk/yeni sürüm veride StorageError fırlatır (veriyi ezmez). */
  load(): Promise<AppData>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

export type StorageErrorCode =
  | 'corrupt' // JSON ayrıştırılamadı
  | 'too-new' // veri bu uygulamadan yeni sürümde
  | 'migration' // migrasyon zinciri başarısız
  | 'invalid' // şema doğrulaması başarısız
  | 'write-failed'; // kota / erişim hatası

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  readonly details: string[];
  constructor(code: StorageErrorCode, message: string, details: string[] = []) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    this.details = details;
  }
}

/** localStorage'ın kullanılan alt kümesi (test/enjeksiyon için). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_STORAGE_KEY = 'planner:data';

export interface LocalStorageOptions {
  /** Varsayılan: globalThis.localStorage */
  backend?: KeyValueStore;
  key?: string;
  /** Test için enjekte edilebilir. */
  migrations?: Migrations;
  targetVersion?: number;
}

export class LocalStorageStorage implements PlannerStorage {
  private readonly backend: KeyValueStore;
  private readonly key: string;
  private readonly migrations: Migrations;
  private readonly target: number;

  constructor(opts: LocalStorageOptions = {}) {
    const b = opts.backend ?? (globalThis as { localStorage?: KeyValueStore }).localStorage;
    if (!b) throw new StorageError('write-failed', 'localStorage kullanılamıyor.');
    this.backend = b;
    this.key = opts.key ?? DEFAULT_STORAGE_KEY;
    this.migrations = opts.migrations ?? MIGRATIONS;
    this.target = opts.targetVersion ?? CURRENT_SCHEMA_VERSION;
  }

  /** Eşzamanlı yükleme (zustand başlangıç durumu için). */
  loadSync(): AppData {
    let text: string | null;
    try {
      text = this.backend.getItem(this.key);
    } catch (e) {
      throw new StorageError('corrupt', `Okunamadı: ${String(e)}`);
    }
    if (text === null) return emptyAppData();

    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      this.safeBackup(text, 'corrupt');
      throw new StorageError('corrupt', 'Kayıtlı veri JSON olarak okunamadı (yedeği saklandı).');
    }

    let m;
    try {
      m = migrate(raw, this.migrations, this.target);
    } catch (e) {
      throw new StorageError('migration', `Migrasyon hatası: ${String(e)}`);
    }
    if (!m.ok) {
      throw new StorageError(m.error === 'too-new' ? 'too-new' : 'migration', m.message);
    }
    const v = validateAppData(m.data, this.target);
    if (!v.ok) throw new StorageError('invalid', 'Kayıtlı veri şemaya uymuyor.', v.errors);

    if (m.migrated) {
      // Eski sürümü yedekle, yeni sürümü yaz.
      this.safeBackup(text, `v${m.fromVersion}`);
      try {
        this.saveSync(v.data);
      } catch {
        /* yazılamazsa bellekteki veri yine de kullanılabilir */
      }
    }
    return v.data;
  }

  saveSync(data: AppData): void {
    const payload: AppData = { ...data, schemaVersion: this.target };
    try {
      this.backend.setItem(this.key, JSON.stringify(payload));
    } catch (e) {
      throw new StorageError('write-failed', `Kaydedilemedi: ${String(e)}`);
    }
  }

  clearSync(): void {
    this.backend.removeItem(this.key);
  }

  load(): Promise<AppData> {
    return wrap(() => this.loadSync());
  }
  save(data: AppData): Promise<void> {
    return wrap(() => this.saveSync(data));
  }
  clear(): Promise<void> {
    return wrap(() => this.clearSync());
  }

  private safeBackup(text: string, suffix: string): void {
    try {
      this.backend.setItem(`${this.key}:backup-${suffix}`, text);
    } catch {
      /* yedek alınamadı; asıl kaydı yine de silmiyoruz */
    }
  }
}

/** Bellek içi uygulama (testler / SSR). */
export class MemoryStorage implements PlannerStorage {
  private data: AppData | null = null;
  load(): Promise<AppData> {
    return Promise.resolve(this.data ? structuredClone(this.data) : emptyAppData());
  }
  save(data: AppData): Promise<void> {
    this.data = structuredClone({ ...data, schemaVersion: CURRENT_SCHEMA_VERSION });
    return Promise.resolve();
  }
  clear(): Promise<void> {
    this.data = null;
    return Promise.resolve();
  }
}

function wrap<T>(fn: () => T): Promise<T> {
  try {
    return Promise.resolve(fn());
  } catch (e) {
    return Promise.reject(e);
  }
}

