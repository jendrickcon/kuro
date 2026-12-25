// WP-013C comprehensive verification across all 4 phases:
// Phase 1: Plush 3D Kuro engine, living 2.5D SVG Kuro (direct-DOM parallax), Home *POOF!* & Splash (zero Skip)
// Phase 2: Panoramic Loading Studio, honest real-milestone progress, breakout overlay (never auto-docking at 100%),
//          background compilation browsing, and upgraded 2.5D Floating Island
// Phase 3: Translucent 6-Art-Style + Noir Visual Monitor, shared VisualSymbolSvg, Create Preview & MP4 Canvas parity
// Phase 4: Vicinity spotlight (130px) + slow magnetic orb (115px / 420ms), inline Length pills (zero ✓/○),
//          rounded-full sweep, zero transition-all, zero external assets, and exact approved dependency allowlist.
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

const physicsMod = await import("@/lib/experience/mascot-3d/plush-physics");
const loadingMod = await import("@/lib/episode/unified-loading-state");
const navMod = await import("@/lib/experience/navigation");
const proximityMod = await import("@/lib/experience/use-proximity-field");
const rendererMod = await import("@/lib/experience/video-canvas-renderer");
const compiledMod = await import("@/lib/experience/compiled-playback");
const studioStyleMod = await import("@/lib/experience/studio-style");
const artMotionMod = await import("@/lib/experience/art-style-motion");
const { getFixtureByHostCount } = await import("@/lib/episode/fixtures");

function createMockCanvasContext() {
  const fillStyles = [];
  const strokeStyles = [];
  const fillTexts = [];
  let curFill = "";
  let curStroke = "";
  const gradientStub = () => ({ addColorStop() {} });
  const ctx = {
    get fillStyle() {
      return curFill;
    },
    set fillStyle(val) {
      curFill = String(val);
      fillStyles.push(curFill);
    },
    get strokeStyle() {
      return curStroke;
    },
    set strokeStyle(val) {
      curStroke = String(val);
      strokeStyles.push(curStroke);
    },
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
  return { ctx, fillStyles, strokeStyles, fillTexts };
}

// =========================================================================
// PHASE 1: Plush 3D Kuro Physics, Zero External Assets, 2.5D SVG & Splash
// =========================================================================
{
  let combo = physicsMod.createInitialPoofComboState();
  let triggeredAt = -1;
  for (let i = 1; i <= 5; i += 1) {
    const res = physicsMod.registerKuroPokeCombo(combo, 1000 + i * 200);
    combo = res.next;
    if (res.triggered) triggeredAt = i;
  }

  const roomRect = { left: 100, top: 100, width: 640, height: 360 };
  const extents = { halfW: 50, topH: 58, bottomH: 62 };
  const insidePress = physicsMod.evaluateRoomWallPress(420, 280, roomRect, extents);
  const edgePress = physicsMod.evaluateRoomWallPress(104, 280, roomRect, extents);
  const escapePress = physicsMod.evaluateRoomWallPress(
    100 - physicsMod.WALL_ESCAPE_OVERSHOOT_PX - 12,
    280,
    roomRect,
    extents,
  );

  const roam0 = { ...physicsMod.createInitialRoomRoamState(), x: 0.5, y: 0.5, vx: 0.4, vy: -0.2 };
  const roam1 = physicsMod.stepRoomRoam(roam0, 0.016, 1.0);
  const free0 = { x: 0.2, y: 0.2, vx: 0.5, vy: 0.3, dragging: false, spinVel: 0 };
  const free1 = physicsMod.stepFreeRoamBody(free0, 0.016, 1.0);

  check(
    "01. Plush physics engine verifies 5-click *POOF!* combo, wall squish vs breakout escape, room roam & free-roam steps",
    triggeredAt === 5 &&
      physicsMod.WALL_ESCAPE_OVERSHOOT_PX > 20 &&
      insidePress.wallPress === 0 &&
      insidePress.shouldEscape === false &&
      edgePress.wallPress > 0 &&
      edgePress.shouldEscape === false &&
      escapePress.shouldEscape === true &&
      roam1.next.x !== roam0.x &&
      free1.x !== free0.x,
  );
}

{
  const mascotFiles = [
    "src/lib/experience/mascot-3d/types.ts",
    "src/lib/experience/mascot-3d/plush-fur.ts",
    "src/lib/experience/mascot-3d/crochet-materials.ts",
    "src/lib/experience/mascot-3d/plush-geometry.ts",
    "src/lib/experience/mascot-3d/plush-physics.ts",
    "src/lib/experience/mascot-3d/pointer-tracker.ts",
    "src/components/kuro/mascot/kuro-mascot-svg.tsx",
    "src/components/kuro/mascot/kuro-mascot-3d.tsx",
    "src/components/kuro/mascot/kuro-mascot.tsx",
    "src/components/kuro/mascot/kuro-breakout-overlay.tsx",
  ];
  const combinedMascotSrc = mascotFiles.map(read).join("\n");
  const svgSrc = read("src/components/kuro/mascot/kuro-mascot-svg.tsx");
  const splashSrc = read("src/components/kuro/splash-screen.tsx");
  const homeSrc = read("src/components/kuro/home-screen.tsx");

  check(
    "02. Procedural Plush 3D + 2.5D SVG Kuro have zero external assets, zero setState on pointermove in KuroMascotSvg, Home *POOF!* swap & zero Skip on Splash",
    !/\.(glb|gltf|hdr|png|jpg|jpeg|webp)\b|https?:\/\//i.test(combinedMascotSrc) &&
      svgSrc.includes("--kuro-px") &&
      svgSrc.includes("--kuro-py") &&
      svgSrc.includes("requestAnimationFrame") &&
      !svgSrc.includes("setParallax(") &&
      homeSrc.includes("finishMode") &&
      homeSrc.includes("handlePoofTransform") &&
      splashSrc.includes("KuroMascotSvg") &&
      !/Skip intro|<button[\s\S]*?>\s*Skip\s*<\/button>/i.test(splashSrc),
  );
}

// =========================================================================
// PHASE 2: Honest Warm-Up Progress, Panoramic Loading Studio, Breakout & Floating Island
// =========================================================================
{
  const pGen = loadingMod.computeHonestWarmupProgress({
    stage: "generating_script",
    voicesReadyCount: 0,
    voicesTargetCount: 4,
  });
  const pVal = loadingMod.computeHonestWarmupProgress({
    stage: "validating_script",
    voicesReadyCount: 0,
    voicesTargetCount: 4,
  });
  const pHalf = loadingMod.computeHonestWarmupProgress({
    stage: "compiling_quick",
    voicesReadyCount: 2,
    voicesTargetCount: 4,
  });
  const pReady = loadingMod.computeHonestWarmupProgress({
    stage: "ready_to_play",
    voicesReadyCount: 4,
    voicesTargetCount: 4,
  });
  const mPeek = loadingMod.computeWarmupSetupMilestones(pGen);
  const mVal = loadingMod.computeWarmupSetupMilestones(pVal);
  const mHalf = loadingMod.computeWarmupSetupMilestones(pHalf);
  const mReady = loadingMod.computeWarmupSetupMilestones(pReady);

  const bgNav = navMod.resolveScreenNavigation({
    currentScreen: "prepare",
    targetScreen: "episodes",
    hasActivePreparation: true,
    hasActivePlayableSession: false,
    hasAnyViewableEpisode: true,
    preserveBackgroundPreparation: true,
  });

  check(
    "03. Honest milestone progress maps generating(0.08)->validating(0.24)->compiling(0.32..0.94)->ready(1.0) and background nav preserves preparation",
    pGen === 0.08 &&
      pVal === 0.24 &&
      pHalf > 0.5 &&
      pHalf < 0.94 &&
      pReady === 1 &&
      mPeek.kuroPeeking === true &&
      mPeek.kuroPoppedIn === false &&
      mVal.kuroPoppedIn === true &&
      mVal.propsVisible === true &&
      mHalf.castArriving === true &&
      mReady.showCompletionOverlay === true &&
      bgNav.nextScreen === "episodes" &&
      bgNav.cancelActivePreparation === false,
  );
}

{
  const prepSrc = read("src/components/kuro/generation-status.tsx");
  const breakoutSrc = read("src/components/kuro/mascot/kuro-breakout-overlay.tsx");
  const islandSrc = read("src/components/kuro/episodes/floating-kuro-island.tsx");
  const episodesSrc = read("src/components/kuro/session-episodes-screen.tsx");
  const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
  const roomSrc = read("src/components/kuro/studio/studio-panoramic-room.tsx");

  check(
    "04. Loading Studio uses responsive 1:1/16:9 panoramic room, never auto-docks Kuro at 100%, zero speed toggles, and 2.5D Floating Island never shows Ready on Episodes",
    prepSrc.includes("aspect-square max-h-[48dvh]") &&
      prepSrc.includes("sm:aspect-[16/9]") &&
      prepSrc.includes('data-testid="warmup-perimeter-stroke"') &&
      prepSrc.includes('data-testid="warmup-completion-overlay"') &&
      prepSrc.includes("pointer-events-none") &&
      prepSrc.includes("Browse Episodes while loading") &&
      prepSrc.includes("Play the episode") &&
      prepSrc.includes("disabled={!display.canStartPodcast}") &&
      !/warmup-speed-toggle|1× speed|4× speed|loading-studio-sim/.test(prepSrc) &&
      breakoutSrc.includes("Dock Kuro back") &&
      breakoutSrc.includes("KuroMascot") &&
      !breakoutSrc.includes('from "three"') &&
      roomSrc.includes('if (panoramicLandscape) return "220 90 1000 562.5"') &&
      islandSrc.includes("KuroMascotSvg") &&
      islandSrc.includes("overflow-visible") &&
      episodesSrc.includes('mode="cooking"') &&
      episodesSrc.includes("mobileCentered") &&
      shellSrc.includes('? "cooking"') &&
      shellSrc.includes(': "hidden";'),
  );
}

// =========================================================================
// PHASE 3: Translucent 6-Art-Style + Noir Visual Monitor & MP4 Canvas Parity
// =========================================================================
{
  const symbolSrc = read("src/components/kuro/visuals/visual-symbol-svg.tsx");
  const monitorSrc = read("src/components/kuro/player/contextual-monitor.tsx");
  const portraitSrc = read("src/components/kuro/studio/studio-portrait-stage.tsx");
  const podcastStageSrc = read("src/components/kuro/player/podcast-stage.tsx");
  const cssSrc = read("src/app/globals.css");

  const expectedHudFills = {
    "editorial-vector": "rgba(20, 18, 22, 0.72)",
    risograph: "rgba(247, 238, 221, 0.82)",
    "paper-cutout": "rgba(246, 239, 225, 0.84)",
    "pixel-art": "rgba(20, 23, 46, 0.80)",
    claymation: "rgba(245, 237, 224, 0.82)",
    sketchbook: "rgba(250, 246, 236, 0.80)",
  };

  const ep = getFixtureByHostCount(2);
  const patchedEp = {
    ...ep,
    segments: ep.segments.map((s, idx) =>
      idx === 0
        ? {
            ...s,
            visualCue: {
              type: "process",
              title: "Signal Flow",
              steps: [
                { label: "Sense", description: "Capture input" },
                { label: "Route", description: "Encode context" },
                { label: "Speak", description: "Deliver clarity" },
              ],
            },
          }
        : s,
    ),
  };
  const manifest = compiledMod.buildCompiledEpisodeManifest({
    episode: patchedEp,
    batches: [
      {
        batchIndex: 0,
        status: "ready",
        timeline: patchedEp.segments.map((s, idx) => ({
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
    timeline: patchedEp.segments.map((s, idx) => ({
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

  const matchedStyles = [];
  for (const [artStyle, expectedFill] of Object.entries(expectedHudFills)) {
    const mock = createMockCanvasContext();
    rendererMod.renderEpisodeVideoFrame(mock.ctx, {
      episode: patchedEp,
      manifest,
      studioStyle: { artStyle, castStyle: "classic", backdrop: "classic-studio", displayNames: {} },
      elapsedMs: 1400,
      audioEnergy: 0.5,
    });
    if (mock.fillStyles.includes(expectedFill)) {
      matchedStyles.push(artStyle);
    }
  }
  const noirDarkMock = createMockCanvasContext();
  rendererMod.renderEpisodeVideoFrame(noirDarkMock.ctx, {
    episode: patchedEp,
    manifest,
    studioStyle: { artStyle: "editorial-vector", castStyle: "noir", backdrop: "classic-studio", displayNames: {} },
    elapsedMs: 1400,
    audioEnergy: 0.5,
  });
  const noirLightMock = createMockCanvasContext();
  rendererMod.renderEpisodeVideoFrame(noirLightMock.ctx, {
    episode: patchedEp,
    manifest,
    studioStyle: { artStyle: "paper-cutout", castStyle: "noir", backdrop: "classic-studio", displayNames: {} },
    elapsedMs: 1400,
    audioEnergy: 0.5,
  });

  check(
    "05. Translucent 6-Art-Style + Noir Visual Monitor renders across live UI, Create Preview & MP4 Canvas with Paper tape, Pixel corners & Sketchbook margin/highlighter",
    symbolSrc.includes("VISUAL_SYMBOLS") &&
      symbolSrc.includes("normalizeVisualSymbolName") &&
      monitorSrc.includes('data-visual-paper-tape="true"') &&
      monitorSrc.includes('data-visual-pixel-corners="true"') &&
      monitorSrc.includes('data-visual-sketch-margin="true"') &&
      monitorSrc.includes('data-visual-sketch-highlighter="true"') &&
      monitorSrc.includes("kuro-visual-hud--noir") &&
      portraitSrc.includes("<ContextualMonitor") &&
      podcastStageSrc.includes("castStyle={studioStyle.castStyle}") &&
      cssSrc.includes(".kuro-visual-hud--noir") &&
      cssSrc.includes("backdrop-filter: blur(6px);") &&
      matchedStyles.length === 6 &&
      noirDarkMock.fillStyles.includes("rgba(22, 23, 28, 0.76)") &&
      noirLightMock.fillStyles.includes("rgba(239, 236, 230, 0.82)"),
    `matchedStyles=${matchedStyles.join(",")}`,
  );
}

// =========================================================================
// PHASE 4: Vicinity Proximity Math, Inline Pills, rounded-full & Guardrails
// =========================================================================
{
  const rect = { left: 200, top: 200, width: 100, height: 100 };
  const distInside = proximityMod.computeRectDistance(250, 250, rect);
  const distNear = proximityMod.computeRectDistance(365, 250, rect); // 65px outside right edge
  const distFar = proximityMod.computeRectDistance(500, 250, rect); // 200px outside
  const alphaInside = proximityMod.computeSpotlightAlpha(distInside);
  const alphaNear = proximityMod.computeSpotlightAlpha(distNear);
  const alphaFar = proximityMod.computeSpotlightAlpha(distFar);

  const orbRect = { left: 200, top: 200, width: 48, height: 48 };
  const magNear = proximityMod.computeMagneticOffset(280, 224, orbRect); // 56px from center, 32px from edge
  const magFar = proximityMod.computeMagneticOffset(450, 224, orbRect);

  check(
    "06. Vicinity spotlight (130px) & magnetic orb (115px, max 5.5px) pure math computes smooth bounded falloff",
    proximityMod.SPOTLIGHT_VICINITY_RADIUS_PX === 130 &&
      proximityMod.MAGNETIC_ORB_VICINITY_RADIUS_PX === 115 &&
      proximityMod.MAGNETIC_ORB_MAX_PULL_PX === 5.5 &&
      distInside === 0 &&
      distNear === 65 &&
      alphaInside === 1 &&
      alphaNear > 0 &&
      alphaNear < 1 &&
      alphaFar === 0 &&
      magNear.x > 0 &&
      magNear.x <= 5.5 &&
      Math.abs(magNear.y) < 0.01 &&
      magFar.x === 0 &&
      magFar.y === 0,
  );
}

{
  const cssSrc = read("src/app/globals.css");
  const formSrc = read("src/components/kuro/creation-form.tsx");
  const episodesSrc = read("src/components/kuro/session-episodes-screen.tsx");
  const optSrc = read("src/components/kuro/option-selector.tsx");
  const studioPanelSrc = read("src/components/kuro/studio/kuromate-studio-panel.tsx");
  const topicsSrc = read("src/components/kuro/create/suggested-topics.tsx");
  const errSrc = read("src/components/kuro/form-error.tsx");
  const homeSrc = read("src/components/kuro/home-screen.tsx");
  const playerSrc = read("src/components/kuro/player/episode-player.tsx");
  const uploadSrc = read("src/components/kuro/module-upload.tsx");
  const pkgJson = JSON.parse(read("package.json"));

  check(
    "07. Vicinity CSS vars, 420ms magnetic orb, inline rounded-full Length pills (zero ✓/○), rounded-full sweep, zero transition-all & approved runtime deps",
    cssSrc.includes("opacity: var(--kuro-spot-alpha, 0);") &&
      cssSrc.includes("320px circle at var(--kuro-spot-x, 50%) var(--kuro-spot-y, 50%)") &&
      cssSrc.includes("transition-duration: 420ms;") &&
      formSrc.includes("useProximityField") &&
      formSrc.includes('data-kuro-spotlight="true"') &&
      formSrc.includes('data-kuro-studio-orb="true"') &&
      episodesSrc.includes("useProximityField") &&
      episodesSrc.includes('data-kuro-spotlight="true"') &&
      !optSrc.includes("✓") &&
      !optSrc.includes("○") &&
      optSrc.includes("({opt.hint})") &&
      optSrc.includes("rounded-full") &&
      studioPanelSrc.includes('data-kuro-input-shell="true"') &&
      studioPanelSrc.includes("rounded-full border bg-[#141210]") &&
      topicsSrc.includes("rounded-full") &&
      errSrc.includes("rounded-full") &&
      homeSrc.includes("rounded-full") &&
      playerSrc.includes("rounded-full bg-[#D94B2B]") &&
      !/transition-all|transition:\s*all/.test(
        cssSrc +
          formSrc +
          episodesSrc +
          optSrc +
          studioPanelSrc +
          topicsSrc +
          errSrc +
          homeSrc +
          playerSrc +
          uploadSrc,
      ) &&
      assertRuntimeDependencies(pkgJson) &&
      Object.keys(pkgJson.devDependencies).length === 9 &&
      studioStyleMod.STUDIO_ART_STYLE_OPTIONS.length === 6 &&
      studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.length === 6 &&
      studioStyleMod.STUDIO_BACKDROP_OPTIONS.length === 4,
  );

  const heroArticleMatch = episodesSrc.match(
    /<article[\s\S]*?data-kuro-episodes-hero-split="true"[\s\S]*?>/,
  );
  check(
    "08. Commit 5 sync + polish: inline +->x PDF/DOCX upload pill with Kuro tooltip (no native title) and unclipped directional Episodes menu",
    uploadSrc.includes('data-kuro-upload-toggle="true"') &&
      uploadSrc.includes('data-kuro-upload-trigger="true"') &&
      uploadSrc.includes('data-kuro-upload-tooltip="true"') &&
      uploadSrc.includes('role="tooltip"') &&
      uploadSrc.includes("4 MB · 30 pages") &&
      uploadSrc.includes("Processed in memory. Excerpts sent only when you create.") &&
      uploadSrc.includes("Drop PDF or DOCX here") &&
      !/\btitle=/.test(uploadSrc) &&
      formSrc.includes("{toolbar}") &&
      formSrc.includes("{dropOverlay}") &&
      formSrc.includes("disabled={isSubmitting || !!plan?.locked}") &&
      episodesSrc.includes('placement?: "down" | "up"') &&
      episodesSrc.includes('placement="down"') &&
      episodesSrc.includes('placement === "down" ? "top-full mt-2" : "bottom-full mb-2"') &&
      Boolean(heroArticleMatch) &&
      !heroArticleMatch[0].includes("overflow-hidden"),
  );

  // =========================================================================
  // 4-SPLIT FINAL POLISH PASS CHECKS (Splits 1, 2, 3 & 4)
  // =========================================================================
  const mascotSvgSrc = read("src/components/kuro/mascot/kuro-mascot-svg.tsx");
  const poofSvgSrc = read("src/components/kuro/mascot/kuro-poof-burst.tsx");
  const mascot3dSrc = read("src/components/kuro/mascot/kuro-mascot-3d.tsx");
  const mascotWrapSrc = read("src/components/kuro/mascot/kuro-mascot.tsx");
  const bubbleSrc = read("src/components/kuro/mascot/speech-bubble.tsx");
  const charSvgSrc = read("src/components/kuro/player/kuromate-character-svg.tsx");
  const roomSrc = read("src/components/kuro/studio/studio-panoramic-room.tsx");
  const navSrc = read("src/components/kuro/app-navigation.tsx");
  const prepSrc = read("src/components/kuro/generation-status.tsx");
  const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
  const islandSrc = read("src/components/kuro/episodes/floating-kuro-island.tsx");

  const hasBlinkTransformCollision = /<g[^>]*transform=[^>]*kuro-25d-blink|<g[^>]*kuro-25d-blink[^>]*transform=/.test(
    mascotSvgSrc,
  );
  const catNormalized = studioStyleMod.cloneStudioStyleConfig({ castStyle: "cat" });
  const dogNormalized = studioStyleMod.cloneStudioStyleConfig({ castStyle: "dog" });
  const astroActive = artMotionMod.computeAstroZeroGravityMotion(1.2, 0, false);
  const astroReduced = artMotionMod.computeAstroZeroGravityMotion(1.2, 0, true);

  check(
    "09. Splits 1-3: SVG Kuro eye-blink separation, KuroPoofBurstSvg, dynamic bubble, intertwining squircles, shorter necks, 6 Cast Styles + Astro zero-G & grounded backdrops",
    !hasBlinkTransformCollision &&
      poofSvgSrc.includes("export function KuroPoofBurstSvg") &&
      mascot3dSrc.includes("<KuroPoofBurstSvg") &&
      mascotWrapSrc.includes("<KuroPoofBurstSvg") &&
      bubbleSrc.includes("w-fit") &&
      cssSrc.includes("kuro-splash-wordmark-enter 420ms var(--kuro-ease-out) 240ms") &&
      !homeSrc.includes("Meet your Kuromates") &&
      !homeSrc.includes("Customize in Studio") &&
      homeSrc.includes('data-kuro-pixar-k="true"') &&
      homeSrc.includes('data-kuro-venn-cluster="true"') &&
      charSvgSrc.includes("HEAD_BASE_OFFSET_Y = 8.5") &&
      charSvgSrc.includes('y="172"') &&
      charSvgSrc.includes('height="36"') &&
      JSON.stringify(studioStyleMod.STUDIO_CAST_STYLE_IDS) ===
        JSON.stringify(["classic", "scholar", "noir", "pets", "robot", "astro"]) &&
      catNormalized.castStyle === "pets" &&
      dogNormalized.castStyle === "pets" &&
      astroActive.floatY !== 0 &&
      astroReduced.floatY === 0 &&
      astroReduced.rollDeg === 0 &&
      !roomSrc.includes('cx="720" cy="340" r="28"') &&
      roomSrc.includes('x="524" y="462" width="392"') &&
      roomSrc.includes('height="348"') &&
      roomSrc.includes('cx="774" cy="192"') &&
      roomSrc.includes('y="518" width="336"'),
  );

  check(
    "10. Split 4 + WP-015 cleanup: empty #episodes dedup + perched Kuro CTA, 3s fading topic alert, encapsulated upload capsule, header scrim, temporary 5-click mock loading removed & uniform 1:1 perimeter",
    episodesSrc.includes('testId="episodes-empty-cta-kuro-svg"') &&
      episodesSrc.includes("pl-[88px]") &&
      episodesSrc.includes("h-[84px] w-[84px] overflow-visible sm:-top-10 sm:left-1 sm:h-[98px] sm:w-[98px]") &&
      islandSrc.includes("-translate-y-1/2") &&
      !formSrc.includes('id="kuro-create-lock-reason"') &&
      formSrc.includes('data-kuro-topic-alert="true"') &&
      formSrc.includes("text-[#FF7B6B]") &&
      uploadSrc.includes('data-kuro-upload-capsule="true"') &&
      uploadSrc.includes("kuro-upload-capsule-track") &&
      uploadSrc.includes("inert={!isUploadOpen}") &&
      navSrc.includes('data-kuro-sticky-header="true"') &&
      navSrc.includes("sticky top-0 z-40 w-full") &&
      navSrc.includes("relative z-40 w-full border-b") &&
      navSrc.includes('data-kuro-nav-bar="full-width"') &&
      !navSrc.includes("onLogoEasterEgg") &&
      !shellSrc.includes("buildMockLoadingPreviewView") &&
      !shellSrc.includes("MOCK_LOADING_TOTAL_MS") &&
      !prepSrc.includes('data-testid="warmup-preview-mode-badge"') &&
      !prepSrc.includes("Preview Mode · 30s Mock") &&
      prepSrc.includes("ResizeObserver") &&
      prepSrc.includes('data-testid="warmup-completion-overlay"') &&
      !prepSrc.includes("<span>Episode Ready</span>"),
  );

  // =========================================================================
  // PARITY & INTERACTION POLISH CHECKS (Commits 10, 11 & 12)
  // =========================================================================
  const deskSrc = read("src/components/kuro/studio/studio-desk-overlay.tsx");
  const portraitSrc2 = read("src/components/kuro/studio/studio-portrait-stage.tsx");
  const podcastSrc2 = read("src/components/kuro/player/podcast-stage.tsx");
  const videoRendererSrc = read("src/lib/experience/video-canvas-renderer.ts");
  const breakoutSrc2 = read("src/components/kuro/mascot/kuro-breakout-overlay.tsx");
  const crochetSrc = read("src/lib/experience/mascot-3d/crochet-materials.ts");

  check(
    "11. Commit 10: responsive Player % sizing, wide-3 camera/desk, true 3-host multi-cam Split (zero panning), MP4 continuous parity & morphing Create/Studio capsule",
    cssSrc.includes('[data-player-wide-broadcast="true"] .kuromate-seat .kuromate-svg-figure') &&
      cssSrc.includes('[data-player-cam-split="true"] .kuro-studio-camera-bg') &&
      cssSrc.includes("transform: none !important;") &&
      cssSrc.includes(".kuro-workspace-label-track--open") &&
      roomSrc.includes('if (cameraMode === "wide-3") return "220 -340 1000 1520"') &&
      deskSrc.includes('isWide3') &&
      deskSrc.includes('"-70 46 680 176"') &&
      portraitSrc2.includes("data-multicam-bench-row={rowIdx}") &&
      portraitSrc2.includes('mode="strip"') &&
      portraitSrc2.includes('mode={hosts.length === 3 ? "wide-3" : "wide"}') &&
      podcastSrc2.includes("data-multicam-bench-row={rowIdx}") &&
      podcastSrc2.includes('cameraMode={hostCount === 3 ? "wide-3" : "wide"}') &&
      videoRendererSrc.includes("renderContinuousStudioScene") &&
      videoRendererSrc.includes("renderContinuousStudioDesk") &&
      formSrc.includes("kuro-workspace-label-track") &&
      formSrc.includes("kuro-workspace-slot-btn"),
  );

  check(
    "12. Commit 11/14: Loading Studio continuous progress + quarterly pause glow, 2s non-grabbable swaying peek->jump, localized radial corner glow, bottom-right dock & centered bigger islands",
    prepSrc.includes("QUARTERLY_PROGRESS_CEILINGS") &&
      prepSrc.includes("KURO_PEEK_HOLD_MS = 2000") &&
      prepSrc.includes("if (!kuroIsCentered || isKuroEscaped) return;") &&
      prepSrc.includes("computeWarmupSetupMilestones(effectiveVisualProgress)") &&
      prepSrc.includes("showCompletionOverlay: isReady") &&
      prepSrc.includes('data-warmup-checkpoint-glow="true"') &&
      prepSrc.includes("radial-gradient(ellipse 48% 52% at") &&
      prepSrc.includes("studioRect={studioRect}") &&
      cssSrc.includes(".kuro-warmup-perimeter-shimmer") &&
      breakoutSrc2.includes('data-dock-placement="bottom-right"') &&
      !breakoutSrc2.includes("fixed top-[72px] left-1/2") &&
      islandSrc.includes('data-floating-kuro-centered="true"') &&
      islandSrc.includes("md:w-[376px]") &&
      islandSrc.includes("md:min-h-[58px]") &&
      !episodesSrc.includes("or try the Sample Preview below"),
  );

  check(
    "13. Commit 12/13: zero-blink Home Kuro, Pixar-lamp K Easter egg -> borderless floating Venn circles (1050ms hover revert, mobile 5s peek) & liquid Create/Studio capsule",
    !mascotWrapSrc.includes("suppressSvgDuringVerifiedReload") &&
      !mascotWrapSrc.includes("resumedVerified3D") &&
      crochetSrc.includes("crochetCanvasCache") &&
      crochetSrc.includes("new THREE.CanvasTexture(canvas)") &&
      homeSrc.includes("export function cycleUniqueHostCombo") &&
      homeSrc.includes('data-kuro-pixar-k="true"') &&
      homeSrc.includes('data-kuro-venn-cluster="true"') &&
      homeSrc.includes('data-kuro-venn-orb={spec.key}') &&
      homeSrc.includes("HOST_HOVER_REVERT_DELAY_MS = 1050") &&
      homeSrc.includes('data-kuro-mobile-host-peek=') &&
      homeSrc.includes("HOST_ORB_LOCK_MS = 5000") &&
      !/onPointerMove|onMouseMove/.test(homeSrc) &&
      cssSrc.includes(".kuro-pixar-k-hop--idle") &&
      cssSrc.includes(".kuro-venn-drift-0") &&
      cssSrc.includes(".kuro-mobile-host-peek") &&
      formSrc.includes("{isCreateMode ? (") &&
      cssSrc.includes(".kuro-workspace-bar--studio .kuro-workspace-slot--right"),
  );

  // Commit 14 unit tests: wall & viewport bounce impact squash + ragdoll spin & self-righting
  const roomBounce = physicsMod.stepRoomRoam(
    {
      ...physicsMod.createInitialRoomRoamState(),
      x: 0.905,
      y: 0.5,
      vx: 0.95,
      vy: 0.15,
      angularVel: 200,
    },
    0.016,
    1.0,
  );
  let settledRoom = roomBounce.next;
  settledRoom = { ...settledRoom, vx: 0.01, vy: 0.01 };
  for (let i = 0; i < 60; i += 1) {
    settledRoom = physicsMod.stepRoomRoam(settledRoom, 0.02, 1.0 + i * 0.02).next;
  }

  const freeBounce = physicsMod.stepFreeRoamBody(
    {
      x: 0.908,
      y: 0.5,
      vx: 1.05,
      vy: 0.1,
      dragging: false,
      spinVel: 2,
      angularVel: 240,
    },
    0.016,
    1.0,
  );
  let settledFree = { ...freeBounce, vx: 0.01, vy: 0.01 };
  for (let i = 0; i < 60; i += 1) {
    settledFree = physicsMod.stepFreeRoamBody(settledFree, 0.02, 1.0 + i * 0.02);
  }

  check(
    "14. Commit 14: breakout z-50 > z-40 dock, click-tickle + 5-click *POOF!* sync, elastic bounce squash-and-stretch, ragdoll spin self-righting & centered Episodes CTA",
    breakoutSrc2.includes('data-testid="breakout-kuro-actor"') &&
      breakoutSrc2.includes("pointer-events-auto absolute z-50") &&
      breakoutSrc2.includes("z-40 flex max-w-[calc(100vw-1.5rem)] items-center") &&
      breakoutSrc2.includes("registerKuroPokeCombo") &&
      breakoutSrc2.includes("onToggleFinishMode") &&
      breakoutSrc2.includes("pokeSignal={pokeSignal}") &&
      breakoutSrc2.includes("poofSignal={poofSignal}") &&
      prepSrc.includes("onToggleFinishMode={handleToggleFinishMode}") &&
      !episodesSrc.includes("pt-5 sm:self-center md:pt-6") &&
      roomBounce.bouncedEdge === "right" &&
      roomBounce.impactStrength > 0.3 &&
      (roomBounce.next.impactScaleX ?? 1) < 0.92 &&
      (roomBounce.next.impactScaleY ?? 1) > 1.08 &&
      Math.abs((settledRoom.impactScaleX ?? 1) - 1) < 0.04 &&
      Math.abs(settledRoom.angleDeg ?? 0) < 3 &&
      freeBounce.hitEdge === "right" &&
      (freeBounce.impactStrength ?? 0) > 0.3 &&
      (freeBounce.impactScaleX ?? 1) < 0.92 &&
      (freeBounce.impactScaleY ?? 1) > 1.08 &&
      Math.abs((settledFree.impactScaleX ?? 1) - 1) < 0.04 &&
      Math.abs(settledFree.angleDeg ?? 0) < 3,
    `roomScale=(${roomBounce.next.impactScaleX?.toFixed(2)},${roomBounce.next.impactScaleY?.toFixed(2)}), freeScale=(${freeBounce.impactScaleX?.toFixed(2)},${freeBounce.impactScaleY?.toFixed(2)}), settledAngle=${settledFree.angleDeg?.toFixed(2)}`,
  );

  // Commit 15 checks: floor -90deg K stance, idle hop + hover upright/twitch, zero-resize Kuro glide,
  // 4 randomized personality descriptions per host (zero style labels in speech bubble), and calm orb clicks.
  const cycleFnMatch = homeSrc.match(
    /const handleCycleHostOrb = useCallback\([\s\S]*?\}, \[pickHostBubbleLine\]\);/,
  );
  const hoverFnMatch = homeSrc.match(
    /const handleHoverEnterHost = useCallback\([\s\S]*?\}, \[pickHostBubbleLine\]\);/,
  );
  const descBlockMatch = homeSrc.match(
    /export const HOME_HOST_DESCRIPTIONS[\s\S]*?\}\);/,
  );
  const descStrings = descBlockMatch
    ? Array.from(descBlockMatch[0].matchAll(/"([^"]+)"/g)).map((m) => m[1])
    : [];
  const bannedDescTerms =
    /Classic|Scholar|Noir|Pets|Robot|Astro|Editorial Vector|Risograph|Paper Cutout|Pixel Art|Claymation|Sketchbook|Classroom|Forest|Observatory|explainer|learner|skeptic|Kurzgesagt/i;

  check(
    "15. Commit 15: floor-level -90deg K -> upright 0deg hover/hop + twitch, zero-resize Kuro glide, 4 host descriptions (zero style labels) & calm orb clicks",
    homeSrc.includes("export const HOME_HOST_DESCRIPTIONS") &&
      homeSrc.includes("export function pickNextHostDescription") &&
      descStrings.length === 12 &&
      descStrings.every((s) => !bannedDescTerms.test(s)) &&
      Boolean(cycleFnMatch) &&
      !cycleFnMatch[0].includes("tapSignalRef.current += 1") &&
      !cycleFnMatch[0].includes("CAST_LABEL_BY_ID") &&
      !cycleFnMatch[0].includes("ART_LABEL_BY_ID") &&
      Boolean(hoverFnMatch) &&
      !hoverFnMatch[0].includes("CAST_LABEL_BY_ID") &&
      !hoverFnMatch[0].includes("ART_LABEL_BY_ID") &&
      homeSrc.includes('data-kuro-easter-slot="true"') &&
      homeSrc.includes("sm:mb-10 sm:-ml-6 sm:w-[64px] sm:self-end md:mb-12 lg:mb-[48px] xl:mb-[54px]") &&
      homeSrc.includes("sm:w-[208px] sm:self-center") &&
      homeSrc.includes("w-[min(324px,42dvh)] pt-[3.25rem]") &&
      homeSrc.includes("w-[min(254px,31dvh)] pt-[7.5rem]") &&
      homeSrc.includes('aria-label={`Meet ${spec.name}`}') &&
      cssSrc.includes("grid-template-columns: minmax(0, 0.98fr) minmax(0, 1.16fr);") &&
      cssSrc.includes("transform: rotate(-90deg);") &&
      cssSrc.includes("transform: rotate(0deg);") &&
      cssSrc.includes("@keyframes kuro-pixar-k-idle-hop") &&
      cssSrc.includes("@keyframes kuro-pixar-k-idle-rot") &&
      cssSrc.includes("@keyframes kuro-pixar-k-hover-twitch") &&
      cssSrc.includes(".kuro-easter-slot,"),
    `descCount=${descStrings.length}`,
  );

  // Commit 16 checks: 5-mood K pool, anchored bubble, first-hover host intros, mobile top island peeking K
  // + name-only circles, raised button Kuros, and desk-anchored prep studio hosts.
  check(
    "16. Commit 16: 5-mood K pool, bottom-anchored bubble, first-hover host intros, mobile island K + overlay circles, raised button Kuros & prep desk seating",
    homeSrc.includes("export const PIXAR_K_MOODS") &&
      homeSrc.includes("export function pickNextPixarKMood") &&
      homeSrc.includes("export const HOME_HOST_INTROS") &&
      homeSrc.includes("This is Maya! She turns dense notes into stories that click.") &&
      homeSrc.includes("This is Leo! He asks the exact question you were thinking.") &&
      homeSrc.includes("This is Sam! Always pressure-testing every take.") &&
      homeSrc.includes("introducedHostsRef") &&
      homeSrc.includes('data-kuro-bubble-anchor="true"') &&
      homeSrc.includes("bottom-[calc(100%-2.6rem)]") &&
      homeSrc.includes("bottom-[calc(100%-1.8rem)]") &&
      homeSrc.includes('data-kuro-mobile-island-k="true"') &&
      homeSrc.includes('data-kuro-mobile-venn-overlay="true"') &&
      homeSrc.includes('data-kuro-mobile-venn-orb={spec.key}') &&
      navSrc.includes('data-kuro-mobile-island-slot="true"') &&
      navSrc.includes('currentScreen === "home" && mobileSlotRef') &&
      shellSrc.includes("setMobileSlotNode") &&
      cssSrc.includes("@keyframes kuro-pixar-k-stretch-hop") &&
      cssSrc.includes("@keyframes kuro-pixar-k-peek-glyph") &&
      cssSrc.includes("@keyframes kuro-pixar-k-roll-glyph") &&
      cssSrc.includes("@keyframes kuro-pixar-k-shiver-hop") &&
      cssSrc.includes("@keyframes kuro-mobile-island-k-peek-anim") &&
      episodesSrc.includes("-top-9") &&
      episodesSrc.includes("sm:-top-10") &&
      islandSrc.includes("-translate-y-[calc(50%+7px)]") &&
      islandSrc.includes("top-[40%] left-1.5 z-20 h-[66px] w-[66px] -translate-y-1/2") &&
      islandSrc.includes("md:h-[78px] md:w-[78px]") &&
      prepSrc.includes("[--prep-desk-h:48px]") &&
      prepSrc.includes("bottom-[calc(var(--prep-desk-h)*0.22)]") &&
      prepSrc.includes("h-[var(--prep-desk-h)]") &&
      prepSrc.includes("const baseY = isThree ? 204 : 186;"),
  );

  // Commit 17 checks: weighted grapheme->viseme tokenizer, 9 visemes (f-v/th-l/ch-sh), Robot LED mouths,
  // monotonic captionProgress indexing (zero modulo looping), rising-onset vowel assist, and tone-aware motion.
  const visemeMod = await import("@/lib/experience/speech-visemes");
  const previewCompSrc = read("src/components/kuro/kuromate-preview.tsx");
  const playerCompSrc = read("src/components/kuro/player/episode-player.tsx");

  const photoTokens = visemeMod.tokenizeCaptionVisemes("photosynthesis", "explaining");
  const photoShapes = photoTokens.map((t) => t.shape);
  const fvShapes = visemeMod.extractCaptionVisemes("five very fast", "explaining");
  const thShapes = visemeMod.extractCaptionVisemes("think the", "explaining");
  const shShapes = visemeMod.extractCaptionVisemes("she", "explaining");
  const momBobShapes = visemeMod.extractCaptionVisemes("mom bob", "neutral");
  const noPunctShapes = visemeMod.extractCaptionVisemes("one two three four five six", "neutral");
  const withPunctShapes = visemeMod.extractCaptionVisemes("hello, world", "neutral");

  const startSample = visemeMod.computeRealAudioSpeechSample({
    captionText: "mom bob five think she",
    captionProgress: 0,
    audioEnergy: 0.52,
    emotion: "explaining",
    elapsedSec: 1.5,
    isSpeaking: true,
    isPlaying: true,
    wasMouthOpen: true,
  });
  const endSample = visemeMod.computeRealAudioSpeechSample({
    captionText: "mom bob five think she",
    captionProgress: 1,
    audioEnergy: 0.52,
    emotion: "explaining",
    elapsedSec: 1.5,
    isSpeaking: true,
    isPlaying: true,
    wasMouthOpen: true,
  });
  // Verify captionProgress=1 lands on final token ("wide-ee" in "she") even when elapsedSec varies
  const endSampleLaterClock = visemeMod.computeRealAudioSpeechSample({
    captionText: "mom bob five think she",
    captionProgress: 1,
    audioEnergy: 0.52,
    emotion: "explaining",
    elapsedSec: 9.75,
    isSpeaking: true,
    isPlaying: true,
    wasMouthOpen: true,
  });
  // Verify rising-onset vowel assist steps forward from initial consonant ("closed-m" in "mom") to "round-oo"
  const onsetAssistSample = visemeMod.computeRealAudioSpeechSample({
    captionText: "mom bob",
    captionProgress: 0,
    audioEnergy: 0.6,
    prevAudioEnergy: 0.1,
    emotion: "explaining",
    elapsedSec: 1.5,
    isSpeaking: true,
    isPlaying: true,
    wasMouthOpen: true,
  });

  // Verify playful > casual > serious tone scaling on gesture, head bob, tilt, and ear bounce
  const toneSerious = visemeMod.computeRealAudioSpeechSample({
    captionText: "Look at how calmly cells replicate DNA.",
    captionProgress: 0.45,
    audioEnergy: 0.62,
    tone: "serious",
    emotion: "explaining",
    elapsedSec: 1.5,
    isSpeaking: true,
    isPlaying: true,
  });
  const toneCasual = visemeMod.computeRealAudioSpeechSample({
    captionText: "Look at how calmly cells replicate DNA.",
    captionProgress: 0.45,
    audioEnergy: 0.62,
    tone: "casual",
    emotion: "explaining",
    elapsedSec: 1.5,
    isSpeaking: true,
    isPlaying: true,
  });
  const tonePlayful = visemeMod.computeRealAudioSpeechSample({
    captionText: "Look at how calmly cells replicate DNA.",
    captionProgress: 0.45,
    audioEnergy: 0.62,
    tone: "playful",
    emotion: "explaining",
    elapsedSec: 1.5,
    isSpeaking: true,
    isPlaying: true,
  });

  check(
    "17. Commit 17: 9 visemes (f-v/th-l/ch-sh), weighted grapheme tokenizer, monotonic progress, Robot LED mouths & tone motion profiles",
    visemeMod.VISEME_SHAPES.length === 9 &&
      visemeMod.VISEME_SHAPES.includes("f-v") &&
      visemeMod.VISEME_SHAPES.includes("th-l") &&
      visemeMod.VISEME_SHAPES.includes("ch-sh") &&
      photoShapes.includes("f-v") &&
      photoShapes.includes("th-l") &&
      !photoShapes.every((s) => s === "round-oo") &&
      fvShapes.includes("f-v") &&
      thShapes.includes("th-l") &&
      shShapes.includes("ch-sh") &&
      momBobShapes[0] === "closed-m" &&
      momBobShapes[momBobShapes.length - 1] === "closed-m" &&
      !noPunctShapes.includes("rest") &&
      withPunctShapes.includes("rest") &&
      startSample.viseme === "closed-m" &&
      endSample.viseme === endSampleLaterClock.viseme &&
      onsetAssistSample.viseme === "round-oo" &&
      tonePlayful.gestureAmount > toneCasual.gestureAmount &&
      toneCasual.gestureAmount > toneSerious.gestureAmount &&
      Math.abs(tonePlayful.headBobY) > Math.abs(toneCasual.headBobY) &&
      Math.abs(toneCasual.headBobY) > Math.abs(toneSerious.headBobY) &&
      Math.abs(tonePlayful.earBounceDeg) > Math.abs(toneCasual.earBounceDeg) &&
      Math.abs(toneCasual.earBounceDeg) > Math.abs(toneSerious.earBounceDeg) &&
      charSvgSrc.includes('viseme === "f-v"') &&
      charSvgSrc.includes('viseme === "th-l"') &&
      charSvgSrc.includes('viseme === "ch-sh"') &&
      videoRendererSrc.includes('viseme === "f-v"') &&
      videoRendererSrc.includes('viseme === "th-l"') &&
      videoRendererSrc.includes('viseme === "ch-sh"') &&
      videoRendererSrc.includes("if (isRobot)") &&
      formSrc.includes("tone={tone}") &&
      previewCompSrc.includes("prevAudioEnergy: prevEnergy") &&
      playerCompSrc.includes("const effectiveTone: Tone = episode.tone ?? requestedOptions?.tone ?? \"casual\";") &&
      playerCompSrc.includes("prevAudioEnergy: prevEnergy") &&
      videoRendererSrc.includes("tone: episode.tone ?? \"casual\""),
    `photo=${photoShapes.join(",")}, toneGest=(${toneSerious.gestureAmount},${toneCasual.gestureAmount},${tonePlayful.gestureAmount})`,
  );

  // Commit 18 checks: 3D focus recovery, 5-reaction poke pool + homeElasticDrag + hover orbit dizzy,
  // mobile island K animation + Venn click pop + unified first-click intro, 28 multi-prompt topics,
  // clean Loading Studio ready overlay + unclipped mobile dock, and Player chrome auto-hide/no-soundwave pill.
  const c18Mascot3dSrc = read("src/components/kuro/mascot/kuro-mascot-3d.tsx");
  const c18MascotBoundarySrc = read("src/components/kuro/mascot/kuro-mascot.tsx");
  const c18PhysicsSrc = read("src/lib/experience/mascot-3d/plush-physics.ts");
  const c18PhysicsMod = await import("@/lib/experience/mascot-3d/plush-physics");
  const c18TopicsCompSrc = read("src/components/kuro/create/suggested-topics.tsx");
  const c18LibraryMod = await import("@/lib/experience/episodes-library");
  const c18BreakoutSrc = read("src/components/kuro/mascot/kuro-breakout-overlay.tsx");
  const c18MonitorSrc = read("src/components/kuro/player/contextual-monitor.tsx");

  const physState = c18PhysicsMod.createInitialPlushPhysics();
  const seenReactions = [];
  let prevReaction = null;
  let nonRepeatingOk = true;
  for (let i = 0; i < 12; i += 1) {
    const r = c18PhysicsMod.triggerPlushPoke(physState, i % 2 === 0 ? 0.5 : -0.5, (i % 4) + 1);
    if (r === prevReaction) nonRepeatingOk = false;
    prevReaction = r;
    seenReactions.push(r);
  }
  const dizzyPhys = c18PhysicsMod.createInitialPlushPhysics();
  const slowTrigger = c18PhysicsMod.feedCircularRubSample(dizzyPhys, 80, 0, {
    dtSec: 0.25,
    minAngularSpeedRadPerSec: 4.2,
    thresholdRad: Math.PI * 3.6,
  });

  check(
    "18. Commit 18: 3D focus recovery, 5-reaction poke pool, homeElasticDrag, hover dizzy, unified intro, 24+ multi-prompt topics, clean ready & Player chrome",
    c18Mascot3dSrc.includes("isWindowFocused") &&
      c18Mascot3dSrc.includes("webglcontextrestored") &&
      c18Mascot3dSrc.includes("rawDt <= 0.25") &&
      c18Mascot3dSrc.includes("homeElasticDrag") &&
      c18MascotBoundarySrc.includes("transientFallback") &&
      c18MascotBoundarySrc.includes("kuro-3d-recover-enter") &&
      c18MascotBoundarySrc.includes("mountThreeLoader = enable3D && shouldEnable3D && !permanentlyDowngraded") &&
      c18PhysicsMod.PLUSH_POKE_REACTIONS.length === 5 &&
      nonRepeatingOk &&
      !slowTrigger &&
      c18PhysicsSrc.includes("pokeStarryTimerSec") &&
      homeSrc.includes("pickHostBubbleLine") &&
      homeSrc.includes("homeElasticDrag") &&
      homeSrc.includes("Whoa—getting dizzy!") &&
      homeSrc.includes("kuro-venn-click-pop") &&
      cssSrc.includes("kuro-3d-recover-enter") &&
      cssSrc.includes("kuro-venn-click-pop") &&
      cssSrc.includes("kuro-player-controls-overlay") &&
      cssSrc.includes("kuro-player-captions-glide") &&
      !/transition-all\b/.test(homeSrc + c18TopicsCompSrc + playerCompSrc + c18BreakoutSrc) &&
      !/onPointerMove|onMouseMove/.test(homeSrc) &&
      c18LibraryMod.EPISODE_STARTER_TOPICS.length >= 24 &&
      c18LibraryMod.EPISODE_STARTER_TOPICS.every((t) => Array.isArray(t.prompts) && t.prompts.length >= 3) &&
      c18TopicsCompSrc.includes("topicClickIndexRef") &&
      prepSrc.includes('data-testid="warmup-completion-overlay"') &&
      !prepSrc.includes("<span>Episode Ready</span>") &&
      prepSrc.includes("Kuro is excited — your episode is ready!") &&
      c18BreakoutSrc.includes("inset-x-3") &&
      c18BreakoutSrc.includes("max-w-[calc(100vw-1.5rem)]") &&
      !c18MonitorSrc.includes("kuro-ambient-equalizer-pill") &&
      !c18MonitorSrc.includes("kuro-standby-wave") &&
      playerCompSrc.includes("data-kuro-controls-visible") &&
      playerCompSrc.includes("top-[3.6rem]"),
    `reactions=${[...new Set(seenReactions)].join(",")}, topics=${c18LibraryMod.EPISODE_STARTER_TOPICS.length}`,
  );

  // Commit 19 check: exact live-SVG broadcast stage compositor & cached Mediabunny MP4 frame renderer
  const compositeSvgSrc = read("src/components/kuro/studio/studio-stage-composite-svg.tsx");
  const svgFrameRendererSrc = read("src/lib/experience/video-svg-frame-renderer.tsx");
  const videoExporterSrc = read("src/lib/experience/video-exporter.ts");

  check(
    "19. Commit 19: StudioStageCompositeSvg & createSvgStageVideoRenderer wired into video-exporter with frame caching, pixel-art snapping & zero react-dom/server",
    compositeSvgSrc.includes("export function StudioStageCompositeSvg") &&
      compositeSvgSrc.includes("<ArtStyleDefs") &&
      compositeSvgSrc.includes("<StudioPanoramicRoom") &&
      compositeSvgSrc.includes("<KuromateCharacterSvg") &&
      compositeSvgSrc.includes("<StudioDeskOverlay") &&
      compositeSvgSrc.includes("stacked-3") &&
      compositeSvgSrc.includes("split-vertical") &&
      svgFrameRendererSrc.includes("export function createSvgStageVideoRenderer") &&
      svgFrameRendererSrc.includes("flushSync") &&
      svgFrameRendererSrc.includes("createRoot") &&
      !/react-dom\/server/.test(svgFrameRendererSrc + compositeSvgSrc + videoExporterSrc) &&
      svgFrameRendererSrc.includes("XMLSerializer") &&
      svgFrameRendererSrc.includes("snapCrispCelPixelBuffer") &&
      svgFrameRendererSrc.includes("PIXEL_BUFFER_W = 150") &&
      svgFrameRendererSrc.includes("PIXEL_BUFFER_H = 266") &&
      svgFrameRendererSrc.includes("renderVisualCueHud") &&
      svgFrameRendererSrc.includes("rgba(0, 0, 0, 0.82)") &&
      svgFrameRendererSrc.includes("dispose:") &&
      videoRendererSrc.includes("export function renderVisualCueHud") &&
      videoExporterSrc.includes("createSvgStageVideoRenderer") &&
      videoExporterSrc.includes("svgStageRenderer.dispose()") &&
      videoExporterSrc.includes("renderEpisodeVideoFrame"),
  );

  // Commit 20 check: full-width sticky header + floating mobile bottom nav, PWA Install modal,
  // zero-blink mounted/paused Home 3D + non-balloon drag & gold-ring clearance, 1-row doc actions,
  // and centered Create Floating Island Kuro.
  const installModalSrc = read("src/components/kuro/pwa/install-app-modal.tsx");
  const c20Mascot3dSrc = read("src/components/kuro/mascot/kuro-mascot-3d.tsx");
  check(
    "20. Commit 20: full-width sticky header, PWA InstallAppModal, paused mounted Home 3D, clean drag/ring clearance, 1-row doc buttons & centered island Kuro",
    navSrc.includes("sticky top-0 z-40 w-full") &&
      navSrc.includes("relative z-40 w-full border-b") &&
      navSrc.includes('data-kuro-nav-bar="full-width"') &&
      navSrc.includes('data-kuro-nav-island="mobile"') &&
      navSrc.includes('data-kuro-install-trigger="desktop"') &&
      navSrc.includes('data-kuro-install-trigger="mobile"') &&
      navSrc.includes("showInstallButton") &&
      navSrc.includes("top-[calc(100%-2px)]") &&
      installModalSrc.includes("export function InstallAppModal") &&
      installModalSrc.includes('data-kuro-install-modal="true"') &&
      installModalSrc.includes('data-kuro-install-confirm="true"') &&
      installModalSrc.includes("Add to Home Screen") &&
      shellSrc.includes("beforeinstallprompt") &&
      shellSrc.includes("appinstalled") &&
      shellSrc.includes("isActive={screen === \"home\"}") &&
      shellSrc.includes("<InstallAppModal") &&
      homeSrc.includes("sm:inline-flex sm:w-fit sm:max-w-full sm:flex-col") &&
      homeSrc.includes("lg:pl-12 xl:pl-16") &&
      homeSrc.includes("isActive") &&
      c20Mascot3dSrc.includes("dragSquashY") &&
      c20Mascot3dSrc.includes("safeHaloY") &&
      c20Mascot3dSrc.includes("bodyBottomFloorY - 0.08") &&
      uploadSrc.includes('data-kuro-doc-actions="true"') &&
      uploadSrc.includes("flex flex-nowrap items-center gap-2") &&
      uploadSrc.includes('<span className="sm:hidden">Replace</span>') &&
      islandSrc.includes('data-floating-kuro-centered="true"') &&
      islandSrc.includes("top-[40%] left-1.5") &&
      islandSrc.includes("-translate-y-1/2"),
  );

  // Commit 21 check: 1-host-per-row 3-split (3 hosts total), expressive tone faces, zero listener bob,
  // torso skirt extension + unclipped talking halo, desktop [Download Audio]+[Download Video] bar,
  // floating export island, single-icon offline toggle, centered Transcript Close, MP4 12Hz energy key & HUD wrapping.
  const c21DrawerSrc = read("src/components/kuro/player/transcript-drawer.tsx");
  const c21HostSrc = read("src/components/kuro/player/kuromate-host.tsx");
  const c21ListenerSample = visemeMod.computeRealAudioSpeechSample({
    captionText: "",
    captionProgress: 0,
    audioEnergy: 0,
    tone: "playful",
    emotion: "neutral",
    elapsedSec: 1.7,
    isSpeaking: false,
    isPlaying: true,
  });
  const c21SeriousSample = visemeMod.computeRealAudioSpeechSample({
    captionText: "haha great point",
    captionProgress: 0.2,
    audioEnergy: 0.85,
    tone: "serious",
    emotion: "reacting",
    elapsedSec: 1.2,
    isSpeaking: true,
    isPlaying: true,
    wasMouthOpen: true,
  });

  check(
    "21. Commit 21: 1-host-per-row 3-split, tone faces, zero listener bob, skirt anchor & halo, Player bottom bar/island/menu & MP4 lip-sync + HUD wrapping",
    c21ListenerSample.headBobY === 0 &&
      c21SeriousSample.viseme !== "grin-laugh" &&
      c21SeriousSample.eyebrowState !== "happy" &&
      charSvgSrc.includes('data-kuromate-skirt-anchor="true"') &&
      charSvgSrc.includes('data-kuromate-tone={tone}') &&
      charSvgSrc.includes("isSerious ?") &&
      charSvgSrc.includes("isPlayful ?") &&
      c21HostSrc.includes("tone={tone}") &&
      portraitSrc2.includes("data-multicam-bench-row={rowIdx}") &&
      !portraitSrc2.includes("{hosts.map((castHost, castIdx) =>") &&
      podcastSrc2.includes("data-multicam-bench-row={rowIdx}") &&
      !podcastSrc2.includes("orderedCast.map(({ host: castHost, globalSeatIdx, seat: castSeat }") &&
      compositeSvgSrc.includes("data-multicam-bench-row={rowIdx}") &&
      !compositeSvgSrc.includes("orderedCast.map(({ host: castHost, globalSeatIdx, seat: castSeat }") &&
      cssSrc.includes("ellipse 46% 44% at 50% 44%") &&
      cssSrc.includes("transform: none;") &&
      playerCompSrc.includes('data-kuro-player-download-audio="true"') &&
      playerCompSrc.includes("bottom-[calc(100%+10px)]") &&
      playerCompSrc.includes("Remove offline copy") &&
      !playerCompSrc.includes("Saved offline ✓ (remove)") &&
      playerCompSrc.includes("<Bookmark ") &&
      c21DrawerSrc.includes("inline-flex min-h-10 min-w-11 shrink-0 items-center justify-center") &&
      svgFrameRendererSrc.includes("Math.round(sample.energy * 10)") &&
      svgFrameRendererSrc.includes("Math.round(quantizedElapsedSec * 12) / 12") &&
      svgFrameRendererSrc.includes("VIDEO_HEIGHT - 56 - pillH") &&
      videoRendererSrc.includes("explanationLines?: readonly string[]") &&
      videoRendererSrc.includes("wrapCanvasText(ctx, rawExplanation, innerW - 106, 3)"),
    `listenerBob=${c21ListenerSample.headBobY}, seriousViseme=${c21SeriousSample.viseme}`,
  );

  // Commit 22 check: Kuro Fluffy Face logo & PNG icons, device-aware InstallAppModal (zero duplicate Close),
  // zero mobile header saved pill, square PWA Home/Create/Player responsiveness, camera z=6.15 & magnetic orb reset.
  const logoMarkSrc = read("src/components/kuro/kuro-logo-mark.tsx");
  const appIconSvg = read("src/app/icon.svg");
  const pubIconSvg = read("public/icon.svg");
  const swSrc = read("public/sw.js");
  const kuro192Size = fs.statSync(path.join(root, "public/kuro-192.png")).size;
  const kuro512Size = fs.statSync(path.join(root, "public/kuro-512.png")).size;
  check(
    "22. Commit 22/24/26/29: Full-bleed stylized Kuro icon, sw v6, device-aware InstallAppModal, zero mobile saved pill, square PWA & magnetic orb reset",
    logoMarkSrc.includes("export function KuroLogoMark") &&
      logoMarkSrc.includes('src="/kuro-192.png"') &&
      appIconSvg.includes("#5CEEFF") &&
      pubIconSvg.includes("#5CEEFF") &&
      kuro192Size > 10000 &&
      kuro512Size > 50000 &&
      swSrc.includes('CACHE_PREFIX + "v6"') &&
      swSrc.includes('"/kuro-splash-3d.mp4"') &&
      !swSrc.includes("kuro-splash-3d-sheet.webp") &&
      navSrc.includes("<KuroLogoMark") &&
      !navSrc.includes("{sessionCount} saved") &&
      navSrc.includes("sm:hidden") &&
      installModalSrc.includes("Install Kuro on Desktop") &&
      installModalSrc.includes("Add Kuro to Home Screen") &&
      installModalSrc.includes("Install Kuro on Phone") &&
      installModalSrc.includes("<Monitor") &&
      installModalSrc.includes("<MoreVertical") &&
      !installModalSrc.includes(">Close<") &&
      homeSrc.includes("items-center text-center lg:order-1 lg:items-start lg:pr-1 lg:text-left") &&
      homeSrc.includes("aspect-square w-full") &&
      previewCompSrc.includes("max-w-[520px]") &&
      previewCompSrc.includes("aspect-[16/9]") &&
      playerCompSrc.includes("lg:rounded-3xl lg:border") &&
      !playerCompSrc.includes('className="kuro-hw-surface w-full lg:grid') &&
      c20Mascot3dSrc.includes("camera.position.set(0, 0.06, 6.85)") &&
      formSrc.includes("resetStudioOrbOffset") &&
      cssSrc.includes('[data-kuro-magnetic-orb="true"].kuro-magnetic-orb'),
    `kuro192=${kuro192Size}B, kuro512=${kuro512Size}B`,
  );

  // Commit 23 check: closer 3-split zoom (1.22x), SkipBack/SkipForward controls (zero "10"),
  // raised Create island Kuro, clean Episodes hero (no button/duplicate badge/gap), and 3/day early-Kuro limit.
  const limitMod = await import("@/lib/experience/daily-generation-limit");
  const memStore = new Map();
  const fakeStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => {
      memStore.set(k, v);
    },
  };
  const day1 = new Date(2026, 11, 21, 14, 0, 0);
  const day2 = new Date(2026, 11, 22, 0, 5, 0);
  const rem0 = limitMod.getDailyGenerationsRemaining(fakeStorage, day1);
  limitMod.recordDailyGenerationSuccess(fakeStorage, day1);
  limitMod.recordDailyGenerationSuccess(fakeStorage, day1);
  limitMod.recordDailyGenerationSuccess(fakeStorage, day1);
  const rem3 = limitMod.getDailyGenerationsRemaining(fakeStorage, day1);
  const reachedDay1 = limitMod.isDailyGenerationLimitReached(fakeStorage, day1);
  const remNextDay = limitMod.getDailyGenerationsRemaining(fakeStorage, day2);
  const reachedNextDay = limitMod.isDailyGenerationLimitReached(fakeStorage, day2);

  const controlsSrc23 = read("src/components/kuro/player/playback-controls.tsx");
  const thumbSrc23 = read("src/components/kuro/episodes/episode-mini-thumbnail.tsx");
  const rateSrc23 = read("src/lib/security/rate-limit.ts");
  const epRouteSrc23 = read("src/app/api/episodes/route.ts");

  check(
    "23. Commit 23: closer 1.22x 3-split zoom, SkipBack/SkipForward transport, Episodes hero cleanup, raised island & 3/day early-Kuro limit",
    rem0 === 3 &&
      rem3 === 0 &&
      reachedDay1 === true &&
      remNextDay === 3 &&
      reachedNextDay === false &&
      rateSrc23.includes("EPISODES_DAILY_LIMIT_MAX_DEFAULT = 3") &&
      rateSrc23.includes("resolveDailyEpisodeLimit") &&
      epRouteSrc23.includes('"X-Kuro-Limit-Scope": "daily"') &&
      epRouteSrc23.includes("episodesDailyLimiter.check(clientIp)") &&
      formSrc.includes('data-kuro-daily-limit-notice="true"') &&
      formSrc.includes("hit today&apos;s 3-episode limit") &&
      formSrc.includes("https://github.com/jendrickcon/kuro") &&
      shellSrc.includes("recordDailyGenerationSuccess") &&
      portraitSrc2.includes("h-[122%]") &&
      portraitSrc2.includes("rowH * 1.22") &&
      podcastSrc2.includes("h-[122%]") &&
      podcastSrc2.includes("rowH * 1.22") &&
      compositeSvgSrc.includes("rowH * 1.22") &&
      controlsSrc23.includes("<SkipBack") &&
      controlsSrc23.includes("<SkipForward") &&
      controlsSrc23.includes('aria-label="Previous turn"') &&
      controlsSrc23.includes('aria-label="Next turn"') &&
      !controlsSrc23.includes("SEEK_STEP_MS") &&
      islandSrc.includes("top-[40%]") &&
      thumbSrc23.includes("!isHeroSplit && savedOffline") &&
      thumbSrc23.includes("block h-full w-full") &&
      !episodesSrc.includes("kuro-hw-cta kuro-hw-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[#D94B2B]") &&
      episodesSrc.includes("Resume where you left off") &&
      episodesSrc.includes("Click to watch"),
    `rem0=${rem0}, rem3=${rem3}, nextDay=${remNextDay}`,
  );
  // Commit 24/29 check: 60fps 3D splash MP4, static 3D PNG, "Where did Kuro go?" dashed silhouette fallback,
  // zero 4-side 3D clip (z=6.85, maxDownY=0.14, maxUpY=0.2), reactive mobile K portal behind z-40 bar, and Home mobile fixes.
  const splashSrc24 = read("src/components/kuro/splash-screen.tsx");
  const svgSrc24 = read("src/components/kuro/mascot/kuro-mascot-svg.tsx");
  const splash3dSize = fs.statSync(path.join(root, "public/kuro-splash-3d.png")).size;
  const splashMp4Size = fs.statSync(path.join(root, "public/kuro-splash-3d.mp4")).size;
  const retiredSpriteExists = fs.existsSync(path.join(root, "public/kuro-splash-3d-sheet.webp"));
  check(
    "24. Commit 24/29: 60fps 3D Kuro splash video, 'Where did Kuro go?' silhouette fallback, zero 4-side clip & mobile Home/K fixes",
    splash3dSize > 50000 &&
      splashMp4Size > 20000 &&
      splashMp4Size <= 350000 &&
      !retiredSpriteExists &&
      splashSrc24.includes("<video") &&
      splashSrc24.includes('src="/kuro-splash-3d.mp4"') &&
      splashSrc24.includes('poster="/kuro-splash-3d.png"') &&
      splashSrc24.includes('data-kuro-splash-3d="true"') &&
      splashSrc24.includes("<KuroMascotSvg") &&
      svgSrc24.includes('variant?: "full" | "missing-silhouette"') &&
      svgSrc24.includes('data-kuro-missing-silhouette="true"') &&
      svgSrc24.includes('strokeDasharray="7 6"') &&
      mascotWrapSrc.includes('variant={isHomeRoute && enable3D ? "missing-silhouette" : "full"}') &&
      homeSrc.includes('"Where did Kuro go?"') &&
      homeSrc.includes("onRendererStatus") &&
      homeSrc.includes("Your Kuro Episodes") &&
      homeSrc.includes("hidden min-h-11") &&
      homeSrc.includes("pt-4 sm:flex-row") &&
      c20Mascot3dSrc.includes("const maxDownY = 0.14;") &&
      c20Mascot3dSrc.includes("const maxUpY = 0.2;") &&
      navSrc.includes("relative z-40 w-full border-b") &&
      navSrc.includes("top-[calc(100%-2px)] z-30 flex flex-col items-center sm:hidden") &&
      shellSrc.includes("mobileIslandSlotNode={mobileSlotNode}"),
    `splash3d=${splash3dSize}B, splashMp4=${splashMp4Size}B, retiredExists=${retiredSpriteExists}`,
  );

  // Commit 26/29 check: full-bleed stylized cream app icon, 60fps 3D splash MP4,
  // 4s resume grace window, non-permanent context-loss recovery + RefreshCw button, varied missing messages (no *POOF!*),
  // bigger right-nudged Home Kuro + closer "K", and inline daily-limit counter.
  check(
    "26. Commit 26/29: full-bleed cream Kuro icon, 60fps 3D splash MP4, 4s grace + auto-recovery + RefreshCw, varied missing copy & compact daily counter",
    appIconSvg.includes('fill="url(#plushBase)"') &&
      splashMp4Size > 20000 &&
      splashMp4Size <= 350000 &&
      splashSrc24.includes("radial-gradient(circle closest-side, black 66%, transparent 99%)") &&
      splashSrc24.includes("via-[#E7BD65]/65") &&
      !cssSrc.includes(".kuro-splash-3d-sprite") &&
      c20Mascot3dSrc.includes("const RESUME_GRACE_MS = 4000;") &&
      c20Mascot3dSrc.includes("nowMs >= resumeGraceUntilMs") &&
      mascotWrapSrc.includes("retrySignal?: number") &&
      mascotWrapSrc.includes("const isHardwareImpossible =") &&
      mascotWrapSrc.includes("triggerRecoveryAttempt(500)") &&
      mascotWrapSrc.includes("if (isHomeRoute && enable3D) {\n      onActivate?.();\n      return;\n    }") &&
      homeSrc.includes("export const MISSING_KURO_MESSAGES") &&
      homeSrc.includes('data-kuro-restore-3d="true"') &&
      homeSrc.includes("<RefreshCw") &&
      homeSrc.includes("lg:w-[min(520px,70dvh)] xl:w-[min(568px,74dvh)]") &&
      homeSrc.includes("sm:-ml-6") &&
      formSrc.includes("left today") &&
      !formSrc.includes("daily episodes remaining"),
    `splashMp4=${splashMp4Size}B`,
  );
  // Commit 25 + WP-015 cleanup check: mobile bottom nav stays visible during preparing (zero dock overlap),
  // Episodes heading Create CTA (desktop), mobile centered Create island, larger readable type,
  // and temporary 5-click "Your Kuro Episodes" mock preview cleanly removed.
  const libMod25 = await import("@/lib/experience/episodes-library");
  const libSrc25 = read("src/lib/experience/episodes-library.ts");
  const testSeriesId = "11111111-1111-4111-8111-111111111111";
  const seriesSampleEntries = [1, 2, 3].map((part) => ({
    entryId: `series-p${part}`,
    episode: {
      ...getFixtureByHostCount(2),
      id: `ep_series_${part}`,
      title: `Neural Networks — Part ${part}`,
      series: { id: testSeriesId, part, total: 3 },
    },
    compiledDurationMs: 120_000,
    snapshot: { fullDurationMs: 120_000, compiledDurationMs: 120_000 },
  }));
  const seriesGroups27 = libMod25.groupEpisodesForShelf(seriesSampleEntries);
  const seriesGroup27 = seriesGroups27.find((g) => g.kind === "series");
  check(
    "25. Commit 25/27 + WP-015 cleanup: mobile nav during preparing, Episodes heading Create CTA, larger readable type & temporary 5-click mock episodes preview removed",
    navMod.shouldShowMobileBottomNav("prepare") === true &&
      navMod.shouldShowMobileBottomNav("player") === false &&
      prepSrc.includes("pt-2 pb-24 sm:pt-4 md:pb-6") &&
      breakoutSrc2.includes("bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))]") &&
      episodesSrc.includes('data-kuro-episodes-heading-create="true"') &&
      episodesSrc.includes('testId="episodes-heading-cta-kuro-svg"') &&
      !episodesSrc.includes('data-kuro-episodes-mock-exit="true"') &&
      !episodesSrc.includes("episodesMockPreview") &&
      !episodesSrc.includes("buildMockEpisodesPreviewEntries") &&
      !libSrc25.includes("buildMockEpisodesPreviewEntries") &&
      typeof libMod25.buildMockEpisodesPreviewEntries === "undefined" &&
      episodesSrc.includes("lg:text-[15.5px]") &&
      episodesSrc.includes("lg:text-[13.5px]") &&
      episodesSrc.includes("lg:text-[13px]") &&
      episodesSrc.includes("p-5 lg:gap-4 lg:p-7"),
  );

  // Commit 27 check: clean ContextualMonitor (no top-right progress pill), clean PlaybackControls (no cyan tick markers),
  // mobile centered Create island on #episodes, RotateCcw replay hover icon, no redundant creating banner, and stacked 3-part series cards.
  const monitorSrc27 = read("src/components/kuro/player/contextual-monitor.tsx");
  const controlsSrc27 = read("src/components/kuro/player/playback-controls.tsx");
  check(
    "27. Commit 27: clean visual monitor/scrubber, mobile centered Create island, replay icon, no duplicate creating banner & stacked 3-part series cards",
    !monitorSrc27.includes("h-1.5 w-16 overflow-hidden") &&
      !controlsSrc27.includes('data-kuro-scrubber-markers="true"') &&
      islandSrc.includes("mobileCentered?: boolean") &&
      islandSrc.includes("left-1/2 z-30 max-w-[calc(100vw-32px)] -translate-x-1/2 overflow-visible md:hidden") &&
      episodesSrc.includes("hidden shrink-0 overflow-visible md:block") &&
      episodesSrc.includes('data-kuro-hover-icon="replay"') &&
      !episodesSrc.includes('data-kuro-episodes-mock-generating="true"') &&
      episodesSrc.includes("data-kuro-series-card={group.seriesId}") &&
      episodesSrc.includes("data-kuro-series-drawer={group.seriesId}") &&
      Boolean(seriesGroup27 && seriesGroup27.kind === "series" && seriesGroup27.total === 3 && seriesGroup27.parts.length === 3),
    `seriesParts=${seriesGroup27 && seriesGroup27.kind === "series" ? seriesGroup27.parts.length : 0}`,
  );
  // Commit 28 check: pause-gap performance-guard fix, unified resumeLoopWithGrace + <8px updateSize guard,
  // 24-frame rAF 3D splash player, tight bubble-adjacent restart button, in-place absolute series overlay & unified mobile poster cards.
  const perfGuardSrc28 = read("src/lib/experience/webgl/performance-guard.ts");
  const perfGuardMod28 = await import("@/lib/experience/webgl/performance-guard");
  const pg28 = perfGuardMod28.createPerformanceGuard({
    warmupMs: 1800,
    minAcceptableFps: 24,
    sustainedLowFpsMs: 2000,
    windowSampleMs: 500,
  });
  pg28.start(0);
  pg28.recordFrame(2000, "active");
  const gapResult28 = pg28.recordFrame(22000, "active"); // 20s screen-pause gap
  const zeroGap28 = pg28.recordFrame(22000, "active");
  const seriesCardBlock28 = episodesSrc.slice(
    episodesSrc.indexOf("data-kuro-series-card={group.seriesId}"),
    episodesSrc.indexOf("const entry = group.entry;"),
  );
  check(
    "28. Commit 28/29: pause-gap perf guard, 3D return resumeLoopWithGrace, 60fps 3D splash MP4, zero 4-side clip, tight restart button, in-place series overlay & unified mobile posters",
    perfGuardSrc28.includes("elapsedMs > 1500") &&
      perfGuardSrc28.includes("elapsedMs <= 0") &&
      !gapResult28.downgraded &&
      gapResult28.lowFpsStreakMs === 0 &&
      !zeroGap28.downgraded &&
      c20Mascot3dSrc.includes("const resumeLoopWithGrace = () => {") &&
      c20Mascot3dSrc.includes("hostEl.clientWidth < 8 || hostEl.clientHeight < 8") &&
      c20Mascot3dSrc.includes("camera.position.set(0, 0.06, 6.85)") &&
      c20Mascot3dSrc.includes("camera.lookAt(0, 0.06, 0)") &&
      c20Mascot3dSrc.includes("const rect = hostEl.getBoundingClientRect();") &&
      (c20Mascot3dSrc.match(/resumeLoopWithGrace\(\)/g) ?? []).length >= 4 &&
      splashSrc24.includes("<video") &&
      splashSrc24.includes('src="/kuro-splash-3d.mp4"') &&
      splashSrc24.includes('data-testid="splash-kuro-3d-img"') &&
      splashSrc24.includes("SPLASH_FADE_START_MS = 2050") &&
      splashSrc24.includes("SPLASH_DONE_MS = 2350") &&
      splashMp4Size > 20000 &&
      splashMp4Size <= 350000 &&
      !retiredSpriteExists &&
      homeSrc.includes("!mx-0") &&
      homeSrc.includes("top-1/2 left-full ml-1.5") &&
      !seriesCardBlock28.includes("self-start") &&
      seriesCardBlock28.includes("absolute inset-0 z-20 flex flex-col overflow-hidden") &&
      seriesCardBlock28.includes('aria-label="Close series parts"') &&
      !episodesSrc.includes("recent-mobile-") &&
      !episodesSrc.includes("hidden sm:flex sm:flex-1 sm:flex-col sm:justify-between") &&
      episodesSrc.includes("flex h-full flex-1 flex-col justify-between"),
    `splashMp4=${splashMp4Size}B, gapStreak=${gapResult28.lowFpsStreakMs}`,
  );
}

// Hotfix check: bigger mobile Home Kuro (reactive to kuromatesRevealed), 9 greeting lines,
// 160ms tap debounce, instant click bubble cycling, and funny spam-click reactions.
{
  const msgsMod = await import("@/lib/experience/mascot-messages");
  const hotfixMascot3dSrc = read("src/components/kuro/mascot/kuro-mascot-3d.tsx");
  const hotfixHomeSrc = read("src/components/kuro/home-screen.tsx");
  const allExtra = [
    ...msgsMod.MASCOT_MESSAGES.greeting,
    ...msgsMod.MASCOT_SPAM_CLICK_MESSAGES,
  ];
  check(
    "29. Hotfix: bigger mobile Kuro reactive to kuromatesRevealed, 9 greetings, 160ms tap debounce & spam-click reactions",
    msgsMod.MASCOT_MESSAGES.greeting.length === 9 &&
      msgsMod.MASCOT_SPAM_CLICK_MESSAGES.length === 7 &&
      msgsMod.MASCOT_SPAM_CLICK_MESSAGES.includes("Stop clicking me now!") &&
      allExtra.every((line) => line.length <= 60 && !/sample/i.test(line)) &&
      hotfixMascot3dSrc.includes("const KURO_TAP_DEBOUNCE_MS = 160;") &&
      (hotfixMascot3dSrc.match(/KURO_TAP_DEBOUNCE_MS/g) ?? []).length >= 3 &&
      hotfixHomeSrc.includes("recentKuroTapTimesRef") &&
      hotfixHomeSrc.includes("spamClickIdxRef") &&
      hotfixHomeSrc.includes("MASCOT_SPAM_CLICK_MESSAGES") &&
      hotfixHomeSrc.includes("w-[min(324px,42dvh)] pt-[3.25rem]") &&
      hotfixHomeSrc.includes("w-[min(254px,31dvh)] pt-[7.5rem]") &&
      hotfixHomeSrc.includes("bottom-[calc(100%-2.6rem)]") &&
      hotfixHomeSrc.includes("bottom-[calc(100%-1.8rem)]") &&
      !hotfixHomeSrc.includes("canTapAdvance"),
    `greetings=${msgsMod.MASCOT_MESSAGES.greeting.length}, spam=${msgsMod.MASCOT_SPAM_CLICK_MESSAGES.length}`,
  );
}

console.log(`\nWP-013C verification tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
