"use client";

import {
  normalizeVisualSymbolName,
  VISUAL_SYMBOLS,
  type VisualSymbolName,
} from "@/lib/experience/visual-icons";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";

export interface VisualSymbolSvgProps {
  name: VisualSymbolName | string;
  artStyle?: StudioArtStyle;
  castStyle?: StudioCastStyle;
  turnProgress?: number;
  reducedMotion?: boolean;
  className?: string;
  accentColor?: string;
}

type SymbolMotionKind = "spin" | "pulse" | "float" | "bob" | "glow";

const SYMBOL_MOTION_MAP: Partial<Record<VisualSymbolName, SymbolMotionKind>> = {
  gear: "spin",
  atom: "spin",
  globe: "spin",
  planet: "spin",
  clock: "spin",
  heart: "pulse",
  bolt: "pulse",
  spark: "glow",
  bulb: "glow",
  moon: "glow",
  brain: "pulse",
  dna: "float",
  rocket: "bob",
  plane: "bob",
  cloud: "float",
  mic: "pulse",
  speech: "bob",
  cat: "bob",
  dog: "bob",
  paw: "bob",
};

const SYMBOL_DEFAULT_ACCENT: Readonly<Record<VisualSymbolName, string>> = Object.freeze({
  person: "#38BDF8",
  people: "#60A5FA",
  car: "#F97316",
  train: "#38BDF8",
  plane: "#60A5FA",
  heart: "#FB7185",
  medical: "#34D399",
  dollar: "#FBBF24",
  chart: "#38E8FF",
  cat: "#F59E0B",
  dog: "#FB923C",
  paw: "#FBBF24",
  leaf: "#34D399",
  location: "#FB7185",
  globe: "#38BDF8",
  server: "#A78BFA",
  shield: "#34D399",
  clock: "#FBBF24",
  bolt: "#FACC15",
  bulb: "#FDE047",
  check: "#34D399",
  brain: "#F472B6",
  speech: "#38E8FF",
  dna: "#A78BFA",
  atom: "#38BDF8",
  scale: "#F5BE58",
  rocket: "#FF7A4D",
  planet: "#60A5FA",
  building: "#94A3B8",
  cloud: "#7DD3FC",
  lock: "#FBBF24",
  gear: "#CBD5E1",
  book: "#F59E0B",
  moon: "#FDE68A",
  mic: "#FF7A4D",
  spark: "#F5BE58",
});

/** Returns true for light cardstock/paper visual HUD styles that require dark high-contrast ink. */
export function isLightPaperVisualStyle(artStyle: StudioArtStyle): boolean {
  return (
    artStyle === "risograph" ||
    artStyle === "paper-cutout" ||
    artStyle === "claymation" ||
    artStyle === "sketchbook"
  );
}

function resolveArtStyleSymbolPalette(
  name: VisualSymbolName,
  artStyle: StudioArtStyle,
  castStyle: StudioCastStyle,
  accentOverride?: string,
): { primary: string; secondary: string; badgeBg: string; strokeWidth: number } {
  const isNoir = castStyle === "noir";
  const isLightPaper = isLightPaperVisualStyle(artStyle);

  if (isNoir) {
    if (isLightPaper) {
      return {
        primary: "#18181B",
        secondary: "#DC2626",
        badgeBg: "rgba(24, 24, 27, 0.08)",
        strokeWidth: artStyle === "sketchbook" ? 2.1 : 1.9,
      };
    }
    return {
      primary: "#F4F4F5",
      secondary: "#DC2626",
      badgeBg: "rgba(244, 244, 245, 0.1)",
      strokeWidth: artStyle === "pixel-art" ? 2.1 : 1.9,
    };
  }

  switch (artStyle) {
    case "risograph":
      return {
        primary: "#1D2559",
        secondary: "#E03A24",
        badgeBg: "rgba(255, 82, 56, 0.14)",
        strokeWidth: 2,
      };
    case "paper-cutout":
      return {
        primary: "#1E3A6E",
        secondary: "#C24E32",
        badgeBg: "rgba(30, 58, 110, 0.1)",
        strokeWidth: 2,
      };
    case "pixel-art":
      return {
        primary: "#FFD166",
        secondary: "#5CE1E6",
        badgeBg: "rgba(92, 225, 230, 0.14)",
        strokeWidth: 2.2,
      };
    case "claymation":
      return {
        primary: "#2C3E50",
        secondary: "#C44D2C",
        badgeBg: "rgba(196, 77, 44, 0.12)",
        strokeWidth: 2.15,
      };
    case "sketchbook":
      return {
        primary: "#231F2B",
        secondary: "#B84326",
        badgeBg: "rgba(245, 190, 88, 0.24)",
        strokeWidth: 2.1,
      };
    case "editorial-vector":
    default:
      return {
        primary: accentOverride ?? SYMBOL_DEFAULT_ACCENT[name] ?? "#38E8FF",
        secondary: "#FF7A4D",
        badgeBg: "rgba(255, 255, 255, 0.08)",
        strokeWidth: 1.9,
      };
  }
}

/**
 * Shared 36-symbol SVG renderer (`WP-013C`) with per-Art-Style + Noir color adaptation
 * and subtle deterministic `turnProgress` micro-motion (gated off under `reducedMotion`).
 */
export function VisualSymbolSvg({
  name,
  artStyle = "editorial-vector",
  castStyle = "classic",
  turnProgress = 1,
  reducedMotion = false,
  className = "h-3.5 w-3.5",
  accentColor,
}: VisualSymbolSvgProps) {
  const resolvedName = normalizeVisualSymbolName(String(name));
  const def = VISUAL_SYMBOLS[resolvedName] ?? VISUAL_SYMBOLS.spark;
  const palette = resolveArtStyleSymbolPalette(resolvedName, artStyle, castStyle, accentColor);
  const isPixel = artStyle === "pixel-art";

  const p = Math.max(0, Math.min(1, Number.isFinite(turnProgress) ? turnProgress : 1));
  const phase = p * Math.PI * 2;
  const motionKind = SYMBOL_MOTION_MAP[resolvedName] ?? "pulse";

  let dx = 0;
  let dy = 0;
  let rot = 0;
  let scaleMod = 1;

  if (!reducedMotion) {
    if (motionKind === "spin") {
      rot = p * 28;
    } else if (motionKind === "pulse") {
      scaleMod = 1 + Math.sin(phase * 2) * 0.05;
    } else if (motionKind === "float") {
      dy = Math.sin(phase) * -0.9;
    } else if (motionKind === "bob") {
      dy = Math.abs(Math.sin(phase * 1.5)) * -0.9;
    } else if (motionKind === "glow") {
      scaleMod = 1 + Math.sin(phase * 1.5) * 0.045;
    }
    if (isPixel) {
      dx = Math.round(dx);
      dy = Math.round(dy);
      rot = Math.round(rot / 15) * 15;
    }
  }

  return (
    <svg
      viewBox={def.viewBox}
      aria-hidden="true"
      data-kuro-symbol={resolvedName}
      data-symbol-art-style={artStyle}
      shapeRendering={isPixel ? "crispEdges" : undefined}
      className={className}
    >
      <g
        transform={`translate(${(12 + dx).toFixed(2)}, ${(12 + dy).toFixed(2)}) rotate(${rot.toFixed(1)}) scale(${scaleMod.toFixed(3)}) translate(-12, -12)`}
      >
        {def.paths.map((pathDef, idx) => {
          const isAccentPath = idx > 0 && idx % 2 === 1;
          const strokeColor =
            pathDef.stroke === "none"
              ? "none"
              : isAccentPath
                ? palette.secondary
                : palette.primary;
          const fillColor =
            pathDef.fill && pathDef.fill !== "none"
              ? pathDef.fill === "currentColor"
                ? isAccentPath
                  ? palette.secondary
                  : palette.primary
                : pathDef.fill
              : "none";

          return (
            <path
              key={idx}
              d={pathDef.d}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={pathDef.strokeWidth ?? palette.strokeWidth}
              strokeLinecap={isPixel ? "square" : (pathDef.lineCap ?? "round")}
              strokeLinejoin={isPixel ? "miter" : (pathDef.lineJoin ?? "round")}
            />
          );
        })}
      </g>
    </svg>
  );
}
