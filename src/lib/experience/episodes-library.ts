import type { EpisodeLength } from "@contracts/episode.schema";
import type { EpisodeBatchCompilerSnapshot } from "@/lib/tts/episode-batch-compiler";
import type { SessionEpisodeRecord } from "@/lib/experience/session-episode-store";

export interface EpisodeStarterTopic {
  id: string;
  label: string;
  prompt: string;
}

/**
 * Curated starter prompts displayed below the Episodes creation bar.
 * Selecting one routes to Create with the draft prefilled — never auto-submitting.
 */
export const EPISODE_STARTER_TOPICS: readonly EpisodeStarterTopic[] = [
  {
    id: "exam-review",
    label: "Exam review",
    prompt:
      "Help me review the key concepts for my upcoming exam by breaking down common mistakes and quick takeaways.",
  },
  {
    id: "explain-concept",
    label: "Explain a concept",
    prompt:
      "Explain a challenging college concept step by step using a concrete everyday analogy.",
  },
  {
    id: "compare-ideas",
    label: "Compare two ideas",
    prompt:
      "Compare and contrast two closely related ideas and explain when each one matters most.",
  },
  {
    id: "summarize-notes",
    label: "Summarize my notes",
    prompt:
      "Turn these lecture notes into a clear conversation covering the core ideas and why they matter: ",
  },
  {
    id: "technology",
    label: "Technology",
    prompt:
      "Explain how distributed systems stay reliable when individual servers fail, using a simple real-world analogy.",
  },
  {
    id: "science",
    label: "Science",
    prompt:
      "Explain how mRNA vaccines teach the immune system to recognize a virus without causing infection.",
  },
  {
    id: "history",
    label: "History",
    prompt:
      "Explain the economic and social shifts that sparked the Industrial Revolution and reshaped daily life.",
  },
] as const;

export const SAMPLE_PREVIEW_DURATION_LABEL = "1:48";
export const QUIET_SESSION_DISCLOSURE = "Episodes stay available until this tab is closed.";

export interface EpisodePlaybackMeta {
  durationMs: number | null;
  durationLabel: string;
  elapsedMs: number;
  progressPercent: number;
  isInProgress: boolean;
  isComplete: boolean;
  isUnavailable: boolean;
  isPreparing: boolean;
  canOpen: boolean;
  ctaLabel: "Play" | "Continue" | "Replay";
  ctaMode: "continue" | "replay";
  featuredLabel: string;
}

export function formatEpisodeDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms <= 0) return "--:--";
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatEpisodeLengthLabel(length: EpisodeLength): string {
  return length === "detailed" ? "Detailed" : "Quick";
}

/**
 * Selects the single featured episode for the top of the Episodes media library:
 * 1. Most recently played session episode (`lastPlayedAtMs` descending)
 * 2. Otherwise newest created session episode (`createdAtMs` descending)
 * 3. Otherwise `null` (UI features the built-in Sample Preview)
 */
export function selectFeaturedEpisode(
  entries: readonly SessionEpisodeRecord[],
  activeEntryId: string | null = null,
): SessionEpisodeRecord | null {
  if (entries.length === 0) return null;

  const played = entries.filter((entry) => entry.lastPlayedAtMs !== null);
  if (played.length > 0) {
    return [...played].sort((a, b) => {
      const playDelta = (b.lastPlayedAtMs ?? 0) - (a.lastPlayedAtMs ?? 0);
      if (playDelta !== 0) return playDelta;
      if (activeEntryId) {
        if (a.entryId === activeEntryId) return -1;
        if (b.entryId === activeEntryId) return 1;
      }
      return b.createdAtMs - a.createdAtMs;
    })[0];
  }

  return [...entries].sort((a, b) => b.createdAtMs - a.createdAtMs)[0];
}

/**
 * Returns remaining session episodes sorted newest to oldest (`createdAtMs` descending),
 * excluding the featured episode so it never repeats directly underneath itself.
 */
export function getRecentSessionEpisodes(
  entries: readonly SessionEpisodeRecord[],
  featuredEntryId: string | null = null,
): SessionEpisodeRecord[] {
  return entries
    .filter((entry) => (featuredEntryId ? entry.entryId !== featuredEntryId : true))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/**
 * Derives clean, learner-facing playback metadata without surfacing internal provider
 * or batch jargon unless audio is genuinely unavailable.
 */
export function deriveEpisodePlaybackMeta(
  snapshot: EpisodeBatchCompilerSnapshot,
): EpisodePlaybackMeta {
  const durationMs =
    snapshot.fullDurationMs !== null && snapshot.fullDurationMs > 0
      ? snapshot.fullDurationMs
      : snapshot.compiledDurationMs > 0
        ? snapshot.compiledDurationMs
        : null;
  const elapsedMs = Math.max(0, snapshot.elapsedMs);
  const isComplete =
    snapshot.playbackStatus === "complete" ||
    (durationMs !== null && durationMs > 0 && elapsedMs >= durationMs - 400);

  let progressPercent = 0;
  if (isComplete) {
    progressPercent = 100;
  } else if (durationMs !== null && durationMs > 0 && elapsedMs > 0) {
    progressPercent = Math.min(99, Math.max(1, Math.round((elapsedMs / durationMs) * 100)));
  }

  const isInProgress = !isComplete && progressPercent > 0;
  const canOpen = snapshot.canPlay || snapshot.hasStartedPodcast;
  const isUnavailable = !canOpen && snapshot.hasBlockingFailure;
  const isPreparing = !canOpen && !isUnavailable;

  let ctaLabel: "Play" | "Continue" | "Replay" = "Play";
  let ctaMode: "continue" | "replay" = "continue";
  if (isComplete) {
    ctaLabel = "Replay";
    ctaMode = "replay";
  } else if (isInProgress) {
    ctaLabel = "Continue";
    ctaMode = "continue";
  }

  let featuredLabel = "Latest episode";
  if (isInProgress) {
    featuredLabel = "Continue listening";
  } else if (isComplete) {
    featuredLabel = "Recently finished";
  } else if (isUnavailable) {
    featuredLabel = "Audio unavailable";
  } else if (isPreparing) {
    featuredLabel = "Preparing episode";
  }

  return {
    durationMs,
    durationLabel: formatEpisodeDuration(durationMs),
    elapsedMs,
    progressPercent,
    isInProgress,
    isComplete,
    isUnavailable,
    isPreparing,
    canOpen,
    ctaLabel,
    ctaMode,
    featuredLabel,
  };
}
