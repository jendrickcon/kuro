import type { CSSProperties, RefObject } from "react";
import type { DialogueSegment, Episode } from "@contracts/episode.schema";
import type { PlaybackStatus } from "@/hooks/use-episode-playback";
import { ContextualMonitor } from "@/components/kuro/player/contextual-monitor";
import {
  KuromateHost,
  type KuromateHostState,
  type KuromateSizeVariant,
} from "@/components/kuro/player/kuromate-host";
import { DEFAULT_STAGE_THEME, type StageTheme } from "@/components/kuro/player/stage-theme";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import type { EditorialShotDecision } from "@/lib/experience/editorial-shot-selector";
import {
  resolveEditorialCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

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

/**
 * Multi-plane 2.5D/3D Directed Studio Stage (`WP-012.8 Slice 3`):
 * Depth Plane 1 renders `StudioPanoramicRoom` cropped dynamically per active editorial shot +
 * volumetric keylight; Depth Plane 2 renders frosted contextual broadcast HUD; Depth Plane 3
 * drives `studio-camera.ts` framing, `StudioStyleConfig` cast/art presets, custom display names,
 * and CSS `--kuro-audio-energy` voice-reactive Kuromate motion.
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

  const rawCameraInstruction = resolveEditorialCameraInstruction(shotDecision, studioStyle.artStyle);
  const cameraInstruction =
    shotDecision.shotType === "visual-explanation"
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

  const activeRoomCrop = getVisualRoomCrop();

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
    if (shotDecision.shotType === "speaker-closeup") return "closeup";
    if (shotDecision.shotType === "reaction-shot" && shotDecision.hostFraming.length === 1) {
      return "closeup";
    }
    if (hostCount === 3) return "compact";
    return "standard";
  }

  const sizeVariant = resolveSizeVariant();
  const framedByHostId = new Map(shotDecision.hostFraming.map((framing) => [framing.hostId, framing]));

  function resolveLookDirection(
    hostState: KuromateHostState,
    globalSeatIdx: number,
  ): "left" | "right" | "center" {
    if (shotDecision.shotType !== "visual-explanation" && shotDecision.hostFraming.length === 1) {
      return "center";
    }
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
      data-audio-owner={shotDecision.audioOwnerHostId}
      data-speaker-seat={shotDecision.speakerStudioSeat}
      data-speaker-anchor={shotDecision.speakerCameraAnchor}
      data-has-visual={hasVisualCue ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      style={stageVars}
      className={`kuro-studio-stage kuro-art-${studioStyle.artStyle} relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden text-[var(--kuro-studio-ink)]`}
    >
      {/* Depth Plane 1: Subtle Background Bounce (z-0) strictly behind Panoramic Same-Room Studio */}
      <div aria-hidden="true" className="kuro-stage-architecture">
        <div className="kuro-stage-keylight" />
        <div className="kuro-studio-camera-bg absolute inset-0 z-10">
          <StudioPanoramicRoom
            backdrop={studioStyle.backdrop}
            artStyle={studioStyle.artStyle}
            crop={activeRoomCrop}
          />
        </div>
        <div className="kuro-stage-horizon z-10" />
        {studioStyle.artStyle === "risograph" ? (
          <div className="kuro-art-risograph-grain absolute inset-0 z-10" />
        ) : null}
      </div>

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

      {/* Depth Plane 3 (~35%): Directed Camera-Tracked Kuromates & Curved Studio Desk */}
      <div className="kuro-stage-hosts-zone relative z-20 flex min-h-0 flex-1 flex-col justify-end px-2 pt-2">
        <div
          className="kuro-studio-camera-rig flex min-h-0 w-full flex-1 flex-col"
          style={{ transformOrigin: "50% 85%" }}
        >
          <div className="kuro-studio-camera-fg flex min-h-0 w-full flex-1 flex-col">
            <div className="kuro-stage-hosts-stage">
              {episode.hosts.map((host, globalSeatIdx) => {
                const studioSeat =
                  shotDecision.studioSeats[host.id] ??
                  (hostCount === 3
                    ? globalSeatIdx === 0
                      ? "left"
                      : globalSeatIdx === 1
                        ? "center"
                        : "right"
                    : globalSeatIdx === 0
                      ? "left"
                      : "right");
                const steadySeatAnchor =
                  hostCount === 3
                    ? studioSeat === "left"
                      ? "wide-left"
                      : studioSeat === "center"
                        ? "wide-center"
                        : "wide-right"
                    : studioSeat === "left"
                      ? "two-shot-left"
                      : "two-shot-right";
                const framed = framedByHostId.get(host.id);
                const isVisualOverlayShot = shotDecision.shotType === "visual-explanation";
                const isOffCamera = isVisualOverlayShot ? false : !framed;
                const cameraAnchor = isVisualOverlayShot
                  ? steadySeatAnchor
                  : (framed?.cameraAnchor ?? steadySeatAnchor);
                const hostState = resolveHostState(host.id);
                const displayName = resolveKuromateDisplayName(
                  host,
                  studioStyle.displayNames,
                  globalSeatIdx,
                );
                return (
                  <KuromateHost
                    key={host.id}
                    host={host}
                    state={hostState}
                    lookDirection={resolveLookDirection(hostState, globalSeatIdx)}
                    studioSeat={studioSeat}
                    cameraAnchor={cameraAnchor}
                    hostCount={hostCount}
                    sizeVariant={sizeVariant}
                    isAudioOwner={host.id === shotDecision.audioOwnerHostId}
                    isOffCamera={isOffCamera}
                    castStyle={studioStyle.castStyle}
                    artStyle={studioStyle.artStyle}
                    displayName={displayName}
                  />
                );
              })}
            </div>
          </div>
        </div>
        <div aria-hidden="true" className="kuro-shared-desk-rim" />
      </div>
    </section>
  );
}
