"use client";

export interface SpeechBubbleProps {
  message: string;
  /** Announce changes politely to screen readers; rotation itself is not announced. */
  announce?: boolean;
  className?: string;
}

/**
 * WP-012.6 presentational speech bubble.
 *
 * Pure view: no timers, no state, no data access. Two-line clamp keeps layout stable on
 * small screens. The tail points down toward the mascot beneath it.
 */
export function SpeechBubble({ message, announce = false, className = "" }: SpeechBubbleProps) {
  if (!message) return null;

  return (
    <div
      data-kuro-slot="speech-bubble"
      className={`relative mx-auto w-full max-w-[19rem] ${className}`}
      {...(announce ? { role: "status", "aria-live": "polite" } : { "aria-hidden": "true" })}
    >
      <div className="rounded-2xl border border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)] px-3.5 py-2.5 shadow-sm">
        <p className="text-pretty-kuro line-clamp-2 text-center text-[13px] font-semibold leading-snug text-[var(--kuro-ink)] sm:text-sm">
          {message}
        </p>
      </div>
      <span
        aria-hidden="true"
        className="absolute left-1/2 bottom-[-7px] h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)]"
      />
    </div>
  );
}
