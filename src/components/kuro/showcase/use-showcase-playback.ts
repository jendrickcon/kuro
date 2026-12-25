import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EpisodeAudioQueueHookResult } from "@/hooks/use-episode-audio-queue";
import type { Episode } from "@contracts/episode.schema";
import {
  DEFAULT_SHOWCASE_TIMING,
  MEET_KURO_DURATION_MS,
  MEET_KURO_EPISODE_ID,
  MEET_KURO_TIMELINE_URL,
  getShowcaseCaptionAtMs,
  resolveMeetKuroFrame,
} from "@/lib/experience/meet-kuro-showcase";
import {
  resolveMasterCaptionAtTime,
  type MeetKuroMasterTimeline,
} from "@/lib/showcase/master-timeline";
import { createShowcaseSfxEngine } from "@/lib/experience/showcase-sfx";

export type ShowcasePlaybackRate = 1 | 1.25 | 1.5;

function setVideoTime(el: HTMLVideoElement | null, seconds: number) {
  if (el) el.currentTime = seconds;
}

function setVideoProps(
  el: HTMLVideoElement | null,
  muted: boolean,
  playbackRate: ShowcasePlaybackRate,
) {
  if (!el) return;
  el.muted = muted;
  el.playbackRate = playbackRate;
}

/**
 * Owns playback for the built-in "Meet Kuro" showcase (`ep_sample_meet_kuro_v1`).
 * Uses the locked pre-rendered `/showcase/meet-kuro.mp4` `<video>` element as the authoritative clock
 * alongside `/showcase/meet-kuro-timeline.json` for toggleable CC captions & clickable transcript sync,
 * falling back cleanly to the live `<ShowcaseStage>` + JS clock if `<video>` ever fails to load.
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

  const [masterTimeline, setMasterTimeline] = useState<MeetKuroMasterTimeline | null>(null);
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
    let cancelled = false;
    fetch(MEET_KURO_TIMELINE_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MeetKuroMasterTimeline | null) => {
        if (cancelled || !data || !Array.isArray(data.beats) || !data.envelopes) return;
        setMasterTimeline(data);
        if (Number.isFinite(data.durationMs) && data.durationMs > 10_000) {
          setDurationMs(data.durationMs);
        }
      })
      .catch(() => {
        // Ignore; fallback timing constants stay active
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    sfxRef.current = createShowcaseSfxEngine();
    return () => {
      sfxRef.current?.dispose();
      sfxRef.current = null;
    };
  }, [enabled]);

  // Smooth 60fps rAF pump synced to `<video>.currentTime` (or fallback JS clock if video errors)
  useEffect(() => {
    if (!enabled) return;
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      const el = !videoError ? videoRef.current : null;
      if (el) {
        const nextMs = Math.max(0, Math.min(durationMs, el.currentTime * 1000));
        pausedAtRef.current = nextMs;
        setCurrentTimeMs(nextMs);
        if (el.ended && playingRef.current) {
          playingRef.current = false;
          setPlaying(false);
        }
      } else if (playingRef.current) {
        const nextMs = Math.min(durationMs, (performance.now() - originRef.current) * playbackRate);
        pausedAtRef.current = nextMs;
        setCurrentTimeMs(nextMs);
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

  useEffect(() => {
    setVideoProps(videoRef.current, muted, playbackRate);
  }, [muted, playbackRate, videoError]);

  const pause = useCallback(() => {
    const el = !videoError ? videoRef.current : null;
    if (el) {
      el.pause();
      pausedAtRef.current = el.currentTime * 1000;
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
      const el = !videoError ? videoRef.current : null;
      setVideoTime(el, clamped / 1000);
      setCurrentTimeMs(clamped);
    },
    [videoError, durationMs, playbackRate],
  );

  const play = useCallback(() => {
    const el = !videoError ? videoRef.current : null;
    if (pausedAtRef.current >= durationMs - 80) {
      pausedAtRef.current = 0;
      setVideoTime(el, 0);
      setCurrentTimeMs(0);
    }
    originRef.current = performance.now() - pausedAtRef.current / playbackRate;
    playingRef.current = true;
    setPlaying(true);

    if (el) {
      setVideoProps(el, muted, playbackRate);
      void el.play().catch(() => {
        setVideoProps(el, true, playbackRate);
        setMuted(true);
        void el.play().catch(() => {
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
      setVideoProps(videoRef.current, next, playbackRate);
      sfxRef.current?.setMuted(next);
      return next;
    });
  }, [playbackRate]);

  const cyclePlaybackRate = useCallback(() => {
    setPlaybackRateState((prev) => (prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 1));
  }, []);

  const handleVideoError = useCallback(() => {
    const pos = videoRef.current ? videoRef.current.currentTime * 1000 : pausedAtRef.current;
    pausedAtRef.current = pos;
    originRef.current = performance.now() - pos / playbackRate;
    setVideoError(true);
  }, [playbackRate]);

  const handleVideoLoadedMetadata = useCallback(
    (el: HTMLVideoElement) => {
      if (Number.isFinite(el.duration) && el.duration > 10) {
        setDurationMs(Math.round(el.duration * 1000));
      }
      setVideoProps(el, muted, playbackRate);
    },
    [muted, playbackRate],
  );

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
  const boundariesMs = useMemo(() => {
    const count = base?.timeline.length ?? 26;
    if (masterTimeline?.captions?.length) {
      // Align 26 EpisodeSchema turns onto audio-first non-overlapping master caption timestamps
      // (merging adjacent same-speaker pairs b4-1+b5-0, c1-0+c1-1, c5-1+c6-0)
      const capById = new Map(masterTimeline.captions.map((c) => [c.id, c]));
      const starts = [
        "a1-0", "a1-1", "a2-0", "a3-0", "a4-0",
        "b4-0", "b4-1", "b5-1",
        "c1-0", "c1-2",
        "c2-0", "c2-1", "c2b-0", "c2b-1",
        "c3-0", "c3-1", "c3-2",
        "c4-0", "c4-1", "c4-2",
        "c5-0", "c5-1", "c6-1", "c6-2",
        "d1-0", "d2-0",
      ].map((id, i) => {
        const c = capById.get(id);
        return c ? Math.round(c.start * 1000) : DEFAULT_SHOWCASE_TIMING.boundariesMs[i] ?? 0;
      });
      starts[0] = 0;
      for (let i = 1; i < starts.length; i++) {
        starts[i] = Math.max(starts[i], starts[i - 1] + 50);
      }
      return [...starts.slice(0, count), masterTimeline.durationMs];
    }
    return DEFAULT_SHOWCASE_TIMING.boundariesMs;
  }, [base, masterTimeline]);

  const timeline = useMemo(
    () =>
      base?.timeline.map((row, i) => {
        const a = boundariesMs[i] ?? 0;
        const b = boundariesMs[i + 1] ?? Math.max(a + 500, durationMs);
        return {
          ...row,
          startMs: a,
          speechStartMs: a,
          endMs: b,
          speechEndMs: b,
          speechDurationMs: Math.max(100, b - a),
          startSample: a * 24,
          speechStartSample: a * 24,
          endSample: b * 24,
          speechEndSample: b * 24,
        };
      }),
    [base, boundariesMs, durationMs],
  );

  if (!enabled || !base || !timeline) return null;

  const currentSec = currentTimeMs / 1000;
  const liveCap = masterTimeline ? resolveMasterCaptionAtTime(masterTimeline, currentSec) : null;
  const fallbackCap = getShowcaseCaptionAtMs(currentTimeMs);
  const caption = liveCap
    ? { t: liveCap.start, speaker: liveCap.speaker, text: liveCap.text }
    : masterTimeline
      ? null
      : fallbackCap;

  // Locate active EpisodeSchema turn index from exact audio-first boundaries
  let activeIndex = 0;
  for (let i = 0; i < timeline.length; i++) {
    if (currentTimeMs >= timeline[i].startMs) activeIndex = i;
  }

  const frame = resolveMeetKuroFrame(currentTimeMs, { boundariesMs });
  const turn = episode.segments[activeIndex] ?? episode.segments[0];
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
      activeSegmentIndex: activeIndex,
      activeSegment: turn,
      activeSpeakerId: turn.speakerId,
      activeHost: episode.hosts.find((h) => h.id === turn.speakerId)!,
      previousSegment: episode.segments[activeIndex - 1] ?? null,
      batches: base.batches.map((b) => ({
        ...b,
        startMs: timeline[Math.min(timeline.length - 1, b.turnStartNumber - 1)].startMs,
        endMs: timeline[Math.min(timeline.length - 1, b.turnEndNumber - 1)].endMs,
      })),
      isSpeaking: playing && Boolean(caption?.speaker),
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
    masterTimeline,
    playing,
    muted,
    playbackRate,
    videoError,
    videoRef,
    timing: { boundariesMs },
    queue,
    mute: toggleMute,
    cyclePlaybackRate,
    onVideoError: handleVideoError,
    onVideoLoadedMetadata: handleVideoLoadedMetadata,
    onVideoTimeUpdate: handleVideoTimeUpdate,
    onVideoEnded: handleVideoEnded,
  };
}
