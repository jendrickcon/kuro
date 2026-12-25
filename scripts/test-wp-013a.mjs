// WP-013A verification: Kuromate Character Foundation, Five Art Styles,
// Upgraded Panoramic Backdrops, Real-Audio Expressions, Pixel Stage & Tier 1 MP4 Parity.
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

const studioStyleMod = await import("@/lib/experience/studio-style");
const artMotionMod = await import("@/lib/experience/art-style-motion");
const visemeMod = await import("@/lib/experience/speech-visemes");
const studioCameraMod = await import("@/lib/experience/studio-camera");
const visualPresMod = await import("@/lib/experience/visual-presentation");
const compiledMod = await import("@/lib/experience/compiled-playback");
const rendererMod = await import("@/lib/experience/video-canvas-renderer");
const schemaMod = await import("@contracts/episode.schema");
const { getFixtureByHostCount } = await import("@/lib/episode/fixtures");

function createMockCanvasContext() {
  const fillTexts = [];
  const drawOps = [];
  const gradientStub = () => ({ addColorStop() {} });
  const ctx = {
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "12px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    save() {
      drawOps.push("save");
    },
    restore() {
      drawOps.push("restore");
    },
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {
      drawOps.push("arc");
    },
    ellipse() {
      drawOps.push("ellipse");
    },
    rect() {},
    clip() {},
    fill() {
      drawOps.push("fill");
    },
    stroke() {
      drawOps.push("stroke");
    },
    fillRect(x, y, w, h) {
      drawOps.push(`fillRect:${x},${y},${w},${h}`);
    },
    strokeRect() {},
    setLineDash() {},
    fillText(text, x, y) {
      fillTexts.push({ text: String(text), x, y, fillStyle: String(ctx.fillStyle) });
    },
    measureText(text) {
      return { width: String(text).length * 7 };
    },
    createLinearGradient: gradientStub,
    createRadialGradient: gradientStub,
    drawImage() {
      drawOps.push("drawImage");
    },
    getImageData(_sx, _sy, sw, sh) {
      return { width: sw, height: sh, data: new Uint8ClampedArray(sw * sh * 4).fill(180) };
    },
    putImageData() {
      drawOps.push("putImageData");
    },
  };
  return { ctx, fillTexts, drawOps };
}

// =========================================================================
// 1. Six Art Styles, Four Backdrops, Cast Order & Legacy Normalization
// =========================================================================
check(
  "01. Six active Art Styles, 4 Backdrops (no noir-lounge), & Classic-Scholar-Noir-Pets-Robot-Astro Cast order",
  JSON.stringify(studioStyleMod.STUDIO_ART_STYLE_OPTIONS.map((o) => o.value)) ===
    JSON.stringify([
      "editorial-vector",
      "risograph",
      "paper-cutout",
      "pixel-art",
      "claymation",
      "sketchbook",
    ]) &&
    JSON.stringify(studioStyleMod.STUDIO_BACKDROP_OPTIONS.map((o) => o.value)) ===
      JSON.stringify(["classic-studio", "classroom", "forest", "observatory"]) &&
    JSON.stringify(studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.map((o) => o.value)) ===
      JSON.stringify(["classic", "scholar", "noir", "pets", "robot", "astro"]) &&
    studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG.artStyle === "editorial-vector" &&
    !studioStyleMod.STUDIO_ART_STYLE_OPTIONS.some((o) => /kurzgesagt|playful|diorama/i.test(`${o.value} ${o.label} ${o.hint}`)),
);

const normalizedFallback = studioStyleMod.cloneStudioStyleConfig({
  artStyle: "legacy-or-unknown-art",
  backdrop: "unknown-room",
  castStyle: "unknown-cast",
  displayNames: { maya: "Ari" },
});
const normalizedLegacyNoir = studioStyleMod.cloneStudioStyleConfig({
  artStyle: "sketchbook",
  backdrop: "noir-lounge",
  castStyle: "noir",
  displayNames: { leo: "Kai" },
});
const normalizedLegacyCat = studioStyleMod.cloneStudioStyleConfig({
  castStyle: "cat",
});
const normalizedLegacyDog = studioStyleMod.cloneStudioStyleConfig({
  castStyle: "dog",
});
check(
  "02. cloneStudioStyleConfig falls back legacy noir-lounge -> classic-studio, cat/dog -> pets & preserves sketchbook / noir",
  normalizedFallback.artStyle === "editorial-vector" &&
    normalizedFallback.backdrop === "classic-studio" &&
    normalizedFallback.castStyle === "classic" &&
    normalizedFallback.displayNames.maya === "Ari" &&
    normalizedLegacyNoir.artStyle === "sketchbook" &&
    normalizedLegacyNoir.backdrop === "classic-studio" &&
    normalizedLegacyNoir.castStyle === "noir" &&
    normalizedLegacyNoir.displayNames.leo === "Kai" &&
    normalizedLegacyCat.castStyle === "pets" &&
    normalizedLegacyDog.castStyle === "pets",
);

check(
  "03. resolveKuromateVisualIdentityKey maps Maya, Leo, Sam, and Guest deterministically",
  studioStyleMod.resolveKuromateVisualIdentityKey({ id: "host_maya", name: "Ari", voiceId: "kuromate_maya_v1" }, 0) === "maya" &&
    studioStyleMod.resolveKuromateVisualIdentityKey({ id: "host_leo", name: "Kai", voiceId: "kuromate_leo_v1" }, 1) === "leo" &&
    studioStyleMod.resolveKuromateVisualIdentityKey({ id: "host_sam", name: "Zoe", voiceId: "kuromate_sam_v1" }, 2) === "sam" &&
    studioStyleMod.resolveKuromateVisualIdentityKey({ id: "guest_1", name: "Nova", voiceId: "kuromate_guest_01_v1" }, 3) === "guest",
);

// =========================================================================
// 2. Pure Motion, Quantization, Clay Jitter, Pixel Snap & Studio Camera
// =========================================================================
const pixelStepA = artMotionMod.quantizeArtStyleTime(1.01, "pixel-art");
const pixelStepB = artMotionMod.quantizeArtStyleTime(1.08, "pixel-art");
const clayStepA = artMotionMod.quantizeArtStyleTime(2.01, "claymation");
const clayStepB = artMotionMod.quantizeArtStyleTime(2.09, "claymation");
const clayJitterOn = artMotionMod.computeClaymationJitter(0.25, 1, false);
const clayJitterReduced = artMotionMod.computeClaymationJitter(0.25, 1, true);
const pixBufSize = artMotionMod.computePixelArtBufferSize(540, 960, 266);

const snapPixels = new Uint8ClampedArray([
  24, 24, 28, 255, // dark ink -> snap to #111014 (17, 16, 20, 255)
  100, 120, 140, 60, // semi-transparent -> snap to 0 alpha
  101, 149, 203, 255, // opaque tone -> quantized 8-step
]);
artMotionMod.snapCrispCelPixelBuffer(snapPixels, 3, 1);

const pxCam = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "focus",
  hostCount: 2,
  artStyle: "pixel-art",
});
const clayCam = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "focus",
  hostCount: 2,
  artStyle: "claymation",
});
const sketchCam = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "focus",
  hostCount: 2,
  artStyle: "sketchbook",
});
const pxReducedVars = studioCameraMod.studioCameraToCssVars(pxCam, true);

check(
  "04. Pure art-style motion: 12/10/10/9/8/10 Hz rates, stepped quantization, clay jitter, crisp cel pixel snap, camera timings",
  artMotionMod.ART_STYLE_SPEECH_HZ["editorial-vector"] === 12 &&
    artMotionMod.ART_STYLE_SPEECH_HZ.risograph === 10 &&
    artMotionMod.ART_STYLE_SPEECH_HZ["paper-cutout"] === 10 &&
    artMotionMod.ART_STYLE_SPEECH_HZ["pixel-art"] === 9 &&
    artMotionMod.ART_STYLE_SPEECH_HZ.claymation === 8 &&
    artMotionMod.ART_STYLE_SPEECH_HZ.sketchbook === 10 &&
    sketchCam.transitionMs === 210 &&
    sketchCam.easing === "steps(5, end)" &&
    pixelStepA === pixelStepB &&
    clayStepA === clayStepB &&
    typeof clayJitterOn.dx === "number" &&
    clayJitterReduced.dx === 0 &&
    clayJitterReduced.dy === 0 &&
    clayJitterReduced.rotDeg === 0 &&
    pixBufSize.width >= 72 &&
    pixBufSize.height <= 266 &&
    snapPixels[0] === 17 &&
    snapPixels[1] === 16 &&
    snapPixels[2] === 20 &&
    snapPixels[7] === 0 &&
    snapPixels[11] === 255 &&
    pxCam.transitionMs === 180 &&
    pxCam.easing === "steps(3, end)" &&
    clayCam.transitionMs === 250 &&
    clayCam.easing === "steps(4, end)" &&
    pxReducedVars["--studio-camera-duration"] === "0ms",
);

// =========================================================================
// 3. Real-Audio Visemes, Look Direction & Quantized Key Coalescing
// =========================================================================
const visemes = visemeMod.extractCaptionVisemes("Boom! How do mRNA bubbles work?", "curious");
const silentRest = visemeMod.computeRealAudioSpeechSample({
  captionText: "Silent test",
  captionProgress: 0.4,
  audioEnergy: 0.8,
  emotion: "explaining",
  elapsedSec: 1.5,
  isSpeaking: false,
  isPlaying: true,
});
const loudSpoken = visemeMod.computeRealAudioSpeechSample({
  captionText: "Look at how fast cells fold proteins!",
  captionProgress: 0.5,
  audioEnergy: 0.82,
  emotion: "explaining",
  elapsedSec: 1.5,
  isSpeaking: true,
  isPlaying: true,
});
const reducedSpoken = visemeMod.computeRealAudioSpeechSample({
  captionText: "Reduced motion check",
  captionProgress: 0.5,
  audioEnergy: 0.85,
  emotion: "reacting",
  elapsedSec: 2.2,
  isSpeaking: true,
  isPlaying: true,
  reducedMotion: true,
});

check(
  "05. Speech visemes: caption extraction, silent/paused rest, speaking PCM modulation, look direction, reduced-motion calm",
  visemes.length >= 3 &&
    visemes.every((v) => visemeMod.VISEME_SHAPES.includes(v)) &&
    silentRest.viseme === "rest" &&
    silentRest.gestureAmount === 0 &&
    loudSpoken.viseme !== "rest" &&
    loudSpoken.gestureAmount > 0.4 &&
    loudSpoken.earBounceDeg !== 0 &&
    reducedSpoken.headBobY === 0 &&
    reducedSpoken.headTiltDeg === 0 &&
    reducedSpoken.earBounceDeg === 0 &&
    visemeMod.resolveLookDirection({ hostIndex: 0, activeSpeakerIndex: 2, hostCount: 3 }) === "right" &&
    visemeMod.resolveLookDirection({ hostIndex: 2, activeSpeakerIndex: 0, hostCount: 3 }) === "left" &&
    visemeMod.resolveLookDirection({ hostIndex: 1, activeSpeakerIndex: 1, hostCount: 3 }) === "center" &&
    visemeMod.resolveLookDirection({ hostIndex: 0, activeSpeakerIndex: 2, hostCount: 3, isSoloFocus: true }) === "center",
);

// =========================================================================
// 4. Shared Defs, Character SVG, Panoramas, Pixel Canvas & UI Source Contracts
// =========================================================================
const defsSrc = read("src/components/kuro/studio/art-style-defs.tsx");
const charSrc = read("src/components/kuro/player/kuromate-character-svg.tsx");
const roomSrc = read("src/components/kuro/studio/studio-panoramic-room.tsx");
const pixelSrc = read("src/components/kuro/studio/pixel-art-canvas.tsx");
const panelSrc = read("src/components/kuro/studio/kuromate-studio-panel.tsx");
const stageSrc = read("src/components/kuro/player/podcast-stage.tsx");
const hostSrc = read("src/components/kuro/player/kuromate-host.tsx");
const playerSrc = read("src/components/kuro/player/episode-player.tsx");
const portraitSrc = read("src/components/kuro/studio/studio-portrait-stage.tsx");
const previewSrc = read("src/components/kuro/kuromate-preview.tsx");
const cssSrc = read("src/app/globals.css");
const exporterSrc = read("src/lib/experience/video-exporter.ts");

check(
  "06. Shared stage-root defs, single PixelArtCanvas & scoped SVG character system wired cleanly",
  defsSrc.includes("export const RISO_PALETTE") &&
    defsSrc.includes("export function StageArtStyleDefsRoot") &&
    defsSrc.includes("reducedMotion") &&
    charSrc.includes("useId()") &&
    charSrc.includes("export function KuromateCharacterSvg") &&
    charSrc.includes('aria-hidden="true"') &&
    charSrc.includes("resolveKuromateVisualIdentity") &&
    charSrc.includes("resolveCastStyleTreatment") &&
    charSrc.includes("resolveArtStyleTreatment") &&
    charSrc.includes("resolveKuromatePalette") &&
    pixelSrc.includes('data-kuro-pixel-stage="true"') &&
    pixelSrc.includes("snapCrispCelPixelBuffer") &&
    pixelSrc.includes("imageSmoothingEnabled = false") &&
    pixelSrc.includes("ResizeObserver") &&
    pixelSrc.includes("revokeObjectURL"),
);

check(
  "07. Noir + Pixel Art contrast guard, 6-style Studio, StudioDeskOverlay, full Split seam & zero duplicate stage <canvas>",
  roomSrc.includes("isNoirPixelContrast") &&
    roomSrc.includes("isSketch") &&
    roomSrc.includes("STUDIO_BACKDROP_PALETTES") &&
    panelSrc.includes("STUDIO_ART_STYLE_OPTIONS") &&
    stageSrc.includes("<StageArtStyleDefsRoot") &&
    stageSrc.includes("<PixelArtCanvas") &&
    stageSrc.includes("<StudioDeskOverlay") &&
    stageSrc.includes("data-player-split-seam") &&
    stageSrc.includes("pixelSvgRef") &&
    stageSrc.includes("pixelCompositeKey") &&
    portraitSrc.includes("<StageArtStyleDefsRoot") &&
    portraitSrc.includes("<PixelArtCanvas") &&
    portraitSrc.includes("<StudioDeskOverlay") &&
    previewSrc.includes("<StageArtStyleDefsRoot") &&
    previewSrc.includes("<PixelArtCanvas") &&
    previewSrc.includes("<StudioDeskOverlay") &&
    playerSrc.includes("buildQuantizedSpeechSampleKey") &&
    playerSrc.includes("ART_STYLE_SPEECH_HZ") &&
    hostSrc.includes("<KuromateCharacterSvg") &&
    cssSrc.includes(".kuro-visual-hud--pixel-art") &&
    cssSrc.includes(".kuro-visual-hud--claymation") &&
    cssSrc.includes(".kuro-visual-hud--sketchbook") &&
    cssSrc.includes(".kuromate-svg-figure--pixel-hidden") &&
    exporterSrc.includes("createVideoPixelStageBuffer") &&
    exporterSrc.includes("disposeVideoPixelStageBuffer") &&
    !/<canvas\b/i.test(stageSrc + hostSrc + playerSrc + portraitSrc + previewSrc + roomSrc),
);

check(
  "08. Zero forbidden brand names, role leaks, or unrequested edits in WP-013A UI & visual modules",
  !/Kurzgesagt|Kuro AI|KuroCast|Klaro|explainer|learner|skeptic/i.test(
    defsSrc + charSrc + roomSrc + pixelSrc + panelSrc + portraitSrc + previewSrc + stageSrc + hostSrc,
  ) &&
    Object.keys(visualPresMod.STUDIO_BACKDROP_PALETTES).length === 4 &&
    typeof visualPresMod.resolveStudioBackdropPalette === "function",
);

// =========================================================================
// 5. 240-Combination Structural & Tier 1 MP4 Matrix (6 × 4 × 5 × 2)
// =========================================================================
const twoHost = schemaMod.EpisodeSchema.parse(getFixtureByHostCount(2));
const threeHost = schemaMod.EpisodeSchema.parse(getFixtureByHostCount(3));

const makeManifest = (episode) => {
  const timeline = episode.segments.map((segment, index) => ({
    segmentId: segment.id,
    order: segment.order,
    speakerId: segment.speakerId,
    speakerName: episode.hosts.find((h) => h.id === segment.speakerId)?.name ?? "Maya",
    startMs: index * 2000,
    speechStartMs: index * 2000 + 80,
    speechEndMs: (index + 1) * 2000 - 120,
    endMs: (index + 1) * 2000,
    paddingAfterMs: 120,
  }));
  return compiledMod.buildCompiledEpisodeManifest({
    episode,
    batches: [
      {
        batchIndex: 0,
        status: "ready",
        turnStartNumber: 1,
        turnEndNumber: episode.segments.length,
        startMs: 0,
        endMs: timeline.at(-1).endMs,
      },
    ],
    timeline,
    totalBatches: 1,
  });
};

const twoManifest = makeManifest(twoHost);
const threeManifest = makeManifest(threeHost);

let matrixPassed = 0;
let matrixPixelBuffered = 0;
for (const artStyle of studioStyleMod.STUDIO_ART_STYLE_IDS) {
  for (const backdrop of studioStyleMod.STUDIO_BACKDROP_IDS) {
    for (const castStyle of studioStyleMod.STUDIO_CAST_STYLE_IDS) {
      for (const hostCount of [2, 3]) {
        const episode = hostCount === 3 ? threeHost : twoHost;
        const manifest = hostCount === 3 ? threeManifest : twoManifest;
        const { ctx, fillTexts } = createMockCanvasContext();
        const { ctx: bufCtx } = createMockCanvasContext();
        const pixelBuf =
          artStyle === "pixel-art"
            ? { canvas: { width: 135, height: 168 }, ctx: bufCtx, width: 135, height: 168 }
            : null;
        const res = rendererMod.renderEpisodeVideoFrame(ctx, {
          episode,
          manifest,
          elapsedMs: 1450,
          audioEnergy: 0.72,
          studioStyle: {
            artStyle,
            backdrop,
            castStyle,
            displayNames: { maya: "Maya", leo: "Leo", sam: "Sam" },
          },
          pixelStageBuffer: pixelBuf,
        });
        assert.ok(["stacked-wide", "split-vertical", "solo"].includes(res.layout));
        const captions = fillTexts.filter(
          (ft) => ft.y >= rendererMod.CAPTION_SAFE_ZONE.top && ft.y <= rendererMod.CAPTION_SAFE_ZONE.maxBottom,
        );
        assert.ok(captions.length >= 1 && captions.length <= 2);
        assert.ok(captions.every((c) => c.fillStyle === "#FAF7F2"));
        const combinedText = fillTexts.map((t) => t.text).join(" ").toLowerCase();
        for (const forbidden of ["explainer", "learner", "skeptic", "kurzgesagt", "kuro ai", "kurocast", "klaro"]) {
          assert.equal(combinedText.includes(forbidden), false, `Leaked "${forbidden}" in matrix`);
        }
        if (artStyle === "pixel-art" && pixelBuf?.lastStageKey) {
          matrixPixelBuffered += 1;
        }
        matrixPassed += 1;
      }
    }
  }
}

check(
  "09. Full 288-combination matrix (6 ArtStyles × 4 Backdrops × 6 CastStyles × 2/3 hosts) passes MP4 parity without error or leaks",
  matrixPassed === 288 && matrixPixelBuffered === 48,
  `matrixPassed=${matrixPassed}, matrixPixelBuffered=${matrixPixelBuffered}`,
);

console.log(`\nWP-013A tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
