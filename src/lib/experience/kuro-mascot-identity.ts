/**
 * Shared identity contract for Kuro's non-speaking studio-guide mascot.
 * Keeps the procedural Three.js renderer and the SVG compatibility fallback
 * (`KuroMascotIdent`) visually aligned with zero identity or palette drift.
 */

export const KURO_MASCOT_PALETTE = Object.freeze({
  eyeCyan: "#38E8FF",
  eyeCyanEmissive: "#22E4FF",
  eyeCyanRim: "#00B4DF",
  eyeCatchlight: "#ECFCFF",
  haloGold: "#F5BE58",
  haloEmissive: "#C97D1E",
  headsetCobalt: "#1E4ED8",
  bandNavy: "#111C38",
  innerEarNavy: "#0A1228",
  creamTrim: "#F4E7CE",
  coralAccent: "#F06449",
  coralEmissive: "#D64126",
  silverBody: "#C9D9E8",
  silverBezel: "#DCE7F2",
  slateMetal: "#6D829B",
  displayDark: "#101928",
  ventDark: "#334861",
} as const);

export const KURO_MASCOT_GRILLE_SPEC = Object.freeze({
  topVentCount: 3,
  leftVentCount: 3,
  rightVentCount: 3,
  lowerBandCount: 0,
  displayVentCount: 0,
  capsuleRounded: true,
  mirroredSides: true,
} as const);

export const KURO_MASCOT_STATES = [
  "idle",
  "greeting",
  "listening",
  "ready",
  "preparing",
  "error",
] as const;

export type SharedMascotState = (typeof KURO_MASCOT_STATES)[number];

export type MascotFallbackReason =
  | "ssr"
  | "loading"
  | "reduced-motion"
  | "webgl-unavailable"
  | "webgl-init-error"
  | "webgl-context-lost"
  | "software-renderer"
  | "save-data"
  | "low-power-hardware"
  | "low-fps"
  | "error-boundary"
  | "static-context";

export const KURO_MASCOT_INTERACTION_LIMITS = Object.freeze({
  maxYawDeg: 4.8,
  maxPitchDeg: 3.8,
  touchHoldMs: 550,
  tapThresholdPx: 14,
  tapThrottleMs: 2500,
  bubbleIntervalMs: 7000,
} as const);

export const KURO_MASCOT_PERF_THRESHOLDS = Object.freeze({
  warmupMs: 1800,
  minAcceptableFps: 24,
  sustainedLowFpsMs: 2000,
  maxDprNormal: 1.5,
  maxDprLowPower: 1.0,
  idleFpsCap: 20,
  activeFpsTarget: 60,
  minHardwareCores: 3,
  targetMaxTriangles: 12000,
  hardMaxTriangles: 15000,
  targetMaxDrawCalls: 32,
  hardMaxDrawCalls: 36,
  targetMaxMaterials: 16,
  hardMaxMaterials: 20,
} as const);

export const KURO_MASCOT_COPY = Object.freeze({
  activationLabel: "Talk to Kuro — studio guide",
  tipActionLabel: "Show another Kuro tip",
  mascotRoleName: "Kuro studio mascot",
} as const);
