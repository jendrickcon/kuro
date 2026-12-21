"use client";

import type { Episode, Host } from "@contracts/episode.schema";
import { ArtStyleDefs, RISO_PALETTE } from "@/components/kuro/studio/art-style-defs";
import { StudioDeskOverlay, type StudioDeskMode } from "@/components/kuro/studio/studio-desk-overlay";
import {
  StudioPanoramicRoom,
  type PanoramicCameraMode,
} from "@/components/kuro/studio/studio-panoramic-room";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import type {
  EditorialShotDecision,
  StudioSeat,
} from "@/lib/experience/editorial-shot-selector";
import {
  computeHostFocusTransform,
  computeWideBroadcastTransform,
  computeWideSvgViewBox,
} from "@/lib/experience/art-style-motion";
import {
  resolveLookDirection as computeHostLookDirection,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
import {
  getFocusSeatCrop,
  getVisualRoomCrop,
  getWideSeatCrop,
} from "@/lib/experience/studio-room";
import {
  resolveKuromateVisualIdentityKey,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export type CompositeCamLayout = "solo" | "wide" | "split-vertical" | "stacked-3";

const DEFAULT_IDLE_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.06,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
};

const SEAT_SORT_ORDER: Readonly<Record<StudioSeat, number>> = {
  left: 0,
  center: 1,
  right: 2,
};

export function resolveCompositeDeskApronColor(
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

export function resolveCompositeCamLayout(
  hostCount: 2 | 3,
  shotDecision: EditorialShotDecision,
): CompositeCamLayout {
  const isSoloFocusShot =
    shotDecision.shotType === "speaker-closeup" ||
    (shotDecision.shotType === "reaction-shot" && shotDecision.hostFraming.length === 1);
  if (isSoloFocusShot) return "solo";
  if (
    shotDecision.shotType === "two-shot" ||
    (shotDecision.shotType === "reaction-shot" && shotDecision.hostFraming.length > 1)
  ) {
    return hostCount === 3 ? "stacked-3" : "split-vertical";
  }
  return "wide";
}

export interface StudioStageCompositeSvgProps {
  episode: Episode;
  studioStyle: StudioStyleConfig;
  shotDecision: EditorialShotDecision;
  speechByHostId: Readonly<Record<string, SpeechFrameSample>>;
  elapsedSec: number;
  turnProgress: number;
  isSpeakingActive: boolean;
  defsUid?: string;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
  width?: number;
  height?: number;
}

/**
 * Single self-contained `<svg viewBox="0 0 540 960">` broadcast stage compositor
 * shared directly for 1:1 exact live-SVG MP4 frame rasterization across all 6 Art Styles,
 * 6 Cast Styles, 4 Backdrops, 2/3 hosts, Wide/Wide-3/Solo/Split-2/Stacked-3 layouts,
 * camera zoom/pan framing, and all 9 lip-sync visemes.
 */
export function StudioStageCompositeSvg({
  episode,
  studioStyle,
  shotDecision,
  speechByHostId,
  elapsedSec,
  turnProgress,
  isSpeakingActive,
  defsUid = "kuroexp",
  reducedMotion = false,
  disableTurbulence = false,
  width = 540,
  height = 960,
}: StudioStageCompositeSvgProps) {
  const hostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const isPixel = studioStyle.artStyle === "pixel-art";
  const isNoir = studioStyle.castStyle === "noir";
  const deskApronColor = resolveCompositeDeskApronColor(
    studioStyle.artStyle,
    studioStyle.castStyle,
  );

  const hostById = new Map(episode.hosts.map((host) => [host.id, host]));
  const activeSeatIndex = Math.max(
    0,
    episode.hosts.findIndex((host) => host.id === shotDecision.audioOwnerHostId),
  );
  const activeSpeakerHost = hostById.get(shotDecision.audioOwnerHostId) ?? episode.hosts[0];
  const activeSpeakerKey = activeSpeakerHost
    ? resolveKuromateVisualIdentityKey(activeSpeakerHost, activeSeatIndex)
    : "maya";

  const camLayout = resolveCompositeCamLayout(hostCount, shotDecision);
  const isContinuousPanoramic = camLayout === "wide" || camLayout === "solo";

  const cameraTransform =
    camLayout === "solo" && !reducedMotion
      ? computeHostFocusTransform(activeSpeakerKey, hostCount, -4.2)
      : computeWideBroadcastTransform(activeSpeakerKey, hostCount, Math.min(0, turnProgress));

  const viewBox = isContinuousPanoramic
    ? computeWideSvgViewBox(
        540,
        960,
        cameraTransform.zoom,
        cameraTransform.panXPct,
        0.82,
        cameraTransform.panYPct,
      )
    : { x: 0, y: 0, width: 540, height: 960 };

  const resolveSeatForHost = (host: Host, index: number): StudioSeat =>
    shotDecision.studioSeats[host.id] ??
    (hostCount === 3
      ? index === 0
        ? "left"
        : index === 1
          ? "center"
          : "right"
      : index === 0
        ? "left"
        : "right");

  const orderedCast = episode.hosts
    .map((host, globalSeatIdx) => ({
      host,
      globalSeatIdx,
      seat: resolveSeatForHost(host, globalSeatIdx),
    }))
    .sort((a, b) => SEAT_SORT_ORDER[a.seat] - SEAT_SORT_ORDER[b.seat]);

  const isHostTalking = (hostId: string) =>
    isSpeakingActive && hostId === shotDecision.audioOwnerHostId;

  const resolveLook = (globalSeatIdx: number): "left" | "right" | "center" =>
    computeHostLookDirection({
      hostIndex: globalSeatIdx,
      activeSpeakerIndex: activeSeatIndex,
      hostCount,
      isSoloFocus: camLayout === "solo",
    });

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.width.toFixed(1)} ${viewBox.height.toFixed(1)}`}
      shapeRendering={isPixel ? "crispEdges" : undefined}
    >
      <ArtStyleDefs
        uid={defsUid}
        artStyle={studioStyle.artStyle}
        inkColor={RISO_PALETTE.indigo}
        accentColor={RISO_PALETTE.coral}
        isNoir={isNoir}
        reducedMotion={reducedMotion}
        disableTurbulence={disableTurbulence}
      />

      {isContinuousPanoramic ? (
        <g>
          <StudioPanoramicRoom
            backdrop={studioStyle.backdrop}
            artStyle={studioStyle.artStyle}
            castStyle={studioStyle.castStyle}
            crop={getVisualRoomCrop()}
            cameraMode={orderedCast.length === 3 ? "wide-3" : "wide"}
            defsUid={defsUid}
            reducedMotion={reducedMotion}
            disableTurbulence={disableTurbulence}
            embedded
            embeddedBox={{ x: 0, y: 0, width: 540, height: 960 }}
          />
          {orderedCast.map(({ host, globalSeatIdx, seat }, idx) => {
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
                artStyle={studioStyle.artStyle}
                speech={speechByHostId[host.id] ?? DEFAULT_IDLE_SPEECH}
                isSpeaking={isHostTalking(host.id)}
                lookDirection={resolveLook(globalSeatIdx)}
                elapsedSec={elapsedSec}
                seatSide={seat}
                defsUid={defsUid}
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
            artStyle={studioStyle.artStyle}
            castStyle={studioStyle.castStyle}
            mode={orderedCast.length === 3 ? "wide-3" : "wide"}
            isSpeakingLeft={isHostTalking(orderedCast[0]?.host.id ?? "")}
            isSpeakingRight={isHostTalking(orderedCast[orderedCast.length - 1]?.host.id ?? "")}
            defsUid={defsUid}
            reducedMotion={reducedMotion}
            disableTurbulence={disableTurbulence}
            embedded
            embeddedBox={{ x: 0, y: 644, width: 540, height: 162 }}
          />
        </g>
      ) : camLayout === "stacked-3" ? (
        <g>
          <rect x="0" y="0" width="540" height="960" fill={deskApronColor} />
          {orderedCast.map(({ host: rowHost, seat }, rowIdx) => {
            const rowCount = orderedCast.length;
            const rowH = 792 / rowCount;
            const rowY = rowIdx * rowH;
            const rowClipId = `exp-stacked3-${defsUid}-${rowIdx}`;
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
                    artStyle={studioStyle.artStyle}
                    castStyle={studioStyle.castStyle}
                    crop={getWideSeatCrop(hostCount, seat)}
                    cameraMode="stacked-3"
                    defsUid={defsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                    embedded
                    embeddedBox={{ x: 0, y: rowY, width: 540, height: rowH }}
                  />
                  {orderedCast.map(({ host: castHost, globalSeatIdx, seat: castSeat }, castIdx) => {
                    const cx =
                      benchX +
                      benchW * (castIdx === 0 ? 0.24 : castIdx === 1 ? 0.5 : 0.76);
                    return (
                      <KuromateCharacterSvg
                        key={`${rowHost.id}-${castHost.id}`}
                        host={castHost}
                        hostIndex={globalSeatIdx}
                        castStyle={studioStyle.castStyle}
                        artStyle={studioStyle.artStyle}
                        speech={speechByHostId[castHost.id] ?? DEFAULT_IDLE_SPEECH}
                        isSpeaking={isHostTalking(castHost.id)}
                        lookDirection={resolveLook(globalSeatIdx)}
                        elapsedSec={elapsedSec}
                        seatSide={castSeat}
                        defsUid={defsUid}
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
                    artStyle={studioStyle.artStyle}
                    castStyle={studioStyle.castStyle}
                    mode="wide-3"
                    isSpeakingLeft={isHostTalking(orderedCast[0]?.host.id ?? "")}
                    isSpeakingRight={isHostTalking(orderedCast[orderedCast.length - 1]?.host.id ?? "")}
                    defsUid={defsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                    embedded
                    embeddedBox={{ x: benchX, y: deskY, width: benchW, height: deskH }}
                  />
                </g>
                {rowIdx > 0 ? (
                  <rect x="0" y={rowY - 2} width="540" height="4" fill="#111014" />
                ) : null}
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
            const splitCam: PanoramicCameraMode =
              colIdx === 0 ? "split-left" : colIdx === colCount - 1 ? "split-right" : "wide";
            const splitDesk: StudioDeskMode =
              colCount === 2 ? (colIdx === 0 ? "split-left" : "split-right") : "strip";
            const talking = isHostTalking(host.id);
            const splitClipId = `exp-split-${defsUid}-${colIdx}`;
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
                    artStyle={studioStyle.artStyle}
                    castStyle={studioStyle.castStyle}
                    crop={getFocusSeatCrop(seat)}
                    cameraMode={splitCam}
                    defsUid={defsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                    embedded
                    embeddedBox={{ x: colX, y: 0, width: colW, height: 960 }}
                  />
                  <KuromateCharacterSvg
                    host={host}
                    hostIndex={globalSeatIdx}
                    castStyle={studioStyle.castStyle}
                    artStyle={studioStyle.artStyle}
                    speech={speechByHostId[host.id] ?? DEFAULT_IDLE_SPEECH}
                    isSpeaking={talking}
                    lookDirection={resolveLook(globalSeatIdx)}
                    elapsedSec={elapsedSec}
                    seatSide={seat}
                    defsUid={defsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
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
                    artStyle={studioStyle.artStyle}
                    castStyle={studioStyle.castStyle}
                    mode={splitDesk}
                    isSpeakingLeft={splitDesk === "split-left" && talking}
                    isSpeakingRight={splitDesk === "split-right" && talking}
                    defsUid={defsUid}
                    reducedMotion={reducedMotion}
                    disableTurbulence={disableTurbulence}
                    embedded
                    embeddedBox={
                      colCount === 2
                        ? { x: colX, y: 660, width: colW, height: 145 }
                        : { x: colX, y: 740, width: colW, height: 60 }
                    }
                  />
                </g>
                {colIdx > 0 ? (
                  <rect x={colX - 2} y="0" width="4" height="960" fill="#111014" />
                ) : null}
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
