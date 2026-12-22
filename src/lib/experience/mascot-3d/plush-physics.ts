import type { KuroEyeExpression } from "./types";

export interface SpringScalar {
  value: number;
  velocity: number;
}

export type WallEdge = "left" | "right" | "top" | "bottom" | null;
export type HorizontalWallEdge = "left" | "right" | null;
export type VerticalWallEdge = "top" | "bottom" | null;
export type CornerName =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | null;

export interface WallSquishState {
  edge: WallEdge;
  /** 0..1 continuous combined squish intensity: min(1, hypot(px, py)) */
  amount: number;
  /** Continuous signed horizontal wall pressure in [-1, 1] (- left, + right) */
  px: number;
  /** Continuous signed vertical wall pressure in [-1, 1] (- top, + bottom) */
  py: number;
  edgeX?: HorizontalWallEdge;
  edgeY?: VerticalWallEdge;
  corner?: CornerName;
  amountX?: number;
  amountY?: number;
}

export interface WallSquishDeformation {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  cornerTiltZ: number;
  puffX: number;
  puffY: number;
}

export interface RoomRoamState {
  /** Normalized room coordinates: 0..1 inside the panoramic studio room */
  x: number;
  y: number;
  vx: number;
  vy: number;
  dragging: boolean;
  /** Which wall Kuro is currently being pressed against (if any) */
  pressedEdge: WallEdge;
  /** 0..1.35 wall press intensity; >= 1.0 triggers breakout pop! */
  wallPress: number;
  /** Ragdoll flight tumble angle (degrees) */
  angleDeg?: number;
  /** Ragdoll angular velocity (deg/sec) */
  angularVel?: number;
  /** Elastic bounce impact squash scale X (rest = 1) */
  impactScaleX?: number;
  /** Elastic bounce impact squash scale Y (rest = 1) */
  impactScaleY?: number;
  /** Elastic squash spring velocity X */
  impactVelX?: number;
  /** Elastic squash spring velocity Y */
  impactVelY?: number;
  /** Edge struck on the most recent step */
  hitEdge?: WallEdge;
  /** Normalized impact intensity (0..1) on the most recent bounce */
  impactStrength?: number;
}

export type PlushPokeReaction =
  | "squish-pop"
  | "hop-twirl"
  | "shy-lean"
  | "giggle-wiggle"
  | "camera-boop";

export const PLUSH_POKE_REACTIONS: readonly PlushPokeReaction[] = Object.freeze([
  "squish-pop",
  "hop-twirl",
  "shy-lean",
  "giggle-wiggle",
  "camera-boop",
] as const);

export interface PlushPhysicsState {
  squash: SpringScalar;
  leanX: SpringScalar;
  leanY: SpringScalar;
  twistZ: SpringScalar;
  earFlop: SpringScalar;
  ringWobbleX: SpringScalar;
  ringWobbleZ: SpringScalar;
  pullX: number;
  pullY: number;
  pullTension: number; // 0..1+ (>1 triggers breakout)
  isPulling: boolean;
  /** Remaining duration (sec) for > < happy squint expression after poke */
  squintTimerSec: number;
  /** Remaining duration (sec) for ^ ^ joyful expression after toss/bounce */
  happyTimerSec: number;
  /** Remaining duration (sec) for dizzy spiral eyes after circular rub */
  dizzyTimerSec: number;
  /** Remaining duration (sec) for shake-off recovery right after dizzy ends */
  shakeOffTimerSec: number;
  /** Remaining duration (sec) for celebratory starry jump */
  celebrateTimerSec: number;
  /** Remaining duration (sec) for brief starry flash on camera-boop poke */
  pokeStarryTimerSec: number;
  /** Remaining duration (sec) for 5-click *POOF!* 360° celebratory spin & pop */
  poofSpinTimerSec: number;
  /** Non-repeating click reaction pool state (combo steps 1..4) */
  lastPokeReaction: PlushPokeReaction | null;
  activePokeReaction: PlushPokeReaction | null;
  pokeReactionTimerSec: number;
  pokeReactionDurationSec: number;
  pokeReactionSign: number;
  /** Accumulated angular sweep (rad) from recent circular drags or fast hover orbits */
  rubAngleAccum: number;
  lastDragAngle: number | null;
}

export interface PoofComboState {
  count: number;
  lastClickMs: number;
}

export interface FreeRoamBodyState {
  /** Viewport normalized coordinates (0.08..0.92) */
  x: number;
  y: number;
  vx: number;
  vy: number;
  dragging: boolean;
  /** Subtle spin velocity when tossed */
  spinVel: number;
  /** Ragdoll flight tumble angle (degrees) */
  angleDeg?: number;
  /** Ragdoll angular velocity (deg/sec) */
  angularVel?: number;
  /** Elastic bounce impact squash scale X (rest = 1) */
  impactScaleX?: number;
  /** Elastic bounce impact squash scale Y (rest = 1) */
  impactScaleY?: number;
  /** Elastic squash spring velocity X */
  impactVelX?: number;
  /** Elastic squash spring velocity Y */
  impactVelY?: number;
  /** Viewport edge struck on the most recent step */
  hitEdge?: WallEdge;
  /** Normalized impact intensity (0..1) on the most recent bounce */
  impactStrength?: number;
}

export interface KuroVisualExtents {
  /** Distance (px) from actor center to outer left/right earcup tip */
  halfW: number;
  /** Distance (px) from actor center to top cat-ear tips */
  topH: number;
  /** Distance (px) from actor center to bottom of golden velour base ring */
  bottomH: number;
}

export interface RoomNormalizedBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export const PULL_ESCAPE_THRESHOLD_PX = 148;
export const WALL_ESCAPE_OVERSHOOT_PX = 76;
export const WALL_SQUISH_MAX_COMPRESS = 0.24;
export const WALL_SQUISH_CROSS_BULGE = 0.11;
export const DIZZY_RUB_THRESHOLD_RAD = Math.PI * 2.4;
export const POOF_COMBO_TARGET = 5;
export const POOF_COMBO_WINDOW_MS = 2500;
export const POOF_SPIN_DURATION_SEC = 0.68;

export function createInitialPoofComboState(): PoofComboState {
  return { count: 0, lastClickMs: 0 };
}

/**
 * Tracks consecutive pokes/clicks on Kuro within a 2.5s rolling window.
 * Clicks 1-4 return rising combo steps (1..4); the 5th consecutive click
 * triggers `*POOF!*` (`triggered: true`) and resets the combo counter cleanly.
 */
export function registerKuroPokeCombo(
  state: PoofComboState,
  nowMs: number,
  windowMs: number = POOF_COMBO_WINDOW_MS,
  targetCount: number = POOF_COMBO_TARGET
): { next: PoofComboState; step: number; triggered: boolean } {
  const withinWindow =
    state.count > 0 && nowMs - state.lastClickMs <= windowMs;
  const nextCount = withinWindow ? state.count + 1 : 1;
  if (nextCount >= targetCount) {
    return {
      next: { count: 0, lastClickMs: nowMs },
      step: targetCount,
      triggered: true,
    };
  }
  return {
    next: { count: nextCount, lastClickMs: nowMs },
    step: nextCount,
    triggered: false,
  };
}

/**
 * Continuous unified 2D wall-pressure deformation formula shared by BOTH
 * `evaluateRoomWallPress` (0px edge anchoring) and `KuroMascot3D` (3D mesh scale).
 * Zero discrete edge/corner branches: sliding smoothly from any wall into a corner
 * and out onto the adjacent wall interpolates scale, diagonal wedge tilt, and
 * opposite-side room-center puff with zero snapping.
 *
 * @param sx Signed horizontal wall pressure in [-1, 1] (- left wall, + right wall)
 * @param sy Signed vertical wall pressure in [-1, 1] (- top wall, + bottom wall)
 */
export function computeWallSquishScale(
  sx: number,
  sy: number
): WallSquishDeformation {
  const cx = Math.max(-1, Math.min(1, sx));
  const cy = Math.max(-1, Math.min(1, sy));
  const ax = Math.abs(cx);
  const ay = Math.abs(cy);
  const diag = Math.min(1, Math.hypot(cx, cy));

  return {
    scaleX: 1 - ax * WALL_SQUISH_MAX_COMPRESS + ay * WALL_SQUISH_CROSS_BULGE,
    scaleY: 1 - ay * WALL_SQUISH_MAX_COMPRESS + ax * WALL_SQUISH_CROSS_BULGE,
    scaleZ: 1 + diag * 0.18,
    // Smoothly 0 on flat walls, continuously wedges diagonally in any corner, unwinds onto next wall
    cornerTiltZ: (-cx * cy * 0.22) || 0,
    // Opposite-side puff toward the open center of the studio room (3D +Y is up, screen +sy is bottom)
    puffX: (-cx * ay * 0.12) || 0,
    puffY: (cy * ax * 0.1) || 0,
  };
}

export function createInitialPlushPhysics(): PlushPhysicsState {
  return {
    squash: { value: 0, velocity: 0 },
    leanX: { value: 0, velocity: 0 },
    leanY: { value: 0, velocity: 0 },
    twistZ: { value: 0, velocity: 0 },
    earFlop: { value: 0, velocity: 0 },
    ringWobbleX: { value: 0, velocity: 0 },
    ringWobbleZ: { value: 0, velocity: 0 },
    pullX: 0,
    pullY: 0,
    pullTension: 0,
    isPulling: false,
    squintTimerSec: 0,
    happyTimerSec: 0,
    dizzyTimerSec: 0,
    shakeOffTimerSec: 0,
    celebrateTimerSec: 0,
    pokeStarryTimerSec: 0,
    poofSpinTimerSec: 0,
    lastPokeReaction: null,
    activePokeReaction: null,
    pokeReactionTimerSec: 0,
    pokeReactionDurationSec: 0.65,
    pokeReactionSign: 1,
    rubAngleAccum: 0,
    lastDragAngle: null,
  };
}

export function createInitialRoomRoamState(): RoomRoamState {
  return {
    x: 0.5,
    y: 0.56,
    vx: 0,
    vy: 0,
    dragging: false,
    pressedEdge: null,
    wallPress: 0,
    angleDeg: 0,
    angularVel: 0,
    impactScaleX: 1,
    impactScaleY: 1,
    impactVelX: 0,
    impactVelY: 0,
    hitEdge: null,
    impactStrength: 0,
  };
}

function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Object.is(a, -0)) a = 0;
  return a;
}

function stepImpactAndRagdoll(params: {
  dt: number;
  vx: number;
  vy: number;
  angleDeg: number;
  angularVel: number;
  impactScaleX: number;
  impactScaleY: number;
  impactVelX: number;
  impactVelY: number;
  hitEdge: WallEdge;
  impactStrength: number;
}): {
  angleDeg: number;
  angularVel: number;
  impactScaleX: number;
  impactScaleY: number;
  impactVelX: number;
  impactVelY: number;
} {
  const { dt, vx, vy, hitEdge, impactStrength } = params;
  let { angleDeg, angularVel, impactScaleX, impactScaleY, impactVelX, impactVelY } = params;

  // Apply crisp perpendicular elastic squash-and-stretch on wall/viewport bounce (~0.78 / 1.22)
  if (hitEdge && impactStrength > 0) {
    const s = Math.max(0.28, Math.min(1, impactStrength));
    if (hitEdge === "left" || hitEdge === "right") {
      impactScaleX = Math.max(0.76, 1 - 0.22 * s);
      impactScaleY = Math.min(1.24, 1 + 0.22 * s);
      impactVelX += 1.55 * s;
      impactVelY -= 1.55 * s;
      angularVel = -angularVel * 0.65 + (hitEdge === "left" ? 1 : -1) * vy * 240;
    } else {
      impactScaleY = Math.max(0.76, 1 - 0.22 * s);
      impactScaleX = Math.min(1.24, 1 + 0.22 * s);
      impactVelY += 1.55 * s;
      impactVelX -= 1.55 * s;
      angularVel = -angularVel * 0.65 + (hitEdge === "bottom" ? 1 : -1) * vx * 240;
    }
    angularVel = Math.max(-520, Math.min(520, angularVel));
  }

  // Elastic damped harmonic spring returning impactScale back to (1, 1) over ~260ms
  const sx: SpringScalar = { value: impactScaleX, velocity: impactVelX };
  const sy: SpringScalar = { value: impactScaleY, velocity: impactVelY };
  stepSpringInPlace(sx, 1, 290, 15.5, dt);
  stepSpringInPlace(sy, 1, 290, 15.5, dt);
  impactScaleX = Math.max(0.72, Math.min(1.28, sx.value));
  impactScaleY = Math.max(0.72, Math.min(1.28, sy.value));
  impactVelX = sx.velocity;
  impactVelY = sy.velocity;
  if (Math.abs(impactScaleX - 1) < 0.002 && Math.abs(impactVelX) < 0.02) {
    impactScaleX = 1;
    impactVelX = 0;
  }
  if (Math.abs(impactScaleY - 1) < 0.002 && Math.abs(impactVelY) < 0.02) {
    impactScaleY = 1;
    impactVelY = 0;
  }

  // Ragdoll flight tumble when moving fast; gentle shortest-path self-righting back to 0deg when slow
  const speed = Math.hypot(vx, vy);
  if (speed >= 0.14) {
    angularVel *= Math.exp(-1.65 * dt);
    angleDeg += angularVel * dt;
  } else {
    const shortest = normalizeAngleDeg(angleDeg);
    const restoreAccel = -shortest * 26 - angularVel * 6.0;
    angularVel += restoreAccel * dt;
    angleDeg = shortest + angularVel * dt;
    if (Math.abs(angleDeg) < 0.18 && Math.abs(angularVel) < 0.6) {
      angleDeg = 0;
      angularVel = 0;
    }
  }

  return {
    angleDeg,
    angularVel,
    impactScaleX,
    impactScaleY,
    impactVelX,
    impactVelY,
  };
}

/**
 * Steps a second-order damped harmonic spring in place (zero allocations).
 */
export function stepSpringInPlace(
  spring: SpringScalar,
  target: number,
  stiffness: number,
  damping: number,
  dtSec: number
): number {
  const dt = Math.min(Math.max(dtSec, 0.001), 0.04);
  const force = (target - spring.value) * stiffness;
  spring.velocity += (force - spring.velocity * damping) * dt;
  spring.value += spring.velocity * dt;
  return spring.value;
}

/**
 * Picks a randomized non-repeating click reaction from the 5-reaction pool.
 */
export function pickNextPlushPokeReaction(
  lastReaction: PlushPokeReaction | null,
): PlushPokeReaction {
  const candidates = PLUSH_POKE_REACTIONS.filter((r) => r !== lastReaction);
  return candidates[Math.floor(Math.random() * candidates.length)] ?? "squish-pop";
}

/**
 * Triggers a varied non-repeating plush click reaction (combo steps 1..4) across
 * squish-pop, hop-twirl, shy-lean, giggle-wiggle, and camera-boop.
 */
export function triggerPlushPoke(
  physics: PlushPhysicsState,
  hitOffsetX = 0,
  comboStep = 1
): PlushPokeReaction {
  const safeStep = Math.max(1, Math.min(POOF_COMBO_TARGET, comboStep));
  const boost = 1 + (safeStep - 1) * 0.1;
  const reaction = pickNextPlushPokeReaction(physics.lastPokeReaction);
  const sign = hitOffsetX >= 0 ? 1 : -1;

  physics.lastPokeReaction = reaction;
  physics.activePokeReaction = reaction;
  physics.pokeReactionSign = sign;
  physics.squintTimerSec = 0;
  physics.happyTimerSec = 0;
  physics.pokeStarryTimerSec = 0;

  switch (reaction) {
    case "squish-pop":
      physics.pokeReactionDurationSec = 0.62;
      physics.pokeReactionTimerSec = 0.62;
      physics.squash.velocity -= 7.2 * boost;
      physics.squash.value = Math.max(-0.28, physics.squash.value - 0.16 * Math.min(1.25, boost));
      physics.leanX.velocity += -hitOffsetX * 2.8 * boost;
      physics.earFlop.velocity += 5.8 * boost;
      physics.ringWobbleX.velocity += 4.2 * boost;
      physics.squintTimerSec = 0.66;
      break;
    case "hop-twirl":
      physics.pokeReactionDurationSec = 0.72;
      physics.pokeReactionTimerSec = 0.72;
      physics.squash.velocity += 6.2 * boost;
      physics.earFlop.velocity += 7.2 * boost;
      physics.twistZ.velocity += sign * 3.8;
      physics.ringWobbleZ.velocity += sign * 4.8;
      physics.happyTimerSec = 0.82;
      break;
    case "shy-lean":
      physics.pokeReactionDurationSec = 0.68;
      physics.pokeReactionTimerSec = 0.68;
      physics.squash.velocity -= 3.6 * boost;
      physics.leanX.velocity += -sign * 4.4 * boost;
      physics.leanY.velocity -= 3.4 * boost;
      physics.twistZ.velocity += -sign * 3.2;
      physics.earFlop.velocity += 8.6 * boost;
      physics.ringWobbleX.velocity -= 4.2;
      physics.squintTimerSec = 0.72;
      break;
    case "giggle-wiggle":
      physics.pokeReactionDurationSec = 0.7;
      physics.pokeReactionTimerSec = 0.7;
      physics.squash.velocity -= 4.4 * boost;
      physics.twistZ.velocity += sign * 5.6 * boost;
      physics.earFlop.velocity += 6.8 * boost;
      physics.ringWobbleZ.velocity += sign * 5.8;
      physics.happyTimerSec = 0.82;
      break;
    case "camera-boop":
      physics.pokeReactionDurationSec = 0.64;
      physics.pokeReactionTimerSec = 0.64;
      physics.squash.velocity += 4.8 * boost;
      physics.leanY.velocity += 3.8 * boost;
      physics.earFlop.velocity += 5.2 * boost;
      physics.ringWobbleX.velocity += 6.6 * boost;
      physics.ringWobbleZ.velocity += sign * 3.8;
      physics.pokeStarryTimerSec = 0.74;
      break;
  }

  return reaction;
}

/**
 * Triggers the 5-click `*POOF!*` transformation squash-and-360Â° celebratory spin pop!
 */
export function triggerPlushPoofSpin(physics: PlushPhysicsState): void {
  physics.squash.value = -0.24;
  physics.squash.velocity = 9.2;
  physics.earFlop.velocity += 8.6;
  physics.twistZ.velocity += 5.2;
  physics.ringWobbleX.velocity -= 6.4;
  physics.ringWobbleZ.velocity += 6.2;
  physics.squintTimerSec = 0;
  physics.poofSpinTimerSec = POOF_SPIN_DURATION_SEC;
  physics.celebrateTimerSec = Math.max(physics.celebrateTimerSec, 1.45);
}

/**
 * Triggers a joyful starry bounce (e.g. Part 1 ready or docking back in).
 */
export function triggerPlushCelebrate(physics: PlushPhysicsState): void {
  physics.squash.velocity += 5.6;
  physics.earFlop.velocity += 6.2;
  physics.ringWobbleX.velocity -= 4.8;
  physics.celebrateTimerSec = 1.65;
}

/**
 * Triggers a warm ^ ^ happy bounce (e.g. soft landing on the studio desk).
 */
export function triggerPlushHappy(physics: PlushPhysicsState): void {
  physics.squash.velocity -= 3.8;
  physics.earFlop.velocity += 3.6;
  physics.happyTimerSec = 0.85;
}

/**
 * Feeds pointer drag or rapid circular hover deltas (relative to mascot center) to detect
 * rapid circular rubbing -> dizzy spiral eyes + twist. Returns true when dizzy triggers.
 */
export function feedCircularRubSample(
  physics: PlushPhysicsState,
  relX: number,
  relY: number,
  opts?: {
    dtSec?: number;
    minAngularSpeedRadPerSec?: number;
    thresholdRad?: number;
  }
): boolean {
  const radius = Math.hypot(relX, relY);
  if (radius < 14) return false;

  const angle = Math.atan2(relY, relX);
  if (physics.lastDragAngle === null) {
    physics.lastDragAngle = angle;
    return false;
  }

  let delta = angle - physics.lastDragAngle;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  physics.lastDragAngle = angle;

  const minSpeed = opts?.minAngularSpeedRadPerSec ?? 0;
  const dt = opts?.dtSec ?? 0;
  if (minSpeed > 0 && dt > 0) {
    const angularSpeed = Math.abs(delta) / Math.max(0.004, dt);
    if (angularSpeed < minSpeed) {
      physics.rubAngleAccum = Math.max(0, physics.rubAngleAccum - dt * 4.2);
      return false;
    }
  }

  if (Math.abs(delta) > 0.03 && Math.abs(delta) < 1.35) {
    physics.rubAngleAccum += Math.abs(delta);
    physics.twistZ.velocity += delta * (minSpeed > 0 ? 1.4 : 2.8);
    physics.earFlop.velocity += delta * (minSpeed > 0 ? 1.1 : 2.2);
  }

  const threshold = opts?.thresholdRad ?? DIZZY_RUB_THRESHOLD_RAD;
  if (physics.rubAngleAccum >= threshold) {
    physics.rubAngleAccum = 0;
    physics.dizzyTimerSec = 2.4;
    physics.shakeOffTimerSec = 0;
    physics.squintTimerSec = 0;
    physics.pokeStarryTimerSec = 0;
    physics.twistZ.velocity += 4.5;
    physics.ringWobbleZ.velocity += 5.5;
    return true;
  }
  return false;
}

/**
 * Updates pull-to-escape tension as the user drags Kuro toward any edge.
 */
export function evaluatePullToEscape(
  dragDxPx: number,
  dragDyPx: number,
  thresholdPx: number = PULL_ESCAPE_THRESHOLD_PX
): {
  tension: number;
  shouldEscape: boolean;
  normX: number;
  normY: number;
} {
  const dist = Math.hypot(dragDxPx, dragDyPx);
  if (dist < 10) {
    return { tension: 0, shouldEscape: false, normX: 0, normY: 0 };
  }
  const tension = dist / Math.max(40, thresholdPx);
  return {
    tension: Math.min(1.45, tension),
    shouldEscape: dist >= thresholdPx,
    normX: dragDxPx / dist,
    normY: -dragDyPx / dist,
  };
}

function normalizeVisualExtents(
  extents: number | KuroVisualExtents
): KuroVisualExtents {
  if (typeof extents === "number") {
    return {
      halfW: extents,
      topH: extents * 0.92,
      bottomH: extents * 0.92,
    };
  }
  return extents;
}

/**
 * Computes exact normalized center bounds where Kuro's rendered silhouette
 * touches the 0px inner edges of the panoramic studio room.
 */
export function computeRoomNormalizedBounds(
  roomWidth: number,
  roomHeight: number,
  extents: number | KuroVisualExtents
): RoomNormalizedBounds {
  const safeW = Math.max(120, roomWidth);
  const safeH = Math.max(120, roomHeight);
  const { halfW, topH, bottomH } = normalizeVisualExtents(extents);

  const clampedHalfW = Math.min(safeW * 0.44, Math.max(12, halfW));
  const clampedTopH = Math.min(safeH * 0.46, Math.max(12, topH));
  const clampedBottomH = Math.min(safeH * 0.48, Math.max(12, bottomH));

  return {
    minX: clampedHalfW / safeW,
    maxX: (safeW - clampedHalfW) / safeW,
    minY: clampedTopH / safeH,
    maxY: (safeH - clampedBottomH) / safeH,
  };
}

/**
 * Evaluates dragging crochet Kuro inside the panoramic studio room using a continuous
 * 2D signed wall-pressure vector (px, py) in [-1, 1]Â².
 * Accounts smoothly for perpendicular squash bulge so sliding edge -> corner -> edge
 * maintains exact 0px silhouette contact with ZERO positional or scale snapping,
 * and launches along the exact push vector (px, py) / hypot(px, py) at 100% pressure.
 */
export function evaluateRoomWallPress(
  pointerClientX: number,
  pointerClientY: number,
  roomRect: { left: number; top: number; width: number; height: number },
  mascotExtents: number | KuroVisualExtents = 66,
  overshootThresholdPx: number = WALL_ESCAPE_OVERSHOOT_PX
): {
  x: number;
  y: number;
  px: number;
  py: number;
  pressedEdge: WallEdge;
  edgeX: HorizontalWallEdge;
  edgeY: VerticalWallEdge;
  corner: CornerName;
  wallPressX: number;
  wallPressY: number;
  wallPress: number;
  shouldEscape: boolean;
  launchDir: { x: number; y: number };
} {
  const safeW = Math.max(120, roomRect.width);
  const safeH = Math.max(120, roomRect.height);
  const safeThresh = Math.max(24, overshootThresholdPx);
  const { halfW, topH, bottomH } = normalizeVisualExtents(mascotExtents);

  // Exact center offsets where Kuro's un-squished outer silhouette touches 0px wall edges
  const effHalfW = Math.min(safeW * 0.44, Math.max(12, halfW));
  const effTopH = Math.min(safeH * 0.46, Math.max(12, topH));
  const effBottomH = Math.min(safeH * 0.48, Math.max(12, bottomH));

  const localX = pointerClientX - roomRect.left;
  const localY = pointerClientY - roomRect.top;

  // First pass: base un-bulged overshoot on each axis independently
  const baseLeftOver = effHalfW - localX;
  const baseRightOver = localX - (safeW - effHalfW);
  const baseTopOver = effTopH - localY;
  const baseBottomOver = localY - (safeH - effBottomH);

  const baseAx = Math.min(1, Math.max(baseLeftOver, baseRightOver, 0) / safeThresh);
  const baseAy = Math.min(1, Math.max(baseTopOver, baseBottomOver, 0) / safeThresh);

  // Second pass: bulge-aware contact boundaries guarantee C0 continuity across px=0 / py=0!
  const effLeftEdge = effHalfW * (1 + baseAy * WALL_SQUISH_CROSS_BULGE);
  const effRightEdge = safeW - effHalfW * (1 + baseAy * WALL_SQUISH_CROSS_BULGE);
  const effTopEdge = effTopH * (1 + baseAx * WALL_SQUISH_CROSS_BULGE);
  const effBottomEdge = safeH - effBottomH * (1 + baseAx * WALL_SQUISH_CROSS_BULGE);

  const pxRaw =
    localX < effLeftEdge
      ? -(effLeftEdge - localX) / safeThresh
      : localX > effRightEdge
        ? (localX - effRightEdge) / safeThresh
        : 0;
  const pyRaw =
    localY < effTopEdge
      ? -(effTopEdge - localY) / safeThresh
      : localY > effBottomEdge
        ? (localY - effBottomEdge) / safeThresh
        : 0;

  const px = Math.max(-1, Math.min(1, pxRaw));
  const py = Math.max(-1, Math.min(1, pyRaw));

  const edgeX: HorizontalWallEdge =
    px < -0.001 ? "left" : px > 0.001 ? "right" : null;
  const edgeY: VerticalWallEdge =
    py < -0.001 ? "top" : py > 0.001 ? "bottom" : null;
  const corner: CornerName = edgeX && edgeY ? `${edgeY}-${edgeX}` : null;

  const wallPressX = Math.abs(px);
  const wallPressY = Math.abs(py);

  let pressedEdge: WallEdge = null;
  if (wallPressX > 0 && wallPressX >= wallPressY) {
    pressedEdge = edgeX;
  } else if (wallPressY > 0) {
    pressedEdge = edgeY;
  }

  // Smooth combined radial pressure from (pxRaw, pyRaw) â€” breakout at hypot >= 1.0
  const rawMag = Math.hypot(pxRaw, pyRaw);
  const wallPress = Math.min(1, rawMag);
  const shouldEscape = rawMag >= 1.0;

  // Shared continuous 3D squish math pins outer silhouette flush at 0px with zero corner snap!
  const { scaleX, scaleY } = computeWallSquishScale(px, py);
  const liveHalfW = effHalfW * scaleX;
  const liveTopH = effTopH * scaleY;
  const liveBottomH = effBottomH * scaleY;

  const clampedXpx = Math.max(liveHalfW, Math.min(safeW - liveHalfW, localX));
  const clampedYpx = Math.max(liveTopH, Math.min(safeH - liveBottomH, localY));

  // Exact normalized outward push vector (screen coordinates: +X right, +Y down)
  const launchDir =
    rawMag > 0.001
      ? { x: pxRaw / rawMag, y: pyRaw / rawMag }
      : { x: 0, y: -1 };

  return {
    x: clampedXpx / safeW,
    y: clampedYpx / safeH,
    px,
    py,
    pressedEdge,
    edgeX,
    edgeY,
    corner,
    wallPressX,
    wallPressY,
    wallPress,
    shouldEscape,
    launchDir,
  };
}

/**
 * Steps free edge-to-edge room roaming inside the panoramic studio room
 * with soft wall & studio-desk bounces, elastic impact squash-and-stretch,
 * and ragdoll flight spin with gentle self-righting.
 */
export function stepRoomRoam(
  room: RoomRoamState,
  dtSec: number,
  elapsedSec: number,
  bounds?: RoomNormalizedBounds
): { next: RoomRoamState; bouncedEdge: WallEdge; impactStrength: number } {
  if (room.dragging) {
    return { next: room, bouncedEdge: null, impactStrength: 0 };
  }

  const dt = Math.min(Math.max(dtSec, 0.001), 0.05);
  let { x, y, vx, vy } = room;

  // Cozy studio air drag + tiny buoyant drift
  const drag = Math.exp(-2.6 * dt);
  vx *= drag;
  vy *= drag;

  const speed = Math.hypot(vx, vy);
  if (speed < 0.04) {
    x += Math.sin(elapsedSec * 0.7) * 0.004 * dt;
    y += Math.cos(elapsedSec * 1.1) * 0.006 * dt;
  } else {
    x += vx * dt;
    y += vy * dt;
  }

  // Edge-to-edge inner bounds matching Kuro's visual silhouette
  const minX = bounds?.minX ?? 0.09;
  const maxX = bounds?.maxX ?? 0.91;
  const minY = bounds?.minY ?? 0.24;
  const maxY = bounds?.maxY ?? 0.74;

  let bouncedEdge: WallEdge = null;
  let impactStrength = 0;
  if (x < minX) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vx) / 0.85));
    x = minX;
    vx = Math.abs(vx) * 0.62;
    bouncedEdge = "left";
  } else if (x > maxX) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vx) / 0.85));
    x = maxX;
    vx = -Math.abs(vx) * 0.62;
    bouncedEdge = "right";
  }

  if (y < minY) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vy) / 0.85));
    y = minY;
    vy = Math.abs(vy) * 0.56;
    bouncedEdge = "top";
  } else if (y > maxY) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vy) / 0.85));
    y = maxY;
    vy = -Math.abs(vy) * 0.56;
    bouncedEdge = "bottom";
  }

  const dyn = stepImpactAndRagdoll({
    dt,
    vx,
    vy,
    angleDeg: room.angleDeg ?? 0,
    angularVel: room.angularVel ?? 0,
    impactScaleX: room.impactScaleX ?? 1,
    impactScaleY: room.impactScaleY ?? 1,
    impactVelX: room.impactVelX ?? 0,
    impactVelY: room.impactVelY ?? 0,
    hitEdge: bouncedEdge,
    impactStrength: bouncedEdge ? Math.max(0.32, impactStrength) : 0,
  });

  return {
    next: {
      x,
      y,
      vx,
      vy,
      dragging: false,
      pressedEdge: null,
      wallPress: 0,
      angleDeg: dyn.angleDeg,
      angularVel: dyn.angularVel,
      impactScaleX: dyn.impactScaleX,
      impactScaleY: dyn.impactScaleY,
      impactVelX: dyn.impactVelX,
      impactVelY: dyn.impactVelY,
      hitEdge: bouncedEdge,
      impactStrength: bouncedEdge ? Math.max(0.32, impactStrength) : 0,
    },
    bouncedEdge,
    impactStrength: bouncedEdge ? Math.max(0.32, impactStrength) : 0,
  };
}

/**
 * Steps all plush soft-body springs and expression timers in place.
 */
export function stepPlushPhysics(
  physics: PlushPhysicsState,
  dtSec: number,
  reducedMotion: boolean
): void {
  const dt = Math.min(Math.max(dtSec, 0.001), 0.05);

  if (physics.squintTimerSec > 0) {
    physics.squintTimerSec = Math.max(0, physics.squintTimerSec - dt);
  }
  if (physics.happyTimerSec > 0) {
    physics.happyTimerSec = Math.max(0, physics.happyTimerSec - dt);
  }
  if (physics.celebrateTimerSec > 0) {
    physics.celebrateTimerSec = Math.max(0, physics.celebrateTimerSec - dt);
  }
  if (physics.pokeStarryTimerSec > 0) {
    physics.pokeStarryTimerSec = Math.max(0, physics.pokeStarryTimerSec - dt);
  }
  if (physics.pokeReactionTimerSec > 0) {
    physics.pokeReactionTimerSec = Math.max(0, physics.pokeReactionTimerSec - dt);
    if (physics.pokeReactionTimerSec === 0) {
      physics.activePokeReaction = null;
    }
  }
  if (physics.poofSpinTimerSec > 0) {
    physics.poofSpinTimerSec = Math.max(0, physics.poofSpinTimerSec - dt);
  }
  if (physics.dizzyTimerSec > 0) {
    const prev = physics.dizzyTimerSec;
    physics.dizzyTimerSec = Math.max(0, physics.dizzyTimerSec - dt);
    if (prev > 0 && physics.dizzyTimerSec === 0) {
      physics.shakeOffTimerSec = 0.52;
      physics.earFlop.velocity += 7.5;
    }
  } else if (physics.shakeOffTimerSec > 0) {
    physics.shakeOffTimerSec = Math.max(0, physics.shakeOffTimerSec - dt);
  }

  physics.rubAngleAccum = Math.max(0, physics.rubAngleAccum - dt * 2.4);

  if (reducedMotion) {
    physics.squash.value = 0;
    physics.squash.velocity = 0;
    physics.leanX.value = 0;
    physics.leanY.value = 0;
    physics.twistZ.value = 0;
    physics.earFlop.value = 0;
    physics.ringWobbleX.value = 0;
    physics.ringWobbleZ.value = 0;
    return;
  }

  const targetSquash = physics.isPulling ? physics.pullTension * 0.24 : 0;
  const targetLeanX = physics.isPulling
    ? physics.pullX * physics.pullTension * 0.42
    : 0;
  const targetLeanY = physics.isPulling
    ? physics.pullY * physics.pullTension * 0.36
    : 0;

  stepSpringInPlace(physics.squash, targetSquash, 185, 11.5, dt);
  stepSpringInPlace(physics.leanX, targetLeanX, 130, 10.5, dt);
  stepSpringInPlace(physics.leanY, targetLeanY, 130, 10.5, dt);
  stepSpringInPlace(physics.twistZ, 0, 115, 9.2, dt);
  stepSpringInPlace(physics.earFlop, -physics.squash.velocity * 0.08, 105, 7.8, dt);
  stepSpringInPlace(physics.ringWobbleX, -physics.leanY.value * 0.5, 88, 6.4, dt);
  stepSpringInPlace(physics.ringWobbleZ, -physics.leanX.value * 0.65, 88, 6.4, dt);
}

/**
 * Resolves the highest-priority facial eye expression from active physics
 * triggers and any external stage/wall-squish override.
 */
export function resolveActiveEyeExpression(
  physics: PlushPhysicsState,
  override?: KuroEyeExpression
): KuroEyeExpression {
  if (physics.dizzyTimerSec > 0) return "dizzy";
  if (physics.pokeStarryTimerSec > 0) return "starry";
  if (physics.squintTimerSec > 0) return "squint";
  if (physics.celebrateTimerSec > 0) return "starry";
  if (physics.happyTimerSec > 0) return "happy";
  return override ?? "normal";
}

/**
 * Steps free-roaming escaped plush Kuro floating/toss physics with soft
 * viewport edge bouncing, elastic impact squash-and-stretch, and ragdoll spin.
 */
export function stepFreeRoamBody(
  body: FreeRoamBodyState,
  dtSec: number,
  elapsedSec: number
): FreeRoamBodyState {
  if (body.dragging) {
    return body;
  }

  const dt = Math.min(Math.max(dtSec, 0.001), 0.05);
  let { x, y, vx, vy, spinVel } = body;

  const drag = Math.exp(-2.1 * dt);
  vx *= drag;
  vy *= drag;
  spinVel *= Math.exp(-3.2 * dt);

  x += vx * dt + Math.sin(elapsedSec * 0.65) * 0.006 * dt;
  y += vy * dt + Math.cos(elapsedSec * 1.15) * 0.009 * dt;

  const minX = 0.09;
  const maxX = 0.91;
  const minY = 0.13;
  const maxY = 0.84;

  let hitEdge: WallEdge = null;
  let impactStrength = 0;

  if (x < minX) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vx) / 0.85));
    x = minX;
    vx = Math.abs(vx) * 0.72 + 0.04;
    hitEdge = "left";
  } else if (x > maxX) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vx) / 0.85));
    x = maxX;
    vx = -Math.abs(vx) * 0.72 - 0.04;
    hitEdge = "right";
  }

  if (y < minY) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vy) / 0.85));
    y = minY;
    vy = Math.abs(vy) * 0.72 + 0.04;
    hitEdge = "top";
  } else if (y > maxY) {
    impactStrength = Math.max(impactStrength, Math.min(1, Math.abs(vy) / 0.85));
    y = maxY;
    vy = -Math.abs(vy) * 0.72 - 0.04;
    hitEdge = "bottom";
  }

  const dyn = stepImpactAndRagdoll({
    dt,
    vx,
    vy,
    angleDeg: body.angleDeg ?? 0,
    angularVel: body.angularVel ?? spinVel * 95,
    impactScaleX: body.impactScaleX ?? 1,
    impactScaleY: body.impactScaleY ?? 1,
    impactVelX: body.impactVelX ?? 0,
    impactVelY: body.impactVelY ?? 0,
    hitEdge,
    impactStrength: hitEdge ? Math.max(0.32, impactStrength) : 0,
  });

  return {
    x,
    y,
    vx,
    vy,
    dragging: false,
    spinVel,
    angleDeg: dyn.angleDeg,
    angularVel: dyn.angularVel,
    impactScaleX: dyn.impactScaleX,
    impactScaleY: dyn.impactScaleY,
    impactVelX: dyn.impactVelX,
    impactVelY: dyn.impactVelY,
    hitEdge,
    impactStrength: hitEdge ? Math.max(0.32, impactStrength) : 0,
  };
}
