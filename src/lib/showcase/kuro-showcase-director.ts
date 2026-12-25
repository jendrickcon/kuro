import {
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
  type ResolvedShowcaseFrame,
} from "./meet-kuro-showcase";
import { easeOutBack } from "./character-rig";
import {
  normalizeAngleDeg,
  solveKuroPose,
  type KuroAction,
  type KuroFaceExpression,
  type KuroSolvedPose,
} from "./kuro-rig";
import { computeChaseCamera } from "./chase-camera";
import {
  CLASSROOM_ROOM,
  projectClassroomPoint,
  resolveClassroomCamera,
} from "./classroom-projection";
import {
  computeCeilingActorsState,
  resolveCeilingOpenerCamera,
} from "./ceiling-opener";
import { TRAIN_DEPTH_LANES, easeInOutCubic } from "./train-car-geometry";
import { computeSpaceCameraPanY } from "./space-forest-sketch";
import { quantizePixelArtFrameIndex, PIXEL_ART_FPS } from "./pixel-art-raster";
import type { KuroFinishMode } from "@/lib/experience/mascot-3d/types";

/**
 * Shared Stage Camera representation computed by ShowcaseStage and consumed
 * by the 3D Kuro Showcase Director so 3D WebGL Kuro and SVG motion trails
 * stay locked to exact sub-pixel coordinates across all 83 seconds.
 */
export interface StageCameraState {
  svgTransform: string;
  scale: number;
  cx: number;
  cy: number;
  rotDeg: number;
}

export interface Showcase3DKuroState {
  /** Whether 3D Kuro should be visible on screen at this timestamp */
  visible: boolean;
  /** Exact screen-space center X on the 360x640 stage */
  screenX: number;
  /** Exact screen-space center Y on the 360x640 stage */
  screenY: number;
  /** Target rendered bounding square size in stage px (scaled via GPU transform) */
  boxSize: number;
  /** Optional stage-camera roll rotation in degrees */
  rotDeg: number;
  /** Smooth 0..1 opacity (eased cleanly on scene entries/exits) */
  opacity: number;
  /** Solved full 3D pose with guaranteed smooth continuous yaw/pitch/roll */
  pose: KuroSolvedPose;
  /** Three.js PBR material finish ("plush" tactile yarn or "studio" sleek gloss) */
  finishMode: KuroFinishMode;
  /** Lightweight CSS filter harmonizing 3D Kuro into Noir / Pixel / Riso / Sketchbook */
  cssFilter: string;
  /** Optional bottom portal clip Y in stage px (for Phone POV emergence 21.45–23.0s) */
  clipBottomStageY: number | null;
  /** Scene identifier tag for testing/debugging */
  sceneTag: string;
}

/** Shared match-cut anchor matching `space.tsx` & `forest.tsx` */
const PLANET_MATCH_X = 274;
const PLANET_MATCH_Y = 132;

/** Calibrated 3D bounding box size (in stage px) matching world-space head proportions across scenes */
const BASE_3D_BOX_AT_SCALE_1 = 120;

/** Shortest signed angular delta (b - a) in [-180, 180] degrees */
export function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  return normalizeAngleDeg(toDeg - fromDeg);
}

/** Smoothly interpolates between two yaw angles along the shortest circular arc */
export function lerpAngleDeg(fromDeg: number, toDeg: number, alpha: number): number {
  const a = clamp(alpha, 0, 1);
  return normalizeAngleDeg(fromDeg + shortestAngleDeltaDeg(fromDeg, toDeg) * a);
}

/**
 * Projects a scene-space point `(wx, wy)` through ShowcaseStage's outer camera:
 * `translate(180 320) rotate(cam.rotDeg) scale(cam.scale) translate(-cam.cx -cam.cy)`
 */
export function projectThroughStageCamera(
  wx: number,
  wy: number,
  cam: StageCameraState
): { x: number; y: number } {
  const dx = (wx - cam.cx) * cam.scale;
  const dy = (wy - cam.cy) * cam.scale;
  if (Math.abs(cam.rotDeg) < 0.001) {
    return { x: 180 + dx, y: 320 + dy };
  }
  const rad = (cam.rotDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  return {
    x: 180 + dx * cosR - dy * sinR,
    y: 320 + dx * sinR + dy * cosR,
  };
}

// ============================================================================
// SHARED DETERMINISTIC PER-SCENE KURO TRAJECTORIES & SMOOTH YAW SOLVERS
// (Consumed identically by SVG scenes for trails/fallback AND 3D Kuro Director!)
// ============================================================================

export interface NeighborhoodWalkerState {
  id: string;
  kind: "maya" | "leo" | "claire_trench" | "marcus_corduroy" | "hana_cardigan";
  startX: number;
  x: number;
  y: number;
  scale: number;
  facing: 1 | -1;
  groundSpeed: number;
  phase: number;
  label: string | null;
}

export interface NeighborhoodHopScheduleEntry {
  walkerIdx: number;
  impactT: number;
}

export interface NeighborhoodKuroState {
  walkers: NeighborhoodWalkerState[];
  /** Exact chronological bounce schedule synced 1:1 with fluttering paper launches */
  hopSchedule: NeighborhoodHopScheduleEntry[];
  fromW: NeighborhoodWalkerState;
  toW: NeighborhoodWalkerState;
  hopCycle: number;
  segFrac: number;
  hopArc: number;
  /** Exact Y of the walker's hair/hat crown top (where the impact bounce ring sits!) */
  crownY: number;
  baseHeadY: number;
  kuroX: number;
  kuroY: number;
  kuroScale: number;
  /** Guaranteed smooth continuous 3D yaw derived from smoothed velocity (ZERO flips!) */
  yawDeg: number;
}

const NEIGHBORHOOD_WALKER_DEFS: ReadonlyArray<Omit<NeighborhoodWalkerState, "x">> = [
  {
    id: "marcus",
    kind: "marcus_corduroy",
    startX: 342,
    y: 526,
    scale: 0.96,
    facing: -1,
    groundSpeed: 32,
    phase: 1.4,
    label: null,
  },
  {
    id: "maya",
    kind: "maya",
    startX: 62,
    y: 534,
    scale: 1.03,
    facing: 1,
    groundSpeed: 31,
    phase: 0.35,
    label: "NOTES",
  },
  {
    id: "leo",
    kind: "leo",
    startX: 212,
    y: 543,
    scale: 1.11,
    facing: 1,
    groundSpeed: 34,
    phase: 2.9,
    label: "IDEAS",
  },
  {
    id: "claire",
    kind: "claire_trench",
    startX: 368,
    y: 551,
    scale: 1.18,
    facing: -1,
    groundSpeed: 36,
    phase: 4.1,
    label: "PDF",
  },
  {
    id: "hana",
    kind: "hana_cardigan",
    startX: 112,
    y: 558,
    scale: 1.24,
    facing: 1,
    groundSpeed: 40,
    phase: 5.2,
    label: "DOC",
  },
];

function computeNeighborhoodRawPos(t: number): {
  walkers: NeighborhoodWalkerState[];
  hopSchedule: NeighborhoodHopScheduleEntry[];
  fromW: NeighborhoodWalkerState;
  toW: NeighborhoodWalkerState;
  hopCycle: number;
  segFrac: number;
  hopArc: number;
  crownY: number;
  baseHeadY: number;
  kuroX: number;
  kuroY: number;
  kuroScale: number;
} {
  const localT = clamp(t - 34.0, 0, 6.5);
  const cameraPanSpeed = 28;
  const walkers: NeighborhoodWalkerState[] = NEIGHBORHOOD_WALKER_DEFS.map((w) => {
    const worldVelX = w.facing * w.groundSpeed;
    const rawX = w.startX + (worldVelX - cameraPanSpeed * 0.55) * localT;
    let x = rawX;
    if (w.facing === -1 && x < -34) {
      x = (((rawX + 34) % 430) + 430) % 430 - 34;
    } else if (w.facing === 1) {
      x = clamp(rawX, 34, 324);
    }
    return { ...w, x };
  });

  const hopOrder = [1, 4, 3, 2]; // Maya (NOTES) -> Hana (DOC) -> Claire (PDF) -> Leo (IDEAS)
  const hopStartT = 34.35;
  const hopDur = 1.24;
  const hopSchedule: NeighborhoodHopScheduleEntry[] = hopOrder.map((walkerIdx, i) => ({
    walkerIdx,
    impactT: hopStartT + i * hopDur,
  }));

  const hopCycle = clamp((t - hopStartT) / hopDur, 0, 3.8);
  const segIdx = Math.min(2, Math.floor(hopCycle));
  const segFrac = hopCycle - Math.floor(hopCycle);
  const fromW = walkers[hopOrder[segIdx]];
  const toW = walkers[hopOrder[Math.min(3, segIdx + 1)]];
  const epHop = smoothstep(segFrac);
  const hopArc = Math.sin(segFrac * Math.PI);

  // Calibrated exact top of hair/hat crown per walker kind so Kuro bounces cleanly ON TOP OF HEADS, never on faces!
  const walkerCrownY = (w: NeighborhoodWalkerState) => {
    const crownRigUnits =
      w.kind === "maya" || w.kind === "leo"
        ? 100
        : w.kind === "claire_trench" || w.kind === "hana_cardigan"
          ? 106
          : 104;
    return w.y - crownRigUnits * w.scale;
  };

  const leoImpactT = hopSchedule[3].impactT; // 38.07s
  const exitRightRaw = rangeProgress(t, leoImpactT + 0.61, 40.15);
  const exitRightP = easeInOutCubic(exitRightRaw);
  const leoSpringRaw = rangeProgress(t, leoImpactT, leoImpactT + 0.61);
  const leoSpringArc = Math.sin(clamp(leoSpringRaw, 0, 1) * Math.PI) * 34;

  const baseHoverX =
    hopCycle >= 3
      ? toW.x + Math.sin(t * 4.2) * 8 * (1 - exitRightP)
      : lerp(fromW.x, toW.x, epHop);
  const kuroX = lerp(baseHoverX, 448, exitRightP);

  const crownY =
    hopCycle >= 3
      ? walkerCrownY(toW)
      : lerp(walkerCrownY(fromW), walkerCrownY(toW), epHop);
  // Offset Kuro's center ~18px above the head crown so Kuro's golden ring kisses the top of their head cleanly!
  const crownClearance =
    hopCycle >= 3
      ? 18 * toW.scale
      : lerp(18 * fromW.scale, 18 * toW.scale, epHop);
  const baseHeadY = crownY - crownClearance;
  const preExitY =
    hopCycle >= 3 ? baseHeadY - leoSpringArc : baseHeadY - hopArc * 56;
  const kuroY =
    lerp(preExitY, 168, exitRightP) - Math.sin(exitRightP * Math.PI) * 32;
  // Compact head-proportionate scale so Kuro is cute and NEVER bigger than walkers' heads!
  const kuroScale =
    hopCycle >= 3
      ? lerp(0.31 * toW.scale, 0.36 * toW.scale, exitRightP)
      : lerp(0.31 * fromW.scale, 0.31 * toW.scale, epHop) + hopArc * 0.04;

  return {
    walkers,
    hopSchedule,
    fromW,
    toW,
    hopCycle,
    segFrac,
    hopArc,
    crownY,
    baseHeadY,
    kuroX,
    kuroY,
    kuroScale,
  };
}

/**
 * Computes Neighborhood walkers + Kuro hop path with a smooth, velocity-derived
 * 3D yaw angle (averaged smoothly over a 0.28s window so turning between hops
 * rotates seamlessly through 0° without ever blinking/flipping!).
 */
export function computeNeighborhoodKuroState(t: number): NeighborhoodKuroState {
  const cur = computeNeighborhoodRawPos(t);
  // Smooth finite-difference horizontal velocity across a gentle 3-tap kernel
  const dt = 0.08;
  const vxA =
    (computeNeighborhoodRawPos(t - 0.08 + dt).kuroX -
      computeNeighborhoodRawPos(t - 0.08 - dt).kuroX) /
    (2 * dt);
  const vxB =
    (computeNeighborhoodRawPos(t + dt).kuroX -
      computeNeighborhoodRawPos(t - dt).kuroX) /
    (2 * dt);
  const vxC =
    (computeNeighborhoodRawPos(t + 0.08 + dt).kuroX -
      computeNeighborhoodRawPos(t + 0.08 - dt).kuroX) /
    (2 * dt);
  const smoothVx = vxA * 0.25 + vxB * 0.5 + vxC * 0.25;
  const yawDeg = clamp((Math.atan2(smoothVx, 88) * 180) / Math.PI * 0.85, -46, 46);

  return { ...cur, yawDeg };
}

/**
 * Smooth continuous Train Aisle chase Kuro choreography (26–34s).
 * Eliminates all abrupt yaw snaps between cruise, over-the-shoulder look-back taunt,
 * and 360° barrel roll!
 */
export function computeAisleKuroChoreography(t: number): {
  action: KuroAction;
  localP: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  expression: KuroFaceExpression;
} {
  // Smooth taunt blend: turns smoothly over left shoulder at 26.82..27.10, holds, whips smoothly back 27.30..27.60
  const tauntIn = smoothstep(rangeProgress(t, 26.82, 27.1));
  const tauntOut = smoothstep(rangeProgress(t, 27.3, 27.6));
  const tauntWeight = clamp(tauntIn * (1 - tauntOut), 0, 1);

  // Smooth cruise angle transitions from entry (+38°) to full chase (+52°)
  const baseCruiseYaw =
    lerp(38, 52, smoothstep(rangeProgress(t, 27.1, 27.65))) +
    Math.sin(t * 2.8) * 8 * smoothstep(rangeProgress(t, 27.6, 28.2));

  // Smooth 360° corkscrew barrel roll (30.98..31.60s) starting & ending at exact baseCruiseYaw!
  const rollRaw = rangeProgress(t, 30.98, 31.6);
  const rollEased = smoothstep(rollRaw);
  const barrelYawOffset = rollEased * 360;
  const barrelActive = rollRaw > 0.01 && rollRaw < 0.99;

  const tauntYaw = -52 + Math.sin(t * 5.2) * 7;
  const yawDeg = normalizeAngleDeg(
    lerp(baseCruiseYaw, tauntYaw, tauntWeight) + barrelYawOffset
  );

  const pitchBase = lerp(
    13 + Math.sin(t * 5.2) * 4,
    -5 + Math.cos(t * 4.6) * 3.5,
    tauntWeight
  );
  const pitchDeg = pitchBase + Math.sin(rollEased * Math.PI * 2) * 18;

  const rollBase = lerp(
    13 + Math.sin(t * 4.1) * 5,
    -11 + Math.sin(t * 5.2) * 4.5,
    tauntWeight
  );
  const rollDeg = rollBase + Math.sin(rollEased * Math.PI * 2) * 26;

  const isFinalBurst = t >= 31.6;
  const action: KuroAction =
    tauntWeight > 0.45
      ? "look_back_taunt"
      : barrelActive
        ? "barrel_roll"
        : isFinalBurst
          ? "launch_burst"
          : "zip_cruise";

  const localP =
    tauntWeight > 0.45
      ? rangeProgress(t, 26.85, 27.55)
      : barrelActive
        ? rollRaw
        : isFinalBurst
          ? rangeProgress(t, 31.6, 33.2)
          : 0.5;

  const expression: KuroFaceExpression =
    tauntWeight > 0.35
      ? "mischievous"
      : barrelActive
        ? "starry"
        : isFinalBurst
          ? "excited"
          : "determined";

  return { action, localP, yawDeg, pitchDeg, rollDeg, expression };
}

/**
 * Smooth continuous Classroom Kuro perch & speaker-glance choreography (40.5–48.0s).
 * Shot C with Sam is held +0.5s longer before the 3D Ceiling Opener starts at 47.0s!
 */
export function computeClassroomKuroState(t: number): {
  kuroPt: { x: number; y: number };
  kuroDockBasePt: { x: number; y: number };
  /** Exact stage Y of the podium's raised front wooden crown lip so Kuro sits tucked BEHIND it for real depth! */
  podiumCrownClipY: number;
  kuroScale: number;
  ceilingCueP: number;
  yawDeg: number;
  pitchDeg: number;
  action: KuroAction;
  expression: KuroFaceExpression;
} {
  const cam = resolveClassroomCamera(t);
  const podiumPt = projectClassroomPoint(
    CLASSROOM_ROOM.podiumX,
    0,
    CLASSROOM_ROOM.podiumZ,
    cam
  );
  const kuroDockHoverM = Math.sin(t * 2.4) * 0.016;

  // During 3D Ceiling Opener (t >= 47.0s), lock Kuro directly to the shared 3D Ceiling Opener ascent path
  // so Kuro rockets straight up through the opening and OFF THE TOP of the frame seamlessly across 48.0s!
  let kuroPtXY: { x: number; y: number };
  let kuroScale: number;
  if (t >= 47.0) {
    const oc = resolveCeilingOpenerCamera(t);
    const act = computeCeilingActorsState(t, oc);
    const kp = act.kuroProjected;
    kuroPtXY = kp ? { x: kp.x, y: kp.y } : { x: 180, y: -96 };
    const pxM = kp ? kp.pxPerMeter : podiumPt.pxPerMeter;
    kuroScale = clamp(lerp(0.34, 0.44, cam.ceilingCueP) * (pxM / 82), 0.24, 0.95);
  } else {
    const kuroWorldX = CLASSROOM_ROOM.podiumX;
    const kuroWorldY = CLASSROOM_ROOM.podiumHeight + 0.145 + kuroDockHoverM;
    const kp = projectClassroomPoint(
      kuroWorldX,
      kuroWorldY,
      CLASSROOM_ROOM.podiumZ,
      cam
    );
    kuroPtXY = { x: kp.x, y: kp.y };
    kuroScale = 0.34 * (podiumPt.pxPerMeter / 82);
  }

  const kuroDockBasePt = projectClassroomPoint(
    CLASSROOM_ROOM.podiumX,
    CLASSROOM_ROOM.podiumHeight + 0.05,
    CLASSROOM_ROOM.podiumZ,
    cam
  );
  // Top beveled rim of the redesigned podium sits at local y=-117 (~1.17m + slight top-bevel height = podiumHeight + 0.085m)
  const podiumCrownPt = projectClassroomPoint(
    CLASSROOM_ROOM.podiumX,
    CLASSROOM_ROOM.podiumHeight + 0.085,
    CLASSROOM_ROOM.podiumZ,
    cam
  );

  // Smooth continuous attention curve:
  // 40.5–42.0 Maya left (-16°) -> 42.0–44.2 Leo right (+12°) -> 44.2–46.9 Sam entering right (+24°) -> 47.0–48.0 lift & beckon (-10°)
  const toLeo = smoothstep(rangeProgress(t, 41.8, 42.4));
  const toSam = smoothstep(rangeProgress(t, 44.25, 44.85));
  const toLift = smoothstep(rangeProgress(t, 46.9, 47.45));

  const yawMayaLeo = lerp(-16, 12, toLeo);
  const yawHost = lerp(yawMayaLeo, 24, toSam);
  const yawDeg = lerp(yawHost, -10, toLift) + Math.sin(t * 1.4) * 4.5;
  const pitchDeg = lerp(Math.sin(t * 1.8) * 3.5, -24, toLift);

  return {
    kuroPt: kuroPtXY,
    kuroDockBasePt: { x: kuroDockBasePt.x, y: kuroDockBasePt.y },
    podiumCrownClipY: podiumCrownPt.y,
    kuroScale,
    ceilingCueP: cam.ceilingCueP,
    yawDeg,
    pitchDeg,
    action: cam.ceilingCueP > 0.08 ? "beckon_up" : "perch_dock",
    expression: t >= 42.0 ? "starry" : "happy",
  };
}

/**
 * Smooth Space world-space cosmic hover (48.0–55.5s).
 * Kuro stays anchored in Space WORLD SPACE (never flies off artificially and never sticks to screen space!)
 * so the upward cosmos pan reveals Kuro naturally at ~50.6s and the golden planet zoom glides Kuro out of frame!
 */
export function computeSpaceKuroState(t: number): {
  kuroX: number;
  kuroY: number;
  kuroVelX: number;
  kuroAimPlanetP: number;
  planetPushP: number;
  exitOutP: number;
  camScale: number;
  panY: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  action: KuroAction;
  expression: KuroFaceExpression;
} {
  const localT = clamp(t - 49.5, 0, 6.0);
  const panY = computeSpaceCameraPanY(t);
  const kuroAimPlanetP = smoothstep(rangeProgress(t, 53.65, 54.4));
  const planetPushP = smoothstep(rangeProgress(t, 54.55, 55.5));
  const camScale = lerp(1.0, 2.05, planetPushP);

  // World-space zero-G hover in upper-center-left cosmos (no artificial fly-off!)
  const kuroX = 148 + Math.sin(localT * 1.35) * 20;
  const kuroY = 178 + Math.cos(localT * 1.65) * 10 - Math.sin(localT * 2.8) * 4;
  const kuroVelX = Math.cos(localT * 1.35) * 20 * 1.35;

  // Smoothly decelerating continuous 360° zero-G spin settling toward +34° gazing at the golden planet!
  const spinPhase = rangeProgress(t, 50.2, 53.85);
  const smoothSpinDeg = lerp(0, 394, 1 - Math.pow(1 - spinPhase, 1.45));
  const yawDeg = normalizeAngleDeg(lerp(smoothSpinDeg, 394, kuroAimPlanetP));

  const pitchDeg = lerp(Math.sin(t * 1.8) * 18, -12, kuroAimPlanetP);
  const rollDeg = lerp(Math.sin(t * 1.35) * 20, 10, kuroAimPlanetP);

  return {
    kuroX,
    kuroY,
    kuroVelX,
    kuroAimPlanetP,
    planetPushP,
    exitOutP: 0,
    camScale,
    panY,
    yawDeg,
    pitchDeg,
    rollDeg,
    action: kuroAimPlanetP > 0.45 ? "beckon_up" : "zero_g_tumble",
    expression: kuroAimPlanetP > 0.35 ? "starry" : "excited",
  };
}

/**
 * Smooth continuous Clay Forest clearing glide (55.5–64.5s + live during 64.5–66.0s wipe).
 * Already hovering freely in center sky during the moon zoom-out (zero fade-in!).
 */
export function computeForestKuroState(t: number): {
  kx: number;
  ky: number;
  velX: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
} {
  const phase = (t - 56.5) * 1.45;
  const kx = 180 + Math.sin(phase) * 36;
  const ky = 196 + Math.sin(phase * 2.0) * 9 - Math.cos(phase) * 5;
  const cosPhase = Math.cos(phase);
  const velX = cosPhase * 36 * 1.45;
  // Smooth continuous 3D turn: passes cleanly through 0° at the left/right turning apexes!
  const yawDeg = cosPhase * 42;
  const pitchDeg = Math.sin(phase * 2.0) * 6;
  const rollDeg = cosPhase * 9;
  return { kx, ky, velX, yawDeg, pitchDeg, rollDeg };
}

/**
 * Smooth continuous Sketchbook conducting hover (64.5–73.0s) with a clean fly-off
 * to the RIGHT edge (71.95–72.85s) BEFORE the CRT switch-on into Noir!
 */
export function computeSketchbookKuroState(t: number): {
  kx: number;
  ky: number;
  exitRightP: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
} {
  const exitRightP = easeInOutCubic(rangeProgress(t, 71.95, 72.85));
  const baseKx = 178 + Math.sin(t * 2.9) * 14 * (1 - exitRightP);
  const baseKy = 352 + Math.cos(t * 3.4) * 5 * (1 - exitRightP);
  const kx = lerp(baseKx, 442, exitRightP);
  const ky = lerp(baseKy, 304, exitRightP) - Math.sin(exitRightP * Math.PI) * 24;

  const baseYaw = Math.cos(t * 2.9) * 28;
  const exitYawP = smoothstep(rangeProgress(t, 71.55, 72.75));
  const yawDeg = lerp(baseYaw, 46, exitYawP);
  const pitchDeg = lerp(Math.sin(t * 3.4) * 6, -10, exitRightP);
  const rollDeg = lerp(Math.cos(t * 2.9) * 7, 15, exitRightP);
  return { kx, ky, exitRightP, yawDeg, pitchDeg, rollDeg };
}

/**
 * Smooth continuous Noir broadcast studio choreography (73.0–80.5s, +1.5s deliberate pacing):
 * 1. 73.00–74.00s: Hidden off-screen LEFT while inkToRain CRT switch-on completes.
 * 2. 74.00–74.65s: Flies smoothly IN FROM THE LEFT to CENTER STUDIO (180, 246).
 * 3. 74.65–75.50s: PAUSES & HOVERS in center studio (~0.85s), noticing the static CRT monitor!
 * 4. 75.50–76.00s: Zips briskly up-right onto the top of the 3D CRT monitor (286, 102)!
 * 5. 76.00–77.08s: BONKS THE TV 3 DISTINCT TIMES (76.12s, 76.56s, 77.00s) -> "OFFLINE MODE READY ✓" lights up!
 * 6. 77.26–78.10s: PAUSES & CELEBRATES (~0.85s) so "OFFLINE MODE READY ✓" reads clearly!
 * 7. 78.10–79.58s: Grabs bluish "EXPORT" sign and swoops smoothly into the centered 3D console!
 */
export function computeNoirKuroState(t: number): {
  visible: boolean;
  kuroX: number;
  kuroY: number;
  enterFromLeftP: number;
  /** 0..1 progress of zip from center hover pause up to CRT roof */
  zipToTvP: number;
  /** Number of TV bonk impacts completed so far (0, 1, 2, or 3) */
  bonkCount: 0 | 1 | 2 | 3;
  tvJumpP: number;
  /** Signed damped spring TV jolt oscillation (-1..+1) on each of the 3 bonks */
  tvImpactJolt: number;
  /** 0..1 spark/comic impact burst on each bonk */
  tvImpactBurst: number;
  /** 0..1 reveal of "OFFLINE MODE READY ✓" ONLY after the 3rd bonk! */
  offlineReadyP: number;
  kuroDiveP: number;
  tapeSlotP: number;
  /** 0..1 opacity for Kuro holding the bluish EXPORT sign during descent */
  exportHoldP: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  action: KuroAction;
  expression: KuroFaceExpression;
} {
  // Stage 1: Enter smoothly from off-screen LEFT (-56, 226) -> CENTER STUDIO (180, 246)
  const enterRaw = rangeProgress(t, 74.0, 74.65);
  const enterFromLeftP = easeInOutCubic(enterRaw);
  const enterArcY = Math.sin(clamp(enterRaw, 0, 1) * Math.PI) * 32;

  // Stage 2: Deliberate ~0.85s hover pause in CENTER STUDIO (74.65–75.50s), noticing the static TV!
  const centerHoverBobY =
    t >= 74.6 && t <= 75.65 ? Math.sin((t - 74.65) * 4.8) * 4.5 : 0;

  // Stage 3: Zip briskly from center hover (180, 246) up-right onto 3D CRT roof (286, 102)
  const zipRaw = rangeProgress(t, 75.5, 76.0);
  const zipToTvP = easeInOutCubic(zipRaw);
  const zipArcY = Math.sin(clamp(zipRaw, 0, 1) * Math.PI) * 38;

  // Stage 4: 3 distinct physical TV bonks right on the roof of the 3D CRT monitor (x = 286, roof y = 102)!
  const BONK_TIMES = [76.12, 76.56, 77.0] as const;
  let bonkCount: 0 | 1 | 2 | 3 = 0;
  if (t >= BONK_TIMES[2]) bonkCount = 3;
  else if (t >= BONK_TIMES[1]) bonkCount = 2;
  else if (t >= BONK_TIMES[0]) bonkCount = 1;

  // Superpose damped spring jolt & comic spark burst across all 3 impacts!
  let tvImpactJolt = 0;
  let tvImpactBurst = 0;
  for (let i = 0; i < BONK_TIMES.length; i++) {
    const dt = t - BONK_TIMES[i];
    if (dt >= 0 && dt < 0.44) {
      const strength = i === 2 ? 1.25 : i === 1 ? 1.0 : 0.85;
      tvImpactJolt += Math.exp(-dt * 9.5) * Math.sin(dt * 42) * strength;
      tvImpactBurst = Math.max(tvImpactBurst, clamp(1 - dt / 0.34, 0, 1) * strength);
    }
  }
  tvImpactJolt = clamp(tvImpactJolt, -1.3, 1.3);
  tvImpactBurst = clamp(tvImpactBurst, 0, 1);

  const bonkHop = (startT: number, hitT: number, amp: number): number => {
    if (t < startT || t > hitT) return 0;
    const p = (t - startT) / (hitT - startT);
    return Math.sin(p * Math.PI) * amp;
  };
  const hop1 = bonkHop(75.95, 76.12, 24);
  const hop2 = bonkHop(76.22, 76.56, 34);
  const hop3 = bonkHop(76.66, 77.0, 42);
  const bonkLiftY = hop1 + hop2 + hop3;

  // Stage 5: OFFLINE MODE READY ✓ lights up (77.02–77.26s) + deliberate ~0.85s celebration pause (77.26–78.10s)!
  const offlineReadyP = smoothstep(rangeProgress(t, 77.02, 77.26));
  const afterThird = t - BONK_TIMES[2];
  const victoryHop =
    afterThird > 0.04 && t < 78.12
      ? Math.sin(clamp((afterThird - 0.04) / 0.42, 0, 1) * Math.PI) * 14 +
        Math.sin(Math.max(0, t - 77.46) * 5.2) * 3.5 * smoothstep(rangeProgress(t, 77.4, 77.65))
      : 0;
  const tvJumpP = zipToTvP;

  // Stage 6: Grab bluish EXPORT sign & swoop down to bottom-center console tape bay (180, 422)
  const kuroDiveP = smoothstep(rangeProgress(t, 78.15, 79.28));
  const tapeSlotP = smoothstep(rangeProgress(t, 79.12, 79.58));
  const exportHoldP = clamp(
    smoothstep(rangeProgress(t, 78.0, 78.26)) * (1 - tapeSlotP),
    0,
    1
  );

  // Smooth position stitching:
  // (-56, 226) -> center pause (180, 246) -> TV roof (286, 102) -> Center Console (180, 422 -> 404)
  const centerX = lerp(-56, 180, enterFromLeftP);
  const centerY = lerp(226, 246, enterFromLeftP) - enterArcY + centerHoverBobY * (1 - zipToTvP);

  const tvRoofX = 286;
  const tvRoofY = 102;
  const onTvX = lerp(centerX, tvRoofX, zipToTvP);
  const onTvY =
    lerp(centerY, tvRoofY, zipToTvP) -
    zipArcY -
    bonkLiftY -
    victoryHop +
    tvImpactJolt * 5.2;

  const kuroX =
    lerp(onTvX, 180, kuroDiveP) + Math.sin(kuroDiveP * Math.PI) * 24;
  const kuroY =
    lerp(onTvY, 422, kuroDiveP) -
    Math.sin(kuroDiveP * Math.PI) * 22 -
    tapeSlotP * 18 +
    Math.cos(t * 2.8) * 2.5 * tapeSlotP;

  // Guaranteed smooth continuous 3D orientation across every stage!
  const centerSettle = smoothstep(rangeProgress(t, 74.45, 74.82));
  const noticeTvLook = smoothstep(rangeProgress(t, 75.05, 75.45));
  const tvLandWeight = smoothstep(rangeProgress(t, 75.78, 76.1));
  const diveWeight = clamp(kuroDiveP * (1 - tapeSlotP), 0, 1);

  const entryYaw = 38;
  const hoverYaw = lerp(4, 30, noticeTvLook) + Math.sin(t * 2.6) * 4;
  const bonkYaw = -12 + Math.sin(t * 3.1) * 4;
  const yawAtCenter = lerp(entryYaw, hoverYaw, centerSettle);
  const yawPreDive = lerp(yawAtCenter, bonkYaw, tvLandWeight);
  const yawDeg = lerp(yawPreDive, -36, diveWeight);

  const pitchCenter = lerp(-6, -12 * noticeTvLook, centerSettle);
  const pitchOnTv =
    -6 + (bonkLiftY > 4 ? -12 : 8) * clamp(bonkLiftY / 28, 0, 1) + tvImpactJolt * 10;
  const pitchBase = lerp(pitchCenter, pitchOnTv, tvLandWeight);
  const pitchDeg = lerp(pitchBase, 22, diveWeight);

  const rollCenter = lerp(14, 4 * noticeTvLook, centerSettle);
  const rollBase = lerp(rollCenter, tvImpactJolt * 14, tvLandWeight);
  const rollDeg = lerp(rollBase, -16, diveWeight);

  const isEntering = enterRaw > 0.01 && enterRaw < 0.96;
  const isZippingToTv = zipRaw > 0.02 && zipRaw < 0.95;
  const isBonking = t >= 75.95 && t < 77.12;
  const isCelebratingOffline = t >= 77.12 && kuroDiveP < 0.15;
  const action: KuroAction =
    diveWeight > 0.25
      ? "dive_deliver"
      : isEntering || isZippingToTv
        ? "zip_cruise"
        : isBonking
          ? "hop_bounce"
          : isCelebratingOffline
            ? "wave_celebrate"
            : "idle_hover";

  const expression: KuroFaceExpression =
    diveWeight > 0.2
      ? "determined"
      : isCelebratingOffline
        ? "starry"
        : isBonking || isZippingToTv
          ? "excited"
          : noticeTvLook > 0.45 && zipRaw < 0.05
            ? "surprised"
            : "happy";

  return {
    visible: t >= 74.02,
    kuroX,
    kuroY,
    enterFromLeftP,
    zipToTvP,
    bonkCount,
    tvJumpP,
    tvImpactJolt,
    tvImpactBurst,
    offlineReadyP,
    kuroDiveP,
    tapeSlotP,
    exportHoldP,
    yawDeg,
    pitchDeg,
    rollDeg,
    action,
    expression,
  };
}

// ============================================================================
// INTERNAL SINGLE-SCENE 3D KURO SOLVER
// ============================================================================

const HIDDEN_DEFAULT_POSE: KuroSolvedPose = solveKuroPose({
  t: 0,
  action: "idle_hover",
  yawDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
});

function hiddenKuroState(sceneTag: string): Showcase3DKuroState {
  return {
    visible: false,
    screenX: 180,
    screenY: 320,
    boxSize: BASE_3D_BOX_AT_SCALE_1,
    rotDeg: 0,
    opacity: 0,
    pose: HIDDEN_DEFAULT_POSE,
    finishMode: "plush",
    cssFilter: "none",
    clipBottomStageY: null,
    sceneTag,
  };
}

function resolveSingleScene3DKuro(
  scene: ResolvedShowcaseFrame["beat"]["scene"],
  t: number,
  cam: StageCameraState
): Showcase3DKuroState {
  switch (scene) {
    // 1. STUDIO BREAKOUT, CELEBRATION & VORTEX SUCK-BACK INTO CRACK (11.50–16.56s)
    case "studio": {
      if (t < 11.5 || t >= 16.58) return hiddenKuroState("studio-hidden");
      const kuroPop = smoothstep(rangeProgress(t, 11.5, 12.25));
      const kuroSurge = smoothstep(rangeProgress(t, 13.0, 14.55));
      const suckBackP = easeInOutCubic(rangeProgress(t, 14.85, 16.52));

      const worldX = 180 + Math.sin(suckBackP * Math.PI * 3) * 6 * (1 - suckBackP);
      const worldY = lerp(290 - kuroSurge * 24, 274, suckBackP);
      const actorScale = Math.max(
        0.04,
        (0.22 + kuroPop * 0.64 + kuroSurge * 0.48) * (1 - suckBackP * 0.96)
      );
      const pt = projectThroughStageCamera(worldX, worldY, cam);
      const boxSize = Math.max(10, 152 * actorScale * cam.scale);

      // Smooth yaw blend from squeeze_pop -> wave_celebrate -> vortex spin back into crack!
      const popP = rangeProgress(t, 11.5, 12.65);
      const waveBlend = smoothstep(rangeProgress(t, 12.35, 12.95));
      const popYaw =
        popP < 0.35
          ? lerp(-16, 12, popP / 0.35)
          : lerp(12, 0, smoothstep((popP - 0.35) / 0.37));
      const waveYaw = Math.sin(t * 2.3) * 22;
      const yawBase = lerp(popYaw, waveYaw, waveBlend);
      const yawDeg = normalizeAngleDeg(yawBase + suckBackP * 340);
      const rollDeg = suckBackP * 34;

      const pose = solveKuroPose({
        t,
        action: t < 12.65 ? "squeeze_pop" : suckBackP > 0.25 ? "zero_g_tumble" : "wave_celebrate",
        localP: t < 12.65 ? popP : 0.5,
        yawDeg,
        rollDeg,
        expression: suckBackP > 0.22 ? "surprised" : t >= 11.85 ? "starry" : "excited",
      });

      const suckFade = 1 - smoothstep(rangeProgress(t, 16.22, 16.56));

      return {
        visible: suckFade > 0.01,
        screenX: pt.x,
        screenY: pt.y,
        boxSize,
        rotDeg: cam.rotDeg,
        opacity: clamp(kuroPop * 1.45, 0, 1) * suckFade,
        pose,
        finishMode: "plush",
        cssFilter: "none",
        clipBottomStageY: null,
        sceneTag: "studio",
      };
    }

    // 2. TRAIN POV EMERGENCE (b2: 23.35–25.0s), HALF-BODY FLY-OFF (b3: 25.0–26.0s), & RETURN PHONE WAVING (d1: 80.5–83.5s)
    case "train": {
      // Beat b2: Kuro squeezes out of the cracked phone screen toward camera (ring clears glass last!)
      if (t >= 23.35 && t < 25.0) {
        const railClack = Math.sin(t * 6.2) * 0.85;
        const railSway = Math.sin(t * 2.15) * 2.2;
        const handSwayX = Math.sin(t * 2.3) * 3.8;
        const handSwayY = Math.cos(t * 4.6) * 2.0 + railClack * 1.1;

        const inPovGlitch = t >= 22.35 && t < 23.75;
        const glitchHoldT = Math.floor(t * 9) / 9;
        const glitchLevel = inPovGlitch
          ? clamp(rangeProgress(glitchHoldT, 22.35, 23.4), 0.25, 1)
          : 0;
        const glitchShakeX = inPovGlitch
          ? (seededRand(Math.floor(glitchHoldT * 90) + 3) - 0.5) * 7.5 * glitchLevel
          : 0;
        const glitchShakeY = inPovGlitch
          ? (seededRand(Math.floor(glitchHoldT * 90) + 19) - 0.5) * 5.2 * glitchLevel
          : 0;

        const emergeP = rangeProgress(t, 23.35, 24.65);
        const emergeEased = easeOutBack(clamp(emergeP, 0, 1), 1.18);
        const kuroPovScale = lerp(0.12, 0.72, clamp(emergeEased, 0, 1.06));
        const hoverBob = t >= 24.5 ? Math.sin((t - 24.5) * 8) * 4.5 : 0;
        const localX = 180 + Math.sin(emergeP * Math.PI * 2) * 3.5;
        const localY = lerp(282, 214, smoothstep(clamp(emergeP, 0, 1))) + hoverBob;
        const povPortalBottomY = lerp(
          282,
          360,
          smoothstep(rangeProgress(t, 24.15, 24.58))
        );
        const povZoom = 1.0 + smoothstep(rangeProgress(t, 22.0, 24.6)) * 0.08;

        const rotRad = ((railSway * 0.45) * Math.PI) / 180;
        const cosR = Math.cos(rotRad);
        const sinR = Math.sin(rotRad);
        const rx = 180 + (localX - 180) * cosR - (localY - 320) * sinR + handSwayX + glitchShakeX;
        const ry = 320 + (localX - 180) * sinR + (localY - 320) * cosR + handSwayY + glitchShakeY;
        const wx = 180 + (rx - 180) * povZoom;
        const wy = 320 + (ry - 320) * povZoom;

        const portalWorldY =
          320 + (povPortalBottomY + handSwayY + glitchShakeY - 320) * povZoom;
        const pt = projectThroughStageCamera(wx, wy, cam);
        const portalStagePt = projectThroughStageCamera(180, portalWorldY, cam);

        const yawDeg = Math.sin(emergeP * Math.PI) * 16 + Math.sin(t * 2.4) * 8;
        const pose = solveKuroPose({
          t,
          action: t >= 24.55 ? "wave_celebrate" : "squeeze_pop",
          localP: emergeP,
          yawDeg,
          expression: t >= 24.55 ? "starry" : "excited",
        });

        return {
          visible: kuroPovScale > 0.04,
          screenX: pt.x,
          screenY: pt.y,
          boxSize: BASE_3D_BOX_AT_SCALE_1 * kuroPovScale * povZoom * cam.scale,
          rotDeg: cam.rotDeg + railSway * 0.45,
          opacity: clamp(rangeProgress(t, 23.35, 23.52), 0, 1),
          pose,
          finishMode: "plush",
          cssFilter: "none",
          clipBottomStageY: t < 24.65 ? portalStagePt.y : null,
          sceneTag: "train-pov-emerge",
        };
      }

      // Beat b3 (25.0–26.0s): Half-body surprised student -> Kuro launches off right edge
      if (t >= 25.0 && t < 26.0) {
        const railClack = Math.sin(t * 6.2) * 0.85;
        const stuX = 186;
        const stuFeetY = TRAIN_DEPTH_LANES.studentDoorFeetY;
        const phoneStageX = stuX - 9.5;
        const phoneStageY = stuFeetY - 150;

        const flyCamP = easeInOutCubic(rangeProgress(t, 25.15, 25.95));
        const zoom = 2.36;
        const focusX = 186 + flyCamP * 12;
        const focusY = 194;

        const flyRawP = rangeProgress(t, 25.0, 25.92);
        const flyP = easeInOutCubic(flyRawP);
        const kuroScale = lerp(0.24, 0.22, flyP);
        const kuroX = lerp(phoneStageX + 2, 316, flyP);
        const kuroY =
          lerp(phoneStageY - 10, phoneStageY - 46, flyP) -
          Math.sin(flyP * Math.PI) * 18;

        const wx = 180 + (kuroX - focusX) * zoom;
        const wy = 320 + (kuroY + railClack - focusY) * zoom;
        const pt = projectThroughStageCamera(wx, wy, cam);

        const pose = solveKuroPose({
          t,
          action: "launch_burst",
          localP: flyP,
          yawDeg: lerp(12, 54, flyP),
          expression: "excited",
        });

        return {
          visible: true,
          screenX: pt.x,
          screenY: pt.y,
          boxSize: BASE_3D_BOX_AT_SCALE_1 * kuroScale * zoom * cam.scale,
          rotDeg: cam.rotDeg,
          opacity: 1,
          pose,
          finishMode: "plush",
          cssFilter: "none",
          clipBottomStageY: null,
          sceneTag: "train-flyoff",
        };
      }

      // Return Beat d1 (80.5–83.5s): Waving 3D Kuro inside the Return POV phone screen!
      if (t >= 80.5 && t < 83.5) {
        const railClack = Math.sin(t * 6.2) * 0.85;
        const railSway = Math.sin(t * 2.15) * 2.2;
        const handSwayX = Math.sin(t * 2.3) * 3.8;
        const handSwayY = Math.cos(t * 4.6) * 2.0 + railClack * 1.1;

        const localX = 180;
        const localY = 270;
        const rotRad = ((railSway * 0.45) * Math.PI) / 180;
        const cosR = Math.cos(rotRad);
        const sinR = Math.sin(rotRad);
        const wx = 180 + (localX - 180) * cosR - (localY - 320) * sinR + handSwayX;
        const wy = 320 + (localX - 180) * sinR + (localY - 320) * cosR + handSwayY;
        const pt = projectThroughStageCamera(wx, wy, cam);

        const pose = solveKuroPose({
          t,
          action: "wave_celebrate",
          yawDeg: Math.sin(t * 2.2) * 18,
          expression: "starry",
        });

        return {
          visible: true,
          screenX: pt.x,
          screenY: pt.y,
          boxSize: BASE_3D_BOX_AT_SCALE_1 * 0.34 * cam.scale,
          rotDeg: cam.rotDeg + railSway * 0.45,
          opacity: 1,
          pose,
          finishMode: "plush",
          cssFilter: "none",
          clipBottomStageY: null,
          sceneTag: "train-return-pov",
        };
      }

      return hiddenKuroState("train-hidden");
    }

    // 3. TRAIN AISLE CHASE (b4–b5: 26.0–34.0s)
    case "aisle": {
      const chase = computeChaseCamera(t);
      if (chase.kuroOpacity <= 0.02) return hiddenKuroState("aisle-offscreen");
      const dir = chase.director;

      const wx = 180 + (chase.kuroScreenX + chase.shakeX - dir.focusX) * dir.zoom;
      const wy = 320 + (chase.kuroScreenY + chase.shakeY - dir.focusY) * dir.zoom;
      const pt = projectThroughStageCamera(wx, wy, cam);

      const choreo = computeAisleKuroChoreography(t);
      const pose = solveKuroPose({
        t,
        action: choreo.action,
        localP: choreo.localP,
        yawDeg: choreo.yawDeg,
        pitchDeg: choreo.pitchDeg,
        rollDeg: choreo.rollDeg,
        expression: choreo.expression,
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * 0.58 * dir.zoom * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: chase.kuroOpacity,
        pose,
        finishMode: "plush",
        cssFilter: "none",
        clipBottomStageY: null,
        sceneTag: "aisle",
      };
    }

    // 4. RISOGRAPH NEIGHBORHOOD HOP (c1: 34.0–40.5s) — hops across walkers then flies cleanly OFF RIGHT!
    case "neighborhood": {
      const hood = computeNeighborhoodKuroState(t);
      const pt = projectThroughStageCamera(hood.kuroX, hood.kuroY, cam);
      if (pt.x > 416) return hiddenKuroState("neighborhood-exited");
      const pose = solveKuroPose({
        t,
        action: t >= 38.68 ? "launch_burst" : "hop_bounce",
        localP: hood.segFrac,
        yawDeg: hood.yawDeg,
        expression: t >= 38.68 ? "excited" : "happy",
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * hood.kuroScale * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: 1,
        pose,
        finishMode: "plush",
        cssFilter: "contrast(1.06) saturate(1.12) sepia(0.08)",
        clipBottomStageY: null,
        sceneTag: "neighborhood",
      };
    }

    // 5. CLASSROOM PODIUM PERCH & 3D CEILING LIFT-OFF (c2–c2b: 40.5–48.0s)
    case "classroom": {
      const cls = computeClassroomKuroState(t);
      const pt = projectThroughStageCamera(cls.kuroPt.x, cls.kuroPt.y, cam);
      const crownClipPt = projectThroughStageCamera(180, cls.podiumCrownClipY, cam);
      const pose = solveKuroPose({
        t,
        action: cls.action,
        localP: cls.ceilingCueP,
        yawDeg: cls.yawDeg,
        pitchDeg: cls.pitchDeg,
        expression: cls.expression,
      });

      return {
        visible: pt.y > -64,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * cls.kuroScale * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: 1,
        pose,
        finishMode: "plush",
        cssFilter: "none",
        clipBottomStageY: cls.ceilingCueP < 0.16 ? crownClipPt.y : null,
        sceneTag: "classroom",
      };
    }

    // 6. PIXEL-ART DEEP SPACE COSMIC HOVER (c3: 48.0–55.5s) — quantized 9 FPS world-space panY + planet zoom!
    case "space": {
      const qt = quantizePixelArtFrameIndex(t) / PIXEL_ART_FPS;
      const sp = computeSpaceKuroState(qt);
      // Apply BOTH vertical pan-up (`-panY`) AND golden planet zoom around (274, 132)
      // so Kuro lives genuinely in Space WORLD SPACE (never stuck to screen space!).
      const pannedX = sp.kuroX;
      const pannedY = sp.kuroY - sp.panY;
      const wx = PLANET_MATCH_X + (pannedX - PLANET_MATCH_X) * sp.camScale;
      const wy = PLANET_MATCH_Y + (pannedY - PLANET_MATCH_Y) * sp.camScale;
      const pt = projectThroughStageCamera(wx, wy, cam);
      if (pt.x < -76 || pt.x > 436 || pt.y < -76 || pt.y > 716) {
        return hiddenKuroState("space-offscreen");
      }

      const pose = solveKuroPose({
        t: qt,
        action: sp.action,
        localP: sp.kuroAimPlanetP,
        yawDeg: sp.yawDeg,
        pitchDeg: sp.pitchDeg,
        rollDeg: sp.rollDeg,
        expression: sp.expression,
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * 0.74 * sp.camScale * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: 1,
        pose,
        finishMode: "studio",
        cssFilter:
          "contrast(1.16) saturate(1.18) drop-shadow(0 0 2px #111014)",
        clipBottomStageY: null,
        sceneTag: "space",
      };
    }

    // 7. CLAYMATION FOREST CLEARING GLIDE (c4: 55.5–64.5s) — already hovering in center sky!
    case "forest": {
      const f = computeForestKuroState(t);
      const pt = projectThroughStageCamera(f.kx, f.ky, cam);
      const pose = solveKuroPose({
        t,
        action: "idle_hover",
        yawDeg: f.yawDeg,
        pitchDeg: f.pitchDeg,
        rollDeg: f.rollDeg,
        expression: "happy",
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * 0.74 * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: 1,
        pose,
        finishMode: "plush",
        cssFilter: "saturate(1.05) contrast(1.03) sepia(0.06)",
        clipBottomStageY: null,
        sceneTag: "forest",
      };
    }

    // 8. SKETCHBOOK LIVE VISUALS CONDUCTOR (c5: 64.5–73.0s) — exits cleanly OFF RIGHT before 73.0s!
    case "sketchbook": {
      const sk = computeSketchbookKuroState(t);
      const pt = projectThroughStageCamera(sk.kx, sk.ky, cam);
      if (t >= 72.88 || pt.x > 416) {
        return hiddenKuroState("sketchbook-exited");
      }
      const pose = solveKuroPose({
        t,
        action: sk.exitRightP > 0.15 ? "launch_burst" : "conduct_music",
        yawDeg: sk.yawDeg,
        pitchDeg: sk.pitchDeg,
        rollDeg: sk.rollDeg,
        expression: t >= 66.8 ? "starry" : "happy",
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * 0.44 * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: 1,
        pose,
        finishMode: "plush",
        cssFilter: "sepia(0.14) contrast(1.08) brightness(1.03)",
        clipBottomStageY: null,
        sceneTag: "sketchbook",
      };
    }

    // 9. 1950s MONOCHROME NOIR BROADCAST STUDIO (c6: 73.0–80.5s)
    case "noir": {
      const nr = computeNoirKuroState(t);
      if (!nr.visible) return hiddenKuroState("noir-pre-entry");
      const pt = projectThroughStageCamera(nr.kuroX, nr.kuroY, cam);
      const pose = solveKuroPose({
        t,
        action: nr.action,
        localP: nr.kuroDiveP,
        yawDeg: nr.yawDeg,
        pitchDeg: nr.pitchDeg,
        rollDeg: nr.rollDeg,
        expression: nr.expression,
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize: BASE_3D_BOX_AT_SCALE_1 * 0.44 * cam.scale,
        rotDeg: cam.rotDeg,
        opacity: 1,
        pose,
        finishMode: "studio",
        cssFilter: "grayscale(0.92) contrast(1.22) brightness(0.98)",
        clipBottomStageY: null,
        sceneTag: "noir",
      };
    }

    // 10. FINALE BRAND LOCKUP HERO SWOOP & SETTLE (d3: 88.50–93.0s)
    case "lockup": {
      if (t < 88.5) return hiddenKuroState("lockup-pre");
      const swoopRaw = rangeProgress(t, 88.5, 89.38);
      const swoop = smoothstep(swoopRaw);
      const inv = 1 - swoop;
      const worldX =
        inv * inv * 316 + 2 * inv * swoop * 236 + swoop * swoop * 180;
      const worldY =
        inv * inv * 124 + 2 * inv * swoop * 166 + swoop * swoop * 228;
      const actorScale = 0.86 + swoop * 0.48;

      const pt = projectThroughStageCamera(worldX, worldY, cam);
      const boxSize = 196 * actorScale * cam.scale;

      const celebrateBlend = smoothstep(rangeProgress(t, 89.05, 89.65));
      const swoopYaw = lerp(-40, 0, swoop);
      const celebYaw = Math.sin(t * 2.3) * 20;
      const yawDeg = lerp(swoopYaw, celebYaw, celebrateBlend);

      const pose = solveKuroPose({
        t,
        action: swoopRaw < 0.96 ? "swoop_hero" : "wave_celebrate",
        localP: swoopRaw,
        yawDeg,
        expression: "starry",
      });

      return {
        visible: true,
        screenX: pt.x,
        screenY: pt.y,
        boxSize,
        rotDeg: cam.rotDeg,
        opacity: clamp(swoop * 1.45, 0, 1),
        pose,
        finishMode: "plush",
        cssFilter: "none",
        clipBottomStageY: null,
        sceneTag: "lockup",
      };
    }

    default:
      return hiddenKuroState("none");
  }
}

/**
 * Master 3D Kuro Showcase Director across the ENTIRE 83-second video.
 * Handles steady beats, continuous Clay Forest -> Sketchbook glide, AND smooth
 * departing/arriving 3D cross-fades across all wipes so 2D SVG Kuro NEVER blinks in!
 */
export function resolveShowcase3DKuro(
  frame: ResolvedShowcaseFrame,
  cam: StageCameraState,
  enabled: boolean,
  reducedMotion: boolean,
  prevCam?: StageCameraState
): Showcase3DKuroState {
  if (!enabled || reducedMotion) {
    return hiddenKuroState("disabled");
  }

  const nextState = resolveSingleScene3DKuro(frame.beat.scene, frame.t, cam);

  if (!frame.isTransitioning || !frame.prevBeat || !frame.transitionIn) {
    return nextState;
  }

  const p = smoothstep(frame.transitionProgress);

  // Special continuous morph for Clay Forest -> Sketchbook top-to-bottom pencil draw (`pagePullback`):
  // 3D Kuro glides smoothly from his live Clay Forest clearing arc down into the Sketchbook conducting pocket!
  if (
    frame.transitionIn === "pagePullback" &&
    frame.prevBeat.scene === "forest" &&
    frame.beat.scene === "sketchbook"
  ) {
    const forestState = resolveSingleScene3DKuro(
      "forest",
      frame.t,
      prevCam ?? cam
    );
    if (forestState.visible && nextState.visible) {
      const yawDeg = lerpAngleDeg(forestState.pose.yawDeg, nextState.pose.yawDeg, p);
      const pitchDeg = lerp(forestState.pose.pitchDeg, nextState.pose.pitchDeg, p);
      const rollDeg = lerp(forestState.pose.rollDeg, nextState.pose.rollDeg, p);
      const blendedPose = solveKuroPose({
        t: frame.t,
        action: p < 0.5 ? "idle_hover" : "conduct_music",
        yawDeg,
        pitchDeg,
        rollDeg,
        expression: "happy",
      });

      return {
        visible: true,
        screenX: lerp(forestState.screenX, nextState.screenX, p),
        screenY: lerp(forestState.screenY, nextState.screenY, p),
        boxSize: lerp(forestState.boxSize, nextState.boxSize, p),
        rotDeg: lerp(forestState.rotDeg, nextState.rotDeg, p),
        opacity: 1,
        pose: blendedPose,
        finishMode: "plush",
        cssFilter: p < 0.5 ? forestState.cssFilter : nextState.cssFilter,
        clipBottomStageY: null,
        sceneTag: "forest-to-sketchbook",
      };
    }
  }

  // Same-scene beat transition (e.g., studio a3->a4, aisle b4->b5, classroom c2->c2b, train b2->b3):
  // Keep 3D Kuro 100% continuous with zero fade blink!
  if (frame.prevBeat.scene === frame.beat.scene) {
    return nextState;
  }

  // Studio -> Train smooth fade-in ("flicker", 15.0–16.0s): Studio already faded cleanly to black at 15.0s,
  // so NEVER ghost the departing Studio 3D Kuro on top of the train student!
  if (frame.transitionIn === "flicker") {
    return hiddenKuroState("flicker-no-ghost");
  }

  // Classroom -> Pixel Space 3D Ceiling Opener ("windowZoom", 48.0–49.6s):
  // Kuro rockets continuously straight UP and OFF THE TOP of the screen (NEVER fading out in the center!)
  if (frame.transitionIn === "windowZoom") {
    const oc = resolveCeilingOpenerCamera(frame.t);
    const act = computeCeilingActorsState(frame.t, oc);
    if (act.kuroExitedTop || !act.kuroProjected) {
      return hiddenKuroState("windowZoom-exited-top");
    }
    const pose = solveKuroPose({
      t: frame.t,
      action: "launch_burst",
      localP: clamp(rangeProgress(frame.t, 47.6, 48.7), 0, 1),
      yawDeg: -10 + Math.sin(frame.t * 2.2) * 8,
      pitchDeg: -26,
      rollDeg: oc.rollDeg,
      expression: "starry",
    });
    const boxSize = clamp(
      BASE_3D_BOX_AT_SCALE_1 * 0.48 * (act.kuroProjected.pxPerMeter / 88),
      46,
      118
    );
    return {
      visible: true,
      screenX: act.kuroProjected.x,
      screenY: act.kuroProjected.y,
      boxSize,
      rotDeg: oc.rollDeg,
      opacity: 1,
      pose,
      finishMode: "plush",
      cssFilter: "none",
      clipBottomStageY: null,
      sceneTag: "windowZoom-ascend-top",
    };
  }

  // Space -> Clay Forest Moon Match Cut ("claySquish", 55.5–56.5s):
  // - First half (p < 0.48): project Space world-space Kuro through the exact planet zoom-in (`prevZoom`),
  //   so Kuro naturally glides out of the left edge of the frame (never stuck to screen space!).
  // - Second half (p >= 0.48): project Forest Kuro through the EXACT moon zoom-out (`nextZoom`) at
  //   opacity = 1 (ZERO fade-in! Kuro is already in position and enters smoothly as the camera pulls back!).
  if (frame.transitionIn === "claySquish") {
    const tp = frame.transitionProgress;
    if (tp < 0.48) {
      const prevEndT = Math.max(frame.prevBeat.start, frame.prevBeat.end - 0.01);
      const spState = resolveSingleScene3DKuro("space", prevEndT, prevCam ?? cam);
      if (!spState.visible) return hiddenKuroState("claySquish-space-off");
      const zoomInP = smoothstep(rangeProgress(tp, 0.0, 0.42));
      const prevZoom = lerp(1.0, 5.4, zoomInP);
      const sx = PLANET_MATCH_X + (spState.screenX - PLANET_MATCH_X) * prevZoom;
      const sy = PLANET_MATCH_Y + (spState.screenY - PLANET_MATCH_Y) * prevZoom;
      const bs = spState.boxSize * prevZoom;
      if (sx < -bs || sx > 360 + bs || sy < -bs || sy > 640 + bs) {
        return hiddenKuroState("claySquish-space-glided-off");
      }
      return {
        ...spState,
        screenX: sx,
        screenY: sy,
        boxSize: bs,
        opacity: 1,
        sceneTag: "space",
      };
    }

    const pullOutP = smoothstep(rangeProgress(tp, 0.4, 1.0));
    const nextZoom = lerp(9.2, 1.0, pullOutP);
    const sx = PLANET_MATCH_X + (nextState.screenX - PLANET_MATCH_X) * nextZoom;
    const sy = PLANET_MATCH_Y + (nextState.screenY - PLANET_MATCH_Y) * nextZoom;
    const bs = nextState.boxSize * nextZoom;
    if (sx < -bs || sx > 360 + bs || sy < -bs || sy > 640 + bs) {
      return hiddenKuroState("claySquish-forest-pre-entry");
    }
    return {
      ...nextState,
      visible: true,
      screenX: sx,
      screenY: sy,
      boxSize: bs,
      opacity: 1,
      sceneTag: "forest",
    };
  }

  // Sketchbook -> Noir CRT Switch-On ("inkToRain", 73.0–74.0s):
  // Sketchbook Kuro already flew off RIGHT before 73.0s, and Noir Kuro enters from LEFT right at 74.0s!
  if (frame.transitionIn === "inkToRain") {
    return hiddenKuroState("inkToRain-offscreen");
  }

  // Cross-scene wipe/zoom/match-cut transitions:
  // First half: smoothly fade out the departing scene's 3D Kuro (ZERO blink to SVG!).
  // Second half: smoothly fade in the arriving scene's 3D Kuro!
  const isHaloShrink = frame.transitionIn === "haloShrink";
  const departCutoff = isHaloShrink ? 0.22 : 0.46;
  if (frame.transitionProgress < departCutoff) {
    const prevEndT = Math.max(frame.prevBeat.start, frame.prevBeat.end - 0.01);
    const prevState = resolveSingleScene3DKuro(
      frame.prevBeat.scene,
      prevEndT,
      prevCam ?? cam
    );
    const departOpacity = 1 - smoothstep(rangeProgress(frame.transitionProgress, 0.04, departCutoff - 0.02));
    if (prevState.visible && departOpacity > 0.01) {
      return {
        ...prevState,
        opacity: prevState.opacity * departOpacity,
        sceneTag: `${frame.prevBeat.scene}-depart`,
      };
    }
    return hiddenKuroState(`${frame.prevBeat.scene}-depart-done`);
  }

  // For haloShrink (73–76s): p=0.22..0.72 is the black CRT phosphor collapse & tiny golden dot;
  // only fade in Return POV 3D Kuro once the expanding golden ring actually opens the phone screen (p >= 0.74)!
  const revealOpacity = isHaloShrink
    ? smoothstep(rangeProgress(frame.transitionProgress, 0.74, 0.92))
    : smoothstep(rangeProgress(frame.transitionProgress, 0.48, 0.94));
  if (!nextState.visible || revealOpacity <= 0.01) {
    return hiddenKuroState(`${frame.beat.scene}-transition-wait`);
  }

  return {
    ...nextState,
    opacity: nextState.opacity * revealOpacity,
  };
}
