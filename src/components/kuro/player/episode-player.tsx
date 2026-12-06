"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Episode, EpisodeLength, Tone } from "@contracts/episode.schema";
import type { EpisodeAudioQueueHookResult } from "@/hooks/use-episode-audio-queue";
import { getSegmentDurationMs } from "@/hooks/use-episode-playback";
import { useSampleSegmentClock } from "@/hooks/use-sample-segment-clock";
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
  queue,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  savedOffline = false,
  isSavingOffline = false,
  onSaveOffline,
  onRemoveOfflineCopy,
  getAudioWavBlob,
  onBack,
  onOpenEpisodes,
  onCreateAnother,
}: EpisodePlayerProps) {
  const { snapshot } = queue;

  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [sampleResetNonce, setSampleResetNonce] = useState(0);
  const [actionStatusMessage, setActionStatusMessage] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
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
  const lastSpeechKeyRef = useRef("");
  const mouthOpenByHostRef = useRef<Record<string, boolean>>({});
  const playerPerfGuardRef = useRef(createAdaptivePerfGuard(67));
  const speechContextRef = useRef<{
    hosts: typeof episode.hosts;
    activeSpeakerId: string;
    segmentId: string;
    captionText: string;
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

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    return () => {
      if (videoExportSavedTimerRef.current !== null) {
        window.clearTimeout(videoExportSavedTimerRef.current);
        videoExportSavedTimerRef.current = null;
      }
      videoExportAbortRef.current?.abort();
      videoExportAbortRef.current = null;
      exportCleanupsRef.current.forEach((cleanup) => cleanup());
      exportCleanupsRef.current = [];
    };
  }, []);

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
      const target = event.target as Node | null;
      if (
        target &&
        !actionsMenuRef.current?.contains(target) &&
        !actionsTriggerRef.current?.contains(target)
      ) {
        setIsActionsMenuOpen(false);
      }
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
        handlePrevious();
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        handleNext();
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
            name: resolveKuromateDisplayName(host, studioStyle.displayNames, idx),
          },
        ]),
      ),
    [episode.hosts, studioStyle.displayNames],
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

  const shouldDriveAudioEnergy =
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

  const isSpeechTimerRunning =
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
  ]);

  // Parent-owned bounded speech scheduler (15 Hz smooth / 10 Hz Sketchbook / 9 fps Pixel / 8 fps Clay),
  // halving on adaptive guard degradation and resetting immediately to rest when paused or hidden.
  useEffect(() => {
    if (!isSpeechTimerRunning) {
      lastSpeechKeyRef.current = "";
      mouthOpenByHostRef.current = {};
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
        const sample = computeRealAudioSpeechSample({
          captionText: ctx.captionText,
          captionProgress,
          audioEnergy: isHostSpeaking ? energy : 0,
          emotion: ctx.emotion,
          elapsedSec: quantizedSec,
          isSpeaking: isHostSpeaking,
          isPlaying: true,
          reducedMotion: ctx.reducedMotion,
          wasMouthOpen,
        });
        mouthOpenByHostRef.current[host.id] = isHostSpeaking ? Boolean(sample.mouthOpen) : false;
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

  return (
    <article aria-label={episode.title} className="mx-auto w-full md:max-w-[1120px]">
      <div className="grid grid-cols-1 items-start lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:items-stretch lg:gap-5">
        {/* 9:16 Immersive Portrait Broadcast Frame */}
        <div className="kuro-portrait-frame relative flex flex-col">
          {/* Depth Plane 4 Top Overlay HUD */}
          <div className="kuro-player-top-scrim absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 px-2 pt-[max(0.45rem,env(safe-area-inset-top))] pb-3 text-white">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="kuro-interactive inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/45 text-sm font-bold text-white backdrop-blur-xs hover:bg-black/65"
            >
              <span aria-hidden="true">←</span>
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-1.5 px-0.5">
              <span className="block min-w-0 flex-1 truncate whitespace-nowrap text-xs font-extrabold text-white drop-shadow-xs">
                {episode.title}
              </span>
              {snapshot.isSamplePreview || source === "sample" ? (
                <span className="hidden shrink-0 rounded-full border border-amber-300/45 bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-100 min-[315px]:inline-flex">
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
              className="kuro-interactive inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-black/45 px-2.5 text-[11px] font-bold text-white backdrop-blur-xs hover:bg-black/65 lg:hidden"
            >
              Transcript
            </button>

            <div className="relative shrink-0">
              <button
                ref={actionsTriggerRef}
                type="button"
                onClick={() => setIsActionsMenuOpen((open) => !open)}
                aria-label="Episode actions"
                aria-haspopup="menu"
                aria-expanded={isActionsMenuOpen}
                className="kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/15 bg-black/45 text-base font-extrabold text-white backdrop-blur-xs hover:bg-black/65"
              >
                <span aria-hidden="true">⋯</span>
              </button>

              {isActionsMenuOpen ? (
                <div
                  ref={actionsMenuRef}
                  role="menu"
                  aria-label="Episode actions"
                  className="absolute top-12 right-0 z-40 w-56 space-y-1 rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] p-1.5 text-[var(--kuro-studio-ink)] shadow-xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!snapshot.canDownloadAudio}
                    onClick={handleDownloadWavFromMenu}
                    className="kuro-interactive flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Download Audio (.wav)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadTranscriptFromMenu}
                    className="kuro-interactive flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
                  >
                    Download transcript (.txt)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={
                      snapshot.isSamplePreview ||
                      source === "sample" ||
                      !snapshot.canDownloadAudio ||
                      videoExportStatus === "exporting"
                    }
                    onClick={() => void handleExportVideo()}
                    className="kuro-interactive flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {videoExportStatus === "exporting"
                      ? `Exporting video (${videoExportPercent}%)`
                      : videoExportStatus === "saved"
                        ? "Download Video (Saved ✓)"
                        : "Download Video"}
                  </button>
                  {!snapshot.isSamplePreview && source !== "sample" && onSaveOffline ? (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={(!savedOffline && !snapshot.canDownloadAudio) || isSavingOffline}
                      onClick={() => void handleToggleOfflineSave()}
                      className="kuro-interactive flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {isSavingOffline
                        ? "Saving offline..."
                        : savedOffline
                          ? "Saved offline ✓ (remove)"
                          : "Save offline"}
                    </button>
                  ) : null}
                  {onOpenEpisodes ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsActionsMenuOpen(false);
                        onOpenEpisodes();
                      }}
                      className="kuro-interactive flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
                    >
                      Session episodes
                    </button>
                  ) : null}
                  {onCreateAnother ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsActionsMenuOpen(false);
                        onCreateAnother();
                      }}
                      className="kuro-interactive flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
                    >
                      Create another episode
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {actionStatusMessage ? (
            <p role="status" aria-live="polite" className="sr-only">
              {actionStatusMessage}
            </p>
          ) : null}

          {/* Depth Planes 1–3: Directed Broadcast Studio Stage */}
          <PodcastStage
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

          {/* Depth Plane 4: Conditional Recovery + 1–2 Line Subtitles + Compact Scrubber/Controls */}
          <div className="kuro-player-bottom-dock relative z-25 shrink-0 pt-2 pb-[max(0.55rem,env(safe-area-inset-bottom))]">
            {videoExportStatus === "exporting" ? (
              <div
                data-kuro-video-export-progress="mobile"
                className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/75 px-3 py-1.5 text-xs text-white backdrop-blur-xs lg:hidden"
              >
                <span className="kuro-tabular font-mono-kuro truncate">
                  Exporting 9:16 video… {videoExportPercent}%
                </span>
                <button
                  type="button"
                  onClick={handleCancelVideoExport}
                  className="kuro-interactive inline-flex min-h-11 shrink-0 items-center rounded-lg border border-white/20 px-2.5 text-xs font-bold text-white hover:bg-white/15"
                >
                  Cancel
                </button>
              </div>
            ) : null}

            <AudioStatusBar
              snapshot={snapshot}
              onResumeAutoplay={queue.play}
              onRetryFailedTurns={queue.retryFailedTurns}
              onBackToForm={onBack}
            />

            <CaptionPanel
              activeHost={resolvedActiveHost}
              currentSegment={currentSegment}
              activeCue={activeCue}
              status={snapshot.playbackStatus}
              onReplay={handleReplay}
            />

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

        {/* Desktop Theater Companion Rail (Transcript & Exports flush with 9:16 portrait height on lg+) */}
        <aside
          aria-label="Episode overview and turns"
          className="hidden min-w-0 lg:flex lg:h-[min(86dvh,780px)] lg:min-h-[460px] lg:flex-col lg:gap-3"
        >
          <div className="kuro-console p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono-kuro text-xs font-semibold capitalize text-[var(--kuro-studio-muted)]">
                {episode.tone} · {episode.length} · {episode.hosts.length} Kuromates ·{" "}
                {episode.segments.length} turns
              </p>
              {onOpenEpisodes ? (
                <button
                  type="button"
                  onClick={onOpenEpisodes}
                  className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3 py-1.5 text-xs font-bold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)]"
                >
                  Session episodes
                </button>
              ) : null}
            </div>

            <h1 className="font-display mt-1 text-xl font-extrabold leading-snug text-[var(--kuro-studio-ink)] break-words">
              {episode.title}
            </h1>
            <p className="mt-1.5 text-pretty-kuro text-xs leading-relaxed text-[var(--kuro-studio-muted)] break-words sm:text-sm">
              <span className="font-bold text-[var(--kuro-studio-ink)]">Topic:</span> {episode.topic}
            </p>
          </div>

          <div className="kuro-console flex min-h-0 flex-1 flex-col p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-extrabold text-[var(--kuro-studio-ink)]">
                Turn transcript
              </h2>
              <span className="font-mono-kuro text-xs font-semibold text-[var(--kuro-studio-muted)]">
                Turn {paddedTurn} / {paddedTotal}
              </span>
            </div>

            <ol className="kuro-studio-scroll mt-2.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1.5">
              {episode.segments.map((segment, index) => {
                const host = resolvedHostMap.get(segment.speakerId);
                const isActive = index === resolvedActiveSegmentIndex;
                const compiledSeg = snapshot.timeline[index];
                const canJumpToTurn =
                  !snapshot.isSamplePreview &&
                  snapshot.canScrub &&
                  compiledSeg !== undefined &&
                  compiledSeg.speechStartMs <= snapshot.playableRangeMs;

                return (
                  <li key={segment.id}>
                    {canJumpToTurn ? (
                      <button
                        type="button"
                        onClick={() => queue.seekToMs(compiledSeg.speechStartMs)}
                        className={`kuro-interactive min-h-11 w-full rounded-xl border px-3 py-2 text-left text-xs ${
                          isActive
                            ? "border-[var(--kuro-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                            : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)]"
                        }`}
                      >
                        <span className="font-mono-kuro mr-1.5 font-bold text-[var(--kuro-studio-accent-ink)]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="font-bold">{host?.name ?? segment.speakerId}:</span>{" "}
                        <span className="text-[var(--kuro-studio-muted)]">{segment.text}</span>
                      </button>
                    ) : (
                      <div
                        className={`rounded-xl border px-3 py-2 text-xs ${
                          isActive
                            ? "border-[var(--kuro-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                            : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/60 text-[var(--kuro-studio-muted)]"
                        }`}
                      >
                        <span className="font-mono-kuro mr-1.5 font-bold text-[var(--kuro-studio-ink)]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="font-bold text-[var(--kuro-studio-ink)]">
                          {host?.name ?? segment.speakerId}:
                        </span>{" "}
                        <span>{segment.text}</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="mt-3 shrink-0 space-y-2 border-t border-[var(--kuro-studio-border)] pt-3">
              {videoExportStatus === "exporting" ? (
                <div
                  data-kuro-video-export-progress="true"
                  className="flex items-center gap-2 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] px-3 py-1.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--kuro-studio-ink)]">
                      <span>{videoExportLabel}</span>
                      <span className="kuro-tabular font-mono-kuro">{videoExportPercent}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-[var(--kuro-studio-accent)] transition-[width] duration-150"
                        style={{ width: `${Math.max(4, videoExportPercent)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    data-kuro-video-export-cancel="true"
                    onClick={handleCancelVideoExport}
                    className="kuro-interactive min-h-11 shrink-0 rounded-lg border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3 text-xs font-bold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)]"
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

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!snapshot.canDownloadAudio}
                  onClick={() => {
                    const res = queue.downloadAudio();
                    if (res) {
                      setActionStatusMessage(`Audio downloaded (${res.filename})`);
                    }
                  }}
                  aria-label={
                    snapshot.canDownloadAudio
                      ? "Download Audio (.wav)"
                      : snapshot.isSamplePreview
                        ? "Download Audio disabled in Sample Preview"
                        : "Download Audio available after full episode compilation"
                  }
                  className="kuro-interactive min-h-11 w-full rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-3 py-2 text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]/60 hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:border-[var(--kuro-studio-border)] disabled:bg-[var(--kuro-studio-surface)] disabled:text-[var(--kuro-studio-muted)] disabled:opacity-55"
                >
                  Download Audio (.wav)
                </button>

                <button
                  type="button"
                  data-kuro-download-video="true"
                  disabled={
                    snapshot.isSamplePreview ||
                    source === "sample" ||
                    !snapshot.canDownloadAudio ||
                    videoExportStatus === "exporting"
                  }
                  onClick={() => void handleExportVideo()}
                  aria-label={
                    snapshot.isSamplePreview || source === "sample"
                      ? "Download Video disabled in Sample Preview"
                      : !snapshot.canDownloadAudio
                        ? "Download Video available after full episode compilation"
                        : "Download Video"
                  }
                  className="kuro-interactive min-h-11 w-full rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-3 py-2 text-xs font-extrabold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]/60 hover:bg-[var(--kuro-studio-surface-hi)] disabled:cursor-not-allowed disabled:border-[var(--kuro-studio-border)] disabled:bg-[var(--kuro-studio-surface)] disabled:text-[var(--kuro-studio-muted)] disabled:opacity-55"
                >
                  {videoExportStatus === "exporting"
                    ? `Exporting ${videoExportPercent}%`
                    : videoExportStatus === "saved"
                      ? "Saved ✓"
                      : "Download Video"}
                </button>
              </div>

              {!snapshot.isSamplePreview && source !== "sample" && onSaveOffline ? (
                <button
                  type="button"
                  data-kuro-player-save-offline="true"
                  disabled={(!savedOffline && !snapshot.canDownloadAudio) || isSavingOffline}
                  onClick={() => void handleToggleOfflineSave()}
                  aria-pressed={savedOffline}
                  className={`kuro-interactive min-h-11 w-full rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    savedOffline
                      ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/22"
                      : "border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]/60 hover:bg-[var(--kuro-studio-surface-hi)]"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {isSavingOffline
                    ? "Saving offline..."
                    : savedOffline
                      ? "Saved offline ✓"
                      : "Save offline"}
                </button>
              ) : null}

              {onCreateAnother ? (
                <button
                  type="button"
                  onClick={onCreateAnother}
                  className="kuro-interactive min-h-11 w-full rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-3 py-2 text-xs font-bold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)]"
                >
                  Create another episode
                </button>
              ) : null}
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
