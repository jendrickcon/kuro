import type { StudioSeat } from "@/lib/experience/editorial-shot-selector";
import type { StudioBackdrop, StudioCameraPreview } from "@/lib/experience/studio-style";

export const STUDIO_ROOM_WIDTH = 600;
export const STUDIO_ROOM_HEIGHT = 180;
export const STUDIO_ROOM_CENTER_X = 300;
export const STUDIO_ROOM_HORIZON_Y = 122;
export const STUDIO_ROOM_DESK_Y = 148;
export const AUTO_DIRECTOR_CUSTOMIZATION_PAUSE_MS = 2500;

export interface StudioRoomCrop {
  x: number;
  y: number;
  width: number;
  height: number;
  hostAnchorXPercent: number;
  roomYawDeg: number;
  keyLightSide: StudioSeat;
  facingBias: "right" | "center" | "left";
  micBoomSide: StudioSeat;
}

export interface BackdropLandmarkMeta {
  leftZone: string;
  centerLandmark: string;
  rightZone: string;
  landmarkStartX: number;
  landmarkEndX: number;
}

export const STUDIO_BACKDROP_LANDMARKS: Readonly<Record<StudioBackdrop, BackdropLandmarkMeta>> =
  Object.freeze({
    "classic-studio": {
      leftZone: "Acoustic slats, studio wall clock, and warm practical sconce",
      centerLandmark: "Wide broadcast studio window, suspended pendant, and central monitor glow",
      rightZone: "Record & study bookshelf, potted plant, and matching acoustic slats",
      landmarkStartX: 222,
      landmarkEndX: 378,
    },
    classroom: {
      leftZone: "Classroom bookshelf and study pinboard",
      centerLandmark: "One continuous slate chalkboard with a single teaching wave diagram",
      rightZone: "Mullioned study hall window, desk globe, and lectern shelf",
      landmarkStartX: 166,
      landmarkEndX: 434,
    },
    forest: {
      leftZone: "Layered evergreen pine silhouettes, foreground ferns, and rocky outcrop",
      centerLandmark: "Lit forest clearing, continuous mountain ridge, and hanging lantern glow",
      rightZone: "Warm cabin-edge silhouette, pine layers, and sloped woodland ridge",
      landmarkStartX: 210,
      landmarkEndX: 390,
    },
    observatory: {
      leftZone: "Observatory dome ribs, star-chart board, and telescope truss",
      centerLandmark: "Circular night dome window, ringed planet, and constellation arc",
      rightZone: "Observatory telescope silhouette, star globe, and astronomer shelf",
      landmarkStartX: 220,
      landmarkEndX: 380,
    },
  });

const TWO_HOST_WIDE_CROPS: Readonly<Record<"left" | "right", StudioRoomCrop>> = Object.freeze({
  left: {
    x: 0,
    y: 0,
    width: 320,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 44,
    roomYawDeg: 2.2,
    keyLightSide: "left",
    facingBias: "right",
    micBoomSide: "left",
  },
  right: {
    x: 280,
    y: 0,
    width: 320,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 56,
    roomYawDeg: -2.2,
    keyLightSide: "right",
    facingBias: "left",
    micBoomSide: "right",
  },
});

const THREE_HOST_WIDE_CROPS: Readonly<Record<StudioSeat, StudioRoomCrop>> = Object.freeze({
  left: {
    x: 0,
    y: 0,
    width: 220,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 44,
    roomYawDeg: 2.4,
    keyLightSide: "left",
    facingBias: "right",
    micBoomSide: "left",
  },
  center: {
    x: 190,
    y: 0,
    width: 220,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 50,
    roomYawDeg: 0,
    keyLightSide: "center",
    facingBias: "center",
    micBoomSide: "center",
  },
  right: {
    x: 380,
    y: 0,
    width: 220,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 56,
    roomYawDeg: -2.4,
    keyLightSide: "right",
    facingBias: "left",
    micBoomSide: "right",
  },
});

const FOCUS_SEAT_CROPS: Readonly<Record<StudioSeat, StudioRoomCrop>> = Object.freeze({
  left: {
    x: 40,
    y: 0,
    width: 230,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 47,
    roomYawDeg: 3.4,
    keyLightSide: "left",
    facingBias: "right",
    micBoomSide: "left",
  },
  center: {
    x: 185,
    y: 0,
    width: 230,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 50,
    roomYawDeg: 0,
    keyLightSide: "center",
    facingBias: "center",
    micBoomSide: "center",
  },
  right: {
    x: 330,
    y: 0,
    width: 230,
    height: STUDIO_ROOM_HEIGHT,
    hostAnchorXPercent: 53,
    roomYawDeg: -3.4,
    keyLightSide: "right",
    facingBias: "left",
    micBoomSide: "right",
  },
});

const VISUAL_ROOM_CROP: StudioRoomCrop = Object.freeze({
  x: 40,
  y: 0,
  width: 520,
  height: STUDIO_ROOM_HEIGHT,
  hostAnchorXPercent: 50,
  roomYawDeg: 0,
  keyLightSide: "center",
  facingBias: "center",
  micBoomSide: "center",
});

export function resolveSeatForHostIndex(hostCount: 2 | 3, index: number): StudioSeat {
  if (hostCount === 2) {
    return index <= 0 ? "left" : "right";
  }
  if (index <= 0) return "left";
  if (index === 1) return "center";
  return "right";
}

export function getWideSeatCrop(hostCount: 2 | 3, seat: StudioSeat): StudioRoomCrop {
  if (hostCount === 2) {
    return seat === "left" ? TWO_HOST_WIDE_CROPS.left : TWO_HOST_WIDE_CROPS.right;
  }
  return THREE_HOST_WIDE_CROPS[seat];
}

export function getFocusSeatCrop(seat: StudioSeat): StudioRoomCrop {
  return FOCUS_SEAT_CROPS[seat];
}

export function getVisualRoomCrop(): StudioRoomCrop {
  return VISUAL_ROOM_CROP;
}

export type AutoDirectorPhase = "wide" | "host-focus" | "visual";

export interface AutoDirectorPreviewStep {
  mode: StudioCameraPreview;
  wideVariant?: "side-by-side" | "split";
  activeHostIndex: number;
  durationMs: number;
  phase: AutoDirectorPhase;
  label: string;
  showVisualOverlay?: boolean;
}

export const AUTO_DIRECTOR_PHASE_ITEMS: readonly {
  phase: AutoDirectorPhase;
  label: string;
}[] = Object.freeze([
  { phase: "wide", label: "Wide" },
  { phase: "host-focus", label: "Host Focus" },
  { phase: "visual", label: "Visual" },
]);

const TWO_HOST_AUTO_SEQUENCE: readonly AutoDirectorPreviewStep[] = Object.freeze([
  { mode: "wide", wideVariant: "side-by-side", activeHostIndex: 0, durationMs: 3400, phase: "wide", label: "Wide", showVisualOverlay: false },
  { mode: "focus", wideVariant: "side-by-side", activeHostIndex: 0, durationMs: 3800, phase: "host-focus", label: "Host Focus", showVisualOverlay: false },
  { mode: "focus", wideVariant: "side-by-side", activeHostIndex: 1, durationMs: 3800, phase: "visual", label: "Host Focus", showVisualOverlay: true },
  { mode: "wide", wideVariant: "split", activeHostIndex: 0, durationMs: 3800, phase: "wide", label: "Wide", showVisualOverlay: false },
]);

const THREE_HOST_AUTO_SEQUENCE: readonly AutoDirectorPreviewStep[] = Object.freeze([
  { mode: "wide", wideVariant: "side-by-side", activeHostIndex: 0, durationMs: 3400, phase: "wide", label: "Wide", showVisualOverlay: false },
  { mode: "focus", wideVariant: "side-by-side", activeHostIndex: 0, durationMs: 3800, phase: "host-focus", label: "Host Focus", showVisualOverlay: false },
  { mode: "focus", wideVariant: "side-by-side", activeHostIndex: 1, durationMs: 3800, phase: "visual", label: "Host Focus", showVisualOverlay: true },
  { mode: "focus", wideVariant: "side-by-side", activeHostIndex: 2, durationMs: 3600, phase: "host-focus", label: "Host Focus", showVisualOverlay: false },
  { mode: "wide", wideVariant: "split", activeHostIndex: 0, durationMs: 3800, phase: "wide", label: "Wide", showVisualOverlay: false },
]);

/**
 * Pure deterministic auto-director preview sequence for Create & Fullscreen Modal (`WP-012.8 Slice 2.5B`).
 * Free of React, DOM, and timers; compatible with `studio-camera.ts` and future Player orchestration.
 */
export function getAutoDirectorPreviewSequence(
  hostCount: 2 | 3,
): readonly AutoDirectorPreviewStep[] {
  return hostCount === 3 ? THREE_HOST_AUTO_SEQUENCE : TWO_HOST_AUTO_SEQUENCE;
}
