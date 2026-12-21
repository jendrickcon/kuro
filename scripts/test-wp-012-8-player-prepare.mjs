// WP-012.8 Final Slice 3 verification: WAV PCM loudness envelope extractor,
// Studio Warm-Up (#prepare), Directed Studio & Audio-Reactive Player (#player),
// frosted broadcast HUD visuals, shared ambient backdrop, and starter-tag replace polish.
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

const audioEnvelopeMod = await import("@/lib/experience/audio-envelope");
const loadingMod = await import("@/lib/episode/unified-loading-state");
const geminiServiceMod = await import("@/lib/episode/gemini-service");
const studioStyleMod = await import("@/lib/experience/studio-style");

function buildSyntheticWav(samples) {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 16000, true); // 16kHz
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * 2, samples[i], true);
  }
  return buf;
}

// =========================================================================
// 1. Pure WAV PCM Loudness Envelope & Sample Cadence Checks
// =========================================================================
const silentSamples = new Int16Array(1600); // 100ms silence
const silentEnv = audioEnvelopeMod.computeWavAmplitudeEnvelope(buildSyntheticWav(silentSamples), 40);
check(
  "01. computeWavAmplitudeEnvelope returns ~0 energy across silent 16-bit PCM WAV",
  silentEnv.samples.length === 3 && silentEnv.samples.every((s) => s === 0),
  JSON.stringify(silentEnv),
);

const sineSamples = new Int16Array(3200); // 200ms @ 16kHz
for (let i = 0; i < sineSamples.length; i++) {
  sineSamples[i] = Math.round(Math.sin((i / 16000) * Math.PI * 2 * 440) * 18000);
}
const sineEnv = audioEnvelopeMod.computeWavAmplitudeEnvelope(buildSyntheticWav(sineSamples), 40);
const midSample = audioEnvelopeMod.sampleAudioEnvelopeAtMs(sineEnv, 95);
check(
  "02. computeWavAmplitudeEnvelope extracts expressive energy (>0.6) from loud PCM sine and interpolates cleanly",
  sineEnv.samples.length === 5 &&
    sineEnv.durationMs === 200 &&
    sineEnv.samples.every((s) => s > 0.6 && s <= 1) &&
    midSample > 0.6 &&
    audioEnvelopeMod.sampleAudioEnvelopeAtMs(sineEnv, -10) === 0 &&
    audioEnvelopeMod.sampleAudioEnvelopeAtMs(sineEnv, 9999) === 0,
  `midSample=${midSample}, env=${JSON.stringify(sineEnv)}`,
);

const badEnv = audioEnvelopeMod.computeWavAmplitudeEnvelope(new ArrayBuffer(12));
check(
  "03. computeWavAmplitudeEnvelope fails safely on malformed/short buffers",
  badEnv.samples.length === 0 && badEnv.durationMs === 0,
);

const pausedSampleEnergy = audioEnvelopeMod.computeSampleCadenceEnergy(250, false);
const playingSampleEnergy = [0, 120, 260, 480, 910].map((ms) =>
  audioEnvelopeMod.computeSampleCadenceEnergy(ms, true),
);
check(
  "04. computeSampleCadenceEnergy yields 0 when not speaking and bounded (0..1] cadence when speaking",
  pausedSampleEnergy === 0 &&
    playingSampleEnergy.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
    playingSampleEnergy.some((v) => v > 0.2),
  JSON.stringify(playingSampleEnergy),
);

// =========================================================================
// 2. Shell Wiring, Shared Ambient Backdrop & Starter-Topic Replace Polish
// =========================================================================
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
const prepSrc = read("src/components/kuro/generation-status.tsx");
const playerSrc = read("src/components/kuro/player/episode-player.tsx");
const stageSrc = read("src/components/kuro/player/podcast-stage.tsx");
const hostSrc = read("src/components/kuro/player/kuromate-host.tsx");
const monitorSrc = read("src/components/kuro/player/contextual-monitor.tsx");
const portraitSrc = read("src/components/kuro/studio/studio-portrait-stage.tsx");
const topicsSrc = read("src/components/kuro/create/suggested-topics.tsx");
const formSrc = read("src/components/kuro/creation-form.tsx");
const cssSrc = read("src/app/globals.css");
const pkgJson = JSON.parse(read("package.json"));

check(
  "05. KuroAppShell passes studioStyle to GenerationStatus and EpisodePlayer plus audio WAV accessor",
  shellSrc.includes("studioStyle={preparingEntry?.studioStyle ?? studioStyle}") &&
    shellSrc.includes("studioStyle={activeEntry.studioStyle ?? studioStyle}") &&
    shellSrc.includes("getAudioWavBlob={(batchIndex) =>") &&
    shellSrc.includes("activeEntry.controller.getFullWavBlob()") &&
    shellSrc.includes("activeEntry.controller.getBatchWavBlob(batchIndex)"),
);

check(
  "06. Shared subtle ambient studio backdrop renders only on create/episodes/prepare (never player)",
  shellSrc.includes('screen === "create" || screen === "episodes" || screen === "prepare"') &&
    shellSrc.includes('data-kuro-ambient-backdrop="true"') &&
    shellSrc.includes("kuro-ambient-studio-grid") &&
    shellSrc.includes("kuro-ambient-studio-wash") &&
    cssSrc.includes(".kuro-ambient-studio-grid") &&
    cssSrc.includes(".kuro-ambient-studio-wash"),
);

check(
  "07. applySuggestedTopic replaces text cleanly without spam-appending",
  topicsSrc.includes("return prompt.trim();") && !topicsSrc.includes("${current.replace"),
);

check(
  "08. Create mode Studio trigger stays 48x48 circular TwinSparklesGlyph without visible 'Studio' label",
  formSrc.includes("TwinSparklesGlyph") &&
    !/StudioMicGlyph/.test(formSrc) &&
    formSrc.includes("h-12 w-12 min-h-12 min-w-12 items-center justify-center rounded-full") &&
    !/>\s*Studio\s*<\/span>/.test(formSrc) &&
    cssSrc.includes(".kuro-workspace-bar--create .kuro-workspace-slot--right {\n  flex-grow: 0;"),
);

// =========================================================================
// 3. Studio Warm-Up Preparation (#prepare) Checks
// =========================================================================
const sampleCompilingView = loadingMod.deriveBatchUnifiedLoadingView({
  scriptPhase: "idle",
  episode: null,
  compilerSnapshot: null,
  hostCount: 2,
});
check(
  "09. GenerationStatus renders WP-013C Panoramic Loading Studio with Plush Kuro, breakout overlay, honest milestones, and zero fake speed/Skip intro controls",
  prepSrc.includes("<StudioPanoramicRoom") &&
    prepSrc.includes("panoramicLandscape") &&
    prepSrc.includes('data-kuro-prepare-stage="true"') &&
    prepSrc.includes("resolveKuromateDisplayName") &&
    prepSrc.includes("KuromateCharacterSvg") &&
    prepSrc.includes("<KuroMascot") &&
    prepSrc.includes("<KuroBreakoutOverlay") &&
    prepSrc.includes("computeHonestWarmupProgress") &&
    !/LOADING_STEPS|CastAccessoryOverlay|Skip intro|warmup-speed-toggle/.test(prepSrc) &&
    (prepSrc.match(/data-kuro-voice-counter="true"/g) ?? []).length === 1 &&
    prepSrc.includes("voice turns ready") &&
    prepSrc.includes("Play the episode") &&
    prepSrc.includes("Browse Episodes while loading") &&
    prepSrc.includes("Cancel and edit") &&
    sampleCompilingView.panelTitle === "Preparing your conversation",
);

// =========================================================================
// 4. Directed Studio Player, Frosted Broadcast HUD & Audio-Energy Motion
// =========================================================================
check(
  "10. EpisodePlayer drives --kuro-audio-energy via rAF with zero per-frame React state and resolves custom display names",
  playerSrc.includes("computeWavAmplitudeEnvelope") &&
    playerSrc.includes("sampleAudioEnvelopeAtMs") &&
    playerSrc.includes("computeSampleCadenceEnergy") &&
    playerSrc.includes('setProperty("--kuro-audio-energy"') &&
    playerSrc.includes("resolveKuromateDisplayName") &&
    playerSrc.includes("studioStyle={studioStyle}"),
);

check(
  "11. PodcastStage & KuromateHost wire StudioPanoramicRoom, studio-camera.ts, castStyle presets, and names-only badges",
  stageSrc.includes("<StudioPanoramicRoom") &&
    stageSrc.includes("resolveEditorialCameraInstruction") &&
    stageSrc.includes("studioCameraToCssVars") &&
    stageSrc.includes("kuro-studio-camera-rig") &&
    stageSrc.includes("kuro-studio-camera-bg") &&
    stageSrc.includes("kuro-studio-camera-fg") &&
    hostSrc.includes("KuromateCharacterSvg") &&
    hostSrc.includes("data-cast-style={castStyle}") &&
    hostSrc.includes("resolvedLabel"),
);

check(
  "12. ContextualMonitor and StudioPortraitStage use translucent per-art-style frosted HUD styling",
  monitorSrc.includes("kuro-visual-hud") &&
    monitorSrc.includes("kuro-visual-hud--${artStyle}") &&
    portraitSrc.includes("<ContextualMonitor") &&
    cssSrc.includes(".kuro-visual-hud") &&
    cssSrc.includes("backdrop-filter: blur(6px);"),
);

check(
  "13. Globals CSS consumes --kuro-audio-energy safely with prefers-reduced-motion calm overrides",
  cssSrc.includes("var(--kuro-audio-energy, 0)") &&
    /prefers-reduced-motion:\s*reduce[\s\S]*\.kuro-warmup-host/.test(cssSrc),
);

// =========================================================================
// 5. Dependency & Slice Boundary Guardrails
// =========================================================================
check(
  "14. Approved dependency allowlist preserved, test:wp-012-8:slice3 script registered, zero storage/three/canvas/provider leaks",
  assertRuntimeDependencies(pkgJson) &&
    pkgJson.scripts["test:wp-012-8:slice3"] === "node scripts/test-wp-012-8-player-prepare.mjs" &&
    !/localStorage|sessionStorage|indexedDB|caches\.open|<canvas|from ["']three|WebGL|transition-all|Kurzgesagt|Kuro AI|KuroCast|Klaro/i.test(
      read("src/lib/experience/audio-envelope.ts") + prepSrc + playerSrc + stageSrc + hostSrc + monitorSrc,
    ),
);

const promptSrc = read("src/lib/episode/gemini-prompt.ts");

// =========================================================================
// 6. WP-012.8 Slice 3B Patch Checks (Voice Lock, Smooth Focus, Non-Resizing Visuals)
// =========================================================================
check(
  "15. Gemini prompt explicitly locks canonical Maya / Leo / Sam host names, IDs, and roles",
  promptSrc.includes("host_maya") &&
    promptSrc.includes("host_leo") &&
    promptSrc.includes("host_sam") &&
    promptSrc.includes("Maya") &&
    promptSrc.includes("Leo") &&
    promptSrc.includes("Sam"),
);

const sampleRequest2Host = {
  input: "Explain how cellular respiration works in eukaryotic cells.",
  tone: "casual",
  hostCount: 2,
  length: "quick",
};
const sampleRequest3Host = {
  ...sampleRequest2Host,
  hostCount: 3,
};
const candStandard2 = geminiServiceMod.assembleEpisodeCandidate(
  {
    title: "Cell Energy",
    hosts: [
      { id: "host_maya", name: "Maya", role: "explainer" },
      { id: "host_leo", name: "Leo", role: "learner" },
    ],
    segments: [],
  },
  sampleRequest2Host,
);
const candSwapped2 = geminiServiceMod.assembleEpisodeCandidate(
  {
    title: "Cell Energy",
    hosts: [
      { id: "host_1", name: "Leo", role: "learner" },
      { id: "host_2", name: "Maya", role: "explainer" },
    ],
    segments: [],
  },
  sampleRequest2Host,
);
const candNonCanonical2 = geminiServiceMod.assembleEpisodeCandidate(
  {
    title: "Cell Energy",
    hosts: [
      { id: "host_1", name: "Alex", role: "explainer" },
      { id: "host_2", name: "Jordan", role: "learner" },
    ],
    segments: [],
  },
  sampleRequest2Host,
);
const candStandard3 = geminiServiceMod.assembleEpisodeCandidate(
  {
    title: "Cell Energy",
    hosts: [
      { id: "host_maya", name: "Maya", role: "explainer" },
      { id: "host_leo", name: "Leo", role: "learner" },
      { id: "host_sam", name: "Sam", role: "skeptic" },
    ],
    segments: [],
  },
  sampleRequest3Host,
);

check(
  "16. assembleEpisodeCandidate locks Maya/Leo/Sam canonical voiceIds with zero gender swaps or guest voices",
  candStandard2?.hosts?.[0]?.voiceId === "kuromate_maya_v1" &&
    candStandard2?.hosts?.[1]?.voiceId === "kuromate_leo_v1" &&
    candSwapped2?.hosts?.[0]?.voiceId === "kuromate_leo_v1" &&
    candSwapped2?.hosts?.[1]?.voiceId === "kuromate_maya_v1" &&
    candNonCanonical2?.hosts?.[0]?.voiceId === "kuromate_maya_v1" &&
    candNonCanonical2?.hosts?.[1]?.voiceId === "kuromate_leo_v1" &&
    candStandard3?.hosts?.[0]?.voiceId === "kuromate_maya_v1" &&
    candStandard3?.hosts?.[1]?.voiceId === "kuromate_leo_v1" &&
    candStandard3?.hosts?.[2]?.voiceId === "kuromate_sam_v1" &&
    ![...candNonCanonical2.hosts, ...candStandard3.hosts].some((h) =>
      String(h.voiceId).includes("guest"),
    ),
  JSON.stringify({
    std2: candStandard2?.hosts,
    swapped2: candSwapped2?.hosts,
    nonCanon2: candNonCanonical2?.hosts,
    std3: candStandard3?.hosts,
  }),
);

check(
  "17. studio-style resolves voiceId before index and preserves host.name when custom override is empty",
  studioStyleMod.resolveCanonicalKuromateKey(
    { id: "host_1", name: "Speaker", voiceId: "kuromate_leo_v1" },
    0,
  ) === "leo" &&
    studioStyleMod.resolveCanonicalKuromateKey(
      { id: "host_2", name: "Speaker", voiceId: "kuromate_maya_v1" },
      1,
    ) === "maya" &&
    studioStyleMod.resolveKuromateDisplayName(
      { id: "host_1", name: "Alex", voiceId: "kuromate_maya_v1" },
      {},
      0,
    ) === "Alex" &&
    studioStyleMod.resolveKuromateDisplayName(
      { id: "host_1", name: "Alex", voiceId: "kuromate_maya_v1" },
      { maya: "Aria" },
      0,
    ) === "Aria",
);

check(
  "18. Player stage renders true multi-cam cuts (solo Focus, vertical Split, stacked Wide), keeps visual HUD always-absolute & non-docked, smooths audio energy, and centers unclipped halo",
  stageSrc.includes("kuro-stage-visual-zone pointer-events-none absolute inset-x-3") &&
    stageSrc.includes("getFocusSeatCrop") &&
    stageSrc.includes("getWideSeatCrop") &&
    stageSrc.includes('data-player-cam-layout={camLayout}') &&
    stageSrc.includes('data-player-cam-split="true"') &&
    stageSrc.includes('data-player-cam-stacked="true"') &&
    !/return\s+"docked"/.test(stageSrc) &&
    hostSrc.includes("data-layout-mode={layoutMode}") &&
    playerSrc.includes("smoothedEnergyRef") &&
    playerSrc.includes("0.58 : 0.36") &&
    cssSrc.includes('.kuro-player-cam-divider-v') &&
    cssSrc.includes('transform: translateX(-50%) scale(calc(1 + var(--kuro-audio-energy, 0) * 0.12))') &&
    cssSrc.includes(".kuro-visual-hud-enter") &&
    !/animation:\s*kuromate-talk-lean/.test(cssSrc),
);

check(
  "19. StudioPortraitStage overlays visual cue cleanly over unchanged Wide stacked stage without resizing",
  portraitSrc.includes('cameraPreview === "wide"') &&
    portraitSrc.includes('cameraPreview === "visual"') &&
    portraitSrc.includes('data-portrait-visual-overlay="true"') &&
    !portraitSrc.includes('h-[42%]'),
);

const episodesSrc = read("src/components/kuro/session-episodes-screen.tsx");
const thumbSrc = read("src/components/kuro/episodes/episode-mini-thumbnail.tsx");
const storeSrc = read("src/lib/experience/session-episode-store.ts");
const roomSrc = read("src/components/kuro/studio/studio-panoramic-room.tsx");
const controlsSrc = read("src/components/kuro/player/playback-controls.tsx");
const transcriptDlSrc = read("src/components/kuro/player/transcript-download.tsx");
const noticeSrc = read("src/components/kuro/player/player-notice.tsx");

check(
  "20. Warm glow layering keeps ambient backdrop z-0 behind z-10 content, Episodes cards opaque, MiniThumbnail scrim z-10 behind z-20 badge, and Player keylight behind StudioPanoramicRoom",
  shellSrc.includes('className="relative isolate min-h-dvh') &&
    shellSrc.includes('className="pointer-events-none fixed inset-0 z-0 overflow-hidden"') &&
    shellSrc.includes('<div className="relative z-10">') &&
    episodesSrc.includes("relative min-h-[70vh] bg-transparent") &&
    !/bg-\[var\(--kuro-studio-surface\)\]\/(?:85|80|65|45|75)/.test(episodesSrc) &&
    thumbSrc.includes("pointer-events-none absolute inset-x-0 top-0 z-10") &&
    thumbSrc.includes("pointer-events-none absolute inset-x-0 top-0 z-20") &&
    stageSrc.indexOf('<div className="kuro-stage-keylight" />') > -1 &&
    stageSrc.indexOf('<div className="kuro-stage-keylight" />') <
      stageSrc.indexOf("<StudioPanoramicRoom") &&
    cssSrc.includes("rgba(244, 231, 206, 0.022)") &&
    /\.kuro-stage-keylight\s*\{[\s\S]*z-index:\s*0;/.test(cssSrc),
);

check(
  "21. Sample Preview receives and preserves user's chosen StudioStyleConfig",
  storeSrc.includes("openSamplePreview: (sampleEpisode: Episode, studioStyle?: StudioStyleConfig)") &&
    storeSrc.includes("openSamplePreview(sampleEpisode, studioStyle)") &&
    shellSrc.includes("store.openSamplePreview(sample, cloneStudioStyleConfig(studioStyle))"),
);

check(
  "22. StudioPanoramicRoom & GenerationStatus support panoramic landscape warm-up, arriving Kuromates, and interactive Kuro breakout",
  roomSrc.includes("animateWarmup") &&
    roomSrc.includes("panoramicLandscape") &&
    roomSrc.includes("data-animate-warmup=") &&
    roomSrc.includes("kuro-prep-blinds-left") &&
    roomSrc.includes("kuro-prep-chalk-eraser") &&
    roomSrc.includes("kuro-prep-pine-sway") &&
    roomSrc.includes("kuro-prep-noir-blinds") &&
    roomSrc.includes("kuro-prep-dome-shutter-left") &&
    prepSrc.includes("data-arrival-side={seat.arrivalSide}") &&
    prepSrc.includes("animateWarmup={shouldAnimateWarmup}") &&
    prepSrc.includes('data-testid="warmup-perimeter-stroke"') &&
    prepSrc.includes('data-testid="warmup-completion-overlay"') &&
    cssSrc.includes('.kuro-warmup-host[data-arrived="false"][data-arrival-side="left"]') &&
    cssSrc.includes('.kuro-warmup-host[data-arrived="true"]'),
);

check(
  "23. PlaybackControls renders circular 3-button Previous / Play-Pause-Replay / Next transport (SkipBack/SkipForward, zero 10s badge or Restart button)",
  controlsSrc.includes('data-kuro-transport-bar="true"') &&
    controlsSrc.includes('data-kuro-seek-back="true"') &&
    controlsSrc.includes('data-kuro-seek-forward="true"') &&
    controlsSrc.includes("<SkipBack") &&
    controlsSrc.includes("<SkipForward") &&
    !/SEEK_STEP_MS|>10</.test(controlsSrc) &&
    !/grid-cols-4/.test(controlsSrc) &&
    !/Restart episode from turn 1|>Restart</.test(controlsSrc) &&
    controlsSrc.includes('data-transport-icon="play"') &&
    controlsSrc.includes('data-transport-icon="pause"') &&
    controlsSrc.includes('data-transport-icon="replay"'),
);

check(
  "24. TranscriptDownload avoids height expansion with crisp hover, PlayerNotice hides normal ready pill, and Player rail aligns flush with custom dark scrollbars",
  !/<p[^>]*>[\s\S]*downloadedMessage/.test(transcriptDlSrc) &&
    transcriptDlSrc.includes("hover:bg-[var(--kuro-studio-surface-hi)]") &&
    noticeSrc.includes("isNormalReadyGenerated") &&
    playerSrc.includes("lg:items-stretch") &&
    playerSrc.includes("kuro-studio-scroll mt-2.5 min-h-0 flex-1") &&
    cssSrc.includes(".kuro-studio-scroll::-webkit-scrollbar-thumb"),
);

console.log(`\nWP-012.8 Final Slice 3 tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
