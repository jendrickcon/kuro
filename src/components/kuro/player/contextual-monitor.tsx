"use client";

import { useEffect, useRef } from "react";
import { VisualCueSchema, type VisualCue } from "@contracts/episode.schema";
import { ComparisonVisual } from "@/components/kuro/visuals/comparison-visual";
import { FactCardVisual } from "@/components/kuro/visuals/fact-card-visual";
import { ProcessVisual } from "@/components/kuro/visuals/process-visual";
import { TimelineVisual } from "@/components/kuro/visuals/timeline-visual";
import type { CameraAnchor } from "@/lib/experience/editorial-shot-selector";
import type { StudioArtStyle } from "@/lib/experience/studio-style";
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
  turnProgress?: number;
  reducedMotion?: boolean;
}

/**
 * Top safe-zone contextual display in Depth Plane 2 (`data-kuro-slot="contextual-visual"`).
 * Renders atmospheric equalizer silhouette when `visualCue.type === "none"` and static,
 * non-scrolling SVG-first frosted broadcast HUD diagrams matched to active `artStyle`.
 */
export function ContextualMonitor({
  visualCue,
  isPlaying,
  priority = "speaker",
  speakerAnchor = "closeup-center",
  artStyle = "editorial-vector",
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
      console.warn("ContextualMonitor received an invalid visualCue; using ambient view.", parsed.error);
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

  return (
    <aside
      aria-label={CUE_LABELS[safeCue.type]}
      data-kuro-slot="contextual-visual"
      data-cue-type={safeCue.type}
      data-visual-priority={priority}
      data-visual-side={visualSide}
      data-visual-static="true"
      data-art-style={artStyle}
      data-turn-progress={effectiveProgress.toFixed(2)}
      className={`kuro-visual-card-3d kuro-visual-hud kuro-visual-hud--${artStyle} kuro-visual-hud-enter pointer-events-auto w-full rounded-[var(--kuro-radius-lg)] border p-2 shadow-lg`}
    >
      <div className="mb-1 flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--active-host-accent,var(--kuro-accent))]"
          />
          <span>{CUE_LABELS[safeCue.type]}</span>
        </span>
        <span
          aria-hidden="true"
          className={`h-1 w-14 overflow-hidden rounded-full ${
            artStyle === "sketchbook" ? "bg-[rgba(30,27,36,0.14)]" : "bg-white/12"
          }`}
        >
          <span
            className="block h-full rounded-full bg-[var(--active-host-accent,var(--kuro-accent))]"
            style={{ width: `${Math.round(effectiveProgress * 100)}%` }}
          />
        </span>
      </div>

      <div
        data-kuro-visual-surface="static"
        className={`min-w-0 overflow-hidden rounded-[var(--kuro-radius-md)] border p-2 ${
          artStyle === "sketchbook"
            ? "border-[rgba(30,27,36,0.22)] bg-[rgba(250,246,235,0.88)] text-[#1E1B24]"
            : "border-white/10 bg-[oklch(0.11_0.016_48/0.52)] text-[var(--kuro-studio-ink)]"
        }`}
      >
        {model.kind === "comparison" ? (
          <ComparisonVisual model={model} turnProgress={effectiveProgress} />
        ) : null}
        {model.kind === "timeline" ? (
          <TimelineVisual model={model} turnProgress={effectiveProgress} />
        ) : null}
        {model.kind === "process" ? (
          <ProcessVisual model={model} turnProgress={effectiveProgress} />
        ) : null}
        {model.kind === "fact-card" ? (
          <FactCardVisual model={model} turnProgress={effectiveProgress} />
        ) : null}
      </div>
    </aside>
  );
}
