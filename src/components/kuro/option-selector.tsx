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
              className={`kuro-interactive kuro-hw-press min-h-11 min-w-0 rounded-xl border ${
                isThreeColumn ? "px-2 py-2 sm:px-3" : "px-3 py-2"
              } text-left text-xs disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${
                isSelected
                  ? "border-[#FAF7F2] bg-[#FAF7F2] text-[#141210] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_4px_14px_rgba(0,0,0,0.28)]"
                  : "kuro-hw-well border-[#FAF7F2]/10 bg-[#141210] text-[#B8A897] hover:border-[#FAF7F2]/25 hover:text-[#FAF7F2]"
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
                      ? "text-[#4A4038]"
                      : "text-[#8D7E70]"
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
