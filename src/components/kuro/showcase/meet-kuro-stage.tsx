"use client";

import type { RefObject } from "react";
import type { Episode } from "@contracts/episode.schema";
import {
  MEET_KURO_AUDIO_M4A_URL,
  type MeetKuroTimingManifest,
} from "@/lib/experience/meet-kuro-showcase";
import type { MeetKuroMasterTimeline } from "@/lib/showcase/master-timeline";
import { ShowcaseStage } from "@/components/kuro/showcase/ShowcaseStage";

export interface ShowcaseStageProps {
  currentTimeMs: number;
  timing?: MeetKuroTimingManifest;
  masterTimeline?: MeetKuroMasterTimeline | null;
  audioEnergy?: number;
  isPlaying: boolean;
  reducedMotion: boolean;
  muted?: boolean;
  playbackRate?: number;
  audioError?: boolean;
  audioRef?: RefObject<HTMLAudioElement | null>;
  caption?: { speaker: "" | "Maya" | "Leo" | "Sam" | "Kuro"; text: string } | null;
  onAudioError?: () => void;
  onAudioLoadedMetadata?: (el: HTMLAudioElement) => void;
  onAudioTimeUpdate?: (el: HTMLAudioElement) => void;
  onAudioEnded?: () => void;
}

/**
 * Full-bleed 9:16 Meet Kuro LIVE interactive showcase stage.
 * Driven by `/showcase/meet-kuro-audio.m4a` + `/showcase/meet-kuro-timeline.json`
 * (real Gemini 3.8 TTS + music + audible SFX/ambience + 20ms per-speaker RMS lip-sync).
 * Keeps `<ShowcaseStage />` live & interactive so voices, pacing, and music can be
 * tuned quickly before locking the final MP4 render!
 */
export function MeetKuroShowcaseStage({
  currentTimeMs,
  masterTimeline = null,
  reducedMotion,
  muted = false,
  audioRef,
  onAudioError,
  onAudioLoadedMetadata,
  onAudioTimeUpdate,
  onAudioEnded,
}: ShowcaseStageProps & { episode: Episode }) {
  const maxSec = masterTimeline?.durationSec ?? 120;
  const sec = Math.max(0, Math.min(maxSec, currentTimeMs / 1000));

  return (
    <div
      data-kuro-showcase-stage="true"
      data-showcase-renderer="live-stage-audio"
      data-time={sec.toFixed(2)}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0E0B09]"
    >
      <audio
        ref={audioRef}
        src={MEET_KURO_AUDIO_M4A_URL}
        preload="metadata"
        muted={muted}
        data-kuro-showcase-audio="true"
        onError={onAudioError}
        onLoadedMetadata={(ev) => onAudioLoadedMetadata?.(ev.currentTarget)}
        onTimeUpdate={(ev) => onAudioTimeUpdate?.(ev.currentTarget)}
        onEnded={onAudioEnded}
        className="hidden"
      />
      <div
        className="relative aspect-[9/16] max-h-full max-w-full overflow-hidden bg-[#15152E]"
        style={{ width: "min(100cqw, 56.25cqh)", height: "auto" }}
      >
        <ShowcaseStage
          t={sec}
          timeline={masterTimeline}
          reducedMotion={reducedMotion}
          showCaptionOverlay={false}
          use3DFluffyHero={!reducedMotion}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}
