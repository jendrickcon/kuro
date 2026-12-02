import type { CSSProperties, RefObject } from "react";
import type { DialogueSegment, Episode, Host } from "@contracts/episode.schema";
import type { PlaybackStatus } from "@/hooks/use-episode-playback";
import { ContextualMonitor } from "@/components/kuro/player/contextual-monitor";
import {
  KuromateHost,
  type KuromateCellVariant,
  type KuromateHostState,
  type KuromateSizeVariant,
} from "@/components/kuro/player/kuromate-host";
import { DEFAULT_STAGE_THEME, type StageTheme } from "@/components/kuro/player/stage-theme";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import type {
  CameraAnchor,
  EditorialShotDecision,
  StudioSeat,
} from "@/lib/experience/editorial-shot-selector";
import {
  resolveEditorialCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  getFocusSeatCrop,
  getWideSeatCrop,
  type StudioRoomCrop,
} from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export type PlayerCamLayout = "solo" | "split-vertical" | "stacked-wide";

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
}

const SEAT_SORT_ORDER: Readonly<Record<StudioSeat, number>> = {
  left: 0,
  center: 1,
  right: 2,
};

interface PlayerCameraFeedProps {
  cellId: string | number;
  seat: StudioSeat;
  crop: StudioRoomCrop;
  studioStyle: StudioStyleConfig;
  host: Host;
  hostState: KuromateHostState;
  lookDirection: "left" | "right" | "center";
  cameraAnchor: CameraAnchor;
  hostCount: 2 | 3;
  sizeVariant: KuromateSizeVariant;
  cellVariant: KuromateCellVariant;
  isAudioOwner: boolean;
  displayName: string;
  cellClassName?: string;
  contentClassName?: string;
  deskVariant?: "solo" | "split" | "stacked";
}

/**
 * Shared single camera feed cell (`WP-012.8 Slice 4`):
 * renders keylight behind `StudioPanoramicRoom` (`z-0` -> `z-10`), `studio-camera` rig/fg,
 * unclipped Kuromate figure, and continuous studio desk ledge.
 */
function PlayerCameraFeed({
  cellId,
  seat,
  crop,
  studioStyle,
  host,
  hostState,
  lookDirection,
  cameraAnchor,
  hostCount,
  sizeVariant,
  cellVariant,
  isAudioOwner,
  displayName,
  cellClassName = "",
  contentClassName = "",
  deskVariant = "split",
}: PlayerCameraFeedProps) {
  return (
    <div
      data-player-cam-cell={cellId}
      data-room-seat={seat}
      data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
      className={`relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden ${cellClassName}`}
    >
      <div aria-hidden="true" className="kuro-stage-architecture">
        <div className="kuro-stage-keylight" />
        <div className="kuro-studio-camera-bg absolute inset-0 z-10">
          <StudioPanoramicRoom
            backdrop={studioStyle.backdrop}
            artStyle={studioStyle.artStyle}
            crop={crop}
          />
        </div>
        <div className="kuro-stage-horizon z-10" />
        {studioStyle.artStyle === "risograph" ? (
          <div className="kuro-art-risograph-grain absolute inset-0 z-10" />
        ) : null}
      </div>

      <div
        className={`kuro-studio-camera-rig relative z-20 flex min-h-0 w-full flex-1 flex-col justify-end ${contentClassName}`}
        style={{ transformOrigin: "50% 85%" }}
      >
        <div className="kuro-studio-camera-fg flex min-h-0 w-full flex-1 flex-col items-center justify-end">
          <KuromateHost
            host={host}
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
          />
        </div>
      </div>

      {deskVariant === "stacked" ? (
        <div
          aria-hidden="true"
          data-studio-desk-ledge="true"
          className="relative z-20 h-3 w-full shrink-0 border-t border-white/15 bg-[var(--kuro-studio-surface-hi)]"
        />
      ) : (
        <div aria-hidden="true" data-studio-desk-ledge="true" className="kuro-shared-desk-rim" />
      )}
    </div>
  );
}

/**
 * Multi-cam 2.5D/3D Directed Studio Stage (`WP-012.8 Slice 4`):
 * renders true same-room camera cuts across Solo Focus (`getFocusSeatCrop`), tight Vertical
 * Split (`two-shot` & `visual-explanation`), and Stacked Wide (`wide-shot` via `getWideSeatCrop`),
 * with `ContextualMonitor` floating smoothly in `z-30` without resizing or shrinking Kuromates.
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
}: PodcastStageProps) {
  const hostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const hostById = new Map(episode.hosts.map((host) => [host.id, host]));
  const activeSeatIndex = Math.max(
    0,
    episode.hosts.findIndex((host) => host.id === shotDecision.audioOwnerHostId),
  );
  const activeSpeakerHost = hostById.get(shotDecision.audioOwnerHostId) ?? episode.hosts[0];
  const hasVisualCue = currentSegment.visualCue.type !== "none";

  const isSoloFocusShot =
    shotDecision.shotType === "speaker-closeup" ||
    (shotDecision.shotType === "reaction-shot" && shotDecision.hostFraming.length === 1);

  const camLayout: PlayerCamLayout = isSoloFocusShot
    ? "solo"
    : shotDecision.shotType === "wide-shot"
      ? "stacked-wide"
      : "split-vertical";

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

  function resolveLookDirection(
    hostState: KuromateHostState,
    globalSeatIdx: number,
  ): "left" | "right" | "center" {
    if (camLayout === "solo") return "center";
    if (hostState === "listening" || hostState === "reacting") {
      if (activeSeatIndex < globalSeatIdx) return "left";
      if (activeSeatIndex > globalSeatIdx) return "right";
      return "center";
    }
    if (hostCount === 2) {
      return globalSeatIdx === 0 ? "right" : "left";
    }
    if (globalSeatIdx === 0) return "right";
    if (globalSeatIdx === 2) return "left";
    return "center";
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
    if (camLayout === "solo") return "closeup-center";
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
      style={stageVars}
      className={`kuro-studio-stage kuro-art-${studioStyle.artStyle} relative flex min-h-0 flex-1 flex-col overflow-hidden text-[var(--kuro-studio-ink)]`}
    >
      {/* Depth Plane 2 (Overlay): Frosted Broadcast HUD Contextual Visual / Equalizer Silhouette */}
      <div className="kuro-stage-visual-zone pointer-events-none absolute inset-x-3 top-[calc(max(0.45rem,env(safe-area-inset-top))+3.6rem)] z-30">
        <ContextualMonitor
          visualCue={currentSegment.visualCue}
          isPlaying={status === "playing" && !isPreparingAudio}
          priority={shotDecision.visualPriority}
          speakerAnchor={shotDecision.speakerCameraAnchor}
          artStyle={studioStyle.artStyle}
        />
      </div>

      {/* Depth Planes 1 & 3: Directed Multi-Camera Studio Feeds & Unclipped Kuromates */}
      <div className="kuro-stage-hosts-zone relative z-20 flex min-h-0 flex-1 flex-col">
        {camLayout === "solo" && focusedHost ? (
          <PlayerCameraFeed
            cellId="solo"
            seat={focusedSeat}
            crop={getFocusSeatCrop(focusedSeat)}
            studioStyle={studioStyle}
            host={focusedHost}
            hostState={resolveHostState(focusedHost.id)}
            lookDirection="center"
            cameraAnchor="closeup-center"
            hostCount={hostCount}
            sizeVariant="closeup"
            cellVariant="solo"
            isAudioOwner={focusedHost.id === shotDecision.audioOwnerHostId}
            displayName={resolveKuromateDisplayName(
              focusedHost,
              studioStyle.displayNames,
              focusedGlobalIdx,
            )}
            contentClassName="px-2 pt-14"
            deskVariant="solo"
          />
        ) : camLayout === "stacked-wide" ? (
          <div
            data-player-cam-stacked="true"
            className={`grid min-h-0 w-full flex-1 ${hostCount === 3 ? "grid-rows-3" : "grid-rows-2"}`}
          >
            {orderedCast.map(({ host, globalSeatIdx, seat }, rowIdx) => {
              const hostState = resolveHostState(host.id);
              return (
                <PlayerCameraFeed
                  key={host.id}
                  cellId={rowIdx}
                  seat={seat}
                  crop={getWideSeatCrop(hostCount, seat)}
                  studioStyle={studioStyle}
                  host={host}
                  hostState={hostState}
                  lookDirection={resolveLookDirection(hostState, globalSeatIdx)}
                  cameraAnchor={resolveCameraAnchorForSeat(seat)}
                  hostCount={hostCount}
                  sizeVariant={sizeVariant}
                  cellVariant={hostCount === 3 ? "stacked-3" : "stacked-2"}
                  isAudioOwner={host.id === shotDecision.audioOwnerHostId}
                  displayName={resolveKuromateDisplayName(
                    host,
                    studioStyle.displayNames,
                    globalSeatIdx,
                  )}
                  cellClassName={rowIdx > 0 ? "kuro-portrait-cam-divider" : ""}
                  contentClassName={rowIdx === 0 ? "pt-10 px-2" : "pt-2 px-2"}
                  deskVariant="stacked"
                />
              );
            })}
          </div>
        ) : (
          <div
            data-player-cam-split="true"
            className={`grid min-h-0 w-full flex-1 ${hostCount === 3 ? "grid-cols-3" : "grid-cols-2"}`}
          >
            {orderedCast.map(({ host, globalSeatIdx, seat }, colIdx) => {
              const hostState = resolveHostState(host.id);
              return (
                <PlayerCameraFeed
                  key={host.id}
                  cellId={colIdx}
                  seat={seat}
                  crop={getFocusSeatCrop(seat)}
                  studioStyle={studioStyle}
                  host={host}
                  hostState={hostState}
                  lookDirection={resolveLookDirection(hostState, globalSeatIdx)}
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
                  cellClassName={colIdx > 0 ? "kuro-player-cam-divider-v" : ""}
                  contentClassName="px-1 pt-14"
                  deskVariant="split"
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
