"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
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
 * Replaces cleanly so clicking or spam-clicking starter tags never appends duplicate prompts.
 */
export function applySuggestedTopic(_current: string, prompt: string): string {
  return prompt.trim();
}

export interface SuggestedTopicsProps {
  currentInput: string;
  disabled?: boolean;
  onApply: (nextValue: string) => void;
}

/**
 * Hydration-safe equal-width starter-topic grid for Create reusing `EPISODE_STARTER_TOPICS`.
 * Initializes deterministically during SSR, randomizes once on client mount via rAF, and provides
 * a pinned refresh button that rotates +360deg without browser persistence.
 */
export function SuggestedTopics({ currentInput, disabled = false, onApply }: SuggestedTopicsProps) {
  const [topicBatch, setTopicBatch] = useState<readonly StarterTopic[]>(() =>
    getInitialStarterTopicBatch(),
  );
  const [batchVersion, setBatchVersion] = useState(0);
  const [refreshAngle, setRefreshAngle] = useState(0);
  const [refreshAnnouncement, setRefreshAnnouncement] = useState("");
  const [tappedPulse, setTappedPulse] = useState<{ id: string; seq: number } | null>(null);
  const announceRafRef = useRef<number | null>(null);
  const topicClickIndexRef = useRef<Record<string, number>>({});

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

  const handleTopicClick = (topic: StarterTopic) => {
    const pool = topic.prompts.length > 0 ? topic.prompts : [topic.prompt];
    const currentIndex = topicClickIndexRef.current[topic.id] ?? 0;
    const chosenPrompt = pool[currentIndex % pool.length] ?? topic.prompt;
    topicClickIndexRef.current[topic.id] = (currentIndex + 1) % pool.length;
    setTappedPulse((prev) => ({ id: topic.id, seq: (prev?.seq ?? 0) + 1 }));
    onApply(applySuggestedTopic(currentInput, chosenPrompt));
  };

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

      <div className="flex items-center gap-1.5">
        <div
          aria-describedby="kuro-suggested-help"
          role="group"
          aria-label="Starter episode topics"
          data-kuro-topic-grid="true"
          className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3"
        >
          {topicBatch.map((topic, idx) => {
            const isPulsing = tappedPulse?.id === topic.id;
            return (
              <button
                key={`${batchVersion}-${topic.id}`}
                type="button"
                disabled={disabled}
                title={topic.label}
                aria-label={topic.label}
                data-topic-id={topic.id}
                onClick={() => handleTopicClick(topic)}
                className={`kuro-interactive relative min-h-11 w-full min-w-0 items-center justify-start overflow-hidden rounded-full border border-[#FAF7F2]/10 bg-[#141210] px-3.5 py-2 text-left text-xs font-medium text-[#C8B9A8] transition-colors hover:border-[#D94B2B]/50 hover:bg-[#25201B] hover:text-[#FAF7F2] active:scale-[0.97] disabled:opacity-60 ${
                  idx === 2 ? "hidden sm:inline-flex" : "inline-flex"
                } ${batchVersion > 0 ? "kuro-topic-chip-enter" : ""}`}
              >
                {isPulsing && tappedPulse ? (
                  <span
                    key={tappedPulse.seq}
                    aria-hidden="true"
                    className="kuro-topic-chip-ring pointer-events-none absolute inset-0 rounded-full"
                  />
                ) : null}
                <span className="relative z-10 truncate">{topic.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={handleRefresh}
          aria-label="Show different topic ideas"
          data-kuro-create-topic-refresh="true"
          className="kuro-interactive inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[#FAF7F2]/10 bg-[#141210] text-[#A89A8B] transition-colors hover:border-[#D94B2B]/50 hover:bg-[#25201B] hover:text-[#FAF7F2] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B] disabled:opacity-60"
        >
          <RotateCw
            aria-hidden="true"
            className="kuro-topic-refresh-icon h-4 w-4"
            style={{ transform: `rotate(${refreshAngle}deg)` }}
          />
        </button>
      </div>

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {refreshAnnouncement}
      </span>
    </div>
  );
}
