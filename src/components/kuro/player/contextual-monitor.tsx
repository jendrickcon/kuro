"use client";

import { useEffect, useRef } from "react";
import { VisualCueSchema, type VisualCue } from "@contracts/episode.schema";
import { ComparisonVisual } from "@/components/kuro/visuals/comparison-visual";
import { FactCardVisual } from "@/components/kuro/visuals/fact-card-visual";
import { ProcessVisual } from "@/components/kuro/visuals/process-visual";
import { TimelineVisual } from "@/components/kuro/visuals/timeline-visual";
import { isLightPaperVisualStyle } from "@/components/kuro/visuals/visual-symbol-svg";
import type { CameraAnchor } from "@/lib/experience/editorial-shot-selector";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";
import {
  clampTurnProgress,
  normalizeVisualCue,
} from "@/lib/experience/visual-presentation";

const CUE_LABELS: Record<Exclude<VisualCue["type"], "none">, string> = {
  comparison: "Comparison",
  timeline: "Timeline",
  process: "Process",
  "fact-card": "Key Fact",
};

export interface ContextualMonitorProps {
  visualCue: unknown;
  isPlaying: boolean;
  priority?: "visual" | "speaker" | "cast";
  speakerAnchor?: CameraAnchor;
  artStyle?: StudioArtStyle;
  castStyle?: StudioCastStyle;
  turnProgress?: number;
  reducedMotion?: boolean;
}

/**
 * Top safe-zone contextual display in Depth Plane 2 (`data-kuro-slot="contextual-visual"`).
 * Renders atmospheric equalizer silhouette when `visualCue.type === "none"` and translucent,
 * non-scrolling per-Art-Style + Noir broadcast HUD diagrams (`0.72–0.84` alpha) so the live
 * panoramic studio softly bleeds through behind the diagram without obscuring the hosts.
 */
export function ContextualMonitor({
  visualCue,
  isPlaying,
  priority = "speaker",
  speakerAnchor = "closeup-center",
  artStyle = "editorial-vector",
  castStyle = "classic",
  turnProgress = 1,
  reducedMotion = false,
}: ContextualMonitorProps) {
  const effectiveProgress = reducedMotion ? 1 : clampTurnProgress(turnProgress);
  const warnedRef = useRef(false);
  const parsed = VisualCueSchema.safeParse(visualCue);
  const safeCue: VisualCue = parsed.success ? parsed.data : { type: "none" };
  const model = normalizeVisualCue(safeCue);

  useEffect(() => {
    if (!parsed.success && !warnedRef.current && process.env.NODE_ENV === "development") {
      warnedRef.current = true;
      console.warn(
        "ContextualMonitor received an invalid visualCue; using ambient view.",
        parsed.error,
      );
    }
  }, [parsed.success, parsed.error]);

  const visualSide =
    speakerAnchor === "visual-left"
      ? "right"
      : speakerAnchor === "visual-right"
        ? "left"
        : "center";

  if (safeCue.type === "none" || model.kind === "none") {
    return (
      <div
        aria-hidden="true"
        data-kuro-slot="contextual-visual"
        data-cue-type="none"
        data-visual-priority={priority}
        data-visual-side="center"
        className="kuro-ambient-backdrop flex w-full items-center justify-center py-1"
      >
        <div className="kuro-ambient-equalizer-pill flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3 py-1">
          <div className={`kuro-standby-wave ${isPlaying ? "kuro-standby-wave--active" : ""}`}>
            <span className="kuro-standby-bar" />
            <span className="kuro-standby-bar" />
            <span className="kuro-standby-bar" />
            <span className="kuro-standby-bar" />
            <span className="kuro-standby-bar" />
          </div>
        </div>
      </div>
    );
  }

  const isNoir = castStyle === "noir";
  const isLightPaper = isLightPaperVisualStyle(artStyle);
  const isPixel = artStyle === "pixel-art";
  const isPaper = artStyle === "paper-cutout";
  const isClay = artStyle === "claymation";
  const isSketch = artStyle === "sketchbook";
  const isRiso = artStyle === "risograph";

  const shellRadiusClass = isPixel
    ? "rounded-none"
    : isClay
      ? "rounded-[22px]"
      : isSketch || isRiso || isPaper
        ? "rounded-xl"
        : "rounded-[18px]";

  const innerRadiusClass = isPixel ? "rounded-none" : isClay ? "rounded-[15px]" : "rounded-lg";

  const indicatorColor = isNoir
    ? "#DC2626"
    : isPixel
      ? "#5CE1E6"
      : isRiso
        ? "#FF5238"
        : isSketch
          ? "#D94B2B"
          : isPaper
            ? "#2563EB"
            : isClay
              ? "#C44D2C"
              : "var(--active-host-accent, var(--kuro-accent))";

  return (
    <aside
      aria-label={CUE_LABELS[safeCue.type]}
      data-kuro-slot="contextual-visual"
      data-cue-type={safeCue.type}
      data-visual-priority={priority}
      data-visual-side={visualSide}
      data-visual-static="true"
      data-art-style={artStyle}
      data-cast-style={castStyle}
      data-visual-surface-tone={isLightPaper ? "light-paper" : "dark-glass"}
      data-turn-progress={effectiveProgress.toFixed(2)}
      className={`kuro-visual-card-3d kuro-visual-hud kuro-visual-hud--${artStyle} ${
        isNoir ? "kuro-visual-hud--noir" : ""
      } kuro-visual-hud-enter pointer-events-auto relative w-full overflow-visible border p-2.5 shadow-lg ${shellRadiusClass}`}
    >
      {/* Paper Cutout: Two Diagonal Translucent Masking-Tape Strips */}
      {isPaper ? (
        <div
          aria-hidden="true"
          data-visual-paper-tape="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-visible"
        >
          <svg
            viewBox="0 0 60 22"
            className="absolute -top-2.5 -left-2 h-[18px] w-[46px] -rotate-[18deg] drop-shadow-[0_2px_2px_rgba(0,0,0,0.22)]"
          >
            <polygon
              points="2,2 58,1 55,20 4,19"
              fill={isNoir ? "rgba(228,228,231,0.72)" : "rgba(246,232,190,0.78)"}
              stroke={isNoir ? "rgba(82,82,91,0.28)" : "rgba(180,152,102,0.34)"}
              strokeWidth="1"
            />
          </svg>
          <svg
            viewBox="0 0 60 22"
            className="absolute -top-2.5 -right-2 h-[18px] w-[46px] rotate-[17deg] drop-shadow-[0_2px_2px_rgba(0,0,0,0.22)]"
          >
            <polygon
              points="4,1 58,2 56,19 2,20"
              fill={isNoir ? "rgba(228,228,231,0.72)" : "rgba(246,232,190,0.78)"}
              stroke={isNoir ? "rgba(82,82,91,0.28)" : "rgba(180,152,102,0.34)"}
              strokeWidth="1"
            />
          </svg>
        </div>
      ) : null}

      {/* Pixel Art: Crisp Gold Corner Accents */}
      {isPixel ? (
        <div
          aria-hidden="true"
          data-visual-pixel-corners="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          <span className="absolute top-[3px] left-[3px] h-1.5 w-1.5 bg-[#FFD166]" />
          <span className="absolute top-[3px] right-[3px] h-1.5 w-1.5 bg-[#FFD166]" />
          <span className="absolute bottom-[3px] left-[3px] h-1.5 w-1.5 bg-[#FFD166]" />
          <span className="absolute right-[3px] bottom-[3px] h-1.5 w-1.5 bg-[#FFD166]" />
        </div>
      ) : null}

      {/* Sketchbook: Vertical Red Notebook Margin Line */}
      {isSketch ? (
        <span
          aria-hidden="true"
          data-visual-sketch-margin="true"
          className="pointer-events-none absolute inset-y-1.5 left-5 z-0 w-[1.5px]"
          style={{ backgroundColor: isNoir ? "rgba(113,113,122,0.38)" : "rgba(217,75,43,0.32)" }}
        />
      ) : null}

      {/* Header Strip */}
      <div className="relative z-10 mb-1.5 flex items-center justify-between gap-2 px-0.5">
        <span
          className={`relative inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-wide ${
            isPixel ? "font-mono uppercase" : ""
          }`}
          style={{ color: "var(--kuro-studio-ink)" }}
        >
          {isSketch ? (
            <span
              aria-hidden="true"
              data-visual-sketch-highlighter="true"
              className="pointer-events-none absolute -inset-x-1.5 inset-y-0 -z-10 -rotate-[0.8deg] rounded-xs"
              style={{
                backgroundColor: isNoir ? "rgba(212,212,216,0.58)" : "rgba(253,224,71,0.45)",
              }}
            />
          ) : null}
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 ${isPixel ? "rounded-none" : "rounded-full"}`}
            style={{ backgroundColor: indicatorColor }}
          />
          <span>{CUE_LABELS[safeCue.type]}</span>
        </span>

        <span
          aria-hidden="true"
          className={`h-1.5 w-16 overflow-hidden ${isPixel ? "rounded-none" : "rounded-full"} ${
            isLightPaper ? "bg-black/12" : "bg-white/14"
          }`}
        >
          <span
            className={`block h-full ${isPixel ? "rounded-none" : "rounded-full"}`}
            style={{
              width: `${Math.round(effectiveProgress * 100)}%`,
              backgroundColor: indicatorColor,
            }}
          />
        </span>
      </div>

      {/* Inner Translucent Diagram Body */}
      <div
        data-kuro-visual-surface="static"
        className={`relative z-10 min-w-0 overflow-hidden border p-2 ${innerRadiusClass}`}
        style={{
          backgroundColor: "var(--kuro-visual-inner-bg)",
          borderColor: "var(--kuro-visual-inner-border)",
          color: "var(--kuro-studio-ink)",
        }}
      >
        {model.kind === "comparison" ? (
          <ComparisonVisual
            model={model}
            artStyle={artStyle}
            castStyle={castStyle}
            turnProgress={effectiveProgress}
            reducedMotion={reducedMotion}
          />
        ) : null}
        {model.kind === "timeline" ? (
          <TimelineVisual
            model={model}
            artStyle={artStyle}
            castStyle={castStyle}
            turnProgress={effectiveProgress}
            reducedMotion={reducedMotion}
          />
        ) : null}
        {model.kind === "process" ? (
          <ProcessVisual
            model={model}
            artStyle={artStyle}
            castStyle={castStyle}
            turnProgress={effectiveProgress}
            reducedMotion={reducedMotion}
          />
        ) : null}
        {model.kind === "fact-card" ? (
          <FactCardVisual
            model={model}
            artStyle={artStyle}
            castStyle={castStyle}
            turnProgress={effectiveProgress}
            reducedMotion={reducedMotion}
          />
        ) : null}
      </div>
    </aside>
  );
}
