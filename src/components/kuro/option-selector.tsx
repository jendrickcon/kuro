"use client";

export interface OptionItem<T extends string | number> {
  value: T;
  label: string;
  hint?: string;
}

export interface OptionSelectorProps<T extends string | number> {
  legend: string;
  options: readonly OptionItem<T>[];
  selected: T;
  disabled?: boolean;
  onSelect: (value: T) => void;
}

/** Accessible option selector with non-color selected cues, 44px touch targets, and 2- or 3-column fit. */
export function OptionSelector<T extends string | number>({
  legend,
  options,
  selected,
  disabled = false,
  onSelect,
}: OptionSelectorProps<T>) {
  const isThreeColumn = options.length === 3;

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-bold text-[var(--kuro-studio-ink)]">{legend}</legend>
      <div className={`grid ${isThreeColumn ? "grid-cols-3 gap-1.5 sm:gap-2" : "grid-cols-2 gap-2"}`}>
        {options.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              data-selected={isSelected}
              onClick={() => onSelect(opt.value)}
              className={`kuro-interactive min-h-11 min-w-0 rounded-xl border-2 ${
                isThreeColumn ? "px-2 py-2 sm:px-3" : "px-3 py-2"
              } text-left text-xs disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${
                isSelected
                  ? "border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                  : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)]"
              }`}
            >
              <span className="flex items-center gap-1 sm:gap-1.5 font-semibold">
                <span aria-hidden="true" className="shrink-0 text-[11px] sm:text-xs">
                  {isSelected ? "✓" : "○"}
                </span>
                <span className="truncate">{opt.label}</span>
              </span>
              {opt.hint ? (
                <span
                  className={`font-mono-kuro mt-0.5 block whitespace-nowrap ${
                    isThreeColumn ? "pl-3.5 text-[10.5px] sm:pl-4 sm:text-[11px]" : "pl-4 text-[11px]"
                  } ${
                    isSelected
                      ? "text-[var(--kuro-studio-ink-muted)]"
                      : "text-[var(--kuro-studio-muted)]"
                  }`}
                >
                  {opt.hint}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
