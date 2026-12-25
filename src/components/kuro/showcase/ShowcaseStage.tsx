import React, { useId, useMemo } from "react";
import {
  SHOWCASE_PALETTE,
  SHOWCASE_STAGE_HEIGHT,
  SHOWCASE_STAGE_WIDTH,
  clamp,
  lerp,
  rangeProgress,
  resolveShowcaseFrame,
  smoothstep,
  type ResolvedShowcaseFrame,
} from "@/lib/showcase/meet-kuro-showcase";
import {
  computeSpaceKuroState,
  resolveShowcase3DKuro,
  type StageCameraState,
} from "@/lib/showcase/kuro-showcase-director";
import { SHOWCASE_SCENE_REGISTRY } from "./scenes";
import {
  PLANET_MATCH_X,
  PLANET_MATCH_Y,
  SpaceHostsPixelLayer,
} from "./scenes/space";
import { StudioForegroundGlitchOverlay } from "./scenes/studio";
import { renderShowcaseTransition } from "./transitions";
import { KuroShowcase3D } from "./KuroShowcase3D";
import { PixelArtCanvas } from "./ShowcasePixelCanvas";
import {
  PIXEL_ART_FPS,
  quantizePixelArtFrameIndex,
} from "@/lib/showcase/pixel-art-raster";
import {
  getAllSpeakerTurnWeights,
  getAllSpeakerVoiceEnergies,
  mapMasterTimeToChoreoTime,
  resolveActiveSpeakerAtMasterTime,
  resolveMasterCaptionAtTime,
  type MeetKuroMasterTimeline,
} from "@/lib/showcase/master-timeline";

export interface ShowcaseStageProps {
  /** Master timeline position in seconds */
  t: number;
  /** Optional audio-first master timeline driving beat mapping, captions, and 20ms RMS lip-sync */
  timeline?: MeetKuroMasterTimeline | null;
  reducedMotion?: boolean;
  showCaptionOverlay?: boolean;
  /** Composite real Three.js 3D Kuro continuously across the entire showcase video */
  use3DFluffyHero?: boolean;
  className?: string;
}

type StageCameraResult = StageCameraState;

/** Fixed CSS stage-px size of the persistent WebGL canvas (scaled on GPU via CSS transform so WebGL never resizes!) */
const PERSISTENT_3D_CANVAS_STAGE_PX = 240;

/**
 * Pure deterministic cinematic camera choreography layered smoothly on top of
 * the base shotTransform (disabled cleanly when reducedMotion is enabled).
 * Every camera pan maintains overscan scale (>= 1.06) so NO black gaps ever appear on screen edges!
 */
function computeCinematicCamera(
  frame: ResolvedShowcaseFrame,
  reducedMotion: boolean
): StageCameraResult {
  const base = frame.shotTransform;
  if (reducedMotion) {
    if (frame.beat.scene === "train" || frame.beat.scene === "classroom") {
      return {
        svgTransform: "translate(180 320) scale(1) translate(-180 -320)",
        scale: 1,
        cx: 180,
        cy: 320,
        rotDeg: 0,
      };
    }
    return {
      svgTransform: base.svgTransform,
      scale: 1,
      cx: 180,
      cy: 320,
      rotDeg: 0,
    };
  }

  const { t, beat, localProgress: p } = frame;
  let scale = 1.04;
  let cx = 180;
  let cy = 320;
  let rotDeg = 0;

  switch (beat.scene) {
    case "studio": {
      // Static dead-center camera — zero twitchy panning!
      scale = 1;
      cx = 180;
      cy = 320;
      rotDeg = 0;
      break;
    }

    case "train": {
      if (t >= 80.5 && t < 83.5) {
        const push = smoothstep(p);
        scale = 1.04 + push * 0.05;
        cx = 180 + Math.sin(t * 2.2) * 2;
        cy = 320 - push * 6;
        rotDeg = Math.sin(t * 1.6) * 0.45;
      } else {
        scale = 1;
        cx = 180;
        cy = 320;
      }
      break;
    }

    case "aisle": {
      scale = 1;
      cx = 180;
      cy = 320;
      break;
    }

    case "neighborhood": {
      scale = 1.06 + p * 0.05;
      cx = lerp(172, 188, p);
      cy = 320 - p * 8;
      break;
    }

    case "classroom": {
      const openerEase = smoothstep(rangeProgress(t, 46.7, 47.0));
      scale = lerp(1.03, 1.0, openerEase);
      cx = 180;
      cy = 320;
      break;
    }

    case "space": {
      // Crisp centered framing for the 150×266 stage-level PixelArtCanvas & pan-up
      scale = 1;
      cx = 180;
      cy = 320;
      rotDeg = 0;
      break;
    }

    case "forest": {
      const samGlance =
        smoothstep(rangeProgress(t, 57.3, 57.9)) *
        (1 - smoothstep(rangeProgress(t, 59.3, 59.9)));
      scale = 1.06 + p * 0.04 + samGlance * 0.04;
      cx = 180 + samGlance * 12;
      cy = 320 + samGlance * 4;
      break;
    }

    case "sketchbook": {
      scale = 1.05 + p * 0.04;
      cx = 180;
      cy = lerp(312, 324, p);
      break;
    }

    case "noir": {
      scale = 1.04 + smoothstep(p) * 0.05;
      cx = 180;
      cy = 320 - p * 4;
      break;
    }

    case "lockup": {
      scale = lerp(1.05, 1.0, smoothstep(p));
      cx = 180;
      cy = 320;
      break;
    }
  }

  const rotPart = Math.abs(rotDeg) > 0.01 ? ` rotate(${rotDeg.toFixed(2)})` : "";
  return {
    svgTransform: `translate(180 320)${rotPart} scale(${scale.toFixed(4)}) translate(${(-cx).toFixed(2)} ${(-cy).toFixed(2)})`,
    scale,
    cx,
    cy,
    rotDeg,
  };
}

/**
 * Pure deterministic 9:16 Meet Kuro showcase stage.
 * Everything inside is a pure function of `t` (no CSS keyframe timers or motion library)
 * so scrubbing any second or capturing 30fps PNGs for MP4 export renders the exact frame.
 */
export const ShowcaseStage: React.FC<ShowcaseStageProps> = ({
  t,
  timeline = null,
  reducedMotion = false,
  showCaptionOverlay = true,
  use3DFluffyHero = true,
  className = "w-full h-full",
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");

  // Real audio-first master clock drives voice energies & captions; piecewise mapper drives choreography!
  const choreoT = timeline ? mapMasterTimeToChoreoTime(timeline, t) : t;
  const frame = resolveShowcaseFrame(choreoT, reducedMotion);
  const voiceEnergies = getAllSpeakerVoiceEnergies(timeline, t);
  const turnWeights = getAllSpeakerTurnWeights(timeline, t);
  const liveMasterCaption = timeline ? resolveMasterCaptionAtTime(timeline, t) : null;
  const effectiveActiveSpeaker = timeline
    ? resolveActiveSpeakerAtMasterTime(timeline, t)
    : frame.activeSpeaker;
  const effectiveCaption = timeline
    ? liveMasterCaption
      ? { t: liveMasterCaption.start, speaker: liveMasterCaption.speaker, text: liveMasterCaption.text }
      : null
    : frame.activeCaption;
  const ActiveScene = SHOWCASE_SCENE_REGISTRY[frame.beat.scene];
  const activeCamera = computeCinematicCamera(frame, reducedMotion);

  const hasTransition = Boolean(
    frame.isTransitioning &&
      frame.prevBeat &&
      frame.transitionIn &&
      frame.prevShotTransform
  );
  const prevEndT = hasTransition && frame.prevBeat
    ? Math.max(frame.prevBeat.start, frame.prevBeat.end - 0.01)
    : frame.t;
  const prevFrame = hasTransition
    ? resolveShowcaseFrame(prevEndT, reducedMotion)
    : undefined;
  const prevCamera = prevFrame
    ? computeCinematicCamera(prevFrame, reducedMotion)
    : undefined;

  const kuro3D = useMemo(
    () =>
      resolveShowcase3DKuro(
        frame,
        activeCamera,
        use3DFluffyHero,
        reducedMotion,
        prevCamera
      ),
    [frame, activeCamera, use3DFluffyHero, reducedMotion, prevCamera]
  );

  // Unconditionally hide 2D SVG Kuro on BOTH active and transitioning scenes whenever 3D Kuro is enabled,
  // making it mathematically impossible for any beat boundary or transition to blink back to 2D SVG Kuro!
  const hideAllSvgKuro = Boolean(use3DFluffyHero && !reducedMotion);

  // Apply Kuro's real 150×266 9fps Pixel Art rasterizer ONLY to the 3 Space astronaut hosts
  // so cosmic props, stars, and "SYNCED CAPTIONS" text stay razor-sharp with zero blur or transition blink!
  const isClaySquishPrevSpace =
    hasTransition &&
    frame.transitionIn === "claySquish" &&
    frame.transitionProgress < 0.48;
  const showPixelSpaceHosts =
    !reducedMotion &&
    ((frame.beat.scene === "space" &&
      (!hasTransition || frame.transitionIn !== "windowZoom")) ||
      isClaySquishPrevSpace);

  const nextLayer = (
    <g transform={activeCamera.svgTransform}>
      <ActiveScene
        t={frame.t}
        p={frame.localProgress}
        beat={frame.beat}
        activeSpeaker={effectiveActiveSpeaker}
        voiceEnergies={voiceEnergies}
        turnWeights={turnWeights}
        uid={`cur-${uid}`}
        hideKuroActor={hideAllSvgKuro}
        omitSpaceHosts={showPixelSpaceHosts && frame.beat.scene === "space"}
      />
    </g>
  );

  let stageContent: React.ReactNode = nextLayer;

  if (
    hasTransition &&
    frame.prevBeat &&
    frame.transitionIn &&
    prevFrame &&
    prevCamera
  ) {
    const PrevScene = SHOWCASE_SCENE_REGISTRY[frame.prevBeat.scene];
    // Keep underlying scene continuously alive during hand-drawn pencil-sketch transition AND 3D Ceiling Opener
    // so motion and 3D pinhole perspective NEVER freeze or jump across the 45.0s beat boundary!
    const keepPrevAlive =
      frame.transitionIn === "pagePullback" || frame.transitionIn === "windowZoom";
    const prevT = keepPrevAlive ? frame.t : prevEndT;
    const prevSpan = Math.max(0.001, frame.prevBeat.end - frame.prevBeat.start);
    const prevP = clamp((prevEndT - frame.prevBeat.start) / prevSpan, 0, 1);

    const prevLayer = (
      <g
        transform={
          frame.transitionIn === "windowZoom" ? undefined : prevCamera.svgTransform
        }
      >
        <PrevScene
          t={prevT}
          p={prevP}
          beat={frame.prevBeat}
          activeSpeaker={keepPrevAlive ? "" : effectiveActiveSpeaker}
          voiceEnergies={keepPrevAlive ? undefined : voiceEnergies}
          turnWeights={keepPrevAlive ? undefined : turnWeights}
          uid={`prev-${uid}`}
          hideKuroActor={hideAllSvgKuro}
          omitSpaceHosts={isClaySquishPrevSpace && frame.prevBeat.scene === "space"}
        />
      </g>
    );

    stageContent = renderShowcaseTransition({
      id: frame.transitionIn,
      progress: frame.transitionProgress,
      prevLayer,
      nextLayer,
      t: frame.t,
      reducedMotion: frame.useFadeFallback,
      uid,
    });
  }

  const speakerColor =
    effectiveActiveSpeaker === "Maya"
      ? "#6CA2FF"
      : effectiveActiveSpeaker === "Leo"
        ? SHOWCASE_PALETTE.gold
        : effectiveActiveSpeaker === "Sam"
          ? "#5CD98E"
          : effectiveActiveSpeaker === "Kuro"
            ? SHOWCASE_PALETTE.cyan
            : SHOWCASE_PALETTE.cream;

  // GPU scale factor for our single persistent fixed-size WebGL canvas
  const kuroCssScale = Math.max(
    0.05,
    kuro3D.boxSize / PERSISTENT_3D_CANVAS_STAGE_PX
  );

  // Optional bottom portal clip (Phone POV emergence 21.45–22.65s: Kuro's head pops out first, ring clears glass last!)
  let kuroClipPath: string | undefined;
  if (kuro3D.visible && kuro3D.clipBottomStageY !== null) {
    const bottomEdgeY = kuro3D.screenY + kuro3D.boxSize * 0.5;
    const clipBottomFrac = clamp(
      (bottomEdgeY - kuro3D.clipBottomStageY) / Math.max(1, kuro3D.boxSize),
      0,
      1
    );
    if (clipBottomFrac > 0.005) {
      kuroClipPath = `inset(-25% -25% ${(clipBottomFrac * 100).toFixed(2)}% -25%)`;
    }
  }

  const spaceHostsT = isClaySquishPrevSpace ? prevEndT : frame.t;
  const pixelTick = quantizePixelArtFrameIndex(spaceHostsT);
  const kuroIsPixelSpace = kuro3D.sceneTag === "space";
  const kuroTimeFor3D = kuroIsPixelSpace
    ? pixelTick / PIXEL_ART_FPS
    : frame.t;
  const showStudioForegroundGlitch =
    !reducedMotion &&
    frame.beat.scene === "studio" &&
    frame.t >= 12.85 &&
    frame.t <= 17.05;

  // Exact 60fps GPU zoom & dissolve matching SpaceScene (planetPushP) + transitions.tsx (claySquish)
  // around (PLANET_MATCH_X, PLANET_MATCH_Y) so 9fps rasterized hosts NEVER drift or freeze on moon zoom!
  const spaceHostsCamScale = showPixelSpaceHosts
    ? computeSpaceKuroState(spaceHostsT).camScale
    : 1;
  const clayZoomInP = isClaySquishPrevSpace
    ? smoothstep(rangeProgress(frame.transitionProgress, 0.0, 0.42))
    : 0;
  const clayPrevZoom = isClaySquishPrevSpace ? lerp(1.0, 5.4, clayZoomInP) : 1.0;
  const clayDiscPeak = isClaySquishPrevSpace
    ? smoothstep(rangeProgress(frame.transitionProgress, 0.16, 0.36)) *
      (1 - smoothstep(rangeProgress(frame.transitionProgress, 0.46, 0.68)))
    : 0;
  const spaceHostsOpacity = clamp(1 - clayDiscPeak * 1.15, 0, 1);
  const spaceHostsTotalScale = spaceHostsCamScale * clayPrevZoom;
  const spaceHostsOriginX = ((PLANET_MATCH_X / SHOWCASE_STAGE_WIDTH) * 100).toFixed(4);
  const spaceHostsOriginY = ((PLANET_MATCH_Y / SHOWCASE_STAGE_HEIGHT) * 100).toFixed(4);

  return (
    <div
      data-testid="showcase-stage"
      data-time={frame.t.toFixed(2)}
      data-beat={frame.beat.id}
      data-scene={frame.beat.scene}
      data-art-style={frame.beat.artStyle}
      data-shot={frame.beat.shot}
      className={`relative overflow-hidden bg-black select-none ${className}`}
    >
      <svg
        viewBox={`0 0 ${SHOWCASE_STAGE_WIDTH} ${SHOWCASE_STAGE_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label={`Meet Kuro — ${frame.beat.scene} (${frame.beat.artStyle})`}
      >
        {stageContent}
      </svg>

      {/* Hosts-Only 150×266 9fps Pixel Art Rasterizer Overlay (GPU-locked at 60fps to Space moon zoom!) */}
      {showPixelSpaceHosts && spaceHostsOpacity > 0.01 && (
        <PixelArtCanvas
          transparent={true}
          triggerKey={`space-hosts-${pixelTick}`}
          className="pointer-events-none absolute inset-0 z-[5] w-full h-full block will-change-transform"
          style={{
            transformOrigin: `${spaceHostsOriginX}% ${spaceHostsOriginY}%`,
            transform:
              spaceHostsTotalScale > 1.0005
                ? `scale(${spaceHostsTotalScale.toFixed(4)})`
                : undefined,
            opacity: spaceHostsOpacity < 0.999 ? spaceHostsOpacity : undefined,
          }}
          ariaLabel="Meet Kuro — Pixel Art Astronaut Hosts"
        >
          <SpaceHostsPixelLayer
            t={pixelTick / PIXEL_ART_FPS}
            activeSpeaker={isClaySquishPrevSpace ? "" : effectiveActiveSpeaker}
            voiceEnergies={isClaySquishPrevSpace ? undefined : voiceEnergies}
            uid={`pxh-${uid}`}
          />
        </PixelArtCanvas>
      )}

      {/* Single Persistent Real Three.js 3D Kuro Composited Across the Entire 93s Showcase Video */}
      {use3DFluffyHero && !reducedMotion && (
        <div
          data-testid="showcase-hero-3d-kuro"
          data-kuro-visible={kuro3D.visible ? "true" : "false"}
          data-kuro-scene={kuro3D.sceneTag}
          className="pointer-events-none absolute z-10 will-change-transform"
          style={{
            left: `${(kuro3D.screenX / SHOWCASE_STAGE_WIDTH) * 100}%`,
            top: `${(kuro3D.screenY / SHOWCASE_STAGE_HEIGHT) * 100}%`,
            width: `${(PERSISTENT_3D_CANVAS_STAGE_PX / SHOWCASE_STAGE_WIDTH) * 100}%`,
            height: `${(PERSISTENT_3D_CANVAS_STAGE_PX / SHOWCASE_STAGE_HEIGHT) * 100}%`,
            transform: `translate(-50%, -50%) rotate(${kuro3D.rotDeg.toFixed(2)}deg) scale(${kuroCssScale.toFixed(4)})`,
            opacity: kuro3D.visible ? kuro3D.opacity : 0,
            visibility: kuro3D.visible ? "visible" : "hidden",
            filter: kuro3D.cssFilter === "none" ? undefined : kuro3D.cssFilter,
            clipPath: kuroClipPath,
          }}
        >
          <KuroShowcase3D
            pose={kuro3D.pose}
            finishMode={kuro3D.finishMode}
            t={kuroTimeFor3D}
            reducedMotion={reducedMotion}
            paused={!kuro3D.visible}
            pixelated={kuroIsPixelSpace}
            cameraZoom={0.82}
            className="w-full h-full"
          />
        </div>
      )}

      {/* Studio Foreground Glitch Layer + Fade-to-Black (z-15 ABOVE 3D Kuro so Kuro sits genuinely behind the glitch!) */}
      {showStudioForegroundGlitch && (
        <svg
          viewBox={`0 0 ${SHOWCASE_STAGE_WIDTH} ${SHOWCASE_STAGE_HEIGHT}`}
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 z-[15] w-full h-full block"
          aria-hidden="true"
        >
          <StudioForegroundGlitchOverlay t={frame.t} />
        </svg>
      )}

      {showCaptionOverlay && (
        <div
          data-testid="showcase-caption"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pt-6 pb-3.5 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/72 to-transparent text-center min-h-[64px] flex items-end justify-center"
        >
          {effectiveCaption ? (
            <p className="text-[13.5px] sm:text-[14.5px] leading-[1.35] font-medium text-[#FAF7F2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] max-w-[34ch]">
              {effectiveCaption.speaker && (
                <span
                  className="font-display font-bold mr-1.5"
                  style={{ color: speakerColor }}
                >
                  {effectiveCaption.speaker}:
                </span>
              )}
              <span>{effectiveCaption.text}</span>
            </p>
          ) : (
            <span className="sr-only">No active caption</span>
          )}
        </div>
      )}
    </div>
  );
};

