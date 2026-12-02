"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Host } from "@contracts/episode.schema";
import { getSampleEpisode } from "@/lib/episode/fixtures";
import {
  canDownloadEpisodeTranscript,
  canDownloadEpisodeWav,
  downloadCompiledEpisodeWav,
  downloadEpisodeTranscriptFile,
} from "@/lib/experience/downloads";
import {
  deriveEpisodePlaybackMeta,
  EPISODE_STARTER_TOPICS,
  formatEpisodeLengthLabel,
  getRecentSessionEpisodes,
  QUIET_SESSION_DISCLOSURE,
  SAMPLE_PREVIEW_DURATION_LABEL,
  selectFeaturedEpisode,
} from "@/lib/experience/episodes-library";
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
  onSelectStarterTopic: (prompt: string) => void;
  onTrySample: () => void;
}

const STUDIO_BAR_HEIGHTS = [26, 44, 68, 52, 84, 62, 40, 76, 56, 34, 48, 30] as const;

function PlayGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`${className} translate-x-[0.5px]`}
      fill="currentColor"
    >
      <path d="M4.25 3.1a.6.6 0 0 1 .9-.52l8.1 4.9a.6.6 0 0 1 0 1.04l-8.1 4.9a.6.6 0 0 1-.9-.52V3.1Z" />
    </svg>
  );
}

function ReplayGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.2 6.6A5.6 5.6 0 1 1 3.7 10.8" />
      <path d="M4.1 3.5v3.3h3.3" />
    </svg>
  );
}

function PlusGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="M9 3.75v10.5M3.75 9h10.5" />
    </svg>
  );
}

function MoreGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" className={className} fill="currentColor">
      <circle cx="4" cy="9" r="1.25" />
      <circle cx="9" cy="9" r="1.25" />
      <circle cx="14" cy="9" r="1.25" />
    </svg>
  );
}

function InfoGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="9" cy="9" r="6.75" />
      <path d="M9 8.25v3.5" />
      <circle cx="9" cy="5.75" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function DownloadGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 3.25v7.75M6 8.25 9 11.25l3-3M3.75 13.75h10.5" />
    </svg>
  );
}

function TranscriptGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.25 4.75h9.5M4.25 9h9.5M4.25 13.25h6" />
    </svg>
  );
}

function TrashGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.75 5.25h10.5M7 5.25V3.75h4v1.5M5.25 5.25l.6 9h6.3l.6-9" />
    </svg>
  );
}

function HostDots({ hosts, compact = false }: { hosts: readonly Host[]; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="inline-flex items-center -space-x-1">
        {hosts.map((host) => (
          <span
            key={host.id}
            style={{ backgroundColor: host.accentColor }}
            className={`${
              compact ? "h-2 w-2" : "h-2.5 w-2.5"
            } rounded-full ring-1 ring-[var(--kuro-studio-surface)]`}
          />
        ))}
      </span>
      <span className="truncate">{hosts.map((host) => host.name).join(" · ")}</span>
    </span>
  );
}

interface EpisodeOverflowMenuProps {
  menuId: string;
  openMenuId: string | null;
  onToggleMenu: (menuId: string | null) => void;
  title: string;
  wavReady: boolean;
  transcriptReady: boolean;
  onDownloadWav: () => void;
  onDownloadTranscript: () => void;
  onRemove: () => void;
}

function EpisodeOverflowMenu({
  menuId,
  openMenuId,
  onToggleMenu,
  title,
  wavReady,
  transcriptReady,
  onDownloadWav,
  onDownloadTranscript,
  onRemove,
}: EpisodeOverflowMenuProps) {
  const isOpen = openMenuId === menuId;

  return (
    <div className="relative" data-episode-menu-root="true">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`More actions for ${title}`}
        onClick={() => onToggleMenu(isOpen ? null : menuId)}
        className="kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--kuro-studio-border)] bg-transparent text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] hover:text-[var(--kuro-studio-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
      >
        <MoreGlyph />
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label={`Actions for ${title}`}
          className="kuro-episode-menu absolute right-0 bottom-full z-30 mb-2 w-52 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface-hi)] p-1.5 shadow-[0_14px_34px_-12px_oklch(0.06_0.01_45/0.85)]"
        >
          <button
            type="button"
            role="menuitem"
            disabled={!wavReady}
            onClick={() => {
              onDownloadWav();
              onToggleMenu(null);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <DownloadGlyph className="h-4 w-4 shrink-0 text-[var(--kuro-studio-muted)]" />
            <span className="min-w-0 flex-1">
              <span className="block">Download WAV</span>
              {!wavReady ? (
                <span className="block text-[10.5px] text-[var(--kuro-studio-muted)]">
                  Ready when audio finishes
                </span>
              ) : null}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={!transcriptReady}
            onClick={() => {
              onDownloadTranscript();
              onToggleMenu(null);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <TranscriptGlyph className="h-4 w-4 shrink-0 text-[var(--kuro-studio-muted)]" />
            <span>Download transcript</span>
          </button>

          <div
            role="separator"
            className="my-1 h-px bg-[var(--kuro-studio-border)]"
          />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onRemove();
              onToggleMenu(null);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-muted)] transition-colors hover:bg-[var(--kuro-studio-danger-bg)]/70 hover:text-[var(--kuro-studio-danger-ink)]"
          >
            <TrashGlyph className="h-4 w-4 shrink-0" />
            <span>Remove</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

interface StudioCoverFrameProps {
  hosts: readonly Host[];
  durationLabel: string;
  progressPercent: number;
  label?: string;
  isSample?: boolean;
  variant: "featured" | "compact" | "grid";
  onClick?: () => void;
  disabled?: boolean;
  playAriaLabel?: string;
}

function StudioCoverFrame({
  hosts,
  durationLabel,
  progressPercent,
  label,
  isSample = false,
  variant,
  onClick,
  disabled = false,
  playAriaLabel,
}: StudioCoverFrameProps) {
  const isCompact = variant === "compact";
  const isFeatured = variant === "featured";

  const frameContent = (
    <div
      className={`kuro-media-cover-outline relative flex w-full items-center justify-center overflow-hidden bg-[#0e0a08] ${
        isFeatured
          ? "aspect-[16/9] rounded-xl md:h-full md:min-h-[224px] md:aspect-auto"
          : isCompact
            ? "h-[72px] w-[72px] rounded-lg"
            : "aspect-[16/10] rounded-xl"
      }`}
    >
      {/* Subtle studio lamp depth inside the media frame only */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isSample
            ? "radial-gradient(circle at 50% 38%, oklch(0.38 0.055 72 / 0.34) 0%, oklch(0.14 0.015 48 / 0.1) 62%, transparent 100%)"
            : "radial-gradient(circle at 50% 36%, oklch(0.36 0.045 48 / 0.38) 0%, oklch(0.14 0.014 48 / 0.08) 64%, transparent 100%)",
        }}
      />

      {/* Quiet studio acoustic bars + Kuromate seat presence */}
      <div
        aria-hidden="true"
        className={`relative z-10 flex flex-col items-center justify-center ${
          isCompact
            ? "gap-1.5 px-2"
            : isFeatured && label
              ? "gap-2.5 px-4 pt-5 sm:gap-3 sm:pt-2"
              : "gap-3 px-4"
        }`}
      >
        <div
          className={`flex items-center justify-center ${
            isFeatured ? "gap-2.5 sm:gap-3" : isCompact ? "gap-1.5" : "gap-2"
          }`}
        >
          {hosts.map((host) => (
            <div
              key={host.id}
              className={`flex items-center justify-center rounded-full border border-white/10 bg-white/[0.04] ${
                isFeatured
                  ? "h-10 w-10 text-xs font-semibold sm:h-12 sm:w-12 sm:text-sm"
                  : isCompact
                    ? "h-6 w-6 text-[10px] font-semibold"
                    : "h-9 w-9 text-xs font-semibold"
              } text-[var(--kuro-studio-ink)]`}
            >
              <span
                className={`${
                  isFeatured ? "mr-1 h-2 w-2" : isCompact ? "hidden" : "mr-1 h-1.5 w-1.5"
                } rounded-full`}
                style={{ backgroundColor: host.accentColor }}
              />
              {host.name.slice(0, 1)}
            </div>
          ))}
        </div>

        {!isCompact ? (
          <div className="flex h-6 items-end gap-1 opacity-55">
            {STUDIO_BAR_HEIGHTS.slice(0, isFeatured ? 12 : 8).map((height, idx) => (
              <span
                key={idx}
                className="w-[3px] rounded-full bg-[var(--kuro-studio-ink)]/55"
                style={{ height: `${Math.round(height * 0.24)}px` }}
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* Top-left quiet label on featured frame */}
      {isFeatured && label ? (
        <span
          className={`absolute top-3 left-3 z-10 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm ${
            isSample
              ? "bg-[var(--kuro-studio-gold)]/16 text-[var(--kuro-studio-gold)]"
              : "bg-black/45 text-[var(--kuro-studio-ink)]"
          }`}
        >
          {label}
        </span>
      ) : null}

      {/* Bottom-right tabular duration stamp */}
      <span
        className={`kuro-tabular font-mono-kuro absolute z-10 rounded bg-black/65 font-medium text-[var(--kuro-studio-ink)] ${
          isCompact
            ? "right-1 bottom-1 px-1 py-0.5 text-[9.5px]"
            : "right-3 bottom-3 px-2 py-0.5 text-[11px]"
        }`}
      >
        {durationLabel}
      </span>

      {/* Bottom progress hairline when partially played */}
      {progressPercent > 0 ? (
        <div
          aria-hidden="true"
          className="absolute right-0 bottom-0 left-0 z-20 h-[3px] bg-white/12"
        >
          <div
            className="h-full bg-[var(--kuro-studio-accent)] transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      ) : null}
    </div>
  );

  if (!onClick) return frameContent;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={playAriaLabel}
      className="kuro-interactive group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {frameContent}
    </button>
  );
}

export function SessionEpisodesScreen({
  entries,
  activeEntryId,
  evictedCount,
  onPlayEpisode,
  onRemoveEpisode,
  onCreateAnother,
  onSelectStarterTopic,
  onTrySample,
}: SessionEpisodesScreenProps) {
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [showDisclosureDetail, setShowDisclosureDetail] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const sampleEpisode = useMemo(() => getSampleEpisode(), []);
  const featuredEntry = useMemo(
    () => selectFeaturedEpisode(entries, activeEntryId),
    [entries, activeEntryId],
  );
  const recentEntries = useMemo(
    () => getRecentSessionEpisodes(entries, featuredEntry?.entryId ?? null),
    [entries, featuredEntry?.entryId],
  );

  useEffect(() => {
    if (!openMenuId) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (target && target.closest('[data-episode-menu-root="true"]')) return;
      setOpenMenuId(null);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenuId(null);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  const featuredMeta = featuredEntry ? deriveEpisodePlaybackMeta(featuredEntry.snapshot) : null;
  const featuredWavReady = featuredEntry ? canDownloadEpisodeWav(featuredEntry.snapshot) : false;
  const featuredTranscriptReady = featuredEntry
    ? canDownloadEpisodeTranscript(featuredEntry.episode)
    : false;

  const hasSessionEpisodes = entries.length > 0;

  return (
    <section
      ref={sectionRef}
      aria-label="Episodes from this session"
      className="kuro-episodes relative min-h-[70vh] bg-[var(--kuro-studio-bg)] px-4 pt-6 pb-12 text-[var(--kuro-studio-ink)] sm:px-6 sm:pt-8"
    >
      <div className="mx-auto w-full max-w-[1040px] space-y-8">
        {/* A. Quiet Header + Single-Line Disclosure */}
        <header className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--kuro-studio-ink)] sm:text-3xl">
            Episodes
          </h1>

          <div className="flex items-center gap-1.5 text-xs text-[var(--kuro-studio-muted)]">
            <p className="leading-snug">{QUIET_SESSION_DISCLOSURE}</p>
            <button
              type="button"
              aria-expanded={showDisclosureDetail}
              aria-label="Session storage details"
              onClick={() => setShowDisclosureDetail((prev) => !prev)}
              className="kuro-interactive -my-2 inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-lg text-[var(--kuro-studio-muted)] hover:text-[var(--kuro-studio-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
            >
              <InfoGlyph className="h-3.5 w-3.5" />
            </button>
          </div>

          {showDisclosureDetail ? (
            <div className="max-w-[60ch] space-y-1 pt-1 text-xs leading-relaxed text-[var(--kuro-studio-muted)]">
              <p>
                {SESSION_NON_PERSISTENCE_DISCLOSURE} Keep up to {MAX_SESSION_EPISODES} episodes per
                session, or download WAV and transcript files from an episode menu to save them
                offline.
              </p>
              {evictedCount > 0 ? (
                <p>
                  {evictedCount} older episode{evictedCount === 1 ? " was" : "s were"} cleared after
                  reaching the {MAX_SESSION_EPISODES}-episode session limit.
                </p>
              ) : null}
            </div>
          ) : null}
        </header>

        {downloadFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3.5 py-2 text-xs font-medium text-[var(--kuro-studio-ink)]"
          >
            {downloadFeedback}
          </p>
        ) : null}

        {/* B. Featured / Continue Listening Card */}
        <section aria-label="Featured episode" data-kuro-episodes-featured="true">
          {featuredEntry && featuredMeta ? (
            <article className="rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85 p-3 sm:p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.08fr_1fr] md:items-center md:gap-6">
                <StudioCoverFrame
                  hosts={featuredEntry.episode.hosts}
                  durationLabel={featuredMeta.durationLabel}
                  progressPercent={featuredMeta.progressPercent}
                  label={featuredMeta.featuredLabel}
                  variant="featured"
                  disabled={!featuredMeta.canOpen}
                  onClick={() => onPlayEpisode(featuredEntry.entryId, featuredMeta.ctaMode)}
                  playAriaLabel={`${featuredMeta.ctaLabel} ${featuredEntry.episode.title}`}
                />

                <div className="flex min-w-0 flex-col justify-between gap-4 px-1 pb-1 md:py-2 md:pr-2 md:pl-0">
                  <div className="space-y-2">
                    <h2 className="kuro-clamp-2 font-display text-xl font-semibold leading-snug tracking-tight text-[var(--kuro-studio-ink)] sm:text-2xl">
                      {featuredEntry.episode.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
                      <HostDots hosts={featuredEntry.episode.hosts} />
                      <span aria-hidden="true">·</span>
                      <span>{formatEpisodeLengthLabel(featuredEntry.episode.length)}</span>
                      {featuredMeta.isInProgress ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="kuro-tabular font-mono-kuro text-[var(--kuro-studio-ink)]">
                            {featuredMeta.progressPercent}%
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      disabled={!featuredMeta.canOpen}
                      onClick={() => onPlayEpisode(featuredEntry.entryId, featuredMeta.ctaMode)}
                      className="kuro-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--kuro-studio-ink)] px-5 py-2.5 text-sm font-semibold text-[var(--kuro-studio-bg)] hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                    >
                      {featuredMeta.ctaMode === "replay" ? (
                        <ReplayGlyph className="h-4 w-4" />
                      ) : (
                        <PlayGlyph className="h-3.5 w-3.5" />
                      )}
                      <span>{featuredMeta.ctaLabel}</span>
                    </button>

                    <EpisodeOverflowMenu
                      menuId={`featured-${featuredEntry.entryId}`}
                      openMenuId={openMenuId}
                      onToggleMenu={setOpenMenuId}
                      title={featuredEntry.episode.title}
                      wavReady={featuredWavReady}
                      transcriptReady={featuredTranscriptReady}
                      onDownloadWav={() => {
                        const res = downloadCompiledEpisodeWav(featuredEntry.controller);
                        if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                      }}
                      onDownloadTranscript={() => {
                        const res = downloadEpisodeTranscriptFile(featuredEntry.episode);
                        setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                      }}
                      onRemove={() => onRemoveEpisode(featuredEntry.entryId)}
                    />
                  </div>
                </div>
              </div>
            </article>
          ) : (
            <article className="rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/85 p-3 sm:p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.08fr_1fr] md:items-center md:gap-6">
                <StudioCoverFrame
                  hosts={sampleEpisode.hosts}
                  durationLabel={SAMPLE_PREVIEW_DURATION_LABEL}
                  progressPercent={0}
                  label="Sample Preview"
                  isSample
                  variant="featured"
                  onClick={onTrySample}
                  playAriaLabel={`Play sample preview: ${sampleEpisode.title}`}
                />

                <div className="flex min-w-0 flex-col justify-between gap-4 px-1 pb-1 md:py-2 md:pr-2 md:pl-0">
                  <div className="space-y-2">
                    <h2 className="kuro-clamp-2 font-display text-xl font-semibold leading-snug tracking-tight text-[var(--kuro-studio-ink)] sm:text-2xl">
                      {sampleEpisode.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
                      <HostDots hosts={sampleEpisode.hosts} />
                      <span aria-hidden="true">·</span>
                      <span>{formatEpisodeLengthLabel(sampleEpisode.length)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Captions preview</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onTrySample}
                      className="kuro-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--kuro-studio-ink)] px-5 py-2.5 text-sm font-semibold text-[var(--kuro-studio-bg)] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                    >
                      <PlayGlyph className="h-3.5 w-3.5" />
                      <span>Play sample</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          )}
        </section>

        {/* C. Creation Prompt + Starter Topic Chips (Single Dominant Create Action) */}
        <section
          aria-label="Create your next episode"
          data-kuro-episodes-create-band="true"
          className="space-y-4 border-y border-[var(--kuro-studio-border)]/80 py-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--kuro-studio-ink)] sm:text-xl">
              {hasSessionEpisodes
                ? "What should your next episode explore?"
                : "What should your first episode explore?"}
            </h2>

            <button
              type="button"
              onClick={onCreateAnother}
              data-kuro-episodes-primary-create="true"
              className="kuro-interactive inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--kuro-studio-accent)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[#1A0F0A] hover:bg-[var(--kuro-studio-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-ink)]"
            >
              <PlusGlyph className="h-4 w-4" />
              <span>Create a new episode</span>
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--kuro-studio-muted)]">Need an idea?</p>
            <div className="flex flex-wrap gap-2" role="list" aria-label="Starter episode topics">
              {EPISODE_STARTER_TOPICS.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  role="listitem"
                  onClick={() => onSelectStarterTopic(topic.prompt)}
                  className="kuro-interactive min-h-10 rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/75 px-3.5 py-2 text-xs font-medium text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                >
                  {topic.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* D. Recent Episodes (Newest to Oldest) */}
        <section aria-label="Recent episodes" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--kuro-studio-ink)] sm:text-lg">
              Recent episodes
            </h2>
            {hasSessionEpisodes ? (
              <span className="kuro-tabular font-mono-kuro text-xs text-[var(--kuro-studio-muted)]">
                {entries.length} of {MAX_SESSION_EPISODES}
              </span>
            ) : null}
          </div>

          {!hasSessionEpisodes ? (
            <p className="text-sm text-[var(--kuro-studio-muted)]">
              Your created episodes will appear here.
            </p>
          ) : recentEntries.length === 0 ? (
            <p className="text-sm text-[var(--kuro-studio-muted)]">
              Your other created episodes will appear here.
            </p>
          ) : (
            <ul
              aria-label="Current session episodes"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
            >
              {recentEntries.map((entry) => {
                const meta = deriveEpisodePlaybackMeta(entry.snapshot);
                const wavReady = canDownloadEpisodeWav(entry.snapshot);
                const transcriptReady = canDownloadEpisodeTranscript(entry.episode);

                return (
                  <li
                    key={entry.entryId}
                    className="rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/65 p-2.5 transition-colors hover:border-[var(--kuro-studio-border-strong)] sm:flex sm:flex-col sm:p-3"
                  >
                    {/* Mobile compact horizontal row (< 640px) */}
                    <div className="flex items-center gap-3 sm:hidden">
                      <div className="shrink-0">
                        <StudioCoverFrame
                          hosts={entry.episode.hosts}
                          durationLabel={meta.durationLabel}
                          progressPercent={meta.progressPercent}
                          variant="compact"
                          disabled={!meta.canOpen}
                          onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                          playAriaLabel={`${meta.ctaLabel} ${entry.episode.title}`}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="kuro-clamp-2 font-display text-sm font-semibold leading-snug text-[var(--kuro-studio-ink)]">
                          {entry.episode.title}
                        </h3>
                        <p className="kuro-tabular flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-[var(--kuro-studio-muted)]">
                          <span className="font-mono-kuro">{meta.durationLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatEpisodeLengthLabel(entry.episode.length)}</span>
                        </p>
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--kuro-studio-muted)]">
                          <HostDots hosts={entry.episode.hosts} compact />
                          {meta.isInProgress ? (
                            <span className="kuro-tabular font-mono-kuro shrink-0 text-[var(--kuro-studio-ink)]">
                              {meta.progressPercent}%
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={!meta.canOpen}
                          onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                          aria-label={`${meta.ctaLabel} ${entry.episode.title}`}
                          className="kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-[var(--kuro-studio-ink)] text-[var(--kuro-studio-bg)] hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                        >
                          {meta.ctaMode === "replay" ? (
                            <ReplayGlyph className="h-4 w-4" />
                          ) : (
                            <PlayGlyph className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <EpisodeOverflowMenu
                          menuId={`recent-mobile-${entry.entryId}`}
                          openMenuId={openMenuId}
                          onToggleMenu={setOpenMenuId}
                          title={entry.episode.title}
                          wavReady={wavReady}
                          transcriptReady={transcriptReady}
                          onDownloadWav={() => {
                            const res = downloadCompiledEpisodeWav(entry.controller);
                            if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                          }}
                          onDownloadTranscript={() => {
                            const res = downloadEpisodeTranscriptFile(entry.episode);
                            setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                          }}
                          onRemove={() => onRemoveEpisode(entry.entryId)}
                        />
                      </div>
                    </div>

                    {/* Tablet / Desktop media card (>= 640px) */}
                    <div className="hidden sm:flex sm:flex-1 sm:flex-col sm:justify-between sm:gap-3">
                      <div className="space-y-3">
                        <StudioCoverFrame
                          hosts={entry.episode.hosts}
                          durationLabel={meta.durationLabel}
                          progressPercent={meta.progressPercent}
                          variant="grid"
                          disabled={!meta.canOpen}
                          onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                          playAriaLabel={`${meta.ctaLabel} ${entry.episode.title}`}
                        />

                        <div className="space-y-1.5 px-0.5">
                          <h3 className="kuro-clamp-2 font-display text-[15px] font-semibold leading-snug text-[var(--kuro-studio-ink)]">
                            {entry.episode.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--kuro-studio-muted)]">
                            <HostDots hosts={entry.episode.hosts} compact />
                            <span aria-hidden="true">·</span>
                            <span>{formatEpisodeLengthLabel(entry.episode.length)}</span>
                            {meta.isInProgress ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="kuro-tabular font-mono-kuro text-[var(--kuro-studio-ink)]">
                                  {meta.progressPercent}%
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={!meta.canOpen}
                          onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                          className="kuro-interactive inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--kuro-studio-ink)] px-3.5 py-2 text-xs font-semibold text-[var(--kuro-studio-bg)] hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                        >
                          {meta.ctaMode === "replay" ? (
                            <ReplayGlyph className="h-3.5 w-3.5" />
                          ) : (
                            <PlayGlyph className="h-3 w-3" />
                          )}
                          <span>{meta.ctaLabel}</span>
                        </button>

                        <EpisodeOverflowMenu
                          menuId={`recent-grid-${entry.entryId}`}
                          openMenuId={openMenuId}
                          onToggleMenu={setOpenMenuId}
                          title={entry.episode.title}
                          wavReady={wavReady}
                          transcriptReady={transcriptReady}
                          onDownloadWav={() => {
                            const res = downloadCompiledEpisodeWav(entry.controller);
                            if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                          }}
                          onDownloadTranscript={() => {
                            const res = downloadEpisodeTranscriptFile(entry.episode);
                            setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                          }}
                          onRemove={() => onRemoveEpisode(entry.entryId)}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* E. Explore Kuro — quiet Sample Preview shelf when user already has session episodes */}
        {hasSessionEpisodes ? (
          <section
            aria-label="Explore Kuro"
            className="space-y-3 border-t border-[var(--kuro-studio-border)]/70 pt-6"
          >
            <h2 className="font-display text-base font-semibold text-[var(--kuro-studio-ink)]">
              Explore Kuro
            </h2>

            <button
              type="button"
              onClick={onTrySample}
              className="kuro-interactive group flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/45 px-4 py-3 text-left hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface)]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
            >
              <span className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-[var(--kuro-studio-gold)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--kuro-studio-gold)]">
                    Sample Preview
                  </span>
                  <span className="kuro-tabular font-mono-kuro text-[var(--kuro-studio-muted)]">
                    {SAMPLE_PREVIEW_DURATION_LABEL}
                  </span>
                  <span aria-hidden="true" className="text-[var(--kuro-studio-muted)]">
                    ·
                  </span>
                  <span className="text-[var(--kuro-studio-muted)]">Captions preview</span>
                </span>
                <span className="kuro-clamp-2 block font-display text-sm font-semibold text-[var(--kuro-studio-ink)] sm:text-[15px]">
                  {sampleEpisode.title}
                </span>
              </span>

              <span
                aria-hidden="true"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--kuro-studio-border)] px-3.5 py-2 text-xs font-semibold text-[var(--kuro-studio-ink)] group-hover:border-[var(--kuro-studio-border-strong)]"
              >
                <PlayGlyph className="h-3 w-3" />
                Play
              </span>
            </button>
          </section>
        ) : null}
      </div>
    </section>
  );
}
