"use client";

import { useId, useRef, type CSSProperties, type RefObject } from "react";
import type { DialogueSegment, Episode, Host } from "@contracts/episode.schema";
import type { PlaybackStatus } from "@/hooks/use-episode-playback";
import { ContextualMonitor } from "@/components/kuro/player/contextual-monitor";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import {
  KuromateHost,
  type KuromateCellVariant,
  type KuromateHostState,
  type KuromateSizeVariant,
} from "@/components/kuro/player/kuromate-host";
import { DEFAULT_STAGE_THEME, type StageTheme } from "@/components/kuro/player/stage-theme";
import { ArtStyleDefs, RISO_PALETTE, StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioDeskOverlay, type StudioDeskMode } from "@/components/kuro/studio/studio-desk-overlay";
import {
  StudioPanoramicRoom,
  type PanoramicCameraMode,
} from "@/components/kuro/studio/studio-panoramic-room";
import type {
  CameraAnchor,
  EditorialShotDecision,
  StudioSeat,
} from "@/lib/experience/editorial-shot-selector";
import {
  computeHostFocusTransform,
  computeWideBroadcastTransform,
  computeWideSvgViewBox,
  resolveWideTransformTransition,
} from "@/lib/experience/art-style-motion";
import {
  resolveLookDirection as computeHostLookDirection,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
import {
  resolveEditorialCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  getFocusSeatCrop,
  getVisualRoomCrop,
  getWideSeatCrop,
  type StudioRoomCrop,
} from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  resolveKuromateVisualIdentityKey,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export type PlayerCamLayout = "solo" | "wide" | "split-vertical" | "stacked-3";

const DEFAULT_IDLE_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.06,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
};

export interface PodcastStageProps {
  episode: Episode;
  currentSegment: DialogueSegment;
  status: PlaybackStatus;
  shotDecision: EditorialShotDecision;
  isSilentFallback?: boolean;
  isInPadding?: boolean;
  isPreparingAudio?: boolean;
  theme?: StageTheme;
  studioStyle?: StudioStyleConfig;
  reducedMotion?: boolean;
  stageRef?: RefObject<HTMLElement | null>;
  speechByHostId?: Readonly<Record<string, SpeechFrameSample>>;
  quantizedElapsedSec?: number;
  pixelFrameKey?: string;
  turnProgress?: number;
  disableTurbulence?: boolean;
  perfGuardState?: "normal" | "degraded";
}

const SEAT_SORT_ORDER: Readonly<Record<StudioSeat, number>> = {
  left: 0,
  center: 1,
  right: 2,
};

function resolvePlayerDeskApronColor(
  artStyle: StudioStyleConfig["artStyle"],
  castStyle: StudioStyleConfig["castStyle"],
): string {
  const isNoir = castStyle === "noir";
  if (artStyle === "risograph") {
    return isNoir ? "#141418" : RISO_PALETTE.cobaltDeep;
  }
  if (artStyle === "sketchbook") {
    return isNoir ? "#CFCFC8" : "#E5DCC9";
  }
  if (isNoir) {
    return "#141418";
  }
  if (artStyle === "claymation") {
    return "#572838";
  }
  return "#4B2230";
}

interface PlayerCameraFeedProps {
  cellId: string | number;
  seat: StudioSeat;
  crop: StudioRoomCrop;
  studioStyle: StudioStyleConfig;
  host: Host;
  hostIndex: number;
  hostState: KuromateHostState;
  lookDirection: "left" | "right" | "center";
  cameraAnchor: CameraAnchor;
  hostCount: 2 | 3;
  sizeVariant: KuromateSizeVariant;
  cellVariant: KuromateCellVariant;
  isAudioOwner: boolean;
  displayName: string;
  speechSample: SpeechFrameSample;
  elapsedSec: number;
  defsUid: string;
  reducedMotion: boolean;
  disableTurbulence?: boolean;
  isPixelMode: boolean;
  cellClassName?: string;
  contentClassName?: string;
  cameraMode: PanoramicCameraMode;
  deskMode: StudioDeskMode;
}

function PlayerCameraFeed({
  cellId,
  seat,
  crop,
  studioStyle,
  host,
  hostIndex,
  hostState,
  lookDirection,
  cameraAnchor,
  hostCount,
  sizeVariant,
  cellVariant,
  isAudioOwner,
  displayName,
  speechSample,
  elapsedSec,
  defsUid,
  reducedMotion,
  disableTurbulence = false,
  isPixelMode,
  cellClassName = "",
  contentClassName = "",
  cameraMode,
  deskMode,
}: PlayerCameraFeedProps) {
  const isSpeaking = hostState === "speaking" || hostState === "captioning";
  const hasFullBleedApron = deskMode !== "strip";
  const deskApronColor = resolvePlayerDeskApronColor(studioStyle.artStyle, studioStyle.castStyle);
  const deskAspectClass =
    deskMode === "solo"
      ? "aspect-[540/162]"
      : deskMode === "split-left" || deskMode === "split-right"
        ? "aspect-[270/145]"
        : "h-4";

  return (
    <div
      data-player-cam-cell={cellId}
      data-room-seat={seat}
      data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
      className={`relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden ${cellClassName}`}
    >
      {!isPixelMode ? (
        <div aria-hidden="true" className="kuro-stage-architecture">
          <div className="kuro-stage-keylight" />
          <div className="kuro-studio-camera-bg absolute -inset-[8%] z-10">
            <StudioPanoramicRoom
              backdrop={studioStyle.backdrop}
              artStyle={studioStyle.artStyle}
              castStyle={studioStyle.castStyle}
              crop={crop}
              cameraMode={cameraMode}
              defsUid={defsUid}
              reducedMotion={reducedMotion}
              disableTurbulence={disableTurbulence}
            />
          </div>
          <div className="kuro-stage-horizon z-10" />
          {studioStyle.artStyle === "risograph" ? (
            <div className="kuro-art-risograph-grain absolute inset-0 z-10" />
          ) : null}
        </div>
      ) : null}

      <div
        className={
          hasFullBleedApron
            ? "pointer-events-none absolute inset-x-0 top-0 bottom-[16%] z-20 flex flex-col justify-end"
            : "relative z-20 flex min-h-0 w-full flex-1 flex-col justify-end"
        }
      >
        <div
          className={`kuro-studio-camera-rig pointer-events-auto relative z-20 flex min-h-0 w-full flex-1 flex-col justify-end ${contentClassName}`}
          style={{ transformOrigin: "50% 85%" }}
        >
          <div className="kuro-studio-camera-fg flex min-h-0 w-full flex-1 flex-col items-center justify-end">
            <KuromateHost
              host={host}
              hostIndex={hostIndex}
              state={hostState}
              lookDirection={lookDirection}
              studioSeat={seat}
              cameraAnchor={cameraAnchor}
              hostCount={hostCount}
              sizeVariant={sizeVariant}
              layoutMode="cell"
              cellVariant={cellVariant}
              isAudioOwner={isAudioOwner}
              castStyle={studioStyle.castStyle}
              artStyle={studioStyle.artStyle}
              displayName={displayName}
              speechSample={speechSample}
              elapsedSec={elapsedSec}
              defsUid={defsUid}
              reducedMotion={reducedMotion}
              hideFigureSvg={isPixelMode}
            />
          </div>
        </div>

        {!isPixelMode ? (
          <div
            aria-hidden="true"
            data-studio-desk-ledge="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-[25] w-full ${deskAspectClass}`}
          >
            <StudioDeskOverlay
              artStyle={studioStyle.artStyle}
              castStyle={studioStyle.castStyle}
              mode={deskMode}
              isSpeakingLeft={deskMode !== "split-right" && isSpeaking}
              isSpeakingRight={deskMode === "split-right" && isSpeaking}
              defsUid={defsUid}
              reducedMotion={reducedMotion}
              disableTurbulence={disableTurbulence}
            />
          </div>
        ) : null}
      </div>

      {hasFullBleedApron && !isPixelMode ? (
        <div
          aria-hidden="true"
          data-player-desk-apron="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[24] h-[17%]"
          style={{ backgroundColor: deskApronColor }}
        />
      ) : null}
    </div>
  );
}

/**
 * Multi-cam Directed Studio Stage (`WP-013A`).
 * Mounts ONE shared `StageArtStyleDefsRoot` and (when `artStyle === "pixel-art"`) ONE
 * stage-level `PixelArtCanvas` rasterizing backdrop + desk + all visible Kuromates cleanly.
 */
export function PodcastStage({
  episode,
  currentSegment,
  status,
  shotDecision,
  isSilentFallback = false,
  isInPadding = false,
  isPreparingAudio = false,
  theme = DEFAULT_STAGE_THEME,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  reducedMotion = false,
  stageRef,
  speechByHostId,
  quantizedElapsedSec = 0,
  pixelFrameKey = "",
  turnProgress = 1,
  disableTurbulence = false,
  perfGuardState = "normal",
}: PodcastStageProps) {
  const stageDefsUid = useId().replace(/:/g, "");
  const pixelSvgRef = useRef<SVGSVGElement | null>(null);
  const pixelDefsUid = `${stageDefsUid}px`;

  const hostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const isPixelMode = studioStyle.artStyle === "pixel-art";
  const hostById = new Map(episode.hosts.map((host) => [host.id, host]));
  const activeSeatIndex = Math.max(
    0,
    episode.hosts.findIndex((host) => host.id === shotDecision.audioOwnerHostId),
  );
  const activeSpeakerHost = hostById.get(shotDecision.audioOwnerHostId) ?? episode.hosts[0];
  const activeSpeakerKey = activeSpeakerHost
    ? resolveKuromateVisualIdentityKey(activeSpeakerHost, activeSeatIndex)
    : "maya";
  const hasVisualCue = currentSegment.visualCue.type !== "none";

  const isSoloFocusShot =
    shotDecision.shotType === "speaker-closeup" ||
    (shotDecision.shotType === "reaction-shot" && shotDecision.hostFraming.length === 1);

  const camLayout: PlayerCamLayout = isSoloFocusShot
    ? "solo"
    : shotDecision.shotType === "two-shot" ||
        (shotDecision.shotType === "reaction-shot" && shotDecision.hostFraming.length > 1)
      ? hostCount === 3
        ? "stacked-3"
        : "split-vertical"
      : "wide";

  const isContinuousPanoramic = camLayout === "wide" || camLayout === "solo";
  const deskApronColor = resolvePlayerDeskApronColor(studioStyle.artStyle, studioStyle.castStyle);
  const wideTransform =
    camLayout === "solo" && !reducedMotion
      ? computeHostFocusTransform(activeSpeakerKey, hostCount, -4.2)
      : computeWideBroadcastTransform(activeSpeakerKey, hostCount, Math.min(0, turnProgress));

  const pixelWideBox =
    isPixelMode && isContinuousPanoramic
      ? computeWideSvgViewBox(
          540,
          960,
          wideTransform.zoom,
          wideTransform.panXPct,
          0.82,
          wideTransform.panYPct,
        )
      : { x: 0, y: 0, width: 540, height: 960 };

  const wideStageStyle: CSSProperties =
    isContinuousPanoramic && !isPixelMode
      ? {
          transform: `scale(${wideTransform.zoom}) translate(${wideTransform.panXPct}%, ${wideTransform.panYPct}%)`,
          transformOrigin: "50% 82%",
          transition: resolveWideTransformTransition(studioStyle.artStyle, reducedMotion),
        }
      : {
          transform: "none",
        };

  const rawCameraInstruction = resolveEditorialCameraInstruction(shotDecision, studioStyle.artStyle);
  const cameraInstruction =
    shotDecision.shotType === "visual-explanation" || camLayout !== "solo"
      ? {
          ...rawCameraInstruction,
          zoom: 1,
          panXPercent: 0,
          panYPercent: 0,
          backdropParallaxXPercent: 0,
          foregroundParallaxXPercent: 0,
          roomRotateYDeg: 0,
        }
      : rawCameraInstruction;
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion);
  const stageVars = {
    "--active-host-accent": activeSpeakerHost?.accentColor ?? "#c2552b",
    ...cameraVars,
  } as CSSProperties;

  function resolveHostState(hostId: string): KuromateHostState {
    if (isPreparingAudio) return "idle";
    if (status === "complete") return "complete";
    const isOwner = hostId === shotDecision.audioOwnerHostId;
    const isReactor = hostId === shotDecision.reactionIndicatorHostId;

    if (status === "playing") {
      if (isInPadding) {
        return isReactor ? "reacting" : "listening";
      }
      if (isOwner) {
        return isSilentFallback ? "captioning" : "speaking";
      }
      if (isReactor) return "reacting";
      return "listening";
    }
    if (status === "paused" && isOwner) return "paused";
    if (isReactor && !isOwner) return "reacting";
    return "idle";
  }

  function resolveSizeVariant(): KuromateSizeVariant {
    if (camLayout === "solo") return "closeup";
    if (hostCount === 3) return "compact";
    return "standard";
  }

  const sizeVariant = resolveSizeVariant();

  function resolveHostLookDirection(globalSeatIdx: number): "left" | "right" | "center" {
    return computeHostLookDirection({
      hostIndex: globalSeatIdx,
      activeSpeakerIndex: activeSeatIndex,
      hostCount,
      isSoloFocus: camLayout === "solo",
    });
  }

  function resolveSeatForHost(host: Host, index: number): StudioSeat {
    return (
      shotDecision.studioSeats[host.id] ??
      (hostCount === 3
        ? index === 0
          ? "left"
          : index === 1
            ? "center"
            : "right"
        : index === 0
          ? "left"
          : "right")
    );
  }

  function resolveCameraAnchorForSeat(seat: StudioSeat): CameraAnchor {
    if (hostCount === 3) {
      return seat === "left" ? "wide-left" : seat === "center" ? "wide-center" : "wide-right";
    }
    return seat === "left" ? "two-shot-left" : "two-shot-right";
  }

  const orderedCast = episode.hosts
    .map((host, globalSeatIdx) => ({
      host,
      globalSeatIdx,
      seat: resolveSeatForHost(host, globalSeatIdx),
    }))
    .sort((a, b) => SEAT_SORT_ORDER[a.seat] - SEAT_SORT_ORDER[b.seat]);

  const focusedHost =
    hostById.get(shotDecision.cameraFocusHostId) ?? activeSpeakerHost ?? episode.hosts[0];
  const focusedGlobalIdx = Math.max(
    0,
    episode.hosts.findIndex((candidate) => candidate.id === focusedHost?.id),
  );
  const focusedSeat: StudioSeat = focusedHost
    ? resolveSeatForHost(focusedHost, focusedGlobalIdx)
    : shotDecision.speakerStudioSeat;

  const pixelCompositeKey = `${studioStyle.artStyle}|${studioStyle.backdrop}|${studioStyle.castStyle}|${camLayout}|${focusedSeat}|${currentSegment.id}|${status}|${pixelWideBox.x},${pixelWideBox.y},${pixelWideBox.width}|${pixelFrameKey}`;

  return (
    <section
      ref={stageRef}
      aria-label="Kuro portrait podcast studio"
      data-stage-theme={theme}
      data-art-style={studioStyle.artStyle}
      data-studio-backdrop={studioStyle.backdrop}
      data-cast-style={studioStyle.castStyle}
      data-hosts={hostCount}
      data-playback={status}
      data-editorial-shot={shotDecision.shotType}
      data-player-cam-layout={camLayout}
      data-audio-owner={shotDecision.audioOwnerHostId}
      data-speaker-seat={shotDecision.speakerStudioSeat}
      data-speaker-anchor={shotDecision.speakerCameraAnchor}
      data-has-visual={hasVisualCue ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-perf-guard={perfGuardState}
      style={stageVars}
      className={`kuro-studio-stage kuro-art-${studioStyle.artStyle} relative flex min-h-0 flex-1 flex-col overflow-hidden text-[var(--kuro-studio-ink)]`}
    >
      {/* Single stage-root shared <defs> */}
      <StageArtStyleDefsRoot
        uid={stageDefsUid}
        artStyle={studioStyle.artStyle}
        isNoir={studioStyle.castStyle === "noir"}
        reducedMotion={reducedMotion}
        disableTurbulence={disableTurbulence}
      />

      {/* Stage-Level Pixel Art Complete Composite (mounts ONLY when artStyle === "pixel-art") */}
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
              isNoir={studioStyle.castStyle === "noir"}
              reducedMotion={reducedMotion}
              disableTurbulence={disableTurbulence}
            />
            {isContinuousPanoramic ? (
              <g>
                <StudioPanoramicRoom
                  backdrop={studioStyle.backdrop}
                  artStyle="pixel-art"
                  castStyle={studioStyle.castStyle}
                  crop={getVisualRoomCrop()}
                  cameraMode={orderedCast.length === 3 ? "wide-3" : "wide"}
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={disableTurbulence}
                  embedded
                  embeddedBox={{ x: 0, y: 0, width: 540, height: 960 }}
                />
                {orderedCast.map(({ host, globalSeatIdx, seat }, idx) => {
                  const hostState = resolveHostState(host.id);
                  const isTalking = hostState === "speaking" || hostState === "captioning";
                  const figH = orderedCast.length === 3 ? 236 : 284;
                  const figW = (figH * 260) / 320;
                  const cx =
                    orderedCast.length === 3
                      ? idx === 0
                        ? 112
                        : idx === 1
                          ? 270
                          : 428
                      : idx === 0
                        ? 154
                        : 386;
                  return (
                    <KuromateCharacterSvg
                      key={host.id}
                      host={host}
                      hostIndex={globalSeatIdx}
                      castStyle={studioStyle.castStyle}
                      artStyle="pixel-art"
                      speech={speechByHostId?.[host.id] ?? DEFAULT_IDLE_SPEECH}
                      isSpeaking={isTalking}
                      lookDirection={resolveHostLookDirection(globalSeatIdx)}
                      elapsedSec={quantizedElapsedSec}
                      seatSide={seat}
                      defsUid={pixelDefsUid}
                      reducedMotion={reducedMotion}
                      disableTurbulence={disableTurbulence}
                      embedded
                      embeddedBox={{
                        x: cx - figW / 2,
                        y: 750 - figH,
                        width: figW,
                        height: figH,
                      }}
                    />
                  );
                })}
                <rect x="0" y="798" width="540" height="164" fill={deskApronColor} />
                <StudioDeskOverlay
                  artStyle="pixel-art"
                  castStyle={studioStyle.castStyle}
                  mode={orderedCast.length === 3 ? "wide-3" : "wide"}
                  isSpeakingLeft={resolveHostState(orderedCast[0]?.host.id ?? "") === "speaking"}
                  isSpeakingRight={resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "speaking"}
                  defsUid={pixelDefsUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={disableTurbulence}
                  embedded
                  embeddedBox={{ x: 0, y: 644, width: 540, height: 162 }}
                />
              </g>
            ) : camLayout === "stacked-3" ? (
              <g>
                <rect x="0" y="0" width="540" height="960" fill="#0D0B0A" />
                {orderedCast.map(({ host: rowHost, seat }, rowIdx) => {
                  const rowCount = orderedCast.length;
                  const rowH = 792 / rowCount;
                  const rowY = rowIdx * rowH;
                  const rowClipId = `px-player-stacked3-${pixelDefsUid}-${rowIdx}`;
                  const benchW = 832;
                  const benchX = rowIdx === 0 ? -11 : rowIdx === 1 ? -146 : -281;
                  const figH = rowH * 0.86;
                  const figW = (figH * 260) / 320;
                  const deskH = rowH * 0.34;
                  const deskY = rowY + rowH - deskH;
                  return (
                    <g key={rowHost.id}>
                      <defs>
                        <clipPath id={rowClipId}>
                          <rect x="0" y={rowY} width="540" height={rowH} />
                        </clipPath>
                      </defs>
                      <g clipPath={`url(#${rowClipId})`}>
                        <StudioPanoramicRoom
                          backdrop={studioStyle.backdrop}
                          artStyle="pixel-art"
                          castStyle={studioStyle.castStyle}
                          crop={getWideSeatCrop(hostCount, seat)}
                          cameraMode="stacked-3"
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{ x: 0, y: rowY, width: 540, height: rowH }}
                        />
                        {orderedCast.map(({ host: castHost, globalSeatIdx, seat: castSeat }, castIdx) => {
                          const castState = resolveHostState(castHost.id);
                          const cx =
                            benchX +
                            benchW * (castIdx === 0 ? 0.24 : castIdx === 1 ? 0.5 : 0.76);
                          return (
                            <KuromateCharacterSvg
                              key={`${rowHost.id}-${castHost.id}`}
                              host={castHost}
                              hostIndex={globalSeatIdx}
                              castStyle={studioStyle.castStyle}
                              artStyle="pixel-art"
                              speech={speechByHostId?.[castHost.id] ?? DEFAULT_IDLE_SPEECH}
                              isSpeaking={castState === "speaking" || castState === "captioning"}
                              lookDirection={resolveHostLookDirection(globalSeatIdx)}
                              elapsedSec={quantizedElapsedSec}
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
                          castStyle={studioStyle.castStyle}
                          mode="wide-3"
                          isSpeakingLeft={
                            resolveHostState(orderedCast[0]?.host.id ?? "") === "speaking" ||
                            resolveHostState(orderedCast[0]?.host.id ?? "") === "captioning"
                          }
                          isSpeakingRight={
                            resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "speaking" ||
                            resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "captioning"
                          }
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                          embedded
                          embeddedBox={{ x: benchX, y: deskY, width: benchW, height: deskH }}
                        />
                      </g>
                      {rowIdx > 0 ? <rect x="0" y={rowY - 2} width="540" height="4" fill="#111014" /> : null}
                    </g>
                  );
                })}
              </g>
            ) : (
              <g>
                {orderedCast.map(({ host, globalSeatIdx, seat }, colIdx) => {
                  const colCount = orderedCast.length;
                  const colW = 540 / colCount;
                  const colX = colIdx * colW;
                  const figW = colCount === 2 ? colW * 1.24 : colW * 0.88;
                  const figH = (figW * 320) / 260;
                  const hostState = resolveHostState(host.id);
                  const splitCam: PanoramicCameraMode =
                    colIdx === 0 ? "split-left" : colIdx === colCount - 1 ? "split-right" : "wide";
                  const splitDesk: StudioDeskMode =
                    colCount === 2 ? (colIdx === 0 ? "split-left" : "split-right") : "strip";
                  const isTalking = hostState === "speaking" || hostState === "captioning";
                  const splitClipId = `px-player-split-${pixelDefsUid}-${colIdx}`;
                  return (
                    <g key={host.id}>
                      <defs>
                        <clipPath id={splitClipId}>
                          <rect x={colX} y="0" width={colW} height="960" />
                        </clipPath>
                      </defs>
                      <g clipPath={`url(#${splitClipId})`}>
                        <StudioPanoramicRoom
                          backdrop={studioStyle.backdrop}
                          artStyle="pixel-art"
                          castStyle={studioStyle.castStyle}
                          crop={getFocusSeatCrop(seat)}
                          cameraMode={splitCam}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          embedded
                          embeddedBox={{ x: colX, y: 0, width: colW, height: 960 }}
                        />
                        <KuromateCharacterSvg
                          host={host}
                          hostIndex={globalSeatIdx}
                          castStyle={studioStyle.castStyle}
                          artStyle="pixel-art"
                          speech={speechByHostId?.[host.id] ?? DEFAULT_IDLE_SPEECH}
                          isSpeaking={isTalking}
                          lookDirection={resolveHostLookDirection(globalSeatIdx)}
                          elapsedSec={quantizedElapsedSec}
                          seatSide={seat}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          embedded
                          embeddedBox={{
                            x: colX + (colW - figW) / 2,
                            y: (colCount === 3 ? 758 : 759) - figH,
                            width: figW,
                            height: figH,
                          }}
                        />
                        <rect x={colX} y="798" width={colW} height="164" fill={deskApronColor} />
                        <StudioDeskOverlay
                          artStyle="pixel-art"
                          castStyle={studioStyle.castStyle}
                          mode={splitDesk}
                          isSpeakingLeft={splitDesk === "split-left" && isTalking}
                          isSpeakingRight={splitDesk === "split-right" && isTalking}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          embedded
                          embeddedBox={
                            colCount === 2
                              ? { x: colX, y: 660, width: colW, height: 145 }
                              : { x: colX, y: 740, width: colW, height: 60 }
                          }
                        />
                      </g>
                      {colIdx > 0 ? <rect x={colX - 2} y="0" width="4" height="960" fill="#111014" /> : null}
                    </g>
                  );
                })}
              </g>
            )}
          </svg>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            <div
              data-wide-camera-layer={isPixelMode && isContinuousPanoramic ? "true" : undefined}
              data-wide-camera-zoom={isContinuousPanoramic ? wideTransform.zoom : undefined}
              data-wide-camera-pan={isContinuousPanoramic ? wideTransform.panXPct : undefined}
              data-wide-camera-pan-y={isContinuousPanoramic ? wideTransform.panYPct : undefined}
              className="h-full w-full"
            >
              <PixelArtCanvas
                sourceRef={pixelSvgRef}
                triggerKey={pixelCompositeKey}
                defaultWidth={150}
                defaultHeight={234}
                maxLongEdge={266}
              />
            </div>
          </div>
        </>
      ) : null}

      {/* Depth Planes 1 & 3: Directed Multi-Camera Studio Feeds & Accessible Host Wrappers */}
      <div className="kuro-stage-hosts-zone isolate relative z-20 flex min-h-0 flex-1 flex-col">
        {isContinuousPanoramic ? (
          <div
            key="player-panoramic-continuous"
            data-wide-camera-layer={!isPixelMode ? "true" : undefined}
            data-player-wide-broadcast="true"
            data-player-cam-cell={camLayout === "solo" ? "solo" : "wide"}
            data-wide-camera-zoom={wideTransform.zoom}
            data-wide-camera-pan={wideTransform.panXPct}
            data-wide-camera-pan-y={wideTransform.panYPct}
            style={isPixelMode ? undefined : wideStageStyle}
            className="relative flex min-h-0 w-full flex-1 flex-col justify-end overflow-visible"
          >
            {!isPixelMode ? (
              <div aria-hidden="true" className="kuro-stage-architecture">
                <div className="kuro-stage-keylight" />
                <div className="kuro-studio-camera-bg absolute -inset-[8%] z-10">
                  <StudioPanoramicRoom
                    backdrop={studioStyle.backdrop}
                    artStyle={studioStyle.artStyle}
                    castStyle={studioStyle.castStyle}
                    crop={getVisualRoomCrop()}
                    cameraMode={hostCount === 3 ? "wide-3" : "wide"}
                    defsUid={stageDefsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                  />
                </div>
                <div className="kuro-stage-horizon z-10" />
                {studioStyle.artStyle === "risograph" ? (
                  <div className="kuro-art-risograph-grain absolute inset-0 z-10" />
                ) : null}
              </div>
            ) : null}

            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[16%] z-20 flex flex-col justify-end">
              <div
                className="kuro-studio-camera-rig pointer-events-auto relative z-20 flex min-h-0 w-full flex-1 flex-col justify-end pb-[10.5%]"
                style={{ transformOrigin: "50% 85%" }}
              >
                <div className="kuro-studio-camera-fg flex min-h-0 w-full flex-1 items-end justify-center px-1">
                  {orderedCast.map(({ host, globalSeatIdx, seat }) => {
                    const hostState = resolveHostState(host.id);
                    return (
                      <KuromateHost
                        key={host.id}
                        host={host}
                        hostIndex={globalSeatIdx}
                        state={hostState}
                        lookDirection={resolveHostLookDirection(globalSeatIdx)}
                        studioSeat={seat}
                        cameraAnchor={resolveCameraAnchorForSeat(seat)}
                        hostCount={hostCount}
                        sizeVariant={hostCount === 3 ? "compact" : "standard"}
                        layoutMode="cell"
                        cellVariant={hostCount === 3 ? "stacked-3" : "stacked-2"}
                        isAudioOwner={host.id === shotDecision.audioOwnerHostId}
                        castStyle={studioStyle.castStyle}
                        artStyle={studioStyle.artStyle}
                        displayName={resolveKuromateDisplayName(
                          host,
                          studioStyle.displayNames,
                          globalSeatIdx,
                        )}
                        speechSample={speechByHostId?.[host.id] ?? DEFAULT_IDLE_SPEECH}
                        elapsedSec={quantizedElapsedSec}
                        defsUid={stageDefsUid}
                        reducedMotion={reducedMotion}
                        hideFigureSvg={isPixelMode}
                      />
                    );
                  })}
                </div>
              </div>

              {!isPixelMode ? (
                <div
                  aria-hidden="true"
                  data-studio-desk-ledge="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] aspect-[540/162] w-full"
                >
                  <StudioDeskOverlay
                    artStyle={studioStyle.artStyle}
                    castStyle={studioStyle.castStyle}
                    mode={hostCount === 3 ? "wide-3" : "wide"}
                    isSpeakingLeft={
                      resolveHostState(orderedCast[0]?.host.id ?? "") === "speaking" ||
                      resolveHostState(orderedCast[0]?.host.id ?? "") === "captioning"
                    }
                    isSpeakingRight={
                      resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "speaking" ||
                      resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "captioning"
                    }
                    defsUid={stageDefsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                  />
                </div>
              ) : null}
            </div>

            {!isPixelMode ? (
              <div
                aria-hidden="true"
                data-player-desk-apron="true"
                className="pointer-events-none absolute inset-x-0 -bottom-[14%] z-[24] h-[31%]"
                style={{ backgroundColor: deskApronColor }}
              />
            ) : null}
          </div>
        ) : camLayout === "stacked-3" ? (
          <div
            data-player-cam-stacked="true"
            className="grid min-h-0 w-full flex-1 grid-rows-3 bg-[#0D0B0A] pb-[148px]"
          >
            {orderedCast.map(({ host: rowHost, seat }, rowIdx) => {
              const crop = getWideSeatCrop(hostCount, seat);
              const benchLeftPct = rowIdx === 0 ? "-2%" : rowIdx === 1 ? "-27%" : "-52%";
              return (
                <div
                  key={rowHost.id}
                  data-player-cam-cell={rowIdx}
                  data-room-seat={seat}
                  data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
                  className={`relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden ${
                    rowIdx > 0 && !isPixelMode ? "kuro-portrait-cam-divider" : ""
                  }`}
                >
                  {!isPixelMode ? (
                    <div aria-hidden="true" className="kuro-stage-architecture">
                      <div className="kuro-stage-keylight" />
                      <div className="kuro-studio-camera-bg absolute inset-0 z-10">
                        <StudioPanoramicRoom
                          backdrop={studioStyle.backdrop}
                          artStyle={studioStyle.artStyle}
                          castStyle={studioStyle.castStyle}
                          crop={crop}
                          cameraMode="stacked-3"
                          defsUid={stageDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                        />
                      </div>
                      <div className="kuro-stage-horizon z-10" />
                      {studioStyle.artStyle === "risograph" ? (
                        <div className="kuro-art-risograph-grain absolute inset-0 z-10" />
                      ) : null}
                    </div>
                  ) : null}

                  {/* Static Multi-Cam Crop of FULL Continuous 3-Host Bench + Desk/Laptop/Mics (ZERO panning) */}
                  <div
                    data-multicam-bench-row={rowIdx}
                    style={{ left: benchLeftPct }}
                    className={`pointer-events-none absolute inset-y-0 z-20 w-[154%] ${
                      isPixelMode ? "opacity-0" : ""
                    }`}
                  >
                    <div className="kuro-studio-camera-fg absolute inset-x-0 top-0 bottom-[9%] z-20 flex items-end justify-center">
                      {orderedCast.map(({ host: castHost, globalSeatIdx, seat: castSeat }) => {
                        const castState = resolveHostState(castHost.id);
                        return (
                          <div
                            key={`${rowHost.id}-${castHost.id}`}
                            className="flex h-[86%] items-end justify-center"
                          >
                            <KuromateHost
                              host={castHost}
                              hostIndex={globalSeatIdx}
                              state={castState}
                              lookDirection={resolveHostLookDirection(globalSeatIdx)}
                              studioSeat={castSeat}
                              cameraAnchor={resolveCameraAnchorForSeat(castSeat)}
                              hostCount={hostCount}
                              sizeVariant="compact"
                              layoutMode="cell"
                              cellVariant="stacked-3"
                              isAudioOwner={castHost.id === shotDecision.audioOwnerHostId}
                              isOffCamera={castHost.id !== rowHost.id}
                              castStyle={studioStyle.castStyle}
                              artStyle={studioStyle.artStyle}
                              displayName={resolveKuromateDisplayName(
                                castHost,
                                studioStyle.displayNames,
                                globalSeatIdx,
                              )}
                              speechSample={speechByHostId?.[castHost.id] ?? DEFAULT_IDLE_SPEECH}
                              elapsedSec={quantizedElapsedSec}
                              defsUid={stageDefsUid}
                              reducedMotion={reducedMotion}
                              hideFigureSvg={isPixelMode}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {!isPixelMode ? (
                      <div
                        aria-hidden="true"
                        data-studio-desk-ledge="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-[25] h-[34%] w-full"
                      >
                        <StudioDeskOverlay
                          artStyle={studioStyle.artStyle}
                          castStyle={studioStyle.castStyle}
                          mode="wide-3"
                          isSpeakingLeft={
                            resolveHostState(orderedCast[0]?.host.id ?? "") === "speaking" ||
                            resolveHostState(orderedCast[0]?.host.id ?? "") === "captioning"
                          }
                          isSpeakingRight={
                            resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "speaking" ||
                            resolveHostState(orderedCast[orderedCast.length - 1]?.host.id ?? "") === "captioning"
                          }
                          defsUid={stageDefsUid}
                          reducedMotion={reducedMotion}
                          disableTurbulence={disableTurbulence}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            data-player-cam-split="true"
            className={`relative grid min-h-0 w-full flex-1 ${hostCount === 3 ? "grid-cols-3" : "grid-cols-2"}`}
          >
            {orderedCast.map(({ host, globalSeatIdx, seat }, colIdx) => {
              const hostState = resolveHostState(host.id);
              const splitCam: PanoramicCameraMode =
                colIdx === 0 ? "split-left" : colIdx === orderedCast.length - 1 ? "split-right" : "wide";
              const splitDesk: StudioDeskMode =
                orderedCast.length === 2 ? (colIdx === 0 ? "split-left" : "split-right") : "strip";
              return (
                <PlayerCameraFeed
                  key={host.id}
                  cellId={colIdx}
                  seat={seat}
                  crop={getFocusSeatCrop(seat)}
                  studioStyle={studioStyle}
                  host={host}
                  hostIndex={globalSeatIdx}
                  hostState={hostState}
                  lookDirection={resolveHostLookDirection(globalSeatIdx)}
                  cameraAnchor={resolveCameraAnchorForSeat(seat)}
                  hostCount={hostCount}
                  sizeVariant={sizeVariant}
                  cellVariant={hostCount === 3 ? "split-3" : "split-2"}
                  isAudioOwner={host.id === shotDecision.audioOwnerHostId}
                  displayName={resolveKuromateDisplayName(
                    host,
                    studioStyle.displayNames,
                    globalSeatIdx,
                  )}
                  speechSample={speechByHostId?.[host.id] ?? DEFAULT_IDLE_SPEECH}
                  elapsedSec={quantizedElapsedSec}
                  defsUid={stageDefsUid}
                  reducedMotion={reducedMotion}
                  isPixelMode={isPixelMode}
                  cellClassName={colIdx > 0 && !isPixelMode ? "kuro-player-cam-divider-v" : ""}
                  contentClassName={orderedCast.length === 3 ? "px-1 pt-14 pb-2" : "px-1 pt-14 pb-[18.5%]"}
                  cameraMode={splitCam}
                  deskMode={splitDesk}
                />
              );
            })}
            {orderedCast.slice(1).map((entry, idx) => (
              <div
                key={`split-seam-${entry.host.id}`}
                aria-hidden="true"
                data-player-split-seam="true"
                className="pointer-events-none absolute inset-y-0 z-[25] w-[3px] -translate-x-1/2 bg-[#111014] shadow-[inset_1px_0_0_rgba(255,255,255,0.12)]"
                style={{ left: `${((idx + 1) * 100) / orderedCast.length}%` }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Depth Plane 2 (Overlay): Translucent Broadcast HUD Contextual Visual / Equalizer Silhouette */}
      <div className="kuro-stage-visual-zone pointer-events-none absolute inset-x-3 top-[calc(max(0.45rem,env(safe-area-inset-top))+3.6rem)] z-30 isolate">
        <ContextualMonitor
          visualCue={currentSegment.visualCue}
          isPlaying={status === "playing" && !isPreparingAudio}
          priority={shotDecision.visualPriority}
          speakerAnchor={shotDecision.speakerCameraAnchor}
          artStyle={studioStyle.artStyle}
          castStyle={studioStyle.castStyle}
          turnProgress={turnProgress}
          reducedMotion={reducedMotion}
        />
      </div>
    </section>
  );
}
