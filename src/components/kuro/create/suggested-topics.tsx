"use client";

import { useEffect, useRef, useState } from "react";
import {
  EPISODE_STARTER_TOPICS,
  getInitialStarterTopicBatch,
  pickNextStarterTopicBatch,
  type StarterTopic,
} from "@/lib/experience/episodes-library";

/** Re-export shared curated starter topic pool (zero duplicated arrays). */
export const SUGGESTED_TOPICS = EPISODE_STARTER_TOPICS;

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

function RefreshGlyph({ angle }: { angle: number }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className="kuro-topic-refresh-icon h-4 w-4"
      style={{ transform: `rotate(${angle}deg)` }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14.5 9a5.5 5.5 0 1 1-1.35-3.61" />
      <path d="M14.5 3.25v2.7h-2.7" />
    </svg>
  );
}

export interface SuggestedTopicsProps {
  currentInput: string;
  disabled?: boolean;
  onApply: (nextValue: string) => void;
}

/**
 * Hydration-safe 3-tag starter-topic bar for Create reusing `EPISODE_STARTER_TOPICS` from Slice 1.
 * Initializes deterministically during SSR, randomizes once on client mount via rAF, and provides
 * a pinned circular refresh button that rotates +360deg without browser persistence.
 */
export function SuggestedTopics({ currentInput, disabled = false, onApply }: SuggestedTopicsProps) {
  const [topicBatch, setTopicBatch] = useState<readonly StarterTopic[]>(() =>
    getInitialStarterTopicBatch(),
  );
  const [batchVersion, setBatchVersion] = useState(0);
  const [refreshAngle, setRefreshAngle] = useState(0);
  const [refreshAnnouncement, setRefreshAnnouncement] = useState("");
  const announceRafRef = useRef<number | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setTopicBatch((prev) => pickNextStarterTopicBatch(prev.map((item) => item.id)));
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (announceRafRef.current !== null) {
        window.cancelAnimationFrame(announceRafRef.current);
      }
    };
  }, []);

  const handleRefresh = () => {
    setTopicBatch((prev) => pickNextStarterTopicBatch(prev.map((item) => item.id)));
    setBatchVersion((prev) => prev + 1);
    setRefreshAngle((prev) => prev + 360);
    setRefreshAnnouncement("");
    if (announceRafRef.current !== null) {
      window.cancelAnimationFrame(announceRafRef.current);
    }
    announceRafRef.current = window.requestAnimationFrame(() => {
      announceRafRef.current = null;
      setRefreshAnnouncement("New topic ideas shown.");
    });
  };

  return (
    <div>
      <p
        id="kuro-suggested-help"
        className="mb-1.5 text-xs font-semibold text-[var(--kuro-studio-muted)]"
      >
        Need an idea?
      </p>

      <div className="flex items-center gap-2">
        <div
          aria-describedby="kuro-suggested-help"
          role="group"
          aria-label="Starter episode topics"
          className="kuro-topic-strip"
        >
          {topicBatch.map((topic) => (
            <button
              key={`${batchVersion}-${topic.id}`}
              type="button"
              disabled={disabled}
              title={topic.label}
              aria-label={topic.label}
              onClick={() => onApply(applySuggestedTopic(currentInput, topic.prompt))}
              className={`kuro-console-chip kuro-interactive kuro-topic-chip min-h-11 max-w-[138px] rounded-full border px-3.5 py-2 text-xs font-semibold disabled:opacity-60 sm:max-w-[180px] ${
                batchVersion > 0 ? "kuro-topic-chip-enter" : ""
              }`}
            >
              {topic.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={handleRefresh}
          aria-label="Show different topic ideas"
          data-kuro-create-topic-refresh="true"
          className="kuro-interactive inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/80 text-[var(--kuro-studio-ink)] transition-transform duration-100 hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:opacity-60"
        >
          <RefreshGlyph angle={refreshAngle} />
        </button>
      </div>

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {refreshAnnouncement}
      </span>
    </div>
  );
}
