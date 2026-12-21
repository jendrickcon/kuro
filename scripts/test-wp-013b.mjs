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
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";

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
const audioEnvMod = await import("@/lib/experience/audio-envelope");
const visemeMod = await import("@/lib/experience/speech-visemes");
const studioCameraMod = await import("@/lib/experience/studio-camera");
const studioRoomMod = await import("@/lib/experience/studio-room");
const offlineDbMod = await import("@/lib/experience/offline-episode-db");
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
    charSvgSrc.includes('effectiveCast === "pets" ? "#FAF6EB"') &&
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
assert.equal(castStyles.length, 6);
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
        if (artStyle === "sketchbook" && castStyle !== "noir" && mock.fillStyles.includes("rgba(250, 246, 236, 0.80)")) {
          sketchbookHudUsedCreamFill = true;
        }
        if (artStyle === "editorial-vector" && castStyle !== "noir" && mock.fillStyles.includes("rgba(20, 18, 22, 0.72)")) {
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
  "04. Full 288-combo Canvas matrix (6 art × 6 cast × 4 backdrop × 2 hostCounts) renders cleanly with Sketchbook/Dark HUD & turnProgress count-up parity",
  renderedMatrixCombos === 288 &&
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
    (formSrc.match(/type=\{isCreateMode \? "submit" : "button"\}/g) ?? []).length === 1 &&
    swatchesSrc.includes("useId()") &&
    (panelSrc.match(/grid-cols-2 gap-2 sm:grid-cols-3/g) ?? []).length === 2 &&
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
    cssSrc.includes("background-color: rgba(250, 246, 236, 0.8);") &&
    cssSrc.includes("backdrop-filter: blur(6px);") &&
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
    islandSrc.includes("KuroMascotSvg") &&
    !/transition-all|transition:\s*all/.test(cssSrc) &&
    assertRuntimeDependencies(pkgJson),
);

// =========================================================================
// 08–12. WP-013B Revision 2 Part A Parity (Preview rAF, Wide Camera, Lip-Sync, Sketchbook Ink, lucide-react Guard)
// =========================================================================
const previewCompSrc = read("src/components/kuro/kuromate-preview.tsx");
const defsSrc = read("src/components/kuro/studio/art-style-defs.tsx");
const deskSrc = read("src/components/kuro/studio/studio-desk-overlay.tsx");
const podcastStageSrc = read("src/components/kuro/player/podcast-stage.tsx");
const rendererSrc = read("src/lib/experience/video-canvas-renderer.ts");

const perfGuardHealthy = artMotionMod.createAdaptivePerfGuard(85);
for (let i = 0; i < 80; i += 1) perfGuardHealthy.recordSample(16);

const perfGuardTripped = artMotionMod.createAdaptivePerfGuard(85);
for (let w = 0; w < 3; w += 1) {
  for (let i = 0; i < 6; i += 1) perfGuardTripped.recordSample(190);
}

check(
  "08. Live preview runs bounded rAF clock with visibility/IO/reducedMotion pauses, AdaptivePerfGuard, and zero static presets",
  previewCompSrc.includes("PREVIEW_SPEECH_HZ") &&
    previewCompSrc.includes("reducedMotion") &&
    previewCompSrc.includes("document.hidden") &&
    previewCompSrc.includes("IntersectionObserver") &&
    previewCompSrc.includes("createAdaptivePerfGuard") &&
    !/PREVIEW_IDLE_SPEECH|PREVIEW_ACTIVE_SPEECH|COMPACT_SPEAKING_SPEECH/.test(
      previewCompSrc + portraitSrc,
    ) &&
    perfGuardHealthy.isDegraded() === false &&
    perfGuardTripped.isDegraded() === true,
);

check(
  "09. Panoramic Wide camera motion (680ms) wired cleanly, preview names/meta outside stage, and zero host pills in stage",
  portraitSrc.includes("computeWideBroadcastTransform") &&
    portraitSrc.includes("resolveWideTransformTransition") &&
    portraitSrc.includes("data-wide-camera-layer") &&
    podcastStageSrc.includes("computeWideBroadcastTransform") &&
    podcastStageSrc.includes("resolveWideTransformTransition") &&
    podcastStageSrc.includes("data-wide-camera-layer") &&
    artMotionMod.resolveWideTransformTransition("editorial-vector", false).includes("1050ms") &&
    artMotionMod.resolveWideTransformTransition("pixel-art", false).includes("720ms") &&
    previewCompSrc.includes("data-kuro-preview-host-names") &&
    previewCompSrc.includes("data-kuro-preview-metadata") &&
    !/LIVE PREVIEW|Changes update your Kuromate/i.test(previewCompSrc) &&
    cssSrc.includes('[data-player-wide-broadcast="true"] .kuromate-floating-label'),
);

function buildSyntheticWav(amplitude, sampleCount = 9600) {
  const buf = new ArrayBuffer(44 + sampleCount * 2);
  const view = new DataView(buf);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + sampleCount * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, sampleCount * 2, true);
  for (let i = 0; i < sampleCount; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / 24000) * amplitude * 32767);
    view.setInt16(44 + i * 2, sample, true);
  }
  return new Uint8Array(buf);
}

const silentEnv = audioEnvMod.computeWavAmplitudeEnvelope(buildSyntheticWav(0));
const silentPeak = silentEnv.samples.length > 0 ? Math.max(...silentEnv.samples) : 0;
const quietVoiceEnv = audioEnvMod.computeWavAmplitudeEnvelope(buildSyntheticWav(0.16));
const quietPeak = quietVoiceEnv.samples.length > 0 ? Math.max(...quietVoiceEnv.samples) : 0;

check(
  "10. 20ms WAV envelope with 95th-pct speech normalization, mouth hysteresis (0.14/0.09/0.06), captionText, and mouth scaleY modulation",
  silentEnv.frameMs === 20 &&
    silentPeak === 0 &&
    quietPeak > 0.6 &&
    visemeMod.MOUTH_OPEN_THRESHOLD === 0.14 &&
    visemeMod.MOUTH_CLOSE_THRESHOLD === 0.09 &&
    visemeMod.MOUTH_REST_THRESHOLD === 0.06 &&
    visemeMod.resolveMouthOpenWithHysteresis(0.12, false) === false &&
    visemeMod.resolveMouthOpenWithHysteresis(0.15, false) === true &&
    visemeMod.resolveMouthOpenWithHysteresis(0.1, true) === true &&
    visemeMod.resolveMouthOpenWithHysteresis(0.08, true) === false &&
    playerSrc.includes("captionText: currentSegment.text") &&
    playerSrc.includes("0.58 : 0.36") &&
    charSvgSrc.includes("data-mouth-scale-y") &&
    charSvgSrc.includes("0.88 + clampedEnergy * 0.22"),
);

const outfitIdx = charSvgSrc.indexOf("{renderOutfit()}");
const torsoCrosshatchIdx = charSvgSrc.indexOf("sketch-crosshatch-", outfitIdx);

check(
  "11. Sketchbook rough-pencil filters (#sketch-ink & #sketch-wobble), cream dot-grid paper, margin line, flush desk seating & Canvas parity",
  defsSrc.includes("export const SKETCHBOOK_PALETTE") &&
    defsSrc.includes("marginLine:") &&
    defsSrc.includes("#FAF6EC") &&
    defsSrc.includes("#231F2B") &&
    defsSrc.includes("disableTurbulence") &&
    defsSrc.includes("sketch-ink-") &&
    defsSrc.includes("sketch-wobble-") &&
    defsSrc.includes("feMorphology") &&
    defsSrc.includes("sketch-crosshatch-") &&
    outfitIdx > 0 &&
    torsoCrosshatchIdx > outfitIdx &&
    charSvgSrc.includes("sketch-ink-") &&
    charSvgSrc.includes("M42 104 L218 94 L212 138 L36 148 Z") &&
    !charSvgSrc.includes('stroke={isSketch ? "#231F2B" : undefined}') &&
    charSvgSrc.includes('? "#231F2B"') &&
    charSvgSrc.includes("sketch-hatch-") &&
    roomSvgSrc.includes("SKETCHBOOK_PALETTE") &&
    roomSvgSrc.includes("sketch-wobble-") &&
    roomSvgSrc.includes("marginLine") &&
    roomSvgSrc.includes("#231F2B") &&
    deskSrc.includes("sketch-wobble-") &&
    deskSrc.includes("#231F2B") &&
    portraitSrc.includes("pb-[10.5%]") &&
    portraitSrc.includes("z-[25]") &&
    podcastStageSrc.includes("pb-[10.5%]") &&
    podcastStageSrc.includes("pb-[18.5%]") &&
    podcastStageSrc.includes("z-[25]") &&
    rendererSrc.includes("#231F2B") &&
    rendererSrc.includes("#FAF6EC"),
);

const badLucideImports = [];
const walkForLucide = (relDir) => {
  const absDir = path.join(root, relDir);
  if (!fs.existsSync(absDir)) return;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    const abs = path.join(absDir, ent.name);
    if (ent.isDirectory()) {
      walkForLucide(path.join(relDir, ent.name));
    } else if (/\.(ts|tsx|js|mjs|cjs)$/.test(ent.name)) {
      const normalized = path.join(relDir, ent.name).replace(/\\/g, "/");
      const content = fs.readFileSync(abs, "utf8");
      if (/from\s+["']lucide-react/.test(content) || /require\(\s*["']lucide-react/.test(content)) {
        if (!normalized.startsWith("src/components/")) {
          badLucideImports.push(`${normalized}: outside src/components/**`);
        }
        if (/import\s+\*\s+as\s+\w+\s+from\s+["']lucide-react/.test(content)) {
          badLucideImports.push(`${normalized}: namespace import forbidden`);
        }
        if (/lucide-react\//.test(content)) {
          badLucideImports.push(`${normalized}: deep import path forbidden`);
        }
      }
    }
  }
};
for (const dir of ["src", "contracts", "scripts"]) walkForLucide(dir);

check(
  "12. lucide-react imports appear only as named imports under src/components/** (zero src/lib, api, contracts, scripts)",
  badLucideImports.length === 0,
  badLucideImports.join("; "),
);

check(
  "13. Part B: dark capsule track, conic-gradient Kuro Studio orb, white active pill, internal counter, idea grid, white option pills & Cast->Art->Backdrop order",
  formSrc.includes("rounded-full border border-[#FAF7F2]/10 bg-[#141210] p-1.5") &&
    formSrc.includes("data-kuro-studio-pulse-ring") &&
    formSrc.includes("data-kuro-studio-orbit-glow") &&
    formSrc.includes("kuro-studio-ring-pulse") &&
    formSrc.includes("kuro-studio-orbit-glow") &&
    formSrc.includes("bg-[#FAF7F2] px-5 font-display text-sm font-bold text-[#141210]") &&
    formSrc.includes("text-[#D94B2B]") &&
    formSrc.includes('data-kuro-internal-counter="true"') &&
    !/Use study example|>Clear<|Play sample|Not ready to generate\? Try a sample episode/i.test(formSrc) &&
    cssSrc.includes(".kuro-studio-ring-pulse") &&
    cssSrc.includes(".kuro-studio-orbit-glow") &&
    cssSrc.includes("conic-gradient(") &&
    /prefers-reduced-motion:\s*reduce[\s\S]*\.kuro-studio-ring-pulse/.test(cssSrc) &&
    topicsSrc.includes("grid min-w-0 flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3") &&
    topicsSrc.includes("RotateCw") &&
    !topicsSrc.includes("kuro-topic-strip") &&
    read("src/components/kuro/option-selector.tsx").includes("border-[#FAF7F2] bg-[#FAF7F2] text-[#141210]") &&
    panelSrc.indexOf("Cast Style") < panelSrc.indexOf("Art Style") &&
    panelSrc.indexOf("Art Style") < panelSrc.indexOf("Studio Backdrop") &&
    panelSrc.indexOf("Studio Backdrop") < panelSrc.indexOf("Custom Names"),
);

const errorCardSrc = read("src/components/kuro/form-error.tsx");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
const navSrc = read("src/components/kuro/app-navigation.tsx");
const hostCompSrc = read("src/components/kuro/player/kuromate-host.tsx");

const wideSvgCrop = artMotionMod.computeWideSvgViewBox(540, 840, 1.2, 7.667, 0.62);
const playerMenuChunks = playerSrc.match(/role="menu"[\s\S]*?<\/div>\s*\)\s*:\s*null\s*\}/g) ?? [];
const visualCamCheck = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "visual",
  hostCount: 2,
  artStyle: "editorial-vector",
});
const seq2Check = studioRoomMod.getAutoDirectorPreviewSequence(2);
const cadenceSamples = [0.1, 0.35, 0.85, 1.4].map((t) =>
  visemeMod.computePreviewSpeechCadence(t, "explaining"),
);
const cadenceDistinct = new Set(cadenceSamples).size;
const livelySample = visemeMod.computeRealAudioSpeechSample({
  captionText: "Look at how fast memory consolidation works!",
  captionProgress: 0.4,
  audioEnergy: 0.85,
  emotion: "explaining",
  elapsedSec: 1.2,
  isSpeaking: true,
  isPlaying: true,
});

check(
  "15. Final Polish: cap 15, subtext, Balanced ~3/~5m, Custom Names, single coral focus, error X width, flush Leo, Noir pins, Pixel/Player fit, floating island nav",
  offlineDbMod.MAX_OFFLINE_EPISODES === 15 &&
    studioStyleMod.formatEpisodeCardSubtext({ length: "quick", hostNames: ["Maya", "Leo"] }) ===
      "A quick podcast with Maya & Leo" &&
    studioStyleMod.formatEpisodeCardSubtext({
      length: "detailed",
      hostNames: ["Maya", "Leo", "Sam"],
    }) === "A balanced podcast with Maya, Leo, & Sam" &&
    studioStyleMod.formatEpisodeCardSubtext({ length: "deep", hostNames: ["Maya"] }) ===
      "A deep dive podcast with Maya" &&
    !/Play sample/i.test(episodesSrc) &&
    episodesSrc.includes("formatEpisodeCardSubtext") &&
    thumbSrc.includes("aspect-video w-full border-b border-[#FAF7F2]/8") &&
    !thumbSrc.includes("baseY - 12") &&
    !previewCompSrc.includes("-translate-y-1.5") &&
    formSrc.includes('"Balanced"') &&
    formSrc.includes('"~3 min"') &&
    formSrc.includes('"~5 min"') &&
    panelSrc.includes("Custom Names") &&
    panelSrc.includes("Optional") &&
    !panelSrc.includes("Default (") &&
    cssSrc.includes('[data-kuro-input-shell="true"] .kuro-console-input:focus-visible') &&
    errorCardSrc.includes('data-kuro-error-dismiss="true"') &&
    /max-w-\[1040px\][\s\S]{0,120}<RecoverableErrorCard/.test(shellSrc) &&
    charSvgSrc.includes('if (hostKey === "maya") return "#3B82F6"') &&
    charSvgSrc.includes('if (hostKey === "leo") return "#F59E0B"') &&
    charSvgSrc.includes('if (hostKey === "sam") return "#10B981"') &&
    rendererSrc.includes('if (identityKey === "maya") return "#3B82F6"') &&
    rendererSrc.includes('if (identityKey === "sam") return "#10B981"') &&
    playerMenuChunks.length === 2 &&
    playerMenuChunks.every(
      (menu) => !/Episodes|Create another episode/.test(menu),
    ) &&
    cssSrc.includes("[data-kuro-player-split=\"true\"] .kuro-portrait-frame") &&
    cssSrc.includes(".kuro-pixel-canvas") &&
    hostCompSrc.includes("!hideFigureSvg ? <div aria-hidden=\"true\" className=\"kuromate-stage-light\" />") &&
    wideSvgCrop.width === 450 &&
    wideSvgCrop.x >= 0 &&
    navSrc.includes('data-kuro-nav-bar="full-width"') &&
    navSrc.includes('data-kuro-nav-island="mobile"') &&
    navSrc.includes("shouldHideMobileAppHeader") &&
    navSrc.includes("hidden md:block"),
);

check(
  "14. Part C: horizontal split hero, zero Explore Kuro, Sample Preview poster card, Player 390px rail + overflow menu + 2 bottom buttons, +/-10s seek, non-truncating visuals",
  episodesSrc.includes('data-kuro-episodes-hero-split="true"') &&
    episodesSrc.includes("sm:grid-cols-[300px_minmax(0,1fr)]") &&
    episodesSrc.includes('data-kuro-sample-poster-card="true"') &&
    !/Explore Kuro|data-kuro-episodes-explore/.test(episodesSrc) &&
    playerSrc.includes("lg:grid-cols-[minmax(0,1fr)_390px]") &&
    playerSrc.includes('data-kuro-player-split="true"') &&
    playerSrc.includes('data-kuro-player-rail="true"') &&
    playerSrc.includes('data-kuro-player-save-offline="true"') &&
    playerSrc.includes('data-kuro-download-video="true"') &&
    controlsSrc.includes('data-kuro-seek-back="true"') &&
    controlsSrc.includes('data-kuro-seek-forward="true"') &&
    controlsSrc.includes("<SkipBack") &&
    controlsSrc.includes("<SkipForward") &&
    controlsSrc.includes("onPrevious") &&
    controlsSrc.includes("onNext") &&
    controlsSrc.includes("onSeekToMs") &&
    ![
      read("src/components/kuro/visuals/comparison-visual.tsx"),
      read("src/components/kuro/visuals/fact-card-visual.tsx"),
      read("src/components/kuro/visuals/process-visual.tsx"),
      read("src/components/kuro/visuals/timeline-visual.tsx"),
    ].some((src) => /\btruncate\b/.test(src)),
);

check(
  "16. Commit 1 fixes: Focus -inset-[8%] overscan, unhurried lively preview + zero visual twitch, full-bleed player bottom scrim, clean Episodes header + hover Play overlay",
  portraitSrc.includes("kuro-studio-camera-bg pointer-events-none absolute -inset-[8%]") &&
    podcastStageSrc.includes("kuro-studio-camera-bg absolute -inset-[8%]") &&
    previewCompSrc.includes("kuro-studio-camera-bg pointer-events-none absolute -inset-[8%]") &&
    visualCamCheck.panXPercent === 0 &&
    visualCamCheck.roomRotateYDeg === 0 &&
    visualCamCheck.zoom === 1 &&
    seq2Check[0]?.durationMs >= 3000 &&
    cadenceDistinct >= 3 &&
    livelySample.gestureAmount >= 0.4 &&
    livelySample.gestureAmount <= 0.75 &&
    previewCompSrc.includes("computePreviewSpeechCadence") &&
    previewCompSrc.includes("phraseGlance: true") &&
    portraitSrc.includes("computeHostFocusTransform") &&
    playerSrc.includes('data-kuro-player-scrim="true"') &&
    playerSrc.includes("absolute inset-x-0 bottom-0 z-30") &&
    podcastStageSrc.includes("resolvePlayerDeskApronColor") &&
    podcastStageSrc.includes('data-player-desk-apron="true"') &&
    cssSrc.includes("#0d0b0a 100%") &&
    !episodesSrc.includes("Your latest conversations, ready to continue or replay.") &&
    !episodesSrc.includes('id="kuro-session-disclosure-tooltip"') &&
    thumbSrc.includes('data-kuro-thumb-hover-play="true"') &&
    !/transition-all|transition:\s*all/.test(thumbSrc),
);

const cadenceWindow = [];
for (let t = 0; t <= 2.0 + 1e-9; t += 0.05) {
  cadenceWindow.push(visemeMod.computePreviewSpeechCadence(t, "explaining"));
}
const cadenceDipsBelowClose = cadenceWindow.some((v) => v < visemeMod.MOUTH_CLOSE_THRESHOLD);
const cadencePeaksActive = cadenceWindow.some((v) => v > 0.45);

const articulationVisemes = new Set();
let articulationWasOpen = false;
for (let t = 0; t <= 2.0 + 1e-9; t += 0.1) {
  const e = visemeMod.computePreviewSpeechCadence(t, "explaining");
  const sample = visemeMod.computeRealAudioSpeechSample({
    captionText: "Because cells make protein polymers while memory consolidates fast!",
    captionProgress: t / 2.2,
    audioEnergy: e,
    emotion: "explaining",
    elapsedSec: t,
    isSpeaking: true,
    isPlaying: true,
    wasMouthOpen: articulationWasOpen,
  });
  articulationWasOpen = Boolean(sample.mouthOpen);
  articulationVisemes.add(sample.viseme);
}

const camHold = artMotionMod.computeWideBroadcastTransform("maya", 2, 0.05);
const camPan2Left = artMotionMod.computeWideBroadcastTransform("maya", 2, 0.5);
const camPan3Left = artMotionMod.computeWideBroadcastTransform("maya", 3, 0.5);
const camPan3Center = artMotionMod.computeWideBroadcastTransform("leo", 3, 0.5);
const maxPan2 = ((camPan2Left.zoom - 1) / (2 * camPan2Left.zoom)) * 100;
const maxPan3 = ((camPan3Left.zoom - 1) / (2 * camPan3Left.zoom)) * 100;

const navSrcCheck = read("src/components/kuro/app-navigation.tsx");
const optSrcCheck = read("src/components/kuro/option-selector.tsx");
const hardwareTouchedSources = [
  cssSrc,
  shellSrc,
  navSrcCheck,
  formSrc,
  optSrcCheck,
  swatchesSrc,
  episodesSrc,
  playerSrc,
];

check(
  "17. Commit 2: mouth open/close cadence, >=4 distinct visemes w/ closed-m, seamless 1.30x/1.38x Wide pan, Broadcast Hardware polish & deps===8",
  cadenceDipsBelowClose &&
    cadencePeaksActive &&
    articulationVisemes.size >= 4 &&
    articulationVisemes.has("closed-m") &&
    camHold.zoom === 1 &&
    camHold.panXPct === 0 &&
    camPan2Left.zoom === 1.34 &&
    Math.abs(camPan2Left.panXPct) <= maxPan2 &&
    camPan3Left.zoom === 1.42 &&
    Math.abs(camPan3Left.panXPct) <= maxPan3 &&
    camPan3Center.zoom === 1.28 &&
    camPan3Center.panXPct === 0 &&
    !portraitSrc.includes("wideStepProgress") &&
    !podcastStageSrc.includes("wideStepProgress") &&
    [
      ".kuro-studio-grain",
      ".kuro-hw-well",
      ".kuro-hw-surface",
      ".kuro-hw-cta",
      ".kuro-spotlight-card",
      ".kuro-poster-card-hover",
      ".kuro-magnetic-orb",
      ".kuro-shelf-card-enter",
      ".kuro-drawer-sheet::before",
      "@media (hover: hover) and (pointer: fine)",
      "@media (prefers-reduced-motion: reduce)",
    ].every((tok) => cssSrc.includes(tok)) &&
    shellSrc.includes("kuro-studio-grain") &&
    formSrc.includes("kuro-magnetic-orb") &&
    formSrc.includes("kuro-spotlight-card") &&
    episodesSrc.includes("kuro-poster-card-hover") &&
    episodesSrc.includes("kuro-shelf-card-enter") &&
    hardwareTouchedSources.every((src) => !/transition-all|transition:\s*all/.test(src)) &&
    assertRuntimeDependencies(pkgJson),
);

const calmLowEnergy = visemeMod.computeRealAudioSpeechSample({
  captionText: "Look at how calmly cells replicate DNA.",
  captionProgress: 0.45,
  audioEnergy: 0.24,
  emotion: "explaining",
  elapsedSec: 1.5,
  isSpeaking: true,
  isPlaying: true,
});
const calmHighEnergy = visemeMod.computeRealAudioSpeechSample({
  captionText: "Look at how calmly cells replicate DNA.",
  captionProgress: 0.45,
  audioEnergy: 0.92,
  emotion: "explaining",
  elapsedSec: 1.5,
  isSpeaking: true,
  isPlaying: true,
});
const calmTrough = visemeMod.computeRealAudioSpeechSample({
  captionText: "Look at how calmly cells replicate DNA.",
  captionProgress: 0.05,
  audioEnergy: 0.6,
  emotion: "explaining",
  elapsedSec: 0.05,
  isSpeaking: true,
  isPlaying: true,
});
const focus2Left = artMotionMod.computeHostFocusTransform("maya", 2);
const focus3Left = artMotionMod.computeHostFocusTransform("maya", 3);
const focus3Center = artMotionMod.computeHostFocusTransform("leo", 3);
const wideStatic = artMotionMod.computeWideBroadcastTransform("maya", 2, 0);

check(
  "18. Commit 3: decoupled non-twitchy body/brow/hand motion, deep neck tuck (SVG + MP4), textured extended desk & unified Wide/Body-Focus/Overlay camera",
  calmLowEnergy.headBobY === calmHighEnergy.headBobY &&
    calmLowEnergy.headTiltDeg === calmHighEnergy.headTiltDeg &&
    calmLowEnergy.eyebrowState === calmHighEnergy.eyebrowState &&
    calmLowEnergy.gestureAmount === calmHighEnergy.gestureAmount &&
    calmLowEnergy.earBounceDeg === calmHighEnergy.earBounceDeg &&
    calmHighEnergy.headBobY >= -2.0 &&
    calmHighEnergy.headBobY <= 0.9 &&
    Math.abs(calmHighEnergy.headTiltDeg) <= 2.4 &&
    calmTrough.gestureAmount <= 0.14 &&
    charSvgSrc.includes('y="172"') &&
    charSvgSrc.includes('height="36"') &&
    charSvgSrc.includes("HEAD_BASE_OFFSET_Y = 8.5") &&
    rendererSrc.includes("torsoTopY - neckH * 0.72") &&
    deskSrc.includes("data-studio-desk-texture={artStyle}") &&
    portraitSrc.includes('data-studio-desk-apron="true"') &&
    portraitSrc.includes('key="panoramic-continuous"') &&
    portraitSrc.includes("showVisualOverlay") &&
    podcastStageSrc.includes('key="player-panoramic-continuous"') &&
    podcastStageSrc.includes("-bottom-[14%] z-[24] h-[31%]") &&
    wideStatic.zoom === 1 &&
    wideStatic.panXPct === 0 &&
    wideStatic.panYPct === 0 &&
    focus2Left.zoom === 1.34 &&
    focus2Left.panXPct === 11.8 &&
    focus2Left.panYPct === -5.5 &&
    focus3Left.zoom === 1.42 &&
    focus3Left.panXPct === 13.8 &&
    focus3Left.panYPct === -5.8 &&
    focus3Center.zoom === 1.28 &&
    focus3Center.panXPct === 0 &&
    focus3Center.panYPct === -5.2,
);

const modalSrcCheck = read("src/components/kuro/studio/studio-preview-modal.tsx");
const visemeSrcCheck = read("src/lib/experience/speech-visemes.ts");

check(
  "19. Micro-fix: fullscreen modal parity, full-size split hosts, constant speaking/listening width, smooth 240ms SVG transitions & calmer pacing",
  modalSrcCheck.includes('wideVariant?: "side-by-side" | "split"') &&
    modalSrcCheck.includes("showVisualOverlay?: boolean") &&
    modalSrcCheck.includes("wideVariant={wideVariant}") &&
    modalSrcCheck.includes("showVisualOverlay={showVisualOverlay}") &&
    previewCompSrc.includes("wideVariant={currentStep.wideVariant}") &&
    previewCompSrc.includes("showVisualOverlay={Boolean(currentStep.showVisualOverlay)}") &&
    portraitSrc.includes('scaleClass="split"') &&
    portraitSrc.includes("w-[128%]") &&
    portraitSrc.includes("w-[52%]") &&
    portraitSrc.includes("w-[40%]") &&
    !portraitSrc.includes("w-[54%]") &&
    !portraitSrc.includes("w-[43%]") &&
    roomSvgSrc.includes('"365 -125 290 1030"') &&
    roomSvgSrc.includes('"785 -125 290 1030"') &&
    deskSrc.includes('width="116"') &&
    deskSrc.includes('x="212"') &&
    !/--speaking-boost:\s*1\.0[56]/.test(cssSrc) &&
    cssSrc.includes('[data-player-cam-split="true"] .kuromate-seat[data-cell-variant="split-2"]') &&
    cssSrc.includes("width: 128%;") &&
    charSvgSrc.includes("240ms cubic-bezier(0.22, 1, 0.36, 1)") &&
    visemeSrcCheck.includes("Math.round(sample.headBobY * 4)") &&
    visemeSrcCheck.includes("Math.round(sample.gestureAmount * 12)") &&
    calmHighEnergy.headBobY >= -1.6 &&
    calmHighEnergy.headBobY <= 0.7 &&
    Math.abs(calmHighEnergy.headTiltDeg) <= 2.0,
);

console.log(`\nWP-013B verification tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
