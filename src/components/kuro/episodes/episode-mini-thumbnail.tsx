"use client";

import { memo, useId } from "react";
import type { Host } from "@contracts/episode.schema";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import type { SpeechFrameSample } from "@/lib/experience/speech-visemes";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const IDLE_THUMBNAIL_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.04,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
};

function ThumbPlayGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`${className} translate-x-[0.5px]`}
      fill="currentColor"
    >
      <path d="M4.25 3.1a.6.6 0 0 1 .9-.52l8.1 4.9a.6.6 0 0 1 0 1.04l-8.1 4.9a.6.6 0 0 1-.9-.52V3.1Z" />
    </svg>
  );
}

function ThumbReplayGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.2 6.6A5.6 5.6 0 1 1 3.7 10.8" />
      <path d="M4.1 3.5v3.3h3.3" />
    </svg>
  );
}

export interface EpisodeMiniThumbnailProps {
  hosts: readonly Host[];
  studioStyle?: StudioStyleConfig;
  title?: string;
  durationLabel: string;
  progressPercent?: number;
  ctaMode?: "continue" | "replay";
  isSample?: boolean;
  variant?: "featured" | "grid" | "compact";
}

function EpisodeMiniThumbnailInner({
  hosts,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  title,
  durationLabel,
  progressPercent = 0,
  ctaMode = "continue",
  isSample = false,
  variant = "grid",
}: EpisodeMiniThumbnailProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const defsUid = `mini-thumb-${uid}`;
  const clampedProgress = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const isFeatured = variant === "featured";
  const isCompact = variant === "compact";
  const isPixel = studioStyle.artStyle === "pixel-art";
  const cast = hosts.slice(0, 3);
  const resolvedNames = cast.map((host, idx) =>
    resolveKuromateDisplayName(host, studioStyle.displayNames, idx),
  );

  // Scene layout in 640x360 canvas coordinates matching 16:9 / 3:2 thumbnail framing
  const figureW = cast.length >= 3 ? 172 : 196;
  const figureH = Math.round((figureW * 320) / 260);
  const baseY = cast.length >= 3 ? 116 : 94;

  return (
    <div
      data-kuro-mini-thumbnail="true"
      data-thumbnail-variant={variant}
      data-art-style={studioStyle.artStyle}
      data-cast-style={studioStyle.castStyle}
      data-studio-backdrop={studioStyle.backdrop}
      data-host-names={resolvedNames.join("|")}
      className={`relative isolate overflow-hidden border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] ${
        isCompact
          ? "h-[64px] w-24 shrink-0 rounded-lg"
          : isFeatured
            ? "aspect-video max-h-[208px] w-full rounded-xl sm:max-h-[256px]"
            : "aspect-video w-full rounded-xl"
      }`}
    >
      {/* Pure inline SVG live studio scene — zero animations, zero timers, zero HTML canvas nodes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 640 360"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering={isPixel ? "crispEdges" : undefined}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <StageArtStyleDefsRoot
          uid={defsUid}
          artStyle={studioStyle.artStyle}
          isNoir={studioStyle.castStyle === "noir"}
          reducedMotion
        />

        <StudioPanoramicRoom
          backdrop={studioStyle.backdrop}
          artStyle={studioStyle.artStyle}
          castStyle={studioStyle.castStyle}
          crop={getVisualRoomCrop()}
          cameraMode="warmup"
          defsUid={defsUid}
          reducedMotion
          embedded
          embeddedBox={{ x: 0, y: 0, width: 640, height: 360 }}
        />

        {cast.map((host, idx) => {
          const x =
            cast.length >= 3
              ? idx === 0
                ? 68
                : idx === 1
                  ? 234
                  : 400
              : idx === 0
                ? 116
                : 328;
          const y = cast.length >= 3 && idx === 1 ? baseY - 12 : baseY;
          const seatSide =
            cast.length >= 3
              ? idx === 0
                ? "left"
                : idx === 1
                  ? "center"
                  : "right"
              : idx === 0
                ? "left"
                : "right";
          const lookDir =
            cast.length >= 3
              ? idx === 0
                ? "right"
                : idx === 2
                  ? "left"
                  : "center"
              : idx === 0
                ? "right"
                : "left";

          return (
            <KuromateCharacterSvg
              key={host.id}
              host={host}
              hostIndex={idx}
              castStyle={studioStyle.castStyle}
              artStyle={studioStyle.artStyle}
              speech={IDLE_THUMBNAIL_SPEECH}
              isSpeaking={false}
              lookDirection={lookDir}
              elapsedSec={0}
              seatSide={seatSide}
              defsUid={defsUid}
              reducedMotion
              embedded
              embeddedBox={{
                x,
                y,
                width: figureW,
                height: figureH,
              }}
            />
          );
        })}

        <StudioDeskOverlay
          artStyle={studioStyle.artStyle}
          castStyle={studioStyle.castStyle}
          mode="wide"
          defsUid={defsUid}
          reducedMotion
          embedded
          embeddedBox={{ x: 0, y: 312, width: 640, height: 48 }}
        />
      </svg>

      {/* Bottom ambient contrast vignette so duration stamp stays readable on light/cream scenes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
      />

      {/* Featured hero top contrast scrim, title, Sample badge & center Play emblem */}
      {isFeatured ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-black/82 via-black/48 to-transparent"
          />

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-4">
            <span className="kuro-clamp-2 min-w-0 flex-1 font-display text-[15px] leading-snug font-semibold tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] sm:text-xl">
              {title}
            </span>

            {isSample ? (
              <span className="shrink-0 rounded-full border border-[var(--kuro-studio-gold)]/35 bg-black/65 px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--kuro-studio-gold)] backdrop-blur-xs">
                Sample Preview
              </span>
            ) : null}
          </div>

          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          >
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/62 text-white shadow-[0_10px_28px_-10px_rgba(0,0,0,0.85)] backdrop-blur-xs transition-transform duration-150 group-hover:scale-105">
              {ctaMode === "replay" ? (
                <ThumbReplayGlyph className="h-5 w-5" />
              ) : (
                <ThumbPlayGlyph className="h-5 w-5" />
              )}
            </span>
          </span>
        </>
      ) : null}

      {/* Bottom-right tabular duration stamp */}
      <span
        className={`kuro-tabular font-mono-kuro pointer-events-none absolute z-20 rounded bg-black/78 font-medium text-[#FAF7F2] ${
          isCompact
            ? "right-1 bottom-1 px-1 py-0.5 text-[9.5px]"
            : "right-2.5 bottom-2.5 px-2 py-0.5 text-[11px]"
        }`}
      >
        {durationLabel}
      </span>

      {/* 3px terracotta progress line along bottom edge ONLY when real progress > 0 */}
      {clampedProgress > 0 ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 h-[3px] bg-white/15"
        >
          <div
            className="h-full bg-[var(--kuro-studio-accent)] transition-[width] duration-200"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

export const EpisodeMiniThumbnail = memo(EpisodeMiniThumbnailInner);
