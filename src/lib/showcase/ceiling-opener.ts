import { clamp, lerp, rangeProgress, smoothstep } from "./meet-kuro-showcase";

/**
 * Pure 3D Perspective Ceiling Opener Engine (44.0–46.6s: Classroom -> Pixel Space).
 *
 * ONE continuous pinhole camera drives BOTH the end of Classroom (44.0–45.0s) and
 * the Ceiling-to-Space transition (45.0–46.6s) with zero discontinuity:
 * - 44.0–45.4s: pitch eases smoothly via easeInOutCubic from classroom Shot C pitch (-0.4°) -> +82° (straight up)
 * - 44.4–46.6s: camera rises up through the 3.0m ceiling (camY: 1.52 -> 3.45m) and glides under the opening
 * - 44.0–46.6s: FOV widens smoothly (focalLength: 352 -> 270px) for a thrilling upward rush
 * - Subtle roll (±2°) + damped mechanical clunk shake when the 0.25m-thick sliding hatch panels break open
 * - 4x3 grid of 1.0x1.0m 3D acoustic tiles + 3 recessed fluorescent panels + 0.25m thick sliding hatch halves
 * - 4-layer parallax sky (L0 gradient -> blue/dusk/navy/black, L1 far clouds, L2 mid clouds, L3 near speed streaks)
 * - Kuro rockets straight up through the opening and OFF the top of the screen (never fades in the center)
 * - Hosts leave the floor at 44.6s, foreshortened from below, with astronaut suits popping on with sparkles at ~45.6s
 * - Final 0.4s (46.2–46.6s): 3-step nearest-neighbor pixelation (1/2, 1/4, 1/6) cleanly cutting into Pixel Space!
 */

export const CEILING_OPENER_START = 47.0;
export const CEILING_OPENER_END = 49.6;

export const CEILING_Y_TOP = 3.0;
export const CEILING_THICKNESS = 0.25;
export const CEILING_Y_BOT = CEILING_Y_TOP - CEILING_THICKNESS; // 2.75m

/** Opening spans central overhead hatch directly above the aisle & podium flight corridor */
export const OPENING_CENTER_X = 0.0;
export const OPENING_CENTER_Z = 5.8;
export const OPENING_HALF_W = 0.76; // X in [-0.76, +0.76]
export const OPENING_HALF_D = 0.92; // Z in [4.88, 6.72]

export const CEILING_STAGE_CX = 180;
export const CEILING_STAGE_CY = 320;

export function easeInOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

export interface CeilingOpenerCamera {
  camX: number;
  camY: number;
  cameraHeightM: number;
  camZ: number;
  /** Pitch in degrees: positive = looking UP toward sky (+82°), negative = looking DOWN into room */
  pitchDeg: number;
  /** Opposite sign alias for compatibility with classroom-projection.ts (positive = looking down) */
  pitchDownDeg: number;
  focalLength: number;
  rollDeg: number;
  shakeX: number;
  shakeY: number;
  /** 0..1 overall opener progress across 44.0..46.6s */
  openerP: number;
  /** 0..1 upward camera rise progress across 44.4..46.6s */
  riseP: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Projected2D {
  x: number;
  y: number;
  z: number;
  pxPerMeter: number;
}

/**
 * Resolves the exact continuous 3D camera across 44.0..46.6s, stitching cleanly
 * with Classroom Shot C at t=44.0s (camY=1.52, camZ=3.47, f=352, pitch=-0.4°).
 */
export function resolveCeilingOpenerCamera(t: number): CeilingOpenerCamera {
  const openerP = clamp(rangeProgress(t, CEILING_OPENER_START, CEILING_OPENER_END), 0, 1);
  const pitchP = easeInOutCubic(rangeProgress(t, 47.0, 48.45));
  const riseRaw = clamp(rangeProgress(t, 47.4, 49.6), 0, 1);
  const riseP = Math.pow(riseRaw, 1.95);
  const zGlideP = easeInOutCubic(rangeProgress(t, 47.2, 48.65));
  const fovP = easeInOutCubic(rangeProgress(t, 47.1, 49.5));

  const pitchDeg = lerp(-0.4, 82.0, pitchP);
  const pitchDownDeg = -pitchDeg;

  const camY = lerp(1.52, 3.52, riseP);
  const camZ = lerp(3.47, 5.62, zGlideP);
  const focalLength = lerp(352, 270, fovP);

  const rollDeg =
    Math.sin(openerP * Math.PI * 1.65) *
    1.95 *
    (1 - smoothstep(rangeProgress(t, 49.1, 49.6)));
  const clunkElapsed = t - 47.06;
  const clunkEnv =
    clunkElapsed > 0 && clunkElapsed < 0.44
      ? Math.exp(-clunkElapsed * 9.0) * Math.sin(clunkElapsed * 42)
      : 0;
  const shakeX = clunkEnv * 2.5;
  const shakeY = clunkEnv * 3.4;

  return {
    camX: 0,
    camY,
    cameraHeightM: camY,
    camZ,
    pitchDeg,
    pitchDownDeg,
    focalLength,
    rollDeg,
    shakeX,
    shakeY,
    openerP,
    riseP,
  };
}

/** Transforms a 3D world point into camera space (X right, Y up, Z forward along optical axis) */
export function worldToCeilingCam(p: Vec3, cam: CeilingOpenerCamera): Vec3 {
  const dx = p.x - cam.camX;
  const dy = p.y - cam.camY;
  const dz = p.z - cam.camZ;
  const rad = (cam.pitchDeg * Math.PI) / 180;
  const cosP = Math.cos(rad);
  const sinP = Math.sin(rad);
  // Positive pitchDeg rotates camera upward around +X: points above (+dy) move onto optical axis (+zc)
  const yc = dy * cosP - dz * sinP;
  const zc = dz * cosP + dy * sinP;
  return { x: dx, y: yc, z: zc };
}

/** Projects a single 3D world point through the ceiling opener pinhole camera (returns null if behind near plane) */
export function projectCeilingPoint(
  X: number,
  Y: number,
  Z: number,
  cam: CeilingOpenerCamera
): Projected2D | null {
  const c = worldToCeilingCam({ x: X, y: Y, z: Z }, cam);
  if (c.z <= 0.05) return null;
  const pxPerMeter = cam.focalLength / c.z;
  return {
    x: CEILING_STAGE_CX + c.x * pxPerMeter + cam.shakeX,
    y: CEILING_STAGE_CY - c.y * pxPerMeter + cam.shakeY,
    z: c.z,
    pxPerMeter,
  };
}

/**
 * Projects an arbitrary 3D polygon (e.g. a ceiling tile or hatch thickness face) with exact
 * near-plane Sutherland-Hodgman clipping (`zc >= 0.08`) so panels passing behind the ascending
 * camera sweep smoothly out of frame with zero perspective inversion or visual explosion!
 */
export function projectCeilingPolygon(
  worldPts: ReadonlyArray<Vec3>,
  cam: CeilingOpenerCamera
): Projected2D[] {
  const NEAR_Z = 0.08;
  const camPts = worldPts.map((p) => worldToCeilingCam(p, cam));
  const clipped: Vec3[] = [];

  for (let i = 0; i < camPts.length; i++) {
    const a = camPts[i];
    const b = camPts[(i + 1) % camPts.length];
    const aIn = a.z >= NEAR_Z;
    const bIn = b.z >= NEAR_Z;

    if (aIn && bIn) {
      clipped.push(b);
    } else if (aIn && !bIn) {
      const frac = (NEAR_Z - a.z) / (b.z - a.z);
      clipped.push({
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        z: NEAR_Z,
      });
    } else if (!aIn && bIn) {
      const frac = (NEAR_Z - a.z) / (b.z - a.z);
      clipped.push({
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac,
        z: NEAR_Z,
      });
      clipped.push(b);
    }
  }

  if (clipped.length < 3) return [];

  return clipped.map((c) => {
    const pxPerMeter = cam.focalLength / c.z;
    return {
      x: CEILING_STAGE_CX + c.x * pxPerMeter + cam.shakeX,
      y: CEILING_STAGE_CY - c.y * pxPerMeter + cam.shakeY,
      z: c.z,
      pxPerMeter,
    };
  });
}

export interface CeilingHatchHalf {
  side: -1 | 1;
  /** Inner sliding edge X (moves from 0 -> ±0.86m) */
  innerX: number;
  /** Outer edge X (0.84m wide hatch slab) */
  outerX: number;
  zNear: number;
  zFar: number;
  /** 3D bottom face quad at Y = 2.75m (seen from classroom below) */
  bottomFace: Vec3[];
  /** 3D top face quad at Y = 3.0m */
  topFace: Vec3[];
  /** 3D inner thickness wall face (0.25m thick vertical slab edge facing the opening!) */
  innerThicknessFace: Vec3[];
  /** 3D bright top-inner edge line endpoints */
  highlightEdge: [Vec3, Vec3];
}

export interface CeilingTile3D {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  isLightPanel: boolean;
  /** 3D quad at bottom ceiling plane Y = 2.75m */
  bottomFace: Vec3[];
}

export interface CeilingOpeningFrameFace {
  id: string;
  kind: "far" | "near" | "left" | "right";
  quad: Vec3[];
  highlightEdge: [Vec3, Vec3];
}

export interface CeilingGeometryState {
  /** Linear slide distance in meters (0..0.88m) along X axis — panels slide, NEVER rotate! */
  slideM: number;
  /** 0..1 normalized opening fraction */
  openFrac: number;
  /** Fixed 3D acoustic tiles & 3 recessed light panels around the central opening */
  staticTiles: CeilingTile3D[];
  /** Two 0.25m-thick sliding hatch halves parting along ±X */
  hatches: CeilingHatchHalf[];
  /** Four 0.25m-thick inner rim faces lining the stationary ceiling opening frame */
  openingRimFaces: CeilingOpeningFrameFace[];
  /** 0..1 dust puff & drifting acoustic chip opacity along the parting gap */
  dustPuffOpacity: number;
}

/**
 * Generates the exact 3D ceiling tile grid, recessed fluorescent panels,
 * 0.25m-thick stationary opening walls, and 0.25m-thick sliding hatch halves.
 */
export function computeCeilingGeometry(t: number): CeilingGeometryState {
  const slideRaw = clamp(rangeProgress(t, 47.04, 48.05), 0, 1);
  const slideEase = lerp(Math.pow(slideRaw, 1.18), easeInOutCubic(slideRaw), 0.35);
  const maxSlide = OPENING_HALF_W + 0.14; // 0.90m (fully clears opening pocket!)
  const slideM = slideEase * maxSlide;
  const openFrac = clamp(slideM / maxSlide, 0, 1);

  const zOpenNear = OPENING_CENTER_Z - OPENING_HALF_D; // 4.88
  const zOpenFar = OPENING_CENTER_Z + OPENING_HALF_D; // 6.72

  // Acoustic tile grid aligned flush with the opening walls so zero seams ever float or leak
  const xEdges = [-4.0, -2.76, -1.76, -OPENING_HALF_W, 0, OPENING_HALF_W, 1.76, 2.76, 4.0];
  const zEdges = [1.88, 2.88, 3.88, zOpenNear, OPENING_CENTER_Z, zOpenFar, 7.64, 8.0];
  const staticTiles: CeilingTile3D[] = [];

  for (let zi = 0; zi < zEdges.length - 1; zi++) {
    const z0 = zEdges[zi];
    const z1 = zEdges[zi + 1];
    const zMid = (z0 + z1) * 0.5;
    for (let xi = 0; xi < xEdges.length - 1; xi++) {
      const x0 = xEdges[xi];
      const x1 = xEdges[xi + 1];
      const xMid = (x0 + x1) * 0.5;

      // Skip the central 2x2 tile opening where the sliding hatches live
      if (Math.abs(xMid) < OPENING_HALF_W && zMid > zOpenNear && zMid < zOpenFar) {
        continue;
      }

      // Recessed warm fluorescent light panels flanking the opening in the 4x3 core grid
      const isLightPanel =
        (xi === 2 && zi === 3) || // left flank of opening
        (xi === 5 && zi === 3) || // right flank of opening
        (xi === 3 && zi === 2) || // near-left ceiling panel
        (xi === 4 && zi === 5); // far-right ceiling panel

      staticTiles.push({
        id: `ct-${xi}-${zi}`,
        x0,
        x1,
        z0,
        z1,
        isLightPanel,
        bottomFace: [
          { x: x0, y: CEILING_Y_BOT, z: z0 },
          { x: x1, y: CEILING_Y_BOT, z: z0 },
          { x: x1, y: CEILING_Y_BOT, z: z1 },
          { x: x0, y: CEILING_Y_BOT, z: z1 },
        ],
      });
    }
  }

  // Stationary 0.25m-thick inner walls framing the central opening (far, near, left, right)
  const openingRimFaces: CeilingOpeningFrameFace[] = [
    {
      id: "rim-far",
      kind: "far",
      quad: [
        { x: -OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenFar },
        { x: OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenFar },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
      ],
      highlightEdge: [
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
      ],
    },
    {
      id: "rim-near",
      kind: "near",
      quad: [
        { x: -OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenNear },
        { x: OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenNear },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
      ],
      highlightEdge: [
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
      ],
    },
    {
      id: "rim-left",
      kind: "left",
      quad: [
        { x: -OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenNear },
        { x: -OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenFar },
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
      ],
      highlightEdge: [
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
        { x: -OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
      ],
    },
    {
      id: "rim-right",
      kind: "right",
      quad: [
        { x: OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenNear },
        { x: OPENING_HALF_W, y: CEILING_Y_BOT, z: zOpenFar },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
      ],
      highlightEdge: [
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenNear },
        { x: OPENING_HALF_W, y: CEILING_Y_TOP, z: zOpenFar },
      ],
    },
  ];

  // Two 0.25m-thick hatch halves that slide straight APART along ±X (never rotate!)
  const hatches: CeilingHatchHalf[] = ([-1, 1] as const).map((side) => {
    const innerX = side * slideM;
    const outerX = side * (slideM + OPENING_HALF_W + 0.06);
    const xMin = Math.min(innerX, outerX);
    const xMax = Math.max(innerX, outerX);
    const yBot = CEILING_Y_BOT + 0.01;
    const yTop = CEILING_Y_TOP;

    return {
      side,
      innerX,
      outerX,
      zNear: zOpenNear,
      zFar: zOpenFar,
      bottomFace: [
        { x: xMin, y: yBot, z: zOpenNear },
        { x: xMax, y: yBot, z: zOpenNear },
        { x: xMax, y: yBot, z: zOpenFar },
        { x: xMin, y: yBot, z: zOpenFar },
      ],
      topFace: [
        { x: xMin, y: yTop, z: zOpenNear },
        { x: xMax, y: yTop, z: zOpenNear },
        { x: xMax, y: yTop, z: zOpenFar },
        { x: xMin, y: yTop, z: zOpenFar },
      ],
      innerThicknessFace: [
        { x: innerX, y: yBot, z: zOpenNear },
        { x: innerX, y: yBot, z: zOpenFar },
        { x: innerX, y: yTop, z: zOpenFar },
        { x: innerX, y: yTop, z: zOpenNear },
      ],
      highlightEdge: [
        { x: innerX, y: yTop, z: zOpenNear },
        { x: innerX, y: yTop, z: zOpenFar },
      ],
    };
  });

  const dustPuffOpacity =
    Math.sin(clamp(rangeProgress(t, 47.04, 48.28), 0, 1) * Math.PI) * 0.85;

  return {
    slideM,
    openFrac,
    staticTiles,
    hatches,
    openingRimFaces,
    dustPuffOpacity,
  };
}

export interface CeilingSkyState {
  rise: number;
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  /** L1 far cloud banks (scale 1.0 -> 1.6, y 0 -> 120) */
  L1: { y: number; scale: number; opacity: number };
  /** L2 mid clouds rushing past (~2x L1: scale 1.0 -> 2.2, y 0 -> 380) */
  L2: { y: number; scale: number; opacity: number };
  /** L3 near cloud streaks & speed lines at frame edges (fastest: scale 1.0 -> 3.0, y 0 -> 900) */
  L3: { y: number; scale: number; opacity: number };
  /** Volumetric light shaft pouring down into classroom */
  lightShaftOpacity: number;
  /** Warm sun lens glare when opening is wide */
  sunGlareOpacity: number;
  /** Stars fading in between 45.6 and 46.6s */
  starOpacity: number;
  /** Pixel dither transition in last 0.4s (46.2..46.6s) */
  ditherOpacity: number;
  /** Discrete nearest-neighbor pixelation step (0=off, 1=1/2 res, 2=1/4 res, 3=1/6 res) */
  pixelStep: 0 | 1 | 2 | 3;
}

function lerpHex(a: string, b: string, t: number): string {
  const k = clamp(t, 0, 1);
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/**
 * Computes the 4-layer parallax sky, volumetric light shaft, sun glare,
 * blue -> dusk -> navy -> black atmospheric darkening (45.6–46.6s),
 * and 3-step nearest-neighbor pixelation schedule (46.2–46.6s).
 */
export function computeCeilingSkyState(t: number): CeilingSkyState {
  const rise = clamp(rangeProgress(t, 47.4, 49.6), 0, 1);
  const duskP = smoothstep(rangeProgress(t, 48.15, 48.68));
  const navyP = smoothstep(rangeProgress(t, 48.55, 49.02));
  const blackP = smoothstep(rangeProgress(t, 48.92, 49.3));

  const skyTopHex = lerpHex(
    lerpHex(lerpHex("#2B7DE9", "#24306B", duskP), "#0C1232", navyP),
    "#080B1D",
    blackP
  );
  const skyMidHex = lerpHex(
    lerpHex(lerpHex("#69B8F7", "#484486", duskP), "#13193F", navyP),
    "#101636",
    blackP
  );
  const skyHorizonHex = lerpHex(
    lerpHex(lerpHex("#FBE7B5", "#8E5E7B", duskP), "#1B1E44", navyP),
    "#070A1B",
    blackP
  );

  const cloudFade = 1 - smoothstep(rangeProgress(t, 48.38, 49.05));
  const openVis = smoothstep(rangeProgress(t, 47.05, 47.38));

  const L1 = {
    y: lerp(0, 120, rise),
    scale: lerp(1.0, 1.6, rise),
    opacity: clamp(0.94 * cloudFade * openVis, 0, 1),
  };
  const L2 = {
    y: lerp(0, 380, rise),
    scale: lerp(1.0, 2.2, rise),
    opacity: clamp(0.86 * cloudFade * openVis, 0, 1),
  };
  const L3 = {
    y: lerp(0, 900, rise),
    scale: lerp(1.0, 3.0, rise),
    opacity: clamp(0.76 * smoothstep(rangeProgress(t, 47.45, 48.05)) * cloudFade, 0, 1),
  };

  const lightShaftOpacity =
    smoothstep(rangeProgress(t, 47.1, 47.62)) *
    (1 - smoothstep(rangeProgress(t, 48.28, 48.8))) *
    0.58;

  const sunGlareOpacity =
    smoothstep(rangeProgress(t, 47.68, 48.18)) *
    (1 - smoothstep(rangeProgress(t, 48.58, 49.02))) *
    0.78;

  const starOpacity = smoothstep(rangeProgress(t, 48.45, 49.15));
  const ditherOpacity = smoothstep(rangeProgress(t, 49.18, 49.58));

  let pixelStep: 0 | 1 | 2 | 3 = 0;
  if (t >= 49.46) pixelStep = 3;
  else if (t >= 49.33) pixelStep = 2;
  else if (t >= 49.2) pixelStep = 1;

  return {
    rise,
    skyTopHex,
    skyMidHex,
    skyHorizonHex,
    L1,
    L2,
    L3,
    lightShaftOpacity,
    sunGlareOpacity,
    starOpacity,
    ditherOpacity,
    pixelStep,
  };
}

export interface CeilingHostRiseState {
  actorKey: "maya" | "leo" | "sam";
  worldPos: Vec3;
  projected: Projected2D | null;
  /** 0 = grounded on floor, 1 = airborne rising through ceiling */
  airborneP: number;
  /** 0..1 bottom-up foreshortening intensity (feet bigger, head smaller as seen from below!) */
  foreshortenP: number;
  /** 0..1 astronaut suit transformation popping on at ~45.6s */
  astroSuitP: number;
  /** 0..1 bright star-sparkle burst right around 45.6s */
  astroSparkleP: number;
  /** True once all 3 rising astronaut hosts have flown cleanly off the top edge before pixelation */
  exitedTop: boolean;
}

export interface CeilingActorsState {
  kuroWorldPos: Vec3;
  kuroProjected: Projected2D | null;
  /** True once Kuro has rocketed cleanly off the top edge of the screen */
  kuroExitedTop: boolean;
  /** True once all 3 hosts have ALSO flown cleanly off the top edge of the screen */
  allHostsExitedTop: boolean;
  hosts: CeilingHostRiseState[];
}

/**
 * Computes Kuro rocketing up & OUT the top of the frame (target of camera tilt!)
 * and the 3 hosts lifting off the floor at 47.55s, foreshortened from below,
 * popping into astronaut suits at ~48.38s, and accelerating cleanly UP & OFF THE TOP
 * edge of the screen BEFORE pixelation (49.20s) so Space starts on a clean empty sky!
 */
export function computeCeilingActorsState(
  t: number,
  cam: CeilingOpenerCamera
): CeilingActorsState {
  const kuroLaunchP = easeInOutCubic(rangeProgress(t, 47.0, 48.55));
  const kuroBoost = Math.pow(clamp(rangeProgress(t, 47.8, 48.85), 0, 1), 1.8);
  const kuroWorldX = lerp(0.0, 0.02, kuroLaunchP);
  const kuroWorldY = lerp(1.245, 5.1, kuroLaunchP) + kuroBoost * 4.8;
  const kuroWorldZ = lerp(6.8, 5.75, smoothstep(rangeProgress(t, 47.0, 48.1)));

  const kuroWorldPos: Vec3 = { x: kuroWorldX, y: kuroWorldY, z: kuroWorldZ };
  const rawKuroProj = projectCeilingPoint(kuroWorldX, kuroWorldY, kuroWorldZ, cam);

  const exitTopKick = easeInOutCubic(rangeProgress(t, 48.12, 48.66));
  const kuroProjected = rawKuroProj
    ? {
        ...rawKuroProj,
        y: rawKuroProj.y - exitTopKick * 340,
      }
    : null;
  const kuroExitedTop = !kuroProjected || kuroProjected.y < -60 || t >= 48.66;

  // HOSTS: Stay solidly planted on classroom floor (Y = 0) until 47.55s, lift behind Kuro,
  // pop into astronaut suits at ~48.35..48.58s, then accelerate UP & OFF the top edge BEFORE 49.18s!
  const hostSpecs: Array<{
    actorKey: "maya" | "leo" | "sam";
    startX: number;
    targetX: number;
    startZ: number;
    targetZ: number;
    delay: number;
  }> = [
    { actorKey: "maya", startX: -0.78, targetX: -0.46, startZ: 6.95, targetZ: 5.82, delay: 0.0 },
    { actorKey: "leo", startX: 0.74, targetX: 0.46, startZ: 6.95, targetZ: 5.82, delay: 0.04 },
    { actorKey: "sam", startX: 1.44, targetX: 0.02, startZ: 6.86, targetZ: 6.08, delay: 0.08 },
  ];

  const astroSuitP = smoothstep(rangeProgress(t, 48.32, 48.56));
  const astroSparkleP = Math.sin(clamp(rangeProgress(t, 48.24, 48.72), 0, 1) * Math.PI);

  const hosts: CeilingHostRiseState[] = hostSpecs.map((hs) => {
    const liftP = easeInOutCubic(rangeProgress(t, 47.55 + hs.delay, 49.15));
    const worldX = lerp(hs.startX, hs.targetX, smoothstep(rangeProgress(t, 47.55, 48.28)));
    const worldZ = lerp(hs.startZ, hs.targetZ, smoothstep(rangeProgress(t, 47.55, 48.38)));
    const worldY = lerp(0, 6.4, liftP);
    const rawProj = projectCeilingPoint(worldX, worldY, worldZ, cam);
    const foreshortenP = smoothstep(rangeProgress(t, 47.7, 48.5));

    // Smooth upward rush off the TOP of the screen following Kuro before pixelation (48.64..49.18s)!
    const hostExitTopKick = easeInOutCubic(rangeProgress(t, 48.62 + hs.delay * 0.6, 49.14 + hs.delay * 0.5));
    const projected = rawProj
      ? {
          ...rawProj,
          y: rawProj.y - hostExitTopKick * 540,
        }
      : null;
    const exitedTop = !projected || projected.y < -95 || t >= 49.19;

    return {
      actorKey: hs.actorKey,
      worldPos: { x: worldX, y: worldY, z: worldZ },
      projected: exitedTop ? null : projected,
      airborneP: liftP,
      foreshortenP,
      astroSuitP,
      astroSparkleP,
      exitedTop,
    };
  });

  const allHostsExitedTop = hosts.every((h) => h.exitedTop);

  return {
    kuroWorldPos,
    kuroProjected,
    kuroExitedTop,
    allHostsExitedTop,
    hosts,
  };
}

/** Formats an array of projected 2D vertices into an SVG polygon `points` attribute */
export function ceilingPolyPts(pts: ReadonlyArray<Projected2D>): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}
