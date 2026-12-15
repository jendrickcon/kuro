import type { VisualCue } from "@contracts/episode.schema";
import { VisualSymbolSvg } from "@/components/kuro/visuals/visual-symbol-svg";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";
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
  artStyle = "editorial-vector",
  castStyle = "classic",
  reducedMotion = false,
}: {
  cue?: FactCardCue;
  model?: FactVisualModel;
  turnProgress?: number;
  artStyle?: StudioArtStyle;
  castStyle?: StudioCastStyle;
  reducedMotion?: boolean;
}) {
  const resolved: FactVisualModel =
    model ?? (normalizeVisualCue(cue!) as FactVisualModel);
  const radius = 21;
  const circumference = Math.PI * 2 * radius;
  const targetPct = Math.round((resolved.gaugeRatio ?? 0.72) * 100);
  const activePct = computeProgressiveBarRatio(targetPct, turnProgress);
  const dashOffset = Math.round((1 - activePct / 100) * circumference * 10) / 10;
  const displayedHeroValue = formatProgressiveHeroValue(resolved.heroValue, turnProgress);
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const cardRadius = isPixel ? "rounded-none" : isClay ? "rounded-xl" : "rounded-lg";

  return (
    <div
      data-visual-diagram="fact-card"
      data-gauge-pct={activePct}
      className={`flex min-w-0 items-center gap-2.5 border border-[var(--kuro-visual-node-border,var(--kuro-studio-border))] bg-[var(--kuro-visual-node-bg,var(--kuro-studio-surface))] px-2.5 py-2 ${cardRadius}`}
    >
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
        <svg viewBox="0 0 52 52" aria-hidden="true" className="h-12 w-12 -rotate-90">
          <circle
            cx="26"
            cy="26"
            r={radius}
            fill="var(--kuro-studio-accent-soft, rgba(255,255,255,0.06))"
            stroke="var(--kuro-visual-track-bg, rgba(255,255,255,0.16))"
            strokeWidth="3.5"
          />
          <circle
            cx="26"
            cy="26"
            r={radius}
            fill="none"
            stroke="var(--kuro-visual-accent, var(--active-host-accent, #FF7A4D))"
            strokeWidth="3.5"
            strokeLinecap={isPixel ? "square" : "round"}
            strokeDasharray={Math.round(circumference * 10) / 10}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <VisualSymbolSvg
          name={resolved.symbol}
          artStyle={artStyle}
          castStyle={castStyle}
          turnProgress={turnProgress}
          reducedMotion={reducedMotion}
          className="absolute h-5 w-5"
        />
      </div>

      <div className="min-w-0 flex-1">
        <h3
          className={`whitespace-normal break-words text-[10.5px] leading-snug font-bold tracking-wide text-[var(--kuro-studio-accent-ink)] ${
            isPixel ? "font-mono uppercase" : ""
          }`}
        >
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
