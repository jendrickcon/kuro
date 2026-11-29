// WP-012.6 focused tests: Home/Create decisions, mascot interaction bounds,
// speech-bubble controller, compiled playback manifest fidelity + batch append.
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
  return fs.readFileSync(path.join(root, relPath), "utf8");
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

const interaction = await import("@/lib/experience/mascot-interaction");
const messages = await import("@/lib/experience/mascot-messages");
const compiled = await import("@/lib/experience/compiled-playback");
const { getSampleEpisode } = await import("@/lib/episode/fixtures");
const { EpisodeSchema } = await import("@contracts/episode.schema");

// ---------------------------------------------------------------- 1-4. Home/Create decisions
console.log("\n=== Home & Create experience decisions ===");

const homeSrc = read("src/components/kuro/home-screen.tsx");
const createSrc = read("src/components/kuro/creation-form.tsx");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");

check(
  "1. Home renders no Sample Preview CTA or copy",
  !/Try a sample episode/i.test(homeSrc) &&
    !/Play sample/i.test(homeSrc) &&
    !/onTrySample/.test(homeSrc),
  "Home must not mention the sample episode",
);

check(
  "2. Home exposes exactly one primary Create episode action",
  (homeSrc.match(/Create (a new )?episode/g) ?? []).length === 1,
  "Expected a single \"Create episode\" primary button label",
);

check(
  "3. Create screen hosts the tertiary Sample Preview action",
  /Not ready to generate\? Try a sample episode\./.test(createSrc) &&
    /Play sample/.test(createSrc) &&
    /onTrySample/.test(createSrc),
);

const homeUsage = shellSrc.slice(shellSrc.indexOf("<HomeScreen"), shellSrc.indexOf("<HomeScreen") + 700);
check(
  "4. Shell passes no sample handler to Home (sample only reachable from Create)",
  !/onTrySample/.test(homeUsage),
);

check(
  "5. Create screen offers suggested topics without submitting",
  fs.existsSync(path.join(root, "src/components/kuro/create/suggested-topics.tsx")) &&
    /SuggestedTopics/.test(createSrc) &&
    !/type="submit"[\s\S]{0,80}SuggestedTopics/.test(createSrc),
);

check(
  "6. Draft preservation: Home does not clear or own the draft input",
  !/onInputChange/.test(homeSrc) && /setInput/.test(shellSrc),
);

const castSrc = read("src/components/kuro/kuromate-preview.tsx");

check(
  "6a. Cast preview renders from fixture hosts[] for both 2 and 3 hosts",
  /getFixtureByHostCount\(hostCount\)/.test(castSrc) &&
    /hosts\.map\(/.test(castSrc) &&
    /data-cast-count=\{hosts\.length\}/.test(castSrc),
);

check(
  "6b. Cast preview figures are legible, not blob-sized (R9)",
  // R9: 28x36px figures read as unidentified blobs. Require a larger head box.
  /h-9 w-11/.test(castSrc) && !/h-7 w-9/.test(castSrc),
);

check(
  "6c. Cast preview does not overflow its card (R9)",
  !/w-\[106%\]/.test(castSrc) && !/-mx-3/.test(castSrc) && /overflow-hidden/.test(castSrc),
);

// ---------------------------------------------------------------- 7-11. Mascot interaction
console.log("\n=== Mascot interaction bounds ===");

const center = { left: 0, top: 0, width: 200, height: 200 };
const gazeRight = interaction.toMascotGaze({ clientX: 1000, clientY: 0 }, center);
check(
  "7. Gaze target is clamped to unit range",
  gazeRight.x === 1 && Math.abs(gazeRight.y + 1) < 1e-9,
  JSON.stringify(gazeRight),
);

const limited = interaction.toLimitedRotation({ x: 1, y: 1 });
check(
  "8. Rotation is limited to yaw 10deg / pitch 6deg",
  limited.yawDeg === 10 && limited.pitchDeg === 6,
  JSON.stringify(limited),
);

const throttle = interaction.createGazeThrottle(30);
check(
  "9. Gaze throttle allows at most 30 updates/second",
  throttle.shouldEmit(0) === true &&
    throttle.shouldEmit(10) === false &&
    throttle.shouldEmit(34) === true,
);

const touchState = { active: true, startX: 0, startY: 0 };
const vertical = interaction.resolveTouchDrag(touchState, { clientX: 2, clientY: 60 });
const horizontal = interaction.resolveTouchDrag(touchState, { clientX: 60, clientY: 4 });
check(
  "10. Touch scroll is never hijacked: vertical drags do not engage gaze",
  vertical.engage === false && horizontal.engage === true,
);

check(
  "11. Reduced motion / low power disables mascot movement",
  interaction.shouldDisableMascotMotion({ prefersReducedMotion: true }) === true &&
    interaction.shouldDisableMascotMotion({ prefersReducedMotion: false, hardwareConcurrency: 2 }) === true &&
    interaction.shouldDisableMascotMotion({ prefersReducedMotion: false, hardwareConcurrency: 8 }) === false,
);

const mascotBoundarySrc = read("src/components/kuro/mascot/kuro-mascot.tsx");
check(
  "12. Mascot boundary applies gaze via CSS variables (no per-frame React props leak)",
  /--kuro-mascot-yaw/.test(mascotBoundarySrc) && /data-mascot-motion/.test(mascotBoundarySrc),
);

// ---------------------------------------------------------------- 13-16. Bubble controller
console.log("\n=== Speech-bubble controller ===");

let bubble = messages.createMascotMessageState("greeting");
const first = messages.getCurrentMascotMessage(bubble);
bubble = messages.nextMascotMessage(bubble, 0);
const second = messages.getCurrentMascotMessage(bubble);
check("13. Bubble rotation never repeats the previous message", first !== second);

const fresh = messages.createMascotMessageState("greeting");
check(
  "14. Mascot messages contain no sample-episode prompt on Home states",
  !messages
    .getMascotPool(fresh.state)
    .concat(messages.getMascotPool("idle"))
    .some((msg) => /sample/i.test(msg)),
);

bubble = messages.nextMascotMessage(messages.createMascotMessageState("idle"), 1000);
check(
  "15. Tap advance is throttled to one change per 2.5s",
  messages.canTapAdvance(bubble, 2000) === false && messages.canTapAdvance(bubble, 3500) === true,
);

let timer = messages.startMascotTimer(messages.createMascotTimerState(7000), 1000);
timer = messages.pauseMascotTimer(timer, 3000);
check(
  "16. Hidden-tab pause preserves remaining time (no catch-up burst)",
  timer.running === false && timer.remainingMs === 5000,
  JSON.stringify(timer),
);
timer = messages.applyVisibilityChange(timer, false, 10000);
check(
  "17. Visibility restore resumes the timer without resetting the remainder",
  timer.running === true && timer.remainingMs === 5000 && timer.startedAtMs === 10000,
);

// ---------------------------------------------------------------- 18-24. Compiled playback
console.log("\n=== Compiled playback manifest ===");

const episode = EpisodeSchema.parse(getSampleEpisode());
const timeline = episode.segments.map((segment, index) => {
  const speechStartMs = index * 3000 + 120;
  const speechEndMs = index * 3000 + 2120;
  return {
    segmentId: segment.id,
    order: segment.order,
    speakerId: segment.speakerId,
    identityProfileId: "kuromate_maya_v1",
    startSample: index * 3000 * 24,
    speechStartSample: speechStartMs * 24,
    speechEndSample: speechEndMs * 24,
    endSample: (index + 1) * 3000 * 24,
    startMs: index * 3000,
    speechStartMs,
    speechEndMs,
    endMs: (index + 1) * 3000,
    speechDurationMs: speechEndMs - speechStartMs,
    paddingAfterMs: 880,
  };
});

const batch0 = compiled.buildCompiledSceneBatch({ episode, batchIndex: 0, timeline: timeline.slice(0, 4) });
check(
  "18. Manifest covers every segment with absolute speech boundaries",
  batch0.segments.length === 4 &&
    batch0.segments.every(
      (segment, index) => segment.speechStartMs === timeline[index].speechStartMs,
    ),
  JSON.stringify(batch0.segments.map((s) => [s.startMs, s.speechStartMs, s.endMs])),
);

const originalSnapshot = JSON.stringify(timeline);
compiled.buildCompiledSceneBatch({ episode, batchIndex: 0, timeline: timeline.slice(0, 4) });
check(
  "19. Manifest build never mutates the input timeline",
  JSON.stringify(timeline) === originalSnapshot,
);

const builtAgain = compiled.buildCompiledSceneBatch({ episode, batchIndex: 0, timeline: timeline.slice(0, 4) });
check(
  "20. Manifest build is deterministic (deep-equal for identical inputs)",
  JSON.stringify(builtAgain) === JSON.stringify(batch0),
);

const subtitleCueFidelity = batch0.segments.every((segment) => {
  const source = episode.segments.find((item) => item.id === segment.segmentId);
  const cues = segment.subtitleCues;
  const first = cues[0];
  const last = cues[cues.length - 1];
  const joined = cues.map((cue) => cue.text).join(" ");
  return (
    cues.length > 0 &&
    first.startMs === segment.speechStartMs &&
    last.endMs === segment.speechEndMs &&
    joined.replace(/\s+/g, " ") === source.text.replace(/\s+/g, " ")
  );
});
check(
  "21. Subtitle cues span the speech window and preserve every word in order",
  subtitleCueFidelity,
);

const allCues = batch0.segments.flatMap((segment) => segment.subtitleCues);
const cuesOrdered = allCues.every((cue, index) =>
  index === 0 ? true : allCues[index - 1].endMs <= cue.startMs,
);
check("22. Subtitle cue timeline is monotonic and non-overlapping", cuesOrdered);

check(
  "23. Speaker/audio ownership and studio seats are recorded per segment",
  batch0.segments.every(
    (segment) =>
      segment.shot.audioOwnerHostId === segment.speakerId &&
      ["left", "center", "right"].includes(segment.shot.studioSeat),
  ),
);

const frame = compiled.resolveCompiledPlaybackFrame(
  compiled.appendCompiledSceneBatch(compiled.createCompiledPlayback(episode.id), batch0),
  batch0.segments[1].speechStartMs + 10,
);
check(
  "24. Frame lookup resolves segment, cue, and speaking state from the frozen manifest",
  frame !== null && frame.segmentIndex === 1 && frame.isSpeaking === true && frame.cueIndex >= 0,
  JSON.stringify(frame),
);

// budget: the manifest must describe segments, not states
const batch1 = compiled.buildCompiledSceneBatch({
  episode,
  batchIndex: 1,
  timeline: timeline.slice(4, 8),
});
let manifest = compiled.createCompiledPlayback(episode.id);
manifest = compiled.appendCompiledSceneBatch(manifest, batch0);
manifest = compiled.appendCompiledSceneBatch(manifest, batch1);
manifest = compiled.finalizeCompiledPlayback(manifest, 2);

check(
  "25. Batch scene append preserves order, grows duration, and finalizes",
  manifest.batches.length === 2 &&
    manifest.batches[1].batchIndex === 1 &&
    manifest.durationMs === batch1.endMs &&
    manifest.isComplete === true,
);

let threwOnOverlap = false;
try {
  compiled.appendCompiledSceneBatch(manifest, { ...batch1, batchIndex: 2, startMs: batch1.startMs - 1 });
} catch {
  threwOnOverlap = true;
}
check("26. Overlapping or out-of-order batch append is rejected", threwOnOverlap);

const frameAcrossBatches = compiled.resolveCompiledPlaybackFrame(
  manifest,
  batch1.segments[0].startMs + 50,
);
check(
  "27. Frame lookup spans appended batches by absolute timeline position",
  frameAcrossBatches !== null && frameAcrossBatches.batchIndex === 1,
);

check(
  "28. Manifest never emits per-frame React state (pure module, no hooks)",
  !/^\s*(import|export)\s.*\b(useState|useEffect|useSyncExternalStore)\b/m.test(read("src/lib/experience/compiled-playback.ts")),
);

// ---------------------------------------------------------------- 29-32. Shared grille
console.log("\n=== Shared Home/Splash grille refinement ===");

const mascotSrc = read("src/components/kuro/kuro-mascot-ident.tsx");
check(
  "29. Old face-crossing crosshatch constants are gone",
  !/GRILLE_COL_XS/.test(mascotSrc) && !/GRILLE_ROW_YS/.test(mascotSrc),
);
check(
  "30. Side vents mirror exactly about the centre axis",
  /GRILLE_SIDE_OUTER_FROM_AXIS/.test(mascotSrc) &&
    /160\s*-\s*GRILLE_SIDE_OUTER_FROM_AXIS/.test(mascotSrc) &&
    /160\s*\+\s*GRILLE_SIDE_OUTER_FROM_AXIS\s*-\s*GRILLE_SIDE_VENT_WIDTH/.test(mascotSrc),
);
check(
  "31. Vents use fully rounded capsule ends",
  /GRILLE_VENT_RADIUS = GRILLE_VENT_HEIGHT \/ 2/.test(mascotSrc),
);
check(
  "32. Splash and Home share the single grille implementation (no variant fork)",
  /mode === "splash"|mode = "static"/.test(mascotSrc) &&
    !/variant: "home"/.test(mascotSrc) &&
    /KuroMascotIdent mode="static"/.test(mascotBoundarySrc),
);

// ---------------------------------------------------------------- 33-36. Invariants
console.log("\n=== Runtime invariants ===");

check(
  "33. No storage APIs introduced in new WP-012.6 modules",
  [
    "src/lib/experience/mascot-interaction.ts",
    "src/lib/experience/mascot-messages.ts",
    "src/lib/experience/compiled-playback.ts",
  ].every((file) => !/localStorage|sessionStorage|indexedDB/.test(read(file))),
);

check(
  "34. No provider/model/voice strings leak into client mascot or Home code",
  [
    "src/components/kuro/home-screen.tsx",
    "src/components/kuro/mascot/kuro-mascot.tsx",
    "src/components/kuro/mascot/speech-bubble.tsx",
  ].every((file) => !/DEEPGRAM|deepgram|gemini|aura-2/i.test(read(file))),
);

check(
  "35. Schema, API routes, and TTS engine remain untouched by WP-012.6",
  !/compiled-playback|mascot-messages/.test(read("contracts/episode.schema.ts")) &&
    !/compiled-playback|mascot-messages/.test(read("src/lib/tts/episode-batch-compiler.ts")),
);

check(
  "36. No sample CTA handler remains wired to Home in the shell",
  !/onTrySample/.test(homeUsage),
);

console.log(
  `\n${failed === 0 ? "ALL" : "SOME"} ${passed + failed} WP-012.6 TESTS ${failed === 0 ? "PASSED" : "FAILED"} (${passed} passed, ${failed} failed).`,
);
process.exitCode = failed === 0 ? 0 : 1;
