"use client";

import type { RefObject } from "react";
import type { Episode } from "@contracts/episode.schema";
import {
  MEET_KURO_MP4_URL,
  MEET_KURO_POSTER_URL,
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
  videoError?: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  caption?: { speaker: "" | "Maya" | "Leo" | "Sam" | "Kuro"; text: string } | null;
  onVideoError?: () => void;
  onVideoLoadedMetadata?: (el: HTMLVideoElement) => void;
  onVideoTimeUpdate?: (el: HTMLVideoElement) => void;
  onVideoEnded?: () => void;
}

/**
 * Full-bleed 9:16 Meet Kuro showcase stage.
 * Plays the locked pre-rendered H.264 + AAC `/showcase/meet-kuro.mp4` (`129.07s`, `540×960`, `30fps`)
 * with zero burned-in captions so Kuro's toggleable `CC` bar and Transcript rail drive exact seeking.
 * Falls back cleanly to the live `<ShowcaseStage />` renderer if `<video>` ever fails to load.
 */
export function MeetKuroShowcaseStage({
  currentTimeMs,
  masterTimeline = null,
  reducedMotion,
  muted = false,
  videoError = false,
  videoRef,
  onVideoError,
  onVideoLoadedMetadata,
  onVideoTimeUpdate,
  onVideoEnded,
}: ShowcaseStageProps & { episode: Episode }) {
  const maxSec = masterTimeline?.durationSec ?? 129.07;
  const sec = Math.max(0, Math.min(maxSec, currentTimeMs / 1000));

  return (
    <div
      data-kuro-showcase-stage="true"
      data-showcase-renderer={videoError ? "svg-fallback" : "video"}
      data-time={sec.toFixed(2)}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0E0B09]"
    >
      <div
        className="relative aspect-[9/16] max-h-full max-w-full overflow-hidden bg-[#15152E]"
        style={{ width: "min(100cqw, 56.25cqh)", height: "auto" }}
      >
        {!videoError ? (
          <video
            ref={videoRef}
            src={MEET_KURO_MP4_URL}
            poster={MEET_KURO_POSTER_URL}
            playsInline
            preload="metadata"
            muted={muted}
            data-kuro-showcase-video="true"
            onError={onVideoError}
            onLoadedMetadata={(ev) => onVideoLoadedMetadata?.(ev.currentTarget)}
            onTimeUpdate={(ev) => onVideoTimeUpdate?.(ev.currentTarget)}
            onEnded={onVideoEnded}
            className="block h-full w-full object-cover"
          />
        ) : (
          <ShowcaseStage
            t={sec}
            timeline={masterTimeline}
            reducedMotion={reducedMotion}
            showCaptionOverlay={false}
            use3DFluffyHero={!reducedMotion}
            className="h-full w-full"
          />
        )}
      </div>
    </div>
  );
}
