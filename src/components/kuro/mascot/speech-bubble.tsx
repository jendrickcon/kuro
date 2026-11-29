"use client";

export interface SpeechBubbleProps {
  message: string;
  /** Announce changes politely to screen readers; rotation itself is not announced. */
  announce?: boolean;
  /** `studio` renders on the dark hero surface; `default` uses the light app surface. */
  tone?: "default" | "studio";
  className?: string;
}

/**
 * WP-012.6 presentational speech bubble.
 *
 * Pure view: no timers, no state, no data access. Two-line clamp keeps layout stable on
 * small screens. The tail points down toward the mascot beneath it.
 */
export function SpeechBubble({
  message,
  announce = false,
  tone = "default",
  className = "",
}: SpeechBubbleProps) {
  if (!message) return null;

  const isStudio = tone === "studio";
  const shellClass = isStudio
    ? "rounded-2xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-3.5 py-2.5 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.9)]"
    : "rounded-2xl border border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)] px-3.5 py-2.5 shadow-sm";
  const textClass = isStudio
    ? "text-[var(--kuro-studio-ink)]"
    : "text-[var(--kuro-ink)]";
  const tailClass = isStudio
    ? "border-r border-b border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)]"
    : "border-r border-b border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)]";

  return (
    <div
      data-kuro-slot="speech-bubble"
      className={`relative mx-auto w-full max-w-[19rem] ${className}`}
      {...(announce ? { role: "status", "aria-live": "polite" } : { "aria-hidden": "true" })}
    >
      <div className={shellClass}>
        <p
          className={`text-pretty-kuro line-clamp-2 text-center text-[13px] font-semibold leading-snug sm:text-sm ${textClass}`}
        >
          {message}
        </p>
      </div>
      {/* Tail points down toward the mascot's head. On the studio hero the bubble sits just
          above and slightly left of the head, so it angles right rather than hanging plumb. */}
      <span
        aria-hidden="true"
        className={`absolute h-3 w-3 rotate-45 ${tailClass}`}
        style={{ bottom: "-7px", right: "22%", borderTop: "0", borderLeft: "0" }}
      />
    </div>
  );
}
