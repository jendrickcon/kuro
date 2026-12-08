import type { VisualCue } from "@contracts/episode.schema";
import { VISUAL_SYMBOLS } from "@/lib/experience/visual-icons";
import {
  computeProgressiveBarRatio,
  formatProgressiveHeroValue,
  normalizeVisualCue,
  type FactVisualModel,
} from "@/lib/experience/visual-presentation";

type FactCardCue = Extract<VisualCue, { type: "fact-card" }>;

export function FactCardVisual({
  cue,
  model,
  turnProgress = 1,
}: {
  cue?: FactCardCue;
  model?: FactVisualModel;
  turnProgress?: number;
}) {
  const resolved: FactVisualModel =
    model ?? (normalizeVisualCue(cue!) as FactVisualModel);
  const symbolDef = VISUAL_SYMBOLS[resolved.symbol];
  const radius = 21;
  const circumference = Math.PI * 2 * radius;
  const targetPct = Math.round((resolved.gaugeRatio ?? 0.72) * 100);
  const activePct = computeProgressiveBarRatio(targetPct, turnProgress);
  const dashOffset = Math.round((1 - activePct / 100) * circumference * 10) / 10;
  const displayedHeroValue = formatProgressiveHeroValue(resolved.heroValue, turnProgress);

  return (
    <div
      data-visual-diagram="fact-card"
      data-gauge-pct={activePct}
      className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85 px-2.5 py-2"
    >
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
        <svg viewBox="0 0 52 52" aria-hidden="true" className="h-12 w-12 -rotate-90">
          <circle
            cx="26"
            cy="26"
            r={radius}
            fill="var(--kuro-studio-accent-soft, rgba(255,255,255,0.06))"
            stroke="var(--kuro-studio-border, rgba(255,255,255,0.16))"
            strokeWidth="3.5"
          />
          <circle
            cx="26"
            cy="26"
            r={radius}
            fill="none"
            stroke="var(--active-host-accent, #FF7A4D)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={Math.round(circumference * 10) / 10}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <svg
          viewBox={symbolDef.viewBox}
          aria-hidden="true"
          data-kuro-symbol={resolved.symbol}
          className="absolute h-5 w-5 text-[var(--kuro-studio-ink)]"
        >
          {symbolDef.paths.map((p, idx) => (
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
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="whitespace-normal break-words text-[10.5px] leading-snug font-bold tracking-wide text-[var(--kuro-studio-accent-ink)]">
          {resolved.label}
        </h3>
        <p className="font-mono-kuro whitespace-normal break-words text-base leading-snug font-extrabold tracking-tight text-[var(--kuro-studio-ink)] sm:text-lg">
          {displayedHeroValue}
        </p>
        <p className="whitespace-normal break-words text-[10.5px] leading-snug font-medium text-[var(--kuro-studio-muted)]">
          {resolved.supportingLine}
        </p>
      </div>
    </div>
  );
}
