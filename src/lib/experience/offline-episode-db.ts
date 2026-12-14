import type { Episode, EpisodeLength, Tone } from "@contracts/episode.schema";
import {
  cloneStudioStyleConfig,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import type { EpisodeSourceKind } from "@/lib/tts/episode-batch-compiler";
import type { CompiledTimelineSegment } from "@/lib/tts/wav-stitcher";

export const OFFLINE_DB_NAME = "kuro_offline_episodes_v1";
export const OFFLINE_DB_VERSION = 1;
export const OFFLINE_STORE_NAME = "episodes";
export const MAX_OFFLINE_EPISODES = 15;

export interface OfflineRequestedOptions {
  tone: Tone;
  length: EpisodeLength;
  hostCount: 2 | 3;
}

export interface OfflineEpisodeMetadata {
  entryId: string;
  episode: Episode;
  source: Exclude<EpisodeSourceKind, "sample">;
  usedFallback: boolean;
  requestedOptions?: OfflineRequestedOptions;
  studioStyle?: StudioStyleConfig;
  createdAtMs: number;
  lastPlayedAtMs: number | null;
  compiledDurationMs: number | null;
  savedOffline: boolean;
}

export interface OfflineAudioBundle {
  wavBlob: Blob;
  timeline: CompiledTimelineSegment[];
  compiledDurationMs: number;
}

export interface StoredOfflineEpisodeRecord extends OfflineEpisodeMetadata {
  wavBlob?: Blob | null;
  timeline?: CompiledTimelineSegment[];
}

export interface OfflineDbWriteResult {
  ok: boolean;
  error?: string;
}

export interface OfflineEpisodeDb {
  isAvailable: () => boolean;
  listEpisodes: () => Promise<OfflineEpisodeMetadata[]>;
  getOfflineBundle: (entryId: string) => Promise<OfflineAudioBundle | null>;
  saveMetadata: (metadata: OfflineEpisodeMetadata, activeEntryId?: string | null) => Promise<OfflineDbWriteResult>;
  saveOfflineBundle: (
    entryId: string,
    bundle: OfflineAudioBundle,
    fallbackMetadata?: OfflineEpisodeMetadata,
  ) => Promise<OfflineDbWriteResult>;
  removeOfflineAudio: (entryId: string) => Promise<OfflineDbWriteResult>;
  deleteEpisode: (entryId: string) => Promise<OfflineDbWriteResult>;
  touchLastPlayed: (entryId: string, lastPlayedAtMs: number) => Promise<OfflineDbWriteResult>;
}

function stripBlobFields(record: StoredOfflineEpisodeRecord): OfflineEpisodeMetadata {
  return {
    entryId: record.entryId,
    episode: record.episode,
    source: record.source,
    usedFallback: record.usedFallback,
    requestedOptions: record.requestedOptions ? { ...record.requestedOptions } : undefined,
    studioStyle: record.studioStyle ? cloneStudioStyleConfig(record.studioStyle) : undefined,
    createdAtMs: record.createdAtMs,
    lastPlayedAtMs: record.lastPlayedAtMs,
    compiledDurationMs: record.compiledDurationMs,
    savedOffline: Boolean(record.savedOffline && record.wavBlob),
  };
}

function cloneTimeline(timeline: readonly CompiledTimelineSegment[]): CompiledTimelineSegment[] {
  return timeline.map((row) => ({ ...row }));
}

function sortNewestFirst<T extends { createdAtMs: number }>(records: T[]): T[] {
  return [...records].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/**
 * Selects up to `limit` records, evicting oldest unsaved metadata first before
 * evicting oldest saved offline downloads so commuters do not lose downloaded audio.
 */
function pickRecordsToEvict(
  records: readonly StoredOfflineEpisodeRecord[],
  maxRecords: number,
  activeEntryId?: string | null,
): string[] {
  if (records.length <= maxRecords) return [];
  const overage = records.length - maxRecords;
  const evictionOrder = records.filter((record) => record.entryId !== activeEntryId).sort((a, b) => {
    const aSaved = a.savedOffline ? 1 : 0;
    const bSaved = b.savedOffline ? 1 : 0;
    if (aSaved !== bSaved) return aSaved - bSaved;
    const aActivity = a.lastPlayedAtMs ?? a.createdAtMs;
    const bActivity = b.lastPlayedAtMs ?? b.createdAtMs;
    return aActivity - bActivity;
  });
  return evictionOrder.slice(0, overage).map((item) => item.entryId);
}

function toSafeStorageErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  if (name === "QuotaExceededError") {
    return "Browser storage is full. Delete an older saved episode and try again.";
  }
  if (name === "SecurityError") {
    return "Offline browser storage is unavailable in this private browsing context.";
  }
  return "Could not update offline episode storage on this browser.";
}

/**
 * Pure injectable in-memory adapter matching the IndexedDB offline store semantics for
 * SSR/Node deterministic unit tests and private-browsing fallback.
 */
export function createInMemoryOfflineEpisodeDb(options: {
  available?: boolean;
  simulateError?: Error | null;
  maxEpisodes?: number;
} = {}): OfflineEpisodeDb {
  const available = options.available ?? true;
  const maxEpisodes = Math.max(1, options.maxEpisodes ?? MAX_OFFLINE_EPISODES);
  const store = new Map<string, StoredOfflineEpisodeRecord>();

  function enforceCap(activeEntryId?: string | null) {
    const evictIds = pickRecordsToEvict([...store.values()], maxEpisodes, activeEntryId);
    for (const id of evictIds) {
      store.delete(id);
    }
  }

  return {
    isAvailable: () => available && !options.simulateError,
    async listEpisodes() {
      if (!available || options.simulateError) return [];
      return sortNewestFirst([...store.values()].map(stripBlobFields));
    },
    async getOfflineBundle(entryId) {
      if (!available || options.simulateError) return null;
      const rec = store.get(entryId);
      if (!rec || !rec.savedOffline || !rec.wavBlob || !rec.timeline) return null;
      return {
        wavBlob: rec.wavBlob,
        timeline: cloneTimeline(rec.timeline),
        compiledDurationMs: rec.compiledDurationMs ?? 0,
      };
    },
    async saveMetadata(metadata, activeEntryId) {
      if (options.simulateError) {
        return { ok: false, error: toSafeStorageErrorMessage(options.simulateError) };
      }
      if (!available) {
        return { ok: false, error: "Offline storage is unavailable." };
      }
      if ((metadata.source as string) === "sample") {
        return { ok: false, error: "Sample preview cannot be persisted offline." };
      }
      const existing = store.get(metadata.entryId);
      store.set(metadata.entryId, {
        ...stripBlobFields(metadata),
        savedOffline: existing?.savedOffline ?? metadata.savedOffline,
        wavBlob: existing?.wavBlob ?? null,
        timeline: existing?.timeline ? cloneTimeline(existing.timeline) : undefined,
        compiledDurationMs:
          metadata.compiledDurationMs ?? existing?.compiledDurationMs ?? null,
      });
      enforceCap(activeEntryId);
      return { ok: true };
    },
    async saveOfflineBundle(entryId, bundle, fallbackMetadata) {
      if (options.simulateError) {
        return { ok: false, error: toSafeStorageErrorMessage(options.simulateError) };
      }
      if (!available) {
        return { ok: false, error: "Offline storage is unavailable." };
      }
      const existing = store.get(entryId) ?? (fallbackMetadata ? { ...stripBlobFields(fallbackMetadata) } : null);
      if (!existing || (existing.source as string) === "sample") {
        return { ok: false, error: "Only compiled generated episodes can be saved offline." };
      }
      store.set(entryId, {
        ...existing,
        savedOffline: true,
        compiledDurationMs: bundle.compiledDurationMs,
        wavBlob: bundle.wavBlob,
        timeline: cloneTimeline(bundle.timeline),
      });
      enforceCap();
      return { ok: true };
    },
    async removeOfflineAudio(entryId) {
      if (options.simulateError) {
        return { ok: false, error: toSafeStorageErrorMessage(options.simulateError) };
      }
      const existing = store.get(entryId);
      if (!existing) return { ok: true };
      store.set(entryId, {
        ...existing,
        savedOffline: false,
        wavBlob: null,
        timeline: undefined,
      });
      return { ok: true };
    },
    async deleteEpisode(entryId) {
      if (options.simulateError) {
        return { ok: false, error: toSafeStorageErrorMessage(options.simulateError) };
      }
      store.delete(entryId);
      return { ok: true };
    },
    async touchLastPlayed(entryId, lastPlayedAtMs) {
      if (options.simulateError) {
        return { ok: false, error: toSafeStorageErrorMessage(options.simulateError) };
      }
      const existing = store.get(entryId);
      if (existing) {
        store.set(entryId, { ...existing, lastPlayedAtMs });
      }
      return { ok: true };
    },
  };
}

/**
 * Creates a browser IndexedDB-backed offline library adapter scoped strictly to WP-016.5.
 * Degrades cleanly to no-op reads and safe error results if IndexedDB is absent or blocked.
 */
export function createBrowserOfflineEpisodeDb(options: {
  maxEpisodes?: number;
} = {}): OfflineEpisodeDb {
  const maxEpisodes = Math.max(1, options.maxEpisodes ?? MAX_OFFLINE_EPISODES);

  function getIdbFactory(): IDBFactory | null {
    try {
      if (typeof globalThis === "undefined") return null;
      return globalThis.indexedDB ?? null;
    } catch {
      return null;
    }
  }

  let dbPromise: Promise<IDBDatabase | null> | null = null;

  function openDatabase(): Promise<IDBDatabase | null> {
    if (dbPromise) return dbPromise;
    const factory = getIdbFactory();
    if (!factory) {
      dbPromise = Promise.resolve(null);
      return dbPromise;
    }

    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = factory.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(OFFLINE_STORE_NAME)) {
            db.createObjectStore(OFFLINE_STORE_NAME, { keyPath: "entryId" });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            dbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          dbPromise = null;
          resolve(null);
        };
        req.onblocked = () => {
          dbPromise = null;
          resolve(null);
        };
      } catch {
        dbPromise = null;
        resolve(null);
      }
    });

    return dbPromise;
  }

  async function withStore<T>(
    mode: IDBTransactionMode,
    run: (objectStore: IDBObjectStore) => Promise<T>,
  ): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
    const db = await openDatabase();
    if (!db) {
      return { ok: false, error: "Offline browser storage is unavailable." };
    }

    try {
      const tx = db.transaction(OFFLINE_STORE_NAME, mode);
      const objectStore = tx.objectStore(OFFLINE_STORE_NAME);
      const txComplete = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
        tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
      });
      const value = await run(objectStore);
      await txComplete;
      return { ok: true, value };
    } catch (err) {
      return { ok: false, error: toSafeStorageErrorMessage(err) };
    }
  }

  function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
    });
  }

  async function readAllRecords(objectStore: IDBObjectStore): Promise<StoredOfflineEpisodeRecord[]> {
    const rows = (await idbRequest(objectStore.getAll())) as StoredOfflineEpisodeRecord[] | undefined;
    return Array.isArray(rows) ? rows : [];
  }

  async function enforceCapInTx(objectStore: IDBObjectStore, activeEntryId?: string | null) {
    const rows = await readAllRecords(objectStore);
    const evictIds = pickRecordsToEvict(rows, maxEpisodes, activeEntryId);
    for (const id of evictIds) {
      await idbRequest(objectStore.delete(id));
    }
  }

  return {
    isAvailable: () => getIdbFactory() !== null,
    async listEpisodes() {
      const res = await withStore("readonly", async (objectStore) => {
        const rows = await readAllRecords(objectStore);
        return sortNewestFirst(rows.map(stripBlobFields));
      });
      return res.ok ? res.value : [];
    },
    async getOfflineBundle(entryId) {
      const res = await withStore("readonly", async (objectStore) => {
        const rec = (await idbRequest(objectStore.get(entryId))) as
          | StoredOfflineEpisodeRecord
          | undefined;
        if (!rec || !rec.savedOffline || !rec.wavBlob || !rec.timeline) {
          return null;
        }
        return {
          wavBlob: rec.wavBlob,
          timeline: cloneTimeline(rec.timeline),
          compiledDurationMs: rec.compiledDurationMs ?? 0,
        };
      });
      return res.ok ? res.value : null;
    },
    async saveMetadata(metadata, activeEntryId) {
      if ((metadata.source as string) === "sample") {
        return { ok: false, error: "Sample preview cannot be persisted offline." };
      }
      const res = await withStore("readwrite", async (objectStore) => {
        const existing = (await idbRequest(objectStore.get(metadata.entryId))) as
          | StoredOfflineEpisodeRecord
          | undefined;
        const nextRecord: StoredOfflineEpisodeRecord = {
          ...stripBlobFields(metadata),
          savedOffline: existing?.savedOffline ?? metadata.savedOffline,
          wavBlob: existing?.wavBlob ?? null,
          timeline: existing?.timeline ? cloneTimeline(existing.timeline) : undefined,
          compiledDurationMs:
            metadata.compiledDurationMs ?? existing?.compiledDurationMs ?? null,
        };
        await idbRequest(objectStore.put(nextRecord));
        await enforceCapInTx(objectStore, activeEntryId);
      });
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    },
    async saveOfflineBundle(entryId, bundle, fallbackMetadata) {
      if (fallbackMetadata && (fallbackMetadata.source as string) === "sample") {
        return { ok: false, error: "Sample preview cannot be saved offline." };
      }
      const res = await withStore("readwrite", async (objectStore) => {
        const existing = (await idbRequest(objectStore.get(entryId))) as
          | StoredOfflineEpisodeRecord
          | undefined;
        const base = existing ?? (fallbackMetadata ? stripBlobFields(fallbackMetadata) : null);
        if (!base || (base.source as string) === "sample") {
          throw new Error("Only compiled generated episodes can be saved offline.");
        }
        const nextRecord: StoredOfflineEpisodeRecord = {
          ...base,
          savedOffline: true,
          compiledDurationMs: bundle.compiledDurationMs,
          wavBlob: bundle.wavBlob,
          timeline: cloneTimeline(bundle.timeline),
        };
        await idbRequest(objectStore.put(nextRecord));
        await enforceCapInTx(objectStore);
      });
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    },
    async removeOfflineAudio(entryId) {
      const res = await withStore("readwrite", async (objectStore) => {
        const existing = (await idbRequest(objectStore.get(entryId))) as
          | StoredOfflineEpisodeRecord
          | undefined;
        if (!existing) return;
        await idbRequest(
          objectStore.put({
            ...existing,
            savedOffline: false,
            wavBlob: null,
            timeline: undefined,
          }),
        );
      });
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    },
    async deleteEpisode(entryId) {
      const res = await withStore("readwrite", async (objectStore) => {
        await idbRequest(objectStore.delete(entryId));
      });
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    },
    async touchLastPlayed(entryId, lastPlayedAtMs) {
      const res = await withStore("readwrite", async (objectStore) => {
        const existing = (await idbRequest(objectStore.get(entryId))) as
          | StoredOfflineEpisodeRecord
          | undefined;
        if (!existing) return;
        await idbRequest(objectStore.put({ ...existing, lastPlayedAtMs }));
      });
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    },
  };
}
