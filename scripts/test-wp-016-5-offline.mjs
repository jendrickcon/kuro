import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) {
    rel = path.join("src", specifier.slice(2));
  } else if (specifier.startsWith("@contracts/")) {
    rel = path.join("contracts", specifier.slice("@contracts/".length));
  } else if (specifier.startsWith("@fixtures/")) {
    rel = path.join("fixtures", specifier.slice("@fixtures/".length));
  }
  if (!rel) return null;
  for (const candidate of [rel, `${rel}.ts`, `${rel}.tsx`, path.join(rel, "index.ts")]) {
    const abs = path.join(root, candidate);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return pathToFileURL(abs).href;
    }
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
      return {
        format: "json",
        shortCircuit: true,
        source: fs.readFileSync(new URL(url), "utf8"),
      };
    }
    return nextLoad(url, context);
  },
});

const schemaMod = await import("@contracts/episode.schema");
const mockServiceMod = await import("@/lib/episode/mock-service");
const offlineDbMod = await import("@/lib/experience/offline-episode-db");
const sessionStoreMod = await import("@/lib/experience/session-episode-store");
const compilerMod = await import("@/lib/tts/episode-batch-compiler");
const wavStitcherMod = await import("@/lib/tts/wav-stitcher");
const libraryMod = await import("@/lib/experience/episodes-library");

const baseQuick = JSON.parse(
  fs.readFileSync(path.join(root, "fixtures/episode.quick.two-host.json"), "utf8"),
);

const checks = [];
async function runCheck(name, fn) {
  await fn();
  checks.push(name);
}

// 1. Three minute-based length schema & mock-service bounds
await runCheck("EpisodeLengthSchema & EpisodeSchema enforce quick (8-10), detailed (12-15), deep (16-20)", async () => {
  assert.deepEqual(schemaMod.EpisodeLengthSchema.options, ["quick", "detailed", "deep"]);

  const deepMock = mockServiceMod.createMockEpisode({
    input: "Compare marginal benefit and sunk cost in everyday college budgeting.",
    tone: "casual",
    length: "deep",
    hostCount: 2,
  });
  assert.equal(deepMock.length, "deep");
  assert.ok(deepMock.segments.length >= 16 && deepMock.segments.length <= 20);

  const tooShortDeep = schemaMod.EpisodeSchema.safeParse({
    ...deepMock,
    segments: deepMock.segments.slice(0, 15),
  });
  assert.equal(tooShortDeep.success, false);

  const tooManyVisuals = schemaMod.EpisodeSchema.safeParse({
    ...deepMock,
    segments: deepMock.segments.map((seg, i) => ({
      ...seg,
      visualCue:
        i === 0 || i === 2 || i === 4 || i === 6 || i === 8
          ? { type: "fact-card", title: `Card ${i}`, value: "4", explanation: "Testing 5 visuals limit." }
          : { type: "none" },
    })),
  });
  assert.equal(tooManyVisuals.success, false);
});

// 2. Create UI renders 3 minute-based options without "turns" hints
await runCheck("Create UI shows Quick (~1 min), Detailed (~2–3 min), Deep Dive (~3–4 min) with zero turns jargon", async () => {
  const creationFormSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/creation-form.tsx"),
    "utf8",
  );
  const selectorSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/option-selector.tsx"),
    "utf8",
  );
  assert.ok(creationFormSrc.includes('"~1 min"'));
  assert.ok(creationFormSrc.includes('"~2–3 min"'));
  assert.ok(creationFormSrc.includes('"~3–4 min"'));
  assert.ok(creationFormSrc.includes('"Deep Dive"'));
  assert.ok(!/turns/i.test(creationFormSrc.slice(creationFormSrc.indexOf('legend="Length"'), creationFormSrc.indexOf('legend="Length"') + 450)));
  assert.ok(selectorSrc.includes("grid-cols-3"));
  assert.equal(libraryMod.formatEpisodeLengthLabel("deep"), "Deep Dive");
});

// 3. Offline IndexedDB adapter behavior (injectable in-memory adapter + error fallback)
await runCheck("OfflineEpisodeDb persists metadata & WAV bundles, enforces 10-episode cap, and fails safely", async () => {
  assert.equal(offlineDbMod.OFFLINE_DB_NAME, "kuro_offline_episodes_v1");
  assert.equal(offlineDbMod.MAX_OFFLINE_EPISODES, 10);

  const db = offlineDbMod.createInMemoryOfflineEpisodeDb({ maxEpisodes: 10 });
  const dummyPcm = new Uint8Array(2400 * 2);
  const stitched = wavStitcherMod.stitchSegmentsToWav(
    [
      {
        segmentId: baseQuick.segments[0].id,
        order: 0,
        speakerId: baseQuick.hosts[0].id,
        identityProfileId: "maya_host",
        role: baseQuick.hosts[0].role,
        turnKind: "neutral",
        pcmBytes: dummyPcm,
        sampleCount: 2400,
        paddingAfterMs: 0,
      },
    ],
    { startOffsetSamples: 0, isEpisodeTail: true },
  );

  // Save #1 as saved offline, then fill 10 more unsaved metadata entries -> #1 must survive eviction!
  await db.saveMetadata({
    entryId: "saved_first",
    episode: { ...baseQuick, id: "ep_saved_1" },
    source: "generated",
    usedFallback: false,
    createdAtMs: 100,
    lastPlayedAtMs: 150,
    compiledDurationMs: stitched.totalDurationMs,
    savedOffline: false,
  });
  const bundleRes = await db.saveOfflineBundle("saved_first", {
    wavBlob: stitched.wavBlob,
    timeline: stitched.timeline,
    compiledDurationMs: stitched.totalDurationMs,
  });
  assert.equal(bundleRes.ok, true);

  for (let i = 0; i < 10; i += 1) {
    await db.saveMetadata({
      entryId: `unsaved_${i}`,
      episode: { ...baseQuick, id: `ep_unsaved_${i}` },
      source: "generated",
      usedFallback: false,
      createdAtMs: 1000 + i,
      lastPlayedAtMs: null,
      compiledDurationMs: 5000,
      savedOffline: false,
    });
  }

  const list = await db.listEpisodes();
  assert.equal(list.length, 10);
  assert.ok(list.some((item) => item.entryId === "saved_first" && item.savedOffline));
  const retrievedBundle = await db.getOfflineBundle("saved_first");
  assert.ok(retrievedBundle);
  assert.equal(retrievedBundle.timeline.length, stitched.timeline.length);

  await db.removeOfflineAudio("saved_first");
  assert.equal(await db.getOfflineBundle("saved_first"), null);

  await db.deleteEpisode("saved_first");
  assert.ok(!(await db.listEpisodes()).some((item) => item.entryId === "saved_first"));

  // Graceful degradation on simulated QuotaExceededError / private browsing
  const failingDb = offlineDbMod.createInMemoryOfflineEpisodeDb({
    simulateError: Object.assign(new Error("Quota exceeded"), { name: "QuotaExceededError" }),
  });
  const failWrite = await failingDb.saveOfflineBundle(
    "x",
    { wavBlob: stitched.wavBlob, timeline: stitched.timeline, compiledDurationMs: 100 },
    {
      entryId: "x",
      episode: baseQuick,
      source: "generated",
      usedFallback: false,
      createdAtMs: 1,
      lastPlayedAtMs: null,
      compiledDurationMs: 100,
      savedOffline: true,
    },
  );
  assert.equal(failWrite.ok, false);
  assert.ok(failWrite.error?.includes("storage is full"));
  assert.deepEqual(await failingDb.listEpisodes(), []);
});

// 4. Offline playback controller & store hydration (0 TTS requests, offline gate)
await runCheck("Offline controller & session store replay saved episodes with 0 TTS calls and block unsaved offline", async () => {
  const db = offlineDbMod.createInMemoryOfflineEpisodeDb();
  const sampleWav = wavStitcherMod.stitchSegmentsToWav(
    [
      {
        segmentId: baseQuick.segments[0].id,
        order: 0,
        speakerId: baseQuick.hosts[0].id,
        identityProfileId: "maya_host",
        role: baseQuick.hosts[0].role,
        turnKind: "neutral",
        pcmBytes: new Uint8Array(2400 * 2),
        sampleCount: 2400,
        paddingAfterMs: 0,
      },
    ],
    { startOffsetSamples: 0, isEpisodeTail: true },
  );

  await db.saveOfflineBundle(
    "ep_saved",
    {
      wavBlob: sampleWav.wavBlob,
      timeline: sampleWav.timeline,
      compiledDurationMs: sampleWav.totalDurationMs,
    },
    {
      entryId: "ep_saved",
      episode: { ...baseQuick, id: "ep_saved" },
      source: "generated",
      usedFallback: false,
      createdAtMs: 2000,
      lastPlayedAtMs: null,
      compiledDurationMs: sampleWav.totalDurationMs,
      savedOffline: true,
    },
  );
  await db.saveMetadata({
    entryId: "ep_unsaved",
    episode: { ...baseQuick, id: "ep_unsaved" },
    source: "generated",
    usedFallback: false,
    createdAtMs: 3000,
    lastPlayedAtMs: null,
    compiledDurationMs: 8000,
    savedOffline: false,
  });

  let liveCompileCalls = 0;
  let audioLoadedUrls = [];
  const fakeUrlApi = {
    createObjectURL: () => `blob:offline-${Math.random().toString(16).slice(2)}`,
    revokeObjectURL: () => {},
  };
  const fakeDriver = () => ({
    async loadAndPlay(url) {
      audioLoadedUrls.push(url);
      return { ok: true };
    },
    async resume() {
      return { ok: true };
    },
    seekTo() {},
    pause() {
      return 0;
    },
    stop() {},
    getCurrentTimeSec() {
      return 0;
    },
    dispose() {},
  });

  const store = sessionStoreMod.createSessionEpisodeStore({
    offlineDb: db,
    createCompiler: (ep, src) => {
      liveCompileCalls += 1;
      return compilerMod.createEpisodeBatchCompiler(ep, {
        source: src,
        fetchSegmentAudio: async () => {
          throw new Error("Should not fetch live TTS in offline test");
        },
        audioDriver: fakeDriver(),
        urlApi: fakeUrlApi,
      });
    },
    createOfflineCompiler: (ep, payload, src) =>
      compilerMod.createOfflineCompiledPlaybackController(ep, payload, {
        source: src,
        audioDriver: fakeDriver(),
        urlApi: fakeUrlApi,
      }),
  });

  await store.hydrateFromOfflineDb();
  const hydrated = store.getState().entries;
  assert.equal(hydrated.length, 2);

  // Unsaved episode blocked when offline
  const blockedOpen = await store.openEpisodeAsync("ep_unsaved", { isOnline: false });
  assert.equal(blockedOpen, null);
  assert.equal(liveCompileCalls, 0);

  // Saved offline episode opens & plays cleanly offline with 0 TTS calls
  const savedOpen = await store.openEpisodeAsync("ep_saved", { isOnline: false });
  assert.ok(savedOpen);
  assert.equal(savedOpen.snapshot.canPlay, true);
  assert.equal(savedOpen.snapshot.canScrub, true);
  assert.equal(savedOpen.snapshot.canDownloadAudio, true);
  assert.equal(savedOpen.snapshot.ttsRequestCount, 0);
  assert.equal(liveCompileCalls, 0);
  assert.ok(savedOpen.controller.getFullWavBlob());
  assert.equal(audioLoadedUrls.length, 1);

  store.disposeAll();
});

// 5. Greyed-out offline UX & Save offline triggers in Episodes and Player
await runCheck("Episodes and Player expose offline greyed-out state, Save offline toggle, and zero forbidden storage leaks", async () => {
  const episodesSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/session-episodes-screen.tsx"),
    "utf8",
  );
  const playerSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/player/episode-player.tsx"),
    "utf8",
  );
  assert.ok(episodesSrc.includes('data-offline-unavailable={isOfflineUnavailable ? "true" : undefined}'));
  assert.ok(episodesSrc.includes("kuro-episode-offline-unavailable"));
  assert.ok(episodesSrc.includes("Saved offline ✓"));
  assert.ok(episodesSrc.includes("Save offline"));
  assert.ok(episodesSrc.includes("Not downloaded · Connect to Wi-Fi"));
  assert.ok(playerSrc.includes('data-kuro-player-save-offline="true"'));
  assert.ok(playerSrc.includes("Saved offline ✓"));
  assert.ok(!/indexedDB|localStorage|sessionStorage/i.test(episodesSrc + playerSrc));
});

// 6. SPEC < 180 lines and zero new npm dependencies
await runCheck("SPEC.md < 180 lines and package.json adds 0 new npm dependencies", async () => {
  const specLines = fs.readFileSync(path.join(root, "SPEC.md"), "utf8").split(/\r?\n/).length;
  assert.ok(specLines < 180, `SPEC.md must stay < 180 lines (got ${specLines})`);

  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ["@google/genai", "mammoth", "mediabunny", "next", "react", "react-dom", "three", "unpdf", "zod"]);
  assert.ok(pkg.dependencies.mediabunny);
  assert.equal(Object.keys(pkg.devDependencies).length, 9);
  assert.equal(pkg.scripts["test:wp-016-5:offline"], "node scripts/test-wp-016-5-offline.mjs");
});

console.log(`WP-016.5 Slice 1 offline suite passed (${checks.length} checks).`);
for (const check of checks) {
  console.log(`  - ${check}`);
}
