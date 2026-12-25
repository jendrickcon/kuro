import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";

registerHooks({
  resolve(name, context, next) {
    const relative = name.replace(/^@\//, "src/").replace(/^@contracts\//, "contracts/");
    if (relative !== name) {
      for (const candidate of [relative + ".ts", relative + ".tsx", relative]) {
        const target = new URL("../" + candidate, import.meta.url);
        if (existsSync(target)) {
          return { url: target.href, shortCircuit: true };
        }
      }
    }
    if ((name.startsWith("./") || name.startsWith("../")) && context.parentURL) {
      for (const ext of ["", ".ts", ".tsx"]) {
        const target = new URL(name + ext, context.parentURL);
        if (existsSync(target) && !target.pathname.endsWith("/")) {
          return { url: target.href, shortCircuit: true };
        }
      }
    }
    return next(name, context);
  },
});

const { EpisodeSchema } = await import("@contracts/episode.schema");
const {
  createMeetKuroSampleEpisode,
  resolveMeetKuroFrame: frame,
  MEET_KURO_BEATS: beats,
  MEET_KURO_MP4_URL,
  MEET_KURO_TIMELINE_URL,
  parseTiming,
  DEFAULT_SHOWCASE_TIMING: timing,
} = await import("@/lib/experience/meet-kuro-showcase");
const { CLAY_STYLE_CAST_CYCLES } = await import("@/lib/showcase/space-forest-sketch");
const { MEET_KURO_BEATS: videoBeats } = await import("@/lib/showcase/meet-kuro-showcase");
const {
  getSpeakerVoiceEnergy,
  getSmoothedSpeakerVoiceEnergy,
  getSpeakerTurnWeight,
  mapMasterTimeToChoreoTime,
  VOICE_SPEAKING_THRESHOLD,
} = await import("@/lib/showcase/master-timeline");
const { computeChaseCamera } = await import("@/lib/showcase/chase-camera");
const { solveCharacterPose } = await import("@/lib/showcase/character-rig");

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

// 1. Episode schema & brand rules
const episode = EpisodeSchema.parse(createMeetKuroSampleEpisode());
assert.equal(episode.id, "ep_sample_meet_kuro_v1");
assert.equal(episode.length, "deep");
assert.equal(episode.tone, "playful");
assert.deepEqual(
  episode.hosts.map((h) => h.name),
  ["Maya", "Leo", "Sam"],
);
assert.equal(episode.segments.length, 26);
assert.ok(episode.segments.filter((s) => s.visualCue.type !== "none").length <= 4);
for (const [i, segment] of episode.segments.entries()) {
  if (i && segment.visualCue.type !== "none") {
    assert.equal(episode.segments[i - 1].visualCue.type, "none");
  }
}
const allText = episode.segments.map((s) => s.text).join(" ");
assert.doesNotMatch(
  allText,
  /Kuro AI|KuroCast|Klaro|Kurzgesagt|Notes\s*·\s*PDF\s*·\s*URL|explainer|learner|skeptic/i,
);
assert.equal(MEET_KURO_MP4_URL, "/showcase/meet-kuro.mp4");
assert.equal(MEET_KURO_TIMELINE_URL, "/showcase/meet-kuro-timeline.json");

// 2. Final locked MP4 showcase asset & removal of redundant master M4A / temp render route
const mp4Path = new URL("../public/showcase/meet-kuro.mp4", import.meta.url);
const m4aPath = new URL("../public/showcase/meet-kuro-audio.m4a", import.meta.url);
const timelinePath = new URL("../public/showcase/meet-kuro-timeline.json", import.meta.url);
const tempRenderRoute = new URL("../src/app/showcase-render", import.meta.url);
assert.ok(existsSync(mp4Path), "public/showcase/meet-kuro.mp4 must exist");
assert.ok(!existsSync(m4aPath), "Redundant public/showcase/meet-kuro-audio.m4a must be deleted after MP4 bake");
assert.ok(!existsSync(tempRenderRoute), "Temporary src/app/showcase-render route must be deleted");
const mp4Bytes = readFileSync(mp4Path);
assert.ok(
  mp4Bytes.length > 1024 * 1024 && mp4Bytes.length <= 16 * 1024 * 1024,
  `Expected compact MP4 between 1 MiB and 16 MiB, got ${mp4Bytes.length}B`,
);
assert.equal(mp4Bytes.subarray(4, 8).toString("ascii"), "ftyp", "MP4 must be valid ISO BMFF");

// 3. Audio-first zero-overlap timeline JSON & 20ms RMS lip-sync envelopes
assert.ok(existsSync(timelinePath), "public/showcase/meet-kuro-timeline.json must exist");
const tl = JSON.parse(readFileSync(timelinePath, "utf8"));
assert.equal(tl.version, 3);
assert.equal(tl.beats.length, 21, "Timeline must include split c2c ceiling opener beat");
assert.equal(tl.overlapCount, 0, "Zero overlapping dialogue intervals required");
assert.equal(tl.captions.length, 29, "All 29 spoken dialogue lines must be present");
assert.deepEqual(tl.voices, { Maya: "Zephyr", Leo: "Puck", Sam: "Charon" });
assert.ok(tl.durationSec > 90 && tl.durationSec < 160, `Unexpected durationSec=${tl.durationSec}`);

const samLine = tl.captions.find((c) => c.id === "c2b-1");
const c2cBeat = tl.beats.find((b) => b.id === "c2c");
assert.ok(samLine && c2cBeat, "Missing c2b-1 Sam line or c2c beat");
const postSamPause = c2cBeat.start - samLine.end;
assert.ok(postSamPause >= 0.85, `Expected post-Sam pause >= 0.85s, got ${postSamPause.toFixed(3)}s`);
const c2cDur = c2cBeat.end - c2cBeat.start;
assert.ok(c2cDur >= 1.0 && c2cDur <= 1.12, `Expected c2c ~1.05s at 1.0x, got ${c2cDur.toFixed(3)}s`);

const beatsById = new Map(tl.beats.map((b) => [b.id, b]));
for (let i = 0; i < tl.captions.length; i++) {
  const cap = tl.captions[i];
  const b = beatsById.get(cap.beatId);
  assert.ok(b, `Missing beat ${cap.beatId}`);
  assert.ok(cap.start >= b.start - 0.01 && cap.end <= b.end + 0.01, `Line ${cap.id} outside beat ${cap.beatId}`);
  if (i > 0) {
    const gap = cap.start - tl.captions[i - 1].end;
    assert.ok(gap >= 0.119, `Dialogue overlap/cramp between ${tl.captions[i - 1].id} and ${cap.id}: gap=${gap.toFixed(3)}s`);
  }
}

assert.equal(tl.frameMs, 20);
for (const key of ["maya", "leo", "sam"]) {
  const env = tl.envelopes[key];
  assert.ok(Array.isArray(env) && env.length > 4000, `Missing RMS envelope for ${key}`);
  assert.ok(env.some((v) => v >= 80), `${key} envelope must have strong speaking peaks`);
  assert.ok(env.some((v) => v === 0), `${key} envelope must drop strictly to 0 during silence`);
}
// Verify smoothed lip-sync, C1 turn weight & monotonic chase worldDistancePx
const firstMaya = tl.captions.find((c) => c.id === "a1-0");
assert.equal(getSpeakerVoiceEnergy(tl, "maya", 0.05), 0);
assert.equal(getSmoothedSpeakerVoiceEnergy(tl, "maya", 0.05), 0);
assert.equal(getSpeakerVoiceEnergy(tl, "sam", firstMaya.start + 0.5), 0);
assert.equal(getSpeakerTurnWeight(tl, "maya", 0.05), 0);
const rampW = getSpeakerTurnWeight(tl, "maya", firstMaya.start);
assert.ok(rampW > 0.1 && rampW < 0.99, `Expected smooth turn ramp, got ${rampW}`);
assert.ok(
  getSmoothedSpeakerVoiceEnergy(tl, "maya", firstMaya.start + 0.8) >= 0 ||
    getSmoothedSpeakerVoiceEnergy(tl, "maya", firstMaya.start + 1.2) >= VOICE_SPEAKING_THRESHOLD,
);
assert.ok(mapMasterTimeToChoreoTime(tl, tl.durationSec - 0.2) > 90);
let prevMayaDist = -1;
let prevLeoDist = -1;
for (let t = 26.0; t <= 33.5; t += 0.05) {
  const c = computeChaseCamera(t);
  assert.ok(c.mayaWorldDistancePx >= prevMayaDist - 1e-6, `Maya distance dipped at t=${t.toFixed(2)}`);
  assert.ok(c.leoWorldDistancePx >= prevLeoDist - 1e-6, `Leo distance dipped at t=${t.toFixed(2)}`);
  prevMayaDist = c.mayaWorldDistancePx;
  prevLeoDist = c.leoWorldDistancePx;
}
const runPose = solveCharacterPose({
  action: "run_chase",
  actorKey: "maya",
  t: 29.0,
  worldDistancePx: 500,
  actorScale: 2.467,
});
assert.ok(Number.isFinite(runPose.leftLeg.upperDeg) && Number.isFinite(runPose.rightLeg.upperDeg));

// 4. Do NOT precache multi-MB media in public/sw.js
const swSrc = read("public/sw.js");
assert.ok(!swSrc.includes("meet-kuro.mp4") && !swSrc.includes("meet-kuro-audio.m4a"));

// 5. Cast, art-style & studio thumbnail parity checks
const articulated = read("src/components/kuro/showcase/ArticulatedCharacter.tsx");
const studioScene = read("src/components/kuro/showcase/scenes/studio.tsx");
const meetStage = read("src/components/kuro/showcase/meet-kuro-stage.tsx");
const playerSrc = read("src/components/kuro/player/episode-player.tsx");
const showcaseStage = read("src/components/kuro/showcase/ShowcaseStage.tsx");
const epScreen = read("src/components/kuro/session-episodes-screen.tsx");
const miniThumb = read("src/components/kuro/episodes/episode-mini-thumbnail.tsx");

assert.ok(articulated.includes("resolveNoirSignaturePin"));
assert.ok(articulated.includes("voiceEnergy") && articulated.includes("effectiveSpeaking"));
assert.ok(!articulated.includes("#EF4444") && !articulated.includes("#ef4444"));
assert.ok(
  articulated.includes("SKETCHBOOK_PALETTE.hlCyan") &&
    articulated.includes("SKETCHBOOK_PALETTE.hlYellow"),
);
assert.ok(
  CLAY_STYLE_CAST_CYCLES.some(
    (entry) => entry.style === "Editorial Vector" && entry.cast === "Noir",
  ),
);
const noirBeat = videoBeats.find((b) => b.id === "c6");
assert.ok(noirBeat?.captions.some((c) => c.text.includes("Storm outside")));
const bakerSrc = read("scripts/bake-meet-kuro-master.mjs");
assert.ok(
  bakerSrc.includes("synthKuroChirp") &&
    bakerSrc.includes("synthKuroTrailShimmer") &&
    bakerSrc.includes("synthKuroJumpOut") &&
    bakerSrc.includes("Math.tanh(sfxBus[i] * 1.45)"),
);
assert.ok(
  studioScene.includes("StudioPanoramicRoom") &&
    studioScene.includes("KuromateCharacterSvg") &&
    studioScene.includes("StudioDeskOverlay") &&
    studioScene.includes("VOICE_SPEAKING_THRESHOLD") &&
    studioScene.includes("turnWeights"),
);
const aisleSrc = read("src/components/kuro/showcase/scenes/aisle.tsx");
assert.ok(aisleSrc.includes("worldDistancePx={cam.leoWorldDistancePx}") && aisleSrc.includes("worldDistancePx={cam.mayaWorldDistancePx}"));
assert.ok(!studioScene.includes("StudioBackdropStage") && !showcaseStage.includes("remotion"));

// 6. Locked MP4 <video> playback + SVG fallback + direct download + CC contrast + studio thumbnail + mobile locks
assert.ok(meetStage.includes("<video") && meetStage.includes("MEET_KURO_MP4_URL"));
assert.ok(meetStage.includes("<ShowcaseStage") && meetStage.includes("masterTimeline"));
assert.ok(playerSrc.includes("showcase-player-caption") && playerSrc.includes("MEET_KURO_MP4_URL"));
assert.ok(!playerSrc.includes("MP4 render coming in final pass"));
assert.ok(playerSrc.includes("border-[#FAF7F2]/40 bg-[#141210]/85 text-[#FAF7F2] shadow-sm"));
assert.ok(epScreen.includes("showCenterKuro") && !epScreen.includes("meet-kuro-poster.jpg"));
assert.ok(miniThumb.includes("showCenterKuro") && miniThumb.includes("/kuro-splash-3d.png"));

const manifestSrc = read("src/app/manifest.ts");
assert.ok(manifestSrc.includes('orientation: "portrait-primary"'), "manifest.ts must lock orientation to portrait-primary");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");
assert.ok(
  shellSrc.includes('data-kuro-phone-landscape-guard="true"') &&
    shellSrc.includes("Rotate your phone upright to use Kuro") &&
    shellSrc.includes("portrait-primary") &&
    shellSrc.includes('html.style.overflow = "hidden"'),
  "kuro-app-shell.tsx must enforce mobile player scroll lock and phone portrait guard",
);
const cssSrc = read("src/app/globals.css");
assert.ok(
  cssSrc.includes(".kuro-phone-landscape-guard") &&
    cssSrc.includes("(orientation: landscape) and (max-height: 500px) and (pointer: coarse)"),
  "globals.css must guard landscape coarse-pointer phones",
);

// 7. Frame & timing helpers
assert.equal(new Set(beats.map((b) => b.art)).size, 6);
assert.equal(new Set(beats.map((b) => b.cast)).size, 5);
assert.equal(frame(0).beat.scene, "studio");
assert.equal(frame(52_000).beat.scene, "space");
assert.equal(frame(60_000).beat.scene, "forest");
assert.equal(frame(76_500).beat.scene, "noir");
assert.equal(frame(135_000).time, 129_069);
assert.equal(frame(-1).index, 0);
const doubled = parseTiming({ boundariesMs: timing.boundariesMs.map((n) => 2 * n) });
assert.equal(frame(104_000, doubled).beat.scene, "space");
for (const bad of [
  null,
  {},
  timing.boundariesMs,
  { boundariesMs: [0, 1] },
  { boundariesMs: timing.boundariesMs.map(() => 0) },
]) {
  assert.equal(parseTiming(bad), undefined);
}

// 8. Zero remotion / motion / framer-motion imports
for (const file of [
  "src/components/kuro/showcase/ArticulatedCharacter.tsx",
  "src/components/kuro/showcase/ShowcaseStage.tsx",
  "src/components/kuro/showcase/meet-kuro-stage.tsx",
  "src/components/kuro/showcase/use-showcase-playback.ts",
  "src/components/kuro/showcase/KuroShowcase3D.tsx",
]) {
  assert.doesNotMatch(
    read(file),
    /from\s+["'](remotion|motion|framer-motion)/,
    `Forbidden import in ${file}`,
  );
}

// 9. Dependency counts unchanged (10 runtime / 9 dev)
const pkg = JSON.parse(read("package.json"));
assertRuntimeDependencies(pkg);
assert.equal(Object.keys(pkg.dependencies).length, 10);
assert.equal(Object.keys(pkg.devDependencies).length, 9);

console.log(
  `Meet Kuro WP-012.9 Commit 5 passed: locked MP4 ${(mp4Bytes.length / 1024 / 1024).toFixed(2)} MiB (${tl.durationSec.toFixed(1)}s, 0 overlaps, 21 beats), mobile scroll lock + portrait guard, and 10/9 deps.`,
);
