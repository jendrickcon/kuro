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

/**
 * Accessible rounded-full pill option selector (`WP-013C`):
 * - Clean labels without leading checkmark/circle prefixes (`aria-pressed` + warm-white active contrast)
 * - Inline parenthetical duration hints (`Quick (~1 min)`, `Balanced (~3 min)`, `Deep Dive (~5 min)`)
 * - 44px touch targets, 1-row fit at 390px & 1280px, clean 2-row wrap at 320px with zero truncation
 */
export function OptionSelector<T extends string | number>({
  legend,
  options,
  selected,
  disabled = false,
  onSelect,
}: OptionSelectorProps<T>) {
  const isThreeColumn = options.length === 3;
  const hasHints = options.some((opt) => Boolean(opt.hint));

  const groupLayoutClass =
    hasHints && isThreeColumn
      ? "flex flex-wrap gap-1 sm:grid sm:grid-cols-3 sm:gap-2"
      : isThreeColumn
        ? "grid grid-cols-3 gap-1.5 sm:gap-2"
        : "grid grid-cols-2 gap-2";

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-bold text-[var(--kuro-studio-ink)]">{legend}</legend>
      <div className={groupLayoutClass}>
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
              className={`kuro-interactive kuro-hw-press inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border text-center font-semibold disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${
                hasHints && isThreeColumn
                  ? "flex-1 basis-auto whitespace-nowrap px-2 py-2 text-[11px] sm:px-3"
                  : isThreeColumn
                    ? "px-2.5 py-2 text-xs sm:px-3"
                    : "px-3.5 py-2 text-xs"
              } ${
                isSelected
                  ? "border-[#FAF7F2] bg-[#FAF7F2] text-[#141210] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_4px_14px_rgba(0,0,0,0.28)]"
                  : "kuro-hw-well border-[#FAF7F2]/10 bg-[#141210] text-[#B8A897] hover:border-[#FAF7F2]/25 hover:text-[#FAF7F2]"
              }`}
            >
              <span className="inline-flex items-baseline justify-center gap-0.5 whitespace-nowrap sm:gap-1">
                <span>{opt.label}</span>
                {opt.hint ? (
                  <span
                    className={`font-normal text-[10px] opacity-75 sm:text-[12px] ${
                      isSelected ? "text-[#3D342D]" : "text-[#9A8C7E]"
                    }`}
                  >
                    ({opt.hint})
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
