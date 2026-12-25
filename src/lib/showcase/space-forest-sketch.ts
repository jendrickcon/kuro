import { clamp, lerp, rangeProgress, smoothstep, stepTime } from "./meet-kuro-showcase";

export type SpaceHostKey = "maya" | "leo" | "sam";

export interface SpaceAstronautFlow {
  x: number;
  y: number;
  rollDeg: number;
  facing: 1 | -1;
  thrusterPower: number;
  scale: number;
}

export interface PixelSpaceshipState {
  visible: boolean;
  x: number;
  y: number;
  rotDeg: number;
  scale: number;
  thrusterPhase: number;
  sweepProgress: number;
}

export interface ForestLanternGeometry {
  postBaseX: number;
  postBaseY: number;
  armJointX: number;
  armJointY: number;
  hookX: number;
  hookY: number;
  ropeTopX: number;
  ropeTopY: number;
  ropeLen: number;
}

export interface ForestWildlifeState {
  foxTailWagDeg: number;
  foxEarTwitchLeftDeg: number;
  foxEarTwitchRightDeg: number;
  foxHeadTiltDeg: number;
  foxLeanY: number;
  foxBlink: boolean;
  owlHeadTiltDeg: number;
  owlBlink: boolean;
  owlWingRuffle: number;
  hedgehogX: number;
  hedgehogY: number;
  hedgehogBobY: number;
  hedgehogFacing: 1 | -1;
  hedgehogSniffDeg: number;
  squirrelTailDeg: number;
  squirrelHeadDeg: number;
  treeBreezeDeg: number;
  mothX: number;
  mothY: number;
  mothWingFlap: number;
}

export interface SketchVisualTimeline {
  /** 0.88 -> 0.24: forest drawing starts crisp during 57.0–58.4s pencil reveal, then softens into light pencil backdrop */
  forestInkOpacity: number;
  /** Header & tape note reveal right after the pencil wipe lands */
  headerDraw: number;
  /** Live draw-on progress for top-left concept flowchart */
  flow1: number;
  flow2: number;
  flow3: number;
  /** Live draw-on progress for hand-sketched bar chart (axes + 4 hatched bars + trend arrow) */
  barAxes: number;
  bars: [number, number, number, number];
  trendArrow: number;
  /** Live draw-on progress for drafting ruler & audio waveform sketch */
  rulerDraw: number;
  waveformDraw: number;
  /** Translucent yellow/cyan/coral highlighter sweeps */
  highlightSweep: number;
  /** Margin doodle annotations & callout arrows */
  marginDoodles: number;
}

export interface PencilSketchStroke {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  opacity: number;
}

export interface PencilSketchWipeState {
  /** Current top-to-bottom reveal frontier Y in 360x640 stage coordinates (-36 -> 676) */
  sweepY: number;
  /** Closed SVG path for the organic jagged pencil-shaded reveal clipPath (from y=-40 down to jagged frontier) */
  clipPathD: string;
  /** Open jagged graphite frontier polyline right along the transition boundary */
  frontierPathD: string;
  /** Sweeping #2 pencil tip coordinates actively drawing left-right along the frontier */
  pencilTipX: number;
  pencilTipY: number;
  /** Natural illustrator hand tilt angle in degrees */
  pencilRotDeg: number;
  /** Visibility opacity of the active pencil & fresh graphite strokes (fades in at start, lifts off cleanly at end) */
  pencilOpacity: number;
  /** Leading dry-graphite shading strokes dancing along the top-to-bottom reveal edge */
  hatchStrokes: PencilSketchStroke[];
}

/**
 * Smooth vertical Space camera pan offset (px):
 * Space opens at 49.6s looking down into an EMPTY deep-space cosmos below (`panY = -490` shifts world down,
 * wait: to look BELOW the hosts who are at y=160..540, we translate the world UPWARD by `-490`? No!
 * If the extra empty starry background sits BELOW at `y = 640..1180`, then looking at `y = 640..1180`
 * shifts the world UP by `translate(0, -panOffsetY)` where `panOffsetY` goes from `+500 -> 0`!).
 * That way:
 * - At 49.6s (`panOffsetY = +500`): screen shows `worldY = 500..1140` (deep starry lower cosmos, completely empty of hosts/Kuro!).
 * - Across 49.75–51.35s: camera smoothly pans UP (`panOffsetY: +500 -> 0`), smoothly bringing the 3 astronauts & Kuro down into view!
 */
export function computeSpaceCameraPanY(t: number): number {
  const raw = rangeProgress(t, 49.7, 51.35);
  const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
  return lerp(590, 0, eased);
}

/**
 * Pure continuous zero-G astronaut trajectory solver (Space scene 48.0–55.5s).
 */
export function computeSpaceAstronautFlow(
  actorKey: SpaceHostKey,
  t: number
): SpaceAstronautFlow {
  const localT = clamp(t - 49.5, 0, 6.0);
  const shipWake = Math.exp(-Math.pow((t - 52.35) / 0.85, 2));

  if (actorKey === "maya") {
    const x =
      68 +
      Math.sin(localT * 0.72) * 12 +
      localT * 2.8 -
      shipWake * 5.5;
    const y =
      422 -
      localT * 6.8 +
      Math.cos(localT * 0.95) * 8 +
      shipWake * 4.2;
    const rollDeg = -11 + Math.sin(localT * 0.85) * 8.5 + localT * 1.4;
    const thrusterPower = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(localT * 3.6 + 0.3));
    return { x, y, rollDeg, facing: 1, thrusterPower, scale: 1.34 };
  }

  if (actorKey === "leo") {
    const x =
      290 -
      localT * 3.2 +
      Math.cos(localT * 0.68 + 0.5) * 11 +
      shipWake * 6.5;
    const y =
      362 +
      localT * 4.2 +
      Math.sin(localT * 0.88 + 0.8) * 9 +
      shipWake * 5.5;
    const rollDeg = 13 - localT * 2.1 + Math.cos(localT * 0.78) * 7.5;
    const thrusterPower = 0.4 + 0.6 * (0.5 + 0.5 * Math.cos(localT * 3.1 + 1.4));
    return { x, y, rollDeg, facing: -1, thrusterPower, scale: 1.36 };
  }

  const x =
    178 +
    Math.sin(localT * 0.64 + 0.4) * 19 +
    Math.cos(localT * 0.32) * 5;
  const y =
    556 -
    localT * 3.8 +
    Math.cos(localT * 0.92 + 1.1) * 8;
  const rollDeg = Math.sin(localT * 0.82 - 0.3) * 12;
  const thrusterPower = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(localT * 3.9 + 2.4));
  return { x, y, rollDeg, facing: 1, thrusterPower, scale: 1.33 };
}

/**
 * Smooth trajectory for the passing 16-bit Pixel Spaceship (50.65–54.55s).
 */
export function computeSpaceShipState(t: number): PixelSpaceshipState {
  const rawP = rangeProgress(t, 50.65, 54.55);
  const visible = t >= 50.55 && t <= 54.7;
  const eased = rawP * 0.82 + smoothstep(rawP) * 0.18;
  const x = lerp(-86, 448, eased);
  const y = lerp(286, 174, eased) + Math.sin(rawP * Math.PI * 2.2) * 6.5;
  const rotDeg = -11.5 + Math.cos(rawP * Math.PI * 2.2) * 2.8;
  const scale = lerp(0.92, 1.08, Math.sin(rawP * Math.PI));
  return {
    visible,
    x,
    y,
    rotDeg,
    scale,
    thrusterPhase: t * 18,
    sweepProgress: rawP,
  };
}

/**
 * Exact structural geometry for the Clay Forest woodland lantern post.
 * Guarantees the lantern rope top attaches with 0.00px gap to the carved clay arm hook,
 * and the post base is rooted solidly into the mossy woodland bank (never floating!).
 */
export function computeForestLanternAnchor(): ForestLanternGeometry {
  const hookX = 86;
  const hookY = 304;
  return {
    postBaseX: 48,
    postBaseY: 492,
    armJointX: 52,
    armJointY: 312,
    hookX,
    hookY,
    ropeTopX: hookX,
    ropeTopY: hookY,
    ropeLen: 18,
  };
}

/** Intentional stop-motion claymation cadence (16fps: tactile yet snappy and never laggy) */
export const CLAYMATION_FPS = 16;

export const CLAY_STYLE_CAST_CYCLES = [
  { style: "Claymation", cast: "Pets", accent: "#5CD98E" },
  { style: "Pixel Art", cast: "Astro", accent: "#4FE3F0" },
  { style: "Risograph", cast: "Scholar", accent: "#F5B942" },
  { style: "Paper Cutout", cast: "Robot", accent: "#FF6B4A" },
  { style: "Sketchbook", cast: "Classic", accent: "#6CA2FF" },
  { style: "Editorial Vector", cast: "Noir", accent: "#CBD5E1" },
] as const;

/** Deterministic cycling showcase index across the extended 59.5–64.5s+ Clay Forest style/cast beat */
export function computeClayStyleShowcaseIndex(t: number): number {
  const elapsed = Math.max(0, t - 59.5);
  return Math.floor(elapsed / 0.82) % CLAY_STYLE_CAST_CYCLES.length;
}

/**
 * Deterministic 16fps stop-motion claymation wildlife acting for the moonlit forest clearing (55.5–64.5s):
 * Never freezes at scene end so motion stays 100% alive throughout the pencil-sketch transition (64.5–66.0s)!
 */
export function computeForestWildlifeState(t: number): ForestWildlifeState {
  const st = stepTime(t, CLAYMATION_FPS);
  const localT = Math.max(0, st - 55.5);
  const foxBlinkPhase = (st + 0.7) % 3.6;
  const owlBlinkPhase = (st + 1.9) % 4.2;

  // Natural scurry -> pause & sniff -> turn -> scurry back cycle for the hedgehog
  const cycle = (localT / 3.4) % 1;
  let hedgehogX = 304;
  let hedgehogFacing: 1 | -1 = 1;
  let isMoving = false;
  let sniffDeg = 0;

  if (cycle < 0.34) {
    // Scurry right
    const u = smoothstep(cycle / 0.34);
    hedgehogX = lerp(296, 332, u);
    hedgehogFacing = 1;
    isMoving = true;
  } else if (cycle < 0.56) {
    // Pause & sniff a wildflower
    const u = (cycle - 0.34) / 0.22;
    hedgehogX = 332;
    hedgehogFacing = 1;
    sniffDeg = Math.sin(u * Math.PI * 3) * 7;
  } else if (cycle < 0.84) {
    // Scurry gently left
    const u = smoothstep((cycle - 0.56) / 0.28);
    hedgehogX = lerp(332, 296, u);
    hedgehogFacing = -1;
    isMoving = true;
  } else {
    // Pause & twitch nose left
    const u = (cycle - 0.84) / 0.16;
    hedgehogX = 296;
    hedgehogFacing = -1;
    sniffDeg = Math.sin(u * Math.PI * 2) * 5.5;
  }

  // Owl glances playfully down toward Bunny Sam around 57.3–59.9s
  const samFocus =
    smoothstep(rangeProgress(st, 57.3, 57.9)) *
    (1 - smoothstep(rangeProgress(st, 59.3, 59.9)));

  return {
    foxTailWagDeg: Math.sin(st * 3.1) * 11 + Math.sin(st * 6.2) * 3.5,
    foxEarTwitchLeftDeg: Math.pow(Math.max(0, Math.sin(st * 2.4 + 0.4)), 6) * 14,
    foxEarTwitchRightDeg: Math.pow(Math.max(0, Math.sin(st * 2.4 + 1.35)), 6) * 14,
    foxHeadTiltDeg: Math.sin(st * 1.45) * 6.5 + samFocus * 6,
    foxLeanY: Math.sin(st * 2.1) * 1.6,
    foxBlink: foxBlinkPhase > 3.42,
    owlHeadTiltDeg: Math.sin(st * 1.35 + 0.5) * 8 - samFocus * 9,
    owlBlink: owlBlinkPhase > 3.98,
    owlWingRuffle: Math.pow(Math.max(0, Math.sin(st * 1.9)), 4) * 4.5,
    hedgehogX,
    hedgehogY: 544,
    hedgehogBobY: isMoving ? Math.abs(Math.sin(st * 10.5)) * 2.2 : 0,
    hedgehogFacing,
    hedgehogSniffDeg: sniffDeg,
    squirrelTailDeg: Math.sin(st * 3.6 + 0.4) * 10,
    squirrelHeadDeg: Math.sin(st * 2.2) * 8,
    treeBreezeDeg: Math.sin(st * 1.15) * 1.1,
    mothX: 86 + Math.sin(st * 2.3) * 26 + Math.cos(st * 1.2) * 7,
    mothY: 326 + Math.cos(st * 2.8) * 14,
    mothWingFlap: 0.35 + 0.65 * Math.abs(Math.sin(st * 15)),
  };
}

/**
 * Progressive live-drawing choreography for the Rough Sketchbook scene (64.5–73.0s, +1.5s extended).
 * - Transition reveal (64.5–66.0s): ONLY dot-grid paper, bold hand-sketched forest, and rough-sketched hosts!
 * - Podcast Live Visuals beat (66.0–73.0s): forest softens to light graphite backdrop while authentic
 *   hand-sketched podcast data visuals draw in live: comparison bar graph, Venn/comparison diagram,
 *   trend arrow, drafting ruler, callout arrows, and live audio waveform!
 */
export function computeSketchVisualProgress(t: number): SketchVisualTimeline {
  const forestSoften = smoothstep(rangeProgress(t, 66.05, 67.15));
  return {
    forestInkOpacity: lerp(0.88, 0.22, forestSoften),
    headerDraw: smoothstep(rangeProgress(t, 66.0, 66.65)),
    flow1: smoothstep(rangeProgress(t, 66.15, 66.95)),
    flow2: smoothstep(rangeProgress(t, 66.7, 67.55)),
    flow3: smoothstep(rangeProgress(t, 67.25, 68.15)),
    barAxes: smoothstep(rangeProgress(t, 66.2, 66.9)),
    bars: [
      smoothstep(rangeProgress(t, 66.65, 67.3)),
      smoothstep(rangeProgress(t, 66.95, 67.6)),
      smoothstep(rangeProgress(t, 67.25, 67.95)),
      smoothstep(rangeProgress(t, 67.55, 68.3)),
    ],
    trendArrow: smoothstep(rangeProgress(t, 68.0, 68.85)),
    rulerDraw: smoothstep(rangeProgress(t, 66.25, 67.1)),
    waveformDraw: smoothstep(rangeProgress(t, 67.5, 68.7)),
    highlightSweep: smoothstep(rangeProgress(t, 66.5, 69.2)),
    marginDoodles: smoothstep(rangeProgress(t, 66.4, 69.0)),
  };
}

/**
 * Pure deterministic solver for the top-to-bottom Hand-Drawn Pencil Sketch transition
 * (Clay Forest -> Rough Sketchbook, 57.0–58.4s).
 * Computes an organic jagged diagonal-hatch reveal frontier sweeping smoothly from top
 * (y = -36) to bottom (y = 676), paired with an actively sketching wooden #2 pencil and
 * dry-graphite cross-hatch brush strokes dancing along the leading edge.
 */
export function computePencilSketchWipeState(progress: number): PencilSketchWipeState {
  const p = clamp(progress, 0, 1);
  // Slight S-curve ease so the sketch starts purposefully at the sky/moon, glides over forest, finishes crisply at feet
  const eased = p * 0.35 + smoothstep(p) * 0.65;
  const sweepY = lerp(-36, 676, eased);

  // Build organic rough hand-sketched graphite frontier (soft wavy brush-tooth edge, not sharp triangles)
  const segments = 36;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const x = lerp(-24, 384, u);
    // Fine irregular paper-tooth jitter + gentle undulating artist sweep + soft directional tilt
    const tooth = Math.sin(i * 2.9 + p * 14) * 4.2 + Math.cos(i * 5.1 - p * 9) * 2.4;
    const wave = Math.sin(u * Math.PI * 2.4 + p * 5.2) * 8.5;
    const slant = (u - 0.5) * Math.sin(p * Math.PI * 4.8) * 18;
    const y = sweepY + tooth + wave + slant;
    pts.push({ x, y });
  }

  const frontierSegments = pts
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const clipPathD = `M -24 -48 L 384 -48 L 384 ${pts[pts.length - 1].y.toFixed(1)} ${pts
    .slice()
    .reverse()
    .map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ")} Z`;

  // Pencil sweeps briskly back and forth in rapid diagonal shading passes, staying prominently framed inside the 360px stage!
  const sweepCycle = p * Math.PI * 6.8;
  const pencilTipX = clamp(162 + Math.sin(sweepCycle) * 106, 48, 272);
  const tipU = clamp((pencilTipX + 24) / 408, 0, 1);
  const tipWave = Math.sin(tipU * Math.PI * 2.4 + p * 5.2) * 8.5 + (tipU - 0.5) * Math.sin(p * Math.PI * 4.8) * 18;
  const pencilTipY = sweepY + tipWave + Math.cos(sweepCycle * 2.4) * 5.5;
  const pencilVelDir = Math.cos(sweepCycle) >= 0 ? 1 : -1;
  const pencilRotDeg = -32 + pencilVelDir * 8 + Math.sin(sweepCycle * 1.7) * 3.5;

  // Pencil enters cleanly at p=0.04 and lifts off smoothly at p=0.90..0.99
  const pencilOpacity =
    smoothstep(rangeProgress(p, 0.01, 0.08)) *
    (1 - smoothstep(rangeProgress(p, 0.9, 0.99)));

  // Rich leading dry-graphite diagonal cross-hatch strokes straddling the active reveal edge!
  const hatchStrokes: PencilSketchStroke[] = Array.from({ length: 26 }, (_, idx) => {
    const u = (idx + 0.5) / 26;
    const cx = lerp(6, 354, u);
    const distToTip = Math.abs(cx - pencilTipX);
    const nearTipBoost = Math.exp(-Math.pow(distToTip / 78, 2));
    const waveAtX =
      Math.sin(u * Math.PI * 2.4 + p * 5.2) * 8.5 +
      (u - 0.5) * Math.sin(p * Math.PI * 4.8) * 18;
    const jitterY = Math.sin(idx * 3.1 + p * 11) * 11;
    const cy = sweepY + waveAtX + jitterY;
    const len = 18 + (idx % 4) * 6.5 + nearTipBoost * 15;
    // Slight angle variety (mostly brisk 40° artist hatching + occasional counter-hatch near tip)
    const counter = idx % 7 === 0 ? -0.35 : 1;
    return {
      x1: cx - len * 0.54 * counter,
      y1: cy + len * 0.44,
      x2: cx + len * 0.54 * counter,
      y2: cy - len * 0.44,
      width: 1.15 + (idx % 2) * 0.35 + nearTipBoost * 1.45,
      opacity: clamp((0.26 + nearTipBoost * 0.58) * pencilOpacity, 0, 0.92),
    };
  });

  return {
    sweepY,
    clipPathD,
    frontierPathD: frontierSegments,
    pencilTipX,
    pencilTipY,
    pencilRotDeg,
    pencilOpacity,
    hatchStrokes,
  };
}
