import type { Episode } from "@contracts/episode.schema";
import type { EpisodeBatchCompilerSnapshot } from "@/lib/tts/episode-batch-compiler";
import type { EpisodeAudioQueueSnapshot } from "@/lib/tts/episode-audio-queue-engine";
import { INITIAL_AUDIO_BUFFER_SIZE } from "@/lib/tts/tts-pacing-config";

export type ScriptLoadingPhase = "idle" | "generating" | "validating";

export type UnifiedLoadingStage =
  | "idle"
  | "generating_script"
  | "validating_script"
  | "preparing_audio"
  | "audio_cooldown"
  | "audio_ready"
  | "audio_partial"
  | "audio_unavailable"
  | "audio_cancelled"
  | "studio_active";

export interface UnifiedLoadingView {
  stage: UnifiedLoadingStage;
  showLoadingPanel: boolean;
  showFullStudio: boolean;
  panelTitle: "Preparing your conversation";
  stepNumber: 1 | 2 | 3 | 4;
  stepHeading: string;
  statusText: string;
  countdownText: string | null;
  fallbackNoticeTitle: string | null;
  fallbackNotice: string | null;
  isLongQuotaWait: boolean;
  voicesReadyCount: number;
  voicesTargetCount: number;
  voiceCountText: string;
  canStartPodcast: boolean;
  canStartPartial: boolean;
  canRetryAudio: boolean;
  canContinueTimedCaptions: boolean;
  isPermanentUnavailable: boolean;
  hostCount: 2 | 3;
}

/** Legacy WP-011 view derivation kept intact for WP-011/WP-011.5 queue engine unit tests. */
export function deriveUnifiedLoadingView(input: {
  scriptPhase: ScriptLoadingPhase;
  episode: Episode | null;
  queueSnapshot: EpisodeAudioQueueSnapshot | null;
  hostCount: 2 | 3;
}): UnifiedLoadingView {
  const { scriptPhase, episode, queueSnapshot, hostCount } = input;
  const defaultTarget = INITIAL_AUDIO_BUFFER_SIZE;

  if (scriptPhase === "generating") {
    return {
      stage: "generating_script",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 1,
      stepHeading: "Preparing your conversation",
      statusText: "Building the Kuromate discussion...",
      countdownText: null,
      fallbackNoticeTitle: null,
      fallbackNotice: null,
      isLongQuotaWait: false,
      voicesReadyCount: 0,
      voicesTargetCount: defaultTarget,
      voiceCountText: `Opening voices: 0 of ${defaultTarget} ready`,
      canStartPodcast: false,
      canStartPartial: false,
      canRetryAudio: false,
      canContinueTimedCaptions: false,
      isPermanentUnavailable: false,
      hostCount,
    };
  }

  if (scriptPhase === "validating") {
    return {
      stage: "validating_script",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 2,
      stepHeading: "Checking the conversation",
      statusText: "Validating the episode structure and host turns...",
      countdownText: null,
      fallbackNoticeTitle: null,
      fallbackNotice: null,
      isLongQuotaWait: false,
      voicesReadyCount: 0,
      voicesTargetCount: defaultTarget,
      voiceCountText: `Opening voices: 0 of ${defaultTarget} ready`,
      canStartPodcast: false,
      canStartPartial: false,
      canRetryAudio: false,
      canContinueTimedCaptions: false,
      isPermanentUnavailable: false,
      hostCount,
    };
  }

  if (!episode || !queueSnapshot) {
    return {
      stage: "idle",
      showLoadingPanel: false,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 1,
      stepHeading: "Preparing your conversation",
      statusText: "Ready to create an episode.",
      countdownText: null,
      fallbackNoticeTitle: null,
      fallbackNotice: null,
      isLongQuotaWait: false,
      voicesReadyCount: 0,
      voicesTargetCount: defaultTarget,
      voiceCountText: `Opening voices: 0 of ${defaultTarget} ready`,
      canStartPodcast: false,
      canStartPartial: false,
      canRetryAudio: false,
      canContinueTimedCaptions: false,
      isPermanentUnavailable: false,
      hostCount,
    };
  }

  const effectiveHostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const target = queueSnapshot.initialBufferTarget;
  const ready = queueSnapshot.initialBufferReadyCount;
  const voiceCountText = `Opening voices: ${ready} of ${target} ready`;
  const cooldownSecs = queueSnapshot.cooldownActive
    ? Math.max(1, Math.ceil(queueSnapshot.cooldownRemainingMs / 1000))
    : 0;
  const countdownText =
    cooldownSecs > 0 ? `Resuming after cooldown in ${cooldownSecs}s.` : null;

  const isAllHostedExhausted =
    queueSnapshot.allHostedDailyExhausted || queueSnapshot.longQuotaExhausted;
  const isPrimaryDailyExhausted = queueSnapshot.primaryModelState === "daily_exhausted";

  const fallbackNoticeTitle = queueSnapshot.usedFallbackAudio
    ? "Alternate hosted voice active"
    : null;
  const fallbackNotice = queueSnapshot.usedFallbackAudio
    ? isPrimaryDailyExhausted
      ? "Kuro’s primary hosted voice reached today’s limit, so an available Kuromate voice is being used."
      : "Primary hosted voices were busy, so Kuro prepared an available Kuromate voice."
    : null;

  if (queueSnapshot.hasStartedPodcast) {
    return {
      stage: "studio_active",
      showLoadingPanel: false,
      showFullStudio: true,
      panelTitle: "Preparing your conversation",
      stepNumber: 4,
      stepHeading: "Ready to begin",
      statusText: "Studio active",
      countdownText,
      fallbackNoticeTitle,
      fallbackNotice,
      isLongQuotaWait: isAllHostedExhausted,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: false,
      canStartPartial: false,
      canRetryAudio: false,
      canContinueTimedCaptions: false,
      isPermanentUnavailable: false,
      hostCount: effectiveHostCount,
    };
  }

  switch (queueSnapshot.audioPreparationStatus) {
    case "ready":
      return {
        stage: "audio_ready",
        showLoadingPanel: true,
        showFullStudio: false,
        panelTitle: "Preparing your conversation",
        stepNumber: 4,
        stepHeading: "Ready to begin",
        statusText:
          target === 1
            ? "Your opening Kuromate voice is ready"
            : "Your opening Kuromate voices are ready",
        countdownText: null,
        fallbackNoticeTitle,
        fallbackNotice,
        isLongQuotaWait: isAllHostedExhausted,
        voicesReadyCount: ready,
        voicesTargetCount: target,
        voiceCountText,
        canStartPodcast: queueSnapshot.canStartPodcast,
        canStartPartial: false,
        canRetryAudio: false,
        canContinueTimedCaptions: false,
        isPermanentUnavailable: false,
        hostCount: effectiveHostCount,
      };
    case "cooldown":
      return {
        stage: "audio_cooldown",
        showLoadingPanel: true,
        showFullStudio: false,
        panelTitle: "Preparing your conversation",
        stepNumber: 3,
        stepHeading: "Voice generation is briefly paused",
        statusText:
          ready >= 1
            ? "One opening voice is ready. Kuro will resume after the provider’s short cooldown."
            : "Kuro will resume after the provider’s short cooldown.",
        countdownText,
        fallbackNoticeTitle,
        fallbackNotice,
        isLongQuotaWait: false,
        voicesReadyCount: ready,
        voicesTargetCount: target,
        voiceCountText,
        canStartPodcast: false,
        canStartPartial: false,
        canRetryAudio: false,
        canContinueTimedCaptions: true,
        isPermanentUnavailable: false,
        hostCount: effectiveHostCount,
      };
    case "partial":
      return {
        stage: "audio_partial",
        showLoadingPanel: true,
        showFullStudio: false,
        panelTitle: "Preparing your conversation",
        stepNumber: 4,
        stepHeading: isAllHostedExhausted
          ? "Hosted voice limit reached for today"
          : "Opening voice partially ready",
        statusText: isAllHostedExhausted
          ? "One opening voice is ready, and Kuro’s hosted voice options reached today’s project limit. Start with available audio and captions."
          : "One opening voice is ready, while the second voice is temporarily unavailable. Start with available audio and captions or continue preparing voices.",
        countdownText: isAllHostedExhausted ? null : countdownText,
        fallbackNoticeTitle,
        fallbackNotice,
        isLongQuotaWait: isAllHostedExhausted,
        voicesReadyCount: ready,
        voicesTargetCount: target,
        voiceCountText,
        canStartPodcast: false,
        canStartPartial: queueSnapshot.canStartPartialPodcast,
        canRetryAudio: !isAllHostedExhausted && queueSnapshot.canRetryPreparation,
        canContinueTimedCaptions: true,
        isPermanentUnavailable: isAllHostedExhausted,
        hostCount: effectiveHostCount,
      };
    case "unavailable": {
      const permanentOutage =
        isAllHostedExhausted ||
        queueSnapshot.outageState === "config_error" ||
        queueSnapshot.outageState === "auth_error" ||
        !queueSnapshot.canRetryPreparation;
      return {
        stage: "audio_unavailable",
        showLoadingPanel: true,
        showFullStudio: false,
        panelTitle: "Preparing your conversation",
        stepNumber: 3,
        stepHeading: isAllHostedExhausted
          ? "Hosted voice limit reached for today"
          : permanentOutage
            ? "Hosted voices unavailable"
            : "Hosted voices are temporarily unavailable",
        statusText: isAllHostedExhausted
          ? "Kuro’s available hosted voice options have reached today’s project limit. The conversation can continue with captions."
          : queueSnapshot.preparationMessage ??
            "Your conversation is safe. Continue with captions or try again later.",
        countdownText: isAllHostedExhausted ? null : countdownText,
        fallbackNoticeTitle,
        fallbackNotice,
        isLongQuotaWait: isAllHostedExhausted,
        voicesReadyCount: ready,
        voicesTargetCount: target,
        voiceCountText,
        canStartPodcast: false,
        canStartPartial: false,
        canRetryAudio: !isAllHostedExhausted && queueSnapshot.canRetryPreparation,
        canContinueTimedCaptions: true,
        isPermanentUnavailable: permanentOutage,
        hostCount: effectiveHostCount,
      };
    }
    case "cancelled":
      return {
        stage: "audio_cancelled",
        showLoadingPanel: true,
        showFullStudio: false,
        panelTitle: "Preparing your conversation",
        stepNumber: 3,
        stepHeading: "Voice preparation paused",
        statusText: "Opening-voice preparation was paused.",
        countdownText: null,
        fallbackNoticeTitle,
        fallbackNotice,
        isLongQuotaWait: isAllHostedExhausted,
        voicesReadyCount: ready,
        voicesTargetCount: target,
        voiceCountText,
        canStartPodcast: false,
        canStartPartial: false,
        canRetryAudio:
          !isAllHostedExhausted &&
          queueSnapshot.outageState !== "config_error" &&
          queueSnapshot.outageState !== "auth_error",
        canContinueTimedCaptions: true,
        isPermanentUnavailable: isAllHostedExhausted,
        hostCount: effectiveHostCount,
      };
    default: {
      const turnNum =
        queueSnapshot.activePreparingTurnNumber ?? Math.min(target, ready + 1);
      return {
        stage: "preparing_audio",
        showLoadingPanel: true,
        showFullStudio: false,
        panelTitle: "Preparing your conversation",
        stepNumber: 3,
        stepHeading: "Preparing the opening voices",
        statusText: `Preparing voice ${turnNum} of ${target}`,
        countdownText: null,
        fallbackNoticeTitle,
        fallbackNotice,
        isLongQuotaWait: isAllHostedExhausted,
        voicesReadyCount: ready,
        voicesTargetCount: target,
        voiceCountText,
        canStartPodcast: false,
        canStartPartial: false,
        canRetryAudio: false,
        canContinueTimedCaptions: false,
        isPermanentUnavailable: false,
        hostCount: effectiveHostCount,
      };
    }
  }
}

export type BatchLoadingStage =
  | "idle"
  | "generating_script"
  | "validating_script"
  | "compiling_quick"
  | "compiling_opening"
  | "ready_to_play"
  | "failed_retryable"
  | "failed_blocking"
  | "cancelled"
  | "studio_active";

export type BroadcastBeatId =
  | "idle"
  | "studio_power_up"
  | "cast_arrival"
  | "mics_live"
  | "ready_to_broadcast"
  | "recovery_hold";

export interface BatchLoadingView {
  stage: BatchLoadingStage;
  showLoadingPanel: boolean;
  showFullStudio: boolean;
  panelTitle: "Preparing your conversation";
  stepNumber: 1 | 2 | 3 | 4;
  stepHeading: string;
  statusText: string;
  fallbackNotice: string | null;
  voicesReadyCount: number;
  voicesTargetCount: number;
  voiceCountText: string;
  canStartPodcast: boolean;
  canRetry: boolean;
  isConfigBlocked: boolean;
  hostCount: 2 | 3;
  broadcastBeatNumber: 1 | 2 | 3 | 4 | 5;
  broadcastBeatId: BroadcastBeatId;
  broadcastBeatLabel: string;
  isLongWaitEligible: boolean;
  canSkipIntroMotion: boolean;
}

/** WP-012 unified loading view enforcing strict Quick (100%) and Detailed/Deep Dive (4-turn Batch 1) audio gates. */
export function deriveBatchUnifiedLoadingView(input: {
  scriptPhase: ScriptLoadingPhase;
  episode: Episode | null;
  compilerSnapshot: EpisodeBatchCompilerSnapshot | null;
  hostCount: 2 | 3;
}): BatchLoadingView {
  const { scriptPhase, episode, compilerSnapshot, hostCount } = input;
  const fallbackTarget = INITIAL_AUDIO_BUFFER_SIZE;

  if (scriptPhase === "generating") {
    return {
      stage: "generating_script",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 1,
      stepHeading: "Preparing your conversation",
      statusText: "Building the Kuromate discussion...",
      fallbackNotice: null,
      voicesReadyCount: 0,
      voicesTargetCount: fallbackTarget,
      voiceCountText: "Compiling voices: 0 ready",
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount,
      broadcastBeatNumber: 1,
      broadcastBeatId: "studio_power_up",
      broadcastBeatLabel: "Studio lights activate",
      isLongWaitEligible: false,
      canSkipIntroMotion: true,
    };
  }

  if (scriptPhase === "validating") {
    return {
      stage: "validating_script",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 2,
      stepHeading: "Checking the conversation",
      statusText: "Validating the episode structure and host turns...",
      fallbackNotice: null,
      voicesReadyCount: 0,
      voicesTargetCount: fallbackTarget,
      voiceCountText: "Compiling voices: 0 ready",
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount,
      broadcastBeatNumber: 2,
      broadcastBeatId: "cast_arrival",
      broadcastBeatLabel: "Kuromates step into studio",
      isLongWaitEligible: false,
      canSkipIntroMotion: true,
    };
  }

  if (!episode || !compilerSnapshot) {
    return {
      stage: "idle",
      showLoadingPanel: false,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 1,
      stepHeading: "Preparing your conversation",
      statusText: "Ready to create an episode.",
      fallbackNotice: null,
      voicesReadyCount: 0,
      voicesTargetCount: fallbackTarget,
      voiceCountText: "Compiling voices: 0 ready",
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount,
      broadcastBeatNumber: 1,
      broadcastBeatId: "idle",
      broadcastBeatLabel: "Standby",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  const effectiveHostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const isQuick = episode.length === "quick";
  const ready = isQuick
    ? compilerSnapshot.completedTurns
    : compilerSnapshot.openingBatchReadyCount;
  const target = isQuick
    ? compilerSnapshot.totalTurns
    : compilerSnapshot.openingBatchTotalCount;
  const voiceCountText = isQuick
    ? `Compiling voices: ${ready} of ${target} ready`
    : `Compiling opening voices: ${ready} of ${target} ready`;
  const fallbackNotice = compilerSnapshot.providerFallbackActivated
    ? "An alternate hosted Kuromate voice option is active for reliability."
    : null;

  if (compilerSnapshot.isSamplePreview || compilerSnapshot.hasStartedPodcast) {
    return {
      stage: "studio_active",
      showLoadingPanel: false,
      showFullStudio: true,
      panelTitle: "Preparing your conversation",
      stepNumber: 4,
      stepHeading: "Ready to begin",
      statusText: "Studio active",
      fallbackNotice,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount: effectiveHostCount,
      broadcastBeatNumber: 5,
      broadcastBeatId: "ready_to_broadcast",
      broadcastBeatLabel: "Broadcast active",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  if (compilerSnapshot.isConfigBlocked) {
    return {
      stage: "failed_blocking",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 3,
      stepHeading: "Live voice generation is not configured",
      statusText:
        "Live voice generation is not configured. Add a supported server-side TTS key, then retry.",
      fallbackNotice,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: false,
      canRetry: true,
      isConfigBlocked: true,
      hostCount: effectiveHostCount,
      broadcastBeatNumber: 3,
      broadcastBeatId: "recovery_hold",
      broadcastBeatLabel: "Configuration check paused",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  if (compilerSnapshot.compilationState === "failed-blocking") {
    return {
      stage: "failed_blocking",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 3,
      stepHeading: "Hosted voices unavailable",
      statusText:
        compilerSnapshot.failureMessage ??
        "Required audio could not be compiled. Check configuration or try again later.",
      fallbackNotice,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: false,
      canRetry: compilerSnapshot.hasRetryableFailure,
      isConfigBlocked: false,
      hostCount: effectiveHostCount,
      broadcastBeatNumber: 3,
      broadcastBeatId: "recovery_hold",
      broadcastBeatLabel: "Audio compilation blocked",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  if (compilerSnapshot.compilationState === "failed-retryable") {
    return {
      stage: "failed_retryable",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 3,
      stepHeading: "Audio compilation paused",
      statusText:
        compilerSnapshot.failureMessage ??
        "One or more turns failed to compile. Retry the failed turn(s) while keeping completed audio.",
      fallbackNotice,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: false,
      canRetry: true,
      isConfigBlocked: false,
      hostCount: effectiveHostCount,
      broadcastBeatNumber: 3,
      broadcastBeatId: "recovery_hold",
      broadcastBeatLabel: "Retry required before start",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  if (compilerSnapshot.canPlay) {
    return {
      stage: "ready_to_play",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 4,
      stepHeading: "Ready to begin",
      statusText: isQuick
        ? "All episode voices and downloadable WAV audio are ready."
        : "Opening 4 voices are ready. Remaining batches compile smoothly in the background.",
      fallbackNotice,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: true,
      canRetry: false,
      isConfigBlocked: false,
      hostCount: effectiveHostCount,
      broadcastBeatNumber: 5,
      broadcastBeatId: "ready_to_broadcast",
      broadcastBeatLabel: "On-air standby locked",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  if (compilerSnapshot.compilationState === "cancelled") {
    return {
      stage: "cancelled",
      showLoadingPanel: true,
      showFullStudio: false,
      panelTitle: "Preparing your conversation",
      stepNumber: 3,
      stepHeading: "Compilation cancelled",
      statusText: "Voice compilation stopped cleanly.",
      fallbackNotice,
      voicesReadyCount: ready,
      voicesTargetCount: target,
      voiceCountText,
      canStartPodcast: false,
      canRetry: false,
      isConfigBlocked: false,
      hostCount: effectiveHostCount,
      broadcastBeatNumber: 3,
      broadcastBeatId: "recovery_hold",
      broadcastBeatLabel: "Compilation stopped",
      isLongWaitEligible: false,
      canSkipIntroMotion: false,
    };
  }

  return {
    stage: isQuick ? "compiling_quick" : "compiling_opening",
    showLoadingPanel: true,
    showFullStudio: false,
    panelTitle: "Preparing your conversation",
    stepNumber: 3,
    stepHeading: isQuick ? "Compiling episode voices" : "Compiling opening voices",
    statusText: voiceCountText,
    fallbackNotice,
    voicesReadyCount: ready,
    voicesTargetCount: target,
    voiceCountText,
    canStartPodcast: false,
    canRetry: false,
    isConfigBlocked: false,
    hostCount: effectiveHostCount,
    broadcastBeatNumber: 3,
    broadcastBeatId: "mics_live",
    broadcastBeatLabel: ready > 0 ? "Microphones lighting up" : "Warming up host microphones",
    isLongWaitEligible: compilerSnapshot.providerFallbackActivated || ready > 0,
    canSkipIntroMotion: true,
  };
}

/**
 * Resolves broadcast preparation presentation without ever letting decorative motion skip
 * bypass audio readiness (`NO AUDIO, NO ADVANCE`).
 */
export function resolvePreparationDisplayState(
  view: BatchLoadingView,
  options: { skipIntroMotion: boolean },
): {
  skipIntroMotion: boolean;
  canStartPodcast: boolean;
  ambientHoldActive: boolean;
} {
  return {
    skipIntroMotion: options.skipIntroMotion,
    canStartPodcast: view.canStartPodcast,
    ambientHoldActive:
      !options.skipIntroMotion &&
      (view.stage === "generating_script" ||
        view.stage === "validating_script" ||
        view.stage === "compiling_quick" ||
        view.stage === "compiling_opening"),
  };
}

export interface WarmupSetupMilestones {
  phase: "power-on" | "props-set" | "cast-arriving" | "ready";
  lightsLevel: number;
  propsVisible: boolean;
  deskPopProgress: number;
  kuroPeeking: boolean;
  kuroPoppedIn: boolean;
  castArriving: boolean;
  castWalkProgress: number;
  showCompletionOverlay: boolean;
}

/**
 * Pure deterministic milestone progress mapping (`0..1`) derived strictly from real
 * script-generation and `EpisodeBatchCompiler` milestones (zero fake timers).
 */
export function computeHonestWarmupProgress(
  view: Pick<BatchLoadingView, "stage" | "voicesReadyCount" | "voicesTargetCount">,
): number {
  switch (view.stage) {
    case "generating_script":
      return 0.08;
    case "validating_script":
      return 0.24;
    case "compiling_quick":
    case "compiling_opening": {
      const target = Math.max(1, view.voicesTargetCount);
      const ready = Math.max(0, Math.min(target, view.voicesReadyCount));
      return Math.min(0.94, 0.32 + (ready / target) * 0.62);
    }
    case "ready_to_play":
    case "studio_active":
      return 1;
    case "failed_retryable":
    case "failed_blocking":
    case "cancelled": {
      if (view.voicesReadyCount > 0) {
        const target = Math.max(1, view.voicesTargetCount);
        const ready = Math.max(0, Math.min(target, view.voicesReadyCount));
        return Math.min(0.94, 0.32 + (ready / target) * 0.62);
      }
      return 0.16;
    }
    case "idle":
    default:
      return 0;
  }
}

/**
 * Maps honest milestone progress (`0..1`) into panoramic studio warm-up choreography.
 * Pure & deterministic — never reads clocks or timers.
 */
export function computeWarmupSetupMilestones(progress: number): WarmupSetupMilestones {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const lightsLevel = Math.min(1, p / 0.1);
  const propsVisible = p >= 0.1;
  const deskPopProgress = propsVisible ? Math.min(1, (p - 0.1) / 0.22) : 0;
  const kuroPeeking = p >= 0.05;
  const kuroPoppedIn = p >= 0.12;
  const castArriving = p >= 0.3;
  const castWalkProgress = castArriving ? Math.min(1, (p - 0.3) / 0.56) : 0;
  const showCompletionOverlay = p >= 1;

  const phase: WarmupSetupMilestones["phase"] = showCompletionOverlay
    ? "ready"
    : castArriving
      ? "cast-arriving"
      : propsVisible
        ? "props-set"
        : "power-on";

  return {
    phase,
    lightsLevel,
    propsVisible,
    deskPopProgress,
    kuroPeeking,
    kuroPoppedIn,
    castArriving,
    castWalkProgress,
    showCompletionOverlay,
  };
}
