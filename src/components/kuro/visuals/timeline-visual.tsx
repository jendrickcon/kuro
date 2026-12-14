import type { VisualCue } from "@contracts/episode.schema";
import { VISUAL_SYMBOLS, type VisualSymbolName } from "@/lib/experience/visual-icons";
import {
  clampTurnProgress,
  computeSequentialStepReveal,
  normalizeVisualCue,
  type TimelineVisualModel,
} from "@/lib/experience/visual-presentation";

type TimelineCue = Extract<VisualCue, { type: "timeline" }>;

function SymbolSvg({ name, className = "h-3 w-3" }: { name: VisualSymbolName; className?: string }) {
  const def = VISUAL_SYMBOLS[name];
  return (
    <svg viewBox={def.viewBox} aria-hidden="true" className={className} data-kuro-symbol={name}>
      {def.paths.map((p, idx) => (
        <path
          key={idx}
          d={p.d}
          fill={p.fill ?? "none"}
          stroke={p.stroke ?? "currentColor"}
          strokeWidth={p.strokeWidth ?? 1.9}
          strokeLinecap={p.lineCap ?? "round"}
          strokeLinejoin={p.lineJoin ?? "round"}
        />
      ))}
    </svg>
  );
}

export function TimelineVisual({
  cue,
  model,
  turnProgress = 1,
}: {
  cue?: TimelineCue;
  model?: TimelineVisualModel;
  turnProgress?: number;
}) {
  const resolved: TimelineVisualModel =
    model ?? (normalizeVisualCue(cue!) as TimelineVisualModel);
  const milestones = resolved.milestones.slice(0, 4);
  const count = Math.max(2, milestones.length);
  const clamped = clampTurnProgress(turnProgress);
  const { activeCount, currentIndex } = computeSequentialStepReveal(milestones.length, clamped);
  const activeLineX = 28 + Math.round(264 * Math.min(1, clamped / 0.72));

  return (
    <div
      data-visual-diagram="timeline"
      data-milestone-count={milestones.length}
      data-active-step-count={activeCount}
      className="space-y-1.5"
    >
      <h3 className="font-display whitespace-normal break-words text-xs leading-snug font-extrabold text-[var(--kuro-studio-ink)] sm:text-[13px]">
        {resolved.title}
      </h3>

      {/* Static SVG timeline track with deterministic turn-progress milestone stops */}
      <svg viewBox="0 0 320 20" aria-hidden="true" className="h-5 w-full">
        <line
          x1="28"
          y1="10"
          x2="292"
          y2="10"
          stroke="var(--kuro-studio-border, rgba(255,255,255,0.22))"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="10"
          x2={Math.max(28, activeLineX)}
          y2="10"
          stroke="var(--active-host-accent, #FF7A4D)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {milestones.map((m, idx) => {
          const cx = 28 + (idx * 264) / Math.max(1, count - 1);
          const isRevealed = idx < activeCount;
          const isCurrent = idx === currentIndex;
          return (
            <g key={m.id} opacity={isRevealed ? 1 : 0.45}>
              <circle
                cx={cx}
                cy="10"
                r={isCurrent ? "7" : "6"}
                fill="var(--kuro-studio-surface, #14100E)"
                stroke="var(--active-host-accent, #FF7A4D)"
                strokeWidth="2"
              />
              <circle cx={cx} cy="10" r="2.4" fill="var(--kuro-studio-ink, #FAF6EF)" />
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
              className={`min-w-0 rounded-lg border px-1.5 py-1 transition-opacity duration-200 ${
                isCurrent
                  ? "border-[var(--active-host-accent,var(--kuro-accent))] bg-[var(--kuro-studio-surface)]"
                  : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85"
              } ${isRevealed ? "opacity-100" : "opacity-45"}`}
            >
              <div className="flex items-center gap-1">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[var(--kuro-studio-accent-soft)] text-[var(--kuro-studio-accent-ink)]">
                  <SymbolSvg name={m.symbol} className="h-3 w-3" />
                </span>
                <span className="font-mono-kuro whitespace-normal break-words text-[10px] leading-snug font-extrabold text-[var(--kuro-studio-accent-ink)]">
                  {m.marker}
                </span>
              </div>
              <p className="mt-0.5 whitespace-normal break-words text-[10px] leading-snug font-medium text-[var(--kuro-studio-ink)]">
                {m.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
