// WP-012.8 Slice 1 verification: Episodes media library selectors, store lastPlayedAtMs,
// progress/CTA derivation, starter topic routing, and unslop / acceptance criteria checks.
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS: ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) rel = path.join("src", specifier.slice(2));
  else if (specifier.startsWith("@contracts/"))
    rel = path.join("contracts", specifier.slice("@contracts/".length));
  else if (specifier.startsWith("@fixtures/"))
    rel = path.join("fixtures", specifier.slice("@fixtures/".length));
  if (!rel) return null;
  for (const candidate of [rel, `${rel}.ts`, `${rel}.tsx`, path.join(rel, "index.ts")]) {
    const abs = path.join(root, candidate);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return pathToFileURL(abs).href;
  }
  return null;
}

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    const mapped = resolveAliasTarget(specifier);
    if (mapped) return { url: mapped, shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".json")) {
      return { format: "json", shortCircuit: true, source: fs.readFileSync(new URL(url), "utf8") };
    }
    return nextLoad(url, context);
  },
});

const library = await import("@/lib/experience/episodes-library");
const {
  createSessionEpisodeStore,
  MAX_SESSION_EPISODES,
  SESSION_NON_PERSISTENCE_DISCLOSURE,
} = await import("@/lib/experience/session-episode-store");
const { getFixtureByHostCount } = await import("@/lib/episode/fixtures");

function makeSnapshot(overrides = {}) {
  return {
    sessionId: 1,
    episodeId: "ep_1",
    source: "generated",
    isSamplePreview: false,
    compilationState: "complete",
    playbackStatus: "idle",
    isAutoplayBlocked: false,
    hasStartedPodcast: false,
    canPlay: true,
    canScrub: true,
    canDownloadAudio: true,
    isConfigBlocked: false,
    isBufferingAtBoundary: false,
    bufferingTurnRange: null,
    boundaryFailedBatchIndex: null,
    providerFallbackActivated: false,
    effectiveConcurrency: 4,
    activeRequests: 0,
    peakConcurrentRequests: 4,
    ttsRequestCount: 0,
    replayCount: 0,
    activeBatchIndex: 0,
    totalBatches: 2,
    completedTurns: 8,
    totalTurns: 8,
    openingBatchReadyCount: 4,
    openingBatchTotalCount: 4,
    failedTurnIds: [],
    failureMessage: null,
    hasRetryableFailure: false,
    hasBlockingFailure: false,
    compiledDurationMs: 120_000,
    fullDurationMs: 120_000,
    elapsedMs: 0,
    playableRangeMs: 120_000,
    activeSegmentIndex: 0,
    activeSegment: undefined,
    previousSegment: null,
    activeSpeakerId: "host_maya",
    activeHost: undefined,
    previousHost: undefined,
    isSpeaking: false,
    isInPadding: false,
    reactionHostId: null,
    downloadFilename: "kuro-episode.wav",
    fullAudioUrl: "blob:fake",
    turns: [],
    batches: [],
    timeline: [],
    hostIdentities: {},
    objectUrlCount: 1,
    ...overrides,
  };
}

function makeRecord({ entryId, createdAtMs, lastPlayedAtMs = null, snapshot = makeSnapshot() }) {
  return {
    entryId,
    episode: getFixtureByHostCount(2),
    source: "generated",
    usedFallback: false,
    createdAtMs,
    lastPlayedAtMs,
    snapshot,
    controller: {},
  };
}

// 1-4. Featured episode & newest-first recent ordering
check(
  "1. Empty session returns null featured episode (Sample Preview fallback)",
  library.selectFeaturedEpisode([], null) === null,
);

const eOld = makeRecord({ entryId: "e1", createdAtMs: 1000, lastPlayedAtMs: null });
const eMid = makeRecord({ entryId: "e2", createdAtMs: 2000, lastPlayedAtMs: null });
const eNew = makeRecord({ entryId: "e3", createdAtMs: 3000, lastPlayedAtMs: null });

check(
  "2. When nothing has been played, newest created episode is featured",
  library.selectFeaturedEpisode([eOld, eNew, eMid], null)?.entryId === "e3",
);

const eOldPlayed = makeRecord({ entryId: "e1", createdAtMs: 1000, lastPlayedAtMs: 9000 });
const eMidPlayed = makeRecord({ entryId: "e2", createdAtMs: 2000, lastPlayedAtMs: 5000 });
check(
  "3. Most recently played episode wins Featured even if older by createdAtMs",
  library.selectFeaturedEpisode([eOldPlayed, eNew, eMidPlayed], "e2")?.entryId === "e1",
);

const recentIds = library
  .getRecentSessionEpisodes([eOldPlayed, eNew, eMidPlayed], "e1")
  .map((item) => item.entryId);
check(
  "4. Recent episodes exclude featured entry and sort newest to oldest",
  JSON.stringify(recentIds) === JSON.stringify(["e3", "e2"]),
  `got ${JSON.stringify(recentIds)}`,
);

// 5-8. Progress & CTA derivation
const freshMeta = library.deriveEpisodePlaybackMeta(makeSnapshot({ elapsedMs: 0 }));
check(
  "5. Fresh playable episode derives Play CTA and 0% progress",
  freshMeta.ctaLabel === "Play" &&
    freshMeta.ctaMode === "continue" &&
    freshMeta.progressPercent === 0 &&
    !freshMeta.isInProgress &&
    freshMeta.durationLabel === "2:00",
);

const midMeta = library.deriveEpisodePlaybackMeta(
  makeSnapshot({ elapsedMs: 76_800, fullDurationMs: 120_000, hasStartedPodcast: true }),
);
check(
  "6. Partially played episode derives Continue CTA, 64% progress, and Continue listening label",
  midMeta.ctaLabel === "Continue" &&
    midMeta.ctaMode === "continue" &&
    midMeta.progressPercent === 64 &&
    midMeta.isInProgress &&
    midMeta.featuredLabel === "Continue listening",
);

const doneMeta = library.deriveEpisodePlaybackMeta(
  makeSnapshot({ playbackStatus: "complete", elapsedMs: 120_000, fullDurationMs: 120_000 }),
);
check(
  "7. Completed episode derives Replay CTA and 100% progress",
  doneMeta.ctaLabel === "Replay" &&
    doneMeta.ctaMode === "replay" &&
    doneMeta.progressPercent === 100 &&
    doneMeta.isComplete,
);

const blockedMeta = library.deriveEpisodePlaybackMeta(
  makeSnapshot({ canPlay: false, hasStartedPodcast: false, hasBlockingFailure: true }),
);
check(
  "8. Unavailable episode surfaces clean Audio unavailable state and disables playback",
  blockedMeta.isUnavailable && !blockedMeta.canOpen && blockedMeta.featuredLabel === "Audio unavailable",
);

// 9. Store tracks lastPlayedAtMs on openEpisode without breaking disclosure constants
{
  let clock = 10_000;
  const store = createSessionEpisodeStore({
    now: () => {
      clock += 1000;
      return clock;
    },
    createCompiler: () => {
      let snap = makeSnapshot();
      const listeners = new Set();
      return {
        subscribe(fn) {
          listeners.add(fn);
          fn(snap);
          return () => listeners.delete(fn);
        },
        getSnapshot: () => snap,
        startCompilation() {},
        startPodcast() {
          snap = { ...snap, hasStartedPodcast: true, playbackStatus: "playing" };
          listeners.forEach((fn) => fn(snap));
        },
        pause() {},
        resume() {},
        replay() {
          snap = { ...snap, hasStartedPodcast: true, playbackStatus: "playing" };
          listeners.forEach((fn) => fn(snap));
        },
        seekTo() {},
        retryFailedTurns() {},
        syncClock() {},
        getCompiledWavBlob: () => null,
        cancel() {},
        dispose() {},
      };
    },
  });

  const first = store.createSessionEpisode({ episode: getFixtureByHostCount(2), source: "generated" });
  const second = store.createSessionEpisode({ episode: getFixtureByHostCount(3), source: "generated" });
  check(
    "9a. New episodes start with null lastPlayedAtMs until opened/played",
    store.getEntryById(first.entryId)?.lastPlayedAtMs === null &&
      store.getEntryById(second.entryId)?.lastPlayedAtMs === null,
  );

  store.openEpisode(first.entryId, { mode: "continue" });
  const afterOpen = store.getState();
  const featured = library.selectFeaturedEpisode(afterOpen.entries, afterOpen.activeEntryId);
  check(
    "9b. Opening older session episode stamps lastPlayedAtMs and promotes it to Featured",
    (store.getEntryById(first.entryId)?.lastPlayedAtMs ?? 0) > 0 &&
      featured?.entryId === first.entryId &&
      MAX_SESSION_EPISODES === 5 &&
      SESSION_NON_PERSISTENCE_DISCLOSURE.length > 0,
  );
  store.disposeAll();
}

// 10-14. Static UI/UX & Acceptance Criteria checks
const episodesSrc = read("src/components/kuro/session-episodes-screen.tsx");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
const cssSrc = read("src/app/globals.css");

check(
  "10. Starter topics include non-empty labels & prompts routed into Create without auto-submit",
  library.EPISODE_STARTER_TOPICS.length >= 6 &&
    library.EPISODE_STARTER_TOPICS.every((t) => t.label.trim().length > 0 && t.prompt.trim().length >= 20) &&
    /onSelectStarterTopic/.test(episodesSrc) &&
    /handleSelectStarterTopic/.test(shellSrc) &&
    /navigateToScreen\("create"\)/.test(shellSrc),
);

check(
  "11. Exactly one dominant Create CTA on Episodes screen (no duplicate header Create button)",
  (episodesSrc.match(/data-kuro-episodes-primary-create="true"/g) ?? []).length === 1 &&
    !/\+ Create episode/.test(episodesSrc),
);

check(
  "12. Forbidden technical/slop copy removed from Episodes screen",
  !/Nothing compiled/i.test(episodesSrc) &&
    !/SAMPLE &amp; BACKUP/i.test(episodesSrc) &&
    !/SAMPLE & BACKUP/i.test(episodesSrc) &&
    !/Built-in walkthrough/i.test(episodesSrc) &&
    !/no live voice requests/i.test(episodesSrc) &&
    !/WP-018/i.test(episodesSrc) &&
    !/captions only/i.test(episodesSrc) &&
    !/No episodes yet/i.test(episodesSrc),
);

check(
  "13. Two-line CSS truncation, tabular numbers, pure dark-mode cover outline, and responsive grid (1 col mobile -> 2 sm -> 3 lg)",
  /kuro-clamp-2/.test(episodesSrc) &&
    /-webkit-line-clamp:\s*2/.test(cssSrc) &&
    /font-variant-numeric:\s*tabular-nums/.test(cssSrc) &&
    /oklch\(1 0 0 \/ 0\.1\)/.test(cssSrc) &&
    /grid-cols-1[^"]*sm:grid-cols-2[^"]*lg:grid-cols-3/.test(episodesSrc),
);

check(
  "14. No browser persistence introduced in episodes-library or session-episodes-screen",
  !/localStorage|sessionStorage|indexedDB/.test(episodesSrc) &&
    !/localStorage|sessionStorage|indexedDB/.test(read("src/lib/experience/episodes-library.ts")),
);

console.log(`\nWP-012.8 Episodes tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
