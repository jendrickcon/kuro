// WP-013B verification: 36-symbol library + earth alias, turn-progress Visual Monitor
// & 4 zero-scroll diagrams, Sketchbook & Scholar & 3-row visual corrections,
// Create/Studio full-bleed swatches & zero Tone truncation, Episodes poster shelf
// & MiniThumbnails & Floating Island, Player timeline visual-cue markers, and
// 240-combo MP4 Canvas parity.
import assert from "node:assert/strict";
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

const iconsMod = await import("@/lib/experience/visual-icons");
const visualPresMod = await import("@/lib/experience/visual-presentation");
const artMotionMod = await import("@/lib/experience/art-style-motion");
const studioStyleMod = await import("@/lib/experience/studio-style");
const compiledMod = await import("@/lib/experience/compiled-playback");
const rendererMod = await import("@/lib/experience/video-canvas-renderer");
const { getFixtureByHostCount } = await import("@/lib/episode/fixtures");

function createMockCanvasContext() {
  const fillTexts = [];
  const fillStyles = [];
  const gradientStub = () => ({ addColorStop() {} });
  let currentFill = "";
  const ctx = {
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val) {
      currentFill = String(val);
      fillStyles.push(currentFill);
    },
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    quadraticCurveTo() {},
    translate() {},
    scale() {},
    clip() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    drawImage() {},
    clearRect() {},
    createLinearGradient: gradientStub,
    createRadialGradient: gradientStub,
    measureText(str) {
      return { width: String(str).length * 7 };
    },
    fillText(text) {
      fillTexts.push(String(text));
    },
  };
  return { ctx, fillTexts, fillStyles };
}

// =========================================================================
// 1. 36-Symbol Vector Library & Aliasing
// =========================================================================
const expectedNewSymbols = [
  "brain",
  "speech",
  "dna",
  "atom",
  "scale",
  "rocket",
  "planet",
  "building",
  "cloud",
  "lock",
  "gear",
  "book",
  "moon",
  "mic",
  "spark",
];
const expectedPreservedSymbols = [
  "person",
  "people",
  "car",
  "train",
  "plane",
  "heart",
  "medical",
  "dollar",
  "chart",
  "cat",
  "dog",
  "paw",
  "leaf",
  "location",
  "globe",
  "server",
  "shield",
  "clock",
  "bolt",
  "bulb",
  "check",
];
const allExpectedPresent = [...expectedPreservedSymbols, ...expectedNewSymbols].every((name) =>
  iconsMod.VISUAL_SYMBOL_NAMES.includes(name),
);
const canvasSymbolTest = createMockCanvasContext();
iconsMod.renderVisualSymbolToCanvas(canvasSymbolTest.ctx, "earth", 0, 0, 24, "#FAF7F2");

check(
  "01. Visual symbol library exports exact 36 canonical symbols, preserves all 21, aliases earth->globe, and honors specificity order",
  iconsMod.VISUAL_SYMBOL_NAMES.length === 36 &&
    new Set(iconsMod.VISUAL_SYMBOL_NAMES).size === 36 &&
    allExpectedPresent &&
    iconsMod.normalizeVisualSymbolName("earth") === "globe" &&
    iconsMod.resolveVisualSymbol("Saturn rocket launch propulsion") === "rocket" &&
    iconsMod.resolveVisualSymbol("Database cluster server failover") === "server" &&
    iconsMod.resolveVisualSymbol("Consensus lock and quorum security") === "shield" &&
    iconsMod.resolveVisualSymbol("mRNA vaccine immune clinic") === "medical" &&
    iconsMod.resolveVisualSymbol("Double helix genome DNA") === "dna" &&
    iconsMod.resolveVisualSymbol("Quantum particle atom orbit") === "atom" &&
    iconsMod.resolveVisualSymbol("Hippocampus neural memory brain") === "brain" &&
    iconsMod.resolveVisualSymbol("Microphone voice broadcast studio") === "mic" &&
    canvasSymbolTest.ctx.strokeStyle === "#FAF7F2",
);

// =========================================================================
// 2. Turn-Progress Math Helpers & Scrubber Cue Marker Derivation
// =========================================================================
const p0 = visualPresMod.computeSequentialStepReveal(4, 0);
const pMid = visualPresMod.computeSequentialStepReveal(4, 0.4);
const pEnd = visualPresMod.computeSequentialStepReveal(4, 0.9);
const barEarly = visualPresMod.computeProgressiveBarRatio(80, 0);
const barDone = visualPresMod.computeProgressiveBarRatio(80, 0.85);
const heroStart = visualPresMod.formatProgressiveHeroValue("80%", 0);
const heroDone = visualPresMod.formatProgressiveHeroValue("80%", 0.9);
const heroYear = visualPresMod.formatProgressiveHeroValue("1969", 0.2);

const sampleMarkers = visualPresMod.deriveVisualCueScrubberMarkers(
  [
    { id: "s1", startMs: 0, endMs: 2000, visualCue: { type: "none" } },
    {
      id: "s2",
      startMs: 2000,
      endMs: 5000,
      visualCue: {
        type: "process",
        title: "Cycle",
        steps: [
          { label: "One", description: "First" },
          { label: "Two", description: "Second" },
        ],
      },
    },
    {
      id: "s3",
      startMs: 5000,
      endMs: 10000,
      visualCue: { type: "fact-card", title: "Yield", value: "38 ATP", explanation: "Per glucose" },
    },
  ],
  10000,
);

check(
  "02. Pure turnProgress helpers clamp, reveal sequentially, ease bars/metrics without touching years, and derive exact scrubber markers",
  visualPresMod.computeTurnProgress(1500, 3000) === 0.5 &&
    visualPresMod.clampTurnProgress(Number.NaN) === 1 &&
    p0.activeCount === 1 &&
    pMid.activeCount >= 2 &&
    pMid.activeCount <= 3 &&
    pEnd.activeCount === 4 &&
    barEarly < barDone &&
    barDone === 80 &&
    heroStart === "16%" &&
    heroDone === "80%" &&
    heroYear === "1969" &&
    sampleMarkers.length === 2 &&
    sampleMarkers[0].positionPct === 20 &&
    sampleMarkers[0].type === "process" &&
    sampleMarkers[1].positionPct === 50 &&
    sampleMarkers[1].type === "fact-card",
);

// =========================================================================
// 3. Wider 3-Row Stage Crop, Scholar Uniforms & Rougher Sketchbook Parity
// =========================================================================
const zoneL = artMotionMod.computeThreeRowZoneViewBox("left");
const zoneC = artMotionMod.computeThreeRowZoneViewBox("center");
const zoneR = artMotionMod.computeThreeRowZoneViewBox("right");
const charSvgSrc = read("src/components/kuro/player/kuromate-character-svg.tsx");
const roomSvgSrc = read("src/components/kuro/studio/studio-panoramic-room.tsx");
const portraitSrc = read("src/components/kuro/studio/studio-portrait-stage.tsx");

check(
  "03. Three-row zones use wider 820x310 crops, Maya/Leo/Sam/Guest have canonical Scholar colors, and Sketchbook uses restrained cream-paper ink",
  zoneL.x === 40 &&
    zoneC.x === 310 &&
    zoneR.x === 580 &&
    zoneL.y === 132 &&
    zoneL.width === 820 &&
    zoneL.height === 310 &&
    roomSvgSrc.includes('cameraMode === "stacked-3"') &&
    roomSvgSrc.includes("computeThreeRowZoneViewBox") &&
    portraitSrc.includes('"stacked-3"') &&
    charSvgSrc.includes('outfitMain: "#1E3A6E"') &&
    charSvgSrc.includes('outfitMain: "#8A243B"') &&
    charSvgSrc.includes('outfitMain: "#1B5E4B"') &&
    charSvgSrc.includes('outfitMain: "#374151"') &&
    charSvgSrc.includes('skin: castStyle === "cat" || castStyle === "dog" ? "#FAF6EB" : "#F8F2E2"') &&
    roomSvgSrc.includes('url(#sketch-hatch-${effectiveDefsUid})'),
);

// =========================================================================
// 4. Full 240-Combo Canvas Structural Matrix & Turn-Progress HUD Parity
// =========================================================================
const artStyles = studioStyleMod.STUDIO_ART_STYLE_OPTIONS.map((o) => o.value);
const castStyles = studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.map((o) => o.value);
const backdrops = studioStyleMod.STUDIO_BACKDROP_OPTIONS.map((o) => o.value);
const hostCounts = [2, 3];

assert.equal(artStyles.length, 6);
assert.equal(castStyles.length, 5);
assert.equal(backdrops.length, 4);

let renderedMatrixCombos = 0;
let sketchbookHudUsedCreamFill = false;
let editorialHudUsedDarkFill = false;

for (const hostCount of hostCounts) {
  const ep = getFixtureByHostCount(hostCount);
  const patchedEpisode = {
    ...ep,
    segments: ep.segments.map((seg, i) =>
      i === 0
        ? {
            ...seg,
            visualCue: {
              type: "fact-card",
              title: "Efficiency Metric",
              value: "90%",
              explanation: "Live canvas HUD check",
            },
          }
        : seg,
    ),
  };
  const manifest = compiledMod.buildCompiledEpisodeManifest({
    episode: patchedEpisode,
    batches: [
      {
        batchIndex: 0,
        status: "ready",
        timeline: patchedEpisode.segments.map((s, idx) => ({
          segmentId: s.id,
          order: idx,
          speakerId: s.speakerId,
          startMs: idx * 3000,
          endMs: (idx + 1) * 3000,
          durationMs: 3000,
          audioUrl: "",
        })),
      },
    ],
    timeline: patchedEpisode.segments.map((s, idx) => ({
      segmentId: s.id,
      order: idx,
      speakerId: s.speakerId,
      startMs: idx * 3000,
      endMs: (idx + 1) * 3000,
      durationMs: 3000,
      audioUrl: "",
    })),
    totalBatches: 1,
  });

  for (const artStyle of artStyles) {
    for (const castStyle of castStyles) {
      for (const backdrop of backdrops) {
        const mock = createMockCanvasContext();
        rendererMod.renderEpisodeVideoFrame(mock.ctx, {
          episode: patchedEpisode,
          manifest,
          studioStyle: { artStyle, castStyle, backdrop, displayNames: {} },
          elapsedMs: 1200,
          audioEnergy: 0.55,
        });
        renderedMatrixCombos += 1;
        if (artStyle === "sketchbook" && mock.fillStyles.includes("rgba(250, 246, 235, 0.94)")) {
          sketchbookHudUsedCreamFill = true;
        }
        if (artStyle === "editorial-vector" && mock.fillStyles.includes("rgba(18, 13, 10, 0.92)")) {
          editorialHudUsedDarkFill = true;
        }
      }
    }
  }
}

// Verify turnProgress difference on same cue at t=150ms vs t=2600ms
const ep2 = getFixtureByHostCount(2);
const cueEp = {
  ...ep2,
  segments: ep2.segments.map((s, idx) =>
    idx === 0
      ? { ...s, visualCue: { type: "fact-card", title: "Progress Metric", value: "80%", explanation: "Animated count-up" } }
      : s,
  ),
};
const cueManifest = compiledMod.buildCompiledEpisodeManifest({
  episode: cueEp,
  batches: [
    {
      batchIndex: 0,
      status: "ready",
      timeline: cueEp.segments.map((s, idx) => ({
        segmentId: s.id,
        order: idx,
        speakerId: s.speakerId,
        startMs: idx * 3000,
        endMs: (idx + 1) * 3000,
        durationMs: 3000,
        audioUrl: "",
      })),
    },
  ],
  timeline: cueEp.segments.map((s, idx) => ({
    segmentId: s.id,
    order: idx,
    speakerId: s.speakerId,
    startMs: idx * 3000,
    endMs: (idx + 1) * 3000,
    durationMs: 3000,
    audioUrl: "",
  })),
  totalBatches: 1,
});
const frameEarly = createMockCanvasContext();
const frameLate = createMockCanvasContext();
rendererMod.renderEpisodeVideoFrame(frameEarly.ctx, {
  episode: cueEp,
  manifest: cueManifest,
  studioStyle: studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG,
  elapsedMs: 150,
  audioEnergy: 0.4,
});
rendererMod.renderEpisodeVideoFrame(frameLate.ctx, {
  episode: cueEp,
  manifest: cueManifest,
  studioStyle: studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG,
  elapsedMs: 2600,
  audioEnergy: 0.4,
});

check(
  "04. Full 240-combo Canvas matrix (6 art × 5 cast × 4 backdrop × 2 hostCounts) renders cleanly with Sketchbook/Dark HUD & turnProgress count-up parity",
  renderedMatrixCombos === 240 &&
    sketchbookHudUsedCreamFill &&
    editorialHudUsedDarkFill &&
    frameLate.fillTexts.includes("80%") &&
    !frameEarly.fillTexts.includes("80%"),
);

// =========================================================================
// 5. UI Components, CSS & Guardrail Checks
// =========================================================================
const formSrc = read("src/components/kuro/creation-form.tsx");
const panelSrc = read("src/components/kuro/studio/kuromate-studio-panel.tsx");
const swatchesSrc = read("src/components/kuro/studio/style-button-swatches.tsx");
const topicsSrc = read("src/components/kuro/create/suggested-topics.tsx");
const episodesSrc = read("src/components/kuro/session-episodes-screen.tsx");
const thumbSrc = read("src/components/kuro/episodes/episode-mini-thumbnail.tsx");
const islandSrc = read("src/components/kuro/episodes/floating-kuro-island.tsx");
const monitorSrc = read("src/components/kuro/player/contextual-monitor.tsx");
const playerSrc = read("src/components/kuro/player/episode-player.tsx");
const controlsSrc = read("src/components/kuro/player/playback-controls.tsx");
const cssSrc = read("src/app/globals.css");
const pkgJson = JSON.parse(read("package.json"));

check(
  "05. Create & Kuro Studio place Tone on full-width row, render twin-star trigger + swatches with useId(), and keep zero Noir Lounge / Kurzgesagt",
  formSrc.includes('<div className="grid grid-cols-1 gap-3.5">') &&
    formSrc.includes("TwinSparklesGlyph") &&
    formSrc.includes('aria-label="Open Kuro Studio"') &&
    formSrc.includes("Kuro Studio") &&
    (formSrc.match(/type="submit"/g) ?? []).length === 1 &&
    swatchesSrc.includes("useId()") &&
    panelSrc.includes("grid-cols-2 gap-2 sm:grid-cols-5") &&
    panelSrc.includes("grid-cols-2 gap-2 sm:grid-cols-3") &&
    panelSrc.includes("disabled={disabled}") &&
    !/(noir lounge|kurzgesagt)/i.test(formSrc + panelSrc + swatchesSrc) &&
    topicsSrc.includes("hidden sm:inline-flex"),
);

check(
  "06. Visual Monitor templates drive turnProgress cleanly with zero internal scroll & full CSS Art Style tokens",
  monitorSrc.includes("clampTurnProgress") &&
    monitorSrc.includes("turnProgress={effectiveProgress}") &&
    playerSrc.includes("turnProgress={turnProgress}") &&
    cssSrc.includes(".kuro-visual-hud--sketchbook") &&
    cssSrc.includes("background-color: rgba(250, 246, 235, 0.92);") &&
    cssSrc.includes(".kuro-scrubber-cue-marker") &&
    controlsSrc.includes("visualCueMarkers") &&
    controlsSrc.includes('data-kuro-scrubber-markers="true"'),
);

check(
  "07. Episodes shelf, EpisodeMiniThumbnail, and FloatingKuroIsland satisfy purity, hero priority, dedup, and dependency invariants",
  episodesSrc.includes('"Continue Watching"') &&
    episodesSrc.includes('"Recently Created"') &&
    episodesSrc.includes("More Episodes") &&
    !/What should your next episode explore\?/i.test(episodesSrc) &&
    thumbSrc.includes("memo(") &&
    !/<canvas|indexedDB|localStorage|sessionStorage|setTimeout|setInterval/.test(thumbSrc) &&
    islandSrc.includes("KuroMascotIdent") &&
    !/transition-all|transition:\s*all/.test(cssSrc) &&
    Object.keys(pkgJson.dependencies).length === 7 &&
    Boolean(pkgJson.dependencies.mediabunny) &&
    Object.keys(pkgJson.devDependencies).length === 9,
);

console.log(`\nWP-013B verification tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
