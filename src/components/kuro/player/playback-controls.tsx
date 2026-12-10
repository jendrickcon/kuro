"use client";

import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import type { PlaybackStatus } from "@/hooks/use-episode-playback";
import type { VisualCueScrubberMarker } from "@/lib/experience/visual-presentation";

const SEEK_STEP_MS = 10_000;

export interface PlaybackControlsProps {
  status: PlaybackStatus;
  isSamplePreview: boolean;
  isBufferingAtBoundary: boolean;
  canPlay: boolean;
  canScrub: boolean;
  elapsedMs: number;
  compiledDurationMs: number;
  fullDurationMs: number | null;
  currentSegmentIndex: number;
  totalSegments: number;
  canPrev: boolean;
  canNext: boolean;
  visualCueMarkers?: readonly VisualCueScrubberMarker[];
  onTogglePlayPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onRestart?: () => void;
  onSeekToMs: (targetMs: number) => void;
}

function formatClockMs(rawMs: number): string {
  const totalSecs = Math.max(0, Math.floor(rawMs / 1000));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/**
 * Compact dark-glass bottom HUD timeline scrubber and AI Studio circular -10s / Play / +10s transport bar.
 */
export function PlaybackControls({
  status,
  isSamplePreview,
  isBufferingAtBoundary,
  canPlay,
  canScrub,
  elapsedMs,
  compiledDurationMs,
  fullDurationMs,
  currentSegmentIndex,
  totalSegments,
  canPrev,
  canNext,
  visualCueMarkers = [],
  onTogglePlayPause,
  onPrevious,
  onNext,
  onSeekToMs,
}: PlaybackControlsProps) {
  const isPlaying = status === "playing";
  const isComplete = status === "complete";
  const primaryAriaLabel = isBufferingAtBoundary
    ? "Waiting for next compiled audio batch"
    : isPlaying
      ? "Pause playback"
      : isComplete
        ? "Replay episode from turn 1"
        : isSamplePreview
          ? "Play Sample Preview"
          : "Play compiled episode audio";

  const scrubberMaxMs = Math.max(1, compiledDurationMs);
  const clampedElapsedMs = Math.max(0, Math.min(scrubberMaxMs, elapsedMs));
  const totalClockLabel =
    fullDurationMs !== null ? formatClockMs(fullDurationMs) : `${formatClockMs(compiledDurationMs)}+`;
  const scrubberAriaText = `${formatClockMs(clampedElapsedMs)} of ${totalClockLabel}, Turn ${
    currentSegmentIndex + 1
  } of ${totalSegments}`;

  const canSeekBack = isSamplePreview ? canPrev : canScrub && clampedElapsedMs > 0;
  const canSeekForward = isSamplePreview ? canNext : canScrub && clampedElapsedMs < scrubberMaxMs;

  const handleSeekBack = () => {
    if (isSamplePreview) {
      onPrevious();
      return;
    }
    onSeekToMs(Math.max(0, clampedElapsedMs - SEEK_STEP_MS));
  };

  const handleSeekForward = () => {
    if (isSamplePreview) {
      onNext();
      return;
    }
    onSeekToMs(Math.min(scrubberMaxMs, clampedElapsedMs + SEEK_STEP_MS));
  };

  return (
    <section
      aria-label="Playback controls"
      className="space-y-0.5 px-2 pt-0.5 text-white min-[320px]:px-3"
    >
      <div>
        <div className="font-mono-kuro flex items-center justify-between gap-2 text-[11px] font-bold text-white/90">
          <span>
            {formatClockMs(clampedElapsedMs)} / {totalClockLabel}
          </span>
          <span>
            {String(currentSegmentIndex + 1).padStart(2, "0")} / {String(totalSegments).padStart(2, "0")}
          </span>
        </div>

        <div className="relative flex h-9 w-full items-center">
          <input
            type="range"
            min={0}
            max={scrubberMaxMs}
            step={100}
            value={clampedElapsedMs}
            disabled={!canScrub}
            aria-label={
              canScrub
                ? `Episode timeline (${scrubberAriaText})`
                : "Episode timeline (available after compilation)"
            }
            aria-valuetext={scrubberAriaText}
            onChange={(event) => {
              onSeekToMs(Number(event.target.value));
            }}
            className="relative z-10 h-9 w-full cursor-pointer accent-[#D94B2B] disabled:cursor-not-allowed disabled:opacity-45"
          />
          {visualCueMarkers.length > 0 ? (
            <div
              aria-hidden="true"
              data-kuro-scrubber-markers="true"
              className="pointer-events-none absolute inset-x-1.5 top-1/2 z-20 -translate-y-1/2"
            >
              {visualCueMarkers.map((marker) => (
                <span
                  key={marker.id}
                  data-kuro-scrubber-marker={marker.type}
                  className="kuro-scrubber-cue-marker pointer-events-none absolute top-1/2 h-2.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ left: `${marker.positionPct}%` }}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div
        data-kuro-transport-bar="true"
        className="flex items-center justify-center gap-4 pt-0.5"
      >
        <button
          type="button"
          data-kuro-seek-back="true"
          disabled={!canSeekBack}
          onClick={handleSeekBack}
          aria-label={isSamplePreview ? "Previous turn" : "Seek back 10 seconds"}
          className="kuro-interactive relative inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17]/90 text-[#FAF7F2] hover:bg-[#2B2420] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw aria-hidden="true" className="h-[19px] w-[19px]" strokeWidth={1.9} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute translate-y-[0.5px] font-mono text-[8.5px] leading-none font-extrabold tracking-tighter"
          >
            10
          </span>
        </button>

        <button
          type="button"
          disabled={!canPlay}
          onClick={onTogglePlayPause}
          aria-label={primaryAriaLabel}
          className="kuro-interactive inline-flex h-12 w-12 min-h-12 min-w-12 items-center justify-center rounded-full bg-[#D94B2B] text-[#FAF7F2] shadow-[0_8px_22px_rgba(217,75,43,0.38)] hover:bg-[#E25A3B] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/55"
        >
          {isBufferingAtBoundary ? (
            <span aria-hidden="true" className="text-xs font-extrabold">
              …
            </span>
          ) : isPlaying ? (
            <Pause
              data-transport-icon="pause"
              aria-hidden="true"
              className="h-5 w-5 fill-current"
            />
          ) : isComplete ? (
            <RotateCcw
              data-transport-icon="replay"
              aria-hidden="true"
              className="h-5 w-5"
              strokeWidth={2.1}
            />
          ) : (
            <Play
              data-transport-icon="play"
              aria-hidden="true"
              className="ml-0.5 h-5 w-5 fill-current"
            />
          )}
        </button>

        <button
          type="button"
          data-kuro-seek-forward="true"
          disabled={!canSeekForward}
          onClick={handleSeekForward}
          aria-label={isSamplePreview ? "Next turn" : "Seek forward 10 seconds"}
          className="kuro-interactive relative inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17]/90 text-[#FAF7F2] hover:bg-[#2B2420] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCw aria-hidden="true" className="h-[19px] w-[19px]" strokeWidth={1.9} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute translate-y-[0.5px] font-mono text-[8.5px] leading-none font-extrabold tracking-tighter"
          >
            10
          </span>
        </button>
      </div>
    </section>
  );
}
