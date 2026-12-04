"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Host } from "@contracts/episode.schema";
import { getSampleEpisode } from "@/lib/episode/fixtures";
import { buildCompiledEpisodeManifest } from "@/lib/experience/compiled-playback";
import {
  canDownloadEpisodeTranscript,
  canDownloadEpisodeWav,
  downloadCompiledEpisodeWav,
  downloadEpisodeTranscriptFile,
  downloadEpisodeVideoFile,
} from "@/lib/experience/downloads";
import { exportEpisodeVideo } from "@/lib/experience/video-exporter";
import {
  buildFeaturedPlayAriaLabel,
  deriveEpisodePlaybackMeta,
  formatEpisodeLengthLabel,
  getInitialStarterTopicBatch,
  getRecentSessionEpisodes,
  pickNextStarterTopicBatch,
  QUIET_SESSION_DISCLOSURE,
  SAMPLE_PREVIEW_DURATION_LABEL,
  selectFeaturedEpisode,
  type StarterTopic,
} from "@/lib/experience/episodes-library";
import {
  MAX_LOCAL_EPISODES,
  MAX_SESSION_EPISODES,
  type SessionEpisodeRecord,
} from "@/lib/experience/session-episode-store";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";

export interface SessionEpisodesScreenProps {
  entries: SessionEpisodeRecord[];
  activeEntryId: string | null;
  evictedCount: number;
  isOnline?: boolean;
  savingOfflineIds?: Readonly<Record<string, boolean>>;
  onPlayEpisode: (entryId: string, mode: "continue" | "replay") => void;
  onSaveOffline?: (entryId: string) => Promise<{ ok: boolean; error?: string }> | void;
  onRemoveOfflineCopy?: (entryId: string) => Promise<{ ok: boolean; error?: string }> | void;
  onRemoveEpisode: (entryId: string) => void;
  onCreateAnother: () => void;
  onSelectStarterTopic: (prompt: string) => void;
  onTrySample: () => void;
}

const POSTER_WAVE_BARS = [24, 42, 68, 52, 86, 62, 38, 76, 54, 34, 48, 28] as const;

const POSTER_IDENTITY_TINTS: Readonly<
  Record<KuromateIdentityProfileId, { body: string; accent: string }>
> = {
  kuromate_maya_v1: { body: "#1E4ED8", accent: "#38E8FF" },
  kuromate_leo_v1: { body: "#D97706", accent: "#F5BE58" },
  kuromate_sam_v1: { body: "#059669", accent: "#7CE3B0" },
  kuromate_guest_01_v1: { body: "#7C3AED", accent: "#C4B5FD" },
  kuromate_guest_02_v1: { body: "#BE123C", accent: "#FDA4AF" },
  kuromate_guest_03_v1: { body: "#0E7490", accent: "#67E8F9" },
};

function resolveHostTint(host: Host, index: number) {
  if ((KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(host.voiceId)) {
    return POSTER_IDENTITY_TINTS[host.voiceId as KuromateIdentityProfileId];
  }
  const fallbackId = KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length];
  return POSTER_IDENTITY_TINTS[fallbackId];
}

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

function RefreshTopicsGlyph({
  className = "h-4 w-4",
  angle = 0,
}: {
  className?: string;
  angle?: number;
}) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={`kuro-topic-refresh-icon ${className}`}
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

function QuestionGlyph({ className = "h-4 w-4" }: { className?: string }) {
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
      <path d="M7.15 7.15a2 2 0 1 1 2.9 1.78c-.63.33-1.05.78-1.05 1.47v.35" />
      <circle cx="9" cy="12.7" r="0.6" fill="currentColor" stroke="none" />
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

function VideoExportGlyph({ className = "h-4 w-4" }: { className?: string }) {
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
      <rect x="4.5" y="2.25" width="9" height="13.5" rx="2" />
      <path d="m7.75 6.8 3.25 2.2-3.25 2.2V6.8Z" fill="currentColor" stroke="none" />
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
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span aria-hidden="true" className="inline-flex shrink-0 items-center -space-x-1">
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
  savedOffline: boolean;
  canSaveOffline: boolean;
  isSavingOffline: boolean;
  isExportingThisVideo: boolean;
  isAnyVideoExporting: boolean;
  onSaveOffline?: () => void;
  onRemoveOfflineCopy?: () => void;
  onDownloadWav: () => void;
  onDownloadVideo: () => void;
  onDownloadTranscript: () => void;
  onRemove: () => void;
  compactButton?: boolean;
}

function EpisodeOverflowMenu({
  menuId,
  openMenuId,
  onToggleMenu,
  title,
  wavReady,
  transcriptReady,
  savedOffline,
  canSaveOffline,
  isSavingOffline,
  isExportingThisVideo,
  isAnyVideoExporting,
  onSaveOffline,
  onRemoveOfflineCopy,
  onDownloadWav,
  onDownloadVideo,
  onDownloadTranscript,
  onRemove,
  compactButton = false,
}: EpisodeOverflowMenuProps) {
  const isOpen = openMenuId === menuId;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      // Restore focus to trigger when menu closes via Escape (if focus wasn't moved elsewhere)
      const active = document.activeElement;
      if (!active || active === document.body || triggerRef.current?.parentElement?.contains(active)) {
        triggerRef.current?.focus();
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  return (
    <div className="relative shrink-0" data-episode-menu-root="true">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`More actions for ${title}`}
        onClick={() => onToggleMenu(isOpen ? null : menuId)}
        className={`kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] hover:text-[var(--kuro-studio-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] ${
          compactButton
            ? "border-[var(--kuro-studio-border)]/80 bg-transparent"
            : "border-[var(--kuro-studio-border)] bg-transparent"
        }`}
      >
        <MoreGlyph />
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label={`Actions for ${title}`}
          className="kuro-episode-menu absolute right-0 bottom-full z-30 mb-2 w-56 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface-hi)] p-1.5 shadow-[0_14px_34px_-12px_oklch(0.06_0.01_45/0.85)]"
        >
          {savedOffline && onRemoveOfflineCopy ? (
            <button
              type="button"
              role="menuitem"
              disabled={isSavingOffline}
              onClick={() => {
                onRemoveOfflineCopy();
                onToggleMenu(null);
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <DownloadGlyph className="h-4 w-4 shrink-0 text-emerald-300" />
              <span>Remove offline download</span>
            </button>
          ) : onSaveOffline ? (
            <button
              type="button"
              role="menuitem"
              disabled={!canSaveOffline || isSavingOffline}
              onClick={() => {
                onSaveOffline();
                onToggleMenu(null);
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <DownloadGlyph className="h-4 w-4 shrink-0 text-[var(--kuro-studio-muted)]" />
              <span className="min-w-0 flex-1">
                <span className="block">{isSavingOffline ? "Saving offline..." : "Save offline"}</span>
                {!canSaveOffline ? (
                  <span className="block text-[10.5px] text-[var(--kuro-studio-muted)]">
                    Available after audio finishes
                  </span>
                ) : null}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            role="menuitem"
            disabled={!wavReady}
            onClick={() => {
              onDownloadWav();
              onToggleMenu(null);
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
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
            data-kuro-episodes-download-video="true"
            disabled={!wavReady || isAnyVideoExporting}
            onClick={() => {
              onDownloadVideo();
              onToggleMenu(null);
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <VideoExportGlyph className="h-4 w-4 shrink-0 text-[var(--kuro-studio-muted)]" />
            <span className="min-w-0 flex-1">
              <span className="block">
                {isExportingThisVideo ? "Exporting 9:16 video..." : "Download video"}
              </span>
              {!wavReady ? (
                <span className="block text-[10.5px] text-[var(--kuro-studio-muted)]">
                  {savedOffline ? "Open episode to export video" : "Ready when audio finishes"}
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
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <TranscriptGlyph className="h-4 w-4 shrink-0 text-[var(--kuro-studio-muted)]" />
            <span>Download transcript</span>
          </button>

          <div role="separator" className="my-1 h-px bg-[var(--kuro-studio-border)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onRemove();
              onToggleMenu(null);
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--kuro-studio-danger-ink)] transition-colors hover:bg-[var(--kuro-studio-danger-bg)]/75"
          >
            <TrashGlyph className="h-4 w-4 shrink-0" />
            <span>Remove from session</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

interface EpisodePosterProps {
  hosts: readonly Host[];
  title?: string;
  durationLabel: string;
  progressPercent: number;
  ctaMode?: "continue" | "replay";
  isSample?: boolean;
  variant: "featured" | "compact" | "grid";
  isFeaturedSlot?: boolean;
}

/**
 * Shared prototype podcast poster scene built purely with Kuro studio styling & SVG/HTML
 * silhouettes (reusing placeholder host palette from `kuromate-preview.tsx`).
 */
function EpisodePoster({
  hosts,
  title,
  durationLabel,
  progressPercent,
  ctaMode = "continue",
  isSample = false,
  variant,
  isFeaturedSlot = false,
}: EpisodePosterProps) {
  const isCompact = variant === "compact";
  const isFeatured = variant === "featured";
  const clampedProgress = Math.min(100, Math.max(0, progressPercent));

  return (
    <div
      data-kuro-slot={isFeaturedSlot ? "episode-poster" : undefined}
      className={`kuro-media-cover-outline relative flex w-full items-center justify-center overflow-hidden bg-[#0e0a08] ${
        isFeatured
          ? "aspect-[16/9] max-h-[224px] rounded-xl sm:aspect-[16/8.2] sm:max-h-[300px] lg:aspect-[21/8.5] lg:max-h-[320px]"
          : isCompact
            ? "h-[68px] w-[68px] rounded-lg"
            : "aspect-[16/10] rounded-xl"
      }`}
    >
      {/* Portrait studio overhead lamp (strictly behind artwork at z-0) + subtle contextual monitor outline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background: isSample
            ? "radial-gradient(circle at 50% 34%, oklch(0.42 0.065 72 / 0.2) 0%, oklch(0.15 0.015 48 / 0.08) 64%, transparent 100%)"
            : "radial-gradient(circle at 50% 32%, oklch(0.42 0.055 46 / 0.22) 0%, oklch(0.14 0.015 48 / 0.08) 64%, transparent 100%)",
        }}
      />

      {!isCompact ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[16%] top-[18%] z-10 h-[42%] rounded-xl border border-white/[0.06] bg-white/[0.02]"
        >
          <div className="flex h-full items-center justify-center gap-1 opacity-40">
            {POSTER_WAVE_BARS.slice(0, isFeatured ? 12 : 8).map((height, idx) => (
              <span
                key={idx}
                className="w-[3px] rounded-full bg-[var(--kuro-studio-ink)]/55"
                style={{ height: `${Math.round(height * (isFeatured ? 0.34 : 0.24))}%` }}
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* Placeholder Kuromate silhouette cast derived dynamically from hosts[] */}
      <div
        aria-hidden="true"
        className={`relative z-10 flex flex-col items-center justify-end ${
          isFeatured ? "mt-auto pb-2.5 sm:pb-3.5" : isCompact ? "mt-auto pb-1.5" : "mt-auto pb-2"
        }`}
      >
        <div
          className={`flex items-end justify-center ${
            isFeatured ? "gap-4 sm:gap-7" : isCompact ? "gap-1.5" : "gap-3"
          }`}
        >
          {hosts.map((host, idx) => {
            const tint = resolveHostTint(host, idx);
            const elevated = hosts.length === 3 && idx === 1;
            return (
              <div
                key={host.id}
                className={`flex flex-col items-center ${elevated ? "-translate-y-1" : ""}`}
              >
                <div
                  className={`flex items-center justify-center rounded-[42%] border border-white/25 shadow-[inset_0_-2px_5px_rgba(0,0,0,0.4)] ${
                    isFeatured
                      ? "h-8 w-10 sm:h-11 sm:w-13"
                      : isCompact
                        ? "h-4 w-5"
                        : "h-7 w-9"
                  }`}
                  style={{ backgroundColor: tint.body }}
                >
                  <span className={`flex ${isCompact ? "gap-0.5" : "gap-1.5"}`}>
                    <span
                      className={`${isCompact ? "h-0.5 w-0.5" : "h-1.5 w-1.5"} rounded-full`}
                      style={{ backgroundColor: tint.accent }}
                    />
                    <span
                      className={`${isCompact ? "h-0.5 w-0.5" : "h-1.5 w-1.5"} rounded-full`}
                      style={{ backgroundColor: tint.accent }}
                    />
                  </span>
                </div>
                <div
                  className={`-mt-px rounded-t-md border-x border-t border-white/20 ${
                    isFeatured
                      ? "h-6 w-9 sm:h-8 sm:w-12"
                      : isCompact
                        ? "h-2.5 w-4"
                        : "h-5 w-8"
                  }`}
                  style={{ backgroundColor: tint.body }}
                />
              </div>
            );
          })}
        </div>
        <div
          className={`${
            isCompact ? "w-14" : isFeatured ? "w-44 sm:w-64" : "w-32"
          } h-1.5 rounded-full border-t border-white/15 bg-[var(--kuro-studio-surface-hi)]`}
        />
      </div>

      {/* Top contrast scrim & internal overlays for Featured poster */}
      {isFeatured ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-black/82 via-black/48 to-transparent"
          />

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-4">
            <span className="kuro-clamp-2 min-w-0 flex-1 font-display text-[15px] leading-snug font-semibold tracking-tight text-white sm:text-xl">
              {title}
            </span>

            {isSample ? (
              <span className="shrink-0 rounded-full border border-[var(--kuro-studio-gold)]/35 bg-black/65 px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--kuro-studio-gold)] backdrop-blur-xs">
                Sample Preview
              </span>
            ) : null}
          </div>

          {/* Centered decorative Play / Continue / Replay visual (non-interactive; parent is one button) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          >
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/62 text-white shadow-[0_10px_28px_-10px_rgba(0,0,0,0.85)] backdrop-blur-xs transition-transform duration-150 group-hover:scale-105">
              {ctaMode === "replay" ? (
                <ReplayGlyph className="h-5 w-5" />
              ) : (
                <PlayGlyph className="h-5 w-5" />
              )}
            </span>
          </span>
        </>
      ) : null}

      {/* Bottom-right tabular duration stamp */}
      <span
        className={`kuro-tabular font-mono-kuro pointer-events-none absolute z-20 rounded bg-black/75 font-medium text-[var(--kuro-studio-ink)] ${
          isCompact
            ? "right-1 bottom-1 px-1 py-0.5 text-[9.5px]"
            : "right-2.5 bottom-2.5 px-2 py-0.5 text-[11px]"
        }`}
      >
        {durationLabel}
      </span>

      {/* 3px terracotta progress line along bottom edge ONLY when real progress > 0 */}
      {clampedProgress > 0 ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 h-[3px] bg-white/15"
        >
          <div
            className="h-full bg-[var(--kuro-studio-accent)] transition-[width] duration-200"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function SessionEpisodesScreen({
  entries,
  activeEntryId,
  evictedCount,
  isOnline = true,
  savingOfflineIds = {},
  onPlayEpisode,
  onSaveOffline,
  onRemoveOfflineCopy,
  onRemoveEpisode,
  onCreateAnother,
  onSelectStarterTopic,
  onTrySample,
}: SessionEpisodesScreenProps) {
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [exportingVideoState, setExportingVideoState] = useState<{
    entryId: string;
    title: string;
    percent: number;
    statusLabel: string;
  } | null>(null);
  const [isDisclosureOpen, setIsDisclosureOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [topicBatch, setTopicBatch] = useState<readonly StarterTopic[]>(() =>
    getInitialStarterTopicBatch(),
  );
  const [batchVersion, setBatchVersion] = useState(0);
  const [refreshAngle, setRefreshAngle] = useState(0);
  const [refreshAnnouncement, setRefreshAnnouncement] = useState("");

  const disclosureContainerRef = useRef<HTMLDivElement | null>(null);
  const disclosureTriggerRef = useRef<HTMLButtonElement | null>(null);
  const disclosureCloseTimerRef = useRef<number | null>(null);
  const suppressNextFocusOpenRef = useRef(false);
  const nonMousePointerRef = useRef(false);
  const announceRafRef = useRef<number | null>(null);
  const videoExportAbortRef = useRef<AbortController | null>(null);
  const videoExportCleanupsRef = useRef<Array<() => void>>([]);

  const sampleEpisode = useMemo(() => getSampleEpisode(), []);
  const featuredEntry = useMemo(
    () => selectFeaturedEpisode(entries, activeEntryId),
    [entries, activeEntryId],
  );
  const recentEntries = useMemo(
    () => getRecentSessionEpisodes(entries, featuredEntry?.entryId ?? null),
    [entries, featuredEntry?.entryId],
  );

  // Randomize starter topics on client mount (deferred via rAF for hydration & React 19 lint safety).
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setTopicBatch((prev) => pickNextStarterTopicBatch(prev.map((item) => item.id)));
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (announceRafRef.current !== null) {
        window.cancelAnimationFrame(announceRafRef.current);
      }
      if (disclosureCloseTimerRef.current !== null) {
        window.clearTimeout(disclosureCloseTimerRef.current);
      }
      videoExportAbortRef.current?.abort();
      videoExportAbortRef.current = null;
      for (const dispose of videoExportCleanupsRef.current) {
        dispose();
      }
      videoExportCleanupsRef.current = [];
    };
  }, []);

  const clearDisclosureCloseTimer = useCallback(() => {
    if (disclosureCloseTimerRef.current !== null) {
      window.clearTimeout(disclosureCloseTimerRef.current);
      disclosureCloseTimerRef.current = null;
    }
  }, []);

  const openDisclosure = useCallback(() => {
    clearDisclosureCloseTimer();
    setIsDisclosureOpen(true);
  }, [clearDisclosureCloseTimer]);

  const scheduleDisclosureClose = useCallback(() => {
    clearDisclosureCloseTimer();
    disclosureCloseTimerRef.current = window.setTimeout(() => {
      disclosureCloseTimerRef.current = null;
      setIsDisclosureOpen(false);
    }, 140);
  }, [clearDisclosureCloseTimer]);

  // Disclosure Escape + outside pointerdown closing
  useEffect(() => {
    if (!isDisclosureOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && disclosureContainerRef.current?.contains(target)) return;
      clearDisclosureCloseTimer();
      setIsDisclosureOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        clearDisclosureCloseTimer();
        suppressNextFocusOpenRef.current = true;
        setIsDisclosureOpen(false);
        disclosureTriggerRef.current?.focus();
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDisclosureOpen, clearDisclosureCloseTimer]);

  // Episode overflow menu Escape + outside pointerdown closing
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

  const handleRefreshTopics = () => {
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

  const featuredMeta = featuredEntry ? deriveEpisodePlaybackMeta(featuredEntry.snapshot) : null;
  const featuredWavReady = featuredEntry ? canDownloadEpisodeWav(featuredEntry.snapshot) : false;
  const featuredTranscriptReady = featuredEntry
    ? canDownloadEpisodeTranscript(featuredEntry.episode)
    : false;
  const featuredIsOfflineUnavailable = Boolean(
    featuredEntry && !isOnline && !featuredEntry.savedOffline && !featuredEntry.hasInMemoryAudio,
  );
  const featuredCanOpen = Boolean(
    featuredEntry &&
      featuredMeta &&
      !featuredIsOfflineUnavailable &&
      (featuredMeta.canOpen || featuredEntry.needsAudioHydration),
  );
  const featuredIsSavingOffline = Boolean(
    featuredEntry && savingOfflineIds[featuredEntry.entryId],
  );
  const hasSessionEpisodes = entries.length > 0;

  async function triggerSaveOffline(entryId: string) {
    if (!onSaveOffline) return;
    const res = await onSaveOffline(entryId);
    if (!res || res.ok) {
      setDownloadFeedback("Saved offline for no-Wi-Fi listening.");
    } else if (res.error) {
      setDownloadFeedback(res.error);
    }
  }

  async function triggerRemoveOfflineCopy(entryId: string) {
    if (!onRemoveOfflineCopy) return;
    const res = await onRemoveOfflineCopy(entryId);
    if (!res || res.ok) {
      setDownloadFeedback("Removed offline audio download.");
    } else if (res.error) {
      setDownloadFeedback(res.error);
    }
  }

  function handleCancelVideoExport() {
    videoExportAbortRef.current?.abort();
    videoExportAbortRef.current = null;
    setExportingVideoState(null);
    setDownloadFeedback("Video export cancelled.");
  }

  async function triggerDownloadVideo(entry: SessionEpisodeRecord) {
    const snap = entry.controller.getSnapshot();
    const wavBlob = entry.controller.getFullWavBlob();
    if (!canDownloadEpisodeWav(snap) || !wavBlob || exportingVideoState) {
      return;
    }

    const manifest = buildCompiledEpisodeManifest({
      episode: entry.episode,
      batches: snap.batches,
      timeline: snap.timeline,
      totalBatches: snap.totalBatches,
    });

    const controller = new AbortController();
    videoExportAbortRef.current = controller;
    setExportingVideoState({
      entryId: entry.entryId,
      title: entry.episode.title,
      percent: 0,
      statusLabel: "Exporting MP4 video…",
    });
    setDownloadFeedback(null);

    try {
      const result = await exportEpisodeVideo({
        episode: entry.episode,
        manifest,
        studioStyle: entry.studioStyle,
        wavBlob,
        signal: controller.signal,
        onProgress: (percent) => {
          setExportingVideoState((prev) =>
            prev && prev.entryId === entry.entryId ? { ...prev, percent } : prev,
          );
        },
        onStatus: (statusLabel) => {
          setExportingVideoState((prev) =>
            prev && prev.entryId === entry.entryId ? { ...prev, statusLabel } : prev,
          );
        },
      });
      if (controller.signal.aborted) return;
      const dl = downloadEpisodeVideoFile(result.blob, result.filename);
      videoExportCleanupsRef.current.push(dl.dispose);
      setDownloadFeedback(`Video saved (${result.filename})`);
    } catch (err) {
      if (
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof Error && err.name === "AbortError") ||
        controller.signal.aborted
      ) {
        setDownloadFeedback("Video export cancelled.");
        return;
      }
      setDownloadFeedback(
        err instanceof Error ? err.message : "Could not export 9:16 video in this browser.",
      );
    } finally {
      if (videoExportAbortRef.current === controller) {
        videoExportAbortRef.current = null;
        setExportingVideoState(null);
      }
    }
  }

  return (
    <section
      aria-label="Your Kuro Episodes"
      className="kuro-episodes relative min-h-[70vh] bg-transparent px-4 pt-3 pb-10 text-[var(--kuro-studio-ink)] sm:px-6 sm:pt-6 sm:pb-12"
    >
      <div className="mx-auto w-full max-w-[1040px] space-y-3 sm:space-y-6">
        {/* A. Page Header + Inline Quiet Session Disclosure + Floating ? Tooltip */}
        <header ref={disclosureContainerRef} className="relative space-y-0.5">
          <h1 className="font-display text-[22px] leading-[1.15] font-semibold tracking-tight text-[var(--kuro-studio-ink)] sm:text-3xl">
            Your Kuro Episodes
          </h1>

          <p className="text-xs leading-[1.35] text-[var(--kuro-studio-muted)] sm:text-sm">
            Your latest conversations, ready to continue or replay.
          </p>

          <div className="flex items-center gap-1 pt-0.5 text-xs text-[var(--kuro-studio-muted)]">
            <p className="leading-snug">{QUIET_SESSION_DISCLOSURE}</p>

            <button
              ref={disclosureTriggerRef}
              type="button"
              aria-label="Local episode storage details"
              aria-expanded={isDisclosureOpen}
              aria-controls="kuro-session-disclosure-tooltip"
              aria-describedby={isDisclosureOpen ? "kuro-session-disclosure-tooltip" : undefined}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") {
                  openDisclosure();
                }
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") {
                  scheduleDisclosureClose();
                }
              }}
              onPointerDown={(event) => {
                nonMousePointerRef.current = event.pointerType !== "mouse";
                suppressNextFocusOpenRef.current = true;
              }}
              onFocus={() => {
                if (suppressNextFocusOpenRef.current) {
                  suppressNextFocusOpenRef.current = false;
                  return;
                }
                openDisclosure();
              }}
              onBlur={(event) => {
                const next = event.relatedTarget as Node | null;
                if (next && disclosureContainerRef.current?.contains(next)) return;
                scheduleDisclosureClose();
              }}
              onClick={() => {
                clearDisclosureCloseTimer();
                if (nonMousePointerRef.current) {
                  nonMousePointerRef.current = false;
                  setIsDisclosureOpen((prev) => !prev);
                } else {
                  setIsDisclosureOpen((prev) => !prev);
                }
              }}
              className="kuro-interactive -my-2.5 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-[var(--kuro-studio-muted)] hover:text-[var(--kuro-studio-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
            >
              <QuestionGlyph className="h-3.5 w-3.5" />
            </button>
          </div>

          {isDisclosureOpen ? (
            <div
              id="kuro-session-disclosure-tooltip"
              role="tooltip"
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") {
                  clearDisclosureCloseTimer();
                }
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") {
                  scheduleDisclosureClose();
                }
              }}
              className="kuro-disclosure-tooltip absolute top-full left-0 right-0 z-40 mt-1.5 w-full max-w-full rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface-hi)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--kuro-studio-ink)] shadow-[0_14px_34px_-12px_oklch(0.06_0.01_45/0.88)] sm:right-auto sm:w-[360px] sm:max-w-[360px]"
            >
              <p>
                Kuro keeps your {MAX_LOCAL_EPISODES} most recent episodes in this browser so they
                stay listed after closing the tab. Tap &ldquo;Save offline&rdquo; on any compiled
                episode to store its audio locally for zero-Wi-Fi playback, or delete it anytime.
              </p>
              {evictedCount > 0 ? (
                <p className="mt-1.5 text-[var(--kuro-studio-muted)]">
                  {evictedCount} older episode{evictedCount === 1 ? " was" : "s were"} cleared after
                  reaching the {MAX_SESSION_EPISODES}-controller active limit.
                </p>
              ) : null}
            </div>
          ) : null}
        </header>

        {!isOnline ? (
          <div
            role="status"
            data-kuro-offline-banner="true"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-100"
          >
            <span className="font-semibold">
              You&apos;re offline — Saved episodes play with zero Wi-Fi. Unsaved episodes are
              greyed out until you reconnect.
            </span>
          </div>
        ) : null}

        {exportingVideoState ? (
          <div
            role="status"
            aria-live="polite"
            data-kuro-video-export-progress="true"
            className="space-y-2 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-3.5 py-2.5 text-xs text-[var(--kuro-studio-ink)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate font-medium">
                {exportingVideoState.statusLabel} — {exportingVideoState.title} ({exportingVideoState.percent}%)
              </span>
              <button
                type="button"
                data-kuro-video-export-cancel="true"
                onClick={handleCancelVideoExport}
                className="kuro-interactive min-h-8 shrink-0 rounded-lg border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]"
              >
                Cancel
              </button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[var(--kuro-studio-accent)] transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(0, exportingVideoState.percent))}%` }}
              />
            </div>
          </div>
        ) : null}

        {downloadFeedback ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3.5 py-2 text-xs font-medium text-[var(--kuro-studio-ink)]"
          >
            {downloadFeedback}
          </p>
        ) : null}

        {/* B. Unified Featured Podcast Preview (Single Interactive Preview Button + Slim Footer) */}
        <section aria-label="Featured episode" data-kuro-episodes-featured="true">
          {featuredEntry && featuredMeta ? (
            <article
              data-saved-offline={featuredEntry.savedOffline ? "true" : undefined}
              data-offline-unavailable={featuredIsOfflineUnavailable ? "true" : undefined}
              className="rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] p-2 sm:p-3"
            >
              <button
                type="button"
                disabled={!featuredCanOpen}
                aria-disabled={!featuredCanOpen}
                onClick={() => onPlayEpisode(featuredEntry.entryId, featuredMeta.ctaMode)}
                aria-label={
                  featuredIsOfflineUnavailable
                    ? `${featuredEntry.episode.title} not downloaded for offline playback`
                    : buildFeaturedPlayAriaLabel(
                        featuredMeta.ctaLabel,
                        featuredEntry.episode.title,
                      )
                }
                className={`kuro-interactive group block w-full rounded-xl text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed ${
                  featuredIsOfflineUnavailable
                    ? "kuro-episode-offline-unavailable"
                    : "disabled:opacity-60"
                }`}
              >
                <EpisodePoster
                  hosts={featuredEntry.episode.hosts}
                  title={featuredEntry.episode.title}
                  durationLabel={featuredMeta.durationLabel}
                  progressPercent={featuredMeta.progressPercent}
                  ctaMode={featuredMeta.ctaMode}
                  variant="featured"
                  isFeaturedSlot
                />
              </button>

              <div className="mt-1.5 flex min-h-11 flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--kuro-studio-muted)] sm:mt-2 sm:text-[13px]">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <HostDots hosts={featuredEntry.episode.hosts} />
                  {featuredEntry.savedOffline ? (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                      Saved offline ✓
                    </span>
                  ) : featuredIsOfflineUnavailable ? (
                    <span className="rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--kuro-studio-muted)]">
                      Not downloaded · Connect to Wi-Fi
                    </span>
                  ) : featuredEntry.needsAudioHydration && !featuredEntry.hasInMemoryAudio ? (
                    <span className="rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--kuro-studio-muted)]">
                      Audio not saved
                    </span>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!featuredEntry.savedOffline && featuredWavReady && onSaveOffline ? (
                    <button
                      type="button"
                      data-kuro-save-offline="true"
                      disabled={featuredIsSavingOffline}
                      onClick={() => void triggerSaveOffline(featuredEntry.entryId)}
                      className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)] disabled:opacity-50"
                    >
                      {featuredIsSavingOffline ? "Saving..." : "Save offline"}
                    </button>
                  ) : null}
                  <span>{formatEpisodeLengthLabel(featuredEntry.episode.length)}</span>
                  {featuredMeta.isInProgress ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="kuro-tabular font-mono-kuro text-[var(--kuro-studio-ink)]">
                        {featuredMeta.progressPercent}%
                      </span>
                    </>
                  ) : null}
                  <EpisodeOverflowMenu
                    menuId={`featured-${featuredEntry.entryId}`}
                    openMenuId={openMenuId}
                    onToggleMenu={setOpenMenuId}
                    title={featuredEntry.episode.title}
                    wavReady={featuredWavReady}
                    transcriptReady={featuredTranscriptReady}
                    savedOffline={featuredEntry.savedOffline}
                    canSaveOffline={featuredWavReady}
                    isSavingOffline={featuredIsSavingOffline}
                    isExportingThisVideo={exportingVideoState?.entryId === featuredEntry.entryId}
                    isAnyVideoExporting={Boolean(exportingVideoState)}
                    onSaveOffline={() => void triggerSaveOffline(featuredEntry.entryId)}
                    onRemoveOfflineCopy={() => void triggerRemoveOfflineCopy(featuredEntry.entryId)}
                    onDownloadWav={() => {
                      const res = downloadCompiledEpisodeWav(featuredEntry.controller);
                      if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                    }}
                    onDownloadVideo={() => void triggerDownloadVideo(featuredEntry)}
                    onDownloadTranscript={() => {
                      const res = downloadEpisodeTranscriptFile(featuredEntry.episode);
                      setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                    }}
                    onRemove={() => onRemoveEpisode(featuredEntry.entryId)}
                    compactButton
                  />
                </div>
              </div>
            </article>
          ) : (
            <article className="rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] p-2 sm:p-3">
              <button
                type="button"
                onClick={onTrySample}
                aria-label={buildFeaturedPlayAriaLabel("Play", sampleEpisode.title)}
                className="kuro-interactive group block w-full rounded-xl text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
              >
                <EpisodePoster
                  hosts={sampleEpisode.hosts}
                  title={sampleEpisode.title}
                  durationLabel={SAMPLE_PREVIEW_DURATION_LABEL}
                  progressPercent={0}
                  ctaMode="continue"
                  isSample
                  variant="featured"
                  isFeaturedSlot
                />
              </button>

              <div className="mt-1.5 flex min-h-9 items-center justify-between gap-2 px-1 text-xs text-[var(--kuro-studio-muted)] sm:mt-2 sm:text-[13px]">
                <HostDots hosts={sampleEpisode.hosts} />
                <span className="shrink-0">{formatEpisodeLengthLabel(sampleEpisode.length)}</span>
              </div>
            </article>
          )}
        </section>

        {/* C. Create-Next-Episode Band + 3-Tag Randomized Topic Row + Pinned Refresh */}
        <section
          aria-label="Create your next episode"
          data-kuro-episodes-create-band="true"
          className="space-y-2.5 border-y border-[var(--kuro-studio-border)]/80 py-3 sm:space-y-3.5 sm:py-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <h2 className="font-display text-base leading-snug font-semibold tracking-tight text-[var(--kuro-studio-ink)] sm:text-xl">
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

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[var(--kuro-studio-muted)]">Need an idea?</p>

            <div className="flex items-center gap-2">
              <div
                className="kuro-topic-strip"
                role="group"
                aria-label="Starter episode topics"
              >
                {topicBatch.map((topic) => (
                  <button
                    key={`${batchVersion}-${topic.id}`}
                    type="button"
                    onClick={() => onSelectStarterTopic(topic.prompt)}
                    title={topic.label}
                    aria-label={topic.label}
                    className={`kuro-interactive kuro-topic-chip min-h-11 max-w-[138px] rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3.5 py-2 text-xs font-medium text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:max-w-[180px] ${
                      batchVersion > 0 ? "kuro-topic-chip-enter" : ""
                    }`}
                  >
                    {topic.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleRefreshTopics}
                aria-label="Show different topic ideas"
                data-kuro-topic-refresh="true"
                className="kuro-interactive inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)] transition-transform duration-100 hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
              >
                <RefreshTopicsGlyph angle={refreshAngle} className="h-4 w-4" />
              </button>
            </div>

            <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {refreshAnnouncement}
            </span>
          </div>
        </section>

        {/* D. Recent Episodes (Newest to Oldest) */}
        <section
          aria-label="Recent episodes"
          data-kuro-episodes-recent="true"
          className="space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--kuro-studio-ink)] sm:text-lg">
              Recent episodes
            </h2>
            {hasSessionEpisodes ? (
              <span className="kuro-tabular font-mono-kuro text-xs text-[var(--kuro-studio-muted)]">
                {entries.length} of {MAX_LOCAL_EPISODES}
              </span>
            ) : null}
          </div>

          {!hasSessionEpisodes ? (
            <p className="text-sm text-[var(--kuro-studio-muted)]">
              Your generated episodes will appear here.
            </p>
          ) : recentEntries.length === 0 ? (
            <p className="text-sm text-[var(--kuro-studio-muted)]">
              Your other generated episodes will appear here.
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
                const isOfflineUnavailable =
                  !isOnline && !entry.savedOffline && !entry.hasInMemoryAudio;
                const canOpenCard = isOfflineUnavailable
                  ? false
                  : meta.canOpen || entry.needsAudioHydration;
                const isSavingOffline = Boolean(savingOfflineIds[entry.entryId]);

                return (
                  <li
                    key={entry.entryId}
                    data-saved-offline={entry.savedOffline ? "true" : undefined}
                    data-offline-unavailable={isOfflineUnavailable ? "true" : undefined}
                    className="rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] p-2.5 transition-colors hover:border-[var(--kuro-studio-border-strong)] sm:flex sm:flex-col sm:p-3"
                  >
                    {/* Mobile compact horizontal row (< 640px) */}
                    <div className="flex items-center gap-3 sm:hidden">
                      <button
                        type="button"
                        disabled={!canOpenCard}
                        aria-disabled={!canOpenCard}
                        onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                        aria-label={
                          isOfflineUnavailable
                            ? `${entry.episode.title} not downloaded for offline playback`
                            : buildFeaturedPlayAriaLabel(meta.ctaLabel, entry.episode.title)
                        }
                        className={`kuro-interactive group flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed ${
                          isOfflineUnavailable
                            ? "kuro-episode-offline-unavailable"
                            : "disabled:opacity-55"
                        }`}
                      >
                        <div className="shrink-0">
                          <EpisodePoster
                            hosts={entry.episode.hosts}
                            durationLabel={meta.durationLabel}
                            progressPercent={meta.progressPercent}
                            variant="compact"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="kuro-clamp-2 font-display text-sm leading-snug font-semibold text-[var(--kuro-studio-ink)]">
                            {entry.episode.title}
                          </h3>
                          <p className="kuro-tabular flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-[var(--kuro-studio-muted)]">
                            <span className="font-mono-kuro">{meta.durationLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatEpisodeLengthLabel(entry.episode.length)}</span>
                            {meta.isInProgress ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[var(--kuro-studio-ink)]">
                                  {meta.progressPercent}%
                                </span>
                              </>
                            ) : null}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--kuro-studio-muted)]">
                            <HostDots hosts={entry.episode.hosts} compact />
                            {entry.savedOffline ? (
                              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                Saved offline ✓
                              </span>
                            ) : isOfflineUnavailable ? (
                              <span className="text-[10px] font-semibold text-[var(--kuro-studio-muted)]">
                                · Not downloaded · Connect to Wi-Fi
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={!canOpenCard}
                          aria-disabled={!canOpenCard}
                          onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                          aria-label={buildFeaturedPlayAriaLabel(meta.ctaLabel, entry.episode.title)}
                          className="kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-[var(--kuro-studio-ink)] text-[var(--kuro-studio-bg)] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed disabled:opacity-45"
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
                          savedOffline={entry.savedOffline}
                          canSaveOffline={wavReady}
                          isSavingOffline={isSavingOffline}
                          isExportingThisVideo={exportingVideoState?.entryId === entry.entryId}
                          isAnyVideoExporting={Boolean(exportingVideoState)}
                          onSaveOffline={() => void triggerSaveOffline(entry.entryId)}
                          onRemoveOfflineCopy={() => void triggerRemoveOfflineCopy(entry.entryId)}
                          onDownloadWav={() => {
                            const res = downloadCompiledEpisodeWav(entry.controller);
                            if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                          }}
                          onDownloadVideo={() => void triggerDownloadVideo(entry)}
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
                      <div
                        className={`space-y-2.5 ${
                          isOfflineUnavailable ? "kuro-episode-offline-unavailable" : ""
                        }`}
                      >
                        <button
                          type="button"
                          disabled={!canOpenCard}
                          aria-disabled={!canOpenCard}
                          onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                          aria-label={
                            isOfflineUnavailable
                              ? `${entry.episode.title} not downloaded for offline playback`
                              : buildFeaturedPlayAriaLabel(meta.ctaLabel, entry.episode.title)
                          }
                          className="kuro-interactive group block w-full rounded-xl text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <EpisodePoster
                            hosts={entry.episode.hosts}
                            durationLabel={meta.durationLabel}
                            progressPercent={meta.progressPercent}
                            variant="grid"
                          />
                        </button>

                        <div className="space-y-1 px-0.5">
                          <h3 className="kuro-clamp-2 font-display text-[15px] leading-snug font-semibold text-[var(--kuro-studio-ink)]">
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
                          {entry.savedOffline ? (
                            <p className="pt-0.5 text-[11px] font-semibold text-emerald-200">
                              Saved offline ✓
                            </p>
                          ) : isOfflineUnavailable ? (
                            <p className="pt-0.5 text-[11px] font-medium text-[var(--kuro-studio-muted)]">
                              Not downloaded · Connect to Wi-Fi to load audio
                            </p>
                          ) : entry.needsAudioHydration && !entry.hasInMemoryAudio ? (
                            <p className="pt-0.5 text-[11px] font-medium text-[var(--kuro-studio-muted)]">
                              Audio not saved
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canOpenCard}
                            aria-disabled={!canOpenCard}
                            onClick={() => onPlayEpisode(entry.entryId, meta.ctaMode)}
                            className="kuro-interactive inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--kuro-studio-ink)] px-3.5 py-2 text-xs font-semibold text-[var(--kuro-studio-bg)] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {meta.ctaMode === "replay" ? (
                              <ReplayGlyph className="h-3.5 w-3.5" />
                            ) : (
                              <PlayGlyph className="h-3 w-3" />
                            )}
                            <span>{isOfflineUnavailable ? "Connect to Wi-Fi" : meta.ctaLabel}</span>
                          </button>

                          {!entry.savedOffline && wavReady && onSaveOffline ? (
                            <button
                              type="button"
                              data-kuro-save-offline="true"
                              disabled={isSavingOffline}
                              onClick={() => void triggerSaveOffline(entry.entryId)}
                              className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-2.5 py-2 text-xs font-semibold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] disabled:opacity-50"
                            >
                              {isSavingOffline ? "Saving..." : "Save offline"}
                            </button>
                          ) : null}
                        </div>

                        <EpisodeOverflowMenu
                          menuId={`recent-grid-${entry.entryId}`}
                          openMenuId={openMenuId}
                          onToggleMenu={setOpenMenuId}
                          title={entry.episode.title}
                          wavReady={wavReady}
                          transcriptReady={transcriptReady}
                          savedOffline={entry.savedOffline}
                          canSaveOffline={wavReady}
                          isSavingOffline={isSavingOffline}
                          isExportingThisVideo={exportingVideoState?.entryId === entry.entryId}
                          isAnyVideoExporting={Boolean(exportingVideoState)}
                          onSaveOffline={() => void triggerSaveOffline(entry.entryId)}
                          onRemoveOfflineCopy={() => void triggerRemoveOfflineCopy(entry.entryId)}
                          onDownloadWav={() => {
                            const res = downloadCompiledEpisodeWav(entry.controller);
                            if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                          }}
                          onDownloadVideo={() => void triggerDownloadVideo(entry)}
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

        {/* E. Explore Kuro — quiet Sample Preview shelf ONLY when user already has session episodes */}
        {hasSessionEpisodes ? (
          <section
            aria-label="Explore Kuro"
            data-kuro-episodes-explore="true"
            className="space-y-3 border-t border-[var(--kuro-studio-border)]/70 pt-5"
          >
            <h2 className="font-display text-base font-semibold text-[var(--kuro-studio-ink)]">
              Explore Kuro
            </h2>

            <button
              type="button"
              onClick={onTrySample}
              className="kuro-interactive group flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-4 py-3 text-left hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
            >
              <span className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-[var(--kuro-studio-gold)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--kuro-studio-gold)]">
                    Sample Preview
                  </span>
                  <span className="kuro-tabular font-mono-kuro text-[var(--kuro-studio-muted)]">
                    {SAMPLE_PREVIEW_DURATION_LABEL}
                  </span>
                </span>
                <span className="kuro-clamp-2 block font-display text-sm font-semibold text-[var(--kuro-studio-ink)] sm:text-[15px]">
                  {sampleEpisode.title}
                </span>
              </span>

              <span
                aria-hidden="true"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--kuro-studio-border)] px-3.5 py-2 text-xs font-semibold text-[var(--kuro-studio-ink)] group-hover:border-[var(--kuro-studio-border-strong)]"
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
