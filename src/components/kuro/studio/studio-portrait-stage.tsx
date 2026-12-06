"use client";

import { useId, useRef, type CSSProperties } from "react";
import type { Host } from "@contracts/episode.schema";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { ArtStyleDefs, RISO_PALETTE, StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import { resolveStudioSeat, type StudioSeat } from "@/lib/experience/editorial-shot-selector";
import type { SpeechFrameSample } from "@/lib/experience/speech-visemes";
import {
  resolvePreviewCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  getFocusSeatCrop,
  getWideSeatCrop,
  resolveSeatForHostIndex,
} from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioArtStyle,
  type StudioCameraPreview,
  type StudioCastStyle,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";

const IDENTITY_TINT: Readonly<Record<KuromateIdentityProfileId, { body: string; accent: string }>> = {
  kuromate_maya_v1: { body: "#1E4ED8", accent: "#38E8FF" },
  kuromate_leo_v1: { body: "#D97706", accent: "#F5BE58" },
  kuromate_sam_v1: { body: "#059669", accent: "#7CE3B0" },
  kuromate_guest_01_v1: { body: "#7C3AED", accent: "#C4B5FD" },
  kuromate_guest_02_v1: { body: "#BE123C", accent: "#FDA4AF" },
  kuromate_guest_03_v1: { body: "#0E7490", accent: "#67E8F9" },
};

const PREVIEW_IDLE_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.08,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
};

const PREVIEW_ACTIVE_SPEECH: SpeechFrameSample = {
  viseme: "open-ah",
  energy: 0.56,
  headBobY: -1.6,
  headTiltDeg: 1.5,
  gestureAmount: 0.45,
  earBounceDeg: 3.2,
  eyebrowState: "raised",
};

export function resolveHostTint(host: Pick<Host, "voiceId">, index: number) {
  if ((KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(host.voiceId)) {
    return IDENTITY_TINT[host.voiceId as KuromateIdentityProfileId];
  }
  const fallback = KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length];
  return IDENTITY_TINT[fallback];
}

/**
 * Retained strictly for Studio Warm-Up (`generation-status.tsx`) dependency compatibility.
 */
export function CastAccessoryOverlay({
  castStyle,
  accent,
  earColor,
  size = "md",
}: {
  castStyle: StudioCastStyle;
  accent: string;
  earColor?: string;
  size?: "sm" | "md" | "lg";
}) {
  if (castStyle === "cat") {
    const earSize = size === "lg" ? "h-3.5 w-3.5" : size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3";
    const earStyle = earColor ? { backgroundColor: earColor } : undefined;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 inset-x-2 flex justify-between"
      >
        <span
          className={`${earSize} rotate-45 rounded-tl-xs border-t border-l border-white/30 bg-inherit`}
          style={earStyle}
        />
        <span
          className={`${earSize} rotate-45 rounded-tl-xs border-t border-l border-white/30 bg-inherit`}
          style={earStyle}
        />
      </span>
    );
  }
  if (castStyle === "dog") {
    const earSize = size === "lg" ? "h-7 w-2.5" : size === "sm" ? "h-4.5 w-2" : "h-5.5 w-2";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 -inset-x-2 flex justify-between"
      >
        <span className={`${earSize} rounded-full border border-white/25 bg-black/40`} />
        <span className={`${earSize} rounded-full border border-white/25 bg-black/40`} />
      </span>
    );
  }
  if (castStyle === "noir") {
    const crown = size === "lg" ? "h-2.5 w-11" : "h-1.5 w-7";
    const brim = size === "lg" ? "h-1.5 w-16" : "h-1 w-12";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2"
      >
        <span className={`mx-auto block rounded-t-sm border-x border-t border-white/30 bg-neutral-900 ${crown}`} />
        <span className={`block rounded-full border border-white/35 bg-neutral-950 ${brim}`} />
      </span>
    );
  }
  if (castStyle === "scholar") {
    const lens = size === "lg" ? "h-5.5 w-5.5" : size === "sm" ? "h-3.5 w-3.5" : "h-4.5 w-4.5";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2"
      >
        <span className={`${lens} rounded-full border-2`} style={{ borderColor: accent }} />
        <span className={`${lens} rounded-full border-2`} style={{ borderColor: accent }} />
      </span>
    );
  }
  return null;
}

function StudioMicBoom({ side }: { side: StudioSeat }) {
  if (side === "center") {
    return (
      <div
        aria-hidden="true"
        data-studio-mic-boom="center"
        className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center"
      >
        <div className="h-3.5 w-2 rounded-full border border-white/20 bg-neutral-900" />
        <div className="h-2.5 w-0.5 bg-neutral-500/80" />
      </div>
    );
  }

  return (
    <svg
      aria-hidden="true"
      data-studio-mic-boom={side}
      viewBox="0 0 60 44"
      className={`pointer-events-none absolute bottom-2 z-20 h-11 w-14 opacity-90 ${
        side === "left" ? "left-2" : "right-2 -scale-x-100"
      }`}
      fill="none"
    >
      <path d="M6 42 L20 20 L34 14" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="33" y="8" width="12" height="7" rx="3.5" transform="rotate(14 33 8)" fill="#0F172A" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
    </svg>
  );
}

type PortraitScaleClass = "row2" | "row3" | "solo" | "visual";

function PortraitKuromateFigure({
  host,
  index,
  castStyle,
  artStyle,
  scaleClass = "visual",
  facingBias = "center",
  isActive = false,
  seat = "center",
  defsUid,
  reducedMotion = false,
}: {
  host: Host;
  index: number;
  castStyle: StudioCastStyle;
  artStyle: StudioArtStyle;
  scaleClass?: PortraitScaleClass;
  facingBias?: "right" | "center" | "left";
  isActive?: boolean;
  seat?: StudioSeat;
  defsUid: string;
  reducedMotion?: boolean;
}) {
  const boxClass =
    scaleClass === "solo"
      ? "h-[54%] aspect-[260/320]"
      : scaleClass === "row2"
        ? "h-[78%] aspect-[260/320]"
        : scaleClass === "row3"
          ? "h-[74%] aspect-[260/320]"
          : "h-[74%] aspect-[260/320]";

  const headSizeFallback =
    scaleClass === "solo"
      ? "h-[116px] w-[140px]"
      : scaleClass === "row2"
        ? "h-[76px] w-[92px]"
        : "h-[56px] w-[68px]";

  return (
    <div data-kuro-portrait-head="true" className={`relative flex items-end justify-center ${boxClass}`}>
      <span aria-hidden="true" className={`sr-only ${headSizeFallback}`} />
      <KuromateCharacterSvg
        host={host}
        hostIndex={index}
        castStyle={castStyle}
        artStyle={artStyle}
        speech={isActive ? PREVIEW_ACTIVE_SPEECH : PREVIEW_IDLE_SPEECH}
        isSpeaking={isActive}
        lookDirection={facingBias}
        elapsedSec={isActive ? 1.4 : 0}
        seatSide={seat}
        defsUid={defsUid}
        reducedMotion={reducedMotion}
      />
    </div>
  );
}

function VisualStudyChartPanel({ artStyle }: { artStyle: StudioArtStyle }) {
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isPixel = artStyle === "pixel-art";
  const isSketch = artStyle === "sketchbook";

  return (
    <div
      data-portrait-visual-display="true"
      className={`kuro-visual-hud kuro-visual-hud--${artStyle} relative flex flex-col justify-between overflow-hidden rounded-xl border p-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-wider text-[var(--kuro-studio-cyan)] uppercase">
          Key Tradeoff Model
        </span>
        <span className="font-mono-kuro rounded-full border border-white/15 bg-black/35 px-2 py-0.5 text-[10px] text-[var(--kuro-studio-muted)]">
          Visual cue
        </span>
      </div>

      <div className="my-2 grid grid-cols-3 items-end gap-2 px-1">
        <div className="flex flex-col items-center gap-1">
          <div
            className={`w-full ${
              isPixel
                ? "h-12 border border-black bg-[#38E8FF]"
                : isSketch
                  ? "h-12 border-2 border-[#1B1B24] bg-[#FDE68A]"
                  : isRisograph
                    ? "h-12 rounded-t-md bg-[#38E8FF]/85 shadow-[2px_2px_0_rgba(255,122,77,0.6)]"
                    : isPaper
                      ? "h-12 rounded-t-md border border-white/25 bg-[#2563EB] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                      : "h-12 rounded-t-md bg-[#38E8FF]/80"
            }`}
          />
          <span className="text-[10px] font-medium text-[var(--kuro-studio-muted)]">Study</span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <div
            className={`w-full ${
              isPixel
                ? "h-16 border border-black bg-[var(--kuro-studio-accent)]"
                : isRisograph
                  ? "h-16 rounded-t-md bg-[#F5BE58]/90 shadow-[2px_2px_0_rgba(56,232,255,0.5)]"
                  : isPaper
                    ? "h-16 rounded-t-md border border-white/25 bg-[#D97706] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                    : "h-16 rounded-t-md bg-[var(--kuro-studio-accent)]"
            }`}
          />
          <span className="text-[10px] font-medium text-[var(--kuro-studio-ink)]">Shift</span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <div
            className={`w-full ${
              isPixel
                ? "h-9 border border-black bg-[#7CE3B0]"
                : isRisograph
                  ? "h-9 rounded-t-md bg-[#7CE3B0]/85 shadow-[2px_2px_0_rgba(255,122,77,0.5)]"
                  : isPaper
                    ? "h-9 rounded-t-md border border-white/25 bg-[#059669] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                    : "h-9 rounded-t-md bg-[#7CE3B0]/80"
            }`}
          />
          <span className="text-[10px] font-medium text-[var(--kuro-studio-muted)]">Rest</span>
        </div>
      </div>

      <p className="text-[11px] leading-snug text-[var(--kuro-studio-muted)]">
        Visual cue overlays cleanly over the live studio stage.
      </p>
    </div>
  );
}

export interface StudioPortraitStageProps {
  hostCount: 2 | 3;
  styleConfig?: StudioStyleConfig;
  cameraPreview?: StudioCameraPreview;
  activeHostIndex?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Shared 9:16 portrait broadcast stage (`WP-013A`).
 * Renders upgraded backdrops and composed SVG Kuromates (with one stage-level `PixelArtCanvas`
 * composite when `artStyle === "pixel-art"`), keeping accessible names-only badges crisp.
 */
export function StudioPortraitStage({
  hostCount,
  styleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
  cameraPreview = "wide",
  activeHostIndex = 0,
  reducedMotion = false,
  className = "",
}: StudioPortraitStageProps) {
  const stageUid = useId().replace(/:/g, "");
  const pixelSvgRef = useRef<SVGSVGElement | null>(null);
  const pixelDefsUid = `${stageUid}px`;

  const fixtureEpisode = getFixtureByHostCount(hostCount);
  const { hosts } = fixtureEpisode;
  const safeHostIdx = Math.min(Math.max(0, activeHostIndex), Math.max(0, hosts.length - 1));
  const activeHost = hosts[safeHostIdx] ?? hosts[0];
  const displayNames = hosts.map((host, idx) =>
    resolveKuromateDisplayName(host, styleConfig.displayNames, idx),
  );

  const isPixelMode = styleConfig.artStyle === "pixel-art";
  const focusSeat = activeHost ? resolveStudioSeat(fixtureEpisode, activeHost.id) : "left";
  const focusCrop = getFocusSeatCrop(focusSeat);

  const cameraInstruction = resolvePreviewCameraInstruction({
    preview: cameraPreview === "visual" ? "wide" : cameraPreview,
    hostCount,
    artStyle: styleConfig.artStyle,
    focusHostId: activeHost?.id ?? null,
    focusSeat,
  });
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion) as CSSProperties;
  const pixelKey = `${styleConfig.artStyle}|${styleConfig.backdrop}|${styleConfig.castStyle}|${hostCount}|${cameraPreview}|${safeHostIdx}`;

  return (
    <div
      data-kuro-portrait-stage="true"
      data-camera-mode={cameraPreview}
      data-art-style={styleConfig.artStyle}
      data-studio-backdrop={styleConfig.backdrop}
      data-cast-style={styleConfig.castStyle}
      data-host-count={hosts.length}
      style={cameraVars}
      className={`kuro-portrait-stage kuro-art-${styleConfig.artStyle} relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] ${className}`}
    >
      <StageArtStyleDefsRoot
        uid={stageUid}
        artStyle={styleConfig.artStyle}
        isNoir={styleConfig.castStyle === "noir"}
        reducedMotion={reducedMotion}
      />

      {styleConfig.artStyle === "risograph" ? (
        <div
          aria-hidden="true"
          className="kuro-art-risograph-grain pointer-events-none absolute inset-0 z-30"
        />
      ) : null}

      {/* Stage-level Pixel Art complete composite when pixel-art is selected */}
      {isPixelMode ? (
        <>
          <svg
            ref={pixelSvgRef}
            aria-hidden="true"
            viewBox="0 0 360 640"
            className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0"
          >
            <ArtStyleDefs
              uid={pixelDefsUid}
              artStyle="pixel-art"
              inkColor={RISO_PALETTE.indigo}
              accentColor={RISO_PALETTE.coral}
              isNoir={styleConfig.castStyle === "noir"}
              reducedMotion={reducedMotion}
            />
            {cameraPreview === "focus" && activeHost ? (
              <g>
                <StudioPanoramicRoom
                  backdrop={styleConfig.backdrop}
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  crop={focusCrop}
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  embedded
                  embeddedBox={{ x: 0, y: 0, width: 360, height: 640 }}
                />
                <KuromateCharacterSvg
                  host={activeHost}
                  hostIndex={safeHostIdx}
                  castStyle={styleConfig.castStyle}
                  artStyle="pixel-art"
                  speech={PREVIEW_ACTIVE_SPEECH}
                  isSpeaking
                  lookDirection={focusCrop.facingBias}
                  elapsedSec={1.4}
                  seatSide={focusSeat}
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  embedded
                  embeddedBox={{ x: 40, y: 210, width: 280, height: 346 }}
                />
                <StudioDeskOverlay
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  mode="solo"
                  isSpeakingLeft
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  embedded
                  embeddedBox={{ x: 0, y: 532, width: 360, height: 108 }}
                />
              </g>
            ) : (
              <g>
                {hosts.map((host, idx) => {
                  const seat = resolveSeatForHostIndex(hostCount, idx);
                  const crop = getWideSeatCrop(hostCount, seat);
                  const rowH = 640 / hosts.length;
                  const rowY = idx * rowH;
                  const figH = hosts.length === 3 ? rowH * 0.74 : rowH * 0.78;
                  const figW = (figH * 260) / 320;
                  return (
                    <g key={host.id}>
                      <StudioPanoramicRoom
                        backdrop={styleConfig.backdrop}
                        artStyle="pixel-art"
                        castStyle={styleConfig.castStyle}
                        crop={crop}
                        cameraMode={hosts.length === 3 ? "stacked-3" : "stacked"}
                        defsUid={pixelDefsUid}
                        reducedMotion={reducedMotion}
                        embedded
                        embeddedBox={{ x: 0, y: rowY, width: 360, height: rowH }}
                      />
                      <KuromateCharacterSvg
                        host={host}
                        hostIndex={idx}
                        castStyle={styleConfig.castStyle}
                        artStyle="pixel-art"
                        speech={idx === safeHostIdx ? PREVIEW_ACTIVE_SPEECH : PREVIEW_IDLE_SPEECH}
                        isSpeaking={idx === safeHostIdx}
                        lookDirection={crop.facingBias}
                        elapsedSec={idx === safeHostIdx ? 1.4 : 0}
                        seatSide={seat}
                        defsUid={pixelDefsUid}
                        reducedMotion={reducedMotion}
                        embedded
                        embeddedBox={{
                          x: (360 - figW) / 2,
                          y: rowY + rowH - figH - 10,
                          width: figW,
                          height: figH,
                        }}
                      />
                      <StudioDeskOverlay
                        artStyle="pixel-art"
                        castStyle={styleConfig.castStyle}
                        mode="strip"
                        defsUid={pixelDefsUid}
                        reducedMotion={reducedMotion}
                        embedded
                        embeddedBox={{ x: 0, y: rowY + rowH - 18, width: 360, height: 18 }}
                      />
                      {idx > 0 ? <rect x="0" y={rowY - 2} width="360" height="4" fill="#111014" /> : null}
                    </g>
                  );
                })}
              </g>
            )}
          </svg>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            <PixelArtCanvas
              sourceRef={pixelSvgRef}
              triggerKey={pixelKey}
              defaultWidth={150}
              defaultHeight={266}
              maxLongEdge={266}
            />
          </div>
        </>
      ) : null}

      {/* 1. WIDE & VISUAL CAST */}
      {cameraPreview === "wide" || cameraPreview === "visual" ? (
        <div
          data-portrait-wide-grid="true"
          data-portrait-visual-cast={cameraPreview === "visual" ? "true" : undefined}
          className={`relative z-20 grid h-full w-full ${hosts.length === 3 ? "grid-rows-3" : "grid-rows-2"}`}
        >
          {hosts.map((host, idx) => {
            const name = displayNames[idx];
            const seat = resolveSeatForHostIndex(hostCount, idx);
            const crop = getWideSeatCrop(hostCount, seat);
            const seatMarginStyle: CSSProperties = {
              paddingLeft: seat === "right" ? "10%" : "0%",
              paddingRight: seat === "left" ? "10%" : "0%",
            };

            return (
              <div
                key={host.id}
                data-portrait-cam-row={idx}
                data-room-seat={seat}
                data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
                className={`relative flex flex-col justify-end overflow-hidden ${
                  idx > 0 && !isPixelMode ? "kuro-portrait-cam-divider" : ""
                }`}
              >
                {!isPixelMode ? (
                  <StudioPanoramicRoom
                    backdrop={styleConfig.backdrop}
                    artStyle={styleConfig.artStyle}
                    castStyle={styleConfig.castStyle}
                    crop={crop}
                    cameraMode={hosts.length === 3 ? "stacked-3" : "stacked"}
                    defsUid={stageUid}
                    reducedMotion={reducedMotion}
                  />
                ) : null}

                {!isPixelMode ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        crop.keyLightSide === "left"
                          ? "linear-gradient(108deg, rgba(255,214,170,0.09) 0%, transparent 56%)"
                          : crop.keyLightSide === "right"
                            ? "linear-gradient(252deg, rgba(56,232,255,0.08) 0%, transparent 56%)"
                            : "radial-gradient(65% 65% at 50% 15%, rgba(255,235,205,0.08), transparent 70%)",
                    }}
                  />
                ) : null}

                <div
                  style={seatMarginStyle}
                  className={`absolute inset-x-0 top-0 bottom-2.5 z-10 flex items-end justify-center ${
                    isPixelMode ? "pointer-events-none opacity-0" : ""
                  }`}
                >
                  <PortraitKuromateFigure
                    host={host}
                    index={idx}
                    castStyle={styleConfig.castStyle}
                    artStyle={styleConfig.artStyle}
                    scaleClass={hosts.length === 3 ? "row3" : "row2"}
                    facingBias={crop.facingBias}
                    isActive={idx === safeHostIdx}
                    seat={seat}
                    defsUid={stageUid}
                    reducedMotion={reducedMotion}
                  />
                </div>

                {!isPixelMode ? (
                  <div aria-hidden="true" className="sr-only">
                    <StudioMicBoom side={crop.micBoomSide} />
                  </div>
                ) : null}

                {!isPixelMode ? (
                  <div
                    data-studio-desk-ledge="true"
                    className="pointer-events-none relative z-10 h-4 w-full shrink-0"
                  >
                    <StudioDeskOverlay
                      artStyle={styleConfig.artStyle}
                      castStyle={styleConfig.castStyle}
                      mode="strip"
                      defsUid={stageUid}
                      reducedMotion={reducedMotion}
                    />
                  </div>
                ) : null}

                <div className="pointer-events-none absolute bottom-3 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/78 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: resolveHostTint(host, idx).accent }}
                  />
                  <span>{name}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* 2. FOCUS: Full-Frame Solo Speaker Shot */}
      {cameraPreview === "focus" && activeHost ? (
        <div
          data-portrait-focus-solo="true"
          data-room-seat={focusSeat}
          data-room-crop={`${focusCrop.x},${focusCrop.y},${focusCrop.width},${focusCrop.height}`}
          className="relative z-20 flex h-full w-full flex-col justify-end overflow-hidden"
        >
          {!isPixelMode ? (
            <div className="kuro-studio-camera-bg pointer-events-none absolute inset-0">
              <StudioPanoramicRoom
                backdrop={styleConfig.backdrop}
                artStyle={styleConfig.artStyle}
                castStyle={styleConfig.castStyle}
                crop={focusCrop}
                defsUid={stageUid}
                reducedMotion={reducedMotion}
              />
            </div>
          ) : null}

          <div
            className={`kuro-studio-camera-rig kuro-studio-camera-fg relative z-10 flex h-full w-full items-end justify-center pb-[12%] ${
              isPixelMode ? "pointer-events-none opacity-0" : ""
            }`}
            style={{ transformOrigin: "50% 68%" }}
          >
            <PortraitKuromateFigure
              host={activeHost}
              index={safeHostIdx}
              castStyle={styleConfig.castStyle}
              artStyle={styleConfig.artStyle}
              scaleClass="solo"
              facingBias={focusCrop.facingBias}
              isActive
              seat={focusSeat}
              defsUid={stageUid}
              reducedMotion={reducedMotion}
            />
          </div>

          {!isPixelMode ? (
            <div aria-hidden="true" className="sr-only">
              <StudioMicBoom side={focusCrop.micBoomSide} />
            </div>
          ) : null}

          {!isPixelMode ? (
            <div
              data-studio-desk-ledge="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 aspect-[540/162] w-full"
            >
              <StudioDeskOverlay
                artStyle={styleConfig.artStyle}
                castStyle={styleConfig.castStyle}
                mode="solo"
                isSpeakingLeft
                defsUid={stageUid}
                reducedMotion={reducedMotion}
              />
            </div>
          ) : null}

          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-30 flex items-center gap-2 rounded-xl border border-white/15 bg-black/78 px-3 py-2 backdrop-blur-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: resolveHostTint(activeHost, safeHostIdx).accent }}
            />
            <span className="truncate font-display text-sm font-bold text-white">
              {displayNames[safeHostIdx]}
            </span>
          </div>
        </div>
      ) : null}

      {/* 3. VISUAL: Non-resizing Frosted Broadcast HUD Overlay */}
      {cameraPreview === "visual" ? (
        <div
          data-portrait-visual-overlay="true"
          className="pointer-events-none absolute inset-x-3 top-1/2 z-30 -translate-y-1/2"
        >
          <VisualStudyChartPanel artStyle={styleConfig.artStyle} />
        </div>
      ) : null}
    </div>
  );
}
