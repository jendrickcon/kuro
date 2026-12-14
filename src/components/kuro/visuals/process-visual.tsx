import type { VisualCue } from "@contracts/episode.schema";
import { VISUAL_SYMBOLS, type VisualSymbolName } from "@/lib/experience/visual-icons";
import {
  computeSequentialStepReveal,
  normalizeVisualCue,
  type ProcessVisualModel,
} from "@/lib/experience/visual-presentation";

type ProcessCue = Extract<VisualCue, { type: "process" }>;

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

export function ProcessVisual({
  cue,
  model,
  turnProgress = 1,
}: {
  cue?: ProcessCue;
  model?: ProcessVisualModel;
  turnProgress?: number;
}) {
  const resolved: ProcessVisualModel =
    model ?? (normalizeVisualCue(cue!) as ProcessVisualModel);
  const steps = resolved.steps.slice(0, 4);
  const isCompactThree = steps.length <= 3;
  const { activeCount, currentIndex } = computeSequentialStepReveal(steps.length, turnProgress);

  return (
    <div
      data-visual-diagram="process"
      data-step-count={steps.length}
      data-active-step-count={activeCount}
      className="space-y-1.5"
    >
      <h3 className="font-display whitespace-normal break-words text-xs leading-snug font-extrabold text-[var(--kuro-studio-ink)] sm:text-[13px]">
        {resolved.title}
      </h3>

      {isCompactThree ? (
        <div className="flex items-stretch gap-1">
          {steps.map((step, index) => {
            const isRevealed = index < activeCount;
            const isCurrent = index === currentIndex;
            return (
              <div key={step.id} className="flex min-w-0 flex-1 items-center gap-1">
                <div
                  data-kuro-diagram-node="process"
                  data-node-active={isRevealed ? "true" : "false"}
                  className={`flex min-w-0 flex-1 flex-col items-center rounded-lg border px-1.5 py-1.5 text-center transition-opacity duration-200 ${
                    isCurrent
                      ? "border-[var(--active-host-accent,var(--kuro-accent))] bg-[var(--kuro-studio-surface)]"
                      : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85"
                  } ${isRevealed ? "opacity-100" : "opacity-45"}`}
                >
                  <div className="mb-1 flex items-center gap-1">
                    <span className="font-mono-kuro inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--kuro-studio-accent-soft)] text-[10px] font-extrabold text-[var(--kuro-studio-accent-ink)]">
                      {step.order}
                    </span>
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[var(--kuro-studio-accent-soft)] text-[var(--active-host-accent,var(--kuro-studio-cyan))]">
                      <SymbolSvg name={step.symbol} className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="w-full whitespace-normal break-words text-[11px] leading-snug font-extrabold text-[var(--kuro-studio-ink)]">
                    {step.label}
                  </p>
                  {step.detail ? (
                    <p className="mt-0.5 w-full whitespace-normal break-words text-[9.5px] leading-snug text-[var(--kuro-studio-muted)]">
                      {step.detail}
                    </p>
                  ) : null}
                </div>

                {index < steps.length - 1 ? (
                  <svg
                    viewBox="0 0 12 16"
                    aria-hidden="true"
                    className={`h-4 w-2.5 shrink-0 transition-opacity duration-200 ${
                      index + 1 < activeCount
                        ? "text-[var(--active-host-accent,var(--kuro-accent))] opacity-100"
                        : "text-[var(--kuro-studio-muted)] opacity-40"
                    }`}
                  >
                    <path
                      d="M2.5 3.5L8.5 8l-6 4.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          {steps.map((step, index) => {
            const isRevealed = index < activeCount;
            const isCurrent = index === currentIndex;
            return (
              <div
                key={step.id}
                data-kuro-diagram-node="process"
                data-node-active={isRevealed ? "true" : "false"}
                className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 transition-opacity duration-200 ${
                  isCurrent
                    ? "border-[var(--active-host-accent,var(--kuro-accent))] bg-[var(--kuro-studio-surface)]"
                    : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85"
                } ${isRevealed ? "opacity-100" : "opacity-45"}`}
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--kuro-studio-accent-soft)] text-[var(--active-host-accent,var(--kuro-studio-accent-ink))]">
                  <SymbolSvg name={step.symbol} className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-normal break-words text-[11px] leading-snug font-extrabold text-[var(--kuro-studio-ink)]">
                    <span className="font-mono-kuro mr-1 text-[10px] text-[var(--kuro-studio-accent-ink)]">
                      {step.order}.
                    </span>
                    {step.label}
                  </p>
                  {step.detail ? (
                    <p className="whitespace-normal break-words text-[9.5px] leading-snug text-[var(--kuro-studio-muted)]">
                      {step.detail}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
