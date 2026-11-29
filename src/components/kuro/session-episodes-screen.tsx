"use client";

import { useState } from "react";
import {
  canDownloadEpisodeTranscript,
  canDownloadEpisodeWav,
  downloadCompiledEpisodeWav,
  downloadEpisodeTranscriptFile,
} from "@/lib/experience/downloads";
import {
  MAX_SESSION_EPISODES,
  SESSION_NON_PERSISTENCE_DISCLOSURE,
  type SessionEpisodeRecord,
} from "@/lib/experience/session-episode-store";

export interface SessionEpisodesScreenProps {
  entries: SessionEpisodeRecord[];
  activeEntryId: string | null;
  evictedCount: number;
  onPlayEpisode: (entryId: string, mode: "continue" | "replay") => void;
  onRemoveEpisode: (entryId: string) => void;
  onCreateAnother: () => void;
  onTrySample: () => void;
}

function formatClock(ms: number | null): string {
  if (ms === null || ms <= 0) return "--:--";
  const secs = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatCreatedClock(timestampMs: number): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestampMs));
}

export function SessionEpisodesScreen({
  entries,
  activeEntryId,
  evictedCount,
  onPlayEpisode,
  onRemoveEpisode,
  onCreateAnother,
  onTrySample,
}: SessionEpisodesScreenProps) {
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [showDisclosureDetail, setShowDisclosureDetail] = useState(false);

  return (
    <section
      aria-label="Episodes from this session"
      className="kuro-episodes relative min-h-[70vh] bg-[var(--kuro-studio-bg)] px-4 pt-7 pb-10 text-[var(--kuro-studio-ink)] sm:px-6 sm:pt-9"
    >
      <div className="mx-auto w-full max-w-[900px] space-y-5">
        {/* A. Header — one compact action, no duplicate CTA */}
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--kuro-studio-ink)] sm:text-3xl">
              Episodes
            </h1>
            <p className="mt-1 text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
              {entries.length === 0
                ? "Nothing compiled yet this session."
                : `${entries.length} of ${MAX_SESSION_EPISODES} session ${entries.length === 1 ? "episode" : "episodes"} ready to replay.`}
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateAnother}
            className="kuro-interactive inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-transparent px-4 py-2.5 text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:text-sm"
          >
            <span aria-hidden="true">+</span> Create episode
          </button>
        </header>

        {/* B. Quiet inline disclosure — replaces the former large warning panel */}
        <div className="rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/55 px-3.5 py-2.5">
          <div className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-px text-[11px] text-[var(--kuro-studio-muted)]">
              ⓘ
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] leading-snug text-[var(--kuro-studio-muted)]">
                {SESSION_NON_PERSISTENCE_DISCLOSURE}
              </p>
              <button
                type="button"
                aria-expanded={showDisclosureDetail}
                onClick={() => setShowDisclosureDetail((v) => !v)}
                className="kuro-interactive mt-1 text-[11px] font-semibold text-[var(--kuro-studio-accent)] underline underline-offset-2 hover:no-underline"
              >
                {showDisclosureDetail ? "Hide details" : "What this means"}
              </button>
              {showDisclosureDetail ? (
                <div className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[var(--kuro-studio-muted)]">
                  <p>
                    Compiled audio lives in memory only. Refreshing or closing this tab clears it.
                    Download the `.wav` or `.txt` to keep an episode.
                  </p>
                  {evictedCount > 0 ? (
                    <p>
                      {evictedCount} older episode{evictedCount === 1 ? " was" : "s were"} released
                      after reaching the {MAX_SESSION_EPISODES}-episode session limit.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {downloadFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-lg border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--kuro-studio-ink)]"
          >
            {downloadFeedback}
          </p>
        ) : null}

        {/* C. Empty state — compact, no second dominant Create button */}
        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--kuro-studio-border)] px-5 py-9 text-center">
            <div aria-hidden="true" className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--kuro-studio-surface)] text-lg text-[var(--kuro-studio-cyan)]">
              ▸
            </div>
            <h2 className="font-display text-base font-extrabold text-[var(--kuro-studio-ink)]">
              No episodes yet
            </h2>
            <p className="mx-auto mt-1 max-w-[38ch] text-[12px] leading-relaxed text-[var(--kuro-studio-muted)]">
              Create one from a topic or your notes and it will appear here, ready to replay.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" aria-label="Current session episodes">
          {entries.map((entry) => {
            const wavReady = canDownloadEpisodeWav(entry.snapshot);
            const transcriptReady = canDownloadEpisodeTranscript(entry.episode);
            const canContinue = entry.snapshot.canPlay || entry.snapshot.hasStartedPodcast;
            const isComplete = entry.snapshot.playbackStatus === "complete";
            const isActive = entry.entryId === activeEntryId;

            return (
              <li
                key={entry.entryId}
                className={`group flex gap-3 rounded-xl border p-3 transition-colors sm:gap-4 sm:p-3.5 ${
                  isActive
                    ? "border-[var(--kuro-studio-accent)]/70 bg-[var(--kuro-studio-surface-hi)]/70"
                    : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/55 hover:border-[var(--kuro-studio-border-strong)]"
                }`}
              >
                {/* Cover tile — the media-library identity anchor */}
                <div
                  aria-hidden="true"
                  className="relative flex h-[64px] w-[64px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-cyan)] sm:h-[76px] sm:w-[76px]"
                >
                  <span className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,oklch(0.42_0.06_225/0.45),transparent_70%)]" />
                  <svg viewBox="0 0 24 24" className="relative h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="9" y="3" width="6" height="11" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
                  </svg>
                  <span className="absolute right-1 bottom-1 rounded bg-[var(--kuro-studio-bg)]/85 px-1 font-mono-kuro text-[9px] font-bold text-[var(--kuro-studio-muted)]">
                    {formatClock(entry.snapshot.fullDurationMs ?? entry.snapshot.compiledDurationMs)}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display line-clamp-1 text-[15px] font-extrabold text-[var(--kuro-studio-ink)]">
                        {entry.episode.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-[12px] text-[var(--kuro-studio-muted)]">
                        {entry.episode.topic}
                      </p>
                    </div>
                    {isActive ? (
                      <span className="shrink-0 rounded-full bg-[var(--kuro-studio-accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--kuro-studio-accent)]">
                        Now
                      </span>
                    ) : null}
                  </div>

                  {/* Compact metadata line — no pill clutter */}
                  <p className="font-mono-kuro mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] text-[var(--kuro-studio-muted)]">
                    <span>{entry.episode.hosts.length} Kuromates</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{entry.episode.tone}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{entry.episode.length}</span>
                    <span aria-hidden="true">·</span>
                    <span className={wavReady ? "text-[var(--kuro-studio-cyan)]" : ""}>
                      {wavReady
                        ? "audio ready"
                        : entry.snapshot.canPlay
                          ? "opening batch ready"
                          : `${entry.snapshot.completedTurns}/${entry.snapshot.totalTurns} turns`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatCreatedClock(entry.createdAtMs)}</span>
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canContinue}
                      onClick={() =>
                        onPlayEpisode(entry.entryId, isComplete ? "replay" : "continue")
                      }
                      className="kuro-interactive inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--kuro-studio-accent)] px-3.5 py-1.5 text-xs font-bold text-[#1A0F0A] hover:bg-[var(--kuro-studio-accent-hover)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-ink)]"
                    >
                      <span aria-hidden="true">▶</span>
                      {isComplete ? "Play again" : "Continue"}
                    </button>

                    <button
                      type="button"
                      disabled={!wavReady}
                      onClick={() => {
                        const res = downloadCompiledEpisodeWav(entry.controller);
                        if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                      }}
                      className="kuro-interactive min-h-9 rounded-lg border border-[var(--kuro-studio-border)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      WAV
                    </button>

                    <button
                      type="button"
                      disabled={!transcriptReady}
                      onClick={() => {
                        const res = downloadEpisodeTranscriptFile(entry.episode);
                        setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                      }}
                      className="kuro-interactive min-h-9 rounded-lg border border-[var(--kuro-studio-border)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      Transcript
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveEpisode(entry.entryId)}
                      aria-label={`Remove ${entry.episode.title}`}
                      className="kuro-interactive ml-auto min-h-9 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-[var(--kuro-studio-muted)] hover:text-[var(--kuro-studio-danger-ink)]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* E. Sample & backup — visually separate, playable cards (not generator forms) */}
      <section aria-label="Sample and backup episodes" className="space-y-2.5 pt-3">
        <h2 className="text-[10px] font-bold tracking-[0.14em] text-[var(--kuro-studio-muted)] uppercase">
          Sample &amp; backup
        </h2>

        <button
          type="button"
          onClick={onTrySample}
          className="kuro-interactive group flex w-full items-center gap-3 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/55 p-3 text-left hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:p-3.5"
        >
          <span
            aria-hidden="true"
            className="relative flex h-[64px] w-[64px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-gold)] sm:h-[76px] sm:w-[76px]"
          >
            <span className="absolute inset-0 bg-[radial-gradient(circle_at_40%_35%,oklch(0.5_0.08_70/0.4),transparent_70%)]" />
            <svg viewBox="0 0 24 24" className="relative h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M8 5.5v13l10-6.5-10-6.5Z" strokeLinejoin="round" />
            </svg>
            <span className="absolute right-1 bottom-1 rounded bg-[var(--kuro-studio-bg)]/85 px-1 font-mono-kuro text-[9px] font-bold text-[var(--kuro-studio-muted)]">
              1:48
            </span>
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[var(--kuro-studio-gold)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--kuro-studio-gold)]">
                Sample Preview
              </span>
              <span className="font-mono-kuro text-[10.5px] text-[var(--kuro-studio-muted)]">
                2 Kuromates · Quick · captions only
              </span>
            </span>
            <span className="mt-1 block truncate font-display text-[15px] font-extrabold text-[var(--kuro-studio-ink)]">
              Opportunity Cost on a Commute
            </span>
            <span className="mt-0.5 block text-[12px] text-[var(--kuro-studio-muted)]">
              Built-in walkthrough — no live voice requests.
            </span>
          </span>

          <span
            aria-hidden="true"
            className="shrink-0 rounded-lg border border-[var(--kuro-studio-border)] px-3 py-1.5 text-[11px] font-bold text-[var(--kuro-studio-ink)] group-hover:border-[var(--kuro-studio-border-strong)]"
          >
            Play
          </span>
        </button>

        <p className="rounded-lg border border-dashed border-[var(--kuro-studio-border)] px-3 py-2 text-[11px] text-[var(--kuro-studio-muted)]">
          <span className="font-semibold text-[var(--kuro-studio-ink)]">Offline backups</span> — bundled fallback
          episodes arrive with WP-018.
        </p>
      </section>
      </div>
    </section>
  );
}
