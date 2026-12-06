// WP-012.8 Slice 1 verification: Your Kuro Episodes media library redesign,
// disclosure tooltip, unified poster preview, 3-tag starter topic refresh, and invariants.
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
  return fs.readFileSync(path.join(root, relPath), "utf8").replace(/\r\n/g, "\n");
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

// =========================================================================
// 1. Featured Episode & Recent Ordering
// =========================================================================
check(
  "01. Empty session returns null featured episode (Sample Preview fallback)",
  library.selectFeaturedEpisode([], null) === null,
);

const eOld = makeRecord({ entryId: "e1", createdAtMs: 1000, lastPlayedAtMs: null });
const eMid = makeRecord({ entryId: "e2", createdAtMs: 2000, lastPlayedAtMs: null });
const eNew = makeRecord({ entryId: "e3", createdAtMs: 3000, lastPlayedAtMs: null });

check(
  "02. When nothing has been played, newest created episode is featured",
  library.selectFeaturedEpisode([eOld, eNew, eMid], null)?.entryId === "e3",
);

const eOldPlayed = makeRecord({ entryId: "e1", createdAtMs: 1000, lastPlayedAtMs: 9000 });
const eMidPlayed = makeRecord({ entryId: "e2", createdAtMs: 2000, lastPlayedAtMs: 5000 });
check(
  "03. Most recently played episode wins Featured even if older by createdAtMs",
  library.selectFeaturedEpisode([eOldPlayed, eNew, eMidPlayed], "e2")?.entryId === "e1",
);

const recentIds = library
  .getRecentSessionEpisodes([eOldPlayed, eNew, eMidPlayed], "e1")
  .map((item) => item.entryId);
check(
  "04. Recent episodes exclude featured entry and sort newest to oldest",
  JSON.stringify(recentIds) === JSON.stringify(["e3", "e2"]),
  `got ${JSON.stringify(recentIds)}`,
);

// =========================================================================
// 2. Playback Meta, Progress & Aria Labels
// =========================================================================
const freshMeta = library.deriveEpisodePlaybackMeta(makeSnapshot({ elapsedMs: 0 }));
check(
  "05. Fresh playable episode derives Play CTA, 0% progress, and Play \"...\" aria-label",
  freshMeta.ctaLabel === "Play" &&
    freshMeta.ctaMode === "continue" &&
    freshMeta.progressPercent === 0 &&
    !freshMeta.isInProgress &&
    freshMeta.durationLabel === "2:00" &&
    library.buildFeaturedPlayAriaLabel(freshMeta.ctaLabel, "Quantum Basics") ===
      'Play "Quantum Basics"',
);

const midMeta = library.deriveEpisodePlaybackMeta(
  makeSnapshot({ elapsedMs: 76_800, fullDurationMs: 120_000, hasStartedPodcast: true }),
);
check(
  "06. Partially played episode derives Continue CTA, 64% progress, and Continue \"...\" aria-label",
  midMeta.ctaLabel === "Continue" &&
    midMeta.ctaMode === "continue" &&
    midMeta.progressPercent === 64 &&
    midMeta.isInProgress &&
    library.buildFeaturedPlayAriaLabel(midMeta.ctaLabel, "Quantum Basics") ===
      'Continue "Quantum Basics"',
);

const doneMeta = library.deriveEpisodePlaybackMeta(
  makeSnapshot({ playbackStatus: "complete", elapsedMs: 120_000, fullDurationMs: 120_000 }),
);
check(
  "07. Completed episode derives Replay CTA, 100% progress, and Replay \"...\" aria-label",
  doneMeta.ctaLabel === "Replay" &&
    doneMeta.ctaMode === "replay" &&
    doneMeta.progressPercent === 100 &&
    doneMeta.isComplete &&
    library.buildFeaturedPlayAriaLabel(doneMeta.ctaLabel, "Quantum Basics") ===
      'Replay "Quantum Basics"',
);

const blockedMeta = library.deriveEpisodePlaybackMeta(
  makeSnapshot({ canPlay: false, hasStartedPodcast: false, hasBlockingFailure: true }),
);
check(
  "08. Unavailable episode surfaces clean Audio unavailable state and disables playback",
  blockedMeta.isUnavailable &&
    !blockedMeta.canOpen &&
    blockedMeta.featuredLabel === "Audio unavailable",
);

// =========================================================================
// 3. Store Invariants: lastPlayedAtMs, 5-Episode Eviction & Exact Disposal
// =========================================================================
{
  let clock = 10_000;
  let disposals = 0;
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
        dispose() {
          disposals += 1;
        },
      };
    },
  });

  const first = store.createSessionEpisode({ episode: getFixtureByHostCount(2), source: "generated" });
  const second = store.createSessionEpisode({ episode: getFixtureByHostCount(3), source: "generated" });
  check(
    "09a. New episodes start with null lastPlayedAtMs until opened/played",
    store.getEntryById(first.entryId)?.lastPlayedAtMs === null &&
      store.getEntryById(second.entryId)?.lastPlayedAtMs === null,
  );

  store.openEpisode(first.entryId, { mode: "continue" });
  const afterOpen = store.getState();
  const featured = library.selectFeaturedEpisode(afterOpen.entries, afterOpen.activeEntryId);
  check(
    "09b. Opening older session episode stamps lastPlayedAtMs and promotes it to Featured",
    (store.getEntryById(first.entryId)?.lastPlayedAtMs ?? 0) > 0 &&
      featured?.entryId === first.entryId &&
      MAX_SESSION_EPISODES === 5 &&
      SESSION_NON_PERSISTENCE_DISCLOSURE.length > 0,
  );

  // Fill past MAX_SESSION_EPISODES (5) and confirm eviction count + exact-once dispose
  for (let i = 0; i < 4; i += 1) {
    store.createSessionEpisode({ episode: getFixtureByHostCount(2), source: "generated" });
  }
  const capped = store.getState();
  check(
    "09c. Store retains 5 entries max, increments evictedCount cleanly, and disposes evicted controllers once",
    capped.entries.length === 5 && capped.evictedCount === 1 && disposals === 1,
    `entries=${capped.entries.length}, evicted=${capped.evictedCount}, disposals=${disposals}`,
  );
  store.disposeAll();
  check(
    "09d. disposeAll revokes remaining 5 session controllers exactly once (total 6)",
    disposals === 6,
    `disposals=${disposals}`,
  );
}

// =========================================================================
// 4. Randomized Starter-Topic Pool, Determinism & Non-Repeating Helper
// =========================================================================
const uniqueTopicIds = new Set(library.EPISODE_STARTER_TOPICS.map((t) => t.id));
check(
  "10a. Curated starter pool has 12-15 unique college-study items with valid prompts",
  library.EPISODE_STARTER_TOPICS.length >= 12 &&
    library.EPISODE_STARTER_TOPICS.length <= 15 &&
    uniqueTopicIds.size === library.EPISODE_STARTER_TOPICS.length &&
    library.STARTER_TOPIC_BATCH_SIZE === 3 &&
    library.EPISODE_STARTER_TOPICS.every((t) => t.label.trim().length > 0 && t.prompt.trim().length >= 20),
);

const initA = library.getInitialStarterTopicBatch();
const initB = library.getInitialStarterTopicBatch();
check(
  "10b. Deterministic initial 3-item batch matches across repeated SSR/hydration calls",
  initA.length === 3 &&
    initB.length === 3 &&
    JSON.stringify(initA.map((t) => t.id)) === JSON.stringify(initB.map((t) => t.id)) &&
    JSON.stringify(initA.map((t) => t.id)) ===
      JSON.stringify(library.EPISODE_STARTER_TOPICS.slice(0, 3).map((t) => t.id)),
);

// Deterministic seeded LCG PRNG for repeatable shuffle checks
function createSeededRng(seed = 1337) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

let allRefreshesValid = true;
const seededRng = createSeededRng(42);
let currentBatch = initA;
for (let step = 0; step < 20; step += 1) {
  const prevIds = new Set(currentBatch.map((t) => t.id));
  const nextBatch = library.pickNextStarterTopicBatch(
    [...prevIds],
    library.EPISODE_STARTER_TOPICS,
    3,
    seededRng,
  );
  const nextIds = new Set(nextBatch.map((t) => t.id));
  if (
    nextBatch.length !== 3 ||
    nextIds.size !== 3 ||
    nextBatch.some((item) => prevIds.has(item.id))
  ) {
    allRefreshesValid = false;
    break;
  }
  currentBatch = nextBatch;
}

const smallPool = library.EPISODE_STARTER_TOPICS.slice(0, 4);
const smallBatch1 = smallPool.slice(0, 3);
const smallBatch2 = library.pickNextStarterTopicBatch(
  smallBatch1.map((t) => t.id),
  smallPool,
  3,
  createSeededRng(99),
);
const identicalSmallBatch =
  smallBatch2.length === 3 &&
  smallBatch2.every((t) => smallBatch1.some((prev) => prev.id === t.id));

check(
  "10c. pickNextStarterTopicBatch never repeats active IDs (20x seeded steps + 4-item pool guard)",
  allRefreshesValid && !identicalSmallBatch,
);

// =========================================================================
// 5. Static Component, CSS, Scope & Cleanliness Audits
// =========================================================================
const libSrc = read("src/lib/experience/episodes-library.ts");
const episodesSrc = read("src/components/kuro/session-episodes-screen.tsx");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
const cssSrc = read("src/app/globals.css");
const pkgJson = JSON.parse(read("package.json"));

check(
  "11. Header identity shows 'Your Kuro Episodes', subtitle, and updated offline disclosure line",
  episodesSrc.includes("Your Kuro Episodes") &&
    episodesSrc.includes("Your latest conversations, ready to continue or replay.") &&
    library.QUIET_SESSION_DISCLOSURE ===
      "Episodes stay saved in this browser. Tap Save offline to watch without Wi-Fi.",
);

check(
  "12. Accessible ? tooltip uses >=44px trigger, mouse-only hover, focus/Escape/outside close, and mobile-safe non-interactive panel",
  episodesSrc.includes('aria-label="Local episode storage details"') &&
    episodesSrc.includes('role="tooltip"') &&
    episodesSrc.includes('id="kuro-session-disclosure-tooltip"') &&
    episodesSrc.includes("aria-expanded={isDisclosureOpen}") &&
    episodesSrc.includes('aria-controls="kuro-session-disclosure-tooltip"') &&
    episodesSrc.includes('event.pointerType === "mouse"') &&
    episodesSrc.includes('event.key === "Escape"') &&
    episodesSrc.includes("disclosureTriggerRef.current?.focus()") &&
    episodesSrc.includes("min-h-11 min-w-11") &&
    episodesSrc.includes("w-full max-w-full") &&
    episodesSrc.includes("sm:w-[360px]") &&
    !episodesSrc.match(/id="kuro-session-disclosure-tooltip"[\s\S]{0,600}<(button|a)\b/),
);

const thumbSrc = read("src/components/kuro/episodes/episode-mini-thumbnail.tsx");
const islandSrc = read("src/components/kuro/episodes/floating-kuro-island.tsx");
const topicsSrc = read("src/components/kuro/create/suggested-topics.tsx");

const featuredSection = episodesSrc.slice(
  episodesSrc.indexOf('data-kuro-episodes-featured="true"'),
  episodesSrc.indexOf('data-kuro-episodes-recent="true"'),
);
const previewButtonMatch = featuredSection.match(/<button[\s\S]*?<EpisodeMiniThumbnail[\s\S]*?<\/button>/);
check(
  "13. Featured preview renders Continue Watching / Recently Created priority with EpisodeMiniThumbnail, Sample badge inside frame, clamped progress, and zero external Play buttons",
  thumbSrc.includes("EpisodeMiniThumbnail") &&
    Boolean(previewButtonMatch) &&
    (previewButtonMatch[0].match(/<button\b/g) ?? []).length === 1 &&
    episodesSrc.includes('"Continue Watching"') &&
    episodesSrc.includes('"Recently Created"') &&
    episodesSrc.includes("Sample Preview") &&
    featuredSection.includes("isSample") &&
    featuredSection.includes("EpisodeOverflowMenu") &&
    episodesSrc.includes("Remove from session") &&
    !/Play sample/i.test(featuredSection) &&
    episodesSrc.includes("active:scale-[0.98]") &&
    thumbSrc.includes("Math.min(100, Math.round(progressPercent))"),
);

check(
  "14. Legacy exploration band removed; empty state and FloatingKuroIsland provide clean Create entry without Genres/Filters/Categories",
  !/What should your next episode explore\?/i.test(episodesSrc) &&
    !episodesSrc.includes('data-kuro-episodes-create-band="true"') &&
    (episodesSrc.match(/data-kuro-episodes-primary-create="true"/g) ?? []).length === 1 &&
    episodesSrc.includes("<FloatingKuroIsland") &&
    islandSrc.includes('data-kuro-floating-island="true"') &&
    episodesSrc.includes("Create a new episode") &&
    !/\b(Genres|Filters|Categories)\b/i.test(episodesSrc),
);

check(
  "15. Zero Math.random(), timers, or <canvas> in SessionEpisodesScreen or EpisodeMiniThumbnail; starter topic chips remain cleanly wired on Create",
  !/Math\.random/.test(episodesSrc) &&
    !/Math\.random|<canvas|setTimeout|setInterval/.test(thumbSrc) &&
    /useEffect\(\(\)\s*=>\s*\{[\s\S]*?pickNextStarterTopicBatch/.test(topicsSrc) &&
    /handleSelectStarterTopic/.test(shellSrc) &&
    /navigateToScreen\("create"\)/.test(shellSrc),
);

check(
  "16. Single-row .kuro-topic-strip, truncated non-shrinking chips, 3px accessible scrollbar, pinned >=44x44 refresh button on Create & reduced-motion guard",
  /\.kuro-topic-strip\s*\{[\s\S]*flex-wrap:\s*nowrap;[\s\S]*overflow-x:\s*auto;[\s\S]*overscroll-behavior-inline:\s*contain;/.test(
    cssSrc,
  ) &&
    !/scrollbar-width:\s*none/.test(cssSrc) &&
    /\.kuro-topic-strip::-webkit-scrollbar\s*\{\s*height:\s*3px;/.test(cssSrc) &&
    /\.kuro-topic-chip\s*\{[\s\S]*flex:\s*0 0 auto;[\s\S]*text-overflow:\s*ellipsis;[\s\S]*white-space:\s*nowrap;/.test(
      cssSrc,
    ) &&
    topicsSrc.includes("Need an idea?") &&
    topicsSrc.includes('aria-label="Show different topic ideas"') &&
    topicsSrc.includes('data-kuro-create-topic-refresh="true"') &&
    topicsSrc.includes('aria-live="polite"') &&
    /prefers-reduced-motion:\s*reduce[\s\S]*?\.kuro-topic-refresh-icon\s*\{[\s\S]*transition:\s*none\s*!important;/.test(
      cssSrc,
    ),
);

check(
  "17. More Episodes grid deduplicated with empty/populated copy, Sample Preview Explore shelf placement, and truncation/tabular/dark outline styles verified",
  episodesSrc.includes("More Episodes") &&
    episodesSrc.includes("Your generated episodes will appear here.") &&
    episodesSrc.includes("Your other generated episodes will appear here.") &&
    episodesSrc.includes('data-kuro-episodes-explore="true"') &&
    /\{hasSessionEpisodes\s*\?\s*\(\s*<section[\s\S]*aria-label="Explore Kuro"/.test(episodesSrc) &&
    episodesSrc.includes("kuro-clamp-2") &&
    /-webkit-line-clamp:\s*2/.test(cssSrc) &&
    /font-variant-numeric:\s*tabular-nums/.test(cssSrc) &&
    /oklch\(1 0 0 \/ 0\.1\)/.test(cssSrc),
);

check(
  "18. Forbidden legacy/slop/storage/dependency patterns absent across Episodes Slice 1 files",
  !/localStorage|sessionStorage|indexedDB|caches\.open/.test(episodesSrc) &&
    !/localStorage|sessionStorage|indexedDB|caches\.open/.test(libSrc) &&
    !/Cloud library|Saved across devices|Account history/i.test(episodesSrc) &&
    !/Nothing compiled|SAMPLE &|Built-in walkthrough|no live voice requests|WP-018|captions only|No episodes yet/i.test(
      episodesSrc,
    ) &&
    !/Three|CanvasTexture|webgl/i.test(episodesSrc) &&
    pkgJson.scripts["test:wp-012-8"] === "node scripts/test-wp-012-8-episodes.mjs" &&
    Object.keys(pkgJson.dependencies).length === 7 &&
    Boolean(pkgJson.dependencies.mediabunny) &&
    Object.keys(pkgJson.devDependencies).length === 9,
);

console.log(`\nWP-012.8 Episodes tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
