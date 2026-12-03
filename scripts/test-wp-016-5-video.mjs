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
const rendererMod = await import("@/lib/experience/video-canvas-renderer");
const exporterMod = await import("@/lib/experience/video-exporter");
const compiledMod = await import("@/lib/experience/compiled-playback");
const studioStyleMod = await import("@/lib/experience/studio-style");
const wavStitcherMod = await import("@/lib/tts/wav-stitcher");

const quickTwoHost = JSON.parse(
  fs.readFileSync(path.join(root, "fixtures/episode.quick.two-host.json"), "utf8"),
);
const detailedThreeHost = JSON.parse(
  fs.readFileSync(path.join(root, "fixtures/episode.detailed.three-host.json"), "utf8"),
);

const checks = [];
async function runCheck(name, fn) {
  await fn();
  checks.push(name);
}

function createMockCanvas2DContext() {
  const fillTexts = [];
  const drawOps = [];
  const noop = () => {};
  const ctx = {
    canvas: { width: rendererMod.VIDEO_WIDTH, height: rendererMod.VIDEO_HEIGHT },
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    lineCap: "round",
    lineJoin: "round",
    font: "16px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    shadowColor: "transparent",
    shadowBlur: 0,
    save() {
      drawOps.push("save");
    },
    restore() {
      drawOps.push("restore");
    },
    beginPath() {
      drawOps.push("beginPath");
    },
    closePath() {
      drawOps.push("closePath");
    },
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc() {
      drawOps.push("arc");
    },
    ellipse() {
      drawOps.push("ellipse");
    },
    rect() {
      drawOps.push("rect");
    },
    roundRect() {
      drawOps.push("roundRect");
    },
    fill() {
      drawOps.push("fill");
    },
    stroke() {
      drawOps.push("stroke");
    },
    clip() {
      drawOps.push("clip");
    },
    fillRect() {
      drawOps.push("fillRect");
    },
    strokeRect() {
      drawOps.push("strokeRect");
    },
    clearRect: noop,
    fillText(text, x, y) {
      fillTexts.push({ text: String(text), x, y });
    },
    measureText(text) {
      return { width: String(text).length * 9 };
    },
    translate: noop,
    scale: noop,
    rotate: noop,
    createLinearGradient() {
      return { addColorStop: noop };
    },
    createRadialGradient() {
      return { addColorStop: noop };
    },
    setLineDash: noop,
  };
  return { ctx, fillTexts, drawOps };
}

function createSilentWavBlob(durationMs = 2000) {
  const pcm = wavStitcherMod.createSilencePcm(durationMs);
  const wav = wavStitcherMod.wrapPcm16MonoToWav(pcm);
  return new Blob([wav], { type: "audio/wav" });
}

// 1. Codec negotiation order, honest WebM fallback, never fake .mp4 on WebM, graceful unsupported handling
await runCheck("codec negotiation prefers MP4, falls back honestly to WebM, handles unsupported cleanly", async () => {
  const {
    VIDEO_MIME_CANDIDATES,
    extensionForMimeType,
    negotiateVideoCodec,
    detectVideoExportSupport,
    exportEpisodeVideo,
  } = exporterMod;

  assert.deepEqual(VIDEO_MIME_CANDIDATES[0], {
    mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    extension: "mp4",
  });
  assert.deepEqual(VIDEO_MIME_CANDIDATES[1], {
    mimeType: "video/mp4",
    extension: "mp4",
  });
  assert.equal(extensionForMimeType("video/mp4;codecs=avc1.42E01E,mp4a.40.2"), "mp4");
  assert.equal(extensionForMimeType("video/mp4"), "mp4");
  assert.equal(extensionForMimeType("video/webm;codecs=vp9,opus"), "webm");
  assert.equal(extensionForMimeType("video/webm"), "webm");

  const mp4Pick = negotiateVideoCodec((mime) => mime.startsWith("video/mp4"));
  assert.deepEqual(mp4Pick, {
    supported: true,
    mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    extension: "mp4",
  });

  // Never fake .mp4 extension on WebM mime!
  const webmPick = negotiateVideoCodec((mime) => mime === "video/webm;codecs=vp9,opus");
  assert.deepEqual(webmPick, {
    supported: true,
    mimeType: "video/webm;codecs=vp9,opus",
    extension: "webm",
  });

  const plainWebmPick = negotiateVideoCodec((mime) => mime === "video/webm");
  assert.deepEqual(plainWebmPick, {
    supported: true,
    mimeType: "video/webm",
    extension: "webm",
  });

  const noCodec = negotiateVideoCodec(() => false);
  assert.equal(noCodec.supported, false);
  assert.ok(noCodec.reason.length > 0);

  // In Node (no document / MediaRecorder / AudioContext), support detection and export reject gracefully.
  const support = detectVideoExportSupport();
  assert.equal(support.supported, false);
  assert.ok(typeof support.reason === "string" && support.reason.length > 0);

  const episode = schemaMod.EpisodeSchema.parse(quickTwoHost);
  const manifest = compiledMod.buildCompiledEpisodeManifest({
    episode,
    batches: [
      {
        batchIndex: 0,
        status: "ready",
        turnStartNumber: 1,
        turnEndNumber: episode.segments.length,
        startMs: 0,
        endMs: episode.segments.length * 250,
      },
    ],
    timeline: episode.segments.map((segment, index) => ({
      segmentId: segment.id,
      order: segment.order,
      speakerId: segment.speakerId,
      speakerName: "Maya",
      startMs: index * 250,
      speechStartMs: index * 250 + 20,
      speechEndMs: index * 250 + 220,
      endMs: (index + 1) * 250,
      paddingAfterMs: 30,
    })),
    totalBatches: 1,
  });
  assert.ok(manifest);

  await assert.rejects(
    () =>
      exportEpisodeVideo({
        episode,
        manifest,
        wavBlob: createSilentWavBlob(500),
      }),
    /supported|browser|Chrome|Edge|Firefox/i,
  );
});

// 2. Safe filename slug generation matching honest container extension
await runCheck("buildEpisodeVideoFilename emits clean slugged .mp4 and .webm names", () => {
  const { buildEpisodeVideoFilename } = exporterMod;
  const parsed = schemaMod.EpisodeSchema.parse({
    ...quickTwoHost,
    title: "mRNA Vaccines: How Do They Work?! (Part #1)",
  });

  const mp4Name = buildEpisodeVideoFilename(parsed, "mp4");
  const webmName = buildEpisodeVideoFilename(parsed, "webm");

  assert.equal(mp4Name, "mrna-vaccines-how-do-they-work-part-1-kuro-video.mp4");
  assert.equal(webmName, "mrna-vaccines-how-do-they-work-part-1-kuro-video.webm");
});

// 3. Canvas 2D frame renderer exercises all styles, layouts, 4 visualCues, subtitles, custom names, and zero role text
await runCheck("renderEpisodeVideoFrame renders all styles, layouts, visualCues, subtitles & custom names without role labels", () => {
  assert.equal(rendererMod.VIDEO_WIDTH, 540);
  assert.equal(rendererMod.VIDEO_HEIGHT, 960);
  assert.equal(rendererMod.VIDEO_FPS, 30);

  const twoHost = schemaMod.EpisodeSchema.parse(quickTwoHost);
  const threeHost = schemaMod.EpisodeSchema.parse(detailedThreeHost);

  const twoTimeline = twoHost.segments.map((segment, index) => ({
    segmentId: segment.id,
    order: segment.order,
    speakerId: segment.speakerId,
    speakerName: twoHost.hosts.find((h) => h.id === segment.speakerId)?.name ?? "Maya",
    startMs: index * 2000,
    speechStartMs: index * 2000 + 80,
    speechEndMs: (index + 1) * 2000 - 120,
    endMs: (index + 1) * 2000,
    paddingAfterMs: 120,
  }));
  const twoManifest = compiledMod.buildCompiledEpisodeManifest({
    episode: twoHost,
    batches: [
      {
        batchIndex: 0,
        status: "ready",
        turnStartNumber: 1,
        turnEndNumber: twoHost.segments.length,
        startMs: 0,
        endMs: twoTimeline.at(-1).endMs,
      },
    ],
    timeline: twoTimeline,
    totalBatches: 1,
  });
  assert.ok(twoManifest);

  const threeTimeline = threeHost.segments.map((segment, index) => ({
    segmentId: segment.id,
    order: segment.order,
    speakerId: segment.speakerId,
    speakerName: threeHost.hosts.find((h) => h.id === segment.speakerId)?.name ?? "Maya",
    startMs: index * 1800,
    speechStartMs: index * 1800 + 80,
    speechEndMs: (index + 1) * 1800 - 120,
    endMs: (index + 1) * 1800,
    paddingAfterMs: 120,
  }));
  const threeManifest = compiledMod.buildCompiledEpisodeManifest({
    episode: threeHost,
    batches: [
      {
        batchIndex: 0,
        status: "ready",
        turnStartNumber: 1,
        turnEndNumber: threeHost.segments.length,
        startMs: 0,
        endMs: threeTimeline.at(-1).endMs,
      },
    ],
    timeline: threeTimeline,
    totalBatches: 1,
  });
  assert.ok(threeManifest);

  assert.equal(rendererMod.resolveVideoShotLayout("wide-shot", 2), "stacked-wide");
  assert.equal(rendererMod.resolveVideoShotLayout("wide-shot", 3), "stacked-wide");
  assert.equal(rendererMod.resolveVideoShotLayout("speaker-closeup", 2), "solo");
  assert.equal(rendererMod.resolveVideoShotLayout("reaction-shot", 2), "split-vertical");
  assert.equal(rendererMod.resolveVideoShotLayout("reaction-shot", 1), "solo");

  const visualCues = [
    {
      type: "comparison",
      title: "mRNA vs DNA Blueprint",
      left: { label: "mRNA", value: "Transient protein copy" },
      right: { label: "DNA", value: "Long-term vault archive" },
    },
    {
      type: "timeline",
      title: "Immune Response Steps",
      points: [
        { label: "Hour 1", description: "Lipid carrier delivers template" },
        { label: "Day 3", description: "Immune T-cells recognize spike" },
      ],
    },
    {
      type: "process",
      title: "Ribosome Translation",
      steps: [
        { label: "Read codon", description: "Ribosome scans base triplets" },
        { label: "Fold spike", description: "Cell displays harmless antigen" },
      ],
    },
    {
      type: "fact-card",
      title: "No Genome Integration",
      value: "0%",
      explanation: "Template stays strictly outside the cell nucleus.",
    },
  ];

  const seenLayouts = new Set();
  const seenTexts = [];

  const backdrops = studioStyleMod.STUDIO_BACKDROP_OPTIONS.map((b) => b.value);
  const artStyles = studioStyleMod.STUDIO_ART_STYLE_OPTIONS.map((a) => a.value);
  const castStyles = studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.map((c) => c.value);

  // Sweep across backdrops, art styles, cast styles, visualCue kinds, and both 2-host & 3-host episodes
  const maxIter = Math.max(backdrops.length, artStyles.length, castStyles.length, visualCues.length);
  for (let i = 0; i < maxIter; i += 1) {
    const { ctx, fillTexts, drawOps } = createMockCanvas2DContext();
    const isThree = i % 2 === 1;
    const episode = isThree ? threeHost : twoHost;
    const manifest = isThree ? threeManifest : twoManifest;
    const segIdx = i % episode.segments.length;
    const cue = visualCues[i % visualCues.length];
    const patchedEpisode = {
      ...episode,
      segments: episode.segments.map((s, sIdx) => (sIdx === segIdx ? { ...s, visualCue: cue } : s)),
    };
    const elapsedMs = segIdx * (isThree ? 1800 : 2000) + 600;

    const studioStyle = {
      backdrop: backdrops[i % backdrops.length],
      artStyle: artStyles[i % artStyles.length],
      castStyle: castStyles[i % castStyles.length],
      displayNames: { maya: "Dr. Elena", leo: "Kai", sam: "Zoe" },
    };

    const result = rendererMod.renderEpisodeVideoFrame(ctx, {
      episode: patchedEpisode,
      manifest,
      elapsedMs,
      studioStyle,
      audioEnergy: 0.72,
    });

    seenLayouts.add(result.layout);
    assert.ok(drawOps.length > 20, "expected substantial canvas draw calls per frame");
    const strings = fillTexts.map((entry) => entry.text);
    seenTexts.push(...strings);
    assert.ok(
      strings.some((t) => t.includes(cue.title)),
      `expected visualCue title "${cue.title}" on frame for cue type ${cue.type}`,
    );
    assert.ok(
      strings.some((t) => t.includes("Dr. Elena") || t.includes("Kai") || t.includes("Zoe")),
      "expected custom display name to appear on rendered video frame",
    );
  }

  // Sweep all segments on two-host fixture to observe both wide and focus/reaction framing
  for (const seg of twoManifest.batches[0].segments) {
    const { ctx } = createMockCanvas2DContext();
    const res = rendererMod.renderEpisodeVideoFrame(ctx, {
      episode: twoHost,
      manifest: twoManifest,
      elapsedMs: seg.startMs + 300,
      studioStyle: {
        backdrop: "observatory",
        artStyle: "risograph",
        castStyle: "scholar",
        displayNames: { maya: "Dr. Elena", leo: "Kai" },
      },
      audioEnergy: 0.45,
    });
    seenLayouts.add(res.layout);
  }

  assert.ok(seenLayouts.has("stacked-wide"), "expected wide-shot layout rendered");
  assert.ok(
    seenLayouts.has("solo") || seenLayouts.has("split-vertical"),
    "expected focus/reaction layout rendered",
  );

  // Never render internal role labels ("explainer", "learner", "skeptic") on broadcast video frames
  const combinedRenderedText = seenTexts.join(" ").toLowerCase();
  for (const forbiddenRole of ["explainer", "learner", "skeptic"]) {
    assert.equal(
      combinedRenderedText.includes(forbiddenRole),
      false,
      `rendered video frame leaked internal role label "${forbiddenRole}"`,
    );
  }
});

// 4. UI wiring, Addendum desktop rail 2-button pair, sample preview guard, cleanup & canvas hygiene checks
await runCheck("UI integration preserves Addendum desktop 2-button rail, transcript menu item, sample guard, and zero JSX <canvas>", () => {
  const playerSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/player/episode-player.tsx"),
    "utf8",
  );
  const episodesSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/session-episodes-screen.tsx"),
    "utf8",
  );
  const stageSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/player/podcast-stage.tsx"),
    "utf8",
  );
  const previewSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/kuromate-preview.tsx"),
    "utf8",
  );
  const studioStageSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/studio/studio-portrait-stage.tsx"),
    "utf8",
  );
  const transcriptDlPath = path.join(root, "src/components/kuro/player/transcript-download.tsx");
  assert.equal(fs.existsSync(transcriptDlPath), true, "transcript-download.tsx must remain intact");

  // Desktop companion rail Addendum checks:
  // Right slot of 2-column grid is Download Video (no <TranscriptDownload /> in episode-player.tsx),
  // while Download transcript (.txt) remains available inside the ⋯ actions menu.
  const handlerMatches = playerSrc.match(/async function handleExportVideo\(/g) ?? [];
  assert.equal(handlerMatches.length, 1, "expected exactly 1 handleExportVideo declaration");
  assert.equal(/<TranscriptDownload\b/.test(playerSrc), false, "desktop rail must not mount <TranscriptDownload>");
  assert.match(playerSrc, /Download Audio \(\.wav\)/);
  assert.match(playerSrc, /data-kuro-download-video="true"/);
  assert.match(playerSrc, /Download Video/);
  assert.match(playerSrc, /handleDownloadTranscriptFromMenu/);
  assert.match(playerSrc, /Download transcript \(\.txt\)/);
  assert.match(playerSrc, /data-kuro-video-export-progress/);
  assert.match(playerSrc, /data-kuro-video-export-cancel/);
  assert.match(playerSrc, /snapshot\.isSamplePreview\s*\|\|\s*source\s*===\s*"sample"/);
  assert.match(playerSrc, /videoExportAbortRef\.current\?\.abort\(\)/);

  // Episodes overflow menu wiring
  assert.match(episodesSrc, /Download video/);
  assert.match(episodesSrc, /data-kuro-episodes-download-video/);
  assert.match(episodesSrc, /Open episode to export video/);
  assert.match(episodesSrc, /videoExportAbortRef\.current\?\.abort\(\)/);

  // Strictly NO <canvas JSX or WebGL in live Player/Studio/Episodes UI
  for (const [label, src] of [
    ["episode-player.tsx", playerSrc],
    ["session-episodes-screen.tsx", episodesSrc],
    ["podcast-stage.tsx", stageSrc],
    ["kuromate-preview.tsx", previewSrc],
    ["studio-portrait-stage.tsx", studioStageSrc],
  ]) {
    assert.equal(/<canvas\b/i.test(src), false, `${label} must not contain JSX <canvas>`);
    assert.equal(/getContext\(\s*["']webgl/i.test(src), false, `${label} must not contain WebGL`);
  }

  // Zero indexedDB leaks in Episodes screen, zero transition-all / bare ease-in in Slice 2 UI
  assert.equal(/indexedDB/i.test(episodesSrc), false);
  for (const src of [playerSrc, episodesSrc]) {
    assert.equal(/transition-all/i.test(src), false, "transition-all is banned");
    assert.equal(/\bease-in\b(?!-out)/.test(src), false, "bare ease-in is banned");
  }
});

// 5. Dependency counts and SPEC.md line budget
await runCheck("Zero new dependencies and SPEC.md stays under 180 lines with WP-016.5 active exception", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(Object.keys(pkg.dependencies).length, 6);
  assert.equal(Object.keys(pkg.devDependencies).length, 9);

  const specText = fs.readFileSync(path.join(root, "SPEC.md"), "utf8");
  const specLines = specText.split(/\r?\n/).length;
  assert.ok(specLines < 180, `SPEC.md line count (${specLines}) must stay < 180`);
  assert.match(specText, /WP-016\.5/);
});

console.log(JSON.stringify({ ok: true, checksPassed: checks.length, checks }, null, 2));
