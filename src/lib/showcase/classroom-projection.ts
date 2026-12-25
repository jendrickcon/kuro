import { clamp, lerp, rangeProgress, smoothstep } from "./meet-kuro-showcase";
import { resolveCeilingOpenerCamera } from "./ceiling-opener";

/**
 * Pure 3D Pinhole Projection & Layout Authority for the Meet Kuro Classroom Scene (38–45s).
 *
 * Matches the Kuro Classroom Blueprint:
 * - Room: 8.0m wide (X in [-4.0, +4.0]) × 8.0m deep (Z in [0.0, 8.0]) × 3.0m high (Y in [0.0, 3.0])
 * - Stage: 360 × 640 px
 * - Center aisle: 1.4m wide (X in [-0.7, +0.7])
 * - 3 rows (Z = 3.0, 4.3, 5.6) × 4 double-desks × 2 seats = 24 seated students pinned rigidly in 3D world space
 * - Centered wooden podium at X = 0, Z = 6.8 (0.6m W × 0.5m D × 1.1m H)
 * - Maya (X = -0.78, Z = 6.95) & Leo (X = +0.76, Z = 6.95) flanking the podium
 * - Sam enters through right door (X = +4.0, Z = 6.2..7.2) into open floor beside Leo (X = +1.48, Z = 6.85)
 * - ZERO fake parallax: every desk, chair, student, wall, light panel, and host uses this exact projection!
 */

export const CLASSROOM_STAGE_W = 360;
export const CLASSROOM_STAGE_H = 640;
export const CLASSROOM_CX = 180;
export const CLASSROOM_CY = 320;

export const CLASSROOM_ROOM = {
  width: 8.0,
  halfWidth: 4.0,
  depth: 8.0,
  height: 3.0,
  aisleWidth: 1.4,
  aisleHalfWidth: 0.7,
  boardWidth: 4.2,
  boardBottomY: 1.16,
  boardTopY: 2.34,
  clockY: 2.68,
  podiumX: 0.0,
  podiumZ: 6.8,
  podiumWidth: 0.62,
  podiumDepth: 0.5,
  podiumHeight: 1.1,
  mayaX: -0.78,
  mayaZ: 6.95,
  leoX: 0.74,
  leoZ: 6.95,
  samStartX: 3.65,
  samTargetX: 1.44,
  samZ: 6.86,
  doorZNear: 6.2,
  doorZFar: 7.2,
  doorHeight: 2.15,
  noticeZNear: 2.5,
  noticeZFar: 5.1,
  noticeBottomY: 1.05,
  noticeTopY: 2.08,
  windowSillY: 1.0,
  windowTopY: 2.4,
  windowRangesZ: [
    [1.4, 2.75],
    [3.55, 4.9],
    [5.7, 7.05],
  ] as ReadonlyArray<readonly [number, number]>,
  rowZs: [2.5, 3.9, 5.3] as readonly number[],
  deskWidth: 1.3,
  deskDepth: 0.6,
  deskTopY: 0.74,
} as const;

export interface ClassroomCamera {
  camX: number;
  camY: number;
  /** Alias matching timeline extension schema */
  cameraHeightM: number;
  camZ: number;
  /** Positive = looking DOWN into room */
  pitchDownDeg: number;
  /** Positive = looking UP toward sky (exact negative of pitchDownDeg) */
  pitchDeg: number;
  focalLength: number;
  rollDeg: number;
  shakeX: number;
  shakeY: number;
  dollyP: number;
  ceilingCueP: number;
  shotPhase: "wide" | "dolly" | "half_body";
}

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  pxPerMeter: number;
  visible: boolean;
}

export interface DeskSpec {
  id: string;
  rowIdx: number;
  blockSide: "left" | "right";
  colInBlock: 0 | 1; // 0 = inner aisle-adjacent, 1 = outer wall-adjacent
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  topY: number;
  props: Array<"laptop" | "open_notebook" | "textbook_stack" | "pencil_case" | "water_bottle">;
}

export type StudentHairStyle =
  | "short_taper"
  | "messy_bun"
  | "low_ponytail"
  | "wavy_bob"
  | "curly_afro"
  | "twin_braids"
  | "layered_long"
  | "beanie"
  | "headphones_short";

export type StudentGarmentKind =
  | "hoodie"
  | "cardigan"
  | "sweater"
  | "denim_jacket"
  | "blazer"
  | "vest_shirt";

export interface StudentSeatSpec {
  id: string;
  deskId: string;
  rowIdx: number;
  seatGlobalIdx: number;
  worldX: number;
  worldZ: number;
  heightScale: number;
  shoulderScale: number;
  leanDeg: number;
  headTiltDeg: number;
  lookBoardBias: number; // -1..1 subtle natural glance toward neighbor or board
  hairStyle: StudentHairStyle;
  hairColor: string;
  hairHighlight: string;
  skinTone: string;
  garmentKind: StudentGarmentKind;
  garmentColor: string;
  garmentShadow: string;
  garmentAccent: string;
  chairBagColor: string | null;
  phase: number;
}

/**
 * Resolves the exact 3D classroom camera across the 40.5–49.6s beat ladder:
 * - Shot A (40.5–42.0s): Wide establishing room view showing both side walls, 24 students, 1.4m aisle, centered podium.
 * - Shot B (42.0–44.0s): True 3D forward dolly straight down the center aisle (zero fake parallax).
 * - Shot C (44.0–47.0s): Extended (+0.5s) locked half-body stage framing while Sam enters through the right door.
 * - Ceiling Opener (47.0–49.6s): Seamless ONE-camera upward tilt (-0.4° -> +82°), vertical ascent (1.52 -> 3.52m),
 *   and FOV widen (352 -> 270px) straight through the thick sliding ceiling into Pixel Space!
 */
export function resolveClassroomCamera(t: number): ClassroomCamera {
  const dollyP = smoothstep(rangeProgress(t, 42.0, 44.0));
  const settlePush = smoothstep(rangeProgress(t, 46.2, 46.95));
  const ceilingCueP = smoothstep(rangeProgress(t, 47.0, 48.0));

  if (t >= 47.0) {
    const oc = resolveCeilingOpenerCamera(t);
    return {
      camX: oc.camX,
      camY: oc.camY,
      cameraHeightM: oc.cameraHeightM,
      camZ: oc.camZ,
      pitchDownDeg: oc.pitchDownDeg,
      pitchDeg: oc.pitchDeg,
      focalLength: oc.focalLength,
      rollDeg: oc.rollDeg,
      shakeX: oc.shakeX,
      shakeY: oc.shakeY,
      dollyP: 1,
      ceilingCueP,
      shotPhase: "half_body",
    };
  }

  const camZ = lerp(-1.15, 3.35, dollyP) + settlePush * 0.12;
  const camY = lerp(2.04, 1.52, dollyP);
  const focalLength = lerp(332, 344, dollyP) + settlePush * 8;
  const pitchDownDeg = lerp(5.8, 0.4, dollyP);

  const shotPhase: ClassroomCamera["shotPhase"] =
    t < 42.0 ? "wide" : t < 44.0 ? "dolly" : "half_body";

  return {
    camX: 0,
    camY,
    cameraHeightM: camY,
    camZ,
    pitchDownDeg,
    pitchDeg: -pitchDownDeg,
    focalLength,
    rollDeg: 0,
    shakeX: 0,
    shakeY: 0,
    dollyP,
    ceilingCueP,
    shotPhase,
  };
}

/**
 * Projects a 3D world point (X right, Y up from floor, Z depth toward front wall)
 * through a true pinhole perspective camera onto the 360×640 stage.
 */
export function projectClassroomPoint(
  worldX: number,
  worldY: number,
  worldZ: number,
  cam: ClassroomCamera
): ProjectedPoint {
  const dx = worldX - cam.camX;
  const dy = worldY - cam.camY;
  const dz = worldZ - cam.camZ;

  const pitchRad = (cam.pitchDownDeg * Math.PI) / 180;
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);

  // Pitch camera down around +X: points in front & below move toward optical axis
  const camYRot = dy * cosP + dz * sinP;
  const camZRot = -dy * sinP + dz * cosP;

  const safeDepth = Math.max(0.25, camZRot);
  const pxPerMeter = cam.focalLength / safeDepth;
  const x = CLASSROOM_CX + dx * pxPerMeter + cam.shakeX;
  const y = CLASSROOM_CY - camYRot * pxPerMeter + cam.shakeY;

  return {
    x,
    y,
    depth: camZRot,
    pxPerMeter,
    visible: camZRot > 0.35,
  };
}

/**
 * Converts a 3D world depth into exact ArticulatedCharacter `scale` prop
 * (100 rig units = 1.70m real adult height).
 */
export function projectCharacterScale(
  worldZ: number,
  cam: ClassroomCamera,
  heightMeters = 1.7
): number {
  const pFoot = projectClassroomPoint(0, 0, worldZ, cam);
  const pHead = projectClassroomPoint(0, heightMeters, worldZ, cam);
  const pxHeight = Math.max(12, pFoot.y - pHead.y);
  return pxHeight / 100;
}

const HAIR_STYLES: StudentHairStyle[] = [
  "wavy_bob",
  "short_taper",
  "messy_bun",
  "curly_afro",
  "low_ponytail",
  "headphones_short",
  "twin_braids",
  "layered_long",
  "beanie",
  "short_taper",
  "messy_bun",
  "wavy_bob",
];

const HAIR_PALETTES: Array<[string, string]> = [
  ["#231E26", "#3E3645"],
  ["#3B261C", "#614232"],
  ["#1A1D2B", "#343B57"],
  ["#593724", "#825438"],
  ["#2B211B", "#4F3E33"],
  ["#7A4E2D", "#A87247"],
  ["#1D191E", "#3A333D"],
  ["#462E22", "#6E4A38"],
];

const SKIN_TONES = [
  "#F4C7A1",
  "#E5AF88",
  "#C98B63",
  "#F7D4BC",
  "#AD714B",
  "#DE9F78",
];

const GARMENT_PALETTES: Array<{
  kind: StudentGarmentKind;
  color: string;
  shadow: string;
  accent: string;
}> = [
  { kind: "hoodie", color: "#4B6482", shadow: "#344861", accent: "#CBD5E1" },
  { kind: "cardigan", color: "#8B515C", shadow: "#663942", accent: "#F2E6D8" },
  { kind: "sweater", color: "#4D705C", shadow: "#355141", accent: "#E7DFCF" },
  { kind: "denim_jacket", color: "#506D91", shadow: "#364C68", accent: "#D9B37C" },
  { kind: "hoodie", color: "#B87E45", shadow: "#8C5D30", accent: "#F7EFE0" },
  { kind: "blazer", color: "#394863", shadow: "#253145", accent: "#D8A657" },
  { kind: "sweater", color: "#9C5B46", shadow: "#744131", accent: "#F4E8D6" },
  { kind: "vest_shirt", color: "#476A6E", shadow: "#314B4F", accent: "#F3EDE2" },
  { kind: "cardigan", color: "#6F5A7A", shadow: "#4F3E58", accent: "#EFE5D8" },
  { kind: "hoodie", color: "#3D7C7A", shadow: "#2A5957", accent: "#E6C767" },
  { kind: "sweater", color: "#C69A4A", shadow: "#9A7432", accent: "#F6EFE2" },
  { kind: "denim_jacket", color: "#596B84", shadow: "#3D4B5E", accent: "#E9DFD1" },
];

const CHAIR_BAG_COLORS: Array<string | null> = [
  "#345E6E",
  null,
  "#8C493E",
  null,
  null,
  "#4A6350",
  null,
  "#6B5142",
];

/**
 * Generates the exact 12 double-desks (3 rows × 4 desks) and 24 unique seated students
 * pinned permanently to their real 3D floor positions around the 1.4m center aisle.
 */
export function buildClassroomSeatingLayout(): {
  desks: DeskSpec[];
  students: StudentSeatSpec[];
} {
  const desks: DeskSpec[] = [];
  const students: StudentSeatSpec[] = [];

  // Two desk blocks flanking the 1.4m center aisle (X in [-0.7, +0.7]):
  // Inner desks: |X| = 0.72..2.02 (center ±1.37), Outer desks: |X| = 2.12..3.42 (center ±2.77)
  const blockCols: Array<{
    side: "left" | "right";
    colInBlock: 0 | 1;
    centerX: number;
  }> = [
    { side: "left", colInBlock: 1, centerX: -2.77 },
    { side: "left", colInBlock: 0, centerX: -1.37 },
    { side: "right", colInBlock: 0, centerX: 1.37 },
    { side: "right", colInBlock: 1, centerX: 2.77 },
  ];

  const propPatterns: DeskSpec["props"][] = [
    ["open_notebook", "pencil_case"],
    ["laptop", "water_bottle"],
    ["textbook_stack", "open_notebook"],
    ["open_notebook", "laptop"],
  ];

  let globalIdx = 0;

  // Iterate far-to-near (row 2 at Z=5.6 -> row 1 at Z=4.3 -> row 0 at Z=3.0) for painter's order!
  const rowOrder = [2, 1, 0];
  for (const rowIdx of rowOrder) {
    const rowZ = CLASSROOM_ROOM.rowZs[rowIdx];

    for (let c = 0; c < blockCols.length; c++) {
      const col = blockCols[c];
      const deskId = `desk-r${rowIdx}-${col.side}-${col.colInBlock}`;
      const props = propPatterns[(rowIdx * 3 + c) % propPatterns.length];

      desks.push({
        id: deskId,
        rowIdx,
        blockSide: col.side,
        colInBlock: col.colInBlock,
        centerX: col.centerX,
        centerZ: rowZ,
        width: CLASSROOM_ROOM.deskWidth,
        depth: CLASSROOM_ROOM.deskDepth,
        topY: CLASSROOM_ROOM.deskTopY,
        props,
      });

      // Two students per 1.3m double-desk at ±0.32m from desk center, seated 0.34m behind desk center (toward camera)
      const seatOffsets = [-0.32, 0.32];
      for (let s = 0; s < seatOffsets.length; s++) {
        const idx = globalIdx++;
        const hash = (idx * 37 + rowIdx * 13 + s * 7) % 97;
        const hairStyle = HAIR_STYLES[(idx * 5 + rowIdx * 2) % HAIR_STYLES.length];
        const [hairColor, hairHighlight] =
          HAIR_PALETTES[(idx * 3 + rowIdx) % HAIR_PALETTES.length];
        const skinTone = SKIN_TONES[(idx * 5 + s) % SKIN_TONES.length];
        const garment = GARMENT_PALETTES[(idx * 7 + rowIdx * 3) % GARMENT_PALETTES.length];
        const chairBagColor = CHAIR_BAG_COLORS[(idx * 3 + 1) % CHAIR_BAG_COLORS.length];

        // Natural subtle variation in height, shoulder build, lean, and head angle
        const heightScale = 0.93 + ((hash % 13) / 12) * 0.14;
        const shoulderScale = 0.94 + (((hash * 3) % 11) / 10) * 0.13;
        const leanDeg = (((hash % 9) - 4) * 1.15);
        const headTiltDeg = ((((hash * 7) % 11) - 5) * 1.4);
        const lookBoardBias =
          col.side === "left"
            ? 0.28 + ((hash % 5) - 2) * 0.14
            : -0.28 + ((hash % 5) - 2) * 0.14;

        students.push({
          id: `stu-${deskId}-${s}`,
          deskId,
          rowIdx,
          seatGlobalIdx: idx,
          worldX: Number((col.centerX + seatOffsets[s]).toFixed(3)),
          worldZ: Number((rowZ - 0.34).toFixed(3)),
          heightScale,
          shoulderScale,
          leanDeg,
          headTiltDeg,
          lookBoardBias,
          hairStyle,
          hairColor,
          hairHighlight,
          skinTone,
          garmentKind: garment.kind,
          garmentColor: garment.color,
          garmentShadow: garment.shadow,
          garmentAccent: garment.accent,
          chairBagColor,
          phase: idx * 0.91 + 0.4,
        });
      }
    }
  }

  return { desks, students };
}

export const CLASSROOM_SEATING = buildClassroomSeatingLayout();
