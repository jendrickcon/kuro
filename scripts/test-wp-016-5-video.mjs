import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";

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
const iconsMod = await import("@/lib/experience/visual-icons");
const presentationMod = await import("@/lib/experience/visual-presentation");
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
  const fillColors = [];
  const drawOps = [];
  const noop = () => {};
  let currentFill = "#000000";
  const ctx = {
    canvas: { width: rendererMod.VIDEO_WIDTH, height: rendererMod.VIDEO_HEIGHT },
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val) {
      currentFill = val;
      if (typeof val === "string") fillColors.push(val);
    },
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
    fillText(text, x, y) {
      fillTexts.push({ text: String(text), x, y, fillStyle: currentFill });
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
  return { ctx, fillTexts, fillColors, drawOps };
}

function createSilentWavBlob(durationMs = 2000) {
  const pcm = wavStitcherMod.createSilencePcm(durationMs);
  const wav = wavStitcherMod.wrapPcm16MonoToWav(pcm);
  return new Blob([wav], { type: "audio/wav" });
}

// 1. Dependency allowlist & SPEC budget
await runCheck("Approved runtime dependencies (including mediabunny & lucide-react), banned packages absent, SPEC < 180 lines", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assertRuntimeDependencies(pkg);
  for (const banned of ["mp4-muxer", "ffmpeg.wasm", "@ffmpeg/ffmpeg", "mp4box", "remotion"]) {
    assert.equal(Boolean(pkg.dependencies[banned] || pkg.devDependencies[banned]), false, `${banned} is banned`);
  }

  const specText = fs.readFileSync(path.join(root, "SPEC.md"), "utf8");
  const specLines = specText.split(/\r?\n/).length;
  assert.ok(specLines < 180, `SPEC.md line count (${specLines}) must stay < 180`);
});

// 2. WebCodecs primary pipeline probes, 24->48 kHz AAC resampling math, monotonic timestamps & cleanup contracts
await runCheck("WebCodecs probes H.264 + AAC, handles 24->48 kHz resampling, and enforces monotonic timestamps & resource cleanup", async () => {
  const {
    H264_CODEC_CANDIDATES,
    KEYFRAME_INTERVAL_FRAMES,
    computeVideoFrameTimestampUs,
    computeResampledFrameCount,
    probeWebCodecsMp4Support,
    detectVideoExportSupport,
    exportEpisodeVideo,
  } = exporterMod;

  assert.equal(H264_CODEC_CANDIDATES[0], "avc1.42001f");
  assert.equal(KEYFRAME_INTERVAL_FRAMES, 45);
  assert.equal(computeVideoFrameTimestampUs(0, 30), 0);
  let prev = -1;
  for (let i = 0; i < 120; i += 1) {
    const ts = computeVideoFrameTimestampUs(i, 30);
    assert.ok(Number.isFinite(ts) && ts > prev);
    prev = ts;
  }
  assert.equal(computeResampledFrameCount(6.25, 48000), 300000);

  // When 24 kHz AAC is rejected, prober upgrades cleanly to 48 kHz AAC resampling
  const probedRates = [];
  const probedVideoCodecs = [];
  const probeRes = await probeWebCodecsMp4Support(24_000, {
    isVideoConfigSupported: async (cfg) => {
      probedVideoCodecs.push(cfg.codec);
      return { supported: cfg.codec === "avc1.42001f", config: cfg };
    },
    isAudioConfigSupported: async (cfg) => {
      probedRates.push(cfg.sampleRate);
      return { supported: cfg.sampleRate === 48_000, config: cfg };
    },
  });

  assert.equal(probeRes.supported, true);
  assert.deepEqual(probedRates, [24_000, 48_000]);
  assert.equal(probeRes.targetAudioSampleRateHz, 48_000);
  assert.equal(probeRes.resampledRequired, true);
  assert.ok(probedVideoCodecs.includes("avc1.42001f"));

  // In Node (no DOM), support detection returns false cleanly and export rejects gracefully
  const nodeSupport = detectVideoExportSupport();
  assert.equal(nodeSupport.supported, false);

  const exporterSrc = fs.readFileSync(path.join(root, "src/lib/experience/video-exporter.ts"), "utf8");
  assert.match(exporterSrc, /new Output\(/);
  assert.match(exporterSrc, /new Mp4OutputFormat\(\{\s*fastStart:\s*"in-memory"/);
  assert.match(exporterSrc, /new EncodedVideoPacketSource\("avc"\)/);
  assert.match(exporterSrc, /new EncodedAudioPacketSource\("aac"\)/);
  assert.match(exporterSrc, /videoFrame\.close\(\)/);
  assert.match(exporterSrc, /audioData\.close\(\)/);
  assert.match(exporterSrc, /videoEncoder\.close\(\)/);
  assert.match(exporterSrc, /audioEncoder\.close\(\)/);
  assert.match(exporterSrc, /tempCtx\.close\(\)/);
  assert.match(exporterSrc, /output\.cancel\(\)/);
  assert.match(exporterSrc, /OfflineAudioContext/);
  assert.match(exporterSrc, /Exporting MP4 video…/);
  assert.match(exporterSrc, /Exporting compatibility MP4 video…/);
  assert.match(exporterSrc, /Exporting WebM compatibility video…/);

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
  await assert.rejects(
    () => exportEpisodeVideo({ episode, manifest, wavBlob: createSilentWavBlob(500) }),
    /browser|Chrome|supported/i,
  );
});

// 3. Fallback negotiation & filename extension cleanup (no .mp4.mp4, .mo4.mp4, .webm.mp4, .wav.mp4)
await runCheck("Compatibility fallback & filename hygiene emit strictly one verified extension", () => {
  const { negotiateVideoCodec, extensionForMimeType, buildEpisodeVideoFilename } = exporterMod;

  assert.equal(extensionForMimeType("video/mp4"), "mp4");
  assert.equal(extensionForMimeType("video/webm;codecs=vp9,opus"), "webm");
  const webmFallback = negotiateVideoCodec((m) => m === "video/webm;codecs=vp9,opus");
  assert.deepEqual(webmFallback, {
    supported: true,
    mimeType: "video/webm;codecs=vp9,opus",
    extension: "webm",
  });

  const baseEp = schemaMod.EpisodeSchema.parse(quickTwoHost);
  assert.equal(
    buildEpisodeVideoFilename({ ...baseEp, title: "surviving-server-crashes.mp4" }, "mp4"),
    "surviving-server-crashes-kuro-video.mp4",
  );
  assert.equal(
    buildEpisodeVideoFilename({ ...baseEp, title: "surviving-server-crashes-kuro-video.mp4.mp4" }, "mp4"),
    "surviving-server-crashes-kuro-video.mp4",
  );
  assert.equal(
    buildEpisodeVideoFilename({ ...baseEp, title: "surviving-server-crashes-kuro-video.mo4.mp4" }, "mp4"),
    "surviving-server-crashes-kuro-video.mp4",
  );
  assert.equal(
    buildEpisodeVideoFilename({ ...baseEp, title: "surviving-server-crashes.webm.mp4" }, "mp4"),
    "surviving-server-crashes-kuro-video.mp4",
  );
  assert.equal(
    buildEpisodeVideoFilename({ ...baseEp, title: "surviving-server-crashes.wav.mp4" }, "mp4"),
    "surviving-server-crashes-kuro-video.mp4",
  );
  assert.equal(
    buildEpisodeVideoFilename({ ...baseEp, title: "surviving-server-crashes.mp4" }, "webm"),
    "surviving-server-crashes-kuro-video.webm",
  );
});

// 4. Vector symbol library (all 36 symbols on 24x24, "earth"->"globe" alias, deterministic keyword resolution, zero emoji)
await runCheck("Vector symbol library covers 36 geometric SVG/Path2D symbols with earth alias & deterministic resolver", () => {
  const { VISUAL_SYMBOL_NAMES, VISUAL_SYMBOLS, resolveVisualSymbol, normalizeVisualSymbolName } = iconsMod;
  assert.equal(VISUAL_SYMBOL_NAMES.length, 36);
  assert.equal(normalizeVisualSymbolName("earth"), "globe");

  for (const name of VISUAL_SYMBOL_NAMES) {
    const def = VISUAL_SYMBOLS[name];
    assert.ok(def, `Missing symbol ${name}`);
    assert.equal(def.viewBox, "0 0 24 24");
    assert.ok(def.paths.length >= 1);
    for (const p of def.paths) {
      assert.ok(p.d.length > 4 && /[ML]/i.test(p.d), `Invalid path d in ${name}`);
      // Zero emoji
      assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(p.d), false);
    }
  }

  assert.equal(resolveVisualSymbol("Database cluster crash recovery"), "server");
  assert.equal(resolveVisualSymbol("Consensus lock and quorum security"), "shield");
  assert.equal(resolveVisualSymbol("Tuition cost vs budget profit"), "dollar");
  assert.equal(resolveVisualSymbol("Subway commute vs transit rail"), "train");
  assert.equal(resolveVisualSymbol("Highway car drive traffic"), "car");
  assert.equal(resolveVisualSymbol("mRNA vaccine immune clinic"), "medical");
  assert.equal(resolveVisualSymbol("Double helix genome DNA"), "dna");
  assert.equal(resolveVisualSymbol("Neural memory brain pathways"), "brain");
  assert.equal(resolveVisualSymbol("Saturn planet cosmos orbit"), "planet");
  assert.equal(resolveVisualSymbol("Cardiac pulse wellness"), "heart");
  assert.equal(resolveVisualSymbol("Kitten and feline behavior"), "cat");
  assert.equal(resolveVisualSymbol("Canine training puppy"), "dog");
  assert.equal(resolveVisualSymbol("Wildlife species habitat"), "paw");
  assert.equal(resolveVisualSymbol("Unmatched abstract widget", "conceptual"), "bulb");
  assert.equal(resolveVisualSymbol("Up 42% metric", "conceptual"), "chart");
});

// 5. Pure visual presentation normalizer enforces strict bounds & non-scroll invariants
await runCheck("Visual presentation normalizer enforces strict text budgets & live components have zero internal scrolling", () => {
  const { normalizeVisualCue } = presentationMod;

  const longProcess = {
    type: "process",
    title: "How Distributed Consensus Safely Replicates Logs Across Many Regions",
    steps: [
      { label: "Client sends write request", description: "Application pushes an append entry across network sockets." },
      { label: "Leader proposes entry", description: "Primary server assigns monotonically increasing term index." },
      { label: "Quorum replicas commit", description: "Majority servers persist entry durably to local disk storage." },
      { label: "Client receives confirmation", description: "Caller observes success status after replication finishes." },
      { label: "Background state cleanup", description: "Old checkpoints are pruned without affecting active requests." },
    ],
  };
  const procModel = normalizeVisualCue(longProcess);
  assert.equal(procModel.kind, "process");
  assert.equal(procModel.steps.length, 4);
  assert.equal(procModel.wasCondensed, true);
  assert.ok(procModel.steps.every((s) => s.label.split(/\s+/).length <= 3));

  const longComp = {
    type: "comparison",
    title: "Driving Solo vs Taking Commuter Rail",
    left: { label: "Solo Car Drive Daily", value: "High fuel cost; parking fee stress, variable traffic jam delays, extra tire wear" },
    right: { label: "Morning Express Train", value: "Fixed fare cost; 35 min schedule, zero parking hassle" },
  };
  const compModel = normalizeVisualCue(longComp);
  assert.equal(compModel.kind, "comparison");
  assert.ok(compModel.left.heading.length <= 20);
  assert.ok(compModel.right.heading.length <= 20);
  assert.ok(compModel.left.tokens.length <= 3 && compModel.right.tokens.length <= 3);
  assert.ok(compModel.left.tokens.every((t) => t.split(/\s+/).length <= 8));

  const longFact = {
    type: "fact-card",
    title: "mRNA Genome Integration Probability",
    value: "0%",
    explanation: "Transient mRNA templates remain outside the nucleus and break down rapidly after protein synthesis.",
  };
  const factModel = normalizeVisualCue(longFact);
  assert.equal(factModel.kind, "fact-card");
  assert.ok(factModel.supportingLine.split(/\s+/).length <= 9);

  // Confirm live React visuals + ContextualMonitor + globals.css removed all internal scrollbars
  const monitorSrc = fs.readFileSync(path.join(root, "src/components/kuro/player/contextual-monitor.tsx"), "utf8");
  const cssSrc = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  const visualFiles = [
    "src/components/kuro/visuals/process-visual.tsx",
    "src/components/kuro/visuals/comparison-visual.tsx",
    "src/components/kuro/visuals/timeline-visual.tsx",
    "src/components/kuro/visuals/fact-card-visual.tsx",
  ];
  assert.equal(/overflow-y-auto|kuro-visual-scroll/.test(monitorSrc + cssSrc), false, "No internal visual scroll classes allowed");
  const symbolSvgSrc = fs.readFileSync(
    path.join(root, "src/components/kuro/visuals/visual-symbol-svg.tsx"),
    "utf8",
  );
  assert.match(symbolSvgSrc, /VISUAL_SYMBOLS/);
  for (const rel of visualFiles) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(src, /normalizeVisualCue/);
    assert.match(src, /VISUAL_SYMBOLS|VisualSymbolSvg/);
    assert.equal(/overflow-y-auto|overflow-x-auto/.test(src), false, `${rel} must not scroll`);
  }
});

// 6. Canvas parity: all 5 shared backdrops, Classic clock/books/plant, glossy Kuromates + mic + halo + bright caption safe zone
await runCheck("Canvas renderer mirrors live Studio landmarks, glossy Kuromates, diagram HUD, caption safe zone, and zero role labels", () => {
  assert.equal(rendererMod.VIDEO_WIDTH, 540);
  assert.equal(rendererMod.VIDEO_HEIGHT, 960);
  assert.equal(rendererMod.VIDEO_FPS, 30);
  assert.ok(rendererMod.CAPTION_SAFE_ZONE.top >= 730);
  assert.ok(rendererMod.CAPTION_SAFE_ZONE.maxBottom < rendererMod.CAPTION_SAFE_ZONE.controlReserveTop);
  assert.equal(rendererMod.CAPTION_SAFE_ZONE.controlReserveTop, 840);

  const canvasSrc = fs.readFileSync(path.join(root, "src/lib/experience/video-canvas-renderer.ts"), "utf8");
  assert.match(canvasSrc, /STUDIO_BACKDROP_PALETTES/);
  assert.match(canvasSrc, /#FF7A4D/); // Clock hands + pendant
  assert.match(canvasSrc, /#2B3D5B/); // Books
  assert.match(canvasSrc, /#2D6A4F/); // Plant
  assert.match(canvasSrc, /#FAF7F2/); // Bright caption text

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
    batches: [{ batchIndex: 0, status: "ready", turnStartNumber: 1, turnEndNumber: twoHost.segments.length, startMs: 0, endMs: twoTimeline.at(-1).endMs }],
    timeline: twoTimeline,
    totalBatches: 1,
  });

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
    batches: [{ batchIndex: 0, status: "ready", turnStartNumber: 1, turnEndNumber: threeHost.segments.length, startMs: 0, endMs: threeTimeline.at(-1).endMs }],
    timeline: threeTimeline,
    totalBatches: 1,
  });

  const visualCues = [
    {
      type: "comparison",
      title: "mRNA vs DNA Blueprint",
      left: { label: "mRNA", value: "Transient copy" },
      right: { label: "DNA", value: "Vault archive" },
    },
    {
      type: "timeline",
      title: "Immune Response Steps",
      points: [
        { label: "Hour 1", description: "Lipid carrier arrives" },
        { label: "Day 3", description: "T-cells train response" },
      ],
    },
    {
      type: "process",
      title: "Ribosome Translation",
      steps: [
        { label: "Read codon", description: "Ribosome scans base triplets" },
        { label: "Fold spike", description: "Cell builds protein fold" },
        { label: "Show surface", description: "Antigen alerts immune cells" },
      ],
    },
    {
      type: "fact-card",
      title: "Zero Genome Risk",
      value: "0%",
      explanation: "Template stays outside nucleus.",
    },
  ];

  const backdrops = studioStyleMod.STUDIO_BACKDROP_OPTIONS.map((b) => b.value);
  const artStyles = studioStyleMod.STUDIO_ART_STYLE_OPTIONS.map((a) => a.value);
  const castStyles = studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.map((c) => c.value);

  const seenLayouts = new Set();
  const seenTexts = [];
  for (let i = 0; i < 6; i += 1) {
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
    const artStyle = artStyles[i % artStyles.length];
    const res = rendererMod.renderEpisodeVideoFrame(ctx, {
      episode: patchedEpisode,
      manifest,
      elapsedMs: segIdx * (isThree ? 1800 : 2000) + 600,
      studioStyle: {
        backdrop: backdrops[i % backdrops.length],
        artStyle,
        castStyle: castStyles[i % castStyles.length],
        displayNames: { maya: "Dr. Elena", leo: "Kai", sam: "Zoe" },
      },
      audioEnergy: 0.72,
    });
    seenLayouts.add(res.layout);
    assert.ok(drawOps.length > 35);

    // Captions rendered strictly above control reserve (y < 840) in bright text
    const captionCalls = fillTexts.filter((ft) => ft.y >= rendererMod.CAPTION_SAFE_ZONE.top && ft.y <= rendererMod.CAPTION_SAFE_ZONE.maxBottom);
    assert.ok(captionCalls.length >= 1 && captionCalls.length <= 2, "Caption must occupy 1-2 lines in safe zone");
    assert.ok(captionCalls.every((c) => c.fillStyle === "#FAF7F2"), "Caption text must be bright");
    seenTexts.push(...fillTexts.map((f) => f.text));
  }

  // Exercise Pixel Art offscreen stage buffer path deterministically
  {
    const { ctx: mainCtx, fillTexts: pxTexts } = createMockCanvas2DContext();
    const { ctx: bufCtx } = createMockCanvas2DContext();
    let drawnImages = 0;
    let putCount = 0;
    mainCtx.drawImage = () => {
      drawnImages += 1;
    };
    bufCtx.getImageData = (_sx, _sy, sw, sh) => ({
      width: sw,
      height: sh,
      data: new Uint8ClampedArray(sw * sh * 4).fill(200),
    });
    bufCtx.putImageData = () => {
      putCount += 1;
    };
    const pixelBuf = { canvas: { width: 135, height: 168 }, ctx: bufCtx, width: 135, height: 168 };
    rendererMod.renderEpisodeVideoFrame(mainCtx, {
      episode: twoHost,
      manifest: twoManifest,
      elapsedMs: 600,
      studioStyle: {
        backdrop: "classic-studio",
        artStyle: "pixel-art",
        castStyle: "noir",
        displayNames: { maya: "Dr. Elena", leo: "Kai" },
      },
      audioEnergy: 0.65,
      pixelStageBuffer: pixelBuf,
    });
    assert.equal(drawnImages, 1);
    assert.equal(putCount, 1);
    assert.ok(pxTexts.some((ft) => ft.fillStyle === "#FAF7F2"));
  }

  for (const seg of twoManifest.batches[0].segments) {
    const { ctx } = createMockCanvas2DContext();
    seenLayouts.add(
      rendererMod.renderEpisodeVideoFrame(ctx, {
        episode: twoHost,
        manifest: twoManifest,
        elapsedMs: seg.startMs + 300,
        studioStyle: {
          backdrop: "observatory",
          artStyle: "sketchbook",
          castStyle: "classic",
          displayNames: { maya: "Dr. Elena", leo: "Kai" },
        },
        audioEnergy: 0.5,
      }).layout,
    );
  }
  assert.ok(seenLayouts.has("stacked-wide"));
  assert.ok(seenLayouts.has("solo") || seenLayouts.has("split-vertical"));

  const combinedText = seenTexts.join(" ").toLowerCase();
  for (const role of ["explainer", "learner", "skeptic"]) {
    assert.equal(combinedText.includes(role), false, `Video frame leaked forbidden role "${role}"`);
  }
});

// 7. Player / Episodes UI regressions preserved
await runCheck("Player & Episodes preserve Addendum desktop rail, honest export labels, sample guard, and zero JSX <canvas>", () => {
  const playerSrc = fs.readFileSync(path.join(root, "src/components/kuro/player/episode-player.tsx"), "utf8");
  const episodesSrc = fs.readFileSync(path.join(root, "src/components/kuro/session-episodes-screen.tsx"), "utf8");

  assert.equal(/<TranscriptDownload\b/.test(playerSrc), false);
  assert.match(playerSrc, /Download Audio \(\.wav\)/);
  assert.match(playerSrc, /data-kuro-download-video="true"/);
  assert.match(playerSrc, /Download transcript \(\.txt\)/);
  assert.match(playerSrc, /Exporting MP4 video…/);
  assert.match(episodesSrc, /Exporting MP4 video…/);
  assert.match(episodesSrc, /Video saved/);
  assert.equal(/<canvas\b/i.test(playerSrc + episodesSrc), false);
  assert.equal(/indexedDB/i.test(episodesSrc), false);
});

console.log(JSON.stringify({ ok: true, checksPassed: checks.length, checks }, null, 2));
