"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  FileAudio,
  FileText,
  MoreHorizontal,
} from "lucide-react";
import type { Episode, EpisodeLength, Tone } from "@contracts/episode.schema";
import type { EpisodeAudioQueueHookResult } from "@/hooks/use-episode-audio-queue";
import { getSegmentDurationMs } from "@/hooks/use-episode-playback";
import { useSampleSegmentClock } from "@/hooks/use-sample-segment-clock";
import { useShowcasePlayback } from "@/components/kuro/showcase/use-showcase-playback";
import { MEET_KURO_MP4_URL } from "@/lib/experience/meet-kuro-showcase";
import { AudioStatusBar } from "@/components/kuro/player/audio-status-bar";
import { CaptionPanel } from "@/components/kuro/player/caption-panel";
import { PlaybackControls } from "@/components/kuro/player/playback-controls";
import { PodcastStage } from "@/components/kuro/player/podcast-stage";
import { TranscriptDrawer } from "@/components/kuro/player/transcript-drawer";
import {
  downloadEpisodeTranscriptFile,
  downloadEpisodeVideoFile,
} from "@/lib/experience/downloads";
import { exportEpisodeVideo } from "@/lib/experience/video-exporter";
import {
  EMPTY_AUDIO_ENVELOPE,
  computeSampleCadenceEnergy,
  computeWavAmplitudeEnvelope,
  sampleAudioEnvelopeAtMs,
  type AudioEnvelope,
} from "@/lib/experience/audio-envelope";
import {
  ART_STYLE_SPEECH_HZ,
  PLAYER_SPEECH_HZ,
  createAdaptivePerfGuard,
  quantizeArtStyleTime,
} from "@/lib/experience/art-style-motion";
import { selectEditorialShot } from "@/lib/experience/editorial-shot-selector";
import {
  buildCompiledEpisodeManifest,
  resolveCompiledPlaybackFrame,
  resolveCompiledSubtitleCue,
} from "@/lib/experience/compiled-playback";
import {
  buildQuantizedSpeechSampleKey,
  computeRealAudioSpeechSample,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  formatStudioStyleSummary,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import {
  buildSubtitleCues,
  resolveActiveSubtitleCue,
  resolveSegmentTimingWindow,
} from "@/lib/experience/subtitle-cues";
import {
  computeTurnProgress,
  deriveVisualCueScrubberMarkers,
} from "@/lib/experience/visual-presentation";

export interface EpisodePlayerProps {
  episode: Episode;
  source: "generated" | "mock" | "sample";
  usedFallback?: boolean;
  queue: EpisodeAudioQueueHookResult;
  requestedOptions?: {
    tone: Tone;
    length: EpisodeLength;
    hostCount: 2 | 3;
  };
  studioStyle?: StudioStyleConfig;
  savedOffline?: boolean;
  isSavingOffline?: boolean;
  onSaveOffline?: () => Promise<{ ok: boolean; error?: string }> | void;
  onRemoveOfflineCopy?: () => Promise<{ ok: boolean; error?: string }> | void;
  getAudioWavBlob?: (batchIndex: number) => Blob | null;
  onBack: () => void;
  onOpenEpisodes?: () => void;
  onCreateAnother?: () => void;
}

/**
 * Screen 4 — Immersive 9:16 3D-layered Portrait Podcast Player with mobile full-viewport
 * layout, synchronized 1–2 line subtitle cues, accessible mobile Transcript drawer,
 * names-only cast labels, and desktop theater companion rail.
 */
export function EpisodePlayer({
  episode,
  source,
  queue: retainedQueue,
  requestedOptions,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  savedOffline = false,
  isSavingOffline = false,
  onSaveOffline,
  onRemoveOfflineCopy,
  getAudioWavBlob,
  onBack,
  onOpenEpisodes,
}: EpisodePlayerProps) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const showcase = useShowcasePlayback(episode, retainedQueue, prefersReducedMotion);
  const queue = showcase?.queue ?? retainedQueue;
  const { snapshot } = queue;
  const effectiveTone: Tone = episode.tone ?? requestedOptions?.tone ?? "casual";

  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [isPointerInsideStage, setIsPointerInsideStage] = useState(false);
  const [isPointerIdleHidden, setIsPointerIdleHidden] = useState(false);
  const [isControlsFocusWithin, setIsControlsFocusWithin] = useState(false);
  const [mobileControlsVisible, setMobileControlsVisible] = useState(true);
  const [isTouchStage, setIsTouchStage] = useState(false);
  const [sampleResetNonce, setSampleResetNonce] = useState(0);
  const [actionStatusMessage, setActionStatusMessage] = useState<string | null>(null);
  const [perfDegraded, setPerfDegraded] = useState(false);
  const [videoExportStatus, setVideoExportStatus] = useState<
    "idle" | "exporting" | "saved" | "error"
  >("idle");
  const [videoExportPercent, setVideoExportPercent] = useState(0);
  const [videoExportLabel, setVideoExportLabel] = useState("Exporting MP4 video…");
  const [videoExportError, setVideoExportError] = useState<string | null>(null);
  const [speechScheduleState, setSpeechScheduleState] = useState<{
    segmentId: string;
    quantizedSec: number;
    frameKey: string;
    byHostId: Record<string, SpeechFrameSample>;
  } | null>(null);

  const stageRef = useRef<HTMLElement | null>(null);
  const smoothedEnergyRef = useRef(0);
  const prevEnergyByHostRef = useRef<Record<string, number>>({});
  const lastSpeechKeyRef = useRef("");
  const mouthOpenByHostRef = useRef<Record<string, boolean>>({});
  const playerPerfGuardRef = useRef(createAdaptivePerfGuard(67));
  const speechContextRef = useRef<{
    hosts: typeof episode.hosts;
    activeSpeakerId: string;
    segmentId: string;
    captionText: string;
    tone: Tone;
    emotion: "neutral" | "curious" | "explaining" | "reacting";
    durationMs: number;
    baseIntraMs: number;
    baseElapsedMs: number;
    anchorTimeMs: number;
    isAudioSpeaking: boolean;
    artStyle: typeof studioStyle.artStyle;
    reducedMotion: boolean;
  } | null>(null);
  const envelopeRef = useRef<{ key: string; startOffsetMs: number; envelope: AudioEnvelope }>({
    key: "",
    startOffsetMs: 0,
    envelope: EMPTY_AUDIO_ENVELOPE,
  });
  const playbackAnchorRef = useRef<{
    anchorTimeMs: number;
    baseElapsedMs: number;
    baseSampleIntraMs: number;
  }>({
    anchorTimeMs: 0,
    baseElapsedMs: 0,
    baseSampleIntraMs: 0,
  });
  const transcriptTriggerRef = useRef<HTMLButtonElement | null>(null);
  const actionsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);
  const exportCleanupsRef = useRef<Array<() => void>>([]);
  const videoExportAbortRef = useRef<AbortController | null>(null);
  const videoExportSavedTimerRef = useRef<number | null>(null);
  const desktopControlsIdleTimerRef = useRef<number | null>(null);
  const mobileControlsHideTimerRef = useRef<number | null>(null);
  const lastStagePointerTypeRef = useRef<string>("mouse");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const hoverMq = window.matchMedia("(hover: hover)");
    const syncHover = () => setIsTouchStage(!hoverMq.matches);
    syncHover();
    hoverMq.addEventListener("change", syncHover);
    return () => {
      mq.removeEventListener("change", sync);
      hoverMq.removeEventListener("change", syncHover);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (videoExportSavedTimerRef.current !== null) {
        window.clearTimeout(videoExportSavedTimerRef.current);
        videoExportSavedTimerRef.current = null;
      }
      if (desktopControlsIdleTimerRef.current !== null) {
        window.clearTimeout(desktopControlsIdleTimerRef.current);
        desktopControlsIdleTimerRef.current = null;
      }
      if (mobileControlsHideTimerRef.current !== null) {
        window.clearTimeout(mobileControlsHideTimerRef.current);
        mobileControlsHideTimerRef.current = null;
      }
      videoExportAbortRef.current?.abort();
      videoExportAbortRef.current = null;
      exportCleanupsRef.current.forEach((cleanup) => cleanup());
      exportCleanupsRef.current = [];
    };
  }, []);

  const clearControlsTimers = useCallback(() => {
    if (desktopControlsIdleTimerRef.current !== null) {
      window.clearTimeout(desktopControlsIdleTimerRef.current);
      desktopControlsIdleTimerRef.current = null;
    }
    if (mobileControlsHideTimerRef.current !== null) {
      window.clearTimeout(mobileControlsHideTimerRef.current);
      mobileControlsHideTimerRef.current = null;
    }
  }, []);

  const scheduleDesktopIdleHide = useCallback(() => {
    if (desktopControlsIdleTimerRef.current !== null) {
      window.clearTimeout(desktopControlsIdleTimerRef.current);
    }
    desktopControlsIdleTimerRef.current = window.setTimeout(() => {
      desktopControlsIdleTimerRef.current = null;
      setIsPointerIdleHidden(true);
    }, 2500);
  }, []);

  const scheduleMobileAutoHide = useCallback(() => {
    if (mobileControlsHideTimerRef.current !== null) {
      window.clearTimeout(mobileControlsHideTimerRef.current);
    }
    mobileControlsHideTimerRef.current = window.setTimeout(() => {
      mobileControlsHideTimerRef.current = null;
      setMobileControlsVisible(false);
    }, 3000);
  }, []);

  const isPlayingNow = snapshot?.playbackStatus === "playing";
  useEffect(() => {
    if (!isPlayingNow) {
      clearControlsTimers();
      const raf = window.requestAnimationFrame(() => {
        setIsPointerIdleHidden(false);
        setMobileControlsVisible(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    if (isPointerInsideStage) {
      scheduleDesktopIdleHide();
    }
    scheduleMobileAutoHide();
    return clearControlsTimers;
  }, [isPlayingNow, isPointerInsideStage, clearControlsTimers, scheduleDesktopIdleHide, scheduleMobileAutoHide]);

  const handleTogglePlayPause = useCallback(() => {
    if (snapshot?.playbackStatus === "complete") {
      setSampleResetNonce((n) => n + 1);
    }
    queue.togglePlayPause();
  }, [queue, snapshot?.playbackStatus]);

  const handlePrevious = useCallback(() => {
    setSampleResetNonce((n) => n + 1);
    queue.previous();
  }, [queue]);

  const handleNext = useCallback(() => {
    setSampleResetNonce((n) => n + 1);
    queue.next();
  }, [queue]);

  const handleReplay = useCallback(() => {
    setSampleResetNonce((n) => n + 1);
    queue.replay();
  }, [queue]);

  useEffect(() => {
    if (!isActionsMenuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (target && target.closest('[data-player-actions-root="true"]')) return;
      setIsActionsMenuOpen(false);
    }

    function handleMenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsActionsMenuOpen(false);
        actionsTriggerRef.current?.focus();
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleMenuKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleMenuKeyDown);
    };
  }, [isActionsMenuOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!snapshot || !snapshot.hasStartedPodcast || isTranscriptOpen || isActionsMenuOpen) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName.toLowerCase();
        if (
          tag === "input" ||
          tag === "textarea" ||
          tag === "select" ||
          tag === "button" ||
          tag === "a" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (event.code === "Space" && snapshot.canPlay) {
        event.preventDefault();
        handleTogglePlayPause();
      } else if (event.code === "ArrowLeft") {
        event.preventDefault();
        if (!snapshot.isSamplePreview && snapshot.canScrub) {
          queue.seekToMs(Math.max(0, snapshot.elapsedMs - 10_000));
        } else {
          handlePrevious();
        }
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        if (!snapshot.isSamplePreview && snapshot.canScrub) {
          queue.seekToMs(Math.min(snapshot.compiledDurationMs, snapshot.elapsedMs + 10_000));
        } else {
          handleNext();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    handleNext,
    handlePrevious,
    handleTogglePlayPause,
    isActionsMenuOpen,
    isTranscriptOpen,
    queue,
    snapshot,
  ]);

  const episodeSegmentLookup = useMemo(() => {
    const segmentById = new Map(episode.segments.map((seg) => [seg.id, seg]));
    const indexById = new Map(episode.segments.map((seg, index) => [seg.id, index]));
    return { segmentById, indexById };
  }, [episode.segments]);

  const compiledManifest = useMemo(() => {
    if (!snapshot || snapshot.isSamplePreview || snapshot.timeline.length === 0) {
      return null;
    }
    return buildCompiledEpisodeManifest({
      episode,
      batches: snapshot.batches,
      timeline: snapshot.timeline,
      totalBatches: snapshot.totalBatches,
    });
  }, [episode, snapshot]);

  const compiledFrame = useMemo(() => {
    if (!snapshot || snapshot.isSamplePreview || !compiledManifest) {
      return null;
    }
    return resolveCompiledPlaybackFrame(compiledManifest, snapshot.elapsedMs);
  }, [compiledManifest, snapshot]);

  const resolvedActiveSegmentIndex = useMemo(() => {
    if (compiledFrame) {
      return (
        episodeSegmentLookup.indexById.get(compiledFrame.segmentId) ??
        snapshot?.activeSegmentIndex ??
        0
      );
    }
    return snapshot?.activeSegmentIndex ?? 0;
  }, [compiledFrame, episodeSegmentLookup.indexById, snapshot?.activeSegmentIndex]);

  const currentSegment =
    (compiledFrame ? episodeSegmentLookup.segmentById.get(compiledFrame.segmentId) : undefined) ??
    snapshot?.activeSegment ??
    episode.segments[0];
  const sampleSegmentDurationMs = currentSegment ? getSegmentDurationMs(currentSegment) : 3000;
  const sampleSegmentKey = `${episode.id}:${resolvedActiveSegmentIndex}:${sampleResetNonce}`;

  const sampleIntraElapsedMs = useSampleSegmentClock({
    enabled: Boolean(snapshot?.hasStartedPodcast && snapshot?.isSamplePreview),
    playbackStatus: snapshot?.playbackStatus ?? "idle",
    segmentKey: sampleSegmentKey,
    segmentDurationMs: sampleSegmentDurationMs,
  });

  const timingWindow = useMemo(() => {
    if (!currentSegment || !snapshot) {
      return { intraElapsedMs: 0, durationMs: 3000 };
    }
    return resolveSegmentTimingWindow({
      segment: currentSegment,
      activeSegmentIndex: resolvedActiveSegmentIndex,
      isSamplePreview: snapshot.isSamplePreview,
      elapsedMs: snapshot.elapsedMs,
      timeline: snapshot.timeline,
      sampleIntraElapsedMs,
    });
  }, [currentSegment, resolvedActiveSegmentIndex, sampleIntraElapsedMs, snapshot]);

  const cues = useMemo(() => {
    if (!currentSegment || compiledFrame) return [];
    return buildSubtitleCues(currentSegment.text, timingWindow.durationMs);
  }, [compiledFrame, currentSegment, timingWindow.durationMs]);

  const activeCue = useMemo(() => {
    if (compiledManifest && compiledFrame) {
      return resolveCompiledSubtitleCue(compiledManifest, compiledFrame);
    }
    return resolveActiveSubtitleCue(cues, timingWindow.intraElapsedMs);
  }, [compiledFrame, compiledManifest, cues, timingWindow.intraElapsedMs]);

  const resolvedHostMap = useMemo(
    () =>
      new Map(
        episode.hosts.map((host, idx) => [
          host.id,
          {
            ...host,
            name: resolveKuromateDisplayName(host, source === "sample" ? undefined : studioStyle.displayNames, idx),
          },
        ]),
      ),
    [episode.hosts, source, studioStyle.displayNames],
  );

  const resolvedActiveHost = useMemo(() => {
    const targetId = snapshot?.activeHost?.id ?? currentSegment?.speakerId;
    if (!targetId) return snapshot?.activeHost;
    return resolvedHostMap.get(targetId) ?? snapshot?.activeHost;
  }, [currentSegment?.speakerId, resolvedHostMap, snapshot?.activeHost]);

  const activeBatchIndex = snapshot?.activeBatchIndex ?? 0;
  const activeBatchStartMs = snapshot?.canDownloadAudio
    ? 0
    : (snapshot?.batches[activeBatchIndex]?.startMs ?? 0);
  const activeWavBlob = snapshot?.isSamplePreview ? null : (getAudioWavBlob?.(activeBatchIndex) ?? null);
  const wavCacheKey = activeWavBlob
    ? `${episode.id}:${snapshot?.canDownloadAudio ? "full" : activeBatchIndex}:${activeWavBlob.size}`
    : "";

  // Extract PCM WAV loudness envelope once per compiled blob without blocking UI.
  useEffect(() => {
    if (!activeWavBlob || !wavCacheKey) {
      envelopeRef.current = { key: "", startOffsetMs: 0, envelope: EMPTY_AUDIO_ENVELOPE };
      return;
    }
    if (envelopeRef.current.key === wavCacheKey) {
      envelopeRef.current.startOffsetMs = activeBatchStartMs;
      return;
    }

    let cancelled = false;
    activeWavBlob
      .arrayBuffer()
      .then((buf) => {
        if (cancelled) return;
        envelopeRef.current = {
          key: wavCacheKey,
          startOffsetMs: activeBatchStartMs,
          envelope: computeWavAmplitudeEnvelope(buf, 20),
        };
      })
      .catch(() => {
        if (!cancelled) {
          envelopeRef.current = { key: wavCacheKey, startOffsetMs: 0, envelope: EMPTY_AUDIO_ENVELOPE };
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeBatchStartMs, activeWavBlob, wavCacheKey]);

  const snapshotElapsedMs = snapshot?.elapsedMs ?? 0;
  useEffect(() => {
    playbackAnchorRef.current = {
      anchorTimeMs: typeof performance !== "undefined" ? performance.now() : Date.now(),
      baseElapsedMs: snapshotElapsedMs,
      baseSampleIntraMs: sampleIntraElapsedMs,
    };
  }, [sampleIntraElapsedMs, snapshotElapsedMs]);

  const shouldDriveAudioEnergy = !showcase &&
    Boolean(snapshot?.hasStartedPodcast) &&
    snapshot?.playbackStatus === "playing" &&
    !prefersReducedMotion &&
    !snapshot?.isBufferingAtBoundary;
  const isSampleMode = Boolean(snapshot?.isSamplePreview);
  const isCompiledPlaying = !isSampleMode && snapshot?.playbackStatus === "playing";
  const effectiveIsSpeaking =
    !isSampleMode && compiledFrame
      ? isCompiledPlaying && compiledFrame.isSpeaking
      : Boolean(snapshot?.isSpeaking);
  const effectiveIsInPadding =
    !isSampleMode && compiledFrame
      ? isCompiledPlaying && compiledFrame.isInPadding
      : Boolean(snapshot?.isInPadding);
  const isAudioSpeaking = effectiveIsSpeaking && !effectiveIsInPadding;

  // Zero-re-render rAF loop writing smoothed CSS `--kuro-audio-energy` directly on the stage node.
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!shouldDriveAudioEnergy) {
      smoothedEnergyRef.current = 0;
      stageEl?.style.setProperty("--kuro-audio-energy", "0");
      return;
    }

    let rafId = 0;
    const tick = () => {
      const targetEl = stageRef.current;
      if (targetEl) {
        const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
        const deltaMs = Math.max(0, nowMs - playbackAnchorRef.current.anchorTimeMs);
        let targetEnergy = 0;

        if (!isAudioSpeaking) {
          targetEnergy = 0;
        } else if (isSampleMode || envelopeRef.current.envelope.samples.length === 0) {
          const liveSampleMs = playbackAnchorRef.current.baseSampleIntraMs + deltaMs;
          targetEnergy = computeSampleCadenceEnergy(liveSampleMs, true);
        } else {
          const liveElapsedMs = playbackAnchorRef.current.baseElapsedMs + deltaMs;
          targetEnergy = sampleAudioEnvelopeAtMs(
            envelopeRef.current.envelope,
            Math.max(0, liveElapsedMs - envelopeRef.current.startOffsetMs),
          );
        }

        // Asymmetric attack/release smoothing keeps vowels responsive & silences crisp.
        const smoothing = targetEnergy > smoothedEnergyRef.current ? 0.58 : 0.36;
        const nextSmoothed =
          smoothedEnergyRef.current + (targetEnergy - smoothedEnergyRef.current) * smoothing;
        smoothedEnergyRef.current = nextSmoothed < 0.015 ? 0 : nextSmoothed;
        targetEl.style.setProperty("--kuro-audio-energy", smoothedEnergyRef.current.toFixed(3));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      smoothedEnergyRef.current = 0;
      stageEl?.style.setProperty("--kuro-audio-energy", "0");
    };
  }, [isAudioSpeaking, isSampleMode, shouldDriveAudioEnergy]);

  const isSpeechTimerRunning = !showcase &&
    Boolean(snapshot?.hasStartedPodcast) &&
    snapshot?.playbackStatus === "playing" &&
    !snapshot?.isBufferingAtBoundary &&
    !prefersReducedMotion;

  useEffect(() => {
    speechContextRef.current = currentSegment
      ? {
          hosts: episode.hosts,
          activeSpeakerId: snapshot?.activeSpeakerId ?? currentSegment.speakerId,
          segmentId: currentSegment.id,
          captionText: currentSegment.text,
          tone: effectiveTone,
          emotion: currentSegment.emotion,
          durationMs: Math.max(1, timingWindow.durationMs),
          baseIntraMs: timingWindow.intraElapsedMs,
          baseElapsedMs: snapshot?.elapsedMs ?? 0,
          anchorTimeMs: playbackAnchorRef.current.anchorTimeMs,
          isAudioSpeaking,
          artStyle: studioStyle.artStyle,
          reducedMotion: prefersReducedMotion,
        }
      : null;
  }, [
    episode.hosts,
    snapshot?.activeSpeakerId,
    snapshot?.elapsedMs,
    currentSegment,
    timingWindow.durationMs,
    timingWindow.intraElapsedMs,
    isAudioSpeaking,
    studioStyle.artStyle,
    prefersReducedMotion,
    effectiveTone,
  ]);

  // Parent-owned bounded speech scheduler (15 Hz smooth / 10 Hz Sketchbook / 9 fps Pixel / 8 fps Clay),
  // halving on adaptive guard degradation and resetting immediately to rest when paused or hidden.
  useEffect(() => {
    if (!isSpeechTimerRunning) {
      lastSpeechKeyRef.current = "";
      mouthOpenByHostRef.current = {};
      prevEnergyByHostRef.current = {};
      return;
    }

    const baseHz = PLAYER_SPEECH_HZ[studioStyle.artStyle] ?? ART_STYLE_SPEECH_HZ[studioStyle.artStyle] ?? 15;
    const effectiveHz = perfDegraded ? Math.max(4, Math.round(baseHz / 2)) : baseHz;
    const intervalMs = Math.max(58, Math.round(1000 / effectiveHz));
    playerPerfGuardRef.current.reset(intervalMs);

    let lastSampleAtMs = typeof performance !== "undefined" ? performance.now() : Date.now();

    const sampleNow = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const ctx = speechContextRef.current;
      if (!ctx) return;

      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      const tickDeltaMs = nowMs - lastSampleAtMs;
      lastSampleAtMs = nowMs;
      if (!playerPerfGuardRef.current.isDegraded() && tickDeltaMs > 0) {
        if (playerPerfGuardRef.current.recordSample(tickDeltaMs)) {
          setPerfDegraded(true);
        }
      }

      const deltaMs = Math.max(0, nowMs - ctx.anchorTimeMs);
      const liveElapsedSec = (ctx.baseElapsedMs + deltaMs) / 1000;
      const quantizedSec = quantizeArtStyleTime(liveElapsedSec, ctx.artStyle);
      const captionProgress = Math.max(0, Math.min(1, (ctx.baseIntraMs + deltaMs) / ctx.durationMs));
      const energy = ctx.isAudioSpeaking ? smoothedEnergyRef.current : 0;

      const byHostId: Record<string, SpeechFrameSample> = {};
      const keyParts: string[] = [ctx.segmentId, ctx.artStyle];
      for (const host of ctx.hosts) {
        const isHostSpeaking = ctx.isAudioSpeaking && host.id === ctx.activeSpeakerId;
        const wasMouthOpen = Boolean(mouthOpenByHostRef.current[host.id]);
        const hostEnergy = isHostSpeaking ? energy : 0;
        const prevEnergy = prevEnergyByHostRef.current[host.id];
        const sample = computeRealAudioSpeechSample({
          captionText: ctx.captionText,
          captionProgress,
          audioEnergy: hostEnergy,
          prevAudioEnergy: prevEnergy,
          tone: ctx.tone,
          emotion: ctx.emotion,
          elapsedSec: quantizedSec,
          isSpeaking: isHostSpeaking,
          isPlaying: true,
          reducedMotion: ctx.reducedMotion,
          wasMouthOpen,
        });
        mouthOpenByHostRef.current[host.id] = isHostSpeaking ? Boolean(sample.mouthOpen) : false;
        prevEnergyByHostRef.current[host.id] = hostEnergy;
        byHostId[host.id] = sample;
        keyParts.push(`${host.id}:${buildQuantizedSpeechSampleKey(sample, quantizedSec, ctx.artStyle)}`);
      }

      const nextKey = keyParts.join("|");
      if (nextKey === lastSpeechKeyRef.current) {
        return;
      }
      lastSpeechKeyRef.current = nextKey;
      setSpeechScheduleState({
        segmentId: ctx.segmentId,
        quantizedSec,
        frameKey: nextKey,
        byHostId,
      });
    };

    sampleNow();
    const timerId = window.setInterval(sampleNow, intervalMs);
    return () => {
      window.clearInterval(timerId);
    };
  }, [isSpeechTimerRunning, perfDegraded, studioStyle.artStyle]);

  const staticSpeechMap = useMemo(() => {
    const out: Record<string, SpeechFrameSample> = {};
    const seg = currentSegment;
    const isPlayingStatic =
      Boolean(snapshot?.hasStartedPodcast) &&
      snapshot?.playbackStatus === "playing" &&
      !snapshot?.isBufferingAtBoundary;
    const elapsedSec = quantizeArtStyleTime((snapshot?.elapsedMs ?? 0) / 1000, studioStyle.artStyle);
    const captionProgress =
      timingWindow.durationMs > 0
        ? Math.max(0, Math.min(1, timingWindow.intraElapsedMs / timingWindow.durationMs))
        : 0;
    for (const host of episode.hosts) {
      const speakingHere = isPlayingStatic && isAudioSpeaking && host.id === (snapshot?.activeSpeakerId ?? seg?.speakerId);
      out[host.id] = computeRealAudioSpeechSample({
        captionText: seg?.text ?? "",
        captionProgress,
        audioEnergy: speakingHere ? (prefersReducedMotion ? 0.65 : 0.45) : 0,
        tone: effectiveTone,
        emotion: seg?.emotion ?? "neutral",
        elapsedSec,
        isSpeaking: speakingHere,
        isPlaying: isPlayingStatic,
        reducedMotion: prefersReducedMotion,
      });
    }
    return out;
  }, [
    currentSegment,
    effectiveTone,
    episode.hosts,
    isAudioSpeaking,
    prefersReducedMotion,
    snapshot?.activeSpeakerId,
    snapshot?.elapsedMs,
    snapshot?.hasStartedPodcast,
    snapshot?.isBufferingAtBoundary,
    snapshot?.playbackStatus,
    studioStyle.artStyle,
    timingWindow.durationMs,
    timingWindow.intraElapsedMs,
  ]);

  const shotDecision = useMemo(() => {
    return selectEditorialShot({
      episode,
      activeSegmentIndex: resolvedActiveSegmentIndex,
      activeSegment: currentSegment,
      previousSegment: snapshot?.previousSegment ?? null,
      activeHost: resolvedActiveHost ?? snapshot?.activeHost ?? resolvedHostMap.get(currentSegment?.speakerId ?? ""),
      previousHost: snapshot?.previousHost,
      isSpeaking: effectiveIsSpeaking,
      isInPadding: effectiveIsInPadding,
      reactionHostId: compiledFrame?.reactionHostId ?? snapshot?.reactionHostId ?? null,
      playbackStatus: snapshot?.playbackStatus ?? "idle",
      isBufferingAtBoundary: snapshot?.isBufferingAtBoundary ?? false,
    });
  }, [
    compiledFrame?.reactionHostId,
    currentSegment,
    effectiveIsInPadding,
    effectiveIsSpeaking,
    episode,
    resolvedActiveHost,
    resolvedActiveSegmentIndex,
    resolvedHostMap,
    snapshot,
  ]);

  const visualCueMarkers = useMemo(() => {
    if (!snapshot || snapshot.timeline.length === 0) {
      return [];
    }
    return deriveVisualCueScrubberMarkers(
      snapshot.timeline.map((entry) => ({
        id: entry.segmentId,
        startMs: entry.startMs,
        endMs: entry.endMs,
        visualCue: episodeSegmentLookup.segmentById.get(entry.segmentId)?.visualCue,
      })),
      snapshot.compiledDurationMs,
    );
  }, [episodeSegmentLookup.segmentById, snapshot]);

  if (!snapshot || !snapshot.hasStartedPodcast || !currentSegment) {
    return null;
  }

  const turnProgress = prefersReducedMotion
    ? 1
    : computeTurnProgress(timingWindow.intraElapsedMs, timingWindow.durationMs);

  const canPrev = snapshot.isSamplePreview
    ? resolvedActiveSegmentIndex > 0
    : snapshot.canScrub && resolvedActiveSegmentIndex > 0;
  const maxSeekableIndex = snapshot.isSamplePreview
    ? snapshot.totalTurns - 1
    : snapshot.timeline.length - 1;
  const canNext = snapshot.isSamplePreview
    ? resolvedActiveSegmentIndex < snapshot.totalTurns - 1
    : snapshot.canScrub && resolvedActiveSegmentIndex < maxSeekableIndex;

  const displayElapsedMs = snapshot.isSamplePreview
    ? Math.min(
        snapshot.compiledDurationMs,
        (snapshot.timeline[resolvedActiveSegmentIndex]?.startMs ?? snapshot.elapsedMs) +
          timingWindow.intraElapsedMs,
      )
    : snapshot.elapsedMs;

  const paddedTurn = String(resolvedActiveSegmentIndex + 1).padStart(2, "0");
  const paddedTotal = String(snapshot.totalTurns).padStart(2, "0");

  function handleDownloadWavFromMenu() {
    const res = queue.downloadAudio();
    if (res) {
      setActionStatusMessage(`Audio downloaded (${res.filename})`);
    }
    setIsActionsMenuOpen(false);
  }

  function handleDownloadTranscriptFromMenu() {
    const res = downloadEpisodeTranscriptFile(episode);
    exportCleanupsRef.current.push(res.dispose);
    setActionStatusMessage(`Transcript downloaded (${res.filename})`);
    setIsActionsMenuOpen(false);
  }

  async function handleToggleOfflineSave() {
    if (snapshot?.isSamplePreview || source === "sample" || isSavingOffline) return;
    if (savedOffline) {
      const res = await onRemoveOfflineCopy?.();
      if (!res || res.ok) {
        setActionStatusMessage("Removed offline download.");
      } else if (res.error) {
        setActionStatusMessage(res.error);
      }
    } else {
      const res = await onSaveOffline?.();
      if (!res || res.ok) {
        setActionStatusMessage("Saved offline for no-Wi-Fi listening.");
      } else if (res.error) {
        setActionStatusMessage(res.error);
      }
    }
    setIsActionsMenuOpen(false);
  }

  function handleCancelVideoExport() {
    if (videoExportSavedTimerRef.current !== null) {
      window.clearTimeout(videoExportSavedTimerRef.current);
      videoExportSavedTimerRef.current = null;
    }
    videoExportAbortRef.current?.abort();
    videoExportAbortRef.current = null;
    setVideoExportStatus("idle");
    setVideoExportPercent(0);
    setActionStatusMessage("Video export cancelled.");
  }

  async function handleExportVideo() {
    if (showcase) {
      setIsActionsMenuOpen(false);
      const anchor = document.createElement("a");
      anchor.href = MEET_KURO_MP4_URL;
      anchor.download = "meet-kuro.mp4";
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if (videoExportSavedTimerRef.current !== null) {
        window.clearTimeout(videoExportSavedTimerRef.current);
      }
      setVideoExportStatus("saved");
      setVideoExportError(null);
      setActionStatusMessage("Video download started (meet-kuro.mp4)");
      videoExportSavedTimerRef.current = window.setTimeout(() => {
        videoExportSavedTimerRef.current = null;
        setVideoExportStatus((current) => (current === "saved" ? "idle" : current));
      }, 2400);
      return;
    }

    if (
      !snapshot ||
      snapshot.isSamplePreview ||
      source === "sample" ||
      !snapshot.canDownloadAudio ||
      videoExportStatus === "exporting"
    ) {
      return;
    }

    const wavBlob = getAudioWavBlob?.(0) ?? null;
    if (!wavBlob) {
      setVideoExportStatus("error");
      setVideoExportError("Audio is still finishing compilation. Try again in a moment.");
      return;
    }

    setIsActionsMenuOpen(false);
    if (snapshot.playbackStatus === "playing") {
      queue.pause();
    }

    if (videoExportSavedTimerRef.current !== null) {
      window.clearTimeout(videoExportSavedTimerRef.current);
      videoExportSavedTimerRef.current = null;
    }

    const controller = new AbortController();
    videoExportAbortRef.current = controller;
    setVideoExportStatus("exporting");
    setVideoExportPercent(0);
    setVideoExportLabel("Exporting MP4 video…");
    setVideoExportError(null);
    setActionStatusMessage("Exporting MP4 video…");

    try {
      const result = await exportEpisodeVideo({
        episode,
        manifest: compiledManifest,
        studioStyle,
        wavBlob,
        signal: controller.signal,
        onProgress: (pct) => setVideoExportPercent(pct),
        onStatus: (label) => {
          setVideoExportLabel(label);
          setActionStatusMessage(label);
        },
      });
      if (controller.signal.aborted) return;
      const dl = downloadEpisodeVideoFile(result.blob, result.filename);
      exportCleanupsRef.current.push(dl.dispose);
      setVideoExportStatus("saved");
      setVideoExportPercent(100);
      setActionStatusMessage(`Video saved (${result.filename})`);
      videoExportSavedTimerRef.current = window.setTimeout(() => {
        videoExportSavedTimerRef.current = null;
        setVideoExportStatus((current) => (current === "saved" ? "idle" : current));
      }, 2400);
    } catch (err) {
      if (
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError") ||
        controller.signal.aborted
      ) {
        setVideoExportStatus("idle");
        setVideoExportPercent(0);
        setActionStatusMessage("Video export cancelled.");
        return;
      }
      setVideoExportStatus("error");
      setVideoExportError(
        err instanceof Error ? err.message : "Could not export 9:16 video in this browser.",
      );
    } finally {
      if (videoExportAbortRef.current === controller) {
        videoExportAbortRef.current = null;
      }
    }
  }

  const isSample = snapshot.isSamplePreview || source === "sample";
  const canDownloadVideo = Boolean(showcase) || (!isSample && snapshot.canDownloadAudio);
  const styleSummaryLine = formatStudioStyleSummary(studioStyle);
  const canAutoHideControls =
    snapshot.playbackStatus === "playing" &&
    !snapshot.isBufferingAtBoundary &&
    !isActionsMenuOpen &&
    !isTranscriptOpen &&
    !isControlsFocusWithin;
  const showControlsOverlay = !canAutoHideControls
    ? true
    : isTouchStage
      ? mobileControlsVisible
      : isPointerInsideStage && !isPointerIdleHidden;

  return (
    <article
      aria-label={episode.title}
      className="fixed inset-0 z-40 h-dvh max-h-dvh w-full overflow-hidden overscroll-none bg-[#110F0D] lg:static lg:z-auto lg:mx-auto lg:h-auto lg:max-h-none lg:max-w-[1160px] lg:overflow-visible lg:bg-transparent"
    >
      <div
        data-kuro-player-split="true"
        className="h-full w-full lg:grid lg:h-[min(760px,calc(100dvh-104px))] lg:min-h-[540px] lg:grid-cols-[minmax(0,1fr)_390px] lg:items-stretch lg:overflow-hidden lg:rounded-3xl lg:border lg:border-[#FAF7F2]/10 lg:bg-[#181412] lg:shadow-[inset_0_1px_0_rgba(250,247,242,0.14),0_12px_32px_rgba(0,0,0,0.42)]"
      >
        {/* 9:16 Immersive Portrait Broadcast Frame inside Unified Dark Split Stage */}
        <div className="relative h-full max-h-dvh w-full overflow-hidden lg:flex lg:h-full lg:min-h-0 lg:items-center lg:justify-center lg:bg-[#110F0D] lg:p-4">
          <div
            data-kuro-player-watch-frame="true"
            data-kuro-controls-visible={showControlsOverlay ? "true" : "false"}
            onPointerEnter={(event) => {
              const pType = event.pointerType || "mouse";
              lastStagePointerTypeRef.current = pType;
              if (pType === "touch") {
                setIsTouchStage(true);
              } else {
                setIsTouchStage(false);
                setIsPointerInsideStage(true);
                setIsPointerIdleHidden(false);
                if (snapshot.playbackStatus === "playing") {
                  scheduleDesktopIdleHide();
                }
              }
            }}
            onPointerMove={(event) => {
              const pType = event.pointerType || "mouse";
              lastStagePointerTypeRef.current = pType;
              if (pType === "touch") {
                setIsTouchStage(true);
              } else {
                setIsTouchStage(false);
                setIsPointerInsideStage(true);
                if (isPointerIdleHidden) setIsPointerIdleHidden(false);
                if (snapshot.playbackStatus === "playing") {
                  scheduleDesktopIdleHide();
                }
              }
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== "touch") {
                setIsPointerInsideStage(false);
                if (desktopControlsIdleTimerRef.current !== null) {
                  window.clearTimeout(desktopControlsIdleTimerRef.current);
                  desktopControlsIdleTimerRef.current = null;
                }
              }
            }}
            onClick={(event) => {
              if (lastStagePointerTypeRef.current !== "touch" && !isTouchStage) return;
              const target = event.target as HTMLElement | null;
              if (target && target.closest("button, input, a, [role='menu'], [data-player-actions-root='true']")) {
                return;
              }
              setMobileControlsVisible((visible) => {
                const next = !visible;
                if (next && snapshot.playbackStatus === "playing") {
                  scheduleMobileAutoHide();
                }
                return next;
              });
            }}
            onFocusCapture={(event) => {
              const target = event.target as HTMLElement | null;
              let isKeyboardFocus = false;
              try {
                isKeyboardFocus = Boolean(target?.matches(":focus-visible"));
              } catch {
                isKeyboardFocus = false;
              }
              setIsControlsFocusWithin(isKeyboardFocus);
            }}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setIsControlsFocusWithin(false);
              }
            }}
            className="kuro-portrait-frame relative flex h-full max-h-dvh w-full flex-col overflow-hidden lg:h-full lg:w-auto lg:aspect-[9/16] lg:max-h-full lg:max-w-full lg:rounded-2xl lg:border lg:border-[#FAF7F2]/12"
          >
            {/* Depth Plane 4 Mobile Top Overlay HUD (auto-hides smoothly alongside playback controls) */}
            <div
              className={`kuro-player-top-scrim kuro-player-controls-overlay absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 px-2 pt-[max(0.45rem,env(safe-area-inset-top))] pb-3 text-white lg:hidden ${
                showControlsOverlay
                  ? "opacity-100 translate-y-0"
                  : prefersReducedMotion
                    ? "pointer-events-none opacity-0"
                    : "pointer-events-none opacity-0 -translate-y-1.5"
              }`}
            >
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="kuro-interactive inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/45 text-sm font-bold text-white backdrop-blur-xs hover:bg-black/65"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 flex-1 items-center gap-1.5 px-0.5">
                <span className="block min-w-0 flex-1 truncate whitespace-nowrap text-xs font-extrabold text-white drop-shadow-xs">
                  {episode.title}
                </span>
                {isSample ? (
                  <span className="hidden shrink-0 rounded-full border border-[#F5BE58]/55 bg-[#181411]/86 px-1.5 py-0.5 text-[10px] font-extrabold text-[#F5BE58] min-[315px]:inline-flex">
                    Sample
                  </span>
                ) : null}
              </div>

              <span className="font-mono-kuro hidden shrink-0 rounded-lg bg-black/40 px-1.5 py-1 text-[11px] font-bold text-white/90 min-[355px]:inline-flex">
                {paddedTurn}/{paddedTotal}
              </span>

              <button
                ref={transcriptTriggerRef}
                type="button"
                onClick={() => {
                  setIsActionsMenuOpen(false);
                  setIsTranscriptOpen(true);
                }}
                aria-expanded={isTranscriptOpen}
                className="kuro-interactive inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-white/18 bg-black/45 px-3 text-[11px] font-bold text-white backdrop-blur-xs hover:bg-black/65"
              >
                Transcript
              </button>

              <div className="relative shrink-0" data-player-actions-root="true">
                <button
                  type="button"
                  onClick={() => setIsActionsMenuOpen((open) => !open)}
                  aria-label="Episode actions"
                  aria-haspopup="menu"
                  aria-expanded={isActionsMenuOpen}
                  className="kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-xs hover:bg-black/65"
                >
                  <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                </button>

                {isActionsMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Episode actions"
                    className="absolute top-12 right-0 z-40 w-56 space-y-1 rounded-2xl border border-[#FAF7F2]/14 bg-[#1E1A17] p-1.5 text-[var(--kuro-studio-ink)] shadow-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!snapshot.canDownloadAudio}
                      onClick={handleDownloadWavFromMenu}
                      className="kuro-interactive flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <FileAudio aria-hidden="true" className="h-4 w-4 text-[#A89A8B]" />
                      <span>Download Audio (.wav)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleDownloadTranscriptFromMenu}
                      className="kuro-interactive flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
                    >
                      <FileText aria-hidden="true" className="h-4 w-4 text-[#A89A8B]" />
                      <span>Download transcript (.txt)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!canDownloadVideo || videoExportStatus === "exporting"}
                      onClick={() => void handleExportVideo()}
                      className="kuro-interactive flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Download aria-hidden="true" className="h-4 w-4 text-[#D94B2B]" />
                      <span>
                        {videoExportStatus === "exporting"
                          ? `Exporting video (${videoExportPercent}%)`
                          : videoExportStatus === "saved"
                            ? "Download Video (Saved ✓)"
                            : "Download Video"}
                      </span>
                    </button>
                    {!isSample && onSaveOffline ? (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={(!savedOffline && !snapshot.canDownloadAudio) || isSavingOffline}
                        onClick={() => void handleToggleOfflineSave()}
                        className="kuro-interactive flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {savedOffline ? (
                          <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Bookmark aria-hidden="true" className="h-4 w-4 shrink-0 text-[#A89A8B]" />
                        )}
                        <span>
                          {isSavingOffline
                            ? "Saving offline..."
                            : savedOffline
                              ? "Remove offline copy"
                              : "Save offline"}
                        </span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Desktop Quiet Top-Right Turn Counter Inside 9:16 Stage */}
            <div className="hidden lg:flex lg:items-center lg:gap-1.5 lg:absolute lg:top-3 lg:right-3 lg:z-30">
              {isSample ? (
                <span className="rounded-lg border border-[#F5BE58]/55 bg-[#181411]/86 px-2 py-1 text-[10.5px] font-bold text-[#F5BE58] backdrop-blur-xs">
                  Sample
                </span>
              ) : null}
              <span className="font-mono-kuro rounded-lg border border-[#FAF7F2]/12 bg-[#141210]/75 px-2.5 py-1 text-[11px] font-bold text-[#FAF7F2]/85 backdrop-blur-sm">
                {paddedTurn}/{paddedTotal}
              </span>
            </div>

            {actionStatusMessage ? (
              <p role="status" aria-live="polite" className="sr-only">
                {actionStatusMessage}
              </p>
            ) : null}

            {/* Depth Planes 1–3: Directed Broadcast Studio Stage */}
            {showcase && (
              <div className="absolute left-3 top-[max(3.5rem,env(safe-area-inset-top))] z-40 flex items-center gap-1.5 lg:top-3">
                <button
                  type="button"
                  aria-label={showcase.muted ? "Unmute showcase" : "Mute showcase"}
                  onClick={showcase.mute}
                  className="min-h-8 rounded-full border border-white/25 bg-black/82 px-2.5 text-[11px] font-bold text-white backdrop-blur-sm hover:bg-black/95 focus-visible:outline-2"
                >
                  {showcase.muted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  aria-pressed={captionsEnabled}
                  aria-label={captionsEnabled ? "Hide captions" : "Show captions"}
                  onClick={() => setCaptionsEnabled((v) => !v)}
                  className={`min-h-8 rounded-full border px-2.5 text-[11px] font-bold backdrop-blur-sm focus-visible:outline-2 ${
                    captionsEnabled
                      ? "border-[#FAF7F2]/40 bg-[#141210]/85 text-[#FAF7F2] shadow-sm"
                      : "border-white/20 bg-black/72 text-white/65"
                  }`}
                >
                  CC
                </button>
                <button
                  type="button"
                  aria-label={`Playback speed ${showcase.playbackRate}x`}
                  onClick={showcase.cyclePlaybackRate}
                  className="font-mono-kuro min-h-8 rounded-full border border-white/25 bg-black/82 px-2.5 text-[11px] font-bold text-white backdrop-blur-sm hover:bg-black/95 focus-visible:outline-2"
                >
                  {showcase.playbackRate}x
                </button>
              </div>
            )}
            <PodcastStage
              showcase={
                showcase
                  ? {
                      currentTimeMs: showcase.frame.time,
                      timing: showcase.timing,
                      masterTimeline: showcase.masterTimeline,
                      isPlaying: showcase.playing,
                      reducedMotion: prefersReducedMotion,
                      muted: showcase.muted,
                      playbackRate: showcase.playbackRate,
                      videoError: showcase.videoError,
                      videoRef: showcase.videoRef,
                      caption: showcase.caption,
                      onVideoError: showcase.onVideoError,
                      onVideoLoadedMetadata: showcase.onVideoLoadedMetadata,
                      onVideoTimeUpdate: showcase.onVideoTimeUpdate,
                      onVideoEnded: showcase.onVideoEnded,
                    }
                  : undefined
              }
              episode={episode}
              currentSegment={currentSegment}
              status={snapshot.playbackStatus}
              shotDecision={shotDecision}
              isSilentFallback={snapshot.isSamplePreview}
              isInPadding={effectiveIsInPadding}
              isPreparingAudio={snapshot.isBufferingAtBoundary}
              studioStyle={studioStyle}
              reducedMotion={prefersReducedMotion}
              stageRef={stageRef}
              speechByHostId={
                isSpeechTimerRunning &&
                speechScheduleState &&
                speechScheduleState.segmentId === currentSegment.id
                  ? speechScheduleState.byHostId
                  : staticSpeechMap
              }
              quantizedElapsedSec={
                isSpeechTimerRunning &&
                speechScheduleState &&
                speechScheduleState.segmentId === currentSegment.id
                  ? speechScheduleState.quantizedSec
                  : quantizeArtStyleTime(displayElapsedMs / 1000, studioStyle.artStyle)
              }
              pixelFrameKey={
                isSpeechTimerRunning &&
                speechScheduleState &&
                speechScheduleState.segmentId === currentSegment.id
                  ? speechScheduleState.frameKey
                  : `${currentSegment.id}|${snapshot.playbackStatus}|${prefersReducedMotion ? "rm" : "full"}`
              }
              turnProgress={turnProgress}
              disableTurbulence={perfDegraded}
              perfGuardState={perfDegraded ? "degraded" : "normal"}
            />

            {/* Compact Slim Top Export Pill tucked under top chrome (never covers hosts or captions) */}
            {videoExportStatus === "exporting" ? (
              <div
                data-kuro-video-export-progress="mobile"
                className="pointer-events-auto absolute top-[3.6rem] left-1/2 z-40 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/82 px-3 py-1 text-[11px] text-white shadow-lg backdrop-blur-sm lg:hidden"
              >
                <span className="kuro-tabular font-mono-kuro truncate">
                  Exporting 9:16… {videoExportPercent}%
                </span>
                <button
                  type="button"
                  onClick={handleCancelVideoExport}
                  aria-label="Cancel video export"
                  className="kuro-interactive inline-flex min-h-7 shrink-0 items-center rounded-full border border-white/22 px-2 text-[10.5px] font-bold text-white hover:bg-white/15"
                >
                  Cancel
                </button>
              </div>
            ) : null}

            {/* Depth Plane 4: Full-Bleed Gradient Scrim + Always-Visible Captions + Auto-Hiding Transport Controls */}
            <div
              data-kuro-player-scrim="true"
              className="kuro-player-bottom-dock absolute inset-x-0 bottom-0 z-30 pt-9 pb-[max(0.55rem,env(safe-area-inset-bottom))]"
            >
              <div
                data-kuro-player-captions-glide="true"
                className={`kuro-player-captions-glide ${
                  !showControlsOverlay && !prefersReducedMotion
                    ? "translate-y-[24px]"
                    : "translate-y-0"
                }`}
              >
                <AudioStatusBar
                  snapshot={snapshot}
                  onResumeAutoplay={queue.play}
                  onRetryFailedTurns={queue.retryFailedTurns}
                  onBackToForm={onBack}
                />

                {showcase ? (
                  captionsEnabled && showcase.caption ? (
                    <div
                      data-testid="showcase-player-caption"
                      className="mx-auto max-w-[38ch] px-3 pb-1 text-center text-[13.5px] leading-snug font-medium text-[#FAF7F2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
                    >
                      {showcase.caption.speaker ? (
                        <span
                          className="mr-1.5 font-display font-bold"
                          style={{
                            color:
                              showcase.caption.speaker === "Maya"
                                ? "#6CA2FF"
                                : showcase.caption.speaker === "Leo"
                                  ? "#F5B942"
                                  : showcase.caption.speaker === "Sam"
                                    ? "#5CD98E"
                                    : "#4FE3F0",
                          }}
                        >
                          {showcase.caption.speaker}:
                        </span>
                      ) : null}
                      <span>{showcase.caption.text}</span>
                    </div>
                  ) : null
                ) : (
                  <CaptionPanel
                    activeHost={resolvedActiveHost}
                    currentSegment={currentSegment}
                    activeCue={activeCue}
                    status={snapshot.playbackStatus}
                    onReplay={handleReplay}
                  />
                )}
              </div>

              <div
                data-kuro-player-controls-overlay="true"
                className={`kuro-player-controls-overlay ${
                  showControlsOverlay
                    ? "opacity-100 translate-y-0"
                    : prefersReducedMotion
                      ? "pointer-events-none opacity-0"
                      : "pointer-events-none opacity-0 translate-y-1.5"
                }`}
              >
                <PlaybackControls
                  status={snapshot.playbackStatus}
                  isSamplePreview={snapshot.isSamplePreview}
                  isBufferingAtBoundary={snapshot.isBufferingAtBoundary}
                  canPlay={snapshot.canPlay}
                  canScrub={snapshot.canScrub}
                  elapsedMs={displayElapsedMs}
                  compiledDurationMs={snapshot.compiledDurationMs}
                  fullDurationMs={snapshot.fullDurationMs}
                  currentSegmentIndex={resolvedActiveSegmentIndex}
                  totalSegments={snapshot.totalTurns}
                  canPrev={canPrev}
                  canNext={canNext}
                  visualCueMarkers={visualCueMarkers}
                  onTogglePlayPause={handleTogglePlayPause}
                  onPrevious={handlePrevious}
                  onNext={handleNext}
                  onSeekToMs={queue.seekToMs}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Flush 390px Desktop Right Rail: Header (<- Episodes + ...) + Synchronized Transcript + 2 Bottom Buttons */}
        <aside
          aria-label="Episode overview and turns"
          data-kuro-player-rail="true"
          className="hidden min-w-0 flex-col border-l border-[#FAF7F2]/10 bg-[#1E1A17] lg:flex lg:h-full lg:min-h-0"
        >
          {/* Rail Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#FAF7F2]/8 px-5 pt-4 pb-3.5">
            <div className="min-w-0">
              <button
                type="button"
                onClick={onOpenEpisodes ?? onBack}
                className="mb-1.5 inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[#A89A8B] transition-colors hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Episodes</span>
              </button>
              <h1 className="font-display text-[17px] leading-snug font-bold text-[#FAF7F2] break-words">
                {episode.title}
              </h1>
              <p className="mt-0.5 truncate text-xs text-[#9A8C7E]">
                {styleSummaryLine}
              </p>
            </div>

            <div className="relative shrink-0" data-player-actions-root="true">
              <button
                ref={actionsTriggerRef}
                type="button"
                onClick={() => setIsActionsMenuOpen((open) => !open)}
                aria-label="Episode actions"
                aria-haspopup="menu"
                aria-expanded={isActionsMenuOpen}
                className="kuro-interactive inline-flex h-10 w-10 min-h-10 min-w-10 items-center justify-center rounded-full border border-[#FAF7F2]/10 bg-[#141210] text-[#FAF7F2]/85 hover:border-[#FAF7F2]/24 hover:bg-[#26211D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B2B]"
              >
                <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
              </button>

              {isActionsMenuOpen ? (
                <div
                  ref={actionsMenuRef}
                  role="menu"
                  aria-label="Episode actions"
                  className="absolute top-12 right-0 z-50 w-56 space-y-1 rounded-xl border border-[#FAF7F2]/14 bg-[#1E1A17] p-1.5 text-[var(--kuro-studio-ink)] shadow-[0_18px_42px_rgba(0,0,0,0.65)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!snapshot.canDownloadAudio}
                    onClick={handleDownloadWavFromMenu}
                    className="kuro-interactive flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#FAF7F2] hover:bg-[#FAF7F2]/8 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <FileAudio aria-hidden="true" className="h-4 w-4 text-[#A89A8B]" />
                    <span>Download Audio (.wav)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadTranscriptFromMenu}
                    className="kuro-interactive flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#FAF7F2] hover:bg-[#FAF7F2]/8"
                  >
                    <FileText aria-hidden="true" className="h-4 w-4 shrink-0 text-[#A89A8B]" />
                    <span>Download transcript (.txt)</span>
                  </button>
                  {!isSample && onSaveOffline ? (
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={savedOffline}
                      data-kuro-player-save-offline="true"
                      disabled={(!savedOffline && !snapshot.canDownloadAudio) || isSavingOffline}
                      onClick={() => void handleToggleOfflineSave()}
                      className="kuro-interactive flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#FAF7F2] hover:bg-[#FAF7F2]/8 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {savedOffline ? (
                        <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Bookmark aria-hidden="true" className="h-4 w-4 shrink-0 text-[#A89A8B]" />
                      )}
                      <span>
                        {isSavingOffline
                          ? "Saving offline..."
                          : savedOffline
                            ? "Remove offline copy"
                            : "Save offline"}
                      </span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Synchronized Scrollable Transcript */}
          <ol className="kuro-studio-scroll mt-2.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 pb-3">
            {episode.segments.map((segment, index) => {
              const host = resolvedHostMap.get(segment.speakerId);
              const isActive = index === resolvedActiveSegmentIndex;
              const compiledSeg = snapshot.timeline[index];
              const canJumpToTurn =
                !snapshot.isSamplePreview &&
                snapshot.canScrub &&
                compiledSeg !== undefined &&
                compiledSeg.speechStartMs <= snapshot.playableRangeMs;

              const turnInner = (
                <>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span
                      className="font-display text-xs font-bold"
                      style={{ color: isActive ? host?.accentColor : "#D6C7B6" }}
                    >
                      {host?.name ?? segment.speakerId}
                    </span>
                    <span className="font-mono-kuro text-[10.5px] tabular-nums text-[#B6A89A]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <p
                    className={`text-[13px] leading-[1.48] ${
                      isActive ? "text-[#FAF7F2]" : "text-[#A89A8B]"
                    }`}
                  >
                    {segment.text}
                  </p>
                </>
              );

              return (
                <li key={segment.id}>
                  {canJumpToTurn ? (
                    <button
                      type="button"
                      onClick={() => queue.seekToMs(compiledSeg.speechStartMs)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B2B] ${
                        isActive
                          ? "border-[#FAF7F2]/14 bg-[#2A241F]"
                          : "border-transparent hover:bg-[#FAF7F2]/5"
                      }`}
                    >
                      {turnInner}
                    </button>
                  ) : (
                    <div
                      className={`rounded-xl border px-3 py-2.5 text-left ${
                        isActive
                          ? "border-[#FAF7F2]/14 bg-[#2A241F]"
                          : "border-transparent opacity-80"
                      }`}
                    >
                      {turnInner}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Clean Flush Bottom Action Bar: Download Audio (.wav) + Coral Download Video */}
          <div className="relative shrink-0 space-y-2 border-t border-[#FAF7F2]/8 bg-[#191512] p-4">
            {videoExportStatus === "exporting" ? (
              <div
                data-kuro-video-export-progress="true"
                className="absolute inset-x-4 bottom-[calc(100%+10px)] z-30 flex items-center gap-3 rounded-2xl border border-[#FAF7F2]/16 bg-[#141210]/95 px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.68)] backdrop-blur-md"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#FAF7F2]">
                    <span className="truncate">{videoExportLabel}</span>
                    <span className="kuro-tabular font-mono-kuro shrink-0">{videoExportPercent}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#D94B2B] transition-[width] duration-150"
                      style={{ width: `${Math.max(4, videoExportPercent)}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  data-kuro-video-export-cancel="true"
                  onClick={handleCancelVideoExport}
                  className="kuro-interactive min-h-9 shrink-0 rounded-full border border-[#FAF7F2]/16 bg-[#1E1A17] px-3 text-xs font-bold text-[#FAF7F2] hover:border-[#D94B2B]/60"
                >
                  Cancel
                </button>
              </div>
            ) : videoExportError ? (
              <p
                role="alert"
                className="rounded-xl border border-[var(--kuro-studio-danger-border)] bg-[var(--kuro-studio-danger-bg)] px-3 py-2 text-xs text-[var(--kuro-studio-danger-ink)]"
              >
                {videoExportError}
              </p>
            ) : null}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-kuro-player-download-audio="true"
                disabled={isSample || !snapshot.canDownloadAudio}
                onClick={handleDownloadWavFromMenu}
                aria-label={
                  isSample
                    ? "Download Audio unavailable in Sample Preview"
                    : !snapshot.canDownloadAudio
                      ? "Download Audio available after full episode compilation"
                      : "Download Audio (.wav)"
                }
                className="kuro-interactive kuro-hw-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17] px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-[#FAF7F2]/90 transition-colors hover:border-[#FAF7F2]/26 hover:bg-[#28221D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B2B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileAudio aria-hidden="true" className="h-4 w-4 shrink-0 text-[#A89A8B]" />
                <span>Download Audio</span>
              </button>

              <button
                type="button"
                data-kuro-download-video="true"
                disabled={!canDownloadVideo || videoExportStatus === "exporting"}
                onClick={() => void handleExportVideo()}
                aria-label={
                  !canDownloadVideo
                    ? isSample
                      ? "Download Video disabled in Sample Preview"
                      : "Download Video available after full episode compilation"
                    : showcase
                      ? "Download Meet Kuro video (MP4)"
                      : "Download Video"
                }
                className="kuro-interactive kuro-hw-cta kuro-hw-press inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#D94B2B] px-5 py-2 text-[13.5px] font-semibold text-[#FAF7F2] whitespace-nowrap transition-colors hover:bg-[#E25A3B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF7F2] disabled:cursor-not-allowed disabled:bg-[#2A2420] disabled:text-[#8D7E70]"
              >
                <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>
                  {videoExportStatus === "saved" ? "Video saved" : "Download Video"}
                </span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      <TranscriptDrawer
        isOpen={isTranscriptOpen}
        episode={episode}
        hostMap={resolvedHostMap}
        activeSegmentIndex={snapshot.activeSegmentIndex}
        isSamplePreview={snapshot.isSamplePreview}
        canScrub={snapshot.canScrub}
        playableRangeMs={snapshot.playableRangeMs}
        timeline={snapshot.timeline}
        canDownloadAudio={snapshot.canDownloadAudio}
        triggerRef={transcriptTriggerRef}
        onJumpToMs={queue.seekToMs}
        onDownloadAudio={queue.downloadAudio}
        onClose={() => setIsTranscriptOpen(false)}
      />
    </article>
  );
}
