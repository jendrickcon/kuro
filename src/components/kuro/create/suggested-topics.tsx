"use client";

/** Static, client-side suggested topics. No request, no storage. */
export const SUGGESTED_TOPICS = [
  {
    label: "Photosynthesis",
    prompt:
      "Explain how photosynthesis converts light into chemical energy for a college biology student.",
  },
  {
    label: "Big-O notation",
    prompt: "Explain Big-O notation and why it matters when choosing data structures.",
  },
  {
    label: "Supply & demand",
    prompt: "Explain how supply and demand set prices, with a simple everyday example.",
  },
  {
    label: "Cell division",
    prompt: "Explain the difference between mitosis and meiosis.",
  },
] as const;

/**
 * Applies a suggested topic to the draft.
 * Replaces the text when the draft is empty; otherwise appends after a space so the
 * learner never loses something they already typed.
 */
export function applySuggestedTopic(current: string, prompt: string): string {
  const trimmed = current.trim();
  if (trimmed.length === 0) return prompt;
  return `${current.replace(/\s+$/, "")} ${prompt}`;
}

export interface SuggestedTopicsProps {
  currentInput: string;
  disabled?: boolean;
  onApply: (nextValue: string) => void;
}

export function SuggestedTopics({ currentInput, disabled = false, onApply }: SuggestedTopicsProps) {
  return (
    <div>
      <p id="kuro-suggested-help" className="mb-1.5 text-xs font-semibold text-[var(--kuro-ink-muted)]">
        Try a topic
      </p>
      <div aria-describedby="kuro-suggested-help" className="flex flex-wrap gap-2">
        {SUGGESTED_TOPICS.map((topic) => (
          <button
            key={topic.label}
            type="button"
            disabled={disabled}
            onClick={() => onApply(applySuggestedTopic(currentInput, topic.prompt))}
            className="kuro-interactive min-h-11 rounded-full border border-[var(--kuro-border)] bg-[var(--kuro-surface-muted)] px-3.5 py-2 text-xs font-semibold text-[var(--kuro-ink)] hover:border-[var(--kuro-border-strong)] disabled:opacity-60"
          >
            {topic.label}
          </button>
        ))}
      </div>
    </div>
  );
}
