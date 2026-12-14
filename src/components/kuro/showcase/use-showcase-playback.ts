import { useEffect, useMemo, useRef, useState } from "react";
import type { EpisodeAudioQueueHookResult } from "@/hooks/use-episode-audio-queue";
import type { Episode } from "@contracts/episode.schema";
import { DEFAULT_SHOWCASE_TIMING, MEET_KURO_AUDIO_CANDIDATES, MEET_KURO_EPISODE_ID, MEET_KURO_TIMING_URL,
  parseTiming, resolveMeetKuroFrame, type MeetKuroTimingManifest } from "@/lib/experience/meet-kuro-showcase";
import { createShowcaseSfxEngine } from "@/lib/experience/showcase-sfx";

function clock(wake: () => void) {
  const sfx = createShowcaseSfxEngine();
  let media: HTMLAudioElement | undefined;
  let analyser: AnalyserNode | undefined;
  const samples = new Float32Array(256);
  let origin = 0, pausedAt = 0, last = -1;
  let playing = false, muted = false, disposed = false;
  let timing: MeetKuroTimingManifest | undefined;
  const time = () => !playing ? pausedAt : media ? media.currentTime * 1000 : performance.now() - origin;
  const duration = () => resolveMeetKuroFrame(0,timing).totalDurationMs;
  function pause() {
    pausedAt = Math.min(duration(),time());
    playing = false;
    media?.pause();
    sfx.setMuted(true);
    wake();
  }
  function seek(t: number) {
    last = pausedAt = Math.min(duration(),Math.max(0,t));
    origin = performance.now()-pausedAt;
    if (media) media.currentTime = pausedAt/1000;
    wake();
  }
  function fallback() {
    if (disposed || !media) return;
    const pos = time();
    media.pause();
    media.removeAttribute("src");
    media = undefined;
    analyser = undefined;
    origin = performance.now() - pos;
  }
  function play() {
    if (disposed || playing) return;
    const audio = sfx.unlock();
    if (pausedAt >= duration()) seek(0);
    origin = performance.now()-pausedAt;
    playing = true;
    wake();
    sfx.setMuted(muted);
    if (media) {
      if (audio?.state === "running" && !analyser) {
        analyser = audio.createAnalyser();
        analyser.fftSize = samples.length;
        audio.createMediaElementSource(media).connect(analyser).connect(audio.destination);
      }
      media.currentTime = pausedAt/1000;
      void media.play().catch(() => { if (playing) fallback(); });
    }
  }
  async function start(signal: AbortSignal) {
    const assets = (process.env.NEXT_PUBLIC_SHOWCASE_FILES ?? "").split(",");
    const url = MEET_KURO_AUDIO_CANDIDATES.find(u=>assets.includes(u));
    if (url) {
      if (assets.includes(MEET_KURO_TIMING_URL)) {
        try {
          const response = await fetch(MEET_KURO_TIMING_URL,{signal});
          if (response.ok) timing = parseTiming(await response.json());
        } catch { /* Default timings remain usable offline. */ }
      }
      if (disposed) return;
      media = new Audio(url);
      media.muted = muted;
      media.onerror = fallback;
      media.onended = () => { pausedAt = duration(); playing = false; wake(); };
      media.onloadedmetadata = () => {
        if (media && Math.abs(media.duration*1000-duration())>300) fallback();
      };
    }
    if (!disposed) play();
  }
  function read(reduced: boolean) {
    const frame = resolveMeetKuroFrame(time(),timing);
    if (frame.time >= frame.totalDurationMs && playing) pause();
    if (playing && frame.time > last && frame.time-last < 250) {
      const span = frame.sceneProgress ? frame.sceneElapsed/frame.sceneProgress : 0;
      for (const [at,sound] of frame.beat.sounds ?? []) {
        const when = frame.time-frame.sceneElapsed + at * span;
        if ((span || !at) && last < when && frame.time >= when) sfx.play(sound,reduced);
      }
    }
    last = frame.time;
    let energy: number | undefined;
    if (analyser) {
      analyser.getFloatTimeDomainData(samples);
      energy = Math.min(1,Math.sqrt(samples.reduce((sum,n)=>sum+n*n,0)/samples.length)*7);
    }
    return {frame, energy, playing, muted, timing, voiced: Boolean(media)};
  }
  return { start, read, play, pause, seek, toggle: () => playing ? pause() : play(),
    mute() {
      muted = !muted;
      wake();
      if (media) media.muted = muted;
      sfx.setMuted(muted || !playing);
      if (!muted) sfx.unlock();
    },
    dispose() {
      disposed = true;
      pause();
      if (media) {
        media.onerror = media.onended = media.onloadedmetadata = null;
        media.removeAttribute("src");
        media.load();
      }
      sfx.dispose();
    } };
}

// Own playback only for the built-in demo. The retained sample compiler never starts a timer.
export function useShowcasePlayback(episode: Episode, original: EpisodeAudioQueueHookResult, reduced: boolean) {
  const enabled = episode.id === MEET_KURO_EPISODE_ID && original.snapshot?.source === "sample";
  const ref = useRef<ReturnType<typeof clock> | null>(null);
  const [view,setView] = useState<ReturnType<ReturnType<typeof clock>["read"]> | null>(null);
  const motion = useRef(reduced);
  useEffect(()=>{ motion.current = reduced; },[reduced]);
  useEffect(()=>{
    if (!enabled) return;
    let id = 0;
    const wake = () => {
      if (!id) id = requestAnimationFrame(tick);
    };
    const engine = clock(wake);
    ref.current = engine;
    const abort = new AbortController();
    function tick() {
      id = 0;
      const next = engine.read(motion.current);
      setView(prev => prev && !prev.playing && !next.playing && prev.frame.time === next.frame.time &&
        prev.muted === next.muted && prev.voiced === next.voiced ? prev : next);
      if (next.playing) wake();
    }
    void engine.start(abort.signal);
    wake();
    return () => {
      abort.abort();
      engine.dispose();
      cancelAnimationFrame(id);
      ref.current = null;
    };
  },[enabled, episode.id]);
  const base = original.snapshot;
  const timing = view?.timing ?? (enabled ? DEFAULT_SHOWCASE_TIMING : undefined);
  const timeline = useMemo(()=>!timing ? undefined : base?.timeline.map((row,i)=>{
    const a = timing.boundariesMs[i], b = timing.boundariesMs[i+1];
    return {...row,startMs:a,speechStartMs:a,endMs:b,speechEndMs:b,speechDurationMs:b-a,
      startSample:a*24,speechStartSample:a*24,endSample:b*24,speechEndSample:b*24};
  }),[base,timing]);
  if (!enabled || !base || !timeline || !view) return null;
  const {frame, playing} = view;
  const {index,time,totalDurationMs} = frame;
  const turn = episode.segments[index];
  const queue: EpisodeAudioQueueHookResult = {
    ...original,
    snapshot: {...base, isSamplePreview:false, canScrub:true, canDownloadAudio:false, timeline,
      elapsedMs:time, compiledDurationMs:totalDurationMs, playableRangeMs:totalDurationMs, fullDurationMs:totalDurationMs,
      activeSegmentIndex:index, activeSegment:turn, activeSpeakerId:turn.speakerId,
      activeHost:episode.hosts.find(h=>h.id===turn.speakerId)!, previousSegment:episode.segments[index-1] ?? null,
      batches:base.batches.map(b=>({...b,startMs:timeline[b.turnStartNumber-1].startMs,endMs:timeline[b.turnEndNumber-1].endMs})),
      isSpeaking:playing, playbackStatus:playing ? "playing" : time>=totalDurationMs ? "complete" : "paused" },
    play:()=>ref.current?.play(), pause:()=>ref.current?.pause(), togglePlayPause:()=>ref.current?.toggle(),
    seekToMs:t=>ref.current?.seek(t), replay:()=>{ ref.current?.seek(0); ref.current?.play(); },
    previous:()=>ref.current?.seek(time-10000), next:()=>ref.current?.seek(time+10000),
  };
  return {...view, queue, mute:()=>ref.current?.mute()};
}
