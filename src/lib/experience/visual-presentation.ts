import type { VisualCue } from "@contracts/episode.schema";
import type { StudioBackdrop } from "@/lib/experience/studio-style";
import {
  resolveVisualSymbol,
  type SymbolFallbackKind,
  type VisualSymbolName,
} from "@/lib/experience/visual-icons";

export interface StudioRoomPalette {
  wallTop: string;
  wallBottom: string;
  trim: string;
  deskFill: string;
  deskRail: string;
  keyWash: string;
  accent: string;
}

export const STUDIO_CLASSIC_SLAT_XS: readonly number[] = Object.freeze([
  26, 46, 66, 86, 106, 488, 508, 528, 548, 568,
]);

/**
 * Single source of truth for all 5 Studio room palettes shared identically between
 * live React/SVG `StudioPanoramicRoom` and Canvas video export (`video-canvas-renderer.ts`).
 */
export const STUDIO_BACKDROP_PALETTES: Readonly<Record<StudioBackdrop, StudioRoomPalette>> =
  Object.freeze({
    "classic-studio": {
      wallTop: "#1E1917",
      wallBottom: "#14100E",
      trim: "rgba(255, 224, 185, 0.14)",
      deskFill: "#1F1916",
      deskRail: "#3A2D26",
      keyWash: "rgba(255, 198, 138, 0.16)",
      accent: "#FF7A4D",
    },
    classroom: {
      wallTop: "#13231D",
      wallBottom: "#0E1814",
      trim: "rgba(187, 247, 208, 0.14)",
      deskFill: "#1A221E",
      deskRail: "#33473C",
      keyWash: "rgba(220, 252, 231, 0.12)",
      accent: "#7CE3B0",
    },
    forest: {
      wallTop: "#0F221E",
      wallBottom: "#0A1714",
      trim: "rgba(153, 246, 228, 0.14)",
      deskFill: "#12211D",
      deskRail: "#25443B",
      keyWash: "rgba(253, 224, 142, 0.16)",
      accent: "#F5BE58",
    },
    "noir-lounge": {
      wallTop: "#11131B",
      wallBottom: "#090B10",
      trim: "rgba(245, 190, 88, 0.15)",
      deskFill: "#151720",
      deskRail: "#2E3142",
      keyWash: "rgba(245, 190, 88, 0.15)",
      accent: "#F5BE58",
    },
    observatory: {
      wallTop: "#0D1528",
      wallBottom: "#080D1B",
      trim: "rgba(125, 211, 252, 0.16)",
      deskFill: "#121B2E",
      deskRail: "#263A5E",
      keyWash: "rgba(56, 232, 255, 0.14)",
      accent: "#38E8FF",
    },
  });

/**
 * Resolves a Studio room palette from the single canonical `STUDIO_BACKDROP_PALETTES` registry.
 */
export function resolveStudioBackdropPalette(backdrop: StudioBackdrop): StudioRoomPalette {
  return STUDIO_BACKDROP_PALETTES[backdrop] ?? STUDIO_BACKDROP_PALETTES["classic-studio"];
}

export interface ProcessVisualNode {
  id: string;
  order: number;
  label: string;
  detail?: string;
  symbol: VisualSymbolName;
}

export interface ProcessVisualModel {
  kind: "process";
  title: string;
  steps: readonly ProcessVisualNode[];
  wasCondensed: boolean;
}

export interface ComparisonSideModel {
  id: "left" | "right";
  heading: string;
  tokens: readonly string[];
  numericValue?: number;
  symbol: VisualSymbolName;
}

export interface ComparisonVisualModel {
  kind: "comparison";
  title: string;
  left: ComparisonSideModel;
  right: ComparisonSideModel;
  wasCondensed: boolean;
}

export interface TimelineMilestoneModel {
  id: string;
  marker: string;
  label: string;
  symbol: VisualSymbolName;
}

export interface TimelineVisualModel {
  kind: "timeline";
  title: string;
  milestones: readonly TimelineMilestoneModel[];
  wasCondensed: boolean;
}

export interface FactVisualModel {
  kind: "fact-card";
  label: string;
  heroValue: string;
  supportingLine: string;
  gaugeRatio: number | null;
  symbol: VisualSymbolName;
  wasCondensed: boolean;
}

export interface NoneVisualModel {
  kind: "none";
  wasCondensed: false;
}

export type VisualPresentationModel =
  | ProcessVisualModel
  | ComparisonVisualModel
  | TimelineVisualModel
  | FactVisualModel
  | NoneVisualModel;

function cleanWhitespace(text: string | undefined | null): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Condenses a phrase deterministically on complete word/clause boundaries within
 * maxWords & maxChars, only using an ellipsis if even one word exceeds maxChars.
 */
export function condensePhrase(
  raw: string,
  maxWords: number,
  maxChars: number,
): { text: string; condensed: boolean } {
  const cleaned = cleanWhitespace(raw);
  if (!cleaned) {
    return { text: "", condensed: false };
  }

  // Prefer the first self-contained clause when longer text includes period/semicolon boundaries
  const firstClause = cleanWhitespace(cleaned.split(/[.;!?]+(?:\s|$)/)[0] ?? cleaned) || cleaned;
  const words = firstClause.split(" ").filter(Boolean);

  if (words.length <= maxWords && firstClause.length <= maxChars) {
    return { text: firstClause, condensed: firstClause !== cleaned };
  }

  const chosen: string[] = [];
  for (const word of words) {
    if (chosen.length >= maxWords) break;
    const candidate = chosen.length === 0 ? word : `${chosen.join(" ")} ${word}`;
    if (candidate.length <= maxChars) {
      chosen.push(word);
    } else {
      break;
    }
  }

  if (chosen.length > 0) {
    const joined = chosen.join(" ").replace(/[,:;—-]+$/, "").trim();
    if (joined) {
      return { text: joined, condensed: true };
    }
  }

  const sliced = `${firstClause.slice(0, Math.max(2, maxChars - 1)).trimEnd()}…`;
  return { text: sliced, condensed: true };
}

function extractNumericMetric(text: string): number | undefined {
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return undefined;
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function splitComparisonTokens(raw: string): { tokens: string[]; condensed: boolean } {
  const cleaned = cleanWhitespace(raw);
  if (!cleaned) {
    return { tokens: [], condensed: false };
  }

  const parts = cleaned
    .split(/\s*[;,·—]+\s*|\s+\+\s+/g)
    .map((p) => cleanWhitespace(p))
    .filter(Boolean);

  let condensed = parts.length > 3;
  const out: string[] = [];

  for (const part of parts.slice(0, 3)) {
    const res = condensePhrase(part, 8, 36);
    if (res.text) out.push(res.text);
    if (res.condensed) condensed = true;
  }

  if (out.length === 0) {
    const res = condensePhrase(cleaned, 8, 36);
    if (res.text) out.push(res.text);
    condensed = condensed || res.condensed;
  }

  return { tokens: out, condensed };
}

function extractFactGaugeRatio(value: string): number | null {
  const pct = value.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pct) {
    const n = Number.parseFloat(pct[1]);
    if (Number.isFinite(n)) return Math.max(0.08, Math.min(1, n / 100));
  }
  const frac = value.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (frac) {
    const num = Number.parseFloat(frac[1]);
    const den = Number.parseFloat(frac[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return Math.max(0.08, Math.min(1, num / den));
    }
  }
  return null;
}

function normalizeSymbolFallback(
  text: string,
  hint: SymbolFallbackKind,
): VisualSymbolName {
  return resolveVisualSymbol(text, /\d/.test(text) ? "quantitative" : hint);
}

/**
 * Pure deterministic normalizer mapping `VisualCue` into compact, static diagram models
 * shared identically by Live React/SVG components and the Canvas 2D video renderer.
 */
export function normalizeVisualCue(cue: VisualCue): VisualPresentationModel {
  if (cue.type === "none") {
    return { kind: "none", wasCondensed: false };
  }

  if (cue.type === "process") {
    let wasCondensed = cue.steps.length > 4;
    const titleRes = condensePhrase(cue.title, 7, 42);
    if (titleRes.condensed) wasCondensed = true;

    const steps: ProcessVisualNode[] = cue.steps.slice(0, 4).map((step, idx) => {
      const labelRes = condensePhrase(step.label, 3, 20);
      const detailRes = condensePhrase(step.description, 6, 36);
      if (labelRes.condensed || detailRes.condensed) wasCondensed = true;

      const redundantDetail =
        detailRes.text.toLowerCase() === labelRes.text.toLowerCase() || !detailRes.text;

      return {
        id: `step-${idx}`,
        order: idx + 1,
        label: labelRes.text || `Step ${idx + 1}`,
        detail: redundantDetail ? undefined : detailRes.text,
        symbol: normalizeSymbolFallback(
          `${cue.title} ${step.label} ${step.description}`,
          idx === cue.steps.slice(0, 4).length - 1 ? "completion" : "action",
        ),
      };
    });

    return {
      kind: "process",
      title: titleRes.text || "Process",
      steps,
      wasCondensed,
    };
  }

  if (cue.type === "comparison") {
    let wasCondensed = false;
    const titleRes = condensePhrase(cue.title, 7, 42);
    const leftHead = condensePhrase(cue.left.label, 3, 20);
    const rightHead = condensePhrase(cue.right.label, 3, 20);
    const leftTokens = splitComparisonTokens(cue.left.value);
    const rightTokens = splitComparisonTokens(cue.right.value);

    if (
      titleRes.condensed ||
      leftHead.condensed ||
      rightHead.condensed ||
      leftTokens.condensed ||
      rightTokens.condensed
    ) {
      wasCondensed = true;
    }

    return {
      kind: "comparison",
      title: titleRes.text || "Comparison",
      left: {
        id: "left",
        heading: leftHead.text || "Option A",
        tokens: leftTokens.tokens.length > 0 ? leftTokens.tokens : ["Key option"],
        numericValue: extractNumericMetric(`${cue.left.label} ${cue.left.value}`),
        symbol: normalizeSymbolFallback(
          `${cue.title} ${cue.left.label} ${cue.left.value}`,
          "conceptual",
        ),
      },
      right: {
        id: "right",
        heading: rightHead.text || "Option B",
        tokens: rightTokens.tokens.length > 0 ? rightTokens.tokens : ["Alternative"],
        numericValue: extractNumericMetric(`${cue.right.label} ${cue.right.value}`),
        symbol: normalizeSymbolFallback(
          `${cue.title} ${cue.right.label} ${cue.right.value}`,
          "action",
        ),
      },
      wasCondensed,
    };
  }

  if (cue.type === "timeline") {
    let wasCondensed = cue.points.length > 4;
    const titleRes = condensePhrase(cue.title, 7, 42);
    if (titleRes.condensed) wasCondensed = true;

    const milestones: TimelineMilestoneModel[] = cue.points.slice(0, 4).map((pt, idx) => {
      const markerRes = condensePhrase(pt.label, 2, 14);
      const labelRes = condensePhrase(pt.description, 6, 36);
      if (markerRes.condensed || labelRes.condensed) wasCondensed = true;

      return {
        id: `milestone-${idx}`,
        marker: markerRes.text || `T${idx + 1}`,
        label: labelRes.text || markerRes.text,
        symbol: normalizeSymbolFallback(
          `${cue.title} ${pt.label} ${pt.description}`,
          "conceptual",
        ),
      };
    });

    return {
      kind: "timeline",
      title: titleRes.text || "Timeline",
      milestones,
      wasCondensed,
    };
  }

  // fact-card
  const labelRes = condensePhrase(cue.title, 5, 28);
  const heroRes = condensePhrase(cue.value, 5, 24);
  const supportRes = condensePhrase(cue.explanation, 9, 58);

  return {
    kind: "fact-card",
    label: labelRes.text || "Key Fact",
    heroValue: heroRes.text || "Key Takeaway",
    supportingLine: supportRes.text || "Core concept summary",
    gaugeRatio: extractFactGaugeRatio(cue.value),
    symbol: normalizeSymbolFallback(
      `${cue.title} ${cue.value} ${cue.explanation}`,
      "quantitative",
    ),
    wasCondensed: labelRes.condensed || heroRes.condensed || supportRes.condensed,
  };
}
