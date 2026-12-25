"use client";

export interface SpeechBubbleProps {
  message: string;
  /** Announce user-triggered changes politely to screen readers; auto-rotation stays silent. */
  announce?: boolean;
  /** Uses instant text updates without motion transforms when reduced motion is enabled. */
  reducedMotion?: boolean;
  /** `studio` renders on the dark hero surface; `default` uses the light app surface. */
  tone?: "default" | "studio";
  className?: string;
}

/**
 * Presentational mascot speech bubble (`WP-012.7` + `WP-013C` dynamic shrink-wrapped width).
 *
 * Auto-rotation remains silent for screen readers while user-triggered tap/Enter/Space
 * advances populate a single `aria-live="polite" aria-atomic="true"` region outside the
 * decorative `aria-hidden` pill. Two-line clamp keeps vertical hero geometry stable.
 */
export function SpeechBubble({
  message,
  announce = false,
  reducedMotion = false,
  tone = "default",
  className = "",
}: SpeechBubbleProps) {
  if (!message) return null;

  const isStudio = tone === "studio";
  const shellClass = isStudio
    ? "rounded-2xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-4 py-2.5 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.9)]"
    : "rounded-2xl border border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)] px-4 py-2.5 shadow-sm";
  const textClass = isStudio ? "text-[var(--kuro-studio-ink)]" : "text-[var(--kuro-ink)]";
  const tailClass = isStudio
    ? "border-r border-b border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)]"
    : "border-r border-b border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)]";

  return (
    <div
      data-kuro-slot="speech-bubble"
      className={`relative mx-auto w-fit min-w-[8.5rem] max-w-[min(86vw,21rem)] ${
        reducedMotion ? "" : "transition-[max-width,opacity,transform] duration-200 ease-out"
      } ${className}`}
    >
      <div
        aria-hidden="true"
        key={message}
        className={`relative ${reducedMotion ? "" : "kuro-speech-bubble-enter"}`}
      >
        <div className={shellClass}>
          <p
            className={`text-pretty-kuro line-clamp-2 text-center text-[13px] font-semibold leading-snug sm:text-sm ${textClass}`}
          >
            {message}
          </p>
        </div>
        <span
          className={`absolute left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 ${tailClass}`}
          style={{ bottom: "-6.5px", borderTop: "0", borderLeft: "0" }}
        />
      </div>

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce ? message : ""}
      </span>
    </div>
  );
}
