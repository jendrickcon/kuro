import {
  clamp,
  computeSpeakerSmoothWeight,
  lerp,
  smoothstep,
  type ShowcaseActorKey,
} from "./meet-kuro-showcase";

export type RigActorKey = Exclude<ShowcaseActorKey, "kuro">;

export type RigView = "front" | "side" | "threeQuarter";

export type CharacterAction =
  | "stand_idle"
  | "stand_phone_both"
  | "stand_phone_flicker"
  | "stand_phone_pole"
  | "stand_phone_react"
  | "sit_bench"
  | "tumble_land"
  | "run_chase"
  | "walk_stroll"
  | "point_explain"
  | "enter_wave"
  | "zero_g_float"
  | "clay_hop"
  | "bunny_surprise"
  | "sketch_draw"
  | "noir_brace";

export type CharacterExpression =
  | "calm"
  | "happy"
  | "talk"
  | "surprised"
  | "focused"
  | "curious";

export interface LimbJoint {
  /** Rotation at shoulder/hip in degrees (SVG clockwise positive, limb drawn pointing down +Y, +X forward) */
  upperDeg: number;
  /** Nested rotation at elbow/knee in degrees relative to upper segment */
  lowerDeg: number;
  /** Optional ankle/foot counter-rotation in degrees so sole stays flat during stance */
  footDeg?: number;
}

export interface CharacterProportions {
  /** Leg segment length multiplier (keeps feet anchored at y=0 via hipAnchorY) */
  legScale: number;
  /** Torso height in local rig units */
  torsoLen: number;
  /** Half-shoulder width in local rig units */
  shoulderHalfW: number;
  /** Half-waist width in local rig units */
  waistHalfW: number;
  /** Head vertical radius in local rig units */
  headRy: number;
  /** Head horizontal radius in local rig units */
  headRx: number;
  /** Arm segment length multiplier */
  armScale: number;
  /** Approximate visual height in heads for style bible consistency */
  headsTall: number;
}

export interface CharacterGaitProfile {
  /** Personality descriptor */
  label: string;
  /** Walk stride multiplier (1.0 = canonical 20.0 units) */
  walkStrideMult: number;
  /** Run stride multiplier (1.0 = canonical 33.0 units) */
  runStrideMult: number;
  /** Walk pelvis dip fraction of leg length (kept strictly within 0.02..0.04) */
  walkDipFrac: number;
  /** Run pelvis dip fraction of leg length (kept strictly within 0.06..0.10) */
  runDipFrac: number;
  /** Walk foot lift multiplier */
  walkLiftMult: number;
  /** Arm swing amplitude multiplier */
  armSwingMult: number;
  /** Torso forward lean offset in degrees */
  torsoLeanDeg: number;
  /** Pelvis lateral sway / roll amplitude */
  pelvisSwayAmp: number;
  /** Head bob / tilt offset in degrees (positive = head angled slightly down) */
  headTiltOffsetDeg: number;
  /** Head bob amplitude */
  headBobAmp: number;
  /** Foot roll / toe-off expressiveness multiplier */
  footRollMult: number;
  /** Default walk cadence in steps/sec (target ~1.9 steps/s) */
  defaultWalkStepsPerSec: number;
  /** Default run cadence in steps/sec (target ~2.8 steps/s) */
  defaultRunStepsPerSec: number;
}

export interface CharacterPose {
  /** Root vertical displacement in local rig units (negative = airborne lift, positive = dip down) */
  hipY: number;
  /** Root horizontal sway in local rig units */
  hipX: number;
  /** Whole-body pitch rotation (e.g., tumbling or zero-G floating) */
  rootRotDeg: number;
  /** Torso forward/back lean in degrees */
  torsoDeg: number;
  /** Subtle horizontal shoulder counter-twist shift in local rig units */
  torsoTwistX: number;
  /** Head tilt relative to torso in degrees */
  headDeg: number;
  /** Volume-preserving squash & stretch horizontal scale */
  scaleX: number;
  /** Volume-preserving squash & stretch vertical scale */
  scaleY: number;
  /** Subtle breathing chest pulse */
  breathScale: number;
  leftLeg: LimbJoint;
  rightLeg: LimbJoint;
  leftArm: LimbJoint;
  rightArm: LimbJoint;
  /** Lagged secondary animation angles (2–4 frame overlap ~0.08–0.13s) */
  hairLagDeg: number;
  scarfLagDeg: number;
  coatSwayDeg: number;
  badgeLagDeg: number;
  tailWagDeg: number;
  earTwitchDeg: number;
  /** Phone tilt angle during b3 flicker tip-and-catch */
  phoneTipDeg: number;
  /** Phone vertical pop offset during b3 tip-and-catch */
  phonePopY: number;
  /** Facial expression */
  expression: CharacterExpression;
  /** Ground contact shadow scale (0 when floating in zero-G) */
  shadowScale: number;
}

export interface SolvePoseInput {
  action: CharacterAction;
  /** Master time in seconds */
  t: number;
  /** Character key for distinct proportions & unique gait personality */
  actorKey?: RigActorKey;
  /** Phase offset (radians) so groups don't move identically */
  phase?: number;
  /** Local normalized progress (0..1) inside action beat */
  localP?: number;
  /** True when this character is currently speaking */
  isSpeaking?: boolean;
  /** World ground speed in px/s for foot-locked walk/run cycles */
  groundSpeed?: number;
  /** Monotonic traveled world distance (px) for zero-spin foot-locked stride */
  worldDistancePx?: number;
  /** Character render scale so planted foot world velocity matches groundSpeed exactly */
  actorScale?: number;
  /** Optional explicit normalized gait cycle phase (0..1) for Richard Williams pose freeze frames */
  cyclePhaseOverride?: number;
  /** Optional explicit head turn angle in degrees (e.g. reacting commuters watching chase) */
  headTurnDeg?: number;
}

/**
 * Resolves the anatomically consistent camera view for an action so torso/head view
 * ALWAYS matches leg/arm/shoe view (never mixing front torso with side striding legs!).
 */
export function getDefaultRigView(action: CharacterAction, localP = 0): RigView {
  if (action === "run_chase" || action === "walk_stroll" || action === "tumble_land") {
    return "side";
  }
  if (action === "enter_wave") {
    if (localP < 0.56) return "side";
    if (localP < 0.7) return "threeQuarter";
    return "front";
  }
  return "front";
}

/**
 * Canonical two-bone leg segment lengths in local rig units (sum = 44.0).
 * Standing hip height sits at 99.97% of full leg length so standing knees lock straight
 * at ~2.5° (never 0° hyperextended, never crouched!) while supporting natural wide strides.
 */
export const LEG_UPPER_LEN = 22.0;
export const LEG_LOWER_LEN = 22.0;
export const FULL_LEG_LEN = LEG_UPPER_LEN + LEG_LOWER_LEN; // 44.0
export const MIN_KNEE_DEG = 2.5;
export const STANDING_LEG_LEN = Number(
  (FULL_LEG_LEN * Math.cos(((MIN_KNEE_DEG * 0.5) * Math.PI) / 180)).toFixed(4)
); // 43.9895 => exact 2.5° soft-locked straight standing knee
export const FOOT_SOLE_HEIGHT = 3.5;
export const STANCE_RATIO = 0.6;
export const RUN_STANCE_RATIO = 0.42;
export const OVERLAP_LAG_SEC = 0.1; // ~3 frames at 30fps overlapping follow-through

/**
 * Single Master Scale Table for the entire Meet Kuro showcase (1.7m adult = 1.0 H).
 * Every doorway, train bay, phone, walk step, and run step obeys these exact ratios.
 */
export const WORLD_SCALE_TABLE = {
  adultHeightM: 1.7,
  canonicalRigHeightUnits: 100, // Maya ~100 local units; Student ~107 local units
  subwayDoorWidthH: 0.76, // ~1.3m wide (76 rig units)
  subwayDoorHeightH: 1.15, // ~1.95m high (115 rig units)
  doorSpacingH: 3.0, // ~4.8–5.1m center to center
  seatBayWidthH: 1.8, // ~3.0m between doors
  phoneHeightH: 0.09, // ~15cm tall (0.09 of character height)
  studentDoorHeightRatio: 0.87, // Student reaches ~87% of door height
  walkStepH: 0.4, // ~0.7m
  walkStepsPerSec: 1.9, // ~1.3 m/s
  runStepH: 0.8, // ~1.2–1.5m
  runStepsPerSec: 2.8, // ~3.6 m/s
} as const;

/** Distinct character silhouettes & heights (Reference Board + Train Doorway Reference) */
export const CHARACTER_PROPORTIONS: Record<RigActorKey, CharacterProportions> = {
  stu: {
    legScale: 1.06,
    torsoLen: 32.5,
    shoulderHalfW: 13.8,
    waistHalfW: 11.4,
    headRx: 11.2,
    headRy: 10.6,
    armScale: 1.05,
    headsTall: 6.7,
  },
  leo: {
    legScale: 1.03,
    torsoLen: 31.2,
    shoulderHalfW: 15.6,
    waistHalfW: 12.8,
    headRx: 11.5,
    headRy: 11.0,
    armScale: 1.04,
    headsTall: 6.3,
  },
  maya: {
    legScale: 1.0,
    torsoLen: 29.4,
    shoulderHalfW: 13.0,
    waistHalfW: 11.0,
    headRx: 11.4,
    headRy: 11.0,
    armScale: 1.0,
    headsTall: 6.0,
  },
  sam: {
    legScale: 0.94,
    torsoLen: 27.6,
    shoulderHalfW: 12.2,
    waistHalfW: 11.4,
    headRx: 11.6,
    headRy: 11.2,
    armScale: 0.95,
    headsTall: 5.7,
  },
};

/**
 * Distinct per-character walk/run gait profiles:
 * - Maya: brisk & bouncy (crisp vertical pop, lively arm pump)
 * - Leo: loose & loping (longer stride, wider swinging arms, relaxed lean)
 * - Sam: upright & energetic (tall spine, quick compact cadence)
 * - Student: tired relaxed shuffle (shorter lower-lift stride, slight downward head tilt)
 */
export const CHARACTER_GAIT_PROFILES: Record<RigActorKey, CharacterGaitProfile> = {
  maya: {
    label: "Brisk & bouncy",
    walkStrideMult: 1.0,
    runStrideMult: 1.0,
    walkDipFrac: 0.036, // 3.6% pelvis dip (within 2-4%)
    runDipFrac: 0.068, // sleek natural athletic run dip
    walkLiftMult: 1.15,
    armSwingMult: 1.12,
    torsoLeanDeg: 3.4,
    pelvisSwayAmp: 1.1,
    headTiltOffsetDeg: -1.6,
    headBobAmp: 1.8,
    footRollMult: 1.15,
    defaultWalkStepsPerSec: 1.98,
    defaultRunStepsPerSec: 2.88,
  },
  leo: {
    label: "Loose & loping",
    walkStrideMult: 1.08,
    runStrideMult: 1.02,
    walkDipFrac: 0.038, // 3.8% dip (within 2-4%)
    runDipFrac: 0.072, // sleek natural athletic run dip
    walkLiftMult: 1.0,
    armSwingMult: 1.24, // wide loose loping arm swing
    torsoLeanDeg: 4.6,
    pelvisSwayAmp: 1.65,
    headTiltOffsetDeg: -0.8,
    headBobAmp: 1.5,
    footRollMult: 1.05,
    defaultWalkStepsPerSec: 1.82,
    defaultRunStepsPerSec: 2.72,
  },
  sam: {
    label: "Upright & energetic",
    walkStrideMult: 0.94,
    runStrideMult: 0.96,
    walkDipFrac: 0.028, // 2.8% dip (within 2-4%)
    runDipFrac: 0.076, // 7.6% dip (within 6-10%)
    walkLiftMult: 1.18,
    armSwingMult: 1.06,
    torsoLeanDeg: 1.4, // crisp upright posture
    pelvisSwayAmp: 0.85,
    headTiltOffsetDeg: -2.2,
    headBobAmp: 2.0,
    footRollMult: 1.2,
    defaultWalkStepsPerSec: 2.04,
    defaultRunStepsPerSec: 2.92,
  },
  stu: {
    label: "Tired relaxed shuffle",
    walkStrideMult: 0.84,
    runStrideMult: 0.92,
    walkDipFrac: 0.024, // 2.4% gentle shuffle dip (within 2-4%)
    runDipFrac: 0.068, // 6.8% run dip (within 6-10%)
    walkLiftMult: 0.68, // low relaxed shuffle clearance
    armSwingMult: 0.68, // subdued arm swing
    torsoLeanDeg: 2.6,
    pelvisSwayAmp: 1.25,
    headTiltOffsetDeg: 5.5, // head angled slightly down
    headBobAmp: 0.95,
    footRollMult: 0.72,
    defaultWalkStepsPerSec: 1.72,
    defaultRunStepsPerSec: 2.58,
  },
};

/** Richard Williams — The Animator's Survival Kit canonical stride phase targets (0..1). */
export const CANONICAL_GAIT_POSES = {
  contact: 0.0,
  down: 0.15,
  passing: 0.35,
  up: 0.78,
} as const;

/**
 * Volume-preserving squash & stretch (scaleX * sqrt(scaleY) = 1).
 * Keeps character mass feeling solid and alive during landings, hops, and jolts.
 */
export function volumeStretch(scaleY: number): { scaleX: number; scaleY: number } {
  const clampedY = clamp(scaleY, 0.72, 1.32);
  return {
    scaleX: 1 / Math.sqrt(clampedY),
    scaleY: clampedY,
  };
}

/** Overshoot easing for crisp anticipation & settle. */
export function easeOutBack(u: number, overshoot = 1.70158): number {
  const x = clamp(u, 0, 1);
  const c1 = overshoot;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** Snappy cubic ease-out for bursts and impacts. */
export function easeOutCubic(u: number): number {
  const x = clamp(u, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

/** Anticipation + overshoot curve (dips negative for first ~22%, then drives smoothly to 1). */
export function easeAnticipateOut(u: number, dip = 0.14): number {
  const x = clamp(u, 0, 1);
  if (x < 0.24) {
    const a = x / 0.24;
    return -Math.sin(a * Math.PI) * dip;
  }
  const b = (x - 0.24) / 0.76;
  return easeOutBack(b, 1.25);
}

/** Returns scaled upper/lower leg lengths and standing hip length for a given character. */
export function getActorLegMetrics(actorKey: RigActorKey = "maya"): {
  l1: number;
  l2: number;
  fullLen: number;
  standingLen: number;
  hipAnchorY: number;
} {
  const s = CHARACTER_PROPORTIONS[actorKey].legScale;
  const l1 = LEG_UPPER_LEN * s;
  const l2 = LEG_LOWER_LEN * s;
  const fullLen = l1 + l2;
  const standingLen = STANDING_LEG_LEN * s;
  return {
    l1,
    l2,
    fullLen,
    standingLen,
    hipAnchorY: -(standingLen + FOOT_SOLE_HEIGHT),
  };
}

/**
 * Foot path generator for a single stride cycle (phase 0..1).
 * Returns foot offset from the hip (y down, +x forward):
 * - Stance (0..0.6): foot locked flat on floor, moving backward linearly at exact ground speed.
 * - Swing (0.6..1.0): foot lifts cleanly on a smooth sine arc and swings forward to next contact.
 */
export function footPath(
  phase: number,
  stride: number,
  lift: number,
  legLen: number,
  stanceRatio = STANCE_RATIO
): { x: number; y: number; inStance: boolean } {
  const p = ((phase % 1) + 1) % 1;
  if (p < stanceRatio) {
    const u = p / stanceRatio;
    return { x: stride * (0.5 - u), y: legLen, inStance: true };
  }
  const u = (p - stanceRatio) / (1 - stanceRatio);
  const e = u * u * (3 - 2 * u);
  return {
    x: stride * (-0.5 + e),
    y: legLen - Math.sin(u * Math.PI) * lift,
    inStance: false,
  };
}

/**
 * Athletic sprint foot trajectory (phase 0..1) for natural running:
 * - Stance (0..stanceRatio): exact linear ground lock at groundSpeed (zero foot sliding!)
 * - Early swing (u 0..0.38): crisp rear heel kick-up tucked behind hip (folds knee back naturally!)
 * - Mid swing (u 0.38..0.82): sleek forward knee drive (no marching high-knees!)
 * - Late swing (u 0.82..1.0): slight forward reach & downward paw-back onto floor strike
 */
export function runFootPath(
  phase: number,
  stride: number,
  lift: number,
  legLen: number,
  stanceRatio = RUN_STANCE_RATIO
): { x: number; y: number; inStance: boolean } {
  const p = ((phase % 1) + 1) % 1;
  if (p < stanceRatio) {
    const u = p / stanceRatio;
    return { x: stride * (0.5 - u), y: legLen, inStance: true };
  }
  const u = (p - stanceRatio) / (1 - stanceRatio);
  const e = u * u * (3 - 2 * u);
  const sinPi = Math.sin(u * Math.PI);
  // Brief rear-kick pullback right after toe-off + subtle paw-back reach right before heel strike
  const rearPull = -0.14 * stride * sinPi * Math.pow(1 - u, 1.5);
  const pawReach = 0.08 * stride * sinPi * Math.pow(u, 2.2);
  // Asymmetric arc: high rear heel kick-up behind hip (~1.19*lift at u~0.35), sleeker forward drive (~0.75*lift at u~0.70)
  const liftOffset = 1.2 * lift * sinPi * (1.36 - 0.8 * u);
  return {
    x: stride * (-0.5 + e) + rearPull + pawReach,
    y: legLen - liftOffset,
    inStance: false,
  };
}

/**
 * Two-bone inverse kinematics for a 2D SVG leg (clockwise positive, limbs drawn pointing down +Y, +X forward).
 * Soft-locks maximum reach at a 2.5° knee bend (never 0° hyperextension, never crouched when standing).
 * Forward kinematics lands on (fx, fy) with < 0.001 error whenever inside reach,
 * and knee always bends anatomically forward (+X) with shin folding cleanly backward during swing.
 */
export function solveLeg(
  l1: number,
  l2: number,
  fx: number,
  fy: number
): { thigh: number; knee: number } {
  const maxReach = (l1 + l2) * Math.cos(((MIN_KNEE_DEG * 0.5) * Math.PI) / 180);
  const d = Math.min(Math.max(Math.hypot(fx, fy), 1e-3), maxReach);
  const phi = Math.atan2(-fx, fy);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const cosC = clamp((l2 * l2 + d * d - l1 * l1) / (2 * l2 * d), -1, 1);
  const a = Math.acos(cosA);
  const c = Math.acos(cosC);
  const thigh = phi - a;
  const shin = phi + c;
  return {
    thigh: (thigh * 180) / Math.PI,
    knee: ((shin - thigh) * 180) / Math.PI,
  };
}

/**
 * Forward kinematics helper matching SVG's clockwise-positive rotation on downward (+Y) limbs.
 * Used to verify exact foot placement & knee forward-bend geometry in tests.
 */
export function computeLegForwardKinematics(
  l1: number,
  l2: number,
  thighDeg: number,
  kneeDeg: number
): { kneeX: number; kneeY: number; footX: number; footY: number } {
  const tRad = (thighDeg * Math.PI) / 180;
  const sRad = ((thighDeg + kneeDeg) * Math.PI) / 180;
  const kneeX = -l1 * Math.sin(tRad);
  const kneeY = l1 * Math.cos(tRad);
  const footX = kneeX - l2 * Math.sin(sRad);
  const footY = kneeY + l2 * Math.cos(sRad);
  return { kneeX, kneeY, footX, footY };
}

/**
 * Computes exact stride cycles per second so the planted stance foot moves backward
 * at exactly `groundSpeed` world px/s (zero foot sliding!).
 */
export function computeGaitCyclesPerSec(
  groundSpeed: number,
  stride: number,
  actorScale = 1,
  stanceRatio = STANCE_RATIO
): number {
  const denom = Math.max(1e-3, stride * Math.max(0.1, actorScale));
  return (Math.max(0, groundSpeed) * stanceRatio) / denom;
}

/**
 * Computes canonical stride for a character & mode, respecting character scale & profile.
 */
export function getCharacterStride(
  mode: "run" | "walk",
  actorKey: RigActorKey = "maya"
): number {
  const profile = CHARACTER_GAIT_PROFILES[actorKey];
  const legScale = CHARACTER_PROPORTIONS[actorKey].legScale;
  return (mode === "run" ? 30.5 * profile.runStrideMult : 19.4 * profile.walkStrideMult) * legScale;
}

/**
 * Solves a full-body foot-locked IK gait (run or walk) with:
 * - Realistic 2-4% walk pelvis dip and sleek athletic run bounce
 * - Strictly monotonic stride phase when `worldDistancePx` is provided (zero acceleration spin!)
 * - Nearly straight support leg on the Passing pose (< 12° on walk)
 * - 2-4 frame (~0.1s) secondary follow-through on hair, straps, coat, and duck badge
 */
function solveFootLockedGait(params: {
  mode: "run" | "walk";
  actorKey: RigActorKey;
  t: number;
  phase: number;
  groundSpeed?: number;
  worldDistancePx?: number;
  actorScale: number;
  cyclePhaseOverride?: number;
  isSpeaking: boolean;
}): Partial<CharacterPose> {
  const isRun = params.mode === "run";
  const profile = CHARACTER_GAIT_PROFILES[params.actorKey];
  const metrics = getActorLegMetrics(params.actorKey);
  const legScale = CHARACTER_PROPORTIONS[params.actorKey].legScale;

  const stride = getCharacterStride(params.mode, params.actorKey);
  const stanceRatio = isRun ? RUN_STANCE_RATIO : STANCE_RATIO;
  const lift = (isRun ? 12.8 : 6.4 * profile.walkLiftMult) * legScale;
  const legLen = metrics.standingLen;

  // Constant natural cadence for secondary lag (never multiply absolute t by a time-varying speed!)
  const steadyCyclesPerSec =
    (isRun ? profile.defaultRunStepsPerSec : profile.defaultWalkStepsPerSec) * 0.5;
  const strideWorld = Math.max(12, (stride * Math.max(0.1, params.actorScale)) / stanceRatio);

  const rawPhase =
    params.cyclePhaseOverride !== undefined
      ? params.cyclePhaseOverride
      : params.worldDistancePx !== undefined
        ? params.worldDistancePx / strideWorld + params.phase / (Math.PI * 2)
        : params.t * steadyCyclesPerSec + params.phase / (Math.PI * 2);
  const cyclesPerSec = steadyCyclesPerSec;
  const basePhase = ((rawPhase % 1) + 1) % 1;
  const leftPhase = basePhase;
  const rightPhase = (basePhase + 0.5) % 1;

  // Pelvis vertical trajectory:
  // - Walk: 2%–4% peak dip at Down (0.15/0.65), rising cleanly to ~0.3% at Passing (0.35/0.85)
  // - Run: 6%–10% shock-absorbing dip during Stance (keeping ±0.5*stride 100% reachable with zero clipping!),
  //        followed by a TRUE springy AIRBORNE FLIGHT VAULT (-4.4% fullLen) during mid-flight (both feet off floor)!
  const peakDip = metrics.fullLen * (isRun ? profile.runDipFrac : profile.walkDipFrac);
  let hipY: number;
  let midDip: number;
  let bobAmp: number;
  if (isRun) {
    const halfCycle = (basePhase % 0.5) * 2; // 0..0.5 = stance, 0.5..1.0 = airborne flight
    const flightLift = -metrics.fullLen * 0.044;
    if (halfCycle <= 0.5) {
      const stanceU = halfCycle / 0.5;
      // Smoothly absorbs weight from contact (0.93*peakDip) -> mid-stance peakDip -> push-off (0.93*peakDip)
      hipY = peakDip * (0.93 + 0.07 * Math.sin(stanceU * Math.PI));
    } else {
      const flightU = (halfCycle - 0.5) / 0.5;
      // C1-smooth airborne spring arch peaking cleanly at mid-flight when both feet are off the ground
      const flightArch = 0.5 - 0.5 * Math.cos(flightU * Math.PI * 2);
      hipY = lerp(peakDip * 0.93, flightLift, flightArch);
    }
    midDip = (peakDip + flightLift) * 0.5;
    bobAmp = (peakDip - flightLift) * 0.5;
  } else {
    const minDip = metrics.fullLen * 0.003;
    const bobU = 0.5 + 0.5 * Math.cos(Math.PI * 4 * (basePhase - 0.095));
    hipY = lerp(minDip, peakDip, bobU);
    midDip = (peakDip + minDip) * 0.5;
    bobAmp = (peakDip - minDip) * 0.5;
  }
  const hipX = Math.sin(basePhase * Math.PI * 2) * profile.pelvisSwayAmp;

  // Foot targets in world-relative ground frame, compensated by hipY so stance foot stays locked at y=legLen!
  const leftTarget = isRun
    ? runFootPath(leftPhase, stride, lift, legLen, stanceRatio)
    : footPath(leftPhase, stride, lift, legLen, stanceRatio);
  const rightTarget = isRun
    ? runFootPath(rightPhase, stride, lift, legLen, stanceRatio)
    : footPath(rightPhase, stride, lift, legLen, stanceRatio);

  const leftIk = solveLeg(
    metrics.l1,
    metrics.l2,
    leftTarget.x,
    leftTarget.y - hipY
  );
  const rightIk = solveLeg(
    metrics.l1,
    metrics.l2,
    rightTarget.x,
    rightTarget.y - hipY
  );

  // Keep shoe sole flat during stance; express crisp toe-off plantarflexion & heel-strike prep during swing
  const solveFootDeg = (
    p: number,
    ik: { thigh: number; knee: number },
    inStance: boolean
  ): number => {
    const flatDeg = -(ik.thigh + ik.knee);
    if (inStance) return flatDeg;
    const swingU = (p - stanceRatio) / (1 - stanceRatio);
    if (isRun) {
      const toeOffPush = Math.sin(clamp(swingU / 0.42, 0, 1) * Math.PI) * 26;
      const strikePrep = -Math.sin(clamp((swingU - 0.45) / 0.55, 0, 1) * Math.PI) * 12;
      return flatDeg + (toeOffPush + strikePrep) * profile.footRollMult;
    }
    const swingTilt = Math.cos(swingU * Math.PI) * 11 * profile.footRollMult;
    return flatDeg + swingTilt;
  };

  const leftLeg: LimbJoint = {
    upperDeg: leftIk.thigh,
    lowerDeg: leftIk.knee,
    footDeg: solveFootDeg(leftPhase, leftIk, leftTarget.inStance),
  };
  const rightLeg: LimbJoint = {
    upperDeg: rightIk.thigh,
    lowerDeg: rightIk.knee,
    footDeg: solveFootDeg(rightPhase, rightIk, rightTarget.inStance),
  };

  // Arms swing opposite to their legs with 3-frame lagged elbow follow-through:
  // Running uses true athletic bent-elbow sprint pump (~-94° tucked forward near chest, ~-58° punching back past hip;
  // zero straight horizontal zombie arms!).
  const omega = basePhase * Math.PI * 2;
  const lagRad = OVERLAP_LAG_SEC * cyclesPerSec * Math.PI * 2;
  const armDriveL = Math.cos(omega + Math.PI);
  const armDriveR = Math.cos(omega);
  const armLagL = Math.cos(omega + Math.PI - Math.max(0.45, lagRad));
  const armLagR = Math.cos(omega - Math.max(0.45, lagRad));

  let leftArm: LimbJoint;
  let rightArm: LimbJoint;
  if (isRun) {
    const runArmScale = clamp(profile.armSwingMult, 0.8, 1.24);
    const runShoulderAmp = 34 * runArmScale; // ranges ~ -26° forward to +48° back!
    const runShoulderBias = 11;
    const runElbowBase = -76;
    const runElbowAmp = 18 * runArmScale; // -94° chest pump forward, -58° hip drive back!
    leftArm = {
      upperDeg: runShoulderBias - armDriveL * runShoulderAmp,
      lowerDeg: runElbowBase - armLagL * runElbowAmp,
    };
    rightArm = {
      upperDeg: runShoulderBias - armDriveR * runShoulderAmp,
      lowerDeg: runElbowBase - armLagR * runElbowAmp,
    };
  } else {
    const armAmp = 21 * profile.armSwingMult;
    const baseElbow = -16;
    const elbowFlexAmp = 12 * profile.armSwingMult;
    leftArm = {
      upperDeg: -armDriveL * armAmp,
      lowerDeg: baseElbow - Math.max(0, armLagL) * elbowFlexAmp,
    };
    rightArm = {
      upperDeg: -armDriveR * armAmp,
      lowerDeg: baseElbow - Math.max(0, armLagR) * elbowFlexAmp,
    };
  }

  // Forward torso lean + rhythmic drive + shoulder counter-twist + stabilized horizon-locked head
  const torsoDeg =
    (isRun ? 10.6 + profile.torsoLeanDeg * 0.25 : profile.torsoLeanDeg) +
    Math.sin(basePhase * Math.PI * 4) * (isRun ? 1.8 : 0.75);
  const torsoTwistX = Math.cos(omega) * (isRun ? 3.1 : 1.15) * profile.armSwingMult;
  const headDeg =
    (isRun ? -7.2 : profile.headTiltOffsetDeg) +
    Math.sin(basePhase * Math.PI * 4 - 0.5) * (isRun ? 1.8 : profile.headBobAmp);

  const vs = isRun
    ? volumeStretch(1 - ((hipY - midDip) / Math.max(0.2, bobAmp)) * 0.045)
    : { scaleX: 1, scaleY: 1 };

  const lag = Math.sin(omega - 0.78);
  const hairLagDeg = (isRun ? -20 : -4.5) + lag * (isRun ? 11 : 5);
  const scarfLagDeg = (isRun ? -28 : -7) + lag * (isRun ? 14 : 5.5);
  const coatSwayDeg = (isRun ? -16 : -3.5) + lag * (isRun ? 9 : 4);
  const badgeLagDeg = lag * (isRun ? 16 : 7);
  const shadowScale = clamp(
    1 + ((hipY - midDip) / Math.max(0.4, bobAmp)) * (isRun ? 0.16 : 0.05),
    0.72,
    1.1
  );

  return {
    hipY,
    hipX,
    torsoDeg,
    torsoTwistX,
    headDeg,
    scaleX: vs.scaleX,
    scaleY: vs.scaleY,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    hairLagDeg,
    scarfLagDeg,
    coatSwayDeg,
    badgeLagDeg,
    shadowScale,
    expression: params.isSpeaking ? "talk" : params.actorKey === "stu" ? "calm" : "happy",
  };
}

/**
 * Pure deterministic 2D skeletal pose solver driven solely by (action, actorKey, t, phase, localP).
 * Uses straight-leg soft-locked two-bone IK for standing and foot-locked unique gaits per character.
 */
export function solveCharacterPose({
  action,
  t,
  actorKey = "maya",
  phase = 0,
  localP = 0,
  isSpeaking = false,
  groundSpeed,
  worldDistancePx,
  actorScale = 1,
  cyclePhaseOverride,
  headTurnDeg,
}: SolvePoseInput): CharacterPose {
  const metrics = getActorLegMetrics(actorKey);
  const breath = Math.sin(t * 2.3 + phase);
  // Continuous 0..1 speaking envelope (smoothly ramps in/out around dialogue cues — zero 1-frame arm twitches!)
  const speakWeight = computeSpeakerSmoothWeight(t, actorKey);
  const speakGesture = speakWeight * Math.sin(t * 2.7 + phase);
  const speakGestureLag = speakWeight * Math.sin((t - 0.14) * 2.7 + phase);

  // Standing helper: keeps knees straight (2.5°–3.5° soft lock, zero crouch!)
  const solveStandingPair = (footLx: number, footRx: number, dy: number) => {
    const legL = solveLeg(metrics.l1, metrics.l2, footLx, metrics.standingLen - dy);
    const legR = solveLeg(metrics.l1, metrics.l2, footRx, metrics.standingLen - dy);
    return {
      leftLeg: {
        upperDeg: legL.thigh,
        lowerDeg: legL.knee,
        footDeg: -(legL.thigh + legL.knee),
      },
      rightLeg: {
        upperDeg: legR.thigh,
        lowerDeg: legR.knee,
        footDeg: -(legR.thigh + legR.knee),
      },
    };
  };

  let hipY = 0;
  let hipX = 0;
  let rootRotDeg = 0;
  let torsoDeg = 0;
  const torsoTwistX = 0;
  let headDeg = 0;
  let scaleX = 1;
  let scaleY = 1;
  const defaultLegs = solveStandingPair(0, 0, 0);
  let leftLeg: LimbJoint = defaultLegs.leftLeg;
  let rightLeg: LimbJoint = defaultLegs.rightLeg;
  let leftArm: LimbJoint = { upperDeg: 10, lowerDeg: -10 };
  let rightArm: LimbJoint = { upperDeg: -10, lowerDeg: -10 };
  let hairLagDeg = Math.sin((t - OVERLAP_LAG_SEC) * 2.1 + phase) * 3;
  let scarfLagDeg = Math.sin((t - OVERLAP_LAG_SEC) * 2.4 + phase) * 4;
  let coatSwayDeg = Math.sin((t - OVERLAP_LAG_SEC) * 2.0 + phase) * 3;
  let badgeLagDeg = Math.sin((t - OVERLAP_LAG_SEC) * 2.3 + phase) * 5;
  let tailWagDeg = Math.sin(t * 4.2 + phase) * 14;
  let earTwitchDeg = Math.sin(t * 3.1 + phase) * 4;
  let phoneTipDeg = 0;
  let phonePopY = 0;
  let expression: CharacterExpression = isSpeaking ? "talk" : "calm";
  let shadowScale = 1;

  // Inverted-pendulum vertical drop so both shoes stay 100% glued to the floor (0.00px horizontal & vertical slide!)
  // while thighs pivot naturally and hips/torso sway over the planted feet.
  const solvePinnedSway = (swayX: number, extraDy = 0) => {
    const r = metrics.standingLen;
    const clampedX = clamp(swayX, -r * 0.25, r * 0.25);
    const arcDrop = r - Math.sqrt(Math.max(1e-4, r * r - clampedX * clampedX));
    const dy = arcDrop + extraDy;
    const legs = solveStandingPair(-clampedX, -clampedX, dy);
    return { hipX: clampedX, hipY: dy, ...legs };
  };

  switch (action) {
    case "stand_idle": {
      // Straight standing knees (2.5°–3.2°), feet friction-pinned to floor while hips & torso sway gently
      const pinned = solvePinnedSway(Math.sin(t * 0.9 + phase) * 0.65);
      const beat = Math.sin(t * 2.0 + phase);
      const beatLag = Math.sin((t - OVERLAP_LAG_SEC) * 2.0 + phase);
      const speakArm = speakWeight * Math.sin(t * 2.6 + phase);
      const speakElbowLag = speakWeight * Math.sin((t - 0.15) * 2.6 + phase);
      const speakLift = speakWeight * (0.5 - 0.5 * Math.cos(t * 2.6 + phase));
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = Math.sin(t * 1.1 + phase) * 1.6 + speakArm * 1.2;
      headDeg = beatLag * 2.2 + speakWeight * Math.sin(t * 2.8 + phase) * 2.0;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      // Natural relaxed bent elbows curving INWARD toward waist/ribs with smooth shoulder-lead / forearm-follow cadence
      leftArm = {
        upperDeg: 22 + beat * 4.5 + speakArm * 8.5,
        lowerDeg: -48 - beatLag * 6.5 - speakLift * 10 - speakElbowLag * 4.5,
      };
      rightArm = {
        upperDeg: -22 - beat * 4.5 - speakArm * 9.0,
        lowerDeg: 48 + beatLag * 6.5 + speakLift * 10 + speakElbowLag * 4.5,
      };
      break;
    }

    case "stand_phone_both": {
      // Feet friction-pinned flat on metro floor (0.00px slide!); train sway travels cleanly through thighs -> hips -> torso -> head!
      const sway = Math.sin(t * 2.15 + phase);
      const swayLag = Math.sin((t - OVERLAP_LAG_SEC) * 2.15 + phase);
      const thumbScroll = Math.sin(t * 3.6) * 2.2;
      const pinned = solvePinnedSway(sway * 1.65);
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = sway * 2.1;
      headDeg = 4.5 + sway * 1.4;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      leftArm = { upperDeg: 26 + sway * 1.2, lowerDeg: -68 + thumbScroll * 0.4 };
      rightArm = { upperDeg: -26 + sway * 1.2, lowerDeg: 68 - thumbScroll };
      badgeLagDeg = swayLag * 9.5;
      coatSwayDeg = swayLag * 3.8;
      hairLagDeg = swayLag * 3.2;
      expression = "calm";
      break;
    }

    case "stand_phone_flicker": {
      // b3 (23–24s): 0.18s anticipation -> screen flares white, student flinches while feet stay planted,
      // phone tips forward in right hand and he catches it cleanly while his duck badge swings!
      const p = clamp(localP, 0, 1);
      const flinch =
        p < 0.18
          ? -Math.sin((p / 0.18) * Math.PI) * 0.22
          : Math.sin(clamp((p - 0.18) / 0.58, 0, 1) * Math.PI);
      const catchOvershoot = p > 0.5 ? Math.sin(clamp((p - 0.5) / 0.5, 0, 1) * Math.PI) : 0;

      const vs = volumeStretch(1 + flinch * 0.055 - catchOvershoot * 0.035);
      scaleX = vs.scaleX;
      scaleY = vs.scaleY;
      const pinned = solvePinnedSway(-flinch * 2.2, Math.max(0, catchOvershoot * 1.1));
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = -5.5 * flinch + catchOvershoot * 2.2;
      headDeg = -8.5 * flinch + catchOvershoot * 3.5;

      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;

      leftArm = {
        upperDeg: 28 + flinch * 10 - catchOvershoot * 4,
        lowerDeg: -66 + flinch * 12,
      };
      rightArm = {
        upperDeg: -28 - flinch * 14 + catchOvershoot * 5,
        lowerDeg: 66 - flinch * 16,
      };

      phoneTipDeg = flinch * 22 - catchOvershoot * 6;
      phonePopY = -Math.max(0, flinch) * 5.5;
      const lagP = clamp(p - 0.1, 0, 1);
      badgeLagDeg = Math.sin(lagP * Math.PI * 2.5) * 24 * (1 - lagP * 0.35);
      hairLagDeg = -10 * Math.sin(lagP * Math.PI);
      expression = p < 0.72 ? "surprised" : "curious";
      break;
    }

    case "stand_phone_pole": {
      // Hero Student standing near metro doors: shoes 100% friction-pinned flat on floor,
      // thighs -> hips -> torso sway with train motion, left hand clutches vertical yellow pole,
      // right hand holds smartphone in front of chest!
      const sway = Math.sin(t * 2.15 + phase);
      const swayLag = Math.sin((t - OVERLAP_LAG_SEC) * 2.15 + phase);
      const pinned = solvePinnedSway(sway * 1.75);
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = sway * 2.2;
      headDeg = 4.6 + sway * 1.5;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      leftArm = { upperDeg: 112 + sway * 2.5, lowerDeg: 58 - sway * 2 };
      rightArm = { upperDeg: -24, lowerDeg: -58 + sway * 2 };
      scarfLagDeg = swayLag * 9;
      coatSwayDeg = swayLag * 4.5;
      hairLagDeg = swayLag * 3.6;
      badgeLagDeg = swayLag * 9.5;
      expression = "calm";
      break;
    }

    case "stand_phone_react": {
      const jolt = Math.sin(clamp(localP, 0, 1) * Math.PI);
      const vs = volumeStretch(1 + jolt * 0.06);
      scaleX = vs.scaleX;
      scaleY = vs.scaleY;
      const pinned = solvePinnedSway(-jolt * 1.8);
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = -6 * jolt;
      headDeg = -9 * jolt;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      leftArm = { upperDeg: 108 - jolt * 10, lowerDeg: 56 };
      rightArm = { upperDeg: -34 - jolt * 18, lowerDeg: -52 };
      scarfLagDeg = 14 * jolt;
      hairLagDeg = -12 * jolt;
      badgeLagDeg = 18 * jolt;
      expression = "surprised";
      break;
    }

    case "sit_bench": {
      hipY = 8;
      torsoDeg = Math.sin(t * 1.7 + phase) * 2 + (headTurnDeg ? headTurnDeg * 0.16 : 0);
      headDeg = headTurnDeg !== undefined ? headTurnDeg : Math.sin(t * 1.3 + phase) * 5;
      leftLeg = { upperDeg: -52, lowerDeg: 58, footDeg: -6 };
      rightLeg = { upperDeg: -46, lowerDeg: 52, footDeg: -6 };
      leftArm = { upperDeg: 18, lowerDeg: -48 };
      rightArm = { upperDeg: -18, lowerDeg: 48 };
      expression = headTurnDeg && Math.abs(headTurnDeg) > 10 ? "surprised" : "curious";
      break;
    }

    case "tumble_land": {
      const p = clamp(localP, 0, 1);
      if (p < 0.45) {
        const air = p / 0.45;
        const arc = Math.sin(air * Math.PI);
        hipY = -arc * 34 - (1 - air) * 8;
        rootRotDeg = lerp(-155, 8, smoothstep(air));
        const vs = volumeStretch(1 + arc * 0.12);
        scaleX = vs.scaleX;
        scaleY = vs.scaleY;
        leftLeg = { upperDeg: -38 + arc * 26, lowerDeg: 48 };
        rightLeg = { upperDeg: 24 - arc * 14, lowerDeg: 56 };
        leftArm = { upperDeg: 118 - arc * 28, lowerDeg: -32 };
        rightArm = { upperDeg: -124 + arc * 32, lowerDeg: -28 };
        hairLagDeg = -28;
        scarfLagDeg = -34;
        shadowScale = clamp(1 - arc * 0.55, 0.35, 1);
        expression = "surprised";
      } else if (p < 0.72) {
        const imp = (p - 0.45) / 0.27;
        const squashCurve = Math.sin(imp * Math.PI);
        hipY = squashCurve * 8.5;
        torsoDeg = squashCurve * 14;
        headDeg = -squashCurve * 8;
        const vs = volumeStretch(1 - squashCurve * 0.2);
        scaleX = vs.scaleX;
        scaleY = vs.scaleY;
        const legs = solveStandingPair(-4.5, 5.5, hipY);
        leftLeg = legs.leftLeg;
        rightLeg = legs.rightLeg;
        leftArm = { upperDeg: 64, lowerDeg: -26 };
        rightArm = { upperDeg: -68, lowerDeg: -26 };
        hairLagDeg = 18 * squashCurve;
        scarfLagDeg = 22 * squashCurve;
        shadowScale = 1 + squashCurve * 0.26;
        expression = "surprised";
      } else {
        const rec = smoothstep((p - 0.72) / 0.28);
        hipY = lerp(4.2, 0, rec);
        torsoDeg = lerp(12, 7.5, rec);
        headDeg = lerp(-6, -3.5, rec);
        const legs = solveStandingPair(lerp(-4.5, -1.2, rec), lerp(5.5, 1.4, rec), hipY);
        leftLeg = legs.leftLeg;
        rightLeg = legs.rightLeg;
        leftArm = { upperDeg: lerp(54, 18, rec), lowerDeg: -28 };
        rightArm = { upperDeg: lerp(-58, -18, rec), lowerDeg: -28 };
        expression = isSpeaking ? "talk" : "curious";
      }
      break;
    }

    case "run_chase": {
      const gait = solveFootLockedGait({
        mode: "run",
        actorKey,
        t,
        phase,
        groundSpeed: groundSpeed ?? 260,
        worldDistancePx,
        actorScale,
        cyclePhaseOverride,
        isSpeaking,
      });
      return {
        hipY: gait.hipY ?? 0,
        hipX: gait.hipX ?? 0,
        rootRotDeg: 0,
        torsoDeg: gait.torsoDeg ?? 8.5,
        torsoTwistX: gait.torsoTwistX ?? 0,
        headDeg: gait.headDeg ?? -5,
        scaleX: gait.scaleX ?? 1,
        scaleY: gait.scaleY ?? 1,
        breathScale: 1 + breath * 0.015,
        leftLeg: gait.leftLeg ?? leftLeg,
        rightLeg: gait.rightLeg ?? rightLeg,
        leftArm: gait.leftArm ?? leftArm,
        rightArm: gait.rightArm ?? rightArm,
        hairLagDeg: gait.hairLagDeg ?? -18,
        scarfLagDeg: gait.scarfLagDeg ?? -26,
        coatSwayDeg: gait.coatSwayDeg ?? -14,
        badgeLagDeg: gait.badgeLagDeg ?? 0,
        tailWagDeg,
        earTwitchDeg,
        phoneTipDeg: 0,
        phonePopY: 0,
        expression: gait.expression ?? "happy",
        shadowScale: gait.shadowScale ?? 1,
      };
    }

    case "walk_stroll": {
      const gait = solveFootLockedGait({
        mode: "walk",
        actorKey,
        t,
        phase,
        groundSpeed,
        worldDistancePx,
        actorScale,
        cyclePhaseOverride,
        isSpeaking,
      });
      return {
        hipY: gait.hipY ?? 0,
        hipX: gait.hipX ?? 0,
        rootRotDeg: 0,
        torsoDeg: gait.torsoDeg ?? 3,
        torsoTwistX: gait.torsoTwistX ?? 0,
        headDeg: gait.headDeg ?? -1.5,
        scaleX: gait.scaleX ?? 1,
        scaleY: gait.scaleY ?? 1,
        breathScale: 1 + breath * 0.015,
        leftLeg: gait.leftLeg ?? leftLeg,
        rightLeg: gait.rightLeg ?? rightLeg,
        leftArm: gait.leftArm ?? leftArm,
        rightArm: gait.rightArm ?? rightArm,
        hairLagDeg: gait.hairLagDeg ?? -5,
        scarfLagDeg: gait.scarfLagDeg ?? -8,
        coatSwayDeg: gait.coatSwayDeg ?? -4,
        badgeLagDeg: gait.badgeLagDeg ?? 0,
        tailWagDeg,
        earTwitchDeg,
        phoneTipDeg: 0,
        phonePopY: 0,
        expression: gait.expression ?? "happy",
        shadowScale: gait.shadowScale ?? 1,
      };
    }

    case "point_explain": {
      // Intentional presenter gesture: smooth shoulder arc + lagged forearm follow-through (zero jitter or V-cusps!)
      const gest = Math.sin(t * 2.3 + phase);
      const gestLag = Math.sin((t - 0.15) * 2.3 + phase);
      const accentPulse = Math.sin(t * 2.9 + phase) * (0.35 + 0.65 * speakWeight);
      const accentSmooth = (0.5 - 0.5 * Math.cos(t * 2.9 + phase)) * (0.35 + 0.65 * speakWeight);
      const pinned = solvePinnedSway(gest * 0.85);
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = 2.6 + gest * 2.0;
      headDeg = -3.4 + gestLag * 2.8;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      rightArm = {
        upperDeg: -76 + gest * 13 + accentPulse * 6.5,
        lowerDeg: -42 + gestLag * 11 - accentSmooth * 7.5,
      };
      leftArm = {
        upperDeg: 28 + gest * 5.5 + speakGesture * 6.5,
        lowerDeg: -58 - gestLag * 8.0 - speakGestureLag * 5.5,
      };
      hairLagDeg = Math.sin((t - OVERLAP_LAG_SEC) * 2.3 + phase) * 4.5;
      expression = isSpeaking ? "talk" : "happy";
      break;
    }

    case "enter_wave": {
      // Smooth continuous blend from walk_stroll (0..0.52) -> turn/settle (0.52..0.72) -> friendly wave (0.72..1.0)
      // Zero 1-frame hand/arm pop!
      const p = clamp(localP, 0, 1);
      const walkPose = solveCharacterPose({
        action: "walk_stroll",
        actorKey,
        t,
        phase,
        isSpeaking,
        groundSpeed: groundSpeed ?? 54,
        actorScale,
      });
      if (p <= 0.52) {
        return { ...walkPose, expression: "happy" };
      }
      const waveBlend = smoothstep(clamp((p - 0.52) / 0.22, 0, 1));
      const waveRaise = easeOutBack(clamp((p - 0.6) / 0.32, 0, 1), 1.08);
      const waveOsc = Math.sin(t * 8.2) * 16;
      const waveLag = Math.sin((t - 0.1) * 8.2) * 14;
      const settleDip = Math.max(0, Math.sin(clamp((p - 0.56) / 0.3, 0, 1) * Math.PI) * 1.1);
      const legs = solveStandingPair(-0.8, 0.9, settleDip);
      const wavePose: CharacterPose = {
        ...walkPose,
        hipX: 0,
        hipY: settleDip,
        torsoDeg: -2.2 + Math.sin(t * 2.4) * 1.4,
        torsoTwistX: 0,
        headDeg: 3.8 + Math.sin((t - 0.1) * 2.4) * 2.0,
        scaleX: 1,
        scaleY: 1,
        leftLeg: legs.leftLeg,
        rightLeg: legs.rightLeg,
        leftArm: {
          upperDeg: 24 + Math.sin(t * 2.2) * 5,
          lowerDeg: -50 - Math.sin((t - 0.12) * 2.2) * 7,
        },
        rightArm: {
          upperDeg: lerp(-32, -126 + waveOsc * 0.28, clamp(waveRaise, 0, 1.04)),
          lowerDeg: lerp(28, -32 + waveLag, clamp(waveRaise, 0, 1)),
        },
        expression: isSpeaking ? "talk" : "happy",
        shadowScale: 1,
      };
      return lerpCharacterPose(walkPose, wavePose, waveBlend);
    }

    case "zero_g_float": {
      // Smooth 60fps weightless buoyancy with distinct per-astronaut orbital body language & overlapping limb lag!
      const isLeo = actorKey === "leo";
      const isSam = actorKey === "sam";
      const freqA = isLeo ? 0.78 : isSam ? 1.02 : 0.88;
      const freqB = isLeo ? 0.62 : isSam ? 0.84 : 0.72;
      const driftA = Math.sin(t * freqA + phase);
      const driftB = Math.cos(t * freqB + phase * 1.35);
      const lagA = Math.sin((t - 0.14) * freqA + phase);
      const lagB = Math.cos((t - 0.14) * freqB + phase * 1.35);

      hipY = driftA * (isLeo ? 7.5 : isSam ? 6.5 : 7.0);
      hipX = driftB * (isLeo ? 5.5 : isSam ? 6.5 : 4.5);
      // Graceful inertial body tilt with gentle breathing roll
      rootRotDeg = isLeo
        ? -12 + driftB * 11
        : isSam
          ? 8 + driftA * 12
          : -6 + driftB * 8;
      torsoDeg = driftA * 5.5 + speakWeight * Math.sin(t * 3.1) * 1.6;
      headDeg = isSam ? 4 - lagB * 7 : -lagB * 6.5 + speakWeight * Math.sin(t * 3.3) * 2.0;

      if (isLeo) {
        // Leo: relaxed reclined zero-G swim — open-stance bent knees, lively buoyant arms!
        leftLeg = { upperDeg: 10 + driftA * 7, lowerDeg: -26 + lagB * 8, footDeg: 10 + lagA * 6 };
        rightLeg = { upperDeg: -14 - driftB * 7, lowerDeg: 18 - lagA * 7, footDeg: -12 - lagB * 6 };
        leftArm = { upperDeg: 44 + driftB * 14, lowerDeg: -48 + lagA * 12 };
        rightArm = { upperDeg: -90 + driftA * 14 + speakGesture * 9, lowerDeg: -36 - lagB * 12 - speakGestureLag * 5 };
      } else if (isSam) {
        // Sam: curious buoyant open-knee zero-G float, BOTH arms curving naturally upward!
        leftLeg = { upperDeg: 14 + driftB * 8, lowerDeg: -34 + lagA * 9, footDeg: 12 + lagB * 6 };
        rightLeg = { upperDeg: -14 - driftA * 8, lowerDeg: 32 - lagB * 9, footDeg: -12 - lagA * 6 };
        leftArm = { upperDeg: 88 + driftA * 14, lowerDeg: 36 + lagB * 12 };
        rightArm = { upperDeg: -74 + driftB * 16 + speakGesture * 8, lowerDeg: -42 - lagA * 12 - speakGestureLag * 5 };
      } else {
        // Maya: poised diagonal zero-G glide with natural upward-curved buoyant arms
        leftLeg = { upperDeg: 12 + driftA * 7, lowerDeg: -22 + lagB * 8, footDeg: 8 + lagA * 6 };
        rightLeg = { upperDeg: -12 - driftB * 7, lowerDeg: 20 - lagA * 7, footDeg: -10 - lagB * 6 };
        leftArm = { upperDeg: 76 + driftB * 15, lowerDeg: 34 + lagA * 11 };
        rightArm = { upperDeg: -108 + driftA * 11 + speakGesture * 9, lowerDeg: -34 - lagB * 10 - speakGestureLag * 5 };
      }
      hairLagDeg = lagA * 18;
      shadowScale = 0;
      expression = isSpeaking ? "talk" : "happy";
      break;
    }

    case "clay_hop": {
      // Natural Aardman-style stop-motion claymation acting (16fps):
      // Grounded weight-shifted stance with smooth conversational paw gestures, expressive head tilts,
      // floppy ear/tail follow-through, and continuous speaking emphasis (zero 1-frame arm twitches!)
      const swayFreq = actorKey === "maya" ? 1.85 : actorKey === "leo" ? 1.55 : 1.7;
      const sway = Math.sin(t * swayFreq + phase);
      const swayLag = Math.sin((t - OVERLAP_LAG_SEC) * swayFreq + phase);
      const emphasisBeat = Math.pow(Math.max(0, Math.sin(t * 2.15 + phase * 0.9)), 4);
      const speakDip = speakWeight * (0.5 - 0.5 * Math.cos(t * 3.4 + phase)) * 1.6;
      const speakCurl = speakWeight * (0.5 - 0.5 * Math.cos((t - 0.14) * 2.7 + phase));

      // Grounded friction-pinned foot stance with upright front-view legs (no sideways knee-bow!)
      const pinned = solvePinnedSway(
        sway * (actorKey === "leo" ? 1.25 : 1.1),
        Math.min(0.6, emphasisBeat * 0.5 + speakDip * 0.15)
      );
      hipX = pinned.hipX;
      // Smooth continuous clay weight-settle with gentle celebratory pop blended by speakWeight
      hipY = pinned.hipY - speakWeight * emphasisBeat * 2.0;
      const claySquash = lerp(-emphasisBeat * 0.04, emphasisBeat * 0.05 - speakDip * 0.012, speakWeight);
      const vs = volumeStretch(1 + claySquash);
      scaleX = vs.scaleX;
      scaleY = vs.scaleY;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;

      if (actorKey === "maya") {
        // Dog Maya: smooth conversational presenter gesturing warmly upward toward Kuro with poised off-arm!
        torsoDeg = 3.2 + sway * 3.4 + speakWeight * Math.sin(t * 2.8 + phase) * 1.6;
        headDeg = -3.5 + swayLag * 4.4 + speakWeight * Math.sin(t * 3.1 + phase) * 2.0;
        rightArm = {
          upperDeg: -126 + sway * 9 + speakGesture * 7.5,
          lowerDeg: -56 + swayLag * 8 - speakCurl * 6.5,
        };
        leftArm = {
          upperDeg: 28 - sway * 8,
          lowerDeg: -60 + swayLag * 9,
        };
      } else if (actorKey === "leo") {
        // Cat Leo: raised left paw curving naturally UP toward Kuro, right off-arm relaxed INWARD toward waist!
        torsoDeg = -2.8 + sway * 3.6 + speakWeight * Math.sin(t * 2.7 + phase) * 1.6;
        headDeg = -5.2 + swayLag * 4.8 + speakWeight * Math.sin(t * 3.0 + phase) * 1.9;
        leftArm = {
          upperDeg: 126 + sway * 9 + speakGesture * 7.5,
          lowerDeg: 56 + swayLag * 8 + speakCurl * 6.5,
        };
        rightArm = {
          upperDeg: -28 + sway * 9,
          lowerDeg: 58 - swayLag * 10,
        };
      } else {
        // Bunny Sam (post-surprise): amused smiling grounded sway with natural inward-bent off-arm & lively wave!
        torsoDeg = -2.4 + sway * 3.0;
        headDeg = 3.5 + swayLag * 4.2;
        rightArm = {
          upperDeg: -64 + sway * 12 + speakGesture * 8,
          lowerDeg: -44 + swayLag * 10 - speakCurl * 5,
        };
        leftArm = {
          upperDeg: 26 - sway * 8,
          lowerDeg: -56 + swayLag * 9,
        };
      }

      tailWagDeg = Math.sin((t - OVERLAP_LAG_SEC) * 5.2 + phase) * lerp(16, 25, speakWeight);
      earTwitchDeg = Math.sin((t - OVERLAP_LAG_SEC) * 4.4 + phase) * 10 + emphasisBeat * 5;
      shadowScale = clamp(1 + (hipY / 28), 0.86, 1.12);
      expression = isSpeaking ? "talk" : "happy";
      break;
    }

    case "bunny_surprise": {
      // Natural comedic discovery ("Wait — am I a bunny?"):
      // Upright grounded stance + double-take head tilts + clay squash-and-stretch + asymmetric paw-tug on bunny ears!
      const look = Math.sin(t * 3.1);
      const lookLag = Math.sin((t - OVERLAP_LAG_SEC) * 3.1);
      const startleDip = Math.abs(Math.sin(t * 2.6));
      const pinned = solvePinnedSway(look * 1.15, startleDip * 0.55);
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      const vs = volumeStretch(1 - startleDip * 0.055);
      scaleX = vs.scaleX;
      scaleY = vs.scaleY;
      torsoDeg = look * 5.2;
      headDeg = lookLag * 10.5;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      // Asymmetric lively ear-check: left hand playfully tugging left ear, right hand staggered slightly behind!
      leftArm = {
        upperDeg: 139 + Math.sin(t * 5.8) * 8,
        lowerDeg: 74 + Math.cos(t * 5.8) * 10,
      };
      rightArm = {
        upperDeg: -136 - Math.sin(t * 4.6 + 1.1) * 7,
        lowerDeg: -66 - Math.cos(t * 4.6 + 1.1) * 11,
      };
      earTwitchDeg = Math.sin((t - OVERLAP_LAG_SEC) * 7.8) * 16;
      shadowScale = 1.04;
      expression = "surprised";
      break;
    }

    case "sketch_draw": {
      // Expressive rough-sketch storytelling gesture: Maya actively sketching outward/upward, Leo gesturing dynamically!
      const isLeo = actorKey === "leo";
      const sweep = Math.sin(t * 3.6 + phase);
      const sweepLag = Math.sin((t - 0.1) * 3.6 + phase);
      const pinned = solvePinnedSway(sweep * (isLeo ? -1.4 : 1.6));
      hipX = pinned.hipX;
      hipY = pinned.hipY;
      torsoDeg = (isLeo ? 3.8 : -3.8) + sweep * 3.4;
      headDeg = (isLeo ? -5.0 : -6.2) + sweepLag * 3.2;
      leftLeg = pinned.leftLeg;
      rightLeg = pinned.rightLeg;
      if (isLeo) {
        // Leo: animated reaction & pointing up across the live sketch diagrams with poised off-arm
        rightArm = { upperDeg: -104 + sweep * 13 + speakGesture * 7.5, lowerDeg: -32 + sweepLag * 10 };
        leftArm = { upperDeg: 28 - sweep * 8, lowerDeg: -56 + sweepLag * 9 };
      } else {
        // Maya: leaning in while sketching live visuals cleanly upward & outward with her pencil!
        rightArm = { upperDeg: -108 + sweep * 12 + speakGesture * 7.5, lowerDeg: -24 + sweepLag * 10 };
        leftArm = { upperDeg: 28 + sweep * 7, lowerDeg: -58 - sweepLag * 9 };
      }
      hairLagDeg = sweepLag * 9;
      expression = isSpeaking ? "talk" : "happy";
      break;
    }

    case "noir_brace": {
      // 1950s Old News Studio broadcast anchor stance (poised behind desk with smooth inward-bent anchor gestures!)
      const poise = Math.sin(t * 1.9 + phase);
      const poiseLag = Math.sin((t - OVERLAP_LAG_SEC) * 1.9 + phase);
      const speakWave = speakWeight * Math.sin(t * 2.8 + phase);
      const speakWaveLag = speakWeight * Math.sin((t - 0.14) * 2.8 + phase);
      const speakLift = speakWeight * (0.5 - 0.5 * Math.cos((t - 0.14) * 2.8 + phase));
      hipX = poise * 0.9;
      hipY = 0;
      torsoDeg = poise * 1.8 + speakWave * 1.4;
      headDeg = -1.5 + poise * 1.6 + speakWaveLag * 2.0;
      const legs = solveStandingPair(-0.8, 0.8, 0);
      leftLeg = legs.leftLeg;
      rightLeg = legs.rightLeg;
      leftArm = {
        upperDeg: 24 + poise * 4.0 + speakWave * 9.5,
        lowerDeg: -56 + poiseLag * 5 + speakWaveLag * 7.5,
      };
      rightArm = {
        upperDeg: -26 + poise * 4.0 - speakWave * 10.5,
        lowerDeg: 58 - poiseLag * 5 + speakLift * 7.0,
      };
      coatSwayDeg = poiseLag * 5;
      scarfLagDeg = poiseLag * 5;
      expression = isSpeaking ? "talk" : "focused";
      break;
    }
  }

  return {
    hipY,
    hipX,
    rootRotDeg,
    torsoDeg,
    torsoTwistX,
    headDeg,
    scaleX,
    scaleY,
    breathScale: 1 + breath * 0.015,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    hairLagDeg,
    scarfLagDeg,
    coatSwayDeg,
    badgeLagDeg,
    tailWagDeg,
    earTwitchDeg,
    phoneTipDeg,
    phonePopY,
    expression,
    shadowScale,
  };
}

function lerpLimbJoint(a: LimbJoint, b: LimbJoint, alpha: number): LimbJoint {
  return {
    upperDeg: lerp(a.upperDeg, b.upperDeg, alpha),
    lowerDeg: lerp(a.lowerDeg, b.lowerDeg, alpha),
    footDeg:
      a.footDeg !== undefined || b.footDeg !== undefined
        ? lerp(a.footDeg ?? 0, b.footDeg ?? 0, alpha)
        : undefined,
  };
}

/**
 * Smoothly interpolates every joint and secondary lag channel between two solved CharacterPoses
 * so action transitions (e.g., pointing -> relaxed idle) glide seamlessly with zero arm/hand blink!
 */
export function lerpCharacterPose(
  a: CharacterPose,
  b: CharacterPose,
  alpha: number
): CharacterPose {
  const u = clamp(alpha, 0, 1);
  if (u <= 0) return a;
  if (u >= 1) return b;
  return {
    hipY: lerp(a.hipY, b.hipY, u),
    hipX: lerp(a.hipX, b.hipX, u),
    rootRotDeg: lerp(a.rootRotDeg, b.rootRotDeg, u),
    torsoDeg: lerp(a.torsoDeg, b.torsoDeg, u),
    torsoTwistX: lerp(a.torsoTwistX, b.torsoTwistX, u),
    headDeg: lerp(a.headDeg, b.headDeg, u),
    scaleX: lerp(a.scaleX, b.scaleX, u),
    scaleY: lerp(a.scaleY, b.scaleY, u),
    breathScale: lerp(a.breathScale, b.breathScale, u),
    leftLeg: lerpLimbJoint(a.leftLeg, b.leftLeg, u),
    rightLeg: lerpLimbJoint(a.rightLeg, b.rightLeg, u),
    leftArm: lerpLimbJoint(a.leftArm, b.leftArm, u),
    rightArm: lerpLimbJoint(a.rightArm, b.rightArm, u),
    hairLagDeg: lerp(a.hairLagDeg, b.hairLagDeg, u),
    scarfLagDeg: lerp(a.scarfLagDeg, b.scarfLagDeg, u),
    coatSwayDeg: lerp(a.coatSwayDeg, b.coatSwayDeg, u),
    badgeLagDeg: lerp(a.badgeLagDeg, b.badgeLagDeg, u),
    tailWagDeg: lerp(a.tailWagDeg, b.tailWagDeg, u),
    earTwitchDeg: lerp(a.earTwitchDeg, b.earTwitchDeg, u),
    phoneTipDeg: lerp(a.phoneTipDeg, b.phoneTipDeg, u),
    phonePopY: lerp(a.phonePopY, b.phonePopY, u),
    expression: u < 0.5 ? a.expression : b.expression,
    shadowScale: lerp(a.shadowScale, b.shadowScale, u),
  };
}

/**
 * Solves a character pose with optional smooth keyframe blending from a previous action.
 */
export function solveBlendedCharacterPose(
  input: SolvePoseInput & {
    blendFromAction?: CharacterAction;
    actionBlend?: number;
  }
): CharacterPose {
  const targetPose = solveCharacterPose(input);
  if (!input.blendFromAction || input.actionBlend === undefined || input.actionBlend >= 1) {
    return targetPose;
  }
  const u = clamp(input.actionBlend, 0, 1);
  if (u <= 0) {
    return solveCharacterPose({ ...input, action: input.blendFromAction });
  }
  const fromPose = solveCharacterPose({ ...input, action: input.blendFromAction });
  return lerpCharacterPose(fromPose, targetPose, smoothstep(u));
}

