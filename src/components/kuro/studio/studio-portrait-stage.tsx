"use client";

import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import type { Host, VisualCue } from "@contracts/episode.schema";
import { ContextualMonitor } from "@/components/kuro/player/contextual-monitor";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { ArtStyleDefs, RISO_PALETTE, StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioDeskOverlay, type StudioDeskMode } from "@/components/kuro/studio/studio-desk-overlay";
import { StudioPanoramicRoom, type PanoramicCameraMode } from "@/components/kuro/studio/studio-panoramic-room";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  computeHostFocusTransform,
  computeWideBroadcastTransform,
  computeWideSvgViewBox,
  resolveWideTransformTransition,
} from "@/lib/experience/art-style-motion";
import { resolveStudioSeat, type StudioSeat } from "@/lib/experience/editorial-shot-selector";
import {
  resolveLookDirection,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
import {
  resolvePreviewCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  getFocusSeatCrop,
  getVisualRoomCrop,
  getWideSeatCrop,
  resolveSeatForHostIndex,
} from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateVisualIdentityKey,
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

const CALM_STATIC_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.04,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
  mouthOpen: false,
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
  if (castStyle === "pets") {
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
  if (castStyle === "robot") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center"
      >
        <span className="h-2 w-2 rounded-full bg-[#38E8FF]" />
        <span className="h-2 w-0.5 bg-slate-300/70" />
      </span>
    );
  }
  if (castStyle === "astro") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1 rounded-full border border-sky-200/45 bg-sky-300/10"
      />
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

type PortraitScaleClass = "row2" | "row3" | "solo" | "split" | "visual";

function PortraitKuromateFigure({
  host,
  index,
  castStyle,
  artStyle,
  scaleClass = "visual",
  facingBias = "center",
  isActive = false,
  seat = "center",
  speech,
  elapsedSec = 0,
  defsUid,
  reducedMotion = false,
  disableTurbulence = false,
}: {
  host: Host;
  index: number;
  castStyle: StudioCastStyle;
  artStyle: StudioArtStyle;
  scaleClass?: PortraitScaleClass;
  facingBias?: "right" | "center" | "left";
  isActive?: boolean;
  seat?: StudioSeat;
  speech: SpeechFrameSample;
  elapsedSec?: number;
  defsUid: string;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
}) {
  const zClass = isActive ? "z-20" : "z-10";
  const widthClass =
    scaleClass === "solo"
      ? `w-[68%] max-w-[268px] ${zClass} aspect-[260/320]`
      : scaleClass === "split"
        ? `w-[128%] shrink-0 ${zClass} aspect-[260/320]`
        : scaleClass === "row2"
          ? `w-[52%] ${zClass} -mx-2 aspect-[260/320]`
          : `w-[40%] ${zClass} -mx-3 aspect-[260/320]`;

  const headSizeFallback =
    scaleClass === "solo"
      ? "h-[116px] w-[140px]"
      : scaleClass === "row2" || scaleClass === "split"
        ? "h-[76px] w-[92px]"
        : "h-[56px] w-[68px]";

  return (
    <div data-kuro-portrait-head="true" className={`relative flex items-end justify-center ${widthClass}`}>
      <span aria-hidden="true" className={`sr-only ${headSizeFallback}`} />
      <KuromateCharacterSvg
        host={host}
        hostIndex={index}
        castStyle={castStyle}
        artStyle={artStyle}
        speech={speech}
        isSpeaking={isActive}
        lookDirection={facingBias}
        elapsedSec={elapsedSec}
        seatSide={seat}
        defsUid={defsUid}
        reducedMotion={reducedMotion}
        disableTurbulence={disableTurbulence}
      />
    </div>
  );
}

const PREVIEW_VISUAL_CUE: VisualCue = {
  type: "process",
  title: "How Ideas Stick",
  steps: [
    { label: "Capture", description: "Ask one sharp question" },
    { label: "Compare", description: "Test two clear mental models" },
    { label: "Retain", description: "Recall in plain speech" },
  ],
};

function VisualStudyChartPanel({
  artStyle,
  castStyle,
  turnProgress,
  reducedMotion,
}: {
  artStyle: StudioArtStyle;
  castStyle: StudioCastStyle;
  turnProgress: number;
  reducedMotion: boolean;
}) {
  return (
    <div data-portrait-visual-display="true" className="w-full">
      <ContextualMonitor
        visualCue={PREVIEW_VISUAL_CUE}
        isPlaying={!reducedMotion}
        priority="visual"
        artStyle={artStyle}
        castStyle={castStyle}
        turnProgress={turnProgress}
        reducedMotion={reducedMotion}
      />
    </div>
  );
}

export interface StudioPortraitStageProps {
  hostCount: 2 | 3;
  styleConfig?: StudioStyleConfig;
  cameraPreview?: StudioCameraPreview;
  wideVariant?: "side-by-side" | "split";
  showVisualOverlay?: boolean;
  activeHostIndex?: number;
  speechByHostId?: Readonly<Record<string, SpeechFrameSample>>;
  elapsedSec?: number;
  turnProgress?: number;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
  perfGuardState?: "normal" | "degraded";
  topOverlay?: ReactNode;
  className?: string;
}

function resolvePortraitDeskApronColor(
  artStyle: StudioArtStyle,
  castStyle: StudioCastStyle,
): string {
  const isNoir = castStyle === "noir";
  if (artStyle === "risograph") return isNoir ? "#141418" : RISO_PALETTE.cobaltDeep;
  if (artStyle === "sketchbook") return isNoir ? "#CFCFC8" : "#E5DCC9";
  if (isNoir) return "#141418";
  if (artStyle === "claymation") return "#572838";
  return "#4B2230";
}

/**
 * Shared 9:16 portrait broadcast stage (`WP-013B` Commit 3).
 * Renders ONE continuous mounted panoramic stage across Wide (`zoom: 1`) and Body-Centered Host Focus
 * (`computeHostFocusTransform`), plus 2-col/3-row Split Wide and pure-overlay Visualizations.
 */
export function StudioPortraitStage({
  hostCount,
  styleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
  cameraPreview = "wide",
  wideVariant = "side-by-side",
  showVisualOverlay = false,
  activeHostIndex = 0,
  speechByHostId,
  elapsedSec = 0,
  turnProgress = 0,
  reducedMotion = false,
  disableTurbulence = false,
  perfGuardState = "normal",
  topOverlay,
  className = "",
}: StudioPortraitStageProps) {
  const stageUid = useId().replace(/:/g, "");
  const pixelSvgRef = useRef<SVGSVGElement | null>(null);
  const pixelDefsUid = `${stageUid}px`;

  const fixtureEpisode = getFixtureByHostCount(hostCount);
  const { hosts } = fixtureEpisode;
  const safeHostIdx = Math.min(Math.max(0, activeHostIndex), Math.max(0, hosts.length - 1));
  const activeHost = hosts[safeHostIdx] ?? hosts[0];
  const activeSpeakerKey = activeHost
    ? resolveKuromateVisualIdentityKey(activeHost, safeHostIdx)
    : "maya";

  const isPixelMode = styleConfig.artStyle === "pixel-art";
  const isSplitLayout = cameraPreview === "wide" && wideVariant === "split";
  const isHostFocus = cameraPreview === "focus";
  const isVisualOverlayVisible = showVisualOverlay || cameraPreview === "visual";
  const deskApronColor = resolvePortraitDeskApronColor(styleConfig.artStyle, styleConfig.castStyle);

  const focusSeat = activeHost ? resolveStudioSeat(fixtureEpisode, activeHost.id) : "left";
  const focusCrop = getFocusSeatCrop(focusSeat);

  const wideTransform =
    isHostFocus && !reducedMotion
      ? computeHostFocusTransform(activeSpeakerKey, hostCount)
      : computeWideBroadcastTransform(activeSpeakerKey, hostCount, Math.min(0, turnProgress));

  const pixelWideBox =
    isPixelMode && !isSplitLayout
      ? computeWideSvgViewBox(
          360,
          640,
          wideTransform.zoom,
          wideTransform.panXPct,
          0.82,
          wideTransform.panYPct,
        )
      : { x: 0, y: 0, width: 360, height: 640 };

  const wideStageStyle: CSSProperties =
    !isSplitLayout && !isPixelMode
      ? {
          transform: `scale(${wideTransform.zoom}) translate(${wideTransform.panXPct}%, ${wideTransform.panYPct}%)`,
          transformOrigin: "50% 82%",
          transition: resolveWideTransformTransition(styleConfig.artStyle, reducedMotion),
        }
      : {
          transform: "none",
        };

  const cameraInstruction = resolvePreviewCameraInstruction({
    preview: cameraPreview === "visual" ? "wide" : cameraPreview,
    hostCount,
    artStyle: styleConfig.artStyle,
    focusHostId: activeHost?.id ?? null,
    focusSeat,
  });
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion) as CSSProperties;
  const activeSpeechSig = hosts
    .map((h) => speechByHostId?.[h.id]?.viseme ?? "rest")
    .join(",");
  const pixelStep = Math.floor(elapsedSec * 9);
  const pixelKey = `${styleConfig.artStyle}|${styleConfig.backdrop}|${styleConfig.castStyle}|${hostCount}|${cameraPreview}|${wideVariant}|${safeHostIdx}|${pixelWideBox.x},${pixelWideBox.y},${pixelWideBox.width}|${activeSpeechSig}|${pixelStep}`;

  return (
    <div
      data-kuro-portrait-stage="true"
      data-camera-mode={cameraPreview}
      data-art-style={styleConfig.artStyle}
      data-studio-backdrop={styleConfig.backdrop}
      data-cast-style={styleConfig.castStyle}
      data-host-count={hosts.length}
      data-perf-guard={perfGuardState}
      style={cameraVars}
      className={`kuro-portrait-stage kuro-art-${styleConfig.artStyle} relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] ${className}`}
    >
      <StageArtStyleDefsRoot
        uid={stageUid}
        artStyle={styleConfig.artStyle}
        isNoir={styleConfig.castStyle === "noir"}
        reducedMotion={reducedMotion}
        disableTurbulence={disableTurbulence}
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
            viewBox={`${pixelWideBox.x} ${pixelWideBox.y} ${pixelWideBox.width} ${pixelWideBox.height}`}
            className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0"
          >
            <ArtStyleDefs
              uid={pixelDefsUid}
              artStyle="pixel-art"
              inkColor={RISO_PALETTE.indigo}
              accentColor={RISO_PALETTE.coral}
              isNoir={styleConfig.castStyle === "noir"}
              reducedMotion={reducedMotion}
              disableTurbulence={disableTurbulence}
            />
            {isSplitLayout && hosts.length === 3 ? (
              <g>
                {hosts.map((rowHost, rowIdx) => {
                  const seat = resolveSeatForHostIndex(hostCount, rowIdx);
                  const crop = getWideSeatCrop(hostCount, seat);
                  const rowH = 640 / hosts.length;
                  const rowY = rowIdx * rowH;
                  const rowClipId = `px-stacked3-row-${pixelDefsUid}-${rowIdx}`;
                  const benchW = 554;
                  const benchX = rowIdx === 0 ? -7 : rowIdx === 1 ? -97 : -187;
                  const figH = rowH * 0.86;
                  const figW = (figH * 260) / 320;
                  const deskH = rowH * 0.34;
                  const deskY = rowY + rowH - deskH;
                  return (
                    <g key={rowHost.id}>
                      <defs>
                        <clipPath id={rowClipId}>
                          <rect x="0" y={rowY} width="360" height={rowH} />
                        </clipPath>
                      </defs>
                      <g clipPath={`url(#${rowClipId})`}>
                        <StudioPanoramicRoom
                          backdrop={styleConfig.backdrop}
                          artStyle="pixel-art"
                          castStyle={styleConfig.castStyle}
                          crop={crop}
                          cameraMode="stacked-3"
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{ x: 0, y: rowY, width: 360, height: rowH }}
                        />
                        {hosts.map((castHost, castIdx) => {
                          const castSeat = resolveSeatForHostIndex(hostCount, castIdx);
                          const isTalking = !reducedMotion && castIdx === safeHostIdx;
                          const cx =
                            benchX +
                            benchW * (castIdx === 0 ? 0.24 : castIdx === 1 ? 0.5 : 0.76);
                          return (
                            <KuromateCharacterSvg
                              key={`${rowHost.id}-${castHost.id}`}
                              host={castHost}
                              hostIndex={castIdx}
                              castStyle={styleConfig.castStyle}
                              artStyle="pixel-art"
                              speech={speechByHostId?.[castHost.id] ?? CALM_STATIC_SPEECH}
                              isSpeaking={isTalking}
                              lookDirection={resolveLookDirection({
                                hostIndex: castIdx,
                                activeSpeakerIndex: safeHostIdx,
                                hostCount,
                                elapsedSec,
                                phraseGlance: true,
                              })}
                              elapsedSec={elapsedSec}
                              seatSide={castSeat}
                              defsUid={pixelDefsUid}
                              reducedMotion={reducedMotion}
                              disableTurbulence={disableTurbulence}
                              embedded
                              embeddedBox={{
                                x: cx - figW / 2,
                                y: rowY + rowH * 0.91 - figH,
                                width: figW,
                                height: figH,
                              }}
                            />
                          );
                        })}
                        <StudioDeskOverlay
                          artStyle="pixel-art"
                          castStyle={styleConfig.castStyle}
                          mode="wide-3"
                          isSpeakingLeft={!reducedMotion && safeHostIdx === 0}
                          isSpeakingRight={!reducedMotion && safeHostIdx === hosts.length - 1}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{ x: benchX, y: deskY, width: benchW, height: deskH }}
                        />
                      </g>
                      {rowIdx > 0 ? <rect x="0" y={rowY - 2} width="360" height="4" fill="#111014" /> : null}
                    </g>
                  );
                })}
              </g>
            ) : isSplitLayout ? (
              <g>
                {hosts.map((host, colIdx) => {
                  const colW = 360 / hosts.length;
                  const colX = colIdx * colW;
                  const seat = resolveSeatForHostIndex(hostCount, colIdx);
                  const figW = colW * 1.24;
                  const figH = (figW * 320) / 260;
                  const isTalking = !reducedMotion && colIdx === safeHostIdx;
                  const splitCam: PanoramicCameraMode = colIdx === 0 ? "split-left" : "split-right";
                  const splitDesk: StudioDeskMode = colIdx === 0 ? "split-left" : "split-right";
                  const splitClipId = `px-split-col-${pixelDefsUid}-${colIdx}`;
                  return (
                    <g key={host.id}>
                      <defs>
                        <clipPath id={splitClipId}>
                          <rect x={colX} y="0" width={colW} height="640" />
                        </clipPath>
                      </defs>
                      <g clipPath={`url(#${splitClipId})`}>
                        <StudioPanoramicRoom
                          backdrop={styleConfig.backdrop}
                          artStyle="pixel-art"
                          castStyle={styleConfig.castStyle}
                          crop={getFocusSeatCrop(seat)}
                          cameraMode={splitCam}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{ x: colX, y: 0, width: colW, height: 640 }}
                        />
                        <KuromateCharacterSvg
                          host={host}
                          hostIndex={colIdx}
                          castStyle={styleConfig.castStyle}
                          artStyle="pixel-art"
                          speech={speechByHostId?.[host.id] ?? CALM_STATIC_SPEECH}
                          isSpeaking={isTalking}
                          lookDirection={resolveLookDirection({
                            hostIndex: colIdx,
                            activeSpeakerIndex: safeHostIdx,
                            hostCount,
                            elapsedSec,
                            phraseGlance: true,
                          })}
                          elapsedSec={elapsedSec}
                          seatSide={seat}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{
                            x: colX + (colW - figW) / 2,
                            y: 598 - figH,
                            width: figW,
                            height: figH,
                          }}
                        />
                        <StudioDeskOverlay
                          artStyle="pixel-art"
                          castStyle={styleConfig.castStyle}
                          mode={splitDesk}
                          isSpeakingLeft={splitDesk === "split-left" && isTalking}
                          isSpeakingRight={splitDesk === "split-right" && isTalking}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{ x: colX, y: 532, width: colW, height: 108 }}
                        />
                      </g>
                      {colIdx > 0 ? <rect x={colX - 2} y="0" width="4" height="640" fill="#111014" /> : null}
                    </g>
                  );
                })}
              </g>
            ) : (
              <g>
                <StudioPanoramicRoom
                  backdrop={styleConfig.backdrop}
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  crop={getVisualRoomCrop()}
                  cameraMode={hosts.length === 3 ? "wide-3" : "wide"}
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={disableTurbulence}
                  embedded
                  embeddedBox={{ x: 0, y: 0, width: 360, height: 640 }}
                />
                {hosts.map((host, idx) => {
                  const seat = resolveSeatForHostIndex(hostCount, idx);
                  const isTalking = !reducedMotion && idx === safeHostIdx;
                  const figH = hosts.length === 3 ? 176 : 214;
                  const figW = (figH * 260) / 320;
                  const cx =
                    hosts.length === 3
                      ? idx === 0
                        ? 75
                        : idx === 1
                          ? 180
                          : 285
                      : idx === 0
                        ? 104
                        : 256;
                  return (
                    <KuromateCharacterSvg
                      key={host.id}
                      host={host}
                      hostIndex={idx}
                      castStyle={styleConfig.castStyle}
                      artStyle="pixel-art"
                      speech={speechByHostId?.[host.id] ?? CALM_STATIC_SPEECH}
                      isSpeaking={isTalking}
                      lookDirection={resolveLookDirection({
                        hostIndex: idx,
                        activeSpeakerIndex: safeHostIdx,
                        hostCount,
                        elapsedSec,
                        phraseGlance: true,
                      })}
                      elapsedSec={elapsedSec}
                      seatSide={seat}
                      defsUid={pixelDefsUid}
                      reducedMotion={reducedMotion}
                      disableTurbulence={disableTurbulence}
                      embedded
                      embeddedBox={{
                        x: cx - figW / 2,
                        y: 604 - figH,
                        width: figW,
                        height: figH,
                      }}
                    />
                  );
                })}
                <StudioDeskOverlay
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  mode={hosts.length === 3 ? "wide-3" : "wide"}
                  isSpeakingLeft={!reducedMotion && safeHostIdx === 0}
                  isSpeakingRight={!reducedMotion && safeHostIdx === hosts.length - 1}
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={disableTurbulence}
                  embedded
                  embeddedBox={{ x: 0, y: 532, width: 360, height: 108 }}
                />
              </g>
            )}
          </svg>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            <div
              data-wide-camera-layer={isPixelMode && !isSplitLayout ? "true" : undefined}
              data-wide-camera-zoom={!isSplitLayout ? wideTransform.zoom : undefined}
              data-wide-camera-pan={!isSplitLayout ? wideTransform.panXPct : undefined}
              data-wide-camera-pan-y={!isSplitLayout ? wideTransform.panYPct : undefined}
              className="h-full w-full"
            >
              <PixelArtCanvas
                sourceRef={pixelSvgRef}
                triggerKey={pixelKey}
                defaultWidth={150}
                defaultHeight={266}
                maxLongEdge={266}
              />
            </div>
          </div>
        </>
      ) : null}

      {/* 1. SPLIT WIDE (3-Row Multi-Cam Stacked / 2-Column Split) vs CONTINUOUS PANORAMIC WIDE + BODY-CENTERED FOCUS */}
      {isSplitLayout && hosts.length === 3 ? (
        <div
          key="stacked-3"
          data-portrait-wide-grid="true"
          data-portrait-split-layout="stacked-3"
          className="relative z-20 grid h-full w-full grid-rows-3"
        >
          {hosts.map((rowHost, rowIdx) => {
            const seat = resolveSeatForHostIndex(hostCount, rowIdx);
            const crop = getWideSeatCrop(hostCount, seat);
            const benchLeftPct = rowIdx === 0 ? "-2%" : rowIdx === 1 ? "-27%" : "-52%";

            return (
              <div
                key={rowHost.id}
                data-portrait-cam-row={rowIdx}
                data-room-seat={seat}
                data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
                className={`relative flex flex-col justify-end overflow-hidden ${
                  rowIdx > 0 && !isPixelMode ? "kuro-portrait-cam-divider" : ""
                }`}
              >
                {!isPixelMode ? (
                  <StudioPanoramicRoom
                    backdrop={styleConfig.backdrop}
                    artStyle={styleConfig.artStyle}
                    castStyle={styleConfig.castStyle}
                    crop={crop}
                    cameraMode="stacked-3"
                    defsUid={stageUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                  />
                ) : null}

                {/* Static Multi-Cam Crop of FULL Continuous 3-Host Bench + Desk/Laptop/Mics (ZERO panning) */}
                <div
                  data-multicam-bench-row={rowIdx}
                  style={{ left: benchLeftPct }}
                  className={`pointer-events-none absolute inset-y-0 z-10 w-[154%] ${
                    isPixelMode ? "opacity-0" : ""
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 bottom-[9%] z-10 flex items-end justify-center">
                    {hosts.map((castHost, castIdx) => {
                      const castSeat = resolveSeatForHostIndex(hostCount, castIdx);
                      const isActive = !reducedMotion && castIdx === safeHostIdx;
                      return (
                        <div
                          key={`${rowHost.id}-${castHost.id}`}
                          aria-hidden={castHost.id !== rowHost.id ? "true" : undefined}
                          data-kuro-portrait-head={castHost.id === rowHost.id ? "true" : undefined}
                          className={`relative -mx-[1.5%] flex h-[86%] shrink-0 items-end justify-center aspect-[260/320] ${
                            isActive ? "z-20" : "z-10"
                          }`}
                        >
                          <KuromateCharacterSvg
                            host={castHost}
                            hostIndex={castIdx}
                            castStyle={styleConfig.castStyle}
                            artStyle={styleConfig.artStyle}
                            speech={speechByHostId?.[castHost.id] ?? CALM_STATIC_SPEECH}
                            isSpeaking={isActive}
                            lookDirection={resolveLookDirection({
                              hostIndex: castIdx,
                              activeSpeakerIndex: safeHostIdx,
                              hostCount,
                              elapsedSec,
                              phraseGlance: true,
                            })}
                            elapsedSec={elapsedSec}
                            seatSide={castSeat}
                            defsUid={stageUid}
                            reducedMotion={reducedMotion}
                            disableTurbulence={disableTurbulence}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {!isPixelMode ? (
                    <div
                      data-studio-desk-ledge="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] h-[34%] w-full"
                    >
                      <StudioDeskOverlay
                        artStyle={styleConfig.artStyle}
                        castStyle={styleConfig.castStyle}
                        mode="wide-3"
                        isSpeakingLeft={!reducedMotion && safeHostIdx === 0}
                        isSpeakingRight={!reducedMotion && safeHostIdx === hosts.length - 1}
                        defsUid={stageUid}
                        reducedMotion={reducedMotion}
                        disableTurbulence={disableTurbulence}
                      />
                    </div>
                  ) : null}
                </div>

                {!isPixelMode ? (
                  <div aria-hidden="true" className="sr-only">
                    <StudioMicBoom side={crop.micBoomSide} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : isSplitLayout ? (
        <div
          key="split-2"
          data-portrait-wide-grid="true"
          data-portrait-split-layout="split-2"
          className="relative z-20 grid h-full w-full grid-cols-2"
        >
          {hosts.map((host, colIdx) => {
            const seat = resolveSeatForHostIndex(hostCount, colIdx);
            const isActive = !reducedMotion && colIdx === safeHostIdx;
            const splitCam: PanoramicCameraMode = colIdx === 0 ? "split-left" : "split-right";
            const splitDesk: StudioDeskMode = colIdx === 0 ? "split-left" : "split-right";
            return (
              <div
                key={host.id}
                data-portrait-cam-col={colIdx}
                data-room-seat={seat}
                className={`relative flex h-full flex-col justify-end overflow-hidden ${
                  colIdx > 0 && !isPixelMode ? "kuro-player-cam-divider-v" : ""
                }`}
              >
                {!isPixelMode ? (
                  <div className="kuro-studio-camera-bg pointer-events-none absolute -inset-[8%]">
                    <StudioPanoramicRoom
                      backdrop={styleConfig.backdrop}
                      artStyle={styleConfig.artStyle}
                      castStyle={styleConfig.castStyle}
                      crop={focusCrop}
                      cameraMode={splitCam}
                      defsUid={stageUid}
                      reducedMotion={reducedMotion}
                      disableTurbulence={disableTurbulence}
                    />
                  </div>
                ) : null}

                <div
                  className={`relative z-10 flex h-full w-full items-end justify-center px-1 pb-[13%] ${
                    isPixelMode ? "pointer-events-none opacity-0" : ""
                  }`}
                >
                  <PortraitKuromateFigure
                    host={host}
                    index={colIdx}
                    castStyle={styleConfig.castStyle}
                    artStyle={styleConfig.artStyle}
                    scaleClass="split"
                    facingBias={resolveLookDirection({
                      hostIndex: colIdx,
                      activeSpeakerIndex: safeHostIdx,
                      hostCount,
                      elapsedSec,
                      phraseGlance: true,
                    })}
                    isActive={isActive}
                    seat={seat}
                    speech={speechByHostId?.[host.id] ?? CALM_STATIC_SPEECH}
                    elapsedSec={elapsedSec}
                    defsUid={stageUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                  />
                </div>

                {!isPixelMode ? (
                  <div
                    data-studio-desk-ledge="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] aspect-[270/145] w-full"
                  >
                    <StudioDeskOverlay
                      artStyle={styleConfig.artStyle}
                      castStyle={styleConfig.castStyle}
                      mode={splitDesk}
                      isSpeakingLeft={splitDesk === "split-left" && isActive}
                      isSpeakingRight={splitDesk === "split-right" && isActive}
                      defsUid={stageUid}
                      reducedMotion={reducedMotion}
                      disableTurbulence={disableTurbulence}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 z-[26] w-[3px] -translate-x-1/2 bg-[#111014] shadow-[inset_1px_0_0_rgba(255,255,255,0.12)]"
          />
        </div>
      ) : (
        <div
          key="panoramic-continuous"
          data-wide-camera-layer={!isPixelMode ? "true" : undefined}
          data-wide-camera-zoom={wideTransform.zoom}
          data-wide-camera-pan={wideTransform.panXPct}
          data-wide-camera-pan-y={wideTransform.panYPct}
          data-portrait-focus-solo={isHostFocus ? "true" : undefined}
          data-room-seat={isHostFocus ? focusSeat : undefined}
          style={isPixelMode ? undefined : wideStageStyle}
          className="relative z-20 h-full w-full overflow-visible"
        >
          <div
            data-portrait-wide-grid="true"
            data-portrait-visual-cast={isVisualOverlayVisible ? "true" : undefined}
            className="relative flex h-full w-full flex-col justify-end overflow-visible"
          >
            {!isPixelMode ? (
              <div className="kuro-studio-camera-bg pointer-events-none absolute -inset-[8%]">
                <StudioPanoramicRoom
                  backdrop={styleConfig.backdrop}
                  artStyle={styleConfig.artStyle}
                  castStyle={styleConfig.castStyle}
                  crop={getVisualRoomCrop()}
                  cameraMode={hosts.length === 3 ? "wide-3" : "wide"}
                  defsUid={stageUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={disableTurbulence}
                />
              </div>
            ) : null}

            <div
              className={`absolute inset-0 z-10 flex items-end justify-center px-1 pb-[10.5%] ${
                isPixelMode ? "pointer-events-none opacity-0" : ""
              }`}
            >
              {hosts.map((host, idx) => {
                const seat = resolveSeatForHostIndex(hostCount, idx);
                const isActive = !reducedMotion && idx === safeHostIdx;
                return (
                  <PortraitKuromateFigure
                    key={host.id}
                    host={host}
                    index={idx}
                    castStyle={styleConfig.castStyle}
                    artStyle={styleConfig.artStyle}
                    scaleClass={hosts.length === 3 ? "row3" : "row2"}
                    facingBias={resolveLookDirection({
                      hostIndex: idx,
                      activeSpeakerIndex: safeHostIdx,
                      hostCount,
                      elapsedSec,
                      phraseGlance: true,
                    })}
                    isActive={isActive}
                    seat={seat}
                    speech={speechByHostId?.[host.id] ?? CALM_STATIC_SPEECH}
                    elapsedSec={elapsedSec}
                    defsUid={stageUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                  />
                );
              })}
            </div>

            {!isPixelMode ? (
              <div aria-hidden="true" className="sr-only">
                <StudioMicBoom side="left" />
              </div>
            ) : null}

            {!isPixelMode ? (
              <div
                data-studio-desk-ledge="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] aspect-[540/162] w-full"
              >
                <StudioDeskOverlay
                  artStyle={styleConfig.artStyle}
                  castStyle={styleConfig.castStyle}
                  mode={hosts.length === 3 ? "wide-3" : "wide"}
                  isSpeakingLeft={!reducedMotion && safeHostIdx === 0}
                  isSpeakingRight={!reducedMotion && safeHostIdx === hosts.length - 1}
                  defsUid={stageUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={disableTurbulence}
                />
              </div>
            ) : null}

            {!isPixelMode ? (
              <div
                aria-hidden="true"
                data-studio-desk-apron="true"
                className="pointer-events-none absolute inset-x-0 -bottom-[15%] z-[24] h-[16%]"
                style={{ backgroundColor: deskApronColor }}
              />
            ) : null}
          </div>
        </div>
      )}

      {/* 3. VISUAL: Translucent Per-Art-Style Broadcast HUD Overlay on top of Wide or Body-Centered Host Focus */}
      {isVisualOverlayVisible ? (
        <div
          data-portrait-visual-overlay="true"
          className="pointer-events-none absolute inset-x-3 top-3.5 z-30"
        >
          <VisualStudyChartPanel
            artStyle={styleConfig.artStyle}
            castStyle={styleConfig.castStyle}
            turnProgress={turnProgress}
            reducedMotion={reducedMotion}
          />
        </div>
      ) : null}

      {topOverlay}
    </div>
  );
}
