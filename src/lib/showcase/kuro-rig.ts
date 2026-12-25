/**
 * Pure deterministic kinematics, 3D-to-2.5D cylindrical projection,
 * 20 lively choreographed actions, 12 visor expressions, and volumetric
 * tapered trail geometry for Kuro.
 *
 * Zero React/DOM/Three dependencies so every pose, angle, and trail point
 * is 100% deterministic for timeline scrubbing, Remotion/MP4 rendering,
 * and `node:test` verification.
 */

export type KuroAction =
  | "idle_hover"
  | "peek_curious"
  | "squeeze_pop"
  | "launch_burst"
  | "zip_cruise"
  | "look_back_taunt"
  | "barrel_roll"
  | "hop_bounce"
  | "zero_g_tumble"
  | "wave_celebrate"
  | "conduct_music"
  | "perch_dock"
  | "beckon_up"
  | "dive_deliver"
  | "swoop_hero"
  | "startled_puff"
  | "giggle_wiggle"
  | "spin_showoff"
  | "sleepy_drift"
  | "alert_scan";

export type KuroFaceExpression =
  | "normal"
  | "happy"
  | "starry"
  | "wink_left"
  | "wink_right"
  | "mischievous"
  | "surprised"
  | "excited"
  | "squint"
  | "determined"
  | "dizzy"
  | "sleepy";

export type KuroMouthStyle =
  | "wave_calm"
  | "wave_sing"
  | "grin"
  | "open_o"
  | "smirk"
  | "hum"
  | "wobble";

export type KuroRenderStyle =
  | "plush"
  | "studio"
  | "paper"
  | "clay"
  | "pixel"
  | "sketch"
  | "risograph"
  | "noir";

export interface KuroActionMeta {
  id: KuroAction;
  label: string;
  defaultExpression: KuroFaceExpression;
  defaultTrail: boolean;
}

export const KURO_ACTIONS: readonly KuroActionMeta[] = [
  { id: "idle_hover", label: "Idle Hover", defaultExpression: "normal", defaultTrail: false },
  { id: "peek_curious", label: "Curious Peek", defaultExpression: "normal", defaultTrail: false },
  { id: "squeeze_pop", label: "Portal Pop", defaultExpression: "excited", defaultTrail: true },
  { id: "launch_burst", label: "Launch Burst", defaultExpression: "excited", defaultTrail: true },
  { id: "zip_cruise", label: "Zip Cruise", defaultExpression: "determined", defaultTrail: true },
  { id: "look_back_taunt", label: "Look-Back Taunt", defaultExpression: "mischievous", defaultTrail: true },
  { id: "barrel_roll", label: "360° Barrel Roll", defaultExpression: "starry", defaultTrail: true },
  { id: "hop_bounce", label: "Elastic Hop", defaultExpression: "happy", defaultTrail: true },
  { id: "zero_g_tumble", label: "Zero-G Tumble", defaultExpression: "starry", defaultTrail: true },
  { id: "wave_celebrate", label: "Celebrate Wave", defaultExpression: "starry", defaultTrail: false },
  { id: "conduct_music", label: "Conduct Beat", defaultExpression: "happy", defaultTrail: true },
  { id: "perch_dock", label: "Podium Perch", defaultExpression: "normal", defaultTrail: false },
  { id: "beckon_up", label: "Beckon Up", defaultExpression: "excited", defaultTrail: true },
  { id: "dive_deliver", label: "Dive Swoop", defaultExpression: "determined", defaultTrail: true },
  { id: "swoop_hero", label: "Hero Swoop", defaultExpression: "wink_right", defaultTrail: true },
  { id: "startled_puff", label: "Startled Puff", defaultExpression: "surprised", defaultTrail: false },
  { id: "giggle_wiggle", label: "Giggle Wiggle", defaultExpression: "happy", defaultTrail: false },
  { id: "spin_showoff", label: "360° Turntable", defaultExpression: "normal", defaultTrail: false },
  { id: "sleepy_drift", label: "Sleepy Drift", defaultExpression: "sleepy", defaultTrail: false },
  { id: "alert_scan", label: "Radar Scan", defaultExpression: "determined", defaultTrail: false },
] as const;

export const KURO_EXPRESSIONS: readonly { id: KuroFaceExpression; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "happy", label: "Happy" },
  { id: "starry", label: "Starry" },
  { id: "wink_left", label: "Wink L" },
  { id: "wink_right", label: "Wink R" },
  { id: "mischievous", label: "Cheeky" },
  { id: "surprised", label: "Surprised" },
  { id: "excited", label: "Excited" },
  { id: "squint", label: "Squint" },
  { id: "determined", label: "Focused" },
  { id: "dizzy", label: "Dizzy" },
  { id: "sleepy", label: "Sleepy" },
] as const;

export interface KuroAnglePreset {
  id: string;
  label: string;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
}

export const KURO_ANGLE_PRESETS: readonly KuroAnglePreset[] = [
  { id: "front", label: "Front", yawDeg: 0, pitchDeg: 0, rollDeg: 0 },
  { id: "three_quarter_r", label: "3/4 Right", yawDeg: 38, pitchDeg: 4, rollDeg: 4 },
  { id: "side_r", label: "Side Right", yawDeg: 80, pitchDeg: 6, rollDeg: 8 },
  { id: "rear_3q", label: "Rear 3/4", yawDeg: 136, pitchDeg: 2, rollDeg: 0 },
  { id: "back", label: "Back", yawDeg: 180, pitchDeg: 0, rollDeg: 0 },
  { id: "three_quarter_l", label: "3/4 Left", yawDeg: -38, pitchDeg: 4, rollDeg: -4 },
  { id: "hero_low", label: "Hero Low", yawDeg: 22, pitchDeg: -16, rollDeg: -3 },
  { id: "top_peek", label: "Top Tilt", yawDeg: -14, pitchDeg: 22, rollDeg: 5 },
] as const;

export interface KuroPoseInput {
  action: KuroAction;
  t: number;
  /** Optional 0..1 local progress inside a beat */
  localP?: number;
  /** Optional explicit yaw override in degrees (-180..180, + = facing right) */
  yawDeg?: number;
  /** Optional explicit pitch override in degrees (-45..45, + = nose down, - = nose up) */
  pitchDeg?: number;
  /** Optional explicit roll override in degrees */
  rollDeg?: number;
  /** Optional explicit expression override */
  expression?: KuroFaceExpression;
  /** Optional gaze overrides (-1..1) */
  eyeLookX?: number;
  eyeLookY?: number;
}

export interface KuroSolvedPose {
  action: KuroAction;
  /** Normalized yaw in [-180, 180] degrees (+ = facing right, - = facing left, ±180 = back) */
  yawDeg: number;
  /** Clamped pitch in [-42, 42] degrees (+ = tilted forward/down, - = looking up) */
  pitchDeg: number;
  /** Body roll/bank angle in degrees */
  rollDeg: number;
  /** Local vertical hover offset in rig units (centered 316x316 space) */
  bobY: number;
  /** Local horizontal sway offset in rig units */
  swayX: number;
  /** Volume-preserving squash & stretch */
  scaleX: number;
  scaleY: number;
  /** Independent cat-ear rotations (degrees) for expressive twitches & airflow sweep */
  leftEarRotDeg: number;
  rightEarRotDeg: number;
  /** Independent headband micro-lag offset */
  headbandLagY: number;
  /** Golden ring independent lag, tilt & spin */
  ringOffsetX: number;
  ringOffsetY: number;
  ringTiltDeg: number;
  ringScale: number;
  ringSpinRad: number;
  /** Visor expression & mouth state */
  expression: KuroFaceExpression;
  mouthStyle: KuroMouthStyle;
  mouthAmplitude: number;
  blushOpacity: number;
  /** 0..1 blink closure (0 = open, 1 = closed) */
  blinkClosure: number;
  /** -1..1 eye gaze shift inside visor */
  eyeLookX: number;
  eyeLookY: number;
  /** 0..1.5 equalizer energy driving lower console bars */
  eqEnergy: number;
  /** 0..1 celebratory aura / orbiting sparkles energy */
  auraEnergy: number;
  /** Floating musical notes energy (0..1) */
  musicNoteEnergy: number;
}

export interface KuroProjectedLayer3D {
  /** Normalized yaw in radians */
  yawRad: number;
  /** Normalized pitch in radians */
  pitchRad: number;
  /** cos(yaw): +1 = full front, 0 = pure side, -1 = full back */
  cosYaw: number;
  /** sin(yaw): +1 = facing right, -1 = facing left */
  sinYaw: number;
  /** True when the front visor is visible on screen */
  frontFaceVisible: boolean;
  /** True when the back of Kuro's mic capsule is visible */
  backShellVisible: boolean;
  /** Horizontal shift of front visor across capsule cylinder (-42..+42) */
  visorShiftX: number;
  /** Vertical shift of visor due to pitch (-18..+18) */
  visorShiftY: number;
  /** Horizontal foreshortening scale of front visor (0..1) */
  visorScaleX: number;
  /** Horizontal shift of back acoustic grille (-42..+42) */
  backGrilleShiftX: number;
  /** Horizontal foreshortening of back grille (0..1) */
  backGrilleScaleX: number;
  /** Left & right earcup 3D projected positions, scales, and depth order */
  leftCup: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    depth: number;
    isNear: boolean;
    facingSign: -1 | 1;
  };
  rightCup: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    depth: number;
    isNear: boolean;
    facingSign: -1 | 1;
  };
  /** Left & right cat ears projected around the top cylinder */
  leftEar: {
    x: number;
    y: number;
    scaleX: number;
    depth: number;
    rotDeg: number;
  };
  rightEar: {
    x: number;
    y: number;
    scaleX: number;
    depth: number;
    rotDeg: number;
  };
  /** Golden ring vertical ellipse radius projected by pitch */
  ringRy: number;
  /** Capsule rim light highlight X position reacting to yaw */
  rimLightX: number;
  /** Shading gradient bias from yaw */
  shadeBias: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(u: number): number {
  const c = clamp(u, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Wraps any angle in degrees cleanly into [-180, 180]. */
export function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180 && deg > 0) a = 180;
  return a;
}

/** Volume-preserving squash & stretch helper */
function volumeScale(stretchY: number): { scaleX: number; scaleY: number } {
  const sy = clamp(1 + stretchY, 0.72, 1.32);
  const sx = 1 / Math.sqrt(sy);
  return { scaleX: sx, scaleY: sy };
}

/** Deterministic natural blink + occasional cute double-blink */
function computeBlinkClosure(t: number, expr: KuroFaceExpression): number {
  if (
    expr !== "normal" &&
    expr !== "determined" &&
    expr !== "excited" &&
    expr !== "mischievous"
  ) {
    return 0;
  }
  const period = 4.35;
  const phase = ((t % period) + period) % period;
  // Primary blink
  if (phase > 3.92 && phase < 4.10) {
    return Math.sin(((phase - 3.92) / 0.18) * Math.PI);
  }
  // Occasional double-blink every other cycle
  const cycleIdx = Math.floor(t / period);
  if (cycleIdx % 2 === 1 && phase > 4.15 && phase < 4.30) {
    return Math.sin(((phase - 4.15) / 0.15) * Math.PI) * 0.92;
  }
  return 0;
}

/**
 * Solves Kuro's full multi-joint procedural pose for any action at time `t`.
 */
export function solveKuroPose(input: KuroPoseInput): KuroSolvedPose {
  const { action, t, localP = 0 } = input;
  const p = clamp(localP, 0, 1);

  let yawDeg = 0;
  let pitchDeg = 0;
  let rollDeg = 0;
  let bobY = Math.sin(t * 3.1) * 4.5;
  let swayX = Math.sin(t * 1.55) * 1.8;
  let stretchY = Math.sin(t * 3.1 + 0.4) * 0.024;
  let leftEarRotDeg = Math.sin(t * 2.4) * 3.5;
  let rightEarRotDeg = -Math.sin(t * 2.4 + 0.6) * 3.5;
  let headbandLagY = Math.sin(t * 3.1 - 0.55) * 1.4;
  let ringOffsetX = Math.sin(t * 1.8) * 2.0;
  let ringOffsetY = Math.sin(t * 3.1 - 0.9) * 4.2;
  let ringTiltDeg = Math.sin(t * 2.2) * 3.5;
  let ringScale = 1.0;
  let ringSpinRad = t * 1.1;

  let expression: KuroFaceExpression = "normal";
  let mouthStyle: KuroMouthStyle = "wave_calm";
  let mouthAmplitude = 1.0;
  let blushOpacity = 0.0;
  let eyeLookX = Math.sin(t * 0.95) * 0.22;
  let eyeLookY = Math.cos(t * 0.72) * 0.12;
  let eqEnergy = 0.65;
  let auraEnergy = 0.25;
  let musicNoteEnergy = 0.0;

  // Periodic playful ear twitch during calm poses
  const twitchCycle = ((t % 3.4) + 3.4) % 3.4;
  const earTwitch =
    twitchCycle > 2.75 && twitchCycle < 3.02
      ? Math.sin(((twitchCycle - 2.75) / 0.27) * Math.PI * 2) * 11
      : 0;

  switch (action) {
    case "idle_hover": {
      yawDeg = Math.sin(t * 1.1) * 10;
      pitchDeg = Math.sin(t * 1.65) * 4.5;
      rollDeg = Math.sin(t * 1.25) * 3.2;
      rightEarRotDeg += earTwitch;
      expression = "normal";
      mouthStyle = "wave_calm";
      break;
    }

    case "peek_curious": {
      yawDeg = 18 + Math.sin(t * 1.4) * 12;
      pitchDeg = -6 + Math.sin(t * 2.2) * 4;
      rollDeg = -10 + Math.sin(t * 1.6) * 3.5;
      bobY = Math.sin(t * 2.7) * 5.2;
      leftEarRotDeg = -10 + Math.sin(t * 3.2) * 4;
      rightEarRotDeg = 8 + earTwitch * 1.2;
      eyeLookX = 0.38;
      eyeLookY = -0.12;
      expression = "normal";
      mouthStyle = "smirk";
      eqEnergy = 0.72;
      break;
    }

    case "squeeze_pop": {
      // 0..0.38 squeeze tall out of portal, 0.38..0.75 elastic rebound bounce, 0.75..1.0 settle
      const popP = p > 0 ? p : ((t % 1.8) / 1.8);
      if (popP < 0.35) {
        const u = popP / 0.35;
        stretchY = lerp(-0.18, 0.24, smoothstep(u));
        yawDeg = lerp(-16, 12, u);
        pitchDeg = lerp(14, -10, u);
        ringScale = lerp(0.25, 0.55, u);
        ringOffsetY = lerp(28, 18, u);
      } else if (popP < 0.72) {
        const u = (popP - 0.35) / 0.37;
        stretchY = Math.sin(u * Math.PI * 2) * 0.16 * (1 - u * 0.45);
        yawDeg = lerp(12, 0, smoothstep(u));
        pitchDeg = lerp(-10, 0, smoothstep(u));
        ringScale = lerp(0.55, 1.12, smoothstep(u));
        ringOffsetY = lerp(18, -4, smoothstep(u));
      } else {
        const u = (popP - 0.72) / 0.28;
        stretchY = -Math.sin(u * Math.PI) * 0.05;
        ringScale = lerp(1.12, 1.0, smoothstep(u));
        ringOffsetY = lerp(-4, 0, smoothstep(u));
      }
      leftEarRotDeg = -14 + Math.sin(t * 9) * 8;
      rightEarRotDeg = 14 - Math.sin(t * 9) * 8;
      expression = popP > 0.45 ? "starry" : "excited";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.35;
      blushOpacity = 0.65;
      eqEnergy = 1.25;
      auraEnergy = 0.9;
      musicNoteEnergy = 0.6;
      break;
    }

    case "launch_burst": {
      // Anticipation coil -> explosive 3/4 forward launch
      const u = p > 0 ? p : ((t % 1.4) / 1.4);
      const coil = u < 0.2 ? Math.sin((u / 0.2) * Math.PI) : 0;
      const thrust = smoothstep((u - 0.12) / 0.35);
      yawDeg = lerp(8, 48, thrust);
      pitchDeg = lerp(-8, 18, thrust);
      rollDeg = lerp(-6, 16, thrust);
      stretchY = -coil * 0.22 + thrust * 0.09;
      bobY = coil * 8 - Math.sin(t * 9) * 4.5 * thrust;
      leftEarRotDeg = -18 * thrust - Math.sin(t * 14) * 5;
      rightEarRotDeg = -14 * thrust - Math.cos(t * 14) * 5;
      ringOffsetX = -16 * thrust;
      ringOffsetY = 6 + Math.sin(t * 12) * 3;
      ringTiltDeg = -22 * thrust;
      ringSpinRad = t * 4.2;
      expression = "excited";
      mouthStyle = "grin";
      mouthAmplitude = 1.3;
      blushOpacity = 0.45;
      eyeLookX = 0.55;
      eqEnergy = 1.3;
      auraEnergy = 0.95;
      musicNoteEnergy = 0.75;
      break;
    }

    case "zip_cruise": {
      // Aerodynamic 3/4 forward sprint with rhythmic bank weave
      yawDeg = 46 + Math.sin(t * 2.8) * 10;
      pitchDeg = 14 + Math.sin(t * 5.2) * 4.5;
      rollDeg = 14 + Math.sin(t * 4.1) * 5.5;
      bobY = Math.sin(t * 6.4) * 7.5;
      stretchY = -0.05 + Math.sin(t * 6.4) * 0.04;
      leftEarRotDeg = -22 + Math.sin(t * 15) * 4.5;
      rightEarRotDeg = -16 + Math.cos(t * 15) * 4.5;
      headbandLagY = Math.sin(t * 6.4 - 0.7) * 2.2;
      ringOffsetX = -14 + Math.sin(t * 6.4 - 0.8) * 4;
      ringOffsetY = 4 + Math.cos(t * 6.4 - 0.8) * 4.5;
      ringTiltDeg = -18 + Math.sin(t * 5.2) * 6;
      ringSpinRad = t * 5.5;
      expression = "determined";
      mouthStyle = "grin";
      mouthAmplitude = 1.15;
      eyeLookX = 0.45;
      eqEnergy = 1.25;
      auraEnergy = 0.78;
      musicNoteEnergy = 0.65;
      break;
    }

    case "look_back_taunt": {
      // Hovering & whipping head over the shoulder toward the left pursuers with cheeky wink/mischief!
      const tauntWave = Math.sin(t * 5.2);
      yawDeg = -52 + tauntWave * 10;
      pitchDeg = -4 + Math.cos(t * 4.6) * 4;
      rollDeg = -11 + tauntWave * 5;
      bobY = Math.sin(t * 5.8) * 6.5;
      stretchY = Math.sin(t * 5.8 + 0.5) * 0.06;
      leftEarRotDeg = 12 + Math.sin(t * 12) * 9;
      rightEarRotDeg = -10 + Math.cos(t * 12) * 9;
      ringOffsetX = 9 + Math.sin(t * 5.8 - 0.7) * 3;
      ringOffsetY = Math.sin(t * 5.8 - 0.8) * 5;
      ringTiltDeg = 12 + tauntWave * 6;
      ringSpinRad = t * 3.2;
      expression = Math.sin(t * 2.8) > 0.15 ? "wink_left" : "mischievous";
      mouthStyle = "smirk";
      mouthAmplitude = 1.2;
      blushOpacity = 0.55;
      eyeLookX = -0.58;
      eyeLookY = 0.08;
      eqEnergy = 1.05;
      auraEnergy = 0.7;
      musicNoteEnergy = 0.5;
      break;
    }

    case "barrel_roll": {
      // Full 360° 3D corkscrew spin showing front -> side -> back -> opposite side -> front!
      const u = p > 0 ? p : ((t * 0.72) % 1);
      const eased = smoothstep(u);
      yawDeg = normalizeAngleDeg(36 + eased * 360);
      pitchDeg = Math.sin(eased * Math.PI * 2) * 18;
      rollDeg = Math.sin(eased * Math.PI * 2) * 26;
      bobY = -Math.sin(eased * Math.PI) * 14;
      stretchY = Math.sin(eased * Math.PI * 2) * 0.1;
      leftEarRotDeg = -16 + Math.sin(eased * Math.PI * 4) * 10;
      rightEarRotDeg = 16 - Math.sin(eased * Math.PI * 4) * 10;
      ringOffsetX = -Math.sin(eased * Math.PI * 2) * 12;
      ringOffsetY = Math.cos(eased * Math.PI * 2) * 7;
      ringTiltDeg = Math.sin(eased * Math.PI * 2) * 24;
      ringSpinRad = t * 6.5;
      expression = "starry";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.4;
      blushOpacity = 0.6;
      eqEnergy = 1.4;
      auraEnergy = 1.0;
      musicNoteEnergy = 0.9;
      break;
    }

    case "hop_bounce": {
      const cycle = ((t * 2.1) % 1 + 1) % 1;
      const airArc = Math.sin(cycle * Math.PI);
      const impact = cycle < 0.16 ? Math.sin((cycle / 0.16) * Math.PI) : 0;
      bobY = -airArc * 22 + impact * 5;
      stretchY = -impact * 0.22 + (airArc > 0.35 ? (airArc - 0.35) * 0.22 : 0);
      yawDeg = 28 + Math.sin(t * 2.1) * 14;
      pitchDeg = lerp(-12, 16, cycle);
      rollDeg = Math.sin(cycle * Math.PI * 2) * 11;
      leftEarRotDeg = -airArc * 16 + impact * 12;
      rightEarRotDeg = airArc * 16 - impact * 12;
      ringOffsetY = airArc * 10 - impact * 6;
      ringScale = 1 + impact * 0.14 - airArc * 0.06;
      ringTiltDeg = rollDeg * 0.7;
      expression = impact > 0.3 ? "squint" : "happy";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.25;
      blushOpacity = 0.55;
      eqEnergy = 1.15;
      auraEnergy = 0.65;
      musicNoteEnergy = 0.55;
      break;
    }

    case "zero_g_tumble": {
      yawDeg = normalizeAngleDeg(t * 92);
      pitchDeg = Math.sin(t * 1.9) * 26;
      rollDeg = Math.sin(t * 1.4) * 32;
      bobY = Math.sin(t * 2.2) * 10;
      swayX = Math.cos(t * 1.6) * 6;
      stretchY = Math.sin(t * 3.0) * 0.06;
      leftEarRotDeg = Math.sin(t * 4.2) * 12;
      rightEarRotDeg = -Math.cos(t * 4.2) * 12;
      ringOffsetX = Math.cos(t * 2.5) * 10;
      ringOffsetY = Math.sin(t * 2.5) * 11;
      ringTiltDeg = Math.sin(t * 2.8) * 26;
      ringSpinRad = t * 2.6;
      expression = "starry";
      mouthStyle = "open_o";
      mouthAmplitude = 1.2;
      blushOpacity = 0.4;
      eqEnergy = 1.1;
      auraEnergy = 0.9;
      musicNoteEnergy = 0.4;
      break;
    }

    case "wave_celebrate": {
      const beat = Math.sin(t * 6.8);
      const bounce = Math.abs(Math.sin(t * 3.4));
      yawDeg = Math.sin(t * 2.3) * 22;
      pitchDeg = -5 - bounce * 7;
      rollDeg = beat * 11;
      bobY = -bounce * 14;
      stretchY = bounce * 0.11 - 0.04;
      leftEarRotDeg = -12 + beat * 10;
      rightEarRotDeg = 12 + beat * 10;
      ringOffsetX = -beat * 6;
      ringOffsetY = bounce * 6;
      ringTiltDeg = -beat * 12;
      ringSpinRad = t * 3.8;
      expression = "starry";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.4;
      blushOpacity = 0.7;
      eqEnergy = 1.38;
      auraEnergy = 1.0;
      musicNoteEnergy = 1.0;
      break;
    }

    case "conduct_music": {
      const beat = Math.sin(t * 4.6);
      const beat2 = Math.cos(t * 2.3);
      yawDeg = beat2 * 26;
      pitchDeg = beat * 11;
      rollDeg = beat2 * 12;
      bobY = -Math.abs(beat) * 10;
      stretchY = Math.abs(beat) * 0.08 - 0.03;
      leftEarRotDeg = -8 + beat * 9;
      rightEarRotDeg = 8 - beat * 9;
      ringOffsetX = -beat2 * 7;
      ringOffsetY = Math.abs(beat) * 5;
      ringTiltDeg = beat2 * 14;
      expression = "happy";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.32;
      blushOpacity = 0.5;
      eyeLookX = beat2 * 0.4;
      eqEnergy = 1.3;
      auraEnergy = 0.72;
      musicNoteEnergy = 0.95;
      break;
    }

    case "perch_dock": {
      // Calm listening on podium dock ring, looking back & forth between hosts
      yawDeg = Math.sin(t * 0.95) * 24;
      pitchDeg = Math.sin(t * 1.9) * 5;
      rollDeg = Math.sin(t * 0.95) * 4.5;
      bobY = Math.sin(t * 2.4) * 2.2;
      stretchY = Math.sin(t * 2.4 + 0.5) * 0.025;
      leftEarRotDeg = Math.sin(t * 2.2) * 4 + earTwitch * 0.7;
      rightEarRotDeg = -Math.sin(t * 2.2) * 4;
      ringOffsetX = 0;
      ringOffsetY = 0;
      ringTiltDeg = 0;
      ringSpinRad = t * 0.6;
      expression = "normal";
      mouthStyle = "wave_calm";
      eyeLookX = Math.sin(t * 0.95) * 0.45;
      eqEnergy = 0.85;
      auraEnergy = 0.35;
      break;
    }

    case "beckon_up": {
      const lift = p > 0 ? smoothstep(p) : 0.7 + Math.sin(t * 3.5) * 0.3;
      yawDeg = Math.sin(t * 3.2) * 16;
      pitchDeg = -14 - lift * 16;
      rollDeg = Math.sin(t * 4.8) * 8;
      bobY = -lift * 12 + Math.sin(t * 6.5) * 4;
      stretchY = 0.08 * lift;
      leftEarRotDeg = -14;
      rightEarRotDeg = 14;
      ringOffsetY = 8 * lift;
      ringTiltDeg = Math.sin(t * 4.8) * 10;
      ringSpinRad = t * 4.5;
      expression = "excited";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.35;
      blushOpacity = 0.5;
      eyeLookY = -0.58;
      eqEnergy = 1.32;
      auraEnergy = 0.92;
      musicNoteEnergy = 0.8;
      break;
    }

    case "dive_deliver": {
      yawDeg = -34 + Math.sin(t * 3.4) * 8;
      pitchDeg = 22 + Math.sin(t * 4.2) * 4;
      rollDeg = -14 + Math.sin(t * 3.4) * 4;
      bobY = Math.sin(t * 5.2) * 5;
      stretchY = 0.07;
      leftEarRotDeg = 18;
      rightEarRotDeg = 22;
      ringOffsetX = 12;
      ringOffsetY = -4;
      ringTiltDeg = 18;
      ringSpinRad = t * 4.0;
      expression = "determined";
      mouthStyle = "smirk";
      eyeLookX = -0.45;
      eyeLookY = 0.35;
      eqEnergy = 1.05;
      auraEnergy = 0.65;
      break;
    }

    case "swoop_hero": {
      const u = p > 0 ? p : smoothstep(((t % 3.2) / 1.4));
      const settle = smoothstep(u);
      const bounce = Math.sin(clamp((u - 0.55) / 0.45, 0, 1) * Math.PI);
      yawDeg = lerp(-48, 0, settle) + Math.sin(t * 1.8) * 8 * settle;
      pitchDeg = lerp(16, -4, settle) + Math.sin(t * 2.2) * 3 * settle;
      rollDeg = lerp(-24, 0, settle) + Math.sin(t * 2.1) * 3 * settle;
      stretchY = (1 - settle) * 0.14 - bounce * 0.14;
      bobY = Math.sin(t * 3.1) * 4.8 * settle;
      leftEarRotDeg = lerp(16, -6, settle) + earTwitch * 0.6;
      rightEarRotDeg = lerp(18, 6, settle);
      ringOffsetX = (1 - settle) * 14;
      ringOffsetY = Math.sin(t * 3.1 - 0.85) * 4;
      ringTiltDeg = lerp(22, 0, settle);
      ringSpinRad = t * 2.2;
      expression = u > 0.72 && Math.sin(t * 1.9) > 0.55 ? "wink_right" : "starry";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.28;
      blushOpacity = 0.55;
      eqEnergy = 1.15;
      auraEnergy = 0.95;
      musicNoteEnergy = 0.7;
      break;
    }

    case "startled_puff": {
      const cycle = ((t * 1.25) % 1 + 1) % 1;
      const shock = Math.exp(-cycle * 5.2);
      const wobble = Math.sin(cycle * Math.PI * 6) * shock;
      yawDeg = wobble * 16;
      pitchDeg = -14 * shock;
      rollDeg = wobble * 14;
      bobY = -shock * 18;
      stretchY = shock * 0.22 - Math.sin(cycle * Math.PI * 3) * 0.1 * shock;
      leftEarRotDeg = -22 * shock;
      rightEarRotDeg = 22 * shock;
      ringOffsetY = shock * 14;
      ringScale = 1 + shock * 0.18;
      expression = "surprised";
      mouthStyle = "open_o";
      mouthAmplitude = 1.3;
      blushOpacity = 0.35;
      eqEnergy = 1.4;
      auraEnergy = 0.8;
      break;
    }

    case "giggle_wiggle": {
      const shimmy = Math.sin(t * 12.5);
      yawDeg = shimmy * 16;
      pitchDeg = -4 + Math.abs(shimmy) * 6;
      rollDeg = shimmy * 12;
      bobY = -Math.abs(Math.sin(t * 6.25)) * 10;
      stretchY = Math.sin(t * 12.5) * 0.08;
      leftEarRotDeg = -10 + shimmy * 12;
      rightEarRotDeg = 10 + shimmy * 12;
      ringOffsetX = -shimmy * 5;
      ringTiltDeg = -shimmy * 10;
      expression = "happy";
      mouthStyle = "wave_sing";
      mouthAmplitude = 1.4;
      blushOpacity = 0.85;
      eqEnergy = 1.3;
      auraEnergy = 0.75;
      musicNoteEnergy = 0.85;
      break;
    }

    case "spin_showoff": {
      yawDeg = normalizeAngleDeg(t * 78);
      pitchDeg = Math.sin(t * 1.4) * 10;
      rollDeg = Math.sin(t * 1.4) * 5;
      bobY = Math.sin(t * 2.8) * 5;
      leftEarRotDeg = Math.sin(t * 3.5) * 6;
      rightEarRotDeg = -Math.sin(t * 3.5) * 6;
      ringSpinRad = t * 3.4;
      expression = "normal";
      mouthStyle = "wave_calm";
      eqEnergy = 0.95;
      auraEnergy = 0.55;
      break;
    }

    case "sleepy_drift": {
      yawDeg = Math.sin(t * 0.55) * 14;
      pitchDeg = 10 + Math.sin(t * 0.8) * 5;
      rollDeg = 8 + Math.sin(t * 0.65) * 5;
      bobY = Math.sin(t * 1.35) * 6;
      stretchY = Math.sin(t * 1.35) * 0.03;
      leftEarRotDeg = 12 + Math.sin(t * 1.1) * 3;
      rightEarRotDeg = -12 - Math.sin(t * 1.1) * 3;
      ringOffsetY = Math.sin(t * 1.35 - 0.9) * 5;
      ringSpinRad = t * 0.35;
      expression = "sleepy";
      mouthStyle = "hum";
      mouthAmplitude = 0.5;
      blushOpacity = 0.35;
      eyeLookY = 0.3;
      eqEnergy = 0.32;
      auraEnergy = 0.15;
      break;
    }

    case "alert_scan": {
      const scan = Math.sin(t * 2.2);
      const sharp = Math.sign(scan) * Math.pow(Math.abs(scan), 0.55);
      yawDeg = sharp * 44;
      pitchDeg = -4 + Math.cos(t * 4.4) * 4;
      rollDeg = -sharp * 5;
      bobY = Math.sin(t * 4.4) * 3.5;
      leftEarRotDeg = -10 - sharp * 8;
      rightEarRotDeg = 10 - sharp * 8;
      eyeLookX = sharp * 0.65;
      expression = "determined";
      mouthStyle = "hum";
      eqEnergy = 0.95;
      auraEnergy = 0.45;
      break;
    }
  }

  // Apply explicit caller overrides cleanly
  if (typeof input.yawDeg === "number") {
    yawDeg = normalizeAngleDeg(input.yawDeg);
  }
  if (typeof input.pitchDeg === "number") {
    pitchDeg = clamp(input.pitchDeg, -42, 42);
  }
  if (typeof input.rollDeg === "number") {
    rollDeg = input.rollDeg;
  }
  if (input.expression) {
    expression = input.expression;
    if (expression === "dizzy") mouthStyle = "wobble";
    else if (expression === "surprised") mouthStyle = "open_o";
    else if (expression === "happy" || expression === "starry" || expression === "excited") {
      mouthStyle = "wave_sing";
      blushOpacity = Math.max(blushOpacity, 0.55);
    } else if (expression === "mischievous" || expression === "wink_left" || expression === "wink_right") {
      mouthStyle = "smirk";
      blushOpacity = Math.max(blushOpacity, 0.4);
    } else if (expression === "sleepy") {
      mouthStyle = "hum";
    }
  }
  if (typeof input.eyeLookX === "number") {
    eyeLookX = clamp(input.eyeLookX, -1, 1);
  }
  if (typeof input.eyeLookY === "number") {
    eyeLookY = clamp(input.eyeLookY, -1, 1);
  }

  const { scaleX, scaleY } = volumeScale(stretchY);
  const blinkClosure = computeBlinkClosure(t, expression);

  return {
    action,
    yawDeg: normalizeAngleDeg(yawDeg),
    pitchDeg: clamp(pitchDeg, -42, 42),
    rollDeg,
    bobY,
    swayX,
    scaleX,
    scaleY,
    leftEarRotDeg,
    rightEarRotDeg,
    headbandLagY,
    ringOffsetX,
    ringOffsetY,
    ringTiltDeg,
    ringScale,
    ringSpinRad,
    expression,
    mouthStyle,
    mouthAmplitude,
    blushOpacity,
    blinkClosure,
    eyeLookX,
    eyeLookY,
    eqEnergy,
    auraEnergy,
    musicNoteEnergy,
  };
}

/**
 * Projects Kuro's cylindrical capsule, recessed visor, rear acoustic grille,
 * cobalt earcups, cat ears, and golden ring from 3D (yaw, pitch) into
 * 2.5D layered SVG coordinates centered at (158, 158) in a 316×316 local space.
 */
export function projectKuroRig3D(
  yawDeg: number,
  pitchDeg: number,
  leftEarRotDeg = 0,
  rightEarRotDeg = 0
): KuroProjectedLayer3D {
  const normYaw = normalizeAngleDeg(yawDeg);
  const clampedPitch = clamp(pitchDeg, -42, 42);
  const yawRad = (normYaw * Math.PI) / 180;
  const pitchRad = (clampedPitch * Math.PI) / 180;

  const cosYaw = Math.cos(yawRad);
  const sinYaw = Math.sin(yawRad);
  const sinPitch = Math.sin(pitchRad);

  const frontFaceVisible = cosYaw > 0.04;
  const backShellVisible = cosYaw < 0.25;

  // Front visor glides horizontally across capsule radius ~48px and foreshortens by cos(yaw)
  const visorShiftX = sinYaw * 46;
  const visorShiftY = sinPitch * 22;
  const visorScaleX = frontFaceVisible ? clamp(Math.pow(cosYaw, 0.78), 0.14, 1) : 0;

  // Rear acoustic grille sits on the exact opposite side of the cylinder (yaw + 180°)
  const backCos = -cosYaw;
  const backSin = -sinYaw;
  const backGrilleShiftX = backSin * 44;
  const backGrilleScaleX = backCos > 0.02 ? clamp(Math.pow(backCos, 0.78), 0.14, 1) : 0;

  // Earcups sit at 3D local coordinates (±100, 140, 0) rotated around Y by yawRad
  // Left cup (-X in front view): x' = -100 * cos(yaw), z' = 100 * sin(yaw)
  // Right cup (+X in front view): x' = +100 * cos(yaw), z' = -100 * sin(yaw)
  const cupRadius = 96;
  const leftCupZ = sinYaw; // +1 when turned right (left cup moves closer to camera!)
  const rightCupZ = -sinYaw; // +1 when turned left (right cup moves closer to camera!)

  const projectCup = (side: -1 | 1, depth: number) => {
    const x = 158 + side * cupRadius * cosYaw;
    const y = 140 + sinPitch * 6 * (1 - Math.abs(cosYaw) * 0.5) - depth * 2.5;
    // When turned sideways (cosYaw -> 0), the near earcup shows its FULL circular face!
    const faceReveal = 1 - Math.abs(cosYaw);
    const scaleX = (0.94 + depth * 0.14) * (1 + faceReveal * 0.65);
    const scaleY = 0.96 + depth * 0.09;
    return {
      x,
      y,
      scaleX,
      scaleY,
      depth,
      isNear: depth >= 0,
      facingSign: side,
    };
  };

  const leftCup = projectCup(-1, leftCupZ);
  const rightCup = projectCup(1, rightCupZ);

  // Cat ears sit on headband at (±56, 36, +6) rotated by yaw
  const earOrbitX = 56;
  const projectEar = (side: -1 | 1, earRot: number) => {
    const x = 158 + side * earOrbitX * cosYaw + sinYaw * 6;
    const depth = -side * sinYaw;
    const y = 46 - sinPitch * 14 - depth * 3.5;
    const scaleX = clamp(0.68 + Math.abs(cosYaw) * 0.34, 0.68, 1.04) * (1 + depth * 0.08);
    return {
      x,
      y,
      scaleX,
      depth,
      rotDeg: earRot + sinYaw * 8,
    };
  };

  const leftEar = projectEar(-1, leftEarRotDeg);
  const rightEar = projectEar(1, rightEarRotDeg);

  // Golden ring ellipse vertical radius opens up when looking from above/below
  const ringRy = clamp(15.5 + Math.abs(sinPitch) * 14, 11, 29);

  // Rim light & shading track 3D turn smoothly
  const rimLightX = 112 - sinYaw * 18;
  const shadeBias = sinYaw * 0.25;

  return {
    yawRad,
    pitchRad,
    cosYaw,
    sinYaw,
    frontFaceVisible,
    backShellVisible,
    visorShiftX,
    visorShiftY,
    visorScaleX,
    backGrilleShiftX,
    backGrilleScaleX,
    leftCup,
    rightCup,
    leftEar,
    rightEar,
    ringRy,
    rimLightX,
    shadeBias,
  };
}

// =============================================================================
// VOLUMETRIC TAPERED FADING TRAIL GEOMETRY ENGINE
// =============================================================================

export interface TrailPoint {
  x: number;
  y: number;
  /** 0 at Kuro head -> 1 at dissolved tail tip */
  u: number;
  /** Unit normal perpendicular to motion direction */
  nx: number;
  ny: number;
}

export interface TrailSparkleSpec {
  x: number;
  y: number;
  u: number;
  size: number;
  opacity: number;
  rotationDeg: number;
  kind: "star4" | "mote" | "note";
  colorSlot: "cyan" | "gold" | "white";
}

export interface VolumetricTrailGeometry {
  head: { x: number; y: number };
  tail: { x: number; y: number };
  /** Soft outer atmospheric glow ribbon polygon */
  bloomRibbonPath: string;
  /** Primary luminous cyan tapered ribbon polygon */
  primaryRibbonPath: string;
  /** Crisp white-hot inner core filament polygon (dissolves early at u=0.58) */
  coreRibbonPath: string;
  /** Entwined out-of-phase golden harmonic ribbon polygon */
  goldRibbonPath: string;
  /** Fading 4-point sparkles, bokeh motes, and musical notes */
  sparkles: TrailSparkleSpec[];
  /** Sampled centerline points */
  samples: TrailPoint[];
}

export interface VolumetricTrailInput {
  headX: number;
  headY: number;
  tailX: number;
  tailY: number;
  /** Optional quadratic Bézier control point (defaults to curved wave midpoint) */
  ctrlX?: number;
  ctrlY?: number;
  /** Master time in seconds (drives traveling harmonic waves & sparkle drift) */
  t: number;
  /** Peak ribbon half-width at head in px (default 9.5) */
  maxHalfWidth?: number;
  /** Harmonic wave amplitude along trail in px (default 10) */
  waveAmp?: number;
  /** Number of centerline samples (default 22) */
  segments?: number;
  /** Include musical ♪ / ♫ notes along the trail */
  includeNotes?: boolean;
}

function buildPolygonFromSamples(
  pts: TrailPoint[],
  widthFn: (u: number) => number,
  offsetFn?: (u: number) => number
): string {
  if (pts.length < 2) return "";
  const upper: Array<{ x: number; y: number }> = [];
  const lower: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const hw = Math.max(0, widthFn(pt.u));
    const off = offsetFn ? offsetFn(pt.u) : 0;
    const cx = pt.x + pt.nx * off;
    const cy = pt.y + pt.ny * off;
    upper.push({ x: cx + pt.nx * hw, y: cy + pt.ny * hw });
    lower.push({ x: cx - pt.nx * hw, y: cy - pt.ny * hw });
  }

  const parts: string[] = [];
  parts.push(`M ${upper[0].x.toFixed(1)} ${upper[0].y.toFixed(1)}`);
  for (let i = 1; i < upper.length; i++) {
    parts.push(`L ${upper[i].x.toFixed(1)} ${upper[i].y.toFixed(1)}`);
  }
  for (let i = lower.length - 1; i >= 0; i--) {
    parts.push(`L ${lower[i].x.toFixed(1)} ${lower[i].y.toFixed(1)}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

/**
 * Generates smooth tapered volumetric ribbon polygons and fading stardust
 * sparkles from Kuro's head (u=0) tapering mathematically to 0px width & 0
 * opacity at the tail (u=1).
 */
export function buildVolumetricTrailGeometry(
  input: VolumetricTrailInput
): VolumetricTrailGeometry {
  const {
    headX,
    headY,
    tailX,
    tailY,
    t,
    maxHalfWidth = 9.2,
    waveAmp = 9.5,
    segments = 22,
    includeNotes = true,
  } = input;

  const dx = tailX - headX;
  const dy = tailY - headY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const baseNx = -dy / len;
  const baseNy = dx / len;

  const ctrlX = input.ctrlX ?? (headX + tailX) * 0.5 + baseNx * Math.sin(t * 4.5) * waveAmp;
  const ctrlY = input.ctrlY ?? (headY + tailY) * 0.5 + baseNy * Math.sin(t * 4.5) * waveAmp;

  // 1. Sample quadratic Bézier with traveling fluid slipstream wave
  const rawPts: Array<{ x: number; y: number; u: number }> = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const inv = 1 - u;
    const bx = inv * inv * headX + 2 * inv * u * ctrlX + u * u * tailX;
    const by = inv * inv * headY + 2 * inv * u * ctrlY + u * u * tailY;
    // Envelope starts at 0 at head so ribbon attaches seamlessly to Kuro, swells mid-trail, settles at tail
    const waveEnv = Math.sin(u * Math.PI) * (0.45 + 0.55 * u);
    const slipWave = Math.sin(t * 8.2 - u * 7.4) * waveAmp * 0.65 * waveEnv;
    rawPts.push({
      x: bx + baseNx * slipWave,
      y: by + baseNy * slipWave,
      u,
    });
  }

  // 2. Compute smooth per-sample unit normals
  const samples: TrailPoint[] = rawPts.map((pt, i) => {
    const prev = rawPts[Math.max(0, i - 1)];
    const next = rawPts[Math.min(rawPts.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const mag = Math.max(0.0001, Math.hypot(tx, ty));
    return {
      x: pt.x,
      y: pt.y,
      u: pt.u,
      nx: -ty / mag,
      ny: tx / mag,
    };
  });

  // Taper curves: smooth rounded nose at u=0..0.06, full lush body, razor-sharp fade to 0 at u=1
  const headNose = (u: number) => Math.min(1, 0.52 + u * 8.5);
  const bloomRibbonPath = buildPolygonFromSamples(
    samples,
    (u) => maxHalfWidth * 1.95 * headNose(u) * Math.pow(1 - u, 1.15)
  );
  const primaryRibbonPath = buildPolygonFromSamples(
    samples,
    (u) => maxHalfWidth * headNose(u) * Math.pow(1 - u, 1.42)
  );
  const coreRibbonPath = buildPolygonFromSamples(
    samples,
    (u) => (u < 0.64 ? maxHalfWidth * 0.44 * headNose(u) * Math.pow(1 - u / 0.64, 1.55) : 0)
  );
  const goldRibbonPath = buildPolygonFromSamples(
    samples,
    (u) => maxHalfWidth * 0.56 * headNose(u) * Math.pow(1 - u, 1.38),
    (u) => Math.sin(t * 7.6 - u * 9.5 + 1.4) * (maxHalfWidth * 1.05 * Math.sin(u * Math.PI * 0.92))
  );

  // 3. Deterministic drifting 4-point sparkles, bokeh motes & fading musical notes
  const sparkles: TrailSparkleSpec[] = [];
  const particleCount = 15;
  for (let i = 0; i < particleCount; i++) {
    // Scroll particles continuously from head -> tail along u in [0.06..0.96]
    const rawU = ((i / particleCount) + (t * 0.42)) % 1;
    const u = 0.05 + rawU * 0.91;
    const idxFloat = u * segments;
    const idx0 = Math.min(segments - 1, Math.floor(idxFloat));
    const frac = idxFloat - idx0;
    const a = samples[idx0];
    const b = samples[idx0 + 1];
    const px = lerp(a.x, b.x, frac);
    const py = lerp(a.y, b.y, frac);
    const nx = lerp(a.nx, b.nx, frac);
    const ny = lerp(a.ny, b.ny, frac);

    // Deterministic radial scatter widening gently as particles drift toward the fading tail
    const seed = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const rand = seed - Math.floor(seed);
    const spread = (rand * 2 - 1) * (6 + u * 20);
    const fade = Math.pow(1 - u, 1.55) * Math.min(1, u * 10);
    const kind: TrailSparkleSpec["kind"] =
      includeNotes && (i === 2 || i === 9)
        ? "note"
        : i % 3 === 0
          ? "star4"
          : "mote";

    sparkles.push({
      x: px + nx * spread,
      y: py + ny * spread,
      u,
      size: kind === "star4" ? lerp(6.8, 2.2, u) : kind === "note" ? lerp(11.5, 7.2, u) : lerp(3.4, 1.0, u),
      opacity: clamp(fade * (kind === "star4" ? 0.96 : 0.85), 0, 1),
      rotationDeg: (t * 60 + i * 47) % 360,
      kind,
      colorSlot: i % 4 === 0 ? "white" : i % 2 === 0 ? "cyan" : "gold",
    });
  }

  return {
    head: { x: headX, y: headY },
    tail: { x: tailX, y: tailY },
    bloomRibbonPath,
    primaryRibbonPath,
    coreRibbonPath,
    goldRibbonPath,
    sparkles,
    samples,
  };
}
