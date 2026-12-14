import type { EpisodeLength } from "@contracts/episode.schema";
import type { EpisodeBatchCompilerSnapshot } from "@/lib/tts/episode-batch-compiler";
import type { SessionEpisodeRecord } from "@/lib/experience/session-episode-store";

export interface EpisodeStarterTopic {
  id: string;
  label: string;
  prompt: string;
}

export type StarterTopic = EpisodeStarterTopic;

export const STARTER_TOPIC_BATCH_SIZE = 3;

/**
 * Curated starter prompts displayed below the Episodes creation bar (shown in 3-tag batches).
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
  {
    id: "microeconomics",
    label: "Microeconomics",
    prompt:
      "Explain price elasticity of demand and why essentials behave differently from luxury goods when prices shift.",
  },
  {
    id: "cell-biology",
    label: "Cell biology",
    prompt:
      "Walk through cellular respiration from glycolysis to oxidative phosphorylation without losing the big picture.",
  },
  {
    id: "algorithms",
    label: "Algorithms",
    prompt:
      "Compare dynamic programming and greedy algorithms, and show how to spot which approach fits a problem.",
  },
  {
    id: "psychology",
    label: "Psychology",
    prompt:
      "Explain how working memory differs from long-term memory and what encoding strategies help retention for exams.",
  },
  {
    id: "world-politics",
    label: "World politics",
    prompt:
      "Explain how international trade institutions mediate disputes between countries and where their enforcement stops.",
  },
  {
    id: "statistics",
    label: "Statistics",
    prompt:
      "Clarify the difference between p-values, confidence intervals, and practical effect size in everyday research.",
  },
  {
    id: "philosophy",
    label: "Philosophy",
    prompt:
      "Compare utilitarianism and deontological ethics using a realistic decision dilemma college students actually debate.",
  },
] as const;

export { SHOWCASE_DURATION as SAMPLE_PREVIEW_DURATION_LABEL } from "@/lib/episode/fixtures";
export const QUIET_SESSION_DISCLOSURE =
  "Episodes stay saved in this browser. Tap Save offline to watch without Wi-Fi.";

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Deterministic initial 3-item starter batch for SSR and initial client hydration.
 * Never calls `Math.random()` during render.
 */
export function getInitialStarterTopicBatch(
  pool: readonly EpisodeStarterTopic[] = EPISODE_STARTER_TOPICS,
  count: number = STARTER_TOPIC_BATCH_SIZE,
): EpisodeStarterTopic[] {
  return pool.slice(0, Math.max(0, count));
}

/**
 * Picks the next non-repeating starter-topic batch using an injectable RNG.
 * Excludes all currently displayed IDs when the pool has enough remaining items; otherwise
 * guarantees the returned batch never matches the identical current batch when pool permits.
 */
export function pickNextStarterTopicBatch(
  currentIds: readonly string[],
  pool: readonly EpisodeStarterTopic[] = EPISODE_STARTER_TOPICS,
  count: number = STARTER_TOPIC_BATCH_SIZE,
  rng: () => number = Math.random,
): EpisodeStarterTopic[] {
  if (pool.length === 0 || count <= 0) return [];
  const targetCount = Math.min(count, pool.length);
  const currentSet = new Set(currentIds);
  const freshPool = pool.filter((item) => !currentSet.has(item.id));

  if (freshPool.length >= targetCount) {
    return shuffleWithRng(freshPool, rng).slice(0, targetCount);
  }

  const reusedPool = shuffleWithRng(
    pool.filter((item) => currentSet.has(item.id)),
    rng,
  );
  const combined = [...shuffleWithRng(freshPool, rng), ...reusedPool].slice(0, targetCount);
  const sameSet =
    combined.length === currentSet.size && combined.every((item) => currentSet.has(item.id));

  if (sameSet && pool.length > targetCount && freshPool.length > 0) {
    const replacement = freshPool[0];
    return [replacement, ...combined.slice(0, targetCount - 1)];
  }
  return combined;
}

export function buildFeaturedPlayAriaLabel(
  ctaLabel: "Play" | "Continue" | "Replay",
  title: string,
): string {
  return `${ctaLabel} "${title}"`;
}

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
  if (length === "deep") return "Deep Dive";
  if (length === "detailed") return "Balanced";
  return "Quick";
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
