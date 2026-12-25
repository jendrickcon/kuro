import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EpisodeAudioQueueHookResult } from "@/hooks/use-episode-audio-queue";
import type { Episode } from "@contracts/episode.schema";
import {
  DEFAULT_SHOWCASE_TIMING,
  MEET_KURO_DURATION_MS,
  MEET_KURO_EPISODE_ID,
  getShowcaseCaptionAtMs,
  resolveMeetKuroFrame,
} from "@/lib/experience/meet-kuro-showcase";
import { createShowcaseSfxEngine } from "@/lib/experience/showcase-sfx";

export type ShowcasePlaybackRate = 1 | 1.25 | 1.5;

function setVideoTime(el: HTMLVideoElement | null, seconds: number) {
  if (el) el.currentTime = seconds;
}

function setVideoAudioAndRate(
  el: HTMLVideoElement | null,
  muted: boolean,
  playbackRate: ShowcasePlaybackRate,
) {
  if (!el) return;
  el.muted = muted;
  el.playbackRate = playbackRate;
}

/**
 * Owns playback strictly for the built-in "Meet Kuro" showcase (`ep_sample_meet_kuro_v1`).
 * Uses the pre-rendered `public/showcase/meet-kuro.mp4` `<video>` as the authoritative clock,
 * with clean fallback to a silent JS clock + procedural SFX if `<video>` ever emits an error.
 */
export function useShowcasePlayback(
  episode: Episode,
  original: EpisodeAudioQueueHookResult,
  reduced: boolean,
) {
  const enabled = episode.id === MEET_KURO_EPISODE_ID && original.snapshot?.source === "sample";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sfxRef = useRef<ReturnType<typeof createShowcaseSfxEngine> | null>(null);
  const originRef = useRef(0);
  const pausedAtRef = useRef(0);
  const playingRef = useRef(false);
  const reducedRef = useRef(reduced);

  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(MEET_KURO_DURATION_MS);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState<ShowcasePlaybackRate>(1);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  useEffect(() => {
    if (!enabled) return;
    sfxRef.current = createShowcaseSfxEngine();
    return () => {
      sfxRef.current?.dispose();
      sfxRef.current = null;
    };
  }, [enabled]);

  // Keep fallback JS clock synchronized whenever `<video>` errors out
  useEffect(() => {
    if (!enabled) return;
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      const vid = !videoError ? videoRef.current : null;
      if (vid) {
        const nextMs = Math.max(0, Math.min(durationMs, vid.currentTime * 1000));
        setCurrentTimeMs(nextMs);
        if (vid.ended && playingRef.current) {
          playingRef.current = false;
          setPlaying(false);
        }
      } else if (playingRef.current) {
        const nextMs = Math.min(durationMs, (performance.now() - originRef.current) * playbackRate);
        setCurrentTimeMs(nextMs);
        pausedAtRef.current = nextMs;
        if (nextMs >= durationMs) {
          playingRef.current = false;
          setPlaying(false);
        }
      }
      if (playingRef.current) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (playing) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [enabled, playing, videoError, durationMs, playbackRate]);

  // Sync video element muted/rate when updated
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = muted;
    vid.playbackRate = playbackRate;
  }, [muted, playbackRate, videoError]);

  const pause = useCallback(() => {
    const vid = !videoError ? videoRef.current : null;
    if (vid) {
      vid.pause();
      pausedAtRef.current = vid.currentTime * 1000;
    } else {
      pausedAtRef.current = Math.min(
        durationMs,
        (performance.now() - originRef.current) * playbackRate,
      );
    }
    playingRef.current = false;
    setPlaying(false);
    setCurrentTimeMs(pausedAtRef.current);
  }, [videoError, durationMs, playbackRate]);

  const seekToMs = useCallback(
    (targetMs: number) => {
      const clamped = Math.max(0, Math.min(durationMs, targetMs));
      pausedAtRef.current = clamped;
      originRef.current = performance.now() - clamped / playbackRate;
      const vid = !videoError ? videoRef.current : null;
      setVideoTime(vid, clamped / 1000);
      setCurrentTimeMs(clamped);
    },
    [videoError, durationMs, playbackRate],
  );

  const play = useCallback(() => {
    const vid = !videoError ? videoRef.current : null;
    if (pausedAtRef.current >= durationMs - 80) {
      pausedAtRef.current = 0;
      setVideoTime(vid, 0);
      setCurrentTimeMs(0);
    }
    originRef.current = performance.now() - pausedAtRef.current / playbackRate;
    playingRef.current = true;
    setPlaying(true);

    if (vid) {
      setVideoAudioAndRate(vid, muted, playbackRate);
      void vid.play().catch(() => {
        // Fallback silently if browser autoplay blocks unmuted playback
        setVideoAudioAndRate(vid, true, playbackRate);
        setMuted(true);
        void vid.play().catch(() => {
          playingRef.current = false;
          setPlaying(false);
        });
      });
    } else if (!reducedRef.current) {
      sfxRef.current?.unlock();
    }
  }, [videoError, durationMs, muted, playbackRate]);

  const togglePlayPause = useCallback(() => {
    if (playingRef.current) pause();
    else play();
  }, [pause, play]);

  const replay = useCallback(() => {
    seekToMs(0);
    play();
  }, [seekToMs, play]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (videoRef.current) videoRef.current.muted = next;
      sfxRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const cyclePlaybackRate = useCallback(() => {
    setPlaybackRateState((prev) => (prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 1));
  }, []);

  const handleVideoError = useCallback(() => {
    const pos = videoRef.current ? videoRef.current.currentTime * 1000 : pausedAtRef.current;
    pausedAtRef.current = pos;
    originRef.current = performance.now() - pos / playbackRate;
    setVideoError(true);
  }, [playbackRate]);

  const handleVideoLoadedMetadata = useCallback((el: HTMLVideoElement) => {
    if (Number.isFinite(el.duration) && el.duration > 10) {
      setDurationMs(Math.round(el.duration * 1000));
    }
    el.muted = muted;
    el.playbackRate = playbackRate;
  }, [muted, playbackRate]);

  const handleVideoTimeUpdate = useCallback((el: HTMLVideoElement) => {
    if (!Number.isFinite(el.currentTime)) return;
    const ms = Math.max(0, el.currentTime * 1000);
    pausedAtRef.current = ms;
    setCurrentTimeMs(ms);
  }, []);

  const handleVideoEnded = useCallback(() => {
    pausedAtRef.current = durationMs;
    setCurrentTimeMs(durationMs);
    playingRef.current = false;
    setPlaying(false);
  }, [durationMs]);

  const base = original.snapshot;
  const timeline = useMemo(
    () =>
      base?.timeline.map((row, i) => {
        const a = DEFAULT_SHOWCASE_TIMING.boundariesMs[i];
        const b = DEFAULT_SHOWCASE_TIMING.boundariesMs[i + 1];
        return {
          ...row,
          startMs: a,
          speechStartMs: a,
          endMs: b,
          speechEndMs: b,
          speechDurationMs: b - a,
          startSample: a * 24,
          speechStartSample: a * 24,
          endSample: b * 24,
          speechEndSample: b * 24,
        };
      }),
    [base],
  );

  if (!enabled || !base || !timeline) return null;

  const frame = resolveMeetKuroFrame(currentTimeMs);
  const { index } = frame;
  const turn = episode.segments[index];
  const caption = getShowcaseCaptionAtMs(currentTimeMs);
  const totalMs = durationMs;

  const queue: EpisodeAudioQueueHookResult = {
    ...original,
    snapshot: {
      ...base,
      isSamplePreview: false,
      canScrub: true,
      canDownloadAudio: false,
      timeline,
      elapsedMs: currentTimeMs,
      compiledDurationMs: totalMs,
      playableRangeMs: totalMs,
      fullDurationMs: totalMs,
      activeSegmentIndex: index,
      activeSegment: turn,
      activeSpeakerId: turn.speakerId,
      activeHost: episode.hosts.find((h) => h.id === turn.speakerId)!,
      previousSegment: episode.segments[index - 1] ?? null,
      batches: base.batches.map((b) => ({
        ...b,
        startMs: timeline[Math.min(timeline.length - 1, b.turnStartNumber - 1)].startMs,
        endMs: timeline[Math.min(timeline.length - 1, b.turnEndNumber - 1)].endMs,
      })),
      isSpeaking: playing,
      playbackStatus: playing ? "playing" : currentTimeMs >= totalMs - 80 ? "complete" : "paused",
    },
    play,
    pause,
    togglePlayPause,
    seekToMs,
    replay,
    previous: () => seekToMs(currentTimeMs - 10000),
    next: () => seekToMs(currentTimeMs + 10000),
  };

  return {
    frame,
    caption,
    playing,
    muted,
    playbackRate,
    videoError,
    videoRef,
    timing: DEFAULT_SHOWCASE_TIMING,
    queue,
    mute: toggleMute,
    cyclePlaybackRate,
    onVideoError: handleVideoError,
    onVideoLoadedMetadata: handleVideoLoadedMetadata,
    onVideoTimeUpdate: handleVideoTimeUpdate,
    onVideoEnded: handleVideoEnded,
  };
}
