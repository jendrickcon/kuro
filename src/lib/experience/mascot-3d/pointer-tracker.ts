import type { KuroInteractionTarget } from "./types";

export interface DampedPointerState {
  currentX: number;
  currentY: number;
  proximity: number;
  touchHoldUntilMs: number;
  targetX: number;
  targetY: number;
  active: boolean;
}

export interface MascotRigTargets {
  /** Eye local offset X in scene units (constrained tight inside face recess) */
  eyeOffsetX: number;
  /** Eye local offset Y in scene units */
  eyeOffsetY: number;
  /** Head/body yaw rotation in radians (max ~Â±5 deg) */
  headYawRad: number;
  /** Head/body pitch rotation in radians (max ~Â±4 deg) */
  headPitchRad: number;
  /** Subtle headset parallax X offset in scene units */
  headsetParallaxX: number;
  /** Subtle headset parallax Y offset in scene units */
  headsetParallaxY: number;
  /** Inverse floating halo ring parallax X */
  haloOffsetX: number;
  /** Inverse floating halo ring parallax Y */
  haloOffsetY: number;
  /** Smile glow boost (0..1) from pointer proximity */
  smileGlowBoost: number;
}

export const TOUCH_HOLD_MIN_MS = 450;
export const TOUCH_HOLD_MAX_MS = 650;
export const TOUCH_HOLD_DEFAULT_MS = 550;

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(-1, Math.min(1, value));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Frame-rate independent exponential damping (same formula as THREE.MathUtils.damp).
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSec: number
): number {
  const safeDt = Math.max(0, Math.min(dtSec, 0.1));
  const factor = 1 - Math.exp(-lambda * safeDt);
  return current + (target - current) * factor;
}

/**
 * Normalizes client coordinates relative to a bounding rect into clamped [-1, 1]
 * space where +x is right and +y is up (matching 3D scene coordinates).
 */
export function normalizePointerToStage(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): { x: number; y: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0 };
  }
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
  return {
    x: clampUnit(nx),
    y: clampUnit(ny),
  };
}

/**
 * Normalizes any viewport-wide cursor coordinate relative to Kuro's live on-screen
 * canvas center into a smooth clamped [-1, 1] gaze vector (+x right, +y up).
 * Uses a responsive half-viewport reach radius so moving across the headline,
 * buttons, or top navigation smoothly directs Kuro's gaze all the way to full tilt.
 */
export function normalizeViewportPointerToMascot(
  clientX: number,
  clientY: number,
  mascotRect: { left: number; top: number; width: number; height: number },
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  if (
    mascotRect.width <= 0 ||
    mascotRect.height <= 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return { x: 0, y: 0 };
  }
  const centerX = mascotRect.left + mascotRect.width * 0.5;
  const centerY = mascotRect.top + mascotRect.height * 0.5;
  const reachX = Math.max(mascotRect.width * 0.62, viewportWidth * 0.38);
  const reachY = Math.max(mascotRect.height * 0.62, viewportHeight * 0.4);
  const nx = (clientX - centerX) / reachX;
  const ny = -(clientY - centerY) / reachY;
  return {
    x: clampUnit(nx),
    y: clampUnit(ny),
  };
}

export function createInitialPointerState(): DampedPointerState {
  return {
    currentX: 0,
    currentY: 0,
    proximity: 0,
    touchHoldUntilMs: 0,
    targetX: 0,
    targetY: 0,
    active: false,
  };
}

/**
 * Steps damped pointer interpolation by dtSec. Respects touch hold duration
 * after pointerup before easing back to neutral center.
 */
export function stepPointerState(
  state: DampedPointerState,
  input: KuroInteractionTarget | undefined,
  nowMs: number,
  dtSec: number
): DampedPointerState {
  const isHoldingTouch = nowMs < state.touchHoldUntilMs;
  const hasActiveInput = Boolean(input?.active);

  const desiredActive = hasActiveInput || isHoldingTouch;
  const desiredX = hasActiveInput
    ? clampUnit(input!.x)
    : isHoldingTouch
      ? clampUnit(state.targetX)
      : 0;
  const desiredY = hasActiveInput
    ? clampUnit(input!.y)
    : isHoldingTouch
      ? clampUnit(state.targetY)
      : 0;

  const trackLambda = desiredActive ? 7.5 : 4.2;
  const nextX = dampValue(state.currentX, desiredX, trackLambda, dtSec);
  const nextY = dampValue(state.currentY, desiredY, trackLambda, dtSec);

  const distFromCenter = Math.hypot(desiredX, desiredY);
  const desiredProximity = desiredActive
    ? Math.max(0.25, 1 - Math.min(distFromCenter, 1.35) * 0.45)
    : 0;
  const nextProximity = dampValue(state.proximity, desiredProximity, 5.5, dtSec);

  return {
    currentX: nextX,
    currentY: nextY,
    proximity: nextProximity,
    touchHoldUntilMs: state.touchHoldUntilMs,
    targetX: hasActiveInput ? desiredX : state.targetX,
    targetY: hasActiveInput ? desiredY : state.targetY,
    active: desiredActive,
  };
}

/**
 * Converts damped normalized pointer coordinates (-1..1) into constrained 3D rig
 * transforms:
 * - Eyes shift within a tight ~5-7px equivalent so they never detach from the grille
 * - Head/body tilts smoothly up to Â±4.8Â° yaw and Â±3.8Â° pitch
 * - Headset shifts slightly for subtle 3D parallax
 * - Golden floating halo shifts in the opposite direction
 */
export function computeMascotRigTargets(
  dampedX: number,
  dampedY: number,
  proximity: number,
  reducedMotion: boolean
): MascotRigTargets {
  if (reducedMotion) {
    return {
      eyeOffsetX: 0,
      eyeOffsetY: 0,
      headYawRad: 0,
      headPitchRad: 0,
      headsetParallaxX: 0,
      headsetParallaxY: 0,
      haloOffsetX: 0,
      haloOffsetY: 0,
      smileGlowBoost: 0,
    };
  }

  const x = clampUnit(dampedX);
  const y = clampUnit(dampedY);
  const prox = Math.max(0, Math.min(1, proximity));

  const maxYawRad = (4.8 * Math.PI) / 180;
  const maxPitchRad = (3.8 * Math.PI) / 180;

  return {
    eyeOffsetX: x * 0.058,
    eyeOffsetY: y * 0.042,
    headYawRad: x * maxYawRad,
    headPitchRad: -y * maxPitchRad,
    headsetParallaxX: x * 0.024,
    headsetParallaxY: y * 0.016,
    haloOffsetX: -x * 0.055,
    haloOffsetY: -y * 0.026,
    smileGlowBoost: prox,
  };
}
