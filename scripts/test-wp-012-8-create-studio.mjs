// WP-012.8 Slice 2 verification: Create workspace + Kuromate Studio customizer,
// StudioStyleConfig validation, renderer-independent studio-camera.ts, and invariants.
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

const studioStyleMod = await import("@/lib/experience/studio-style");
const studioCameraMod = await import("@/lib/experience/studio-camera");
const studioRoomMod = await import("@/lib/experience/studio-room");
const { selectEditorialShot } = await import("@/lib/experience/editorial-shot-selector");
const { createSessionEpisodeStore, MAX_SESSION_EPISODES } = await import(
  "@/lib/experience/session-episode-store"
);
const { getFixtureByHostCount } = await import("@/lib/episode/fixtures");
const { EpisodeSchema } = await import("@contracts/episode.schema");

// =========================================================================
// 1. StudioStyleConfig Defaults, Presets & Canonical Host Normalization
// =========================================================================
check(
  "01. StudioStyleConfig defaults match editorial-vector, classic-studio, classic, empty names",
  studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG.artStyle === "editorial-vector" &&
    studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG.backdrop === "classic-studio" &&
    studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG.castStyle === "classic" &&
    Object.keys(studioStyleMod.DEFAULT_STUDIO_STYLE_CONFIG.displayNames).length === 0,
);

check(
  "02. Exactly 6 art styles, 4 backdrops, 6 cast presets (classic/scholar/noir/pets/robot/astro), zero manual camera options (no Kurzgesagt / Playful / 3D Diorama)",
  studioStyleMod.STUDIO_ART_STYLE_OPTIONS.length === 6 &&
    studioStyleMod.STUDIO_BACKDROP_OPTIONS.length === 4 &&
    studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.length === 6 &&
    JSON.stringify(studioStyleMod.STUDIO_CAST_STYLE_OPTIONS.map((o) => o.value)) ===
      JSON.stringify(["classic", "scholar", "noir", "pets", "robot", "astro"]) &&
    !("STUDIO_CAMERA_PREVIEW_OPTIONS" in studioStyleMod) &&
    !studioStyleMod.STUDIO_ART_STYLE_OPTIONS.some((o) => /kurzgesagt|diorama|playful/i.test(o.label)),
);

const twoHosts = getFixtureByHostCount(2).hosts;
const threeHosts = getFixtureByHostCount(3).hosts;
check(
  "03. Canonical host normalization maps host_maya/host_leo/host_sam reliably to maya/leo/sam",
  studioStyleMod.resolveCanonicalKuromateKey(twoHosts[0]) === "maya" &&
    studioStyleMod.resolveCanonicalKuromateKey(twoHosts[1]) === "leo" &&
    studioStyleMod.resolveCanonicalKuromateKey(threeHosts[2]) === "sam" &&
    studioStyleMod.resolveKuromateDisplayName(twoHosts[0], { maya: "Ari" }, 0) === "Ari" &&
    studioStyleMod.resolveKuromateDisplayName(twoHosts[1], {}, 1) === "Leo",
);

// =========================================================================
// 2. Display-Name Validation & Create Readiness Lock Rules
// =========================================================================
const validNames = studioStyleMod.validateKuromateDisplayNames(
  { maya: "Professor K's Guide", leo: "  Sam-2  " },
  2,
);
const overMaxName = studioStyleMod.validateKuromateDisplayNames(
  { maya: "TwentyOneCharactersXX" },
  2,
);
const badCharName = studioStyleMod.validateKuromateDisplayNames({ maya: "Maya@Studio!" }, 2);
const dupCustomName = studioStyleMod.validateKuromateDisplayNames(
  { maya: "alex", leo: "ALEX" },
  2,
);
const dupAgainstCanonical = studioStyleMod.validateKuromateDisplayNames({ maya: "leo" }, 2);
const inactiveSamCollisionAllowedInTwoHost = studioStyleMod.validateKuromateDisplayNames(
  { maya: "Sam" },
  2,
);

check(
  "04. Display-name validation trims cleanly, enforces 1-20 chars, valid charset, and case-insensitive uniqueness",
  validNames.valid &&
    validNames.resolvedNames.leo === "Sam-2" &&
    !overMaxName.valid &&
    !badCharName.valid &&
    !dupCustomName.valid &&
    !dupAgainstCanonical.valid &&
    inactiveSamCollisionAllowedInTwoHost.valid,
);

check(
  "05. Draft readiness locks <10 chars, >2500 chars, or invalid names and unlocks cleanly when valid",
  !studioStyleMod.validateCreateDraftReadiness({
    input: "123456789",
    tone: "casual",
    hostCount: 2,
    length: "quick",
    displayNames: {},
  }).canSubmit &&
    !studioStyleMod.validateCreateDraftReadiness({
      input: "x".repeat(2501),
      tone: "casual",
      hostCount: 2,
      length: "quick",
      displayNames: {},
    }).canSubmit &&
    !studioStyleMod.validateCreateDraftReadiness({
      input: "Valid study topic over ten chars.",
      tone: "casual",
      hostCount: 2,
      length: "quick",
      displayNames: { maya: "leo" },
    }).canSubmit &&
    studioStyleMod.validateCreateDraftReadiness({
      input: "Valid 10+!",
      tone: "serious",
      hostCount: 3,
      length: "detailed",
      displayNames: { maya: "Aria" },
    }).canSubmit &&
    studioStyleMod.validateCreateDraftReadiness({
      input: "Deep dive commuting topic study notes",
      tone: "casual",
      hostCount: 2,
      length: "deep",
      displayNames: {},
    }).canSubmit,
);

// =========================================================================
// 3. Pure Renderer-Independent Camera Framing (`studio-camera.ts`)
// =========================================================================
const camWideEd = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "wide",
  hostCount: 2,
  artStyle: "editorial-vector",
});
const camFocusRiso = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "focus",
  hostCount: 2,
  artStyle: "risograph",
  focusSeat: "left",
});
const camVisualPaper = studioCameraMod.resolvePreviewCameraInstruction({
  preview: "visual",
  hostCount: 3,
  artStyle: "paper-cutout",
});

const ep = EpisodeSchema.parse(getFixtureByHostCount(2));
const editorialDecision = selectEditorialShot({
  episode: ep,
  activeSegmentIndex: 0,
  activeSegment: ep.segments[0],
  previousSegment: null,
  activeHost: ep.hosts[0],
  previousHost: undefined,
  isSpeaking: true,
  isInPadding: false,
  reactionHostId: null,
  playbackStatus: "playing",
  isBufferingAtBoundary: false,
});
const editorialCam = studioCameraMod.resolveEditorialCameraInstruction(
  editorialDecision,
  "editorial-vector",
);
const reducedCssVars = studioCameraMod.studioCameraToCssVars(camFocusRiso, true);

check(
  "06. studio-camera.ts emits deterministic preview & editorial coordinates + CSS custom properties (zero duration when reduced-motion)",
  camWideEd.zoom === 1 &&
    camFocusRiso.zoom > 1.15 &&
    camFocusRiso.easing.startsWith("steps(") &&
    camVisualPaper.visualSide === "right" &&
    editorialCam.shot === "wide-shot" &&
    reducedCssVars["--studio-camera-duration"] === "0ms" &&
    Number(reducedCssVars["--studio-camera-zoom"]) > 1.15,
);

// =========================================================================
// 4. Session Lifecycle Preservation (Max 5, Eviction, Remove, disposeAll)
// =========================================================================
{
  let disposed = 0;
  const store = createSessionEpisodeStore({
    createCompiler: () => {
      const snap = {
        sessionId: 1,
        episodeId: "ep_test",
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
        totalBatches: 1,
        completedTurns: 2,
        totalTurns: 2,
        openingBatchReadyCount: 2,
        openingBatchTotalCount: 2,
        failedTurnIds: [],
        failureMessage: null,
        hasRetryableFailure: false,
        hasBlockingFailure: false,
        compiledDurationMs: 2000,
        fullDurationMs: 2000,
        elapsedMs: 0,
        playableRangeMs: 2000,
        activeSegmentIndex: 0,
        activeSegment: undefined,
        previousSegment: null,
        activeSpeakerId: "host_maya",
        activeHost: undefined,
        previousHost: undefined,
        isSpeaking: false,
        isInPadding: false,
        reactionHostId: null,
        downloadFilename: "kuro.wav",
        fullAudioUrl: "blob:fake",
        turns: [],
        batches: [],
        timeline: [],
        hostIdentities: {},
        objectUrlCount: 1,
      };
      return {
        subscribe(fn) {
          fn(snap);
          return () => {};
        },
        getSnapshot: () => snap,
        startCompilation() {},
        startPodcast() {},
        pause() {},
        resume() {},
        replay() {},
        seekTo() {},
        retryFailedTurns() {},
        syncClock() {},
        getCompiledWavBlob: () => null,
        cancel() {},
        dispose() {
          disposed += 1;
        },
      };
    },
  });

  const styled = store.createSessionEpisode({
    episode: getFixtureByHostCount(2),
    source: "generated",
    studioStyle: {
      artStyle: "risograph",
      backdrop: "observatory",
      castStyle: "scholar",
      displayNames: { maya: "Professor K" },
    },
  });
  check(
    "07. Session store clones presentation-only studioStyle cleanly without altering episode hosts[]",
    styled.studioStyle?.artStyle === "risograph" &&
      styled.studioStyle?.displayNames.maya === "Professor K" &&
      styled.episode.hosts[0].name === "Maya" &&
      MAX_SESSION_EPISODES === 5,
  );
  store.removeSessionEpisode(styled.entryId);
  check("08. Removing episode revokes controller exactly once alongside its studioStyle", disposed === 1);
  store.disposeAll();
}

// =========================================================================
// 5. Static Component, CSS, Payload & Scope Isolation Audits
// =========================================================================
const formSrc = read("src/components/kuro/creation-form.tsx");
const studioPanelSrc = read("src/components/kuro/studio/kuromate-studio-panel.tsx");
const previewSrc = read("src/components/kuro/kuromate-preview.tsx");
const topicsSrc = read("src/components/kuro/create/suggested-topics.tsx");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
const cssSrc = read("src/app/globals.css");
const pkgJson = JSON.parse(read("package.json"));

check(
  "09. Create layout keeps Live Studio Preview outside swappable form, removes redundant Back to Home, and places morphing bar at top",
  !/Back to Home/.test(formSrc) &&
    formSrc.indexOf("<KuromatePreview") < formSrc.indexOf('data-kuro-workspace-bar="true"') &&
    (formSrc.match(/type=\{isCreateMode \? "submit" : "button"\}/g) ?? []).length === 1 &&
    formSrc.includes('aria-label="Open Kuro Studio"') &&
    formSrc.includes('"Return to episode creation"') &&
    formSrc.includes("!readiness.canSubmit || isSubmitting") &&
    formSrc.includes('data-kuro-topic-alert="true"') &&
    formSrc.includes("LockGlyph"),
);

check(
  "10. Inactive workspace panel is non-focusable (inert + aria-hidden) and rapid switches move focus safely",
  formSrc.includes("inert={!isCreateMode}") &&
    formSrc.includes("inert={isCreateMode}") &&
    formSrc.includes("aria-hidden={!isCreateMode}") &&
    formSrc.includes("aria-hidden={isCreateMode}") &&
    formSrc.includes("createHeadingRef.current") &&
    formSrc.includes("studioHeadingRef.current"),
);

check(
  "11. Create tone options include Casual, Serious, and Playful with zero Kurzgesagt anywhere in Production UI",
  formSrc.includes('"Casual"') &&
    formSrc.includes('"Serious"') &&
    /Playful/.test(formSrc) &&
    !/playful/i.test(studioPanelSrc) &&
    !/kurzgesagt/i.test(formSrc + studioPanelSrc + previewSrc + read("src/lib/experience/studio-style.ts")),
);

check(
  "12. Create SuggestedTopics reuses EPISODE_STARTER_TOPICS hydration-safely via rAF + circular refresh without duplicate pool",
  topicsSrc.includes("EPISODE_STARTER_TOPICS") &&
    topicsSrc.includes("getInitialStarterTopicBatch") &&
    topicsSrc.includes("pickNextStarterTopicBatch") &&
    !/Math\.random/.test(topicsSrc) &&
    topicsSrc.includes('aria-label="Show different topic ideas"'),
);

check(
  "13. API payload to /api/episodes never sends studioStyle or displayNames",
  /fetch\("\/api\/episodes"[\s\S]*?body:\s*JSON\.stringify\(requestCheck\.data\)/.test(shellSrc) &&
    !/displayNames|studioStyle/.test(read("src/app/api/episodes/route.ts")) &&
    !/displayNames|studioStyle/.test(read("contracts/episode.schema.ts")),
);

check(
  "14. Zero Canvas, Three.js, external URLs, storage APIs, or new dependencies introduced by Slice 2",
  !/<canvas|from ["']three|WebGL|localStorage|sessionStorage|indexedDB|caches\.open|https?:\/\//i.test(
    formSrc.replaceAll("https://github.com/jendrickcon/kuro", "") +
      studioPanelSrc +
      previewSrc +
      read("src/lib/experience/studio-style.ts") +
      read("src/lib/experience/studio-camera.ts"),
  ) &&
    assertRuntimeDependencies(pkgJson) &&
    pkgJson.scripts["test:wp-012-8:create-studio"] === "node scripts/test-wp-012-8-create-studio.mjs",
);

check(
  "15. Globals CSS defines morphing grid tracks, directional transitions, camera CSS variables, and reduced-motion disabling",
  cssSrc.includes(".kuro-workspace-bar--create") &&
    cssSrc.includes(".kuro-workspace-bar--studio") &&
    cssSrc.includes("--studio-camera-zoom") &&
    cssSrc.includes(".kuro-art-risograph") &&
    cssSrc.includes(".kuro-portrait-cam-divider") &&
    cssSrc.includes(".kuro-studio-modal-panel") &&
    /prefers-reduced-motion:\s*reduce[\s\S]*\.kuro-studio-camera-rig/.test(cssSrc),
);

// =========================================================================
// 6. Slice 2.5 & 2.5B — 9:16 Panoramic Stage, Auto-Director & Modal Checks
// =========================================================================
const portraitStageSrc = read("src/components/kuro/studio/studio-portrait-stage.tsx");
const panoramicRoomSrc = read("src/components/kuro/studio/studio-panoramic-room.tsx");
const studioRoomSrc = read("src/lib/experience/studio-room.ts");
const modalSrc = read("src/components/kuro/studio/studio-preview-modal.tsx");

check(
  "16. StudioPortraitStage uses StudioPanoramicRoom with panoramic Wide (and 3-row 3-host layout), solo Focus, and non-resizing Visual overlay",
  portraitStageSrc.includes("export function StudioPortraitStage") &&
    portraitStageSrc.includes("StudioPanoramicRoom") &&
    portraitStageSrc.includes("aspect-[9/16]") &&
    portraitStageSrc.includes('cameraMode={hosts.length === 3 ? "wide-3" : "wide"}') &&
    portraitStageSrc.includes("computeWideBroadcastTransform") &&
    portraitStageSrc.includes("data-wide-camera-layer") &&
    portraitStageSrc.includes("grid-rows-3") &&
    portraitStageSrc.includes('cameraPreview === "wide"') &&
    portraitStageSrc.includes('cameraPreview === "visual"') &&
    portraitStageSrc.includes("kuro-portrait-cam-divider") &&
    portraitStageSrc.includes("data-portrait-focus-solo=") &&
    portraitStageSrc.includes('data-portrait-visual-display="true"') &&
    portraitStageSrc.includes('data-portrait-visual-overlay="true"') &&
    !portraitStageSrc.includes('h-[42%]') &&
    portraitStageSrc.includes('data-studio-desk-ledge="true"') &&
    portraitStageSrc.includes("StudioMicBoom"),
);

const modalCode = modalSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
check(
  "17. StudioPreviewModal mounts via createPortal, enforces dialog a11y, scroll lock, background inert, Tab trap, focus restore & passive auto-director status",
  modalSrc.includes("export function StudioPreviewModal") &&
    modalSrc.includes("createPortal(") &&
    modalSrc.includes("document.body") &&
    modalSrc.includes("z-[100]") &&
    modalSrc.includes('role="dialog"') &&
    modalSrc.includes('aria-modal="true"') &&
    modalSrc.includes('aria-labelledby="kuro-studio-modal-title"') &&
    modalSrc.includes('document.body.style.overflow = "hidden"') &&
    modalSrc.includes("child.inert = true") &&
    modalSrc.includes('event.key === "Escape"') &&
    modalSrc.includes('event.key === "Tab"') &&
    modalSrc.includes("triggerRef.current?.focus()") &&
    modalSrc.includes('aria-label="Close full studio preview"') &&
    modalSrc.includes('data-kuro-auto-director-status="true"') &&
    modalSrc.includes("Auto-directed during playback") &&
    !/aria-pressed|aria-live|role="radio"|onCameraPreviewChange|onActiveHostIndexChange/.test(modalCode) &&
    (modalCode.match(/<button\b/g) ?? []).length === 1 &&
    !/<button\b/.test(modalCode.slice(modalCode.indexOf("data-kuro-auto-director-status"))),
);

const mobileTriggerMatch = previewSrc.match(
  /data-kuro-preview-expand-mobile="true"[\s\S]*?<\/button>/,
);
check(
  "18. KuromatePreview owns single auto-director timer, renders desktop 9:16 inline + expand button, mobile single tappable preview button with no nested buttons",
  previewSrc.includes("<StudioPortraitStage") &&
    previewSrc.includes("<StudioPreviewModal") &&
    previewSrc.includes("getAutoDirectorPreviewSequence") &&
    previewSrc.includes("AUTO_DIRECTOR_CUSTOMIZATION_PAUSE_MS") &&
    previewSrc.includes("IntersectionObserver") &&
    previewSrc.includes("visibilitychange") &&
    (previewSrc.match(/window\.setTimeout\(/g) ?? []).length === 1 &&
    !/window\.setInterval\(|window\.setTimeout\(/.test(modalSrc) &&
    !/window\.setTimeout\(/.test(portraitStageSrc) &&
    previewSrc.includes('data-kuro-preview-expand-desktop="true"') &&
    previewSrc.includes('aria-label="Open full studio preview"') &&
    previewSrc.includes('aria-label="Open full 9:16 studio preview"') &&
    previewSrc.includes("Full preview") &&
    previewSrc.includes("calc((100dvh - 276px) * 9 / 16)") &&
    Boolean(mobileTriggerMatch) &&
    !/<button\b/.test(mobileTriggerMatch[0]),
);

check(
  "19. CreationForm anchors desktop sticky 9:16 left column without manual camera state/props",
  formSrc.includes("lg:sticky lg:top-[76px] lg:self-start") &&
    !/setCameraPreview|onCameraPreviewChange|onActiveHostIndexChange|setActiveHostIndex/.test(formSrc),
);

check(
  "20. Preserved test:wp-012-6 Checks 6a-6c invariants on kuromate-preview.tsx",
  /getFixtureByHostCount\(hostCount\)/.test(previewSrc) &&
    /hosts\.map\(/.test(previewSrc) &&
    /data-cast-count=\{hosts\.length\}/.test(previewSrc) &&
    /h-9 w-11/.test(previewSrc) &&
    !/h-7 w-9/.test(previewSrc) &&
    /overflow-hidden/.test(previewSrc) &&
    !/w-\[106%\]|-mx-3/.test(previewSrc),
);

check(
  "21. Zero Canvas, Three.js, WebGL, storage APIs, dangerouslySetInnerHTML, external URLs, or forbidden brands across Slice 2.5B files",
  !/<canvas|from ["']three|WebGL|localStorage|sessionStorage|indexedDB|caches\.open|dangerouslySetInnerHTML|https?:\/\/|Kuro AI|KuroCast|Klaro|Kurzgesagt|playful/i.test(
    portraitStageSrc + panoramicRoomSrc + studioRoomSrc + modalSrc + previewSrc,
  ),
);

// =========================================================================
// 7. Slice 2.5B — Panoramic Room, Crops, Role-Label Removal & Auto-Director
// =========================================================================
const twoLeft = studioRoomMod.getWideSeatCrop(2, "left");
const twoRight = studioRoomMod.getWideSeatCrop(2, "right");
const threeLeft = studioRoomMod.getWideSeatCrop(3, "left");
const threeCenter = studioRoomMod.getWideSeatCrop(3, "center");
const threeRight = studioRoomMod.getWideSeatCrop(3, "right");
const focusLeft = studioRoomMod.getFocusSeatCrop("left");
const focusCenter = studioRoomMod.getFocusSeatCrop("center");
const focusRight = studioRoomMod.getFocusSeatCrop("right");
const visualCrop = studioRoomMod.getVisualRoomCrop();

check(
  "22. Panoramic studio room defines 600x180 coordinate system, desk/horizon lines, and overlapping 2-host & 3-host crops",
  studioRoomMod.STUDIO_ROOM_WIDTH === 600 &&
    studioRoomMod.STUDIO_ROOM_HEIGHT === 180 &&
    studioRoomMod.STUDIO_ROOM_CENTER_X === 300 &&
    twoLeft.x === 0 &&
    twoLeft.width === 320 &&
    twoRight.x === 280 &&
    twoRight.width === 320 &&
    twoLeft.x + twoLeft.width > 300 &&
    twoRight.x < 300 &&
    threeLeft.x === 0 &&
    threeCenter.x === 190 &&
    threeRight.x === 380 &&
    focusLeft.width < visualCrop.width &&
    focusCenter.width < visualCrop.width &&
    focusRight.width < visualCrop.width &&
    visualCrop.width >= 500,
);

check(
  "23. All 4 active backdrops define center-spanning landmarks & shared desk/horizon in StudioPanoramicRoom",
  Object.keys(studioRoomMod.STUDIO_BACKDROP_LANDMARKS).length === 4 &&
    Object.values(studioRoomMod.STUDIO_BACKDROP_LANDMARKS).every(
      (m) => m.landmarkStartX < 300 && m.landmarkEndX > 300,
    ) &&
    panoramicRoomSrc.includes("STUDIO_ROOM_HORIZON_Y") &&
    panoramicRoomSrc.includes("STUDIO_ROOM_DESK_Y") &&
    panoramicRoomSrc.includes("classic-studio") &&
    panoramicRoomSrc.includes("classroom") &&
    panoramicRoomSrc.includes("forest") &&
    panoramicRoomSrc.includes("observatory") &&
    !studioStyleMod.STUDIO_BACKDROP_IDS.includes("noir-lounge"),
);

check(
  "24. Wide host sizes increased with head bounds readable and role suffixes (explainer/learner/skeptic) removed from preview & studio UI",
  portraitStageSrc.includes("h-[76px] w-[92px]") &&
    portraitStageSrc.includes("h-[56px] w-[68px]") &&
    portraitStageSrc.includes("h-[116px] w-[140px]") &&
    !/host\.role|explainer|learner|skeptic/i.test(
      portraitStageSrc + studioPanelSrc + previewSrc + modalSrc,
    ) &&
    ep.hosts.every((h) => Boolean(h.role)),
);

check(
  "25. Manual Camera Preview heading & buttons removed from KuromateStudioPanel",
  !/Camera Preview|STUDIO_CAMERA_PREVIEW_OPTIONS|onCameraPreviewChange/.test(studioPanelSrc),
);

const seq2 = studioRoomMod.getAutoDirectorPreviewSequence(2);
const seq3 = studioRoomMod.getAutoDirectorPreviewSequence(3);
check(
  "26. Pure auto-director sequence helper emits unhurried 2-host & 3-host sequences without timers or DOM",
  seq2.length === 4 &&
    seq2.map((s) => `${s.mode}:${s.activeHostIndex}:${s.durationMs}`).join("|") ===
      "wide:0:4600|focus:0:5000|focus:1:5000|wide:0:4800" &&
    seq3.length === 5 &&
    seq3.map((s) => `${s.mode}:${s.activeHostIndex}:${s.durationMs}`).join("|") ===
      "wide:0:4600|focus:0:4600|focus:1:4600|focus:2:4600|wide:0:4600" &&
    seq2.every((s) => s.activeHostIndex >= 0 && s.activeHostIndex < 2) &&
    seq3.every((s) => s.activeHostIndex >= 0 && s.activeHostIndex < 3) &&
    !/setTimeout|setInterval|window\.|document\.|useEffect|useState/.test(studioRoomSrc),
);

check(
  "27. Reduced motion holds strictly on Wide without advancing timer",
  previewSrc.includes("if (reducedMotion)") &&
    previewSrc.includes("const activeStepIndex = reducedMotion ? 0 :"),
);

check(
  "28. Studio workspace trigger uses circular 48x48 icon-only TwinSparklesGlyph and full-bleed Studio swatches (zero mic glyph or cramped text label)",
  formSrc.includes("TwinSparklesGlyph") &&
    !/StudioMicGlyph/.test(formSrc) &&
    formSrc.includes('data-kuro-workspace-studio-trigger="true"') &&
    formSrc.includes('aria-label="Open Kuro Studio"') &&
    formSrc.includes("h-12 w-12 min-h-12 min-w-12 items-center justify-center rounded-full") &&
    !/>\s*Studio\s*<\/span>/.test(formSrc) &&
    studioPanelSrc.includes("CastStyleSwatchArt") &&
    studioPanelSrc.includes("ArtStyleSwatchArt") &&
    studioPanelSrc.includes("BackdropSwatchArt") &&
    cssSrc.includes(".kuro-workspace-bar--create .kuro-workspace-slot--right {\n  flex-grow: 0;"),
);

check(
  "29. Suggested starter topic replace function replaces cleanly and never spam-appends",
  !/\$\{current\.replace/.test(topicsSrc) &&
    topicsSrc.includes("export function applySuggestedTopic") &&
    topicsSrc.includes("return prompt.trim();"),
);

console.log(
  `\nWP-012.8 Slice 2, 2.5 & 2.5B Create & Studio tests complete: ${passed} passed, ${failed} failed.`,
);
if (failed > 0) process.exit(1);
