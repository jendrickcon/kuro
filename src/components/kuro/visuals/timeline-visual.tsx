import type { VisualCue } from "@contracts/episode.schema";
import { VISUAL_SYMBOLS, type VisualSymbolName } from "@/lib/experience/visual-icons";
import {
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
}: {
  cue?: TimelineCue;
  model?: TimelineVisualModel;
}) {
  const resolved: TimelineVisualModel =
    model ?? (normalizeVisualCue(cue!) as TimelineVisualModel);
  const milestones = resolved.milestones.slice(0, 4);
  const count = Math.max(2, milestones.length);

  return (
    <div data-visual-diagram="timeline" data-milestone-count={milestones.length} className="space-y-1.5">
      <h3 className="font-display truncate text-xs font-extrabold leading-tight text-[var(--kuro-studio-ink)] sm:text-[13px]">
        {resolved.title}
      </h3>

      {/* Static SVG timeline track with evenly spaced milestone stops */}
      <svg viewBox="0 0 320 20" aria-hidden="true" className="h-5 w-full">
        <line
          x1="28"
          y1="10"
          x2="292"
          y2="10"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="10"
          x2="292"
          y2="10"
          stroke="var(--active-host-accent, #FF7A4D)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        {milestones.map((m, idx) => {
          const cx = 28 + (idx * 264) / Math.max(1, count - 1);
          return (
            <g key={m.id}>
              <circle
                cx={cx}
                cy="10"
                r="6.5"
                fill="#14100E"
                stroke="var(--active-host-accent, #FF7A4D)"
                strokeWidth="2"
              />
              <circle cx={cx} cy="10" r="2.4" fill="#FAF6EF" />
            </g>
          );
        })}
      </svg>

      <div
        className={`grid gap-1 ${
          count === 2 ? "grid-cols-2" : count === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
        }`}
      >
        {milestones.map((m) => (
          <div
            key={m.id}
            data-kuro-diagram-node="timeline"
            className="min-w-0 rounded-lg border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85 px-1.5 py-1"
          >
            <div className="flex items-center gap-1">
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[var(--kuro-studio-accent-soft)] text-[var(--kuro-studio-accent-ink)]">
                <SymbolSvg name={m.symbol} className="h-3 w-3" />
              </span>
              <span className="font-mono-kuro truncate text-[10px] font-extrabold text-[var(--kuro-studio-accent-ink)]">
                {m.marker}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[10px] leading-tight font-medium text-[var(--kuro-studio-ink)]">
              {m.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
