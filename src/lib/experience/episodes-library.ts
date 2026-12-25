import type { Episode, EpisodeLength } from "@contracts/episode.schema";
import type {
  EpisodeBatchCompilerController,
  EpisodeBatchCompilerSnapshot,
} from "@/lib/tts/episode-batch-compiler";
import type { SessionEpisodeRecord } from "@/lib/experience/session-episode-store";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export interface EpisodeStarterTopic {
  id: string;
  label: string;
  prompt: string;
  prompts: readonly [string, string, string, ...string[]];
}

export type StarterTopic = EpisodeStarterTopic;

export const STARTER_TOPIC_BATCH_SIZE = 3;

function buildStarterTopic(
  id: string,
  label: string,
  prompts: readonly [string, string, string, ...string[]],
): EpisodeStarterTopic {
  return { id, label, prompt: prompts[0], prompts };
}

/**
 * Curated starter prompts displayed below the Create & Episodes creation bars (3-tag batches).
 * Each broad subject holds 3+ distinct concrete angles cycled on repeated clicks.
 */
export const EPISODE_STARTER_TOPICS: readonly EpisodeStarterTopic[] = [
  buildStarterTopic("exam-review", "Exam review", [
    "Help me review the key concepts for my upcoming exam by breaking down common mistakes and quick takeaways.",
    "Quiz me gently through the trickiest exam trap questions and explain how to recognize them fast.",
    "Turn a crammed syllabus week into a calm three-step study game plan covering recall, practice, and rest.",
  ]),
  buildStarterTopic("explain-concept", "Explain a concept", [
    "Explain a challenging college concept step by step using a concrete everyday analogy.",
    "Unpack why a textbook rule actually works under the hood before memorizing its formula.",
    "Teach a complex topic twice: first in plain kitchen-table language, then with sharper technical detail.",
  ]),
  buildStarterTopic("compare-ideas", "Compare two ideas", [
    "Compare and contrast two closely related ideas and explain when each one matters most.",
    "Break down the real trade-offs between two competing frameworks students constantly confuse on tests.",
    "Walk through side-by-side examples showing where one mental model shines and the other breaks down.",
  ]),
  buildStarterTopic("summarize-notes", "Summarize my notes", [
    "Turn these lecture notes into a clear conversation covering the core ideas and why they matter: ",
    "Distill a dense chapter outline into three memorable anchors, key definitions, and one practical takeaway.",
    "Connect scattered bullet points from class into a single story that is easy to remember tomorrow.",
  ]),
  buildStarterTopic("technology", "Technology", [
    "Explain how distributed systems stay reliable when individual servers fail, using a simple real-world analogy.",
    "Walk through what actually happens under the hood between typing a web address and seeing the page load.",
    "Break down how modern smartphone chips balance peak speed against battery life during everyday multitasking.",
  ]),
  buildStarterTopic("science", "Science", [
    "Explain how mRNA vaccines teach the immune system to recognize a virus without causing infection.",
    "Explore why ice floats on water and how that weird molecular quirk shaped life on Earth.",
    "Explain CRISPR gene editing like a word processor find-and-replace, including what it still cannot do safely.",
  ]),
  buildStarterTopic("history", "History", [
    "Explain the economic and social shifts that sparked the Industrial Revolution and reshaped daily life.",
    "Trace how the printing press changed trust, news, and political power across Europe in just one century.",
    "Unpack why the Silk Road traded far more than silk, from paper and spices to ideas and astronomy.",
  ]),
  buildStarterTopic("microeconomics", "Microeconomics", [
    "Explain price elasticity of demand and why essentials behave differently from luxury goods when prices shift.",
    "Break down opportunity cost and sunk cost fallacy using everyday student spending decisions.",
    "Show how supply, demand, and price ceilings collide during sudden shortages like concert tickets or housing.",
  ]),
  buildStarterTopic("cell-biology", "Cell biology", [
    "Walk through cellular respiration from glycolysis to oxidative phosphorylation without losing the big picture.",
    "Explain how the cell membrane acts like a selective bouncer using passive diffusion and active transport.",
    "Compare mitosis and meiosis cleanly so you never mix up chromosome counts on a biology midterm.",
  ]),
  buildStarterTopic("algorithms", "Algorithms", [
    "Compare dynamic programming and greedy algorithms, and show how to spot which approach fits a problem.",
    "Explain Big-O notation with everyday search examples from linear scans to binary search and hash maps.",
    "Walk through how Dijkstra's algorithm finds the fastest route across a crowded city map step by step.",
  ]),
  buildStarterTopic("psychology", "Psychology", [
    "Explain how working memory differs from long-term memory and what encoding strategies help retention for exams.",
    "Break down cognitive biases like confirmation bias and anchoring that quietly steer everyday judgment.",
    "Explore why spaced repetition beats late-night cramming at strengthening neural recall pathways.",
  ]),
  buildStarterTopic("world-politics", "World politics", [
    "Explain how international trade institutions mediate disputes between countries and where their enforcement stops.",
    "Compare parliamentary and presidential democracies using how coalitions pass laws and handle deadlocks.",
    "Break down how sanctions, tariffs, and diplomacy work together as tools of modern foreign policy.",
  ]),
  buildStarterTopic("statistics", "Statistics", [
    "Clarify the difference between p-values, confidence intervals, and practical effect size in everyday research.",
    "Explain correlation versus causation with classic misleading charts and confounding variables.",
    "Walk through Bayes' theorem using a medical test example that finally makes base rates click.",
  ]),
  buildStarterTopic("philosophy", "Philosophy", [
    "Compare utilitarianism and deontological ethics using a realistic decision dilemma college students actually debate.",
    "Unpack Plato's Allegory of the Cave and ask what modern media plays the role of shadows on the wall.",
    "Explore the problem of induction and why past patterns never guarantee tomorrow without assumptions.",
  ]),
  buildStarterTopic("ai-ml", "AI & Machine Learning", [
    "Explain how attention mechanisms let large language models connect words across long paragraphs.",
    "Break down overfitting versus underfitting with a student studying only past answer keys versus core principles.",
    "Compare supervised, unsupervised, and reinforcement learning using three everyday apps people recognize.",
  ]),
  buildStarterTopic("finance-markets", "Finance & Markets", [
    "Explain compound interest, inflation, and index funds in plain English for someone opening their first account.",
    "Walk through how interest-rate hikes by a central bank ripple into mortgages, savings, and stock valuations.",
    "Break down the difference between stocks, bonds, and ETFs in terms of risk, return, and diversification.",
  ]),
  buildStarterTopic("climate-energy", "Climate & Energy", [
    "Explain how solar, wind, and grid-scale batteries work together to keep electricity reliable on calm nights.",
    "Break down the greenhouse effect and why small shifts in atmospheric carbon trap disproportionate heat.",
    "Compare nuclear fission, geothermal, and offshore wind across cost, land use, and carbon footprint.",
  ]),
  buildStarterTopic("neuroscience", "Neuroscience", [
    "Explain how dopamine drives motivation and anticipation rather than simply feeling good in the moment.",
    "Walk through how neurons fire an action potential and hand off chemical signals across a synapse.",
    "Explore neuroplasticity and how adult brains physically rewire while practicing a brand-new skill.",
  ]),
  buildStarterTopic("astronomy-space", "Astronomy & Space", [
    "Explain how astronomers detect hidden exoplanets thousands of light-years away using tiny starlight dips.",
    "Walk through the life cycle of a star from glowing nebula to white dwarf, neutron star, or black hole.",
    "Break down how orbital mechanics keep satellites falling around Earth without crashing into the ground.",
  ]),
  buildStarterTopic("cybersecurity", "Cybersecurity", [
    "Explain public-key encryption and why two people can communicate privately after sharing locks in public.",
    "Break down how phishing, credential stuffing, and password managers work in real everyday defense.",
    "Walk through what zero-trust security changes compared to old castle-and-moat office networks.",
  ]),
  buildStarterTopic("nutrition-sleep", "Nutrition & Sleep", [
    "Explain how circadian rhythms, caffeine half-life, and morning light work together to shape deep sleep.",
    "Break down the difference between REM sleep and slow-wave sleep for memory consolidation and recovery.",
    "Unpack how protein, fiber, and steady blood sugar affect focus through a long afternoon of classes.",
  ]),
  buildStarterTopic("design-ux", "Design & UX", [
    "Explain visual hierarchy, contrast, and whitespace using examples that make confusing apps immediately calmer.",
    "Walk through Hick's Law and Fitts's Law and how great mobile interfaces minimize decision fatigue.",
    "Explore why designing clear error states and empty screens builds more trust than decorative polish.",
  ]),
  buildStarterTopic("world-literature", "World Literature", [
    "Explore how unreliable narrators twist suspense and make readers rethink every clue from page one.",
    "Compare classic hero's-journey storytelling against ensemble narratives from different literary traditions.",
    "Break down how metaphor, pacing, and subtext let short stories carry as much emotional weight as novels.",
  ]),
  buildStarterTopic("law-policy", "Law & Policy", [
    "Explain the difference between criminal law and civil law, including burden of proof and real-world remedies.",
    "Walk through how judicial precedent helps courts stay predictable while slowly adapting to new realities.",
    "Break down copyright, fair use, and open-source licensing in everyday creative and software projects.",
  ]),
  buildStarterTopic("music-theory", "Music Theory", [
    "Explain why major chords feel bright while minor chords feel reflective using simple wave ratios and intervals.",
    "Walk through the classic four-chord progression and why pop, rock, and film scores recycle it constantly.",
    "Break down syncopation and swing rhythm with clapping patterns anyone can feel right away.",
  ]),
  buildStarterTopic("startup-strategy", "Startup Strategy", [
    "Explain product-market fit and how tiny teams test risky assumptions before building a full product.",
    "Compare network effects, switching costs, and brand trust as durable advantages against bigger competitors.",
    "Walk through unit economics like customer acquisition cost and lifetime value using a coffee-shop example.",
  ]),
  buildStarterTopic("quantum-physics", "Quantum Physics", [
    "Explain wave-particle duality using the double-slit experiment without drowning in advanced calculus.",
    "Break down quantum superposition and measurement in plain words, separating real physics from sci-fi myths.",
    "Explore how quantum tunneling quietly powers flash memory chips and fusion inside the Sun.",
  ]),
  buildStarterTopic("architecture", "Architecture", [
    "Explain how Roman arches and domes redistributed weight to build wide interior spaces without steel beams.",
    "Compare passive cooling in traditional courtyards and windcatchers with modern glass skyscraper design.",
    "Walk through how daylight, ceiling height, and natural acoustics subtly shape how focused a room feels.",
  ]),
] as const;

export const SAMPLE_PREVIEW_DURATION_LABEL = "1:48";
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

function buildMockStubController(snapshot: EpisodeBatchCompilerSnapshot): EpisodeBatchCompilerController {
  return {
    subscribe(listener) {
      listener(snapshot);
      return () => {};
    },
    getSnapshot: () => snapshot,
    startCompilation() {},
    startPodcast() {},
    play() {},
    pause() {},
    togglePlayPause() {},
    previous() {},
    next() {},
    seekToMs() {},
    restart() {},
    replay() {},
    syncClock() {},
    retryFailedTurns() {},
    cancel() {},
    dispose() {},
    getFullWavBlob: () => null,
    getBatchWavBlob: () => null,
  };
}

export type ShelfEpisodeGroup =
  | { kind: "single"; entry: SessionEpisodeRecord }
  | {
      kind: "series";
      seriesId: string;
      total: number;
      leadEntry: SessionEpisodeRecord;
      parts: SessionEpisodeRecord[];
      totalDurationMs: number;
    };

/**
 * Groups episodes sharing the same `episode.series.id` (`series.total > 1`) into a single
 * stacked shelf item sorted by part number while preserving the order of first appearance.
 */
export function groupEpisodesForShelf(
  entries: readonly SessionEpisodeRecord[],
): ShelfEpisodeGroup[] {
  const groups: ShelfEpisodeGroup[] = [];
  const seriesIndexById = new Map<string, number>();

  for (const entry of entries) {
    const series = entry.episode.series;
    if (series && series.total > 1) {
      const existingIdx = seriesIndexById.get(series.id);
      const entryDur =
        entry.compiledDurationMs ??
        entry.snapshot.fullDurationMs ??
        (entry.snapshot.compiledDurationMs > 0 ? entry.snapshot.compiledDurationMs : 0);
      if (existingIdx !== undefined) {
        const existing = groups[existingIdx];
        if (existing && existing.kind === "series") {
          existing.parts.push(entry);
          existing.parts.sort(
            (a, b) => (a.episode.series?.part ?? 0) - (b.episode.series?.part ?? 0),
          );
          existing.leadEntry = existing.parts[0] ?? existing.leadEntry;
          existing.totalDurationMs += Math.max(0, entryDur);
        }
        continue;
      }
      seriesIndexById.set(series.id, groups.length);
      groups.push({
        kind: "series",
        seriesId: series.id,
        total: series.total,
        leadEntry: entry,
        parts: [entry],
        totalDurationMs: Math.max(0, entryDur),
      });
      continue;
    }
    groups.push({ kind: "single", entry });
  }

  return groups;
}

/**
 * Pure non-destructive mock shelf entries for the 5-click "Your Kuro Episodes" heading
 * preview Easter egg (zero persistent storage or session-store writes).
 */
export function buildMockEpisodesPreviewEntries(): SessionEpisodeRecord[] {
  const mockSeriesId = "11111111-1111-4111-8111-111111111111";
  const baseHosts2 = [
    {
      id: "host_maya",
      name: "Maya",
      role: "explainer" as const,
      voiceId: "kuromate_maya_v1",
      accentColor: "#3B82F6",
      avatarId: "maya_01",
    },
    {
      id: "host_leo",
      name: "Leo",
      role: "learner" as const,
      voiceId: "kuromate_leo_v1",
      accentColor: "#F59E0B",
      avatarId: "leo_01",
    },
  ];
  const baseHosts3 = [
    ...baseHosts2,
    {
      id: "host_sam",
      name: "Sam",
      role: "skeptic" as const,
      voiceId: "kuromate_sam_v1",
      accentColor: "#10B981",
      avatarId: "sam_01",
    },
  ];

  const specs: Array<{
    entryId: string;
    title: string;
    topic: string;
    length: EpisodeLength;
    tone: "casual" | "serious" | "playful";
    hosts: Episode["hosts"];
    durationMs: number;
    elapsedMs: number;
    complete?: boolean;
    savedOffline: boolean;
    createdAtMs: number;
    lastPlayedAtMs: number | null;
    series?: Episode["series"];
    studioStyle: StudioStyleConfig;
  }> = [
    {
      entryId: "mock-preview-1",
      title: "Why Caching Changes Everything",
      topic: "Memoization in Dynamic Programming",
      length: "quick",
      tone: "casual",
      hosts: baseHosts2,
      durationMs: 112_000,
      elapsedMs: 42_560, // 38% partial playback -> Continue Watching hero
      savedOffline: true,
      createdAtMs: 1_797_800_500_000,
      lastPlayedAtMs: 1_797_800_900_000,
      studioStyle: {
        ...DEFAULT_STUDIO_STYLE_CONFIG,
        artStyle: "editorial-vector",
        castStyle: "classic",
        backdrop: "classic-studio",
      },
    },
    {
      entryId: "mock-preview-2",
      title: "Bayes' Theorem Without the Tears",
      topic: "Conditional probability and base rates",
      length: "detailed",
      tone: "serious",
      hosts: baseHosts2,
      durationMs: 194_000,
      elapsedMs: 194_000,
      complete: true, // Finished episode -> shows <RotateCcw /> replay hover icon
      savedOffline: true,
      createdAtMs: 1_797_800_400_000,
      lastPlayedAtMs: null,
      studioStyle: {
        ...DEFAULT_STUDIO_STYLE_CONFIG,
        artStyle: "sketchbook",
        castStyle: "scholar",
        backdrop: "classroom",
      },
    },
    {
      entryId: "mock-series-p1",
      title: "Neural Networks — Part 1: Perceptrons & Weights",
      topic: "How single neurons compute weighted sums",
      length: "quick",
      tone: "playful",
      hosts: baseHosts3,
      durationMs: 138_000,
      elapsedMs: 0,
      savedOffline: true,
      createdAtMs: 1_797_800_300_000,
      lastPlayedAtMs: null,
      series: { id: mockSeriesId, part: 1, total: 3 },
      studioStyle: {
        ...DEFAULT_STUDIO_STYLE_CONFIG,
        artStyle: "claymation",
        castStyle: "pets",
        backdrop: "forest",
      },
    },
    {
      entryId: "mock-series-p2",
      title: "Neural Networks — Part 2: Backpropagation",
      topic: "How gradients tune hidden layers",
      length: "detailed",
      tone: "casual",
      hosts: baseHosts2,
      durationMs: 186_000,
      elapsedMs: 0,
      savedOffline: false,
      createdAtMs: 1_797_800_250_000,
      lastPlayedAtMs: null,
      series: { id: mockSeriesId, part: 2, total: 3 },
      studioStyle: {
        ...DEFAULT_STUDIO_STYLE_CONFIG,
        artStyle: "pixel-art",
        castStyle: "astro",
        backdrop: "observatory",
      },
    },
    {
      entryId: "mock-series-p3",
      title: "Neural Networks — Part 3: Attention & Scale",
      topic: "Why modern transformers attend across context",
      length: "deep",
      tone: "serious",
      hosts: baseHosts3,
      durationMs: 242_000,
      elapsedMs: 0,
      savedOffline: true,
      createdAtMs: 1_797_800_200_000,
      lastPlayedAtMs: null,
      series: { id: mockSeriesId, part: 3, total: 3 },
      studioStyle: {
        ...DEFAULT_STUDIO_STYLE_CONFIG,
        artStyle: "risograph",
        castStyle: "classic",
        backdrop: "classic-studio",
      },
    },
  ];

  return specs.map((spec, idx) => {
    const episode: Episode = {
      id: `ep_${spec.entryId}`,
      ...(spec.series ? { series: spec.series } : {}),
      title: spec.title,
      topic: spec.topic,
      tone: spec.tone,
      length: spec.length,
      status: "ready",
      hosts: spec.hosts,
      segments: [
        {
          id: `${spec.entryId}_seg_1`,
          order: 0,
          speakerId: spec.hosts[0].id,
          text: `${spec.title} — preview segment.`,
          emotion: "explaining",
          visualCue: { type: "none" },
        },
        {
          id: `${spec.entryId}_seg_2`,
          order: 1,
          speakerId: spec.hosts[1].id,
          text: "Makes total sense once you picture it!",
          emotion: "reacting",
          visualCue: { type: "none" },
        },
      ],
      createdAt: new Date(spec.createdAtMs).toISOString(),
    };

    const isComplete = Boolean(spec.complete);
    const snapshot: EpisodeBatchCompilerSnapshot = {
      sessionId: 900 + idx,
      episodeId: episode.id,
      source: "mock",
      isSamplePreview: false,
      compilationState: "complete",
      playbackStatus: isComplete ? "complete" : spec.elapsedMs > 0 ? "paused" : "idle",
      isAutoplayBlocked: false,
      hasStartedPodcast: spec.elapsedMs > 0 || isComplete,
      canPlay: true,
      canScrub: true,
      canDownloadAudio: false,
      isConfigBlocked: false,
      isBufferingAtBoundary: false,
      bufferingTurnRange: null,
      boundaryFailedBatchIndex: null,
      providerFallbackActivated: false,
      effectiveConcurrency: 1,
      activeRequests: 0,
      peakConcurrentRequests: 0,
      ttsRequestCount: 0,
      replayCount: 0,
      activeBatchIndex: 0,
      totalBatches: 1,
      completedTurns: episode.segments.length,
      totalTurns: episode.segments.length,
      openingBatchReadyCount: episode.segments.length,
      openingBatchTotalCount: episode.segments.length,
      failedTurnIds: [],
      failureMessage: null,
      hasRetryableFailure: false,
      hasBlockingFailure: false,
      compiledDurationMs: spec.durationMs,
      fullDurationMs: spec.durationMs,
      elapsedMs: spec.elapsedMs,
      playableRangeMs: spec.durationMs,
      activeSegmentIndex: 0,
      activeSegment: episode.segments[0],
      previousSegment: null,
      activeSpeakerId: episode.segments[0].speakerId,
      activeHost: episode.hosts[0],
      previousHost: undefined,
      isSpeaking: false,
      isInPadding: false,
      reactionHostId: null,
      downloadFilename: `${spec.entryId}.wav`,
      fullAudioUrl: null,
      turns: [],
      batches: [],
      timeline: [],
      hostIdentities: {},
      objectUrlCount: 0,
    };

    return {
      entryId: spec.entryId,
      episode,
      source: "mock",
      usedFallback: false,
      requestedOptions: {
        tone: spec.tone,
        length: spec.length,
        hostCount: spec.hosts.length === 3 ? 3 : 2,
      },
      studioStyle: spec.studioStyle,
      createdAtMs: spec.createdAtMs,
      lastPlayedAtMs: spec.lastPlayedAtMs,
      compiledDurationMs: spec.durationMs,
      savedOffline: spec.savedOffline,
      hasInMemoryAudio: true,
      needsAudioHydration: false,
      snapshot,
      controller: buildMockStubController(snapshot),
    };
  });
}
