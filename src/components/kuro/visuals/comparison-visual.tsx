import type { VisualCue } from "@contracts/episode.schema";
import { VISUAL_SYMBOLS, type VisualSymbolName } from "@/lib/experience/visual-icons";
import {
  computeProgressiveBarRatio,
  normalizeVisualCue,
  type ComparisonSideModel,
  type ComparisonVisualModel,
} from "@/lib/experience/visual-presentation";

type ComparisonCue = Extract<VisualCue, { type: "comparison" }>;

function SymbolSvg({ name, className = "h-3.5 w-3.5" }: { name: VisualSymbolName; className?: string }) {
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
}: {
  cue?: ComparisonCue;
  model?: ComparisonVisualModel;
  turnProgress?: number;
}) {
  const resolved: ComparisonVisualModel =
    model ?? (normalizeVisualCue(cue!) as ComparisonVisualModel);
  const [leftPct, rightPct] = resolveRatio(resolved.left, resolved.right);
  const sides = [
    {
      side: resolved.left,
      pct: computeProgressiveBarRatio(leftPct, turnProgress),
      accentHex: "var(--active-host-accent, #FF7A4D)",
      borderClass: "border-t-[var(--active-host-accent,var(--kuro-accent))]",
    },
    {
      side: resolved.right,
      pct: computeProgressiveBarRatio(rightPct, turnProgress),
      accentHex: "var(--kuro-studio-cyan, #38E8FF)",
      borderClass: "border-t-[var(--kuro-studio-cyan,#38E8FF)]",
    },
  ];

  const [leftSide, rightSide] = sides;

  function renderSideCard(entry: (typeof sides)[number]) {
    return (
      <div
        data-kuro-diagram-node={`comparison-${entry.side.id}`}
        data-bar-pct={entry.pct}
        className={`min-w-0 rounded-lg border border-[var(--kuro-studio-border)] border-t-3 bg-[var(--kuro-studio-surface)]/85 px-2 py-1.5 ${entry.borderClass}`}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--kuro-studio-accent-soft)]"
            style={{ color: entry.accentHex }}
          >
            <SymbolSvg name={entry.side.symbol} className="h-3.5 w-3.5" />
          </span>
          <p className="whitespace-normal break-words text-[11px] leading-snug font-extrabold text-[var(--kuro-studio-ink)]">
            {entry.side.heading}
          </p>
        </div>

        <svg viewBox="0 0 100 6" aria-hidden="true" className="my-1.5 h-1.5 w-full overflow-hidden rounded-full">
          <rect x="0" y="0" width="100" height="6" rx="3" fill="var(--kuro-studio-border, rgba(255,255,255,0.14))" />
          <rect x="0" y="0" width={entry.pct} height="6" rx="3" fill={entry.accentHex} />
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
      <h3 className="font-display whitespace-normal break-words text-xs leading-snug font-extrabold text-[var(--kuro-studio-ink)] sm:text-[13px]">
        {resolved.title}
      </h3>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5">
        {renderSideCard(leftSide)}

        <div aria-hidden="true" className="flex flex-col items-center justify-center px-0.5">
          <span className="h-3 w-px bg-[var(--kuro-studio-border)]" />
          <span className="font-mono-kuro my-0.5 rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-1.5 py-0.5 text-[9px] font-extrabold text-[var(--kuro-studio-ink)]">
            VS
          </span>
          <span className="h-3 w-px bg-[var(--kuro-studio-border)]" />
        </div>

        {renderSideCard(rightSide)}
      </div>
    </div>
  );
}
