export interface MascotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type MascotVentGroup = "top" | "left" | "right";

export interface MascotGrilleVent extends MascotRect {
  key: string;
  group: MascotVentGroup;
  radius: number;
}

export const MASCOT_DISPLAY_RECT: Readonly<MascotRect> = Object.freeze({
  x: 100,
  y: 90,
  width: 120,
  height: 96,
});

export const MASCOT_DISPLAY_BEZEL_BOUNDS: Readonly<MascotRect> = Object.freeze({
  x: 98.75,
  y: 88.75,
  width: 122.5,
  height: 98.5,
});

export const MASCOT_EYE_BOUNDS: readonly Readonly<MascotRect>[] = Object.freeze([
  Object.freeze({ x: 118, y: 113, width: 32, height: 34 }),
  Object.freeze({ x: 170, y: 113, width: 32, height: 34 }),
]);

export const MASCOT_WAVEFORM_BOUNDS: Readonly<MascotRect> = Object.freeze({
  x: 130.1,
  y: 155.1,
  width: 59.8,
  height: 17.8,
});

export const MASCOT_VENT_HEIGHT = 3;
export const MASCOT_VENT_RADIUS = MASCOT_VENT_HEIGHT / 2;
export const MASCOT_VENT_FILL = "#536B84";
export const MASCOT_VENT_OPACITY = 0.78;

const topVentYs = [75, 80, 85] as const;
const sideVentYs = [122, 135, 148] as const;
const topVentWidth = 18;
const sideVentX = 89.5;
const sideVentWidth = 8.75;

const topVents: MascotGrilleVent[] = topVentYs.map((y, index) => ({
  key: `top-${index}`,
  group: "top",
  x: 160 - topVentWidth / 2,
  y,
  width: topVentWidth,
  height: 2.5,
  radius: 1.25,
}));

const leftVents: MascotGrilleVent[] = sideVentYs.map((y, index) => ({
  key: `left-${index}`,
  group: "left",
  x: sideVentX,
  y,
  width: sideVentWidth,
  height: MASCOT_VENT_HEIGHT,
  radius: MASCOT_VENT_RADIUS,
}));

const rightVents: MascotGrilleVent[] = sideVentYs.map((y, index) => ({
  key: `right-${index}`,
  group: "right",
  x: 320 - sideVentX - sideVentWidth,
  y,
  width: sideVentWidth,
  height: MASCOT_VENT_HEIGHT,
  radius: MASCOT_VENT_RADIUS,
}));

export const MASCOT_GRILLE_VENTS: readonly MascotGrilleVent[] = Object.freeze([
  ...topVents,
  ...leftVents,
  ...rightVents,
].map((vent) => Object.freeze(vent)));

export const MASCOT_GRILLE_RULES = Object.freeze({
  topVentCount: 3,
  leftVentCount: 3,
  rightVentCount: 3,
  ventsOnOuterFrame: true,
  displayClear: true,
  mirroredSideVents: true,
  roundedEnds: true,
  lowerBand: false,
});

export function mascotRectsIntersect(a: MascotRect, b: MascotRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}
