import { clamp, lerp, rangeProgress, smoothstep } from "./meet-kuro-showcase";
import {
  TRAIN_DEPTH_LANES,
  TRAIN_STAGE,
  TRAIN_WALL,
  clampFocusYForMaxFloor,
  computeVisibleFloorFraction,
  easeInOutCubic,
  laneScale,
  rigScaleForFeetY,
  type StudioCameraInstruction,
} from "./train-car-geometry";

/**
 * Pure deterministic train-chase camera, revised depth-lane, and 7-shot Chase Director engine (b4–b5: 24–32s).
 * Built strictly on the revised Kuro Train Car Blueprint (`train-car-geometry.ts`):
 * - Wall plane: `100u = 1.7m = 218px` (`1m = 128px`, `doorH = 250px = 1.15H`, `doorW = 166px = 0.76H`).
 * - Revised aisle lanes:
 *   - Far host (Leo): `feetY = 366` -> `laneScale = 1.120`
 *   - Kuro + Kuro's trail: `feetY = 372` -> `laneScale = 1.157` (between the hosts!)
 *   - Near host (Maya): `feetY = 378` -> `laneScale = 1.193` (covers Kuro's trail!)
 *   - Near-camera foreground max: `feetY = 404` -> `laneScale = 1.349` (max 1.35!)
 * - Visible floor capped strictly at <= 25% of frame height in EVERY directed shot!
 * - Directed 7-shot choreography:
 *   - 24.0–25.0 wide static car (zoom 0.90); Kuro enters left to center
 *   - 25.0–25.6 medium on Kuro (zoom 1.30); light sweeps from left
 *   - 25.6–26.8 pan left to hosts running in (medium, zoom 1.20)
 *   - 26.8–28.2 wide tracking (zoom 0.95): hosts, Kuro ahead, passengers sliding by
 *   - 28.2–29.05 close tracking on hosts (zoom 1.50), then whip-pan to Kuro ahead (zoom 1.40, 29.05–29.45)
 *   - 29.45–30.2 pull back to wide (zoom 0.90) as background decelerates
 *   - 30.2–31.5 static wide: all three exit off the right
 */
export const CHASE_ACCEL_START_SEC = 27.4;
export const CHASE_STEADY_START_SEC = 28.8;
export const CHASE_DECEL_START_SEC = 31.5;
export const CHASE_STATIC_END_SEC = 32.5;

/** Canonical wall-plane scale (218px per 100 rig units) & blueprint door dimensions */
export const AISLE_WALL_SCALE = TRAIN_STAGE.pxPerRigUnit; // 2.177
export const AISLE_CHAR_HEIGHT_PX = TRAIN_STAGE.canonicalRigHeightPxAtWall; // 218 px
export const AISLE_DOOR_WIDTH = TRAIN_WALL.doorWidth; // 166 px (0.76 H)
export const AISLE_DOOR_HEIGHT = TRAIN_WALL.doorHeight; // 250 px (1.15 H)

/** Revised perspective aisle runner depth lanes & exact ArticulatedCharacter rig scales */
export const AISLE_LEO_FEET_Y = TRAIN_DEPTH_LANES.aisleLeoFeetY; // 366 (1.120x)
export const AISLE_KURO_FEET_Y = TRAIN_DEPTH_LANES.aisleKuroFeetY; // 372 (1.157x)
export const AISLE_MAYA_FEET_Y = TRAIN_DEPTH_LANES.aisleMayaFeetY; // 378 (1.193x)

// Rig spans ~105u sole-to-crown -> 0.95 keeps canonical 218px at wall & ~243..259px in aisle (<= 1.2x wall passengers!)
export const AISLE_LEO_SCALE = Number((rigScaleForFeetY(AISLE_LEO_FEET_Y) * 0.95).toFixed(3)); // ~2.317
export const AISLE_MAYA_SCALE = Number((rigScaleForFeetY(AISLE_MAYA_FEET_Y) * 0.95).toFixed(3)); // ~2.467
export const AISLE_RUNNER_SCALE = AISLE_MAYA_SCALE;

/** Extended 12-seat commuter bay (~3.30 H center-to-center door spacing -> <= 1 door route sign visible in wide shot!) */
export const AISLE_SEATS_PER_BAY = 12;
export const AISLE_SEAT_BAY_WIDTH = 518;
export const CAR_BAY_WIDTH = AISLE_SEAT_BAY_WIDTH + 36 + AISLE_DOOR_WIDTH; // 720 px

/** Wall-plane scroll speed during steady sprint: 420 px/s -> ~2.85 athletic steps/sec in revised 1.12..1.19 aisle lanes! */
export const CHASE_RUN_SPEED = 420;

/** Total analytical wall-plane travel across 27.4..32.5s: 420 * (0.7 + 2.7 + 0.5) = 1638 px */
export const CHASE_TOTAL_TRAVEL_PX = 1638;
export const CAR_START_BULKHEAD_WORLD_X = 0;
export const CAR_END_BULKHEAD_WORLD_X = CHASE_TOTAL_TRAVEL_PX + 340; // Right car end wall & connecting door

/** Non-overlapping aisle runner screen X anchors leaving a wide ~185-248px chase gap ahead for Kuro! */
export const LEO_HOLD_SCREEN_X = 64;
export const MAYA_HOLD_SCREEN_X = 148;

export type ChaseShotFocusTarget = "car" | "kuro" | "hosts" | "mid";

export interface ChaseDirectorKeyframe {
  t: number;
  easeSec: number;
  focus: ChaseShotFocusTarget;
  zoom: number;
  label: string;
}

export const CHASE_DIRECTOR_SHOTS: readonly ChaseDirectorKeyframe[] = [
  { t: 26.0, easeSec: 0.0, focus: "car", zoom: 1.18, label: "wide-static-car" },
  { t: 27.0, easeSec: 0.45, focus: "kuro", zoom: 1.38, label: "medium-kuro" },
  { t: 27.6, easeSec: 0.55, focus: "hosts", zoom: 1.32, label: "medium-hosts-enter" },
  { t: 28.8, easeSec: 0.55, focus: "mid", zoom: 1.16, label: "wide-tracking" },
  { t: 30.2, easeSec: 0.48, focus: "hosts", zoom: 1.5, label: "close-hosts" },
  { t: 31.05, easeSec: 0.38, focus: "kuro", zoom: 1.44, label: "close-pan-kuro" },
  { t: 31.5, easeSec: 0.65, focus: "car", zoom: 1.16, label: "wide-decel-exit" },
] as const;

export interface ChaseDirectorState {
  shotLabel: string;
  zoom: number;
  focusX: number;
  focusY: number;
  topY: number;
  bottomY: number;
  visibleFloorFraction: number;
  /** 0..1 surge during fast camera pans (drives extra speed lines & directional motion blur) */
  panSpeedBoost: number;
  svgTransform: string;
}

export interface ChaseCameraState {
  /** World X camera travel on wall plane in px (exact analytical integral of camSpeed) */
  camX: number;
  /** Instantaneous wall-plane scroll speed in px/s (0 at 24..25.4s and 30.2..32s) */
  camSpeed: number;
  /** Instantaneous Maya aisle-lane ground speed in px/s */
  mayaGroundSpeed: number;
  /** Instantaneous Leo aisle-lane ground speed in px/s */
  leoGroundSpeed: number;
  /** Monotonically non-decreasing Maya world X travel (px) for zero-spin foot-locked stride */
  mayaWorldDistancePx: number;
  /** Monotonically non-decreasing Leo world X travel (px) for zero-spin foot-locked stride */
  leoWorldDistancePx: number;
  /** Legacy alias for wall-plane camSpeed */
  groundSpeed: number;
  /** Normalized sprint intensity (0..1) */
  sprintIntensity: number;
  /** Directed dynamic shot camera state (zoom, focusX, focusY, floor cap <= 25%) */
  director: ChaseDirectorState;
  /** Number of 12-seat car bays covered since 25.4s */
  baysCovered: number;
  /** Left-to-right light sweep progress (0..1 across 25.0..25.65s) */
  lightSweepP: number;
  /** Screen X for Maya */
  mayaScreenX: number;
  /** True while Maya is inside visible frame */
  mayaVisible: boolean;
  /** Screen X for Leo */
  leoScreenX: number;
  /** True while Leo is inside visible frame */
  leoVisible: boolean;
  /** Screen X & Y for Kuro */
  kuroScreenX: number;
  kuroScreenY: number;
  /** Kuro facing direction (-1 during 25.04..25.42 look-back, +1 otherwise) */
  kuroFacing: 1 | -1;
  /** 0..1 visibility opacity of Kuro */
  kuroOpacity: number;
  /** Subtle handheld sprint camera tremor offsets */
  shakeX: number;
  shakeY: number;
  /** Tiling layer scroll offsets */
  carBayOffsetX: number;
  windowSceneryScrollPx: number;
  speedLinesOffsetX: number;
  /** Main-repo StudioCameraInstruction extended with continuous chaseScrollPx & per-lane parallax */
  camera: StudioCameraInstruction;
}

/** Deterministic modulo wrap for seamless tiling strips. */
export function scrollX(camX: number, speed: number, tile: number): number {
  const m = ((camX * speed) % tile + tile) % tile;
  return -m;
}

/** Derivative of smoothstep(u) = 6u(1-u) over duration `dur` */
function smoothstepVel(t: number, start: number, end: number, delta: number): number {
  if (t <= start || t >= end) return 0;
  const dur = end - start;
  const u = (t - start) / dur;
  return (delta / dur) * 6 * u * (1 - u);
}

/** Exact analytical integral of smoothstep(u) = u^3 - 0.5 u^4 */
function integrateSmoothstep(u: number): number {
  const c = clamp(u, 0, 1);
  return c * c * c - 0.5 * c * c * c * c;
}

function resolveFocusPoint(
  target: ChaseShotFocusTarget,
  zoom: number,
  kuroX: number,
  kuroY: number,
  hostsMidX: number
): { x: number; y: number } {
  switch (target) {
    case "car":
      return {
        x: 202,
        y: clampFocusYForMaxFloor(198, zoom, 0.24),
      };
    case "kuro":
      return {
        x: clamp(kuroX - 10, 120, 392),
        y: clampFocusYForMaxFloor(kuroY + 12, zoom, 0.24),
      };
    case "hosts":
      return {
        x: clamp(hostsMidX + 12, 88, 226),
        y: clampFocusYForMaxFloor(234, zoom, 0.24),
      };
    case "mid":
      return {
        x: 200,
        y: clampFocusYForMaxFloor(202, zoom, 0.24),
      };
  }
}

export function computeChaseCamera(t: number): ChaseCameraState {
  // Continuous bell-shaped speed envelope: 0 -> 420 -> 420 -> 0 (NEVER quantized!)
  const accelU = rangeProgress(t, CHASE_ACCEL_START_SEC, CHASE_STEADY_START_SEC);
  const decelU = rangeProgress(t, CHASE_DECEL_START_SEC, CHASE_STATIC_END_SEC);
  const camSpeed = CHASE_RUN_SPEED * smoothstep(accelU) * (1 - smoothstep(decelU));
  const sprintIntensity = camSpeed / CHASE_RUN_SPEED;

  // Exact closed-form integral camX(t) of camSpeed(t) from 24.0..t
  const accelDur = CHASE_STEADY_START_SEC - CHASE_ACCEL_START_SEC; // 1.4s
  const steadyDur = CHASE_DECEL_START_SEC - CHASE_STEADY_START_SEC; // 2.7s
  const decelDur = CHASE_STATIC_END_SEC - CHASE_DECEL_START_SEC; // 1.0s

  const camXAccel = CHASE_RUN_SPEED * accelDur * integrateSmoothstep(accelU);
  const camXSteady = CHASE_RUN_SPEED * clamp(t - CHASE_STEADY_START_SEC, 0, steadyDur);
  const decelC = clamp(decelU, 0, 1);
  const camXDecel = CHASE_RUN_SPEED * decelDur * (decelC - integrateSmoothstep(decelC));
  const camX = t <= CHASE_ACCEL_START_SEC ? 0 : camXAccel + camXSteady + camXDecel;
  const baysCovered = camX / CAR_BAY_WIDTH;

  // Continuous world-space lag once the camera starts braking at CHASE_DECEL_START_SEC (29.5s):
  // Runners & Kuro NEVER freeze in place on a treadmill — as camSpeed brakes 420 -> 0,
  // their screen velocity smoothly ramps 0 -> +420 * laneScale so their world speed stays 100% CONSTANT!
  const camXAtDecel = CHASE_RUN_SPEED * (accelDur * 0.5 + steadyDur);
  const cameraLag =
    t > CHASE_DECEL_START_SEC
      ? CHASE_RUN_SPEED * (t - CHASE_DECEL_START_SEC) - (camX - camXAtDecel)
      : 0;
  const cameraLagVel = t > CHASE_DECEL_START_SEC ? CHASE_RUN_SPEED - camSpeed : 0;

  const mayaLaneScale = laneScale(AISLE_MAYA_FEET_Y);
  const leoLaneScale = laneScale(AISLE_LEO_FEET_Y);
  const kuroLaneScale = laneScale(AISLE_KURO_FEET_Y);

  // 27.0–27.65s warm/cyan light sweep across static car before hosts arrive
  const lightSweepP = rangeProgress(t, 27.0, 27.65);

  const kuroEnterU = rangeProgress(t, 26.0, 26.95);
  const kuroTakeoffU = rangeProgress(t, 27.42, 28.8);
  const kuroPullAheadU = rangeProgress(t, 30.2, 31.15);
  const kuroBaseHoldX = lerp(324, 396, smoothstep(kuroPullAheadU));

  let kuroScreenX: number;
  if (t < 27.0) {
    kuroScreenX = lerp(-36, 184, smoothstep(kuroEnterU));
  } else if (t < 27.42) {
    kuroScreenX = 184 + Math.sin((t - 27.0) * 6) * 2.5;
  } else if (t < 28.8) {
    kuroScreenX = lerp(184, 324, smoothstep(kuroTakeoffU));
  } else if (t < CHASE_DECEL_START_SEC) {
    const weave = Math.sin((t - 28.8) * 2.4) * 7;
    kuroScreenX = kuroBaseHoldX + weave;
  } else {
    const weaveAtDecel = Math.sin((CHASE_DECEL_START_SEC - 28.8) * 2.4) * 7;
    kuroScreenX = 396 + weaveAtDecel + cameraLag * kuroLaneScale;
  }

  const kuroFacing: 1 | -1 = t >= 27.04 && t < 27.42 ? -1 : 1;
  const kuroScreenY =
    208 +
    Math.sin(t * 4.2) * (sprintIntensity > 0.1 ? 10 : 6) -
    sprintIntensity * 4;
  const kuroOpacity =
    kuroScreenX > 560 ? 0 : clamp(1 - rangeProgress(kuroScreenX, 515, 558), 0, 1);

  // MAYA (near host, feetY = 378): enters left (27.45–28.8s) -> holds at 148 -> seamless continuous exit (t >= 31.5s)!
  const mayaInU = rangeProgress(t, 27.45, 28.8);
  const mayaSurge = Math.sin(t * 2.1) * 2.6 * sprintIntensity;
  const mayaSurgeVel = Math.cos(t * 2.1) * 5.46 * sprintIntensity;

  let mayaScreenX: number;
  let mayaVelX: number;
  if (t < 27.45) {
    mayaScreenX = -96;
    mayaVelX = 0;
  } else if (t < 28.8) {
    mayaScreenX = lerp(-96, MAYA_HOLD_SCREEN_X, smoothstep(mayaInU));
    mayaVelX = smoothstepVel(t, 27.45, 28.8, MAYA_HOLD_SCREEN_X - -96);
  } else if (t < CHASE_DECEL_START_SEC) {
    mayaScreenX = MAYA_HOLD_SCREEN_X + mayaSurge;
    mayaVelX = mayaSurgeVel;
  } else {
    const surgeAtDecel = Math.sin(CHASE_DECEL_START_SEC * 2.1) * 2.6;
    mayaScreenX = MAYA_HOLD_SCREEN_X + surgeAtDecel + cameraLag * mayaLaneScale;
    mayaVelX = cameraLagVel * mayaLaneScale;
  }

  // LEO (far host, feetY = 366): enters behind Maya (27.6–28.95s) -> holds at 64 -> seamless continuous exit (t >= 31.5s)!
  const leoInU = rangeProgress(t, 27.6, 28.95);
  const leoSurge = -Math.sin(t * 2.1) * 2.2 * sprintIntensity;
  const leoSurgeVel = -Math.cos(t * 2.1) * 4.62 * sprintIntensity;

  let leoScreenX: number;
  let leoVelX: number;
  if (t < 27.6) {
    leoScreenX = -116;
    leoVelX = 0;
  } else if (t < 28.95) {
    leoScreenX = lerp(-116, LEO_HOLD_SCREEN_X, smoothstep(leoInU));
    leoVelX = smoothstepVel(t, 27.6, 28.95, LEO_HOLD_SCREEN_X - -116);
  } else if (t < CHASE_DECEL_START_SEC) {
    leoScreenX = LEO_HOLD_SCREEN_X + leoSurge;
    leoVelX = leoSurgeVel;
  } else {
    const surgeAtDecel = -Math.sin(CHASE_DECEL_START_SEC * 2.1) * 2.2;
    leoScreenX = LEO_HOLD_SCREEN_X + surgeAtDecel + cameraLag * leoLaneScale;
    leoVelX = cameraLagVel * leoLaneScale;
  }

  const mayaVisible = mayaScreenX > -90 && mayaScreenX < 560;
  const leoVisible = leoScreenX > -108 && leoScreenX < 560;

  const mayaGroundSpeed = Math.max(0, camSpeed * mayaLaneScale + mayaVelX);
  const leoGroundSpeed = Math.max(0, camSpeed * leoLaneScale + leoVelX);
  // Strictly monotonic cumulative distance (excludes tiny ±2.6px camera-relative surge wobble!)
  const mayaEnterDist = (MAYA_HOLD_SCREEN_X - -96) * smoothstep(mayaInU);
  const leoEnterDist = (LEO_HOLD_SCREEN_X - -116) * smoothstep(leoInU);
  const mayaWorldDistancePx = camX * mayaLaneScale + mayaEnterDist;
  const leoWorldDistancePx = camX * leoLaneScale + leoEnterDist;

  const hostsMidX =
    t < 28.8
      ? lerp(84, (LEO_HOLD_SCREEN_X + MAYA_HOLD_SCREEN_X) * 0.5, smoothstep(rangeProgress(t, 27.6, 28.8)))
      : (leoScreenX + mayaScreenX) * 0.5;

  let activeIdx = 0;
  for (let i = 0; i < CHASE_DIRECTOR_SHOTS.length; i++) {
    if (t >= CHASE_DIRECTOR_SHOTS[i].t) {
      activeIdx = i;
    }
  }
  const curShot = CHASE_DIRECTOR_SHOTS[activeIdx];
  const prevShot = activeIdx > 0 ? CHASE_DIRECTOR_SHOTS[activeIdx - 1] : curShot;

  let zoom = curShot.zoom;
  let focusX: number;
  let focusY: number;
  let panSpeedBoost = 0;

  if (activeIdx > 0 && curShot.easeSec > 0 && t < curShot.t + curShot.easeSec) {
    const rawU = rangeProgress(t, curShot.t, curShot.t + curShot.easeSec);
    const e = easeInOutCubic(rawU);
    zoom = lerp(prevShot.zoom, curShot.zoom, e);
    const fromPt = resolveFocusPoint(prevShot.focus, prevShot.zoom, kuroScreenX, kuroScreenY, hostsMidX);
    const toPt = resolveFocusPoint(curShot.focus, curShot.zoom, kuroScreenX, kuroScreenY, hostsMidX);
    focusX = lerp(fromPt.x, toPt.x, e);
    focusY = lerp(fromPt.y, toPt.y, e);
    const horizDelta = Math.abs(toPt.x - fromPt.x);
    const panWeight = clamp(horizDelta / 120, 0.25, 1);
    panSpeedBoost = Math.sin(rawU * Math.PI) * panWeight;
  } else {
    const pt = resolveFocusPoint(curShot.focus, curShot.zoom, kuroScreenX, kuroScreenY, hostsMidX);
    focusX = pt.x;
    focusY = pt.y;
  }

  focusY = clampFocusYForMaxFloor(focusY, zoom, 0.24);
  const halfH = (TRAIN_STAGE.height * 0.5) / zoom;
  const topY = focusY - halfH;
  const bottomY = focusY + halfH;
  const visibleFloorFraction = computeVisibleFloorFraction(focusY, zoom);

  const director: ChaseDirectorState = {
    shotLabel: curShot.label,
    zoom,
    focusX,
    focusY,
    topY,
    bottomY,
    visibleFloorFraction,
    panSpeedBoost,
    svgTransform: `translate(180 320) scale(${zoom.toFixed(4)}) translate(${(-focusX).toFixed(2)} ${(-focusY).toFixed(2)})`,
  };

  const shakeX = Math.sin(t * 26) * 0.95 * sprintIntensity;
  const shakeY = Math.cos(t * 21) * 1.15 * sprintIntensity;

  const trainBaseTravel = Math.max(0, t - 26.0) * 115;
  const backgroundParallaxPx = camX * 1.85 + trainBaseTravel;
  const foregroundLaneScale = laneScale(TRAIN_DEPTH_LANES.foregroundFeetY);
  const foregroundParallaxPx = camX * foregroundLaneScale;

  const carBayOffsetX = scrollX(camX, 1.0, CAR_BAY_WIDTH);
  const speedLinesOffsetX = scrollX(camX + panSpeedBoost * 95, 3.0, 240);

  const camera: StudioCameraInstruction = {
    panXPercent: Number(((camX / CHASE_TOTAL_TRAVEL_PX) * 100).toFixed(3)),
    zoom: Number(zoom.toFixed(4)),
    roomRotateYDeg: Number((sprintIntensity * 1.6).toFixed(2)),
    foregroundParallaxPx,
    backgroundParallaxPx,
    easing: "cubic-bezier(0.65, 0, 0.35, 1)",
    chaseScrollPx: camX,
  };

  return {
    camX,
    camSpeed,
    mayaGroundSpeed,
    leoGroundSpeed,
    mayaWorldDistancePx,
    leoWorldDistancePx,
    groundSpeed: camSpeed,
    sprintIntensity,
    director,
    baysCovered,
    lightSweepP,
    mayaScreenX,
    mayaVisible,
    leoScreenX,
    leoVisible,
    kuroScreenX,
    kuroScreenY,
    kuroFacing,
    kuroOpacity,
    shakeX,
    shakeY,
    carBayOffsetX,
    windowSceneryScrollPx: backgroundParallaxPx,
    speedLinesOffsetX,
    camera,
  };
}

/**
 * Computes head-turn, lingering post-pass amazement (`reactIntensity`), slipstream gust (`windGust`),
 * and fluttering dropped paper for a seated/standing passenger at `worldX` as Kuro & hosts sweep past
 * and continue reacting after they leave!
 */
export function computePassengerReaction(
  worldX: number,
  camX: number,
  mayaScreenX: number,
  kuroScreenX: number
): {
  screenX: number;
  headTurnDeg: number;
  reactIntensity: number;
  windGust: number;
  paperDropP: number;
} {
  const screenX = worldX - camX;
  const dxKuro = kuroScreenX - screenX;
  const dxMaya = mayaScreenX - screenX;

  let headTurnDeg = 0;
  let reactIntensity = 0;
  let windGust = 0;

  if (screenX < 460 && screenX > -120) {
    // 1. Kuro zips past first -> surprise glance following Kuro to the right!
    if (dxKuro > -55 && dxKuro < 220) {
      headTurnDeg = clamp(dxKuro * 0.14, -14, 22);
      reactIntensity = Math.max(
        reactIntensity,
        clamp(1 - Math.abs(dxKuro - 55) / 170, 0, 1)
      );
      windGust = Math.max(windGust, Math.exp(-Math.pow(dxKuro / 62, 2)));
    }
    // 2. Maya & Leo sprint right past -> strong double-take + slipstream gust!
    if (dxMaya > -115 && dxMaya < 120) {
      headTurnDeg = clamp(dxMaya * 0.22 + 8, -20, 24);
      reactIntensity = Math.max(
        reactIntensity,
        clamp(1 - Math.abs(dxMaya - 15) / 135, 0, 1)
      );
      windGust = Math.max(windGust, Math.exp(-Math.pow(dxMaya / 78, 2)));
    }
    // 3. Lingering aftermath AFTER Kuro & hosts have passed right (including 0:30..0:32 exit!):
    // Commuters stay turned right reacting uniquely to the crazy chase that just zoomed by!
    if (dxMaya >= 45 || dxKuro >= 145) {
      const passedDist = Math.max(dxMaya - 45, dxKuro - 145, 0);
      const lingerFade = clamp(1 - passedDist / 620, 0.58, 1);
      headTurnDeg = Math.max(headTurnDeg, 18 * lingerFade);
      reactIntensity = Math.max(reactIntensity, 0.82 * lingerFade);
      windGust = Math.max(windGust, clamp(0.45 - passedDist / 420, 0.12, 0.45));
    }
  }

  const paperDropP = clamp((235 - screenX) / 215, 0, 1);
  return { screenX, headTurnDeg, reactIntensity, windGust, paperDropP };
}
