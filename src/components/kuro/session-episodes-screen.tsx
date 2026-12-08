"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CircleHelp,
  Download,
  FileText,
  Film,
  MoreHorizontal,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { Host } from "@contracts/episode.schema";
import { EpisodeMiniThumbnail } from "@/components/kuro/episodes/episode-mini-thumbnail";
import { FloatingKuroIsland } from "@/components/kuro/episodes/floating-kuro-island";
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
  QUIET_SESSION_DISCLOSURE,
  SAMPLE_PREVIEW_DURATION_LABEL,
  selectFeaturedEpisode,
} from "@/lib/experience/episodes-library";
import {
  MAX_LOCAL_EPISODES,
  MAX_SESSION_EPISODES,
  type SessionEpisodeRecord,
} from "@/lib/experience/session-episode-store";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  formatStudioStyleSummary,
} from "@/lib/experience/studio-style";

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
  onSelectStarterTopic?: (prompt: string) => void;
  onTrySample: () => void;
}

function PlayGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <Play aria-hidden="true" className={`${className} translate-x-[0.5px]`} fill="currentColor" />
  );
}

function ReplayGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <RotateCcw aria-hidden="true" className={className} strokeWidth={1.9} />;
}

function PlusGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Plus aria-hidden="true" className={className} strokeWidth={2} />;
}

function MoreGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <MoreHorizontal aria-hidden="true" className={className} strokeWidth={2} />;
}

function QuestionGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <CircleHelp aria-hidden="true" className={className} strokeWidth={1.8} />;
}

function DownloadGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Download aria-hidden="true" className={className} strokeWidth={1.8} />;
}

function VideoExportGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Film aria-hidden="true" className={className} strokeWidth={1.8} />;
}

function TranscriptGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <FileText aria-hidden="true" className={className} strokeWidth={1.8} />;
}

function TrashGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Trash2 aria-hidden="true" className={className} strokeWidth={1.8} />;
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

  const disclosureContainerRef = useRef<HTMLDivElement | null>(null);
  const disclosureTriggerRef = useRef<HTMLButtonElement | null>(null);
  const disclosureCloseTimerRef = useRef<number | null>(null);
  const suppressNextFocusOpenRef = useRef(false);
  const nonMousePointerRef = useRef(false);
  const videoExportAbortRef = useRef<AbortController | null>(null);
  const videoExportCleanupsRef = useRef<Array<() => void>>([]);

  const sampleEpisode = useMemo(() => getSampleEpisode(), []);

  // Deduplicate entries and implement Hero priority: Continue Watching (if in progress) else Recently Created.
  const deduplicatedEntries = useMemo(() => {
    const seen = new Set<string>();
    const unique: SessionEpisodeRecord[] = [];
    for (const entry of entries) {
      if (seen.has(entry.entryId)) continue;
      seen.add(entry.entryId);
      unique.push(entry);
    }
    return unique;
  }, [entries]);

  const { featuredEntry, heroMode } = useMemo(() => {
    if (deduplicatedEntries.length === 0) {
      return { featuredEntry: null, heroMode: "empty" as const };
    }
    const inProgress = deduplicatedEntries.filter(
      (entry) => deriveEpisodePlaybackMeta(entry.snapshot).isInProgress,
    );
    if (inProgress.length > 0) {
      const preferredInProgress =
        (activeEntryId
          ? inProgress.find((entry) => entry.entryId === activeEntryId)
          : undefined) ?? inProgress[0];
      return { featuredEntry: preferredInProgress, heroMode: "continue-watching" as const };
    }
    return {
      featuredEntry: selectFeaturedEpisode(deduplicatedEntries, activeEntryId),
      heroMode: "recently-created" as const,
    };
  }, [activeEntryId, deduplicatedEntries]);

  const recentEntries = useMemo(
    () =>
      deduplicatedEntries.filter((entry) => entry.entryId !== (featuredEntry?.entryId ?? null)),
    [deduplicatedEntries, featuredEntry?.entryId],
  );

  useEffect(() => {
    return () => {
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
  const hasSessionEpisodes = deduplicatedEntries.length > 0;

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
      className="kuro-episodes relative min-h-[70vh] bg-transparent px-4 pt-3 pb-24 text-[var(--kuro-studio-ink)] sm:px-6 sm:pt-6 sm:pb-20"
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

        {/* B. Featured Hero Slot: Horizontal Split Continue Watching / Recently Created -> Empty First Episode Prompt */}
        <section
          aria-label="Featured episode"
          data-kuro-episodes-featured="true"
          data-kuro-hero-mode={heroMode}
          className="space-y-2.5"
        >
          {featuredEntry && featuredMeta ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[var(--kuro-studio-ink)] sm:text-lg">
                  {heroMode === "continue-watching" ? "Continue Watching" : "Recently Created"}
                </h2>
              </div>

              <article
                data-kuro-episodes-hero-split="true"
                data-saved-offline={featuredEntry.savedOffline ? "true" : undefined}
                data-offline-unavailable={featuredIsOfflineUnavailable ? "true" : undefined}
                className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#FAF7F2]/12 bg-[var(--kuro-studio-surface)] sm:grid-cols-[300px_minmax(0,1fr)] md:grid-cols-[340px_minmax(0,1fr)]"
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
                  className={`kuro-interactive group block w-full overflow-hidden text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed sm:h-full ${
                    featuredIsOfflineUnavailable
                      ? "kuro-episode-offline-unavailable"
                      : "disabled:opacity-60"
                  }`}
                >
                  <EpisodeMiniThumbnail
                    hosts={featuredEntry.episode.hosts}
                    studioStyle={featuredEntry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG}
                    title={featuredEntry.episode.title}
                    durationLabel={featuredMeta.durationLabel}
                    progressPercent={featuredMeta.progressPercent}
                    ctaMode={featuredMeta.ctaMode}
                    savedOffline={featuredEntry.savedOffline}
                    offlineBlocked={featuredIsOfflineUnavailable}
                    variant="hero-split"
                  />
                </button>

                <div className="flex min-w-0 flex-col justify-between gap-4 p-4 sm:p-5">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display min-w-0 flex-1 text-lg leading-snug font-bold text-[#FAF7F2] break-words sm:text-[21px]">
                        {featuredEntry.episode.title}
                      </h3>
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

                    <p className="text-xs text-[#9A8C7E]">
                      {formatStudioStyleSummary(
                        featuredEntry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG,
                      )}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--kuro-studio-muted)]">
                      <HostDots hosts={featuredEntry.episode.hosts} compact />
                      <span aria-hidden="true">·</span>
                      <span>{formatEpisodeLengthLabel(featuredEntry.episode.length)}</span>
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

                    {featuredMeta.isInProgress ? (
                      <div className="flex max-w-[280px] items-center gap-2.5 pt-1">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#FAF7F2]/12">
                          <div
                            className="h-full rounded-full bg-[#D94B2B]"
                            style={{ width: `${featuredMeta.progressPercent}%` }}
                          />
                        </div>
                        <span className="kuro-tabular font-mono-kuro text-[11px] text-[#A89A8B]">
                          {featuredMeta.progressPercent}%
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!featuredCanOpen}
                      aria-disabled={!featuredCanOpen}
                      onClick={() => onPlayEpisode(featuredEntry.entryId, featuredMeta.ctaMode)}
                      className="kuro-interactive inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#D94B2B] px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] disabled:cursor-not-allowed disabled:bg-[#2A2420] disabled:text-[#8D7E70]"
                    >
                      {featuredMeta.ctaMode === "replay" ? (
                        <ReplayGlyph className="h-3.5 w-3.5" />
                      ) : (
                        <PlayGlyph className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {featuredIsOfflineUnavailable ? "Connect to Wi-Fi" : featuredMeta.ctaLabel}
                      </span>
                    </button>

                    {!featuredEntry.savedOffline && featuredWavReady && onSaveOffline ? (
                      <button
                        type="button"
                        data-kuro-save-offline="true"
                        disabled={featuredIsSavingOffline}
                        onClick={() => void triggerSaveOffline(featuredEntry.entryId)}
                        className="kuro-interactive min-h-11 rounded-xl border border-[#FAF7F2]/14 bg-[#141210] px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] hover:border-[#D94B2B]/60 disabled:opacity-50"
                      >
                        {featuredIsSavingOffline ? "Saving..." : "Save offline"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            </>
          ) : (
            <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#FAF7F2]/12 bg-[var(--kuro-studio-surface)] p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#FAF7F2]">
                  Ready for your first episode
                </h2>
                <p className="text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
                  Your generated episodes will appear here. Turn a topic or reading into an audio
                  conversation, or try the Sample Preview below.
                </p>
              </div>
              <button
                type="button"
                onClick={onCreateAnother}
                data-kuro-episodes-primary-create="true"
                className="kuro-interactive inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D94B2B] px-5 py-2.5 text-xs font-bold text-[#FAF7F2] hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2]"
              >
                <PlusGlyph className="h-4 w-4" />
                <span>Create a new episode</span>
              </button>
            </article>
          )}
        </section>

        {/* C. More Episodes Poster Grid (Deduplicated, Newest to Oldest + Sample Preview Poster Card) */}
        <section
          aria-label="More Episodes"
          data-kuro-episodes-recent="true"
          className="space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--kuro-studio-ink)] sm:text-lg">
              More Episodes
            </h2>
            {hasSessionEpisodes ? (
              <span className="kuro-tabular font-mono-kuro text-xs text-[var(--kuro-studio-muted)]">
                {deduplicatedEntries.length} of {MAX_LOCAL_EPISODES}
              </span>
            ) : null}
          </div>

          <ul
            aria-label="Session and sample episodes"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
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
                        <EpisodeMiniThumbnail
                          hosts={entry.episode.hosts}
                          studioStyle={entry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG}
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
                        <EpisodeMiniThumbnail
                          hosts={entry.episode.hosts}
                          studioStyle={entry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG}
                          durationLabel={meta.durationLabel}
                          progressPercent={meta.progressPercent}
                          savedOffline={entry.savedOffline}
                          offlineBlocked={isOfflineUnavailable}
                          variant="grid"
                        />
                      </button>

                      <div className="space-y-1 px-0.5">
                        <h3 className="kuro-clamp-2 font-display text-[15px] leading-snug font-semibold text-[var(--kuro-studio-ink)]">
                          {entry.episode.title}
                        </h3>
                        <p className="text-[11.5px] text-[#9A8C7E] truncate">
                          {formatStudioStyleSummary(
                            entry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG,
                          )}
                        </p>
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

            {/* Built-in Sample Preview Poster Card inside More Episodes */}
            <li
              data-kuro-sample-poster-card="true"
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] p-3 transition-colors hover:border-[#D94B2B]/55"
            >
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onTrySample}
                  aria-label={buildFeaturedPlayAriaLabel("Play", sampleEpisode.title)}
                  className="kuro-interactive group block w-full rounded-xl text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                >
                  <EpisodeMiniThumbnail
                    hosts={sampleEpisode.hosts}
                    studioStyle={DEFAULT_STUDIO_STYLE_CONFIG}
                    durationLabel={SAMPLE_PREVIEW_DURATION_LABEL}
                    progressPercent={0}
                    isSample
                    variant="grid"
                  />
                </button>

                <div className="space-y-1 px-0.5">
                  <h3 className="kuro-clamp-2 font-display text-[15px] leading-snug font-semibold text-[var(--kuro-studio-ink)]">
                    {sampleEpisode.title}
                  </h3>
                  <p className="truncate text-[11.5px] text-[#9A8C7E]">
                    {formatStudioStyleSummary(DEFAULT_STUDIO_STYLE_CONFIG)}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--kuro-studio-muted)]">
                    <HostDots hosts={sampleEpisode.hosts} compact />
                    <span aria-hidden="true">·</span>
                    <span>{formatEpisodeLengthLabel(sampleEpisode.length)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onTrySample}
                  className="kuro-interactive inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--kuro-studio-ink)] px-3.5 py-2 text-xs font-semibold text-[var(--kuro-studio-bg)] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                >
                  <PlayGlyph className="h-3 w-3" />
                  <span>Play sample</span>
                </button>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <FloatingKuroIsland visible={!exportingVideoState} onCreateEpisode={onCreateAnother} />
    </section>
  );
}
