/**
 * Authoritative Enclosed Commuter Train Car Geometry & Perspective Projection Engine.
 * Derived directly from the revised Kuro Train Car Blueprint (`360 x 640` stage, `1 m = 128 px`,
 * `100 rig units = 1.7 m = 218 px`, `px = units * 2.177`).
 *
 * Revised lane scales (discarding old 1.45 overshoot):
 * - Wall / seated / standing passengers: `feetY 346..356` (`1.00..1.06`)
 * - Aisle hosts (chase): `feetY 366..378` (`1.12..1.19`, max 1.2x wall passengers!)
 * - Near-camera max: `feetY 404` (`1.35`, visible floor capped at <= 25% of frame!)
 *
 * Shared by:
 * - `train.tsx` (16-20s Shot 1 pan, 20-23s half-body Kuro squeeze-out, 23-24s flinch, 68-76s return)
 * - `aisle.tsx` (24-32s dynamic multi-shot depth-sorted chase)
 */

export const TRAIN_STAGE = {
  width: 360,
  height: 640,
  pxPerMeter: 128,
  /** 100 canonical rig units = 1.7m = 217.7px on the wall plane */
  pxPerRigUnit: 2.177,
  canonicalRigHeightPxAtWall: 218,
} as const;

/** Real-world train car dimensions in rig units (100 units = 1.7 m) */
export const TRAIN_RIG_UNITS = {
  ceilingH: 132, // 2.25 m
  doorH: 115, // 1.95 m (1.15 H)
  doorW: 76, // 1.30 m (double leaf)
  railH: 118, // 2.00 m — vertical poles STOP here, never above!
  strapRingBottom: 97, // 1.65 m
  windowSill: 56, // 0.95 m
  windowTop: 103, // 1.75 m
  seatTop: 26, // 0.45 m
  phoneH: 9, // ~15 cm
} as const;

/** Stage frame bands (px on 360x640 stage) */
export const TRAIN_BAND = {
  ceilingTop: 0,
  ceilingBottom: 58, // 9.06% of 640px stage height
  wallBase: 346, // wall plane 58..346 (45% of 640px)
  floorBottom: 640, // perspective floor plane 346..640 (45.9% of 640px)
  horizon: 180, // vanishing point Y (~1.3m camera height above wall base)
  vanishingX: 180, // vanishing point X (horizontal center)
} as const;

/** Exact vertical positions on the wall plane (px at ~128 px/m) */
export const TRAIN_WALL = {
  ceiling: 58, // 132u
  routeSignTop: 64, // cleanly tucked between ceiling (58) and handrail (89)
  routeSignHeight: 20, // 64..84
  railY: 89, // 118u — poles END cleanly here!
  doorTop: 96, // 115u — doorH = 346 - 96 = 250px = 1.147H (~1.15H)
  doorHeight: 250, // 346 - 96
  doorWidth: 166, // 76u * 2.177 = 165.5px
  windowTop: 122, // 103u
  strapBottom: 135, // 97u
  windowSill: 224, // 56u
  seatTop: 289, // 26u
  wallBase: 346, // 0u
} as const;

/** Revised authoritative depth-lane Y anchors and perspective scale ratios */
export const TRAIN_DEPTH_LANES = {
  wallFeetY: 346, // scale 1.00
  seatedPassengerFeetY: 354, // scale 1.048 (1.00..1.06)
  standingDoorPassengerFeetY: 356, // scale 1.060 (exact blueprint "standing 1.06")
  studentDoorFeetY: 356, // scale 1.060 (student ~87% of door height)
  aisleLeoFeetY: 366, // scale 1.120 (far host)
  aisleKuroFeetY: 372, // scale 1.157 (Kuro + Kuro's trail between hosts!)
  aisleMayaFeetY: 378, // scale 1.193 (near host — covers Kuro's trail!)
  foregroundFeetY: 404, // scale 1.349 (revised near-camera max 1.35!)
} as const;

/** Smooth cubic ease-in-out for camera pans and shot interpolations */
export function easeInOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/** Converts a rig-unit height above the floor (0..132u) into wall-plane Y px */
export function wallYFromUnits(units: number): number {
  return Math.round(TRAIN_BAND.wallBase - units * TRAIN_STAGE.pxPerRigUnit);
}

/**
 * Perspective depth scale for a figure or prop whose ground contact sits at `feetY`.
 * - 1.00 at the wall base (`y = 346`)
 * - 1.04..1.06 for seated & standing wall passengers (`354..356`)
 * - 1.12..1.19 for aisle hosts (`366..378`)
 * - 1.35 max for near-camera foreground props (`404`)
 */
export function laneScale(feetY: number): number {
  return (feetY - TRAIN_BAND.horizon) / (TRAIN_BAND.wallBase - TRAIN_BAND.horizon);
}

/**
 * Computes the exact ArticulatedCharacter `scale` prop for a figure at `feetY`
 * so a canonical 100-unit rig matches the blueprint's 218px wall-plane height * `laneScale(feetY)`.
 */
export function rigScaleForFeetY(feetY: number): number {
  return TRAIN_STAGE.pxPerRigUnit * laneScale(feetY);
}

/**
 * Optical near-plane parallax projection (~40cm in front of the wall -> 1.15x pan speed).
 * Preserves alignment with wall brackets at center while moving 1.15x faster than the wall when panning!
 */
export function nearPlaneParallaxX(
  wallScreenX: number,
  parallaxFactor = 1.15,
  centerX = TRAIN_BAND.vanishingX
): number {
  return centerX + (wallScreenX - centerX) * parallaxFactor;
}

/**
 * Returns the fraction (0..1) of the 640px frame height occupied by floor (`y > wallBase`)
 * under camera transform `translate(180 320) scale(zoom) translate(-focusX -focusY)`.
 */
export function computeVisibleFloorFraction(focusY: number, zoom: number): number {
  const visibleH = TRAIN_STAGE.height / zoom;
  const bottomY = focusY + visibleH * 0.5;
  return Math.max(0, Math.min(1, (bottomY - TRAIN_BAND.wallBase) / visibleH));
}

/**
 * Clamps `desiredFocusY` upward if necessary so visible floor never exceeds `maxFloorFrac` (default 25%).
 */
export function clampFocusYForMaxFloor(
  desiredFocusY: number,
  zoom: number,
  maxFloorFrac = 0.25
): number {
  const visibleH = TRAIN_STAGE.height / zoom;
  const maxBottomY = TRAIN_BAND.wallBase + maxFloorFrac * visibleH;
  const maxFocusY = maxBottomY - visibleH * 0.5;
  return Math.min(desiredFocusY, maxFocusY);
}

/**
 * Computes Shot 1 (16.0-20.0s) opening camera:
 * - Starts WIDE (full-body establishing shot of student near train doors, bottom edge just below his feet).
 * - Smoothly zooms IN over 4s (`easeInOutCubic`) toward his chest, face, and glowing phone,
 *   motivating the cut to the Phone Focus POV scene at 20.0s!
 */
export function computeTrainShot1Camera(
  t: number,
  stuX = 186,
  feetY: number = TRAIN_DEPTH_LANES.studentDoorFeetY
): {
  zoom: number;
  focusX: number;
  focusY: number;
  topY: number;
  bottomY: number;
  floorFraction: number;
  svgTransform: string;
} {
  const p = Math.max(0, Math.min(1, (t - 18.0) / 4.0));
  const e = easeInOutCubic(p);

  // Start WIDE full-body (1.62 -> visibleH = 395px, bottom edge 18px below sneakers at y=356, ceiling lights at top!)
  // Smoothly zoom IN to tight chest-up & phone (2.48 -> visibleH = 258px covering y=55..313: head, face, chest, phone!)
  const startZoom = 1.62;
  const endZoom = 2.48;
  const zoom = startZoom + (endZoom - startZoom) * e;
  const startHalfH = (TRAIN_STAGE.height * 0.5) / startZoom;

  const startFocusY = feetY + 18 - startHalfH; // wide full-body: bottom edge cleanly just below feet!
  const endFocusY = 184; // tight chest-up & glowing phone center!
  const focusY = startFocusY + (endFocusY - startFocusY) * e;
  const focusX = 182 + (stuX - 182) * e;

  const halfH = (TRAIN_STAGE.height * 0.5) / zoom;
  const topY = focusY - halfH;
  const bottomY = focusY + halfH;
  const floorFraction = computeVisibleFloorFraction(focusY, zoom);

  return {
    zoom,
    focusX,
    focusY,
    topY,
    bottomY,
    floorFraction,
    svgTransform: `translate(180 320) scale(${zoom.toFixed(4)}) translate(${(-focusX).toFixed(2)} ${(-focusY).toFixed(2)})`,
  };
}

/**
 * Perspective floor seam line starting at `(xScreen, wallBase)` and converging away from
 * the vanishing point `(vx, horizon)` down to the bottom of the frame (`y = 640`).
 */
export function floorSeam(
  xScreen: number,
  vx = TRAIN_BAND.vanishingX
): { x1: number; y1: number; x2: number; y2: number } {
  const k = (TRAIN_BAND.floorBottom - TRAIN_BAND.horizon) / (TRAIN_BAND.wallBase - TRAIN_BAND.horizon);
  return {
    x1: xScreen,
    y1: TRAIN_BAND.wallBase,
    x2: vx + (xScreen - vx) * k,
    y2: TRAIN_BAND.floorBottom,
  };
}

/**
 * Perspective ceiling light panel polygon starting at width `2 * halfW` on the ceiling-wall
 * edge (`y = 58`) and expanding toward `topY` (default `0`, extendable to `-240` for wide zoom-outs)
 * from vanishing point `(vx, 180)`.
 */
export function ceilingPanel(
  xScreen: number,
  halfW = 40,
  vx = TRAIN_BAND.vanishingX,
  topY: number = TRAIN_BAND.ceilingTop
): string {
  const k = (TRAIN_BAND.horizon - topY) / (TRAIN_BAND.horizon - TRAIN_BAND.ceilingBottom);
  const top = (x: number) => vx + (x - vx) * k;
  return `${(xScreen - halfW).toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(xScreen + halfW).toFixed(1)},${TRAIN_BAND.ceilingBottom} ${top(xScreen + halfW).toFixed(1)},${topY} ${top(xScreen - halfW).toFixed(1)},${topY}`;
}

/**
 * Projects a horizontal floor depth band at normalized floor depth `t` (0 = wallBase, 1 = bottom)
 * using perspective foreshortening so tile rows grow closer together near the wall and wider near camera.
 */
export function perspectiveFloorBandY(depthRatio: number): number {
  const clamped = Math.max(0, Math.min(1, depthRatio));
  const minScale = 1;
  const maxScale = laneScale(TRAIN_BAND.floorBottom);
  const invZ = 1 / (1 / minScale + clamped * (1 / maxScale - 1 / minScale));
  return TRAIN_BAND.horizon + (TRAIN_BAND.wallBase - TRAIN_BAND.horizon) * invZ;
}

/**
 * Perspective parallelogram for warm sunset window light spilling across the metro floor
 * from `[xLeft, xRight]` at the wall base down to `targetY`.
 */
export function windowFloorSpill(
  xLeft: number,
  xRight: number,
  targetY = 505,
  vx = TRAIN_BAND.vanishingX,
  sunSkewPx = -36
): string {
  const k = (targetY - TRAIN_BAND.horizon) / (TRAIN_BAND.wallBase - TRAIN_BAND.horizon);
  const bL = vx + (xLeft - vx) * k + sunSkewPx;
  const bR = vx + (xRight - vx) * k + sunSkewPx;
  return `${xLeft.toFixed(1)},${TRAIN_BAND.wallBase} ${xRight.toFixed(1)},${TRAIN_BAND.wallBase} ${bR.toFixed(1)},${targetY.toFixed(1)} ${bL.toFixed(1)},${targetY.toFixed(1)}`;
}

/**
 * Perspective door mat polygon right in front of a double door `[doorLeft, doorRight]`.
 */
export function doorFloorMat(
  doorLeft: number,
  doorRight: number,
  matDepthY = 398,
  vx = TRAIN_BAND.vanishingX
): string {
  const k = (matDepthY - TRAIN_BAND.horizon) / (TRAIN_BAND.wallBase - TRAIN_BAND.horizon);
  const bL = vx + (doorLeft - vx) * k;
  const bR = vx + (doorRight - vx) * k;
  return `${doorLeft.toFixed(1)},${TRAIN_BAND.wallBase + 1} ${doorRight.toFixed(1)},${TRAIN_BAND.wallBase + 1} ${bR.toFixed(1)},${matDepthY.toFixed(1)} ${bL.toFixed(1)},${matDepthY.toFixed(1)}`;
}

/**
 * Main-repo `StudioCameraInstruction` schema extended with continuous chase world scroll.
 */
export interface StudioCameraInstruction {
  panXPercent: number;
  zoom: number;
  roomRotateYDeg: number;
  foregroundParallaxPx: number;
  backgroundParallaxPx: number;
  easing: string;
  /** Extended continuous chase scroll in wall-plane px */
  chaseScrollPx: number;
}
