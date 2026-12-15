import type { VisualCue } from "@contracts/episode.schema";
import { VisualSymbolSvg } from "@/components/kuro/visuals/visual-symbol-svg";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";
import {
  computeProgressiveBarRatio,
  normalizeVisualCue,
  type ComparisonSideModel,
  type ComparisonVisualModel,
} from "@/lib/experience/visual-presentation";

type ComparisonCue = Extract<VisualCue, { type: "comparison" }>;

function resolveRatio(left: ComparisonSideModel, right: ComparisonSideModel): [number, number] {
  if (
    typeof left.numericValue === "number" &&
    typeof right.numericValue === "number" &&
    left.numericValue + right.numericValue > 0
  ) {
    const sum = left.numericValue + right.numericValue;
    return [
      Math.max(22, Math.min(82, Math.round((left.numericValue / sum) * 100))),
      Math.max(22, Math.min(82, Math.round((right.numericValue / sum) * 100))),
    ];
  }
  return [58, 72];
}

export function ComparisonVisual({
  cue,
  model,
  turnProgress = 1,
  artStyle = "editorial-vector",
  castStyle = "classic",
  reducedMotion = false,
}: {
  cue?: ComparisonCue;
  model?: ComparisonVisualModel;
  turnProgress?: number;
  artStyle?: StudioArtStyle;
  castStyle?: StudioCastStyle;
  reducedMotion?: boolean;
}) {
  const resolved: ComparisonVisualModel =
    model ?? (normalizeVisualCue(cue!) as ComparisonVisualModel);
  const [leftPct, rightPct] = resolveRatio(resolved.left, resolved.right);
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const cardRadius = isPixel ? "rounded-none" : isClay ? "rounded-xl" : "rounded-lg";

  const sides = [
    {
      side: resolved.left,
      pct: computeProgressiveBarRatio(leftPct, turnProgress),
      accentHex: "var(--kuro-visual-accent, var(--active-host-accent, #FF7A4D))",
    },
    {
      side: resolved.right,
      pct: computeProgressiveBarRatio(rightPct, turnProgress),
      accentHex: "var(--kuro-visual-accent-2, var(--kuro-studio-cyan, #38E8FF))",
    },
  ];

  const [leftSide, rightSide] = sides;

  function renderSideCard(entry: (typeof sides)[number]) {
    return (
      <div
        data-kuro-diagram-node={`comparison-${entry.side.id}`}
        data-bar-pct={entry.pct}
        className={`min-w-0 border border-[var(--kuro-visual-node-border,var(--kuro-studio-border))] border-t-3 bg-[var(--kuro-visual-node-bg,var(--kuro-studio-surface))] px-2 py-1.5 ${cardRadius}`}
        style={{ borderTopColor: entry.accentHex }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--kuro-studio-accent-soft)] ${
              isPixel ? "rounded-none" : "rounded-md"
            }`}
          >
            <VisualSymbolSvg
              name={entry.side.symbol}
              artStyle={artStyle}
              castStyle={castStyle}
              turnProgress={turnProgress}
              reducedMotion={reducedMotion}
              className="h-3.5 w-3.5"
            />
          </span>
          <p className="whitespace-normal break-words text-[11px] leading-snug font-extrabold text-[var(--kuro-studio-ink)]">
            {entry.side.heading}
          </p>
        </div>

        <svg
          viewBox="0 0 100 6"
          aria-hidden="true"
          className={`my-1.5 h-1.5 w-full overflow-hidden ${isPixel ? "rounded-none" : "rounded-full"}`}
        >
          <rect
            x="0"
            y="0"
            width="100"
            height="6"
            rx={isPixel ? 0 : 3}
            fill="var(--kuro-visual-track-bg, rgba(255,255,255,0.14))"
          />
          <rect x="0" y="0" width={entry.pct} height="6" rx={isPixel ? 0 : 3} fill={entry.accentHex} />
        </svg>

        <ul className="space-y-0.5">
          {entry.side.tokens.slice(0, 3).map((token, tIdx) => (
            <li
              key={tIdx}
              className="whitespace-normal break-words text-[10px] leading-snug font-medium text-[var(--kuro-studio-muted)]"
            >
              {token}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div data-visual-diagram="comparison" data-side-count="2" className="space-y-1.5">
      <h3
        className={`whitespace-normal break-words text-xs leading-snug font-extrabold text-[var(--kuro-studio-ink)] sm:text-[13px] ${
          isPixel ? "font-mono tracking-tight" : "font-display"
        }`}
      >
        {resolved.title}
      </h3>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5">
        {renderSideCard(leftSide)}

        <div className="flex items-center justify-center" aria-hidden="true">
          <span
            className={`font-mono-kuro inline-flex h-6 w-6 items-center justify-center border border-[var(--kuro-visual-node-border,var(--kuro-studio-border))] bg-[var(--kuro-visual-node-active-bg,var(--kuro-studio-surface))] text-[9.5px] font-extrabold text-[var(--kuro-studio-ink)] ${
              isPixel ? "rounded-none" : "rounded-full"
            }`}
          >
            VS
          </span>
        </div>

        {renderSideCard(rightSide)}
      </div>
    </div>
  );
}
