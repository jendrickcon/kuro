"use client";

import { memo, useId } from "react";
import { Play, RotateCcw, WifiOff } from "lucide-react";
import type { Host } from "@contracts/episode.schema";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import type { SpeechFrameSample } from "@/lib/experience/speech-visemes";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import {
  cloneStudioStyleConfig,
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

export interface EpisodeMiniThumbnailProps {
  hosts: readonly Host[];
  studioStyle?: StudioStyleConfig;
  title?: string;
  durationLabel: string;
  progressPercent?: number;
  ctaMode?: "continue" | "replay";
  isSample?: boolean;
  posterSrc?: string;
  /** Renders Kuro floating centered between Maya & Leo in the normal studio thumbnail */
  showCenterKuro?: boolean;
  savedOffline?: boolean;
  offlineBlocked?: boolean;
  variant?: "featured" | "hero-split" | "grid" | "compact";
}

function EpisodeMiniThumbnailInner({
  hosts,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  title,
  durationLabel,
  progressPercent = 0,
  ctaMode = "continue",
  isSample = false,
  posterSrc,
  showCenterKuro = false,
  savedOffline = false,
  offlineBlocked = false,
  variant = "grid",
}: EpisodeMiniThumbnailProps) {
  const normalizedStyle = cloneStudioStyleConfig(studioStyle);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const defsUid = `mini-thumb-${uid}`;
  const clampedProgress = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const isFeatured = variant === "featured";
  const isHeroSplit = variant === "hero-split";
  const isCompact = variant === "compact";
  const isPixel = normalizedStyle.artStyle === "pixel-art";
  const cast = hosts.slice(0, 3);
  const resolvedNames = cast.map((host, idx) =>
    resolveKuromateDisplayName(host, normalizedStyle.displayNames, idx),
  );

  // Scene layout in 640x360 canvas coordinates matching 16:9 / 3:2 thumbnail framing
  const figureW = cast.length >= 3 ? 172 : 196;
  const figureH = Math.round((figureW * 320) / 260);
  const baseY = cast.length >= 3 ? 116 : 94;

  return (
    <div
      data-kuro-mini-thumbnail="true"
      data-thumbnail-variant={variant}
      data-art-style={normalizedStyle.artStyle}
      data-cast-style={normalizedStyle.castStyle}
      data-studio-backdrop={normalizedStyle.backdrop}
      data-host-names={resolvedNames.join("|")}
      className={`relative isolate overflow-hidden bg-[var(--kuro-studio-bg)] ${
        isCompact
          ? "h-[64px] w-24 shrink-0 rounded-lg border border-[var(--kuro-studio-border)]"
          : isHeroSplit
            ? "aspect-video w-full leading-[0] border-b border-[#FAF7F2]/8 sm:aspect-auto sm:h-full sm:min-h-[196px] sm:border-r sm:border-b-0"
            : isFeatured
              ? "aspect-video max-h-[208px] w-full rounded-xl border border-[var(--kuro-studio-border)] sm:max-h-[256px]"
              : "aspect-video w-full border-b border-[#FAF7F2]/8"
      }`}
    >
      {posterSrc ? (
        // Instant pre-rendered 9:16 showcase poster with full-bleed blurred studio backdrop
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#1A130F]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={posterSrc}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 block h-full w-full scale-125 object-cover object-center opacity-55 blur-xl"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={posterSrc}
            alt=""
            aria-hidden="true"
            className="relative z-10 mx-auto block h-full w-auto max-w-full object-contain [mask-image:linear-gradient(to_right,transparent,black_16%,black_84%,transparent)]"
          />
        </div>
      ) : (
        /* Pure inline SVG live studio scene — zero animations, zero timers, zero HTML canvas nodes */
        <svg
          aria-hidden="true"
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid slice"
          shapeRendering={isPixel ? "crispEdges" : undefined}
          className="pointer-events-none absolute inset-0 block h-full w-full"
        >
        <StageArtStyleDefsRoot
          uid={defsUid}
          artStyle={normalizedStyle.artStyle}
          isNoir={normalizedStyle.castStyle === "noir"}
          reducedMotion
        />

        <StudioPanoramicRoom
          backdrop={normalizedStyle.backdrop}
          artStyle={normalizedStyle.artStyle}
          castStyle={normalizedStyle.castStyle}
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
          const y = baseY;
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
              castStyle={normalizedStyle.castStyle}
              artStyle={normalizedStyle.artStyle}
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
          artStyle={normalizedStyle.artStyle}
          castStyle={normalizedStyle.castStyle}
          mode="wide"
          defsUid={defsUid}
          reducedMotion
          embedded
          embeddedBox={{ x: 0, y: 312, width: 640, height: 48 }}
        />

        {showCenterKuro ? (
          <image
            href="/kuro-splash-3d.png"
            x="236"
            y="142"
            width="168"
            height="168"
            preserveAspectRatio="xMidYMid meet"
          />
        ) : null}
        </svg>
      )}

      {/* Top contrast scrim & layered corner badges (top scrim z-10 strictly behind z-20 badges) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/82 via-black/48 to-transparent ${
          isFeatured ? "h-24" : isCompact ? "h-7" : "h-12"
        }`}
      />

      {!isCompact ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2.5 sm:p-3">
          {isFeatured ? (
            <span className="kuro-clamp-2 min-w-0 flex-1 font-display text-[15px] leading-snug font-semibold tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] sm:text-xl">
              {title}
            </span>
          ) : (
            <span className="min-w-0">
              {!isHeroSplit && savedOffline ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-[#0D1A15]/88 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-300">
                  <span>Saved offline ✓</span>
                </span>
              ) : isSample ? (
                <span className="inline-flex items-center rounded-full border border-[var(--kuro-studio-gold)]/45 bg-[#141210]/88 px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--kuro-studio-gold)] backdrop-blur-xs">
                  Sample Preview
                </span>
              ) : null}
            </span>
          )}

          {isFeatured && isSample ? (
            <span className="shrink-0 rounded-full border border-[var(--kuro-studio-gold)]/35 bg-black/65 px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--kuro-studio-gold)] backdrop-blur-xs">
              Sample Preview
            </span>
          ) : !isFeatured ? (
            <span className="kuro-tabular font-mono-kuro shrink-0 rounded-md bg-[#0E0C0B]/85 px-2 py-0.5 text-[10.5px] font-medium text-[#FAF7F2]/90">
              {durationLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Featured hero center Play emblem */}
      {isFeatured ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/62 text-white shadow-[0_10px_28px_-10px_rgba(0,0,0,0.85)] backdrop-blur-xs transition-transform duration-150 group-hover:scale-105">
            {ctaMode === "replay" ? (
              <RotateCcw aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
            ) : (
              <Play aria-hidden="true" className="h-5 w-5 translate-x-[0.5px] fill-current" />
            )}
          </span>
        </span>
      ) : !isCompact && !offlineBlocked ? (
        <span
          aria-hidden="true"
          data-kuro-thumb-hover-play="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full border border-[#FAF7F2]/30 bg-[#141210]/55 text-[#FAF7F2] opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-sm transition-[opacity,transform] duration-200 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100">
            {ctaMode === "replay" ? (
              <RotateCcw aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
            ) : (
              <Play
                aria-hidden="true"
                className="h-5 w-5 translate-x-[1px] fill-[#FAF7F2] text-[#FAF7F2]"
              />
            )}
          </span>
        </span>
      ) : null}

      {/* Offline unavailable center badge */}
      {offlineBlocked && !isCompact ? (
        <div className="pointer-events-none absolute inset-0 z-25 flex items-center justify-center bg-[#141210]/40 backdrop-blur-[1.2px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF7F2]/24 bg-[#1A1613]/92 px-3 py-1 text-[11.5px] font-semibold text-[#FAF7F2]">
            <WifiOff aria-hidden="true" className="h-3.5 w-3.5 text-[#A89A8B]" />
            <span>Reconnect to play</span>
          </span>
        </div>
      ) : null}

      {/* Bottom ambient contrast vignette + duration stamp ONLY on featured/compact */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
      />

      {isCompact || isFeatured ? (
        <span
          className={`kuro-tabular font-mono-kuro pointer-events-none absolute z-20 rounded bg-black/78 font-medium text-[#FAF7F2] ${
            isCompact
              ? "right-1 bottom-1 px-1 py-0.5 text-[9.5px]"
              : "right-2.5 bottom-2.5 px-2 py-0.5 text-[11px]"
          }`}
        >
          {durationLabel}
        </span>
      ) : null}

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
