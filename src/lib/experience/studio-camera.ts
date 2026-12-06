import type {
  EditorialShotDecision,
  EditorialShotType,
  StudioSeat,
} from "@/lib/experience/editorial-shot-selector";
import type { StudioArtStyle, StudioCameraPreview } from "@/lib/experience/studio-style";

export interface StudioCameraInstruction {
  shot: EditorialShotType | StudioCameraPreview;
  panXPercent: number;
  panYPercent: number;
  zoom: number;
  roomRotateYDeg: number;
  foregroundParallaxPx: number;
  backgroundParallaxPx: number;
  focusHostId: string | null;
  visualSide: "right" | "none";
  transitionMs: number;
  easing: string;
}

function resolveArtStyleMotion(artStyle: StudioArtStyle): {
  transitionMs: number;
  easing: string;
} {
  if (artStyle === "pixel-art") {
    return { transitionMs: 180, easing: "steps(3, end)" };
  }
  if (artStyle === "claymation") {
    return { transitionMs: 250, easing: "steps(4, end)" };
  }
  if (artStyle === "risograph") {
    return { transitionMs: 220, easing: "steps(4, end)" };
  }
  if (artStyle === "sketchbook") {
    return { transitionMs: 210, easing: "steps(5, end)" };
  }
  if (artStyle === "paper-cutout") {
    return { transitionMs: 280, easing: "steps(6, end)" };
  }
  return { transitionMs: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
}

function panXForSeat(seat: StudioSeat): number {
  if (seat === "left") return 7.5;
  if (seat === "right") return -7.5;
  return 0;
}

/**
 * Pure renderer-independent preview camera resolver for Studio Mode (`Wide`, `Focus`, `Visual`).
 * Future post-WP-016 Three.js integration maps these coordinates directly:
 *   - `camera.position.x` <= `-panXPercent * 0.08`
 *   - `camera.position.y` <= `panYPercent * 0.06`
 *   - `camera.fov` / `camera.position.z` <= scaled inversely by `zoom`
 *   - `studioGroup.rotation.y` <= `roomRotateYDeg * (Math.PI / 180)`
 */
export function resolvePreviewCameraInstruction(params: {
  preview: StudioCameraPreview;
  hostCount: 2 | 3;
  artStyle: StudioArtStyle;
  focusHostId?: string | null;
  focusSeat?: StudioSeat;
}): StudioCameraInstruction {
  const {
    preview,
    artStyle,
    focusHostId = null,
    focusSeat = "left",
  } = params;
  const motion = resolveArtStyleMotion(artStyle);

  if (preview === "focus") {
    const panX = panXForSeat(focusSeat);
    return {
      shot: "focus",
      panXPercent: panX,
      panYPercent: 2.5,
      zoom: 1.24,
      roomRotateYDeg: focusSeat === "right" ? -4.5 : focusSeat === "center" ? 0 : 4.5,
      foregroundParallaxPx: panX * 0.9,
      backgroundParallaxPx: -panX * 0.45,
      focusHostId,
      visualSide: "none",
      transitionMs: motion.transitionMs,
      easing: motion.easing,
    };
  }

  if (preview === "visual") {
    return {
      shot: "visual",
      panXPercent: -12,
      panYPercent: 4,
      zoom: 1.06,
      roomRotateYDeg: -3.5,
      foregroundParallaxPx: -6,
      backgroundParallaxPx: 4,
      focusHostId,
      visualSide: "right",
      transitionMs: motion.transitionMs,
      easing: motion.easing,
    };
  }

  return {
    shot: "wide",
    panXPercent: 0,
    panYPercent: 0,
    zoom: 1,
    roomRotateYDeg: 0,
    foregroundParallaxPx: 0,
    backgroundParallaxPx: 0,
    focusHostId: null,
    visualSide: "none",
    transitionMs: motion.transitionMs,
    easing: motion.easing,
  };
}

/**
 * Maps an `EditorialShotDecision` (from `editorial-shot-selector.ts`) + active art style into a
 * unified `StudioCameraInstruction` without duplicating shot-selection rules.
 */
export function resolveEditorialCameraInstruction(
  decision: EditorialShotDecision,
  artStyle: StudioArtStyle,
): StudioCameraInstruction {
  const motion = resolveArtStyleMotion(artStyle);

  if (decision.shotType === "visual-explanation") {
    return {
      shot: decision.shotType,
      panXPercent: -12,
      panYPercent: 4,
      zoom: 1.06,
      roomRotateYDeg: -3.5,
      foregroundParallaxPx: -6,
      backgroundParallaxPx: 4,
      focusHostId: decision.cameraFocusHostId,
      visualSide: "right",
      transitionMs: motion.transitionMs,
      easing: motion.easing,
    };
  }

  if (decision.shotType === "speaker-closeup" || decision.shotType === "reaction-shot") {
    const focusSeat = decision.studioSeats[decision.cameraFocusHostId] ?? decision.speakerStudioSeat;
    const panX = panXForSeat(focusSeat);
    return {
      shot: decision.shotType,
      panXPercent: panX,
      panYPercent: 2.5,
      zoom: decision.shotType === "speaker-closeup" ? 1.24 : 1.18,
      roomRotateYDeg: focusSeat === "right" ? -4.5 : focusSeat === "center" ? 0 : 4.5,
      foregroundParallaxPx: panX * 0.9,
      backgroundParallaxPx: -panX * 0.45,
      focusHostId: decision.cameraFocusHostId,
      visualSide: "none",
      transitionMs: motion.transitionMs,
      easing: motion.easing,
    };
  }

  if (decision.shotType === "two-shot") {
    return {
      shot: decision.shotType,
      panXPercent: 0,
      panYPercent: 1.5,
      zoom: 1.1,
      roomRotateYDeg: 0,
      foregroundParallaxPx: 0,
      backgroundParallaxPx: 0,
      focusHostId: decision.cameraFocusHostId,
      visualSide: "none",
      transitionMs: motion.transitionMs,
      easing: motion.easing,
    };
  }

  return {
    shot: decision.shotType,
    panXPercent: 0,
    panYPercent: 0,
    zoom: 1,
    roomRotateYDeg: 0,
    foregroundParallaxPx: 0,
    backgroundParallaxPx: 0,
    focusHostId: null,
    visualSide: "none",
    transitionMs: motion.transitionMs,
    easing: motion.easing,
  };
}

/**
 * Emits CSS custom properties consumed directly by pure CSS/SVG Studio and Player containers
 * (`0` React commits per frame, `0` requestAnimationFrame loops).
 */
export function studioCameraToCssVars(
  instruction: StudioCameraInstruction,
  reducedMotion = false,
): Record<string, string> {
  return {
    "--studio-camera-x": `${instruction.panXPercent.toFixed(2)}%`,
    "--studio-camera-y": `${instruction.panYPercent.toFixed(2)}%`,
    "--studio-camera-zoom": instruction.zoom.toFixed(3),
    "--studio-camera-room-rotate-y": `${instruction.roomRotateYDeg.toFixed(2)}deg`,
    "--studio-camera-fg-parallax": `${instruction.foregroundParallaxPx.toFixed(1)}px`,
    "--studio-camera-bg-parallax": `${instruction.backgroundParallaxPx.toFixed(1)}px`,
    "--studio-camera-duration": reducedMotion ? "0ms" : `${instruction.transitionMs}ms`,
    "--studio-camera-easing": reducedMotion ? "linear" : instruction.easing,
  };
}
