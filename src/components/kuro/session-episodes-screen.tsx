"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ChevronDown,
  Download,
  FileText,
  Film,
  Layers,
  MoreHorizontal,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { EpisodeMiniThumbnail } from "@/components/kuro/episodes/episode-mini-thumbnail";
import {
  FloatingKuroIsland,
  type FloatingIslandMode,
} from "@/components/kuro/episodes/floating-kuro-island";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";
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
  buildMockEpisodesPreviewEntries,
  deriveEpisodePlaybackMeta,
  formatEpisodeDuration,
  groupEpisodesForShelf,
  SAMPLE_PREVIEW_DURATION_LABEL,
  selectFeaturedEpisode,
} from "@/lib/experience/episodes-library";
import {
  MAX_LOCAL_EPISODES,
  type SessionEpisodeRecord,
} from "@/lib/experience/session-episode-store";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  formatEpisodeCardSubtext,
  formatStudioStyleSummary,
  resolveKuromateDisplayName,
} from "@/lib/experience/studio-style";
import { useProximityField } from "@/lib/experience/use-proximity-field";

export interface SessionEpisodesScreenProps {
  entries: SessionEpisodeRecord[];
  activeEntryId: string | null;
  evictedCount: number;
  isOnline?: boolean;
  savingOfflineIds?: Readonly<Record<string, boolean>>;
  floatingIslandMode?: FloatingIslandMode;
  backgroundPrepHeadline?: string;
  backgroundPrepTitle?: string;
  backgroundPrepProgress?: number;
  onOpenBackgroundPreparation?: () => void;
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

function PlusGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Plus aria-hidden="true" className={className} strokeWidth={2} />;
}

function MoreGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <MoreHorizontal aria-hidden="true" className={className} strokeWidth={2} />;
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
  placement?: "down" | "up";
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
  placement = "up",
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
        className={`kuro-interactive inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface-hi)] hover:text-[var(--kuro-studio-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] ${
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
          data-menu-placement={placement}
          className={`kuro-episode-menu absolute right-0 z-40 w-56 rounded-2xl border border-[#FAF7F2]/16 bg-[#1B1714]/98 p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.75)] backdrop-blur-md ${
            placement === "down" ? "top-full mt-2" : "bottom-full mb-2"
          }`}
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
              className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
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
              className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--kuro-studio-ink)] transition-colors hover:bg-[var(--kuro-studio-bg)]/70 disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[var(--kuro-studio-danger-ink)] transition-colors hover:bg-[var(--kuro-studio-danger-bg)]/75"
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
  isOnline = true,
  savingOfflineIds = {},
  floatingIslandMode = "create",
  backgroundPrepHeadline,
  backgroundPrepTitle,
  backgroundPrepProgress = 0,
  onOpenBackgroundPreparation,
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [episodesMockPreview, setEpisodesMockPreview] = useState(false);
  const [mockCookingPct, setMockCookingPct] = useState(34);
  const [expandedSeriesId, setExpandedSeriesId] = useState<string | null>(null);

  const headingTapTimesRef = useRef<number[]>([]);
  const episodesContainerRef = useRef<HTMLElement | null>(null);
  const videoExportAbortRef = useRef<AbortController | null>(null);
  const videoExportCleanupsRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    const rafId = window.requestAnimationFrame(sync);
    mq.addEventListener("change", sync);
    return () => {
      window.cancelAnimationFrame(rafId);
      mq.removeEventListener("change", sync);
    };
  }, []);

  useProximityField(episodesContainerRef, { reducedMotion });

  const sampleEpisode = useMemo(() => getSampleEpisode(), []);
  const mockPreviewEntries = useMemo(
    () => (episodesMockPreview ? buildMockEpisodesPreviewEntries() : []),
    [episodesMockPreview],
  );

  // Smooth looping mock background generation bar (12% -> 92%) strictly inside isolated Preview Mode.
  useEffect(() => {
    if (!episodesMockPreview || reducedMotion) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setMockCookingPct((prev) => (prev >= 92 ? 12 : prev + 2));
    }, 180);
    return () => window.clearInterval(id);
  }, [episodesMockPreview, reducedMotion]);

  function handleHeadingClick() {
    const now = Date.now();
    const recent = headingTapTimesRef.current.filter((ts) => now - ts <= 2500);
    recent.push(now);
    if (recent.length >= 5) {
      headingTapTimesRef.current = [];
      setOpenMenuId(null);
      setMockCookingPct(12);
      setEpisodesMockPreview((prev) => !prev);
      setDownloadFeedback(null);
      return;
    }
    headingTapTimesRef.current = recent;
  }

  const effectiveEntries = episodesMockPreview ? mockPreviewEntries : entries;

  // Deduplicate entries and implement Hero priority: Continue Watching (if in progress) else Recently Created.
  const deduplicatedEntries = useMemo(() => {
    const seen = new Set<string>();
    const unique: SessionEpisodeRecord[] = [];
    for (const entry of effectiveEntries) {
      if (seen.has(entry.entryId)) continue;
      seen.add(entry.entryId);
      unique.push(entry);
    }
    return unique;
  }, [effectiveEntries]);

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
  const shelfGroups = useMemo(() => groupEpisodesForShelf(recentEntries), [recentEntries]);

  useEffect(() => {
    return () => {
      videoExportAbortRef.current?.abort();
      videoExportAbortRef.current = null;
      for (const dispose of videoExportCleanupsRef.current) {
        dispose();
      }
      videoExportCleanupsRef.current = [];
    };
  }, []);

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

  const featuredHostNames = featuredEntry
    ? featuredEntry.episode.hosts.map((host, idx) =>
        resolveKuromateDisplayName(host, featuredEntry.studioStyle?.displayNames, idx),
      )
    : [];
  const sampleHostNames = useMemo(
    () =>
      sampleEpisode.hosts.map((host, idx) => resolveKuromateDisplayName(host, undefined, idx)),
    [sampleEpisode],
  );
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

  const activeFloatingMode: FloatingIslandMode = episodesMockPreview
    ? "cooking"
    : floatingIslandMode === "cooking"
      ? "cooking"
      : "hidden";
  const effectivePrepHeadline = episodesMockPreview
    ? "Creating new episode…"
    : backgroundPrepHeadline;
  const effectivePrepTitle = episodesMockPreview
    ? "How Quantum Memory Works"
    : backgroundPrepTitle;
  const effectivePrepProgress = episodesMockPreview
    ? (reducedMotion ? 56 : mockCookingPct) / 100
    : backgroundPrepProgress;

  async function triggerSaveOffline(entryId: string) {
    if (episodesMockPreview) {
      setDownloadFeedback("Preview Mode — exit to modify real episodes.");
      return;
    }
    if (!onSaveOffline) return;
    const res = await onSaveOffline(entryId);
    if (!res || res.ok) {
      setDownloadFeedback("Saved offline for no-Wi-Fi listening.");
    } else if (res.error) {
      setDownloadFeedback(res.error);
    }
  }

  async function triggerRemoveOfflineCopy(entryId: string) {
    if (episodesMockPreview) {
      setDownloadFeedback("Preview Mode — exit to modify real episodes.");
      return;
    }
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
      ref={episodesContainerRef}
      aria-label="Your Kuro Episodes"
      className="kuro-episodes relative min-h-[70vh] bg-transparent px-4 pt-3 pb-24 text-[var(--kuro-studio-ink)] sm:px-6 sm:pt-6 sm:pb-20"
    >
      <div className="mx-auto w-full max-w-[1040px] space-y-3 sm:space-y-6">
        {/* A. Crisp Page Header with Natural Heading Create CTA (when >= 1 episode exists) & 5-Click Preview Toggle */}
        <header className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1
              onClick={handleHeadingClick}
              data-kuro-episodes-heading="true"
              className="cursor-default select-none font-display text-[22px] leading-[1.15] font-semibold tracking-tight text-[var(--kuro-studio-ink)] sm:text-3xl"
            >
              Your Kuro Episodes
            </h1>
            {episodesMockPreview ? (
              <button
                type="button"
                data-kuro-episodes-mock-exit="true"
                onClick={() => {
                  setEpisodesMockPreview(false);
                  setDownloadFeedback(null);
                }}
                className="kuro-interactive inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#F5BE58]/45 bg-[#F5BE58]/14 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide whitespace-nowrap text-[#F5BE58] hover:bg-[#F5BE58]/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5BE58]"
              >
                <span>Preview Mode · Exit</span>
              </button>
            ) : null}
          </div>

          {hasSessionEpisodes ? (
            <div className="relative mt-2 hidden shrink-0 overflow-visible md:block">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-5 left-0 z-20 h-[56px] w-[56px] overflow-visible sm:-top-6 sm:h-[64px] sm:w-[64px]"
              >
                <KuroMascotSvg
                  state="idle"
                  finishMode="plush"
                  reducedMotion={reducedMotion}
                  enableParallax={!reducedMotion}
                  interactive={false}
                  className="h-full w-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.48)]"
                  ariaLabel="Kuro companion inviting you to create a new episode"
                  testId="episodes-heading-cta-kuro-svg"
                />
              </div>
              <button
                type="button"
                data-kuro-episodes-heading-create="true"
                onClick={onCreateAnother}
                className="kuro-interactive kuro-hw-cta kuro-hw-press relative z-10 inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-full bg-[#D94B2B] py-2 pr-5 pl-[68px] font-display text-sm font-semibold whitespace-nowrap text-[#FAF7F2] shadow-[0_12px_28px_rgba(217,75,43,0.34)] transition-[background-color,transform] hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2]"
              >
                <PlusGlyph className="h-4 w-4 shrink-0" />
                <span>Create new episode</span>
              </button>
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
                className="kuro-interactive min-h-8 shrink-0 rounded-full border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]"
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
                data-kuro-spotlight="true"
                data-saved-offline={featuredEntry.savedOffline ? "true" : undefined}
                data-offline-unavailable={featuredIsOfflineUnavailable ? "true" : undefined}
                className={`kuro-hw-surface kuro-spotlight-card group/hero relative grid grid-cols-1 rounded-2xl border border-[#FAF7F2]/12 bg-[var(--kuro-studio-surface)] transition-colors hover:border-[#FAF7F2]/24 sm:grid-cols-[300px_minmax(0,1fr)] md:grid-cols-[340px_minmax(0,1fr)] ${
                  openMenuId === `featured-${featuredEntry.entryId}` ? "z-30" : "z-0"
                }`}
              >
                <button
                  type="button"
                  disabled={!featuredCanOpen}
                  aria-disabled={!featuredCanOpen}
                  onClick={() =>
                    episodesMockPreview
                      ? onTrySample()
                      : onPlayEpisode(featuredEntry.entryId, featuredMeta.ctaMode)
                  }
                  aria-label={
                    featuredIsOfflineUnavailable
                      ? `${featuredEntry.episode.title} not downloaded for offline playback`
                      : buildFeaturedPlayAriaLabel(
                          featuredMeta.ctaLabel,
                          featuredEntry.episode.title,
                        )
                  }
                  className={`kuro-interactive absolute inset-0 z-10 cursor-pointer rounded-2xl transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed ${
                    featuredIsOfflineUnavailable
                      ? "kuro-episode-offline-unavailable"
                      : "disabled:opacity-60"
                  }`}
                />

                <div className="pointer-events-none relative overflow-hidden rounded-t-2xl sm:h-full sm:rounded-l-2xl sm:rounded-tr-none">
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
                  {featuredCanOpen ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/22 opacity-0 transition-opacity duration-200 group-hover/hero:opacity-100"
                    >
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#141210]/78 text-white shadow-lg backdrop-blur-xs">
                        {featuredMeta.ctaMode === "replay" ? (
                          <RotateCcw aria-hidden="true" data-kuro-hover-icon="replay" className="h-5 w-5" strokeWidth={2.2} />
                        ) : (
                          <PlayGlyph className="ml-0.5 h-5 w-5" />
                        )}
                      </span>
                    </span>
                  ) : null}
                </div>

                <div className="pointer-events-none flex min-w-0 flex-col justify-between gap-3.5 p-5 lg:gap-4 lg:p-7">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display min-w-0 flex-1 text-lg leading-snug font-bold text-[#FAF7F2] break-words sm:text-[21px]">
                        {featuredEntry.episode.title}
                      </h3>
                      <div className="pointer-events-auto relative z-20 shrink-0">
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
                            if (episodesMockPreview) {
                              setDownloadFeedback("Preview Mode — exit to download real episodes.");
                              return;
                            }
                            const res = downloadCompiledEpisodeWav(featuredEntry.controller);
                            if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                          }}
                          onDownloadVideo={() => {
                            if (episodesMockPreview) {
                              setDownloadFeedback("Preview Mode — exit to export real episodes.");
                              return;
                            }
                            void triggerDownloadVideo(featuredEntry);
                          }}
                          onDownloadTranscript={() => {
                            if (episodesMockPreview) {
                              setDownloadFeedback("Preview Mode — exit to download real transcripts.");
                              return;
                            }
                            const res = downloadEpisodeTranscriptFile(featuredEntry.episode);
                            setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                          }}
                          onRemove={() => {
                            if (episodesMockPreview) {
                              setDownloadFeedback("Preview Mode — exit to remove real episodes.");
                              return;
                            }
                            onRemoveEpisode(featuredEntry.entryId);
                          }}
                          compactButton
                          placement="down"
                        />
                      </div>
                    </div>

                    <p className="text-sm text-[#C8B9A8] lg:text-[15.5px]">
                      {formatEpisodeCardSubtext({
                        length: featuredEntry.episode.length,
                        hostNames: featuredHostNames,
                      })}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[var(--kuro-studio-muted)]">
                      {featuredEntry.savedOffline ? (
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200 lg:text-[13px]">
                          Saved offline ✓
                        </span>
                      ) : featuredIsOfflineUnavailable ? (
                        <span className="rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-3 py-1 text-xs font-semibold text-[var(--kuro-studio-muted)] lg:text-[13px]">
                          Not downloaded · Connect to Wi-Fi
                        </span>
                      ) : featuredEntry.needsAudioHydration && !featuredEntry.hasInMemoryAudio ? (
                        <span className="rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-3 py-1 text-xs font-medium text-[var(--kuro-studio-muted)] lg:text-[13px]">
                          Audio not saved
                        </span>
                      ) : null}
                      <span className="font-mono-kuro rounded-full border border-[#FAF7F2]/12 bg-[#141210]/70 px-3 py-1 text-xs text-[#D6C7B6] lg:text-[13px]">
                        {featuredMeta.durationLabel}
                      </span>
                      <span className="rounded-full border border-[#FAF7F2]/10 bg-[#141210]/50 px-3 py-1 text-xs text-[#C8B9A8] lg:text-[13px]">
                        {formatStudioStyleSummary(
                          featuredEntry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG,
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#FAF7F2]/8 pt-3.5">
                    {featuredMeta.progressPercent > 0 ? (
                      <div className="flex w-full items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#FAF7F2]/12">
                          <div
                            className="h-full rounded-full bg-[#D94B2B]"
                            style={{ width: `${featuredMeta.progressPercent}%` }}
                          />
                        </div>
                        <span className="kuro-tabular font-mono-kuro shrink-0 text-[11px] font-semibold text-[#D6C7B6]">
                          {featuredMeta.progressPercent}%
                        </span>
                      </div>
                    ) : null}
                    <p className="text-xs font-medium text-[#C8B9A8] lg:text-sm">
                      {featuredIsOfflineUnavailable
                        ? "Connect to Wi-Fi to replay"
                        : featuredMeta.isInProgress
                          ? "Resume where you left off"
                          : featuredMeta.ctaMode === "replay"
                            ? "Finished · Click to replay"
                            : "Click to watch"}
                    </p>
                  </div>
                </div>
              </article>
            </>
          ) : (
            <article className="kuro-hw-surface flex flex-col justify-between gap-4 overflow-visible rounded-2xl border border-[#FAF7F2]/12 bg-[var(--kuro-studio-surface)] p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#FAF7F2]">
                  Ready for your first episode
                </h2>
                <p className="text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
                  Your generated episodes will appear here. Turn a topic or reading into an audio
                  conversation.
                </p>
              </div>
              <div className="relative mt-7 shrink-0 self-start overflow-visible sm:mt-0 sm:self-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-9 left-0.5 z-20 h-[84px] w-[84px] overflow-visible sm:-top-10 sm:left-1 sm:h-[98px] sm:w-[98px]"
                >
                  <KuroMascotSvg
                    state="idle"
                    finishMode="plush"
                    reducedMotion={reducedMotion}
                    enableParallax={!reducedMotion}
                    interactive={false}
                    className="h-full w-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.52)]"
                    ariaLabel="Kuro companion inviting you to create your first episode"
                    testId="episodes-empty-cta-kuro-svg"
                  />
                </div>
                <button
                  type="button"
                  onClick={onCreateAnother}
                  data-kuro-episodes-primary-create="true"
                  className="kuro-interactive kuro-hw-cta kuro-hw-press relative z-10 inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D94B2B] py-2.5 pr-6 pl-[88px] text-xs font-bold text-[#FAF7F2] hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] sm:min-h-[58px] sm:pr-7 sm:pl-[104px] sm:text-[15.5px]"
                >
                  <PlusGlyph className="h-4 w-4" />
                  <span>Create a new episode</span>
                </button>
              </div>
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
            {shelfGroups.map((group, idx) => {
              if (group.kind === "series") {
                const lead = group.leadEntry;
                const isExpanded = expandedSeriesId === group.seriesId;
                const totalDurLabel = formatEpisodeDuration(group.totalDurationMs);
                const leadTitle = lead.episode.title.replace(/\s*[—–-]\s*Part\s+\d+.*$/i, "").trim() || lead.episode.title;
                const staggerDelayMs = Math.min(idx, 5) * 45;
                return (
                  <li
                    key={`series-${group.seriesId}`}
                    data-kuro-series-card={group.seriesId}
                    data-series-total={group.total}
                    data-kuro-spotlight="true"
                    style={{ "--kuro-stagger-delay": `${staggerDelayMs}ms` } as CSSProperties}
                    className={`kuro-shelf-card-enter relative isolate self-start sm:flex sm:flex-col ${
                      isExpanded ? "z-30" : "z-0"
                    }`}
                  >
                    {/* Stacked Series Layers Behind Card */}
                    {!isExpanded ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 -z-20 translate-x-[10px] -translate-y-[8px] rounded-2xl border border-[#FAF7F2]/10 bg-[#1B1714]"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 -z-10 translate-x-[5px] -translate-y-[4px] rounded-2xl border border-[#FAF7F2]/14 bg-[#241E1A]"
                        />
                      </>
                    ) : null}

                    <div className="kuro-spotlight-card kuro-poster-card-hover flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#FAF7F2]/14 bg-[var(--kuro-studio-surface)]">
                      <button
                        type="button"
                        data-kuro-series-toggle={group.seriesId}
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedSeriesId((prev) =>
                            prev === group.seriesId ? null : group.seriesId,
                          )
                        }
                        className="kuro-interactive group flex w-full flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--kuro-studio-accent)]"
                      >
                        {!isExpanded ? (
                          <div className="relative w-full overflow-hidden rounded-t-2xl">
                            <EpisodeMiniThumbnail
                              hosts={lead.episode.hosts}
                              studioStyle={lead.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG}
                              durationLabel={totalDurLabel}
                              progressPercent={0}
                              variant="grid"
                            />
                            <span className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-full border border-[#FAF7F2]/22 bg-[#141210]/86 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[#FAF7F2] backdrop-blur-xs">
                              <Layers aria-hidden="true" className="h-3 w-3 text-[#FFAA78]" />
                              {group.total}-Part Series
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 px-4 pt-3.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FAF7F2]/20 bg-[#141210]/86 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[#FAF7F2]">
                              <Layers aria-hidden="true" className="h-3 w-3 text-[#FFAA78]" />
                              {group.total}-Part Series
                            </span>
                            <span className="font-mono-kuro text-[11px] text-[#C8B9A8]">
                              {totalDurLabel} total
                            </span>
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-2 px-4 py-3.5">
                          <div className="min-w-0 space-y-1">
                            <h3 className="kuro-clamp-2 font-display text-[15px] leading-snug font-semibold text-[var(--kuro-studio-ink)] lg:text-base">
                              {leadTitle}
                            </h3>
                            <p className="text-xs leading-snug text-[#C8B9A8] lg:text-[13.5px]">
                              {group.parts.length} of {group.total} parts ready · {totalDurLabel} total
                            </p>
                          </div>
                          <ChevronDown
                            aria-hidden="true"
                            className={`mt-1 h-4 w-4 shrink-0 text-[#C8B9A8] transition-transform duration-200 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                      </button>

                      {isExpanded ? (
                        <div
                          data-kuro-series-drawer={group.seriesId}
                          className="space-y-1.5 border-t border-[#FAF7F2]/10 bg-[#161310]/80 p-3"
                        >
                          {group.parts.map((partEntry) => {
                            const partMeta = deriveEpisodePlaybackMeta(partEntry.snapshot);
                            const partNum = partEntry.episode.series?.part ?? 1;
                            const isPartOfflineBlocked =
                              !isOnline && !partEntry.savedOffline && !partEntry.hasInMemoryAudio;
                            return (
                              <button
                                key={partEntry.entryId}
                                type="button"
                                disabled={isPartOfflineBlocked}
                                onClick={() =>
                                  episodesMockPreview
                                    ? onTrySample()
                                    : onPlayEpisode(partEntry.entryId, partMeta.ctaMode)
                                }
                                className="kuro-interactive flex w-full items-center justify-between gap-3 rounded-xl border border-[#FAF7F2]/10 bg-[#1E1A17] px-3 py-2.5 text-left transition-colors hover:border-[#FFAA78]/45 hover:bg-[#27211D] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span className="font-mono-kuro inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D94B2B]/18 text-xs font-bold text-[#FFAA78]">
                                    P{partNum}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="truncate font-display text-xs font-semibold text-[#FAF7F2] sm:text-sm">
                                      {partEntry.episode.title}
                                    </p>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#C8B9A8]">
                                      <span className="font-mono-kuro">{partMeta.durationLabel}</span>
                                      {partEntry.savedOffline ? (
                                        <span className="font-semibold text-emerald-200">
                                          Saved offline ✓
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>
                                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141210] text-[#FAF7F2]">
                                  {partMeta.ctaMode === "replay" ? (
                                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                                  ) : (
                                    <PlayGlyph className="ml-0.5 h-3.5 w-3.5" />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              }

              const entry = group.entry;
              const meta = deriveEpisodePlaybackMeta(entry.snapshot);
              const wavReady = canDownloadEpisodeWav(entry.snapshot);
              const transcriptReady = canDownloadEpisodeTranscript(entry.episode);
              const isOfflineUnavailable =
                !isOnline && !entry.savedOffline && !entry.hasInMemoryAudio;
              const canOpenCard = isOfflineUnavailable
                ? false
                : meta.canOpen || entry.needsAudioHydration;
              const isSavingOffline = Boolean(savingOfflineIds[entry.entryId]);

              const cardHostNames = entry.episode.hosts.map((host, idx2) =>
                resolveKuromateDisplayName(host, entry.studioStyle?.displayNames, idx2),
              );
              const cardSubtext = formatEpisodeCardSubtext({
                length: entry.episode.length,
                hostNames: cardHostNames,
              });
              const staggerDelayMs = Math.min(idx, 5) * 45;
              const isCardMenuOpen =
                openMenuId === `recent-mobile-${entry.entryId}` ||
                openMenuId === `recent-grid-${entry.entryId}`;

              return (
                <li
                  key={entry.entryId}
                  data-kuro-spotlight="true"
                  data-saved-offline={entry.savedOffline ? "true" : undefined}
                  data-offline-unavailable={isOfflineUnavailable ? "true" : undefined}
                  style={{ "--kuro-stagger-delay": `${staggerDelayMs}ms` } as CSSProperties}
                  className={`kuro-spotlight-card kuro-poster-card-hover kuro-shelf-card-enter relative rounded-2xl border border-[#FAF7F2]/10 bg-[var(--kuro-studio-surface)] p-0 sm:flex sm:flex-col ${
                    isCardMenuOpen ? "z-30" : "z-0"
                  }`}
                >
                  {/* Mobile compact horizontal row (< 640px) */}
                  <div className="flex items-center gap-3 p-2.5 sm:hidden">
                    <button
                      type="button"
                      disabled={!canOpenCard}
                      aria-disabled={!canOpenCard}
                      onClick={() =>
                        episodesMockPreview
                          ? onTrySample()
                          : onPlayEpisode(entry.entryId, meta.ctaMode)
                      }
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
                        <p className="text-[11.5px] leading-snug text-[#A89A8B]">{cardSubtext}</p>
                        {(meta.isInProgress || entry.savedOffline || isOfflineUnavailable) ? (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--kuro-studio-muted)]">
                            {meta.isInProgress ? (
                              <span className="kuro-tabular font-mono-kuro text-[var(--kuro-studio-ink)]">
                                {meta.progressPercent}%
                              </span>
                            ) : null}
                            {entry.savedOffline ? (
                              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                Saved offline ✓
                              </span>
                            ) : isOfflineUnavailable ? (
                              <span className="text-[10px] font-semibold text-[var(--kuro-studio-muted)]">
                                Not downloaded · Connect to Wi-Fi
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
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
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to download real episodes.");
                            return;
                          }
                          const res = downloadCompiledEpisodeWav(entry.controller);
                          if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                        }}
                        onDownloadVideo={() => {
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to export real episodes.");
                            return;
                          }
                          void triggerDownloadVideo(entry);
                        }}
                        onDownloadTranscript={() => {
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to download real transcripts.");
                            return;
                          }
                          const res = downloadEpisodeTranscriptFile(entry.episode);
                          setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                        }}
                        onRemove={() => {
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to remove real episodes.");
                            return;
                          }
                          onRemoveEpisode(entry.entryId);
                        }}
                        compactButton
                        placement="up"
                      />
                    </div>
                  </div>

                  {/* Tablet / Desktop full-bleed poster card (>= 640px) */}
                  <div className="hidden sm:flex sm:flex-1 sm:flex-col sm:justify-between">
                    <button
                      type="button"
                      disabled={!canOpenCard}
                      aria-disabled={!canOpenCard}
                      onClick={() =>
                        episodesMockPreview
                          ? onTrySample()
                          : onPlayEpisode(entry.entryId, meta.ctaMode)
                      }
                      aria-label={
                        isOfflineUnavailable
                          ? `${entry.episode.title} not downloaded for offline playback`
                          : buildFeaturedPlayAriaLabel(meta.ctaLabel, entry.episode.title)
                      }
                      className={`kuro-interactive group flex flex-1 flex-col rounded-t-2xl text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--kuro-studio-accent)] disabled:cursor-not-allowed ${
                        isOfflineUnavailable
                          ? "kuro-episode-offline-unavailable"
                          : "disabled:opacity-55"
                      }`}
                    >
                      <div className="relative w-full overflow-hidden rounded-t-2xl">
                        <EpisodeMiniThumbnail
                          hosts={entry.episode.hosts}
                          studioStyle={entry.studioStyle ?? DEFAULT_STUDIO_STYLE_CONFIG}
                          durationLabel={meta.durationLabel}
                          progressPercent={meta.progressPercent}
                          savedOffline={entry.savedOffline}
                          offlineBlocked={isOfflineUnavailable}
                          variant="grid"
                        />
                        {canOpenCard ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/26 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                          >
                            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-[#141210]/80 text-white shadow-lg backdrop-blur-xs">
                              {meta.ctaMode === "replay" ? (
                                <RotateCcw
                                  aria-hidden="true"
                                  data-kuro-hover-icon="replay"
                                  className="h-5 w-5"
                                  strokeWidth={2.2}
                                />
                              ) : (
                                <PlayGlyph className="ml-0.5 h-4 w-4" />
                              )}
                            </span>
                          </span>
                        ) : null}
                      </div>

                      <div className="space-y-1 px-4 pt-3.5 pb-2.5">
                        <h3 className="kuro-clamp-2 font-display text-[15px] leading-snug font-semibold text-[var(--kuro-studio-ink)] lg:text-base">
                          {entry.episode.title}
                        </h3>
                        <p className="text-xs leading-snug text-[#C8B9A8] lg:text-[13.5px]">{cardSubtext}</p>
                        {meta.isInProgress ? (
                          <p className="kuro-tabular font-mono-kuro pt-0.5 text-[11px] font-medium text-[var(--kuro-studio-ink)]/80">
                            {meta.progressPercent}% watched
                          </p>
                        ) : isOfflineUnavailable ? (
                          <p className="pt-0.5 text-[11px] font-medium text-[var(--kuro-studio-muted)]">
                            Connect to Wi-Fi to load audio
                          </p>
                        ) : entry.needsAudioHydration && !entry.hasInMemoryAudio ? (
                          <p className="pt-0.5 text-[11px] font-medium text-[var(--kuro-studio-muted)]">
                            Audio not saved
                          </p>
                        ) : null}
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 px-4 pb-3.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {!entry.savedOffline && wavReady && onSaveOffline ? (
                          <button
                            type="button"
                            data-kuro-save-offline="true"
                            disabled={isSavingOffline}
                            onClick={() => void triggerSaveOffline(entry.entryId)}
                            className="kuro-interactive min-h-9 rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] disabled:opacity-50"
                          >
                            {isSavingOffline ? "Saving..." : "Save offline"}
                          </button>
                        ) : entry.savedOffline ? (
                          <span className="text-[11px] font-semibold text-emerald-200">
                            Saved offline ✓
                          </span>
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
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to download real episodes.");
                            return;
                          }
                          const res = downloadCompiledEpisodeWav(entry.controller);
                          if (res) setDownloadFeedback(`Downloaded WAV (${res.filename})`);
                        }}
                        onDownloadVideo={() => {
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to export real episodes.");
                            return;
                          }
                          void triggerDownloadVideo(entry);
                        }}
                        onDownloadTranscript={() => {
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to download real transcripts.");
                            return;
                          }
                          const res = downloadEpisodeTranscriptFile(entry.episode);
                          setDownloadFeedback(`Downloaded transcript (${res.filename})`);
                        }}
                        onRemove={() => {
                          if (episodesMockPreview) {
                            setDownloadFeedback("Preview Mode — exit to remove real episodes.");
                            return;
                          }
                          onRemoveEpisode(entry.entryId);
                        }}
                        compactButton
                        placement="up"
                      />
                    </div>
                  </div>
                </li>
              );
            })}

            {/* Built-in Sample Preview Poster Card inside More Episodes */}
            <li
              data-kuro-sample-poster-card="true"
              data-kuro-spotlight="true"
              style={{
                "--kuro-stagger-delay": `${Math.min(recentEntries.length, 5) * 45}ms`,
              } as CSSProperties}
              className="kuro-spotlight-card kuro-poster-card-hover kuro-shelf-card-enter relative overflow-hidden rounded-2xl border border-[#FAF7F2]/10 bg-[var(--kuro-studio-surface)] p-0"
            >
              <button
                type="button"
                onClick={onTrySample}
                aria-label={buildFeaturedPlayAriaLabel("Play", sampleEpisode.title)}
                className="kuro-interactive group flex h-full w-full flex-col text-left transition-transform duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--kuro-studio-accent)]"
              >
                <EpisodeMiniThumbnail
                  hosts={sampleEpisode.hosts}
                  studioStyle={DEFAULT_STUDIO_STYLE_CONFIG}
                  durationLabel={SAMPLE_PREVIEW_DURATION_LABEL}
                  progressPercent={0}
                  isSample
                  variant="grid"
                />

                <div className="space-y-1 px-4 py-3.5">
                  <h3 className="kuro-clamp-2 font-display text-[15px] leading-snug font-semibold text-[var(--kuro-studio-ink)] lg:text-base">
                    {sampleEpisode.title}
                  </h3>
                  <p className="text-xs leading-snug text-[#C8B9A8] lg:text-[13.5px]">
                    {formatEpisodeCardSubtext({
                      length: sampleEpisode.length,
                      hostNames: sampleHostNames,
                    })}
                  </p>
                </div>
              </button>
            </li>
          </ul>
        </section>
      </div>

      {activeFloatingMode === "cooking" ? (
        <FloatingKuroIsland
          visible={!exportingVideoState}
          mode="cooking"
          headline={effectivePrepHeadline}
          episodeTitle={effectivePrepTitle}
          progress={effectivePrepProgress}
          reducedMotion={reducedMotion}
          onOpenPreparation={
            episodesMockPreview
              ? () => setEpisodesMockPreview(false)
              : onOpenBackgroundPreparation
          }
          onCreateEpisode={onCreateAnother}
        />
      ) : hasSessionEpisodes ? (
        <FloatingKuroIsland
          visible={!exportingVideoState}
          mode="create"
          mobileCentered
          reducedMotion={reducedMotion}
          onCreateEpisode={onCreateAnother}
        />
      ) : null}
    </section>
  );
}
