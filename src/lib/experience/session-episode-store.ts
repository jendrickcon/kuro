import type { Episode, EpisodeLength, Tone } from "@contracts/episode.schema";
import {
  MAX_OFFLINE_EPISODES,
  type OfflineEpisodeDb,
  type OfflineEpisodeMetadata,
} from "@/lib/experience/offline-episode-db";
import {
  cloneStudioStyleConfig,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import type {
  EpisodeBatchCompilerController,
  EpisodeBatchCompilerSnapshot,
  EpisodeSourceKind,
  OfflineCompiledPayload,
} from "@/lib/tts/episode-batch-compiler";
import { resolveEpisodeVoiceIdentities } from "@/lib/tts/kuromate-identity-ids";
import { buildEpisodeAudioFilename } from "@/lib/tts/wav-stitcher";

export const MAX_SESSION_EPISODES = 5;
export const MAX_LOCAL_EPISODES = MAX_OFFLINE_EPISODES;
export const SESSION_NON_PERSISTENCE_DISCLOSURE =
  "Episodes in this session are stored temporarily and disappear when this tab closes.";

export interface SessionRequestedOptions {
  tone: Tone;
  length: EpisodeLength;
  hostCount: 2 | 3;
}

export interface SessionEpisodeRecord {
  entryId: string;
  episode: Episode;
  source: EpisodeSourceKind;
  usedFallback: boolean;
  requestedOptions?: SessionRequestedOptions;
  studioStyle?: StudioStyleConfig;
  createdAtMs: number;
  lastPlayedAtMs: number | null;
  compiledDurationMs: number | null;
  savedOffline: boolean;
  hasInMemoryAudio: boolean;
  needsAudioHydration: boolean;
  snapshot: EpisodeBatchCompilerSnapshot;
  controller: EpisodeBatchCompilerController;
}

export interface SessionStoreState {
  entries: SessionEpisodeRecord[];
  sampleEntry: SessionEpisodeRecord | null;
  activeEntryId: string | null;
  demoGreetingEnabled: boolean;
  evictedCount: number;
}

export type SessionCompilerFactory = (
  episode: Episode,
  source: EpisodeSourceKind,
) => EpisodeBatchCompilerController;

export type OfflineCompilerFactory = (
  episode: Episode,
  payload: OfflineCompiledPayload,
  source: Exclude<EpisodeSourceKind, "sample">,
) => EpisodeBatchCompilerController;

interface InternalEntry extends SessionEpisodeRecord {
  unsubscribe: () => void;
  disposed: boolean;
  persistedDurationMs: number | null;
}

export interface SessionEpisodeStore {
  subscribe: (listener: (state: SessionStoreState) => void) => () => void;
  getState: () => SessionStoreState;
  getActiveEntry: () => SessionEpisodeRecord | null;
  getContinueListeningEntry: () => SessionEpisodeRecord | null;
  getEntryById: (entryId: string) => SessionEpisodeRecord | null;
  setDemoGreetingEnabled: (enabled: boolean) => void;
  toggleDemoGreeting: () => void;
  hydrateFromOfflineDb: () => Promise<void>;
  createSessionEpisode: (input: {
    background?: boolean;
    episode: Episode;
    source: Exclude<EpisodeSourceKind, "sample">;
    usedFallback?: boolean;
    requestedOptions?: SessionRequestedOptions;
    studioStyle?: StudioStyleConfig;
  }) => SessionEpisodeRecord;
  openSamplePreview: (sampleEpisode: Episode, studioStyle?: StudioStyleConfig) => SessionEpisodeRecord;
  openEpisode: (entryId: string, opts?: { mode?: "continue" | "replay" }) => SessionEpisodeRecord | null;
  openEpisodeAsync: (
    entryId: string,
    opts?: { mode?: "continue" | "replay"; isOnline?: boolean },
  ) => Promise<SessionEpisodeRecord | null>;
  saveEpisodeOffline: (entryId: string) => Promise<{ ok: boolean; error?: string }>;
  removeOfflineCopy: (entryId: string) => Promise<{ ok: boolean; error?: string }>;
  pauseActivePlayback: () => void;
  cancelActiveUnstartedEpisode: (entryId: string) => void;
  removeSessionEpisode: (entryId: string) => boolean;
  disposeAll: () => void;
}

function createHydratedStubController(
  metadata: Pick<OfflineEpisodeMetadata, "episode" | "source" | "savedOffline" | "compiledDurationMs">,
): EpisodeBatchCompilerController {
  const identityMap = resolveEpisodeVoiceIdentities(metadata.episode.hosts);
  const hostIdentities = Object.fromEntries(identityMap.entries());
  const durationMs = metadata.compiledDurationMs;
  const totalTurns = metadata.episode.segments.length;
  const stubSnapshot: EpisodeBatchCompilerSnapshot = {
    sessionId: 0,
    episodeId: metadata.episode.id,
    source: metadata.source,
    isSamplePreview: false,
    compilationState: metadata.savedOffline ? "complete" : "idle",
    playbackStatus: "idle",
    isAutoplayBlocked: false,
    hasStartedPodcast: false,
    canPlay: metadata.savedOffline,
    canScrub: metadata.savedOffline,
    canDownloadAudio: false,
    isConfigBlocked: false,
    isBufferingAtBoundary: false,
    bufferingTurnRange: null,
    boundaryFailedBatchIndex: null,
    providerFallbackActivated: false,
    effectiveConcurrency: 1,
    activeRequests: 0,
    peakConcurrentRequests: 0,
    ttsRequestCount: 0,
    replayCount: 0,
    activeBatchIndex: 0,
    totalBatches: Math.max(1, Math.ceil(totalTurns / 4)),
    completedTurns: metadata.savedOffline ? totalTurns : 0,
    totalTurns,
    openingBatchReadyCount: metadata.savedOffline ? Math.min(4, totalTurns) : 0,
    openingBatchTotalCount: metadata.episode.length === "quick" ? totalTurns : Math.min(4, totalTurns),
    failedTurnIds: [],
    failureMessage: null,
    hasRetryableFailure: false,
    hasBlockingFailure: false,
    compiledDurationMs: durationMs ?? 0,
    fullDurationMs: durationMs,
    elapsedMs: 0,
    playableRangeMs: durationMs ?? 0,
    activeSegmentIndex: 0,
    activeSegment: metadata.episode.segments[0],
    previousSegment: null,
    activeSpeakerId: metadata.episode.segments[0]?.speakerId ?? "",
    activeHost: metadata.episode.hosts[0],
    previousHost: undefined,
    isSpeaking: false,
    isInPadding: false,
    reactionHostId: null,
    downloadFilename: buildEpisodeAudioFilename(metadata.episode),
    fullAudioUrl: null,
    turns: [],
    batches: [],
    timeline: [],
    hostIdentities,
    objectUrlCount: 0,
  };

  return {
    subscribe(listener) {
      listener(stubSnapshot);
      return () => {};
    },
    getSnapshot: () => stubSnapshot,
    startCompilation() {},
    startPodcast() {},
    play() {},
    pause() {},
    togglePlayPause() {},
    previous() {},
    next() {},
    seekToMs() {},
    restart() {},
    replay() {},
    syncClock() {},
    retryFailedTurns() {},
    cancel() {},
    dispose() {},
    getFullWavBlob: () => null,
    getBatchWavBlob: () => null,
  };
}

/**
 * Session & browser-local episode store keeping compiled batch controllers alive in memory
 * and optionally syncing metadata + saved offline WAV bundles through an injected OfflineEpisodeDb.
 */
export function createSessionEpisodeStore(options: {
  createCompiler: SessionCompilerFactory;
  createOfflineCompiler?: OfflineCompilerFactory;
  offlineDb?: OfflineEpisodeDb;
  now?: () => number;
}): SessionEpisodeStore {
  const now = options.now ?? (() => Date.now());
  const offlineDb = options.offlineDb;
  const maxEntries = offlineDb ? MAX_LOCAL_EPISODES : MAX_SESSION_EPISODES;
  const listeners = new Set<(state: SessionStoreState) => void>();

  let sequence = 0;
  let entries: InternalEntry[] = [];
  let sampleEntry: InternalEntry | null = null;
  let activeEntryId: string | null = null;
  let demoGreetingEnabled = false;
  let evictedCount = 0;

  function toMetadata(entry: InternalEntry): OfflineEpisodeMetadata | null {
    if (entry.source === "sample") return null;
    const dur =
      entry.compiledDurationMs ??
      (entry.snapshot.fullDurationMs && entry.snapshot.fullDurationMs > 0
        ? entry.snapshot.fullDurationMs
        : entry.snapshot.compiledDurationMs > 0
          ? entry.snapshot.compiledDurationMs
          : null);
    return {
      entryId: entry.entryId,
      episode: entry.episode,
      source: entry.source,
      usedFallback: entry.usedFallback,
      requestedOptions: entry.requestedOptions ? { ...entry.requestedOptions } : undefined,
      studioStyle: entry.studioStyle ? cloneStudioStyleConfig(entry.studioStyle) : undefined,
      createdAtMs: entry.createdAtMs,
      lastPlayedAtMs: entry.lastPlayedAtMs,
      compiledDurationMs: dur,
      savedOffline: entry.savedOffline,
    };
  }

  function toPublicRecord(entry: InternalEntry): SessionEpisodeRecord {
    return {
      entryId: entry.entryId,
      episode: entry.episode,
      source: entry.source,
      usedFallback: entry.usedFallback,
      requestedOptions: entry.requestedOptions,
      studioStyle: entry.studioStyle ? cloneStudioStyleConfig(entry.studioStyle) : undefined,
      createdAtMs: entry.createdAtMs,
      lastPlayedAtMs: entry.lastPlayedAtMs,
      compiledDurationMs: entry.compiledDurationMs,
      savedOffline: entry.savedOffline,
      hasInMemoryAudio: entry.hasInMemoryAudio,
      needsAudioHydration: entry.needsAudioHydration,
      snapshot: entry.snapshot,
      controller: entry.controller,
    };
  }

  function buildStateSnapshot(): SessionStoreState {
    return {
      entries: entries.map(toPublicRecord),
      sampleEntry: sampleEntry ? toPublicRecord(sampleEntry) : null,
      activeEntryId,
      demoGreetingEnabled,
      evictedCount,
    };
  }

  function notify() {
    const snap = buildStateSnapshot();
    listeners.forEach((listener) => listener(snap));
  }

  function findInternalById(entryId: string | null): InternalEntry | null {
    if (!entryId) return null;
    if (sampleEntry && sampleEntry.entryId === entryId) return sampleEntry;
    return entries.find((item) => item.entryId === entryId) ?? null;
  }

  function pauseAllExcept(exceptEntryId: string | null) {
    if (sampleEntry && sampleEntry.entryId !== exceptEntryId) {
      if (sampleEntry.snapshot.playbackStatus === "playing") {
        sampleEntry.controller.pause();
      }
    }
    for (const item of entries) {
      if (item.entryId !== exceptEntryId && item.snapshot.playbackStatus === "playing") {
        item.controller.pause();
      }
    }
  }

  function disposeEntryOnce(entry: InternalEntry) {
    if (entry.disposed) return;
    entry.disposed = true;
    entry.unsubscribe();
    entry.controller.dispose();
  }

  function attachControllerToEntry(
    record: InternalEntry,
    controller: EpisodeBatchCompilerController,
    isHydratedStub: boolean,
  ) {
    let initialized = false;
    record.controller = controller;
    record.snapshot = controller.getSnapshot();
    record.needsAudioHydration = isHydratedStub;
    record.hasInMemoryAudio = !isHydratedStub && Boolean(record.snapshot.canPlay);

    record.unsubscribe = controller.subscribe((nextSnap) => {
      const prevSnap = record.snapshot;
      record.snapshot = nextSnap;
      if (!record.needsAudioHydration) {
        record.hasInMemoryAudio =
          nextSnap.canDownloadAudio ||
          (nextSnap.canPlay && !nextSnap.isSamplePreview) ||
          (record.source !== "sample" && record.controller.getFullWavBlob() !== null);
      }

      const nextDuration =
        nextSnap.fullDurationMs !== null && nextSnap.fullDurationMs > 0
          ? nextSnap.fullDurationMs
          : nextSnap.compiledDurationMs > 0
            ? nextSnap.compiledDurationMs
            : null;
      if (nextDuration !== null) {
        record.compiledDurationMs = nextDuration;
        if (offlineDb && record.source !== "sample" && record.persistedDurationMs !== nextDuration) {
          record.persistedDurationMs = nextDuration;
          const meta = toMetadata(record);
          if (meta) {
            void offlineDb.saveMetadata(meta);
          }
        }
      }

      const beganPlayback =
        (!prevSnap.hasStartedPodcast && nextSnap.hasStartedPodcast) ||
        (prevSnap.playbackStatus !== "playing" && nextSnap.playbackStatus === "playing");
      if (beganPlayback) {
        record.lastPlayedAtMs = now();
        if (offlineDb && record.source !== "sample") {
          void offlineDb.touchLastPlayed(record.entryId, record.lastPlayedAtMs);
        }
      }
      if (initialized) {
        notify();
      }
    });
    initialized = true;
  }

  function createManagedEntry(input: {
    entryId?: string;
    episode: Episode;
    source: EpisodeSourceKind;
    usedFallback: boolean;
    requestedOptions?: SessionRequestedOptions;
    studioStyle?: StudioStyleConfig;
    createdAtMs?: number;
    lastPlayedAtMs?: number | null;
    compiledDurationMs?: number | null;
    savedOffline?: boolean;
    controller?: EpisodeBatchCompilerController;
    isHydratedStub?: boolean;
  }): InternalEntry {
    sequence += 1;
    const createdAtMs = input.createdAtMs ?? now();
    const entryId =
      input.entryId ??
      (offlineDb && input.source !== "sample"
        ? `kuro_ep_${createdAtMs}_${sequence}`
        : `kuro_sess_${sequence}`);
    const controller =
      input.controller ?? options.createCompiler(input.episode, input.source);

    const record: InternalEntry = {
      entryId,
      episode: input.episode,
      source: input.source,
      usedFallback: input.usedFallback,
      requestedOptions: input.requestedOptions,
      studioStyle: input.studioStyle ? cloneStudioStyleConfig(input.studioStyle) : undefined,
      createdAtMs,
      lastPlayedAtMs: input.lastPlayedAtMs ?? null,
      compiledDurationMs: input.compiledDurationMs ?? null,
      savedOffline: Boolean(input.savedOffline),
      hasInMemoryAudio: !input.isHydratedStub && Boolean(controller.getSnapshot().canPlay),
      needsAudioHydration: Boolean(input.isHydratedStub),
      snapshot: controller.getSnapshot(),
      controller,
      unsubscribe: () => {},
      disposed: false,
      persistedDurationMs: input.compiledDurationMs ?? null,
    };

    attachControllerToEntry(record, controller, Boolean(input.isHydratedStub));
    return record;
  }

  function pickInMemoryEvictionIndex(background = false): number {
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (background && entries[i].entryId === activeEntryId) continue;
      if (!entries[i].savedOffline) return i;
    }
    return background ? -1 : entries.length - 1;
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(buildStateSnapshot());
      return () => {
        listeners.delete(listener);
      };
    },
    getState: buildStateSnapshot,
    getActiveEntry() {
      const found = findInternalById(activeEntryId);
      return found ? toPublicRecord(found) : null;
    },
    getContinueListeningEntry() {
      const playable = entries.find((item) =>
        item.needsAudioHydration
          ? item.savedOffline
          : item.snapshot.canPlay || item.snapshot.hasStartedPodcast,
      );
      return playable ? toPublicRecord(playable) : null;
    },
    getEntryById(entryId) {
      const found = findInternalById(entryId);
      return found ? toPublicRecord(found) : null;
    },
    setDemoGreetingEnabled(enabled) {
      if (demoGreetingEnabled === enabled) return;
      demoGreetingEnabled = enabled;
      notify();
    },
    toggleDemoGreeting() {
      demoGreetingEnabled = !demoGreetingEnabled;
      notify();
    },
    async hydrateFromOfflineDb() {
      if (!offlineDb) return;
      const stored = await offlineDb.listEpisodes();
      if (stored.length === 0) return;
      const existingIds = new Set(entries.map((e) => e.entryId));
      const added: InternalEntry[] = [];
      for (const meta of stored) {
        if (existingIds.has(meta.entryId)) continue;
        added.push(
          createManagedEntry({
            entryId: meta.entryId,
            episode: meta.episode,
            source: meta.source,
            usedFallback: meta.usedFallback,
            requestedOptions: meta.requestedOptions,
            studioStyle: meta.studioStyle,
            createdAtMs: meta.createdAtMs,
            lastPlayedAtMs: meta.lastPlayedAtMs,
            compiledDurationMs: meta.compiledDurationMs,
            savedOffline: meta.savedOffline,
            controller: createHydratedStubController(meta),
            isHydratedStub: true,
          }),
        );
      }
      if (added.length === 0) return;
      entries = [...entries, ...added]
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, maxEntries);
      notify();
    },
    createSessionEpisode(input) {
      if (input.background && entries.length >= maxEntries && pickInMemoryEvictionIndex(true) < 0) {
        throw new Error("No space for another background episode.");
      }
      if (!input.background) pauseAllExcept(null);
      // A later part is a script until opened, just like a restored entry without saved audio.
      const deferred = input.background ? createHydratedStubController({
        episode: input.episode, source: input.source, savedOffline: false, compiledDurationMs: null,
      }) : undefined;
      const record = createManagedEntry({
        episode: input.episode,
        source: input.source,
        usedFallback: Boolean(input.usedFallback),
        controller: deferred,
        isHydratedStub: input.background,
        requestedOptions: input.requestedOptions,
        studioStyle: input.studioStyle,
      });

      while (entries.length >= maxEntries) {
        const victimIdx = pickInMemoryEvictionIndex(input.background);
        const [victim] = entries.splice(victimIdx, 1);
        if (victim) {
          evictedCount += 1;
          if (activeEntryId === victim.entryId) activeEntryId = null;
          disposeEntryOnce(victim);
        }
      }

      entries = [record, ...entries];
      if (!input.background) activeEntryId = record.entryId;
      if (offlineDb) {
        const meta = toMetadata(record);
        if (meta) void offlineDb.saveMetadata(meta, input.background ? activeEntryId : null);
      }
      if (!input.background) record.controller.startCompilation();
      notify();
      return toPublicRecord(record);
    },
    openSamplePreview(sampleEpisode, studioStyle) {
      pauseAllExcept(null);
      if (sampleEntry) {
        disposeEntryOnce(sampleEntry);
        sampleEntry = null;
      }
      const record = createManagedEntry({
        episode: sampleEpisode,
        source: "sample",
        usedFallback: false,
        studioStyle,
      });
      sampleEntry = record;
      activeEntryId = record.entryId;
      record.controller.startCompilation();
      notify();
      return toPublicRecord(record);
    },
    openEpisode(entryId, opts) {
      const target = findInternalById(entryId);
      if (!target || target.disposed) return null;
      // Saved audio must go through the asynchronous offline store hydration path.
      if (target.needsAudioHydration && target.savedOffline) return null;
      pauseAllExcept(target.entryId);
      activeEntryId = target.entryId;
      target.lastPlayedAtMs = now();
      if (offlineDb && target.source !== "sample") {
        void offlineDb.touchLastPlayed(target.entryId, target.lastPlayedAtMs);
      }
      if (target.needsAudioHydration) {
        const controller = options.createCompiler(target.episode, target.source);
        target.unsubscribe();
        target.controller.dispose();
        attachControllerToEntry(target, controller, false);
        controller.startCompilation();
        notify();
        return toPublicRecord(target);
      }
      const mode = opts?.mode ?? "continue";
      if (mode === "replay") {
        target.controller.replay();
      } else if (!target.snapshot.hasStartedPodcast && target.snapshot.canPlay) {
        target.controller.startPodcast();
      } else if (target.snapshot.playbackStatus === "complete") {
        target.controller.replay();
      }
      notify();
      return toPublicRecord(target);
    },
    async openEpisodeAsync(entryId, opts) {
      const target = findInternalById(entryId);
      if (!target || target.disposed) return null;

      if (!target.needsAudioHydration) {
        return this.openEpisode(entryId, opts);
      }

      if (target.savedOffline && offlineDb && options.createOfflineCompiler) {
        const bundle = await offlineDb.getOfflineBundle(entryId);
        if (!bundle || target.disposed) {
          if (target && !bundle && offlineDb) {
            target.savedOffline = false;
            void offlineDb.removeOfflineAudio(entryId);
            notify();
          }
          return null;
        }
        pauseAllExcept(target.entryId);
        target.unsubscribe();
        target.controller.dispose();
        const offlineController = options.createOfflineCompiler(
          target.episode,
          bundle,
          target.source === "sample" ? "generated" : target.source,
        );
        attachControllerToEntry(target, offlineController, false);
        target.hasInMemoryAudio = true;
        activeEntryId = target.entryId;
        target.lastPlayedAtMs = now();
        void offlineDb.touchLastPlayed(target.entryId, target.lastPlayedAtMs);
        if (opts?.mode === "replay") {
          target.controller.replay();
        } else {
          target.controller.startPodcast();
        }
        notify();
        return toPublicRecord(target);
      }

      if (opts?.isOnline === false) {
        return null;
      }

      return this.openEpisode(entryId, opts);
    },
    async saveEpisodeOffline(entryId) {
      if (!offlineDb) {
        return { ok: false, error: "Offline storage is unavailable." };
      }
      const target = findInternalById(entryId);
      if (!target || target.disposed || target.source === "sample") {
        return { ok: false, error: "Only compiled generated episodes can be saved offline." };
      }
      const wavBlob = target.controller.getFullWavBlob();
      const snap = target.snapshot;
      if (!wavBlob || !snap.canDownloadAudio || snap.timeline.length === 0) {
        return { ok: false, error: "Wait until audio compilation finishes before saving offline." };
      }
      const meta = toMetadata(target);
      if (!meta) {
        return { ok: false, error: "Sample preview cannot be saved offline." };
      }
      const compiledDurationMs =
        snap.fullDurationMs && snap.fullDurationMs > 0
          ? snap.fullDurationMs
          : snap.compiledDurationMs;
      const result = await offlineDb.saveOfflineBundle(
        entryId,
        {
          wavBlob,
          timeline: snap.timeline,
          compiledDurationMs,
        },
        {
          ...meta,
          compiledDurationMs,
          savedOffline: true,
        },
      );
      if (!result.ok) {
        return result;
      }
      target.savedOffline = true;
      target.compiledDurationMs = compiledDurationMs;
      notify();
      return { ok: true };
    },
    async removeOfflineCopy(entryId) {
      if (!offlineDb) {
        return { ok: false, error: "Offline storage is unavailable." };
      }
      const target = findInternalById(entryId);
      const res = await offlineDb.removeOfflineAudio(entryId);
      if (!res.ok) return res;
      if (target && !target.disposed) {
        target.savedOffline = false;
        if (target.needsAudioHydration) {
          const meta = toMetadata(target);
          if (meta) {
            target.unsubscribe();
            target.controller.dispose();
            attachControllerToEntry(target, createHydratedStubController(meta), true);
          }
        }
        notify();
      }
      return { ok: true };
    },
    pauseActivePlayback() {
      const current = findInternalById(activeEntryId);
      if (current && current.snapshot.playbackStatus === "playing") {
        current.controller.pause();
      }
    },
    cancelActiveUnstartedEpisode(entryId) {
      const idx = entries.findIndex((item) => item.entryId === entryId);
      if (idx >= 0) {
        const [removed] = entries.splice(idx, 1);
        removed.controller.cancel();
        disposeEntryOnce(removed);
      }
      if (offlineDb) {
        void offlineDb.deleteEpisode(entryId);
      }
      if (activeEntryId === entryId) {
        activeEntryId = null;
      }
      notify();
    },
    removeSessionEpisode(entryId) {
      const idx = entries.findIndex((item) => item.entryId === entryId);
      if (idx < 0) return false;
      const [removed] = entries.splice(idx, 1);
      if (offlineDb) {
        void offlineDb.deleteEpisode(entryId);
      }
      if (activeEntryId === entryId) {
        activeEntryId = null;
      }
      disposeEntryOnce(removed);
      notify();
      return true;
    },
    disposeAll() {
      const allEntries = [...entries];
      entries = [];
      if (sampleEntry) {
        allEntries.push(sampleEntry);
        sampleEntry = null;
      }
      activeEntryId = null;
      for (const entry of allEntries) {
        disposeEntryOnce(entry);
      }
      listeners.clear();
    },
  };
}
