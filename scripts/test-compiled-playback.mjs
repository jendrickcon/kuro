// WP-012.6 compiled playback manifest — deterministic fidelity tests.
// Pure module: no browser, no audio, no provider calls.
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) rel = path.join("src", specifier.slice(2));
  else if (specifier.startsWith("@contracts/")) rel = path.join("contracts", specifier.slice("@contracts/".length));
  else if (specifier.startsWith("@fixtures/")) rel = path.join("fixtures", specifier.slice("@fixtures/".length));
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

const {
  buildCompiledSceneBatch,
  createCompiledPlayback,
  appendCompiledSceneBatch,
  finalizeCompiledPlayback,
  findBatchAtMs,
  resolveCompiledPlaybackFrame,
  isSameCompiledPlaybackFrame,
  resolveCompiledSeat,
  COMPILED_PLAYBACK_VERSION,
} = await import("@/lib/experience/compiled-playback");
const { selectEditorialShot } = await import("@/lib/experience/editorial-shot-selector");
const { QUICK_TWO_HOST_FIXTURE, DETAILED_THREE_HOST_FIXTURE } = await import("@/lib/episode/fixtures");

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.log(`FAIL ${name}: ${err.message}`);
  }
}

function eq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${label}: expected ${b}, got ${a}`);
}

/** Builds synthetic timeline rows for a batch of episode segments starting at offset 0. */
function makeTimeline(episode, segmentIndices) {
  let cursor = 0;
  return segmentIndices.map((idx) => {
    const seg = episode.segments[idx];
    const speech = 2000 + idx * 100;
    const padding = idx === segmentIndices[segmentIndices.length - 1] ? 0 : 350;
    const row = {
      segmentId: seg.id,
      order: seg.order,
      speakerId: seg.speakerId,
      identityProfileId: "kuromate_maya_v1",
      startSample: 0,
      speechStartSample: 0,
      speechEndSample: 0,
      endSample: 0,
      startMs: cursor,
      speechStartMs: cursor,
      speechEndMs: cursor + speech,
      endMs: cursor + speech + padding,
      speechDurationMs: speech,
      paddingAfterMs: padding,
    };
    cursor = row.endMs;
    return row;
  });
}

const quick = QUICK_TWO_HOST_FIXTURE;
const detailed = DETAILED_THREE_HOST_FIXTURE;

check("01 manifest starts empty with version 1", () => {
  const m = createCompiledPlayback(quick.id);
  eq(m.version, COMPILED_PLAYBACK_VERSION, "version");
  eq(m.batches.length, 0, "batch count");
  eq(m.durationMs, 0, "durationMs");
  eq(m.isComplete, false, "isComplete");
});

check("02 resolves no frame for an empty manifest", () => {
  const m = createCompiledPlayback(quick.id);
  eq(resolveCompiledPlaybackFrame(m, 0), null, "frame");
  eq(findBatchAtMs(m, 0), null, "batch");
});

check("03 builds a batch with one segment per timeline row", () => {
  const timeline = makeTimeline(quick, [0, 1, 2, 3]);
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  eq(batch.segments.length, 4, "segment count");
  eq(batch.batchIndex, 0, "batchIndex");
  eq(batch.startMs, timeline[0].startMs, "batch start");
  eq(batch.endMs, timeline[3].endMs, "batch end");
});

check("04 build is pure and deterministic", () => {
  const timeline = makeTimeline(quick, [0, 1, 2, 3]);
  const a = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const b = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  eq(a, b, "deep equality");
});

check("05 rejects an empty timeline", () => {
  let threw = false;
  try {
    buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline: [] });
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected throw");
});

check("06 rejects an unknown segmentId", () => {
  const timeline = [{ ...makeTimeline(quick, [0])[0], segmentId: "seg_missing" }];
  let threw = false;
  try {
    buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  } catch (err) {
    threw = /unknown segmentId/.test(err.message);
  }
  if (!threw) throw new Error("expected unknown segmentId throw");
});

check("07 rejects an unknown speakerId", () => {
  const timeline = [{ ...makeTimeline(quick, [0])[0], speakerId: "ghost_host" }];
  let threw = false;
  try {
    buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  } catch (err) {
    threw = /unknown speakerId/.test(err.message);
  }
  if (!threw) throw new Error("expected unknown speakerId throw");
});

check("08 shot fidelity matches live selectEditorialShot for every segment", () => {
  const timeline = makeTimeline(quick, quick.segments.map((_, i) => i));
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const ordered = [...quick.segments].sort((a, b) => a.order - b.order);
  batch.segments.forEach((compiled, i) => {
    const segment = ordered[i];
    const prev = i > 0 ? ordered[i - 1] : null;
    const live = selectEditorialShot({
      episode: quick,
      activeSegmentIndex: i,
      activeSegment: segment,
      previousSegment: prev,
      activeHost: quick.hosts.find((h) => h.id === segment.speakerId),
      previousHost: prev ? quick.hosts.find((h) => h.id === prev.speakerId) : undefined,
      isSpeaking: true,
      isInPadding: false,
      reactionHostId: compiled.shot.reactionHostId,
      playbackStatus: "playing",
      isBufferingAtBoundary: false,
    });
    eq(compiled.shot.shotType, live.shotType, `shotType[${i}]`);
    eq(compiled.shot.cameraAnchor, live.speakerCameraAnchor, `cameraAnchor[${i}]`);
    eq(compiled.shot.audioOwnerHostId, live.audioOwnerHostId, `audioOwner[${i}]`);
    eq([...compiled.shot.visibleHostIds], live.visibleHostIds, `visible[${i}]`);
  });
});

check("09 visual segments take visual-explanation with visual-center anchor", () => {
  const timeline = makeTimeline(quick, quick.segments.map((_, i) => i));
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const visualSegments = batch.segments.filter((s) => s.visualCue.type !== "none");
  if (visualSegments.length === 0) throw new Error("fixture has no visual cues to assert");
  for (const seg of visualSegments) {
    eq(seg.shot.shotType, "visual-explanation", `shotType ${seg.segmentId}`);
    eq(seg.shot.cameraAnchor, "visual-center", `anchor ${seg.segmentId}`);
    eq(seg.shot.visualPriority, true, `visualPriority ${seg.segmentId}`);
  }
});

check("10 subtitle cues are absolute and inside speech window", () => {
  const timeline = makeTimeline(quick, [0, 1]);
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  for (const seg of batch.segments) {
    if (seg.subtitleCues.length === 0) continue;
    eq(seg.subtitleCues[0].startMs, seg.speechStartMs, `first cue start ${seg.segmentId}`);
    const last = seg.subtitleCues[seg.subtitleCues.length - 1];
    if (last.endMs > seg.speechEndMs + 1) {
      throw new Error(`cue end ${last.endMs} exceeds speech end ${seg.speechEndMs} for ${seg.segmentId}`);
    }
    for (const cue of seg.subtitleCues) {
      if (cue.endMs <= cue.startMs) throw new Error(`non-positive cue duration on ${seg.segmentId}`);
      if (cue.text.trim().length === 0) throw new Error(`empty cue text on ${seg.segmentId}`);
    }
  }
});

check("11 visualKey changes only when the visual changes", () => {
  const timeline = makeTimeline(quick, quick.segments.map((_, i) => i));
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  batch.segments.forEach((seg, i) => {
    const expected = seg.visualCue.type === "none" ? "none" : seg.visualKey.startsWith(seg.visualCue.type);
    if (!expected) throw new Error(`visualKey ${seg.visualKey} does not encode type at ${i}`);
  });
  const noneKeys = new Set(batch.segments.filter((s) => s.visualCue.type === "none").map((s) => s.visualKey));
  eq([...noneKeys], ["none"], "all none keys identical");
});

check("12 append preserves immutability of the input manifest", () => {
  const timeline = makeTimeline(quick, [0, 1]);
  const batch0 = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const m0 = createCompiledPlayback(quick.id);
  const m1 = appendCompiledSceneBatch(m0, batch0);
  eq(m0.batches.length, 0, "input untouched");
  eq(m1.batches.length, 1, "output appended");
  if (m0 === m1) throw new Error("expected a new manifest object");
});

check("13 append rejects out-of-order batches", () => {
  const t0 = makeTimeline(quick, [0, 1]);
  const b0 = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline: t0 });
  const b0Dup = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline: t0 });
  const m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), b0);
  let threw = false;
  try {
    appendCompiledSceneBatch(m, b0Dup);
  } catch (err) {
    threw = /must come after/.test(err.message);
  }
  if (!threw) throw new Error("expected ordering throw");
});

check("14 append rejects overlapping batches", () => {
  const t0 = makeTimeline(quick, [0, 1]);
  const b0 = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline: t0 });
  const t1 = makeTimeline(quick, [2, 3]);
  const b1 = buildCompiledSceneBatch({ episode: quick, batchIndex: 1, timeline: t1, timelineOffsetMs: 100 });
  const m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), b0);
  let threw = false;
  try {
    appendCompiledSceneBatch(m, b1);
  } catch (err) {
    threw = /before batch/.test(err.message);
  }
  if (!threw) throw new Error("expected overlap throw");
});

check("15 multi-batch append accumulates duration and completes", () => {
  const t0 = makeTimeline(quick, [0, 1]);
  const b0 = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline: t0 });
  const t1 = makeTimeline(quick, [2, 3]);
  const b1 = buildCompiledSceneBatch({
    episode: quick,
    batchIndex: 1,
    timeline: t1,
    timelineOffsetMs: b0.endMs,
    episodeSegmentIndexOffset: 2,
  });
  let m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), b0);
  m = appendCompiledSceneBatch(m, b1);
  eq(m.batches.length, 2, "batch count");
  eq(m.durationMs, b1.endMs, "total duration");
  eq(m.isComplete, false, "not complete before finalize");
  m = finalizeCompiledPlayback(m, 2);
  eq(m.isComplete, true, "complete after finalize");
  m = finalizeCompiledPlayback(m, 3);
  eq(m.isComplete, false, "incomplete when fewer batches than expected");
});

check("16 findBatchAtMs maps across batch boundaries", () => {
  const t0 = makeTimeline(quick, [0, 1]);
  const b0 = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline: t0 });
  const t1 = makeTimeline(quick, [2, 3]);
  const b1 = buildCompiledSceneBatch({
    episode: quick,
    batchIndex: 1,
    timeline: t1,
    timelineOffsetMs: b0.endMs,
    episodeSegmentIndexOffset: 2,
  });
  let m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), b0);
  m = appendCompiledSceneBatch(m, b1);
  eq(findBatchAtMs(m, 0).batchIndex, 0, "start -> batch 0");
  eq(findBatchAtMs(m, b0.endMs - 1).batchIndex, 0, "pre-boundary -> batch 0");
  eq(findBatchAtMs(m, b0.endMs + 1).batchIndex, 1, "post-boundary -> batch 1");
  eq(findBatchAtMs(m, 99_999).batchIndex, 1, "past end -> last batch");
});

check("17 frame lookup returns the expected segment and cue", () => {
  const timeline = makeTimeline(quick, [0, 1, 2]);
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), batch);
  const seg = batch.segments[1];
  const frame = resolveCompiledPlaybackFrame(m, seg.speechStartMs + 10);
  if (!frame) throw new Error("expected a frame");
  eq(frame.segmentId, seg.segmentId, "segment");
  eq(frame.segmentIndex, 1, "segmentIndex");
  eq(frame.isSpeaking, true, "isSpeaking");
  eq(frame.isInPadding, false, "isInPadding");
  eq(frame.cueIndex, seg.subtitleCues[0].index, "first cue");
});

check("18 padding window reports isInPadding", () => {
  const timeline = makeTimeline(quick, [0, 1]);
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), batch);
  const seg = batch.segments[0];
  const frame = resolveCompiledPlaybackFrame(m, seg.speechEndMs + 10);
  eq(frame.isSpeaking, false, "not speaking in padding");
  eq(frame.isInPadding, true, "in padding");
});

check("19 frame change detection ignores elapsedMs but catches cue changes", () => {
  const timeline = makeTimeline(quick, [0]);
  const batch = buildCompiledSceneBatch({ episode: quick, batchIndex: 0, timeline });
  const m = appendCompiledSceneBatch(createCompiledPlayback(quick.id), batch);
  const seg = batch.segments[0];
  const a = resolveCompiledPlaybackFrame(m, seg.speechStartMs + 1);
  const b = resolveCompiledPlaybackFrame(m, seg.speechStartMs + 2);
  eq(isSameCompiledPlaybackFrame(a, b), true, "same visible state within a cue");
  if (seg.subtitleCues.length > 1) {
    const c = resolveCompiledPlaybackFrame(m, seg.subtitleCues[1].startMs + 1);
    eq(isSameCompiledPlaybackFrame(a, c), false, "different cue is a visible change");
  }
});

check("20 three-host detailed episode keeps stable seats", () => {
  const timeline = makeTimeline(detailed, detailed.segments.map((_, i) => i));
  const batch = buildCompiledSceneBatch({ episode: detailed, batchIndex: 0, timeline });
  const seats = detailed.hosts.map((h) => resolveCompiledSeat(batch, h.id)).filter(Boolean);
  eq(seats.length > 0, true, "at least one seat resolved");
  const unique = new Set(seats);
  eq(unique.size, seats.length, "no duplicate seats across distinct hosts");
});

check("21 every compiled segment references a real episode host", () => {
  const timeline = makeTimeline(detailed, detailed.segments.map((_, i) => i));
  const batch = buildCompiledSceneBatch({ episode: detailed, batchIndex: 0, timeline });
  const hostIds = new Set(detailed.hosts.map((h) => h.id));
  for (const seg of batch.segments) {
    if (!hostIds.has(seg.speakerId)) throw new Error(`unknown speaker ${seg.speakerId}`);
    if (!hostIds.has(seg.shot.audioOwnerHostId)) throw new Error(`unknown audio owner ${seg.shot.audioOwnerHostId}`);
    for (const id of seg.shot.visibleHostIds) {
      if (!hostIds.has(id)) throw new Error(`unknown visible host ${id}`);
    }
  }
});

check("22 preserves NO AUDIO, NO ADVANCE: no frame before audio exists", () => {
  const m = createCompiledPlayback(quick.id);
  for (const t of [0, 1000, 99999]) {
    eq(resolveCompiledPlaybackFrame(m, t), null, `frame at ${t}`);
  }
});

check("23 reaction host is the next different speaker", () => {
  const timeline = makeTimeline(detailed, [0, 1, 2]);
  const batch = buildCompiledSceneBatch({ episode: detailed, batchIndex: 0, timeline });
  const ordered = [...detailed.segments].sort((a, b) => a.order - b.order);
  batch.segments.forEach((seg, i) => {
    const next = ordered.slice(i + 1).find((s) => s.speakerId !== ordered[i].speakerId);
    eq(seg.shot.reactionHostId, next ? next.speakerId : null, `reaction[${i}]`);
  });
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  for (const f of failures) console.error(`${f.name}: ${f.err.stack}`);
  process.exit(1);
}
