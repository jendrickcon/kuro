import type { Episode, VisualCue } from "@contracts/episode.schema";
import {
  resolveStudioSeat,
  selectEditorialShot,
  type CameraAnchor,
  type EditorialShotDecision,
  type EditorialShotType,
  type StudioSeat,
} from "@/lib/experience/editorial-shot-selector";
import { buildSubtitleCues, type SubtitleCue } from "@/lib/experience/subtitle-cues";
import type { KuromateIdentityProfileId } from "@/lib/tts/kuromate-identity-ids";
import type { CompiledTimelineSegment } from "@/lib/tts/wav-stitcher";

/**
 * WP-012.6 Compiled Playback Manifest.
 *
 * A pure, immutable description of one ready audio batch. It freezes every editorial
 * decision (subtitle cues, camera shot, studio seats, visual cue, host/audio ownership) so a
 * prepared production can be replayed without recomputing editorial logic per animation frame.
 *
 * Scope boundary: this module owns the manifest, its frozen editorial decisions, and its
 * deterministic frame lookup ONLY. It performs no audio I/O, holds no timers, and holds no
 * React state. The playback clock subscription migration (`useSyncExternalStore`, selector
 * boundaries, 4-10 Hz scrubber throttling) is WP-016 scope.
 *
 * Fidelity rule: shots are produced by the SAME `selectEditorialShot` function the live player
 * uses, so a compiled frame can never disagree with a live frame for the same inputs.
 */

export const COMPILED_PLAYBACK_VERSION = 1 as const;

export interface CompiledSubtitleCue {
  /** Index within the owning segment's cue list. */
  index: number;
  /** Absolute ms on the compiled episode timeline. */
  startMs: number;
  endMs: number;
  text: string;
  lines: readonly string[];
  wordCount: number;
}

export interface CompiledShotFrame {
  shotType: EditorialShotType;
  cameraAnchor: CameraAnchor;
  /** Studio seat of the host who owns this segment's audio. */
  studioSeat: StudioSeat;
  /** Host whose recorded voice owns this segment's audio. */
  audioOwnerHostId: string;
  /** Host the camera focuses on (may differ from the audio owner in reaction shots). */
  cameraFocusHostId: string;
  /** Host receiving the "reacting" treatment, if any. */
  reactionHostId: string | null;
  /** Hosts visible in this shot, in episode cast order. */
  visibleHostIds: readonly string[];
  /** True when the contextual visual card takes framing priority. */
  visualPriority: boolean;
  /** Deterministic reason tag from the editorial selector, for debugging and tests. */
  ruleReason: string;
}

export interface CompiledSceneSegment {
  segmentId: string;
  order: number;
  speakerId: string;
  speakerName: string;
  identityProfileId: KuromateIdentityProfileId;
  /** Absolute ms on the compiled episode timeline. */
  startMs: number;
  speechStartMs: number;
  speechEndMs: number;
  endMs: number;
  paddingAfterMs: number;
  subtitleCues: readonly CompiledSubtitleCue[];
  shot: CompiledShotFrame;
  visualCue: VisualCue;
  /** Stable key for change detection; changes only when the visual changes. */
  visualKey: string;
}

export interface CompiledSceneBatch {
  batchIndex: number;
  /** Absolute ms where this batch starts on the compiled episode timeline. */
  startMs: number;
  /** Absolute ms where this batch ends. */
  endMs: number;
  segments: readonly CompiledSceneSegment[];
}

export interface CompiledEpisodePlayback {
  version: typeof COMPILED_PLAYBACK_VERSION;
  episodeId: string;
  /** Total ms across every batch present in the manifest. */
  durationMs: number;
  /** True once every expected batch has been appended. */
  isComplete: boolean;
  batches: readonly CompiledSceneBatch[];
}

export interface CompiledPlaybackFrame {
  batchIndex: number;
  segmentIndex: number;
  segmentId: string;
  cueIndex: number;
  shotType: EditorialShotType;
  cameraAnchor: CameraAnchor;
  visibleHostIds: readonly string[];
  reactionHostId: string | null;
  visualKey: string;
  /** Absolute ms on the compiled episode timeline. */
  elapsedMs: number;
  /** Elapsed ms inside the current segment. */
  segmentElapsedMs: number;
  isSpeaking: boolean;
  isInPadding: boolean;
}

export interface BuildCompiledSceneBatchInput {
  episode: Episode;
  batchIndex: number;
  /** Timeline rows for the segments in this batch, in dialogue order. */
  timeline: readonly CompiledTimelineSegment[];
  /**
   * Absolute timeline offset (ms) for this batch. Batch WAVs are stitched independently and
   * therefore start at 0, so every batch after the first must be shifted onto the episode
   * timeline by the caller. Defaults to `timeline[0].startMs`.
   */
  timelineOffsetMs?: number;
  /** Optional position of the batch within the episode, used by first/final-segment rules. */
  episodeSegmentIndexOffset?: number;
}

function requireHostName(episode: Episode, speakerId: string): string {
  const host = episode.hosts.find((candidate) => candidate.id === speakerId);
  if (!host) {
    throw new Error(
      `Compiled playback: unknown speakerId "${speakerId}" for episode "${episode.id}".`,
    );
  }
  return host.name;
}

function requireSegment(episode: Episode, segmentId: string) {
  const segment = episode.segments.find((candidate) => candidate.id === segmentId);
  if (!segment) {
    throw new Error(
      `Compiled playback: unknown segmentId "${segmentId}" for episode "${episode.id}".`,
    );
  }
  return segment;
}

function resolveVisualKey(cue: VisualCue): string {
  if (cue.type === "none") return "none";
  const title = "title" in cue ? cue.title : "";
  return `${cue.type}:${title}`;
}

/**
 * Resolves the reaction host for a segment: the next different speaker in dialogue order.
 * Deterministic and independent of playback state, unlike the live reaction indicator which
 * depends on elapsed time.
 */
function resolveReactionHostId(
  episode: Episode,
  speakerId: string,
  segmentOrder: number,
): string | null {
  const next = [...episode.segments]
    .sort((a, b) => a.order - b.order)
    .find((candidate) => candidate.order > segmentOrder && candidate.speakerId !== speakerId);
  return next ? next.speakerId : null;
}

function toShotFrame(decision: EditorialShotDecision, reactionHostId: string | null): CompiledShotFrame {
  return {
    shotType: decision.shotType,
    cameraAnchor: decision.speakerCameraAnchor,
    studioSeat: decision.speakerStudioSeat,
    audioOwnerHostId: decision.audioOwnerHostId,
    cameraFocusHostId: decision.cameraFocusHostId,
    reactionHostId: decision.reactionIndicatorHostId,
    visibleHostIds: [...decision.visibleHostIds],
    visualPriority: decision.visualPriority === "visual",
    ruleReason: decision.ruleReason || (reactionHostId ? "reaction" : "default-active-speaker"),
  };
}

/**
 * Builds one immutable scene batch from already-compiled audio timeline rows.
 * Pure: identical inputs always produce deeply equal output.
 */
export function buildCompiledSceneBatch(input: BuildCompiledSceneBatchInput): CompiledSceneBatch {
  const { episode, batchIndex, timeline } = input;
  if (timeline.length === 0) {
    throw new Error("Compiled playback: cannot build a scene batch from an empty timeline.");
  }

  const offsetMs = input.timelineOffsetMs ?? timeline[0].startMs;
  const segmentIndexOffset = input.episodeSegmentIndexOffset ?? 0;
  const orderedEpisodeSegments = [...episode.segments].sort((a, b) => a.order - b.order);

  const segments: CompiledSceneSegment[] = timeline.map((row, rowIndex) => {
    const segment = requireSegment(episode, row.segmentId);
    const speechDurationMs = Math.max(0, row.speechEndMs - row.speechStartMs);
    const speechStartMs = offsetMs + row.speechStartMs;
    const reactionHostId = resolveReactionHostId(episode, row.speakerId, segment.order);

    const cues: SubtitleCue[] = buildSubtitleCues(segment.text, speechDurationMs);
    const subtitleCues: CompiledSubtitleCue[] = cues.map((cue) => ({
      index: cue.index,
      startMs: speechStartMs + cue.startMs,
      endMs: speechStartMs + cue.endMs,
      text: cue.text,
      lines: [...cue.lines],
      wordCount: cue.wordCount,
    }));

    // Use the real editorial selector so the compiled shot cannot drift from the live shot.
    const episodeIndex = Math.max(
      0,
      Math.min(
        orderedEpisodeSegments.length - 1,
        segmentIndexOffset + rowIndex,
      ),
    );
    const previousRow = rowIndex > 0 ? timeline[rowIndex - 1] : null;
    const decision = selectEditorialShot({
      episode,
      activeSegmentIndex: episodeIndex,
      activeSegment: segment,
      previousSegment: previousRow ? requireSegment(episode, previousRow.segmentId) : null,
      activeHost: episode.hosts.find((host) => host.id === segment.speakerId),
      previousHost: previousRow
        ? episode.hosts.find((host) => host.id === previousRow.speakerId)
        : undefined,
      isSpeaking: true,
      isInPadding: false,
      reactionHostId,
      playbackStatus: "playing",
      isBufferingAtBoundary: false,
    });

    return {
      segmentId: row.segmentId,
      order: segment.order,
      speakerId: row.speakerId,
      speakerName: requireHostName(episode, row.speakerId),
      identityProfileId: row.identityProfileId,
      startMs: offsetMs + row.startMs,
      speechStartMs,
      speechEndMs: offsetMs + row.speechEndMs,
      endMs: offsetMs + row.endMs,
      paddingAfterMs: row.paddingAfterMs,
      subtitleCues,
      shot: toShotFrame(decision, reactionHostId),
      visualCue: segment.visualCue,
      visualKey: resolveVisualKey(segment.visualCue),
    };
  });

  return {
    batchIndex,
    startMs: segments[0].startMs,
    endMs: segments[segments.length - 1].endMs,
    segments,
  };
}

/** Creates an empty manifest for an episode. */
export function createCompiledPlayback(episodeId: string): CompiledEpisodePlayback {
  return {
    version: COMPILED_PLAYBACK_VERSION,
    episodeId,
    durationMs: 0,
    isComplete: false,
    batches: [],
  };
}

/**
 * Appends one compiled scene batch immutably. Batches must be appended in ascending order and
 * each batch must start at or after the previous batch's end (no overlap, no gap overlap).
 * The input manifest is never mutated.
 */
export function appendCompiledSceneBatch(
  manifest: CompiledEpisodePlayback,
  batch: CompiledSceneBatch,
): CompiledEpisodePlayback {
  const last = manifest.batches[manifest.batches.length - 1];
  if (last && batch.batchIndex <= last.batchIndex) {
    throw new Error(
      `Compiled playback: batch ${batch.batchIndex} must come after batch ${last.batchIndex}.`,
    );
  }
  // Gap tolerance: sub-millisecond rounding from independent batch stitching is expected.
  if (last && batch.startMs < last.endMs - 1) {
    throw new Error(
      `Compiled playback: batch ${batch.batchIndex} starts at ${batch.startMs}ms, before batch ${last.batchIndex} ends at ${last.endMs}ms.`,
    );
  }

  const batches = [...manifest.batches, batch];
  return {
    ...manifest,
    batches,
    durationMs: batches[batches.length - 1].endMs,
  };
}

/** Marks the manifest complete once every expected batch has been appended. */
export function finalizeCompiledPlayback(
  manifest: CompiledEpisodePlayback,
  expectedBatchCount: number,
): CompiledEpisodePlayback {
  return {
    ...manifest,
    durationMs: manifest.batches[manifest.batches.length - 1]?.endMs ?? 0,
    isComplete: manifest.batches.length >= expectedBatchCount,
  };
}

/** Returns the batch containing the given absolute timeline position, or null. */
export function findBatchAtMs(
  manifest: CompiledEpisodePlayback,
  elapsedMs: number,
): CompiledSceneBatch | null {
  if (manifest.batches.length === 0) return null;
  const clamped = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  for (const batch of manifest.batches) {
    if (clamped >= batch.startMs && clamped < batch.endMs) return batch;
  }
  const lastBatch = manifest.batches[manifest.batches.length - 1];
  if (clamped >= lastBatch.endMs) return lastBatch;
  return manifest.batches[0];
}

/**
 * Resolves playback display state at an absolute timeline position.
 * Pure and allocation-light: reads the frozen manifest and never recomputes editorial decisions.
 */
export function resolveCompiledPlaybackFrame(
  manifest: CompiledEpisodePlayback,
  elapsedMs: number,
): CompiledPlaybackFrame | null {
  const batch = findBatchAtMs(manifest, elapsedMs);
  if (!batch) return null;

  const clamped = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  let segmentIndex = batch.segments.findIndex(
    (segment) => clamped >= segment.startMs && clamped < segment.endMs,
  );
  if (segmentIndex < 0) {
    segmentIndex = clamped < batch.segments[0].startMs ? 0 : batch.segments.length - 1;
  }

  const segment = batch.segments[segmentIndex];
  const isSpeaking = clamped >= segment.speechStartMs && clamped < segment.speechEndMs;
  const isInPadding = clamped >= segment.speechEndMs && clamped < segment.endMs;
  let cueIndex = -1;
  for (const cue of segment.subtitleCues) {
    if (clamped >= cue.startMs && clamped < cue.endMs) {
      cueIndex = cue.index;
      break;
    }
  }

  return {
    batchIndex: batch.batchIndex,
    segmentIndex,
    segmentId: segment.segmentId,
    cueIndex,
    shotType: segment.shot.shotType,
    cameraAnchor: segment.shot.cameraAnchor,
    visibleHostIds: segment.shot.visibleHostIds,
    reactionHostId: segment.shot.reactionHostId,
    visualKey: segment.visualKey,
    elapsedMs: clamped,
    segmentElapsedMs: Math.max(0, clamped - segment.startMs),
    isSpeaking,
    isInPadding,
  };
}

/**
 * Compares two frames on the fields that drive visible output (ignores `elapsedMs`, which
 * changes every tick by design). Used by tests today and by WP-016 change detection later.
 */
export function isSameCompiledPlaybackFrame(
  a: CompiledPlaybackFrame | null,
  b: CompiledPlaybackFrame | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.batchIndex === b.batchIndex &&
    a.segmentIndex === b.segmentIndex &&
    a.segmentId === b.segmentId &&
    a.cueIndex === b.cueIndex &&
    a.shotType === b.shotType &&
    a.cameraAnchor === b.cameraAnchor &&
    a.visualKey === b.visualKey &&
    a.reactionHostId === b.reactionHostId &&
    a.isSpeaking === b.isSpeaking &&
    a.isInPadding === b.isInPadding
  );
}

/** Resolves the studio seat occupied by a host in a compiled batch. */
export function resolveCompiledSeat(
  batch: CompiledSceneBatch,
  hostId: string,
): StudioSeat | null {
  const segment = batch.segments.find((item) => item.speakerId === hostId);
  return segment ? segment.shot.studioSeat : null;
}

export { resolveStudioSeat };
