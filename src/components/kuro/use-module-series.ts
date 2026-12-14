import { useEffect, useRef, useState } from "react";
import { CreateEpisodeResponseSchema, EpisodeSchema, type CreateEpisodeRequest, type Episode } from "@contracts/episode.schema";
import type { SessionEpisodeStore, SessionEpisodeRecord } from "@/lib/experience/session-episode-store";
import type { ModulePlan } from "@/lib/modules/plan";

export function labelPart(episode: Episode, plan: ModulePlan, id: string, index: number): Episode {
  const total = plan.parts.length;
  return EpisodeSchema.parse({
    ...episode,
    topic: plan.parts[index].title,
    title: total === 1 ? episode.title : ("Part " + (index + 1) + "/" + total + " · " + episode.title).slice(0, 80),
    series: { id, part: index + 1, total },
  });
}

function compact(text: string, limit: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  return clean.slice(0, limit - 1).replace(/\s+\S*$|[\uD800-\uDBFF]$/, "") + "\u2026";
}

export function seriesInput(previous: Episode, excerpt: string) {
  const title = compact(previous.title, 65);
  const closing = previous.segments.slice(-2);
  const takeaway = closing.map((turn) => compact(turn.text, 89)).join(" ");
  // 65 + 179 + labels fits in 300 characters, leaving the entire excerpt intact.
  return "Previous part: " + title + ". Takeaway: " + takeaway + "\nCurrent notes: " + excerpt.slice(0, 2200);
}

export function useModuleSeries(store: SessionEpisodeStore) {
  const current = useRef<AbortController | null>(null);
  const retry = useRef<(() => void) | null>(null);
  const [progress, setProgress] = useState<{ message: string; failed: boolean } | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  function stop() {
    current.current?.abort();
    current.current = null;
    retry.current = null;
    setProgress(null);
  }

  function start(plan: ModulePlan, first: SessionEpisodeRecord, request: CreateEpisodeRequest) {
    stop();
    const id = first.episode.series?.id;
    if (!id || plan.parts.length === 1) return;
    const controller = new AbortController();
    const { signal } = controller;
    current.current = controller;
    let previous = first;
    let index = 1;
    async function run() {
      retry.current = null;
      while (index < plan.parts.length && !signal.aborted) {
        setProgress({ message: "Preparing part " + (index + 1) + " of " + plan.parts.length + " · Keep this tab open", failed: false });
        try {
          const input = seriesInput(previous.episode, plan.parts[index].input);
          const response = await fetch("/api/episodes", {
            method: "POST", headers: { "Content-Type": "application/json" }, signal,
            body: JSON.stringify({ ...request, input,
              modulePart: { part: index + 1, total: plan.parts.length } }),
          });
          const result = CreateEpisodeResponseSchema.parse(await response.json());
          if (signal.aborted) return;
          if (!response.ok || !result.ok) throw new Error("Episode unavailable");
          if (!store.getEntryById(first.entryId)) return stop();
          previous = store.createSessionEpisode({
            episode: labelPart(result.episode, plan, id!, index),
            source: result.episode.status === "ready" ? "generated" : "mock",
            usedFallback: response.headers.get("x-kuro-fallback-used") === "true",
            requestedOptions: first.requestedOptions, studioStyle: first.studioStyle, background: true,
          });
          index++;
        } catch {
          if (signal.aborted) return;
          retry.current = run;
          setProgress({ message: "Part " + (index + 1) + " paused. Earlier parts are in Episodes.", failed: true });
          return;
        }
      }
      if (!signal.aborted) stop();
    }
    void run();
  }

  return { start, stop, progress, retry: () => retry.current?.() };
}
