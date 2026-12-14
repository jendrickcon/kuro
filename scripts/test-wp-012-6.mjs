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

function extractJsxGroup(source, marker) {
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) return "";
  const openingIndex = source.lastIndexOf("<g", markerIndex);
  if (openingIndex < 0) return "";

  const tags = /<\/?g\b[^>]*>/g;
  tags.lastIndex = openingIndex;
  let depth = 0;
  let match;
  while ((match = tags.exec(source)) !== null) {
    if (match[0].startsWith("</")) depth -= 1;
    else depth += 1;
    if (depth === 0) return source.slice(openingIndex, tags.lastIndex);
  }
  return "";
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
const grille = await import("@/lib/experience/mascot-grille");
const messages = await import("@/lib/experience/mascot-messages");
const compiled = await import("@/lib/experience/compiled-playback");
const { getSampleEpisode, SHOWCASE_AUDIO, SHOWCASE_DURATION } = await import("@/lib/episode/fixtures");
const { EpisodeSchema } = await import("@contracts/episode.schema");

// ---------------------------------------------------------------- 1-4. Home/Create decisions
console.log("\n=== Home & Create experience decisions ===");

const homeSrc = read("src/components/kuro/home-screen.tsx");
const createSrc = read("src/components/kuro/creation-form.tsx");
const shellSrc = read("src/components/kuro/kuro-app-shell.tsx");

check(
  "1. WP-012.9 adds one prerecorded demo alongside the original Home actions",
  homeSrc.includes("Play Meet Kuro") && homeSrc.includes("Prerecorded demo") &&
    homeSrc.match(/onClick=\{onTrySample\}/g)?.length === 1 &&
    homeSrc.includes("onClick={onCreateNew}") && homeSrc.includes("onClick={onOpenEpisodes}"),
);

check(
  "2. Home exposes exactly one primary Create episode action",
  (homeSrc.match(/Create (a new )?episode/g) ?? []).length === 1,
  "Expected a single \"Create episode\" primary button label",
);

check(
  "3. Create screen removes legacy Sample Preview footer so Sample Preview lives cleanly on Episodes",
  !/Not ready to generate\? Try a sample episode\./.test(createSrc) &&
    !/Play sample/.test(createSrc) &&
    !/onTrySample/.test(createSrc),
);

const homeUsage = shellSrc.slice(shellSrc.indexOf("<HomeScreen"), shellSrc.indexOf("<HomeScreen") + 700);
check(
  "4. Home uses the same sample handler as the outage fallback",
  homeUsage.includes("onTrySample={handleTrySample}"),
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

// WP-012.9 uses real media time and never falls through to a hosted voice.
{
  const { createEpisodeBatchCompiler } = await import("@/lib/tts/episode-batch-compiler");
  let callbacks;
  let requests = 0;
  let loaded;
  const controller = createEpisodeBatchCompiler(episode, {
    source: "sample",
    sampleAudioUrl: SHOWCASE_AUDIO,
    fetchSegmentAudio: async () => { requests++; throw Error("Unexpected voice request"); },
    audioDriver: {
      async loadAndPlay(url, offset, handlers) {
        loaded = [url, offset];
        callbacks = handlers;
        handlers.onPlay();
        return { ok: true };
      },
      pause: () => 0,
      stop() {},
      seekTo() {},
      dispose() {},
      getCurrentTimeSec: () => 0,
    },
  });
  const snap = () => controller.getSnapshot();
  controller.startCompilation();
  controller.startPodcast();
  await Promise.resolve();
  check("Showcase starts one local recording with the measured duration",
    episode.title === "Meet Kuro" && loaded[0] === SHOWCASE_AUDIO && loaded[1] === 0 &&
    fs.statSync(path.join(root, "public", SHOWCASE_AUDIO)).size > 0 &&
    snap().compiledDurationMs === 55000 && SHOWCASE_DURATION === "0:55" &&
    snap().timeline.length === 10 && snap().batches.length === 1);
  callbacks.onTimeUpdate(6.1);
  check("Playback follows the recorded speaker boundary", snap().activeSegmentIndex === 1 &&
    snap().activeSpeakerId === episode.segments[1].speakerId && snap().canScrub);
  controller.seekToMs(49000);
  check("Seeking lands on the closing turn", snap().activeSegmentIndex === 9);
  callbacks.onEnded();
  check("Showcase completes without offering generated WAVs",
    snap().playbackStatus === "complete" && !snap().canDownloadAudio && !controller.getFullWavBlob());
  controller.replay();
  await Promise.resolve();
  check("Replay starts at the beginning", snap().elapsedMs === 0 && snap().playbackStatus === "playing");
  callbacks.onDecodeError();
  controller.retryFailedTurns();
  check("Missing recording leaves captions available without TTS",
    snap().isSamplePreview && snap().playbackStatus === "paused" && requests === 0);
  controller.dispose();
}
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

// ---------------------------------------------------------------- 29-43. Outer-frame microphone grille
console.log("\n=== Outer-frame microphone grille geometry ===");

const mascotSrc = read("src/components/kuro/kuro-mascot-ident.tsx");
const allVents = grille.MASCOT_GRILLE_VENTS;
const topVents = allVents.filter((vent) => vent.group === "top");
const leftVents = allVents.filter((vent) => vent.group === "left");
const rightVents = allVents.filter((vent) => vent.group === "right");
const physicalGrilleSrc = extractJsxGroup(mascotSrc, 'data-mascot-part="physical-grille"');
const digitalDisplaySrc = extractJsxGroup(mascotSrc, 'data-mascot-part="digital-display"');

check(
  "29. Exactly three top frame vents are centered and evenly spaced",
  topVents.length === 3 &&
    topVents.every((vent) => vent.x + vent.width / 2 === 160) &&
    topVents[1].y - topVents[0].y === topVents[2].y - topVents[1].y,
);
check(
  "30. Exactly three left frame vents exist with even spacing",
  leftVents.length === 3 &&
    leftVents[1].y - leftVents[0].y === leftVents[2].y - leftVents[1].y,
);
check(
  "31. Exactly three right frame vents exist with even spacing",
  rightVents.length === 3 &&
    rightVents[1].y - rightVents[0].y === rightVents[2].y - rightVents[1].y,
);
check(
  "32. Left and right vents are exact mirrors with identical dimensions",
  leftVents.length === rightVents.length &&
    leftVents.every((vent, index) => {
      const mirrored = rightVents[index];
      return (
        320 - vent.x - vent.width === mirrored.x &&
        vent.y === mirrored.y &&
        vent.width === mirrored.width &&
        vent.height === mirrored.height &&
        vent.radius === mirrored.radius
      );
    }),
);
check(
  "33. All vents have rounded ends and lower visual weight than the cyan face",
  allVents.every((vent) => vent.radius === vent.height / 2) &&
    grille.MASCOT_VENT_OPACITY < 1 &&
    grille.MASCOT_VENT_FILL !== "#38E8FF",
);
check(
  "34. Every top vent is outside the digital display rectangle",
  topVents.every(
    (vent) => !grille.mascotRectsIntersect(vent, grille.MASCOT_DISPLAY_RECT),
  ),
);
check(
  "35. Every side vent is outside the digital display rectangle",
  [...leftVents, ...rightVents].every(
    (vent) => !grille.mascotRectsIntersect(vent, grille.MASCOT_DISPLAY_RECT),
  ),
);
check(
  "36. No vent intersects the painted display bezel",
  allVents.every(
    (vent) => !grille.mascotRectsIntersect(vent, grille.MASCOT_DISPLAY_BEZEL_BOUNDS),
  ),
);
check(
  "37. No vent intersects either cyan eye socket",
  allVents.every((vent) =>
    grille.MASCOT_EYE_BOUNDS.every(
      (eye) => !grille.mascotRectsIntersect(vent, eye),
    ),
  ),
);
check(
  "38. No vent intersects the waveform mouth including its stroke",
  allVents.every(
    (vent) => !grille.mascotRectsIntersect(vent, grille.MASCOT_WAVEFORM_BOUNDS),
  ),
);
check(
  "39. Vents are a shell sibling, not descendants of the digital display",
  physicalGrilleSrc.includes("MASCOT_GRILLE_VENTS.map") &&
    !/data-mascot-vent/.test(digitalDisplaySrc) &&
    mascotSrc.indexOf('data-mascot-part="physical-grille"') <
      mascotSrc.indexOf('data-mascot-part="digital-display-bezel"') &&
    mascotSrc.indexOf('data-mascot-part="physical-grille"') <
      mascotSrc.indexOf('data-mascot-part="face"'),
);
check(
  "40. No lower grille band is rendered or described in the grille metadata",
  !grille.MASCOT_GRILLE_RULES.lowerBand &&
    !/GRILLE_BAND|data-mascot-vent="band"/.test(mascotSrc),
);
check(
  "41. Matching cyan eye bases and highlights remain inside the display",
  /KURO_MASCOT_EYE_COLOR = "#38E8FF"/.test(mascotSrc) &&
    (digitalDisplaySrc.match(/rx="10" ry="11\.5" fill=\{KURO_MASCOT_EYE_COLOR\}/g) ?? [])
      .length === 2 &&
    (digitalDisplaySrc.match(/fill="#ECFCFF"/g) ?? []).length === 2,
);
check(
  "42. The single cyan waveform smile remains unchanged",
  (digitalDisplaySrc.match(/data-mascot-part="waveform-smile"/g) ?? []).length === 1 &&
    /d="M 132 158 C 138 164, 143 157, 148 164 C 153 171, 157 160, 160 166 C 163 160, 167 171, 172 164 C 177 157, 182 164, 188 158"/.test(
      digitalDisplaySrc,
    ),
);
check(
  "43. Splash, Home, and reduced-motion state share living 2.5D KuroMascotSvg (while legacy KuroMascotIdent remains intact)",
  /<KuroMascotSvg\b/.test(read("src/components/kuro/splash-screen.tsx")) &&
    /<KuroMascot\b/.test(read("src/components/kuro/home-screen.tsx")) &&
    /<KuroMascotSvg\b/.test(mascotBoundarySrc) &&
    /shouldDisableMascotMotion/.test(read("src/components/kuro/home-screen.tsx")) &&
    /prefers-reduced-motion:\s*reduce/.test(read("src/app/globals.css")) &&
    /mode === "splash"|mode = "static"/.test(mascotSrc) &&
    !/variant: "home"/.test(mascotSrc),
);

// ---------------------------------------------------------------- 44-47. Invariants
console.log("\n=== Runtime invariants ===");

check(
  "44. No storage APIs introduced in new WP-012.6 modules",
  [
    "src/lib/experience/mascot-interaction.ts",
    "src/lib/experience/mascot-messages.ts",
    "src/lib/experience/compiled-playback.ts",
    "src/lib/experience/mascot-grille.ts",
  ].every((file) => !/localStorage|sessionStorage|indexedDB/.test(read(file))),
);

check(
  "45. No provider/model/voice strings leak into client mascot or Home code",
  [
    "src/components/kuro/home-screen.tsx",
    "src/components/kuro/mascot/kuro-mascot.tsx",
    "src/components/kuro/mascot/speech-bubble.tsx",
  ].every((file) => !/DEEPGRAM|deepgram|gemini|aura-2/i.test(read(file))),
);

check(
  "46. Schema, API routes, and TTS engine remain untouched by WP-012.6",
  !/compiled-playback|mascot-messages/.test(read("contracts/episode.schema.ts")) &&
    !/compiled-playback|mascot-messages/.test(read("src/lib/tts/episode-batch-compiler.ts")),
);

check(
  "47. One click opens and starts the sample before entering the player",
  /store\.openSamplePreview\([^;]+;\s*preview\.controller\.startPodcast\(\);\s*navigateToScreen\("player"\)/.test(shellSrc),
);

console.log(
  `\n${failed === 0 ? "ALL" : "SOME"} ${passed + failed} WP-012.6 TESTS ${failed === 0 ? "PASSED" : "FAILED"} (${passed} passed, ${failed} failed).`,
);
process.exitCode = failed === 0 ? 0 : 1;
