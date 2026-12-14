import type { VisualCue } from "@contracts/episode.schema";
import { VisualSymbolSvg } from "@/components/kuro/visuals/visual-symbol-svg";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";
import {
  clampTurnProgress,
  computeSequentialStepReveal,
  normalizeVisualCue,
  type TimelineVisualModel,
} from "@/lib/experience/visual-presentation";

type TimelineCue = Extract<VisualCue, { type: "timeline" }>;

export function TimelineVisual({
  cue,
  model,
  turnProgress = 1,
  artStyle = "editorial-vector",
  castStyle = "classic",
  reducedMotion = false,
}: {
  cue?: TimelineCue;
  model?: TimelineVisualModel;
  turnProgress?: number;
  artStyle?: StudioArtStyle;
  castStyle?: StudioCastStyle;
  reducedMotion?: boolean;
}) {
  const resolved: TimelineVisualModel =
    model ?? (normalizeVisualCue(cue!) as TimelineVisualModel);
  const milestones = resolved.milestones.slice(0, 4);
  const count = Math.max(2, milestones.length);
  const clamped = clampTurnProgress(turnProgress);
  const { activeCount, currentIndex } = computeSequentialStepReveal(milestones.length, clamped);
  const activeLineX = 28 + Math.round(264 * Math.min(1, clamped / 0.72));
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const cardRadius = isPixel ? "rounded-none" : isClay ? "rounded-xl" : "rounded-lg";

  return (
    <div
      data-visual-diagram="timeline"
      data-milestone-count={milestones.length}
      data-active-step-count={activeCount}
      className="space-y-1.5"
    >
      <h3
        className={`whitespace-normal break-words text-xs leading-snug font-extrabold text-[var(--kuro-studio-ink)] sm:text-[13px] ${
          isPixel ? "font-mono tracking-tight" : "font-display"
        }`}
      >
        {resolved.title}
      </h3>

      <svg viewBox="0 0 320 20" aria-hidden="true" className="h-5 w-full">
        <line
          x1="28"
          y1="10"
          x2="292"
          y2="10"
          stroke="var(--kuro-visual-track-bg, rgba(255,255,255,0.22))"
          strokeWidth="2.2"
          strokeLinecap={isPixel ? "square" : "round"}
        />
        <line
          x1="28"
          y1="10"
          x2={Math.max(28, activeLineX)}
          y2="10"
          stroke="var(--kuro-visual-accent, var(--active-host-accent, #FF7A4D))"
          strokeWidth="2.4"
          strokeLinecap={isPixel ? "square" : "round"}
        />
        {milestones.map((m, idx) => {
          const cx = 28 + (idx * 264) / Math.max(1, count - 1);
          const isRevealed = idx < activeCount;
          const isCurrent = idx === currentIndex;
          return (
            <g key={m.id} opacity={isRevealed ? 1 : 0.45}>
              {isPixel ? (
                <rect
                  x={cx - (isCurrent ? 6 : 5)}
                  y={10 - (isCurrent ? 6 : 5)}
                  width={isCurrent ? 12 : 10}
                  height={isCurrent ? 12 : 10}
                  fill="var(--kuro-visual-node-active-bg, #14172E)"
                  stroke="var(--kuro-visual-accent, #FFD166)"
                  strokeWidth="2"
                />
              ) : (
                <>
                  <circle
                    cx={cx}
                    cy="10"
                    r={isCurrent ? "7" : "6"}
                    fill="var(--kuro-visual-node-active-bg, var(--kuro-studio-surface, #14100E))"
                    stroke="var(--kuro-visual-accent, var(--active-host-accent, #FF7A4D))"
                    strokeWidth="2"
                  />
                  <circle cx={cx} cy="10" r="2.4" fill="var(--kuro-studio-ink, #FAF6EF)" />
                </>
              )}
            </g>
          );
        })}
      </svg>

      <div
        className={`grid gap-1 ${
          count === 2 ? "grid-cols-2" : count === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
        }`}
      >
        {milestones.map((m, idx) => {
          const isRevealed = idx < activeCount;
          const isCurrent = idx === currentIndex;
          return (
            <div
              key={m.id}
              data-kuro-diagram-node="timeline"
              data-node-active={isRevealed ? "true" : "false"}
              className={`min-w-0 border px-1.5 py-1 transition-opacity duration-200 ${cardRadius} ${
                isCurrent
                  ? "border-[var(--kuro-visual-accent,var(--active-host-accent,var(--kuro-accent)))] bg-[var(--kuro-visual-node-active-bg,var(--kuro-studio-surface))]"
                  : "border-[var(--kuro-visual-node-border,var(--kuro-studio-border))] bg-[var(--kuro-visual-node-bg,var(--kuro-studio-surface))]"
              } ${isRevealed ? "opacity-100" : "opacity-45"}`}
            >
              <div className="flex items-center gap-1">
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center bg-[var(--kuro-studio-accent-soft)] ${
                    isPixel ? "rounded-none" : "rounded"
                  }`}
                >
                  <VisualSymbolSvg
                    name={m.symbol}
                    artStyle={artStyle}
                    castStyle={castStyle}
                    turnProgress={turnProgress}
                    reducedMotion={reducedMotion}
                    className="h-3 w-3"
                  />
                </span>
                <span className="font-mono-kuro whitespace-normal break-words text-[9.5px] leading-snug font-bold text-[var(--kuro-studio-accent-ink)]">
                  {m.marker}
                </span>
              </div>
              <p className="mt-0.5 whitespace-normal break-words text-[10.5px] leading-snug font-bold text-[var(--kuro-studio-ink)]">
                {m.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
