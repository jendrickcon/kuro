"use client";

import { useState } from "react";
import type { Episode } from "@contracts/episode.schema";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import {
  CastAccessoryOverlay,
  resolveHostTint,
} from "@/components/kuro/studio/studio-portrait-stage";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  resolvePreparationDisplayState,
  type BatchLoadingView,
} from "@/lib/episode/unified-loading-state";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const WARMUP_PHASES = [
  { step: 1, label: "Script" },
  { step: 2, label: "Check" },
  { step: 3, label: "Voices" },
  { step: 4, label: "On Air" },
] as const;

export interface GenerationStatusProps {
  view: BatchLoadingView;
  episode: Episode | null;
  topicPreview?: string;
  studioStyle?: StudioStyleConfig;
  onStartPodcast: () => void;
  onRetryFailedTurns: () => void;
  onCancelAndEdit: () => void;
  onTrySample?: () => void;
}

/**
 * Screen 3 — Studio Warm-Up ("Hosts Arriving") broadcast preparation stage (`WP-012.8 Slice 3`).
 * Renders the user's selected StudioStyleConfig (`StudioPanoramicRoom`, cast preset, custom display
 * names), progressive stage lighting & live mic-check meters, a single unified progress rail without
 * duplicated counters, decorative `Skip intro`, and strict `NO AUDIO, NO ADVANCE` readiness gates.
 */
export function GenerationStatus({
  view,
  episode,
  topicPreview,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  onStartPodcast,
  onRetryFailedTurns,
  onCancelAndEdit,
  onTrySample,
}: GenerationStatusProps) {
  const [skipIntroMotion, setSkipIntroMotion] = useState(false);

  const display = resolvePreparationDisplayState(view, { skipIntroMotion });
  const isBusy =
    view.stage === "generating_script" ||
    view.stage === "validating_script" ||
    view.stage === "compiling_quick" ||
    view.stage === "compiling_opening";
  const isReady = view.stage === "ready_to_play";
  const isFailure = view.stage === "failed_retryable" || view.stage === "failed_blocking";
  const isCompilingVoices =
    view.stage === "compiling_quick" || view.stage === "compiling_opening";

  let badgeText = "Studio warm-up";
  let badgeClass =
    "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)]";
  if (isReady) {
    badgeText = "ON AIR STANDBY";
    badgeClass =
      "border-[var(--kuro-studio-ready-border)] bg-[var(--kuro-studio-ready-bg)] text-[var(--kuro-studio-ready-ink)]";
  } else if (isFailure) {
    badgeText = view.isConfigBlocked ? "Setup required" : "Action needed";
    badgeClass =
      "border-[var(--kuro-studio-warn-border)] bg-[var(--kuro-studio-warn-bg)] text-[var(--kuro-studio-warn-ink)]";
  } else if (view.stage === "cancelled") {
    badgeText = "Cancelled";
    badgeClass =
      "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]";
  }

  const baseHosts =
    episode?.hosts && episode.hosts.length > 0
      ? episode.hosts
      : getFixtureByHostCount(view.hostCount).hosts;
  const seats = baseHosts.map((host, idx) => ({
    key: host.id,
    name: resolveKuromateDisplayName(host, studioStyle.displayNames, idx),
    tint: resolveHostTint(host, idx),
    micReady: isReady || view.voicesReadyCount > idx,
    arrivalSide: (idx === 0 ? "left" : idx === 1 ? "right" : "bottom") as "left" | "right" | "bottom",
    arrived: display.skipIntroMotion || view.stepNumber >= 2 || isReady,
  }));
  const shouldAnimateWarmup = !display.skipIntroMotion && !isFailure && view.stage !== "cancelled";

  const resolvedTopicSnippet = (episode?.topic ?? topicPreview ?? "").trim();
  const roomCrop = getVisualRoomCrop();
  const progressPct = isReady
    ? 100
    : view.stage === "generating_script"
      ? 14
      : view.stage === "validating_script"
        ? 30
        : view.voicesTargetCount > 0
          ? Math.min(96, 36 + Math.round((view.voicesReadyCount / view.voicesTargetCount) * 60))
          : 40;

  const statusHeadline =
    view.stage === "generating_script"
      ? "Writing script for your Kuromates..."
      : view.stepHeading;
  const statusDetail = isCompilingVoices
    ? `${seats.length} Kuromates at the desk — warming up voice channels.`
    : view.statusText;
  const singleVoiceCounter =
    isCompilingVoices || isReady
      ? `${view.voicesReadyCount} of ${view.voicesTargetCount} voice turns ready`
      : view.stage === "validating_script"
        ? "Checking turn cues & host seats..."
        : isFailure || view.stage === "cancelled"
          ? `${view.voicesReadyCount} of ${view.voicesTargetCount} voice turns preserved`
          : "Warming up broadcast studio...";

  return (
    <section
      aria-label="Preparing your conversation"
      className="mx-auto w-full max-w-[920px] space-y-4"
    >
      <div className="kuro-console p-4 sm:p-6">
        <div
          className="kuro-broadcast-opening kuro-warmup-stage p-4 sm:p-5"
          data-kuro-prepare-stage="true"
          data-art-style={studioStyle.artStyle}
          data-studio-backdrop={studioStyle.backdrop}
          data-cast-style={studioStyle.castStyle}
          data-warmup-stage={view.stage}
          data-beat-id={view.broadcastBeatId}
          data-beat-phase={isReady ? "ready" : isBusy ? "active" : "recovery"}
          data-intro-skipped={display.skipIntroMotion ? "true" : "false"}
        >
          <div aria-hidden="true" className="kuro-broadcast-keylight" />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="kuro-broadcast-ident flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  isReady
                    ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.75)]"
                    : isFailure
                      ? "bg-amber-400"
                      : "bg-[var(--kuro-studio-accent)]"
                }`}
              />
              <span className="font-mono-kuro text-xs font-bold tracking-wider text-[var(--kuro-studio-ink-muted)]">
                BEAT {view.broadcastBeatNumber} · {view.broadcastBeatLabel.toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {view.canSkipIntroMotion && isBusy ? (
                <button
                  type="button"
                  onClick={() => setSkipIntroMotion((prev) => !prev)}
                  className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
                >
                  {display.skipIntroMotion ? "Motion settled" : "Skip intro"}
                </button>
              ) : null}

              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeClass}`}>
                {badgeText}
              </span>
            </div>
          </div>

          {/* Styled Panoramic Warm-Up Viewport */}
          <div
            className={`kuro-art-${studioStyle.artStyle} relative mt-3.5 overflow-hidden rounded-2xl border border-white/15 bg-[var(--kuro-studio-bg)]`}
          >
            <div
              className="relative min-h-[168px] transition-opacity duration-300 sm:min-h-[192px]"
              style={{ opacity: view.stepNumber === 1 ? 0.58 : view.stepNumber === 2 ? 0.8 : 1 }}
            >
              <StudioPanoramicRoom
                backdrop={studioStyle.backdrop}
                artStyle={studioStyle.artStyle}
                crop={roomCrop}
                animateWarmup={shouldAnimateWarmup}
              />

              {studioStyle.artStyle === "risograph" ? (
                <div
                  aria-hidden="true"
                  className="kuro-art-risograph-grain pointer-events-none absolute inset-0 z-10"
                />
              ) : null}

              {/* Dynamic Studio Keylight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10"
                style={{
                  background: isReady
                    ? "radial-gradient(70% 65% at 50% 24%, rgba(255, 198, 138, 0.22) 0%, transparent 72%)"
                    : "radial-gradient(62% 58% at 50% 28%, rgba(255, 174, 114, 0.12) 0%, transparent 72%)",
                }}
              />

              {/* Kuromate Seats + Live Mic-Check Meters */}
              <div
                aria-label="Hosts arriving in studio seats"
                className="relative z-20 flex min-h-[168px] items-end justify-center gap-5 px-4 pt-6 pb-0 sm:min-h-[192px] sm:gap-9"
              >
                {seats.map((seat, idx) => (
                  <div
                    key={seat.key}
                    data-warmup-seat={seat.name}
                    data-arrival-side={seat.arrivalSide}
                    data-arrived={seat.arrived ? "true" : "false"}
                    style={{ transitionDelay: seat.arrived && !display.skipIntroMotion ? `${idx * 120}ms` : "0ms" }}
                    className="kuro-warmup-host flex flex-col items-center"
                  >
                    {/* Live mic-check levels per host */}
                    <div
                      aria-hidden="true"
                      className="mb-2 flex h-3.5 items-end gap-0.5 rounded-full border border-white/15 bg-black/55 px-2 py-0.5"
                    >
                      {[0, 1, 2, 3].map((barIdx) => (
                        <span
                          key={barIdx}
                          style={{
                            animationDelay: `${idx * 130 + barIdx * 110}ms`,
                            backgroundColor: seat.micReady
                              ? "#34D399"
                              : isCompilingVoices
                                ? seat.tint.accent
                                : "rgba(255,255,255,0.28)",
                          }}
                          className={`kuro-warmup-meter-bar h-2 w-0.5 rounded-full ${
                            isCompilingVoices && !seat.micReady && !display.skipIntroMotion
                              ? "kuro-warmup-meter-bar--active"
                              : ""
                          }`}
                        />
                      ))}
                    </div>

                    <div
                      className={`kuro-studio-host-head relative flex h-12 w-14 items-center justify-center rounded-[42%] border-2 border-white/25 sm:h-14 sm:w-[68px] ${
                        studioStyle.artStyle === "paper-cutout"
                          ? "shadow-[0_4px_0_rgba(0,0,0,0.34)]"
                          : ""
                      }`}
                      style={{ backgroundColor: seat.tint.body }}
                    >
                      <CastAccessoryOverlay
                        castStyle={studioStyle.castStyle}
                        accent={seat.tint.accent}
                        size="sm"
                      />
                      <div className="flex gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: seat.tint.accent,
                            boxShadow: `0 0 6px ${seat.tint.accent}`,
                          }}
                        />
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: seat.tint.accent,
                            boxShadow: `0 0 6px ${seat.tint.accent}`,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className="-mt-px h-9 w-12 rounded-t-xl border-x-2 border-t-2 border-white/20 sm:h-11 sm:w-14"
                      style={{ backgroundColor: seat.tint.body }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Studio Desk Ledge with Names-Only Badges */}
            <div
              data-studio-desk-ledge="true"
              className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 bg-[var(--kuro-studio-surface-hi)]/95 px-3.5 py-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                {seats.map((seat) => (
                  <span
                    key={seat.key}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/40 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                  >
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: seat.micReady ? "#34D399" : seat.tint.accent,
                      }}
                    />
                    <span>{seat.name}</span>
                  </span>
                ))}
              </div>
              <span className="font-mono-kuro text-[10px] font-semibold text-[var(--kuro-studio-muted)]">
                {isReady ? "Desk live" : isCompilingVoices ? "Mic check active" : "Warming lights"}
              </span>
            </div>
          </div>

          {/* Title & Topic */}
          <div className="relative z-10 mt-3.5 space-y-1">
            <h1 className="font-display text-xl font-extrabold text-[var(--kuro-studio-ink)] sm:text-2xl">
              {episode?.title ?? view.panelTitle}
            </h1>
            {resolvedTopicSnippet ? (
              <p className="line-clamp-2 text-xs text-[var(--kuro-studio-ink-muted)] sm:text-sm">
                {resolvedTopicSnippet}
              </p>
            ) : null}
          </div>
        </div>

        {/* Unified Slim Progress Rail + Single Clean Status Readout */}
        <div
          role="status"
          aria-live="polite"
          data-kuro-recovery-slot="preparation"
          className="mt-4 space-y-3 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] p-3.5 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-sm font-extrabold text-[var(--kuro-studio-ink)] break-words">
              {statusHeadline}
            </p>
            <p
              data-kuro-voice-counter="true"
              className="font-mono-kuro text-xs font-semibold text-[var(--kuro-studio-muted)]"
            >
              {singleVoiceCounter}
            </p>
          </div>

          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                isReady
                  ? "bg-emerald-400"
                  : isFailure
                    ? "bg-amber-400"
                    : "bg-[var(--kuro-studio-accent)]"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--kuro-studio-muted)] break-words">
              {statusDetail}
            </p>
            <ol aria-label="Preparation phases" className="flex items-center gap-3">
              {WARMUP_PHASES.map((phase) => {
                const done = isReady || view.stepNumber > phase.step;
                const current = !isReady && view.stepNumber === phase.step;
                return (
                  <li key={phase.step} className="inline-flex items-center gap-1.5 text-[11px]">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        done
                          ? "bg-emerald-400"
                          : current
                            ? "bg-[var(--kuro-studio-accent)]"
                            : "bg-white/20"
                      }`}
                    />
                    <span
                      className={
                        done || current
                          ? "font-semibold text-[var(--kuro-studio-ink)]"
                          : "text-[var(--kuro-studio-muted)]"
                      }
                    >
                      {phase.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {view.fallbackNotice ? (
            <p className="rounded-lg border border-[var(--kuro-studio-warn-border)] bg-[var(--kuro-studio-warn-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--kuro-studio-warn-ink)]">
              {view.fallbackNotice}
            </p>
          ) : null}

          {view.isConfigBlocked && onTrySample ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--kuro-studio-border)] pt-2.5">
              <span className="text-xs text-[var(--kuro-studio-muted)]">
                Want to explore the studio without live keys?
              </span>
              <button
                type="button"
                onClick={onTrySample}
                className="kuro-interactive min-h-11 rounded-lg border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface-hi)] px-3 py-1.5 text-xs font-bold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)]"
              >
                Try a sample episode (preview only)
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {!isFailure ? (
            <button
              type="button"
              disabled={!display.canStartPodcast}
              onClick={onStartPodcast}
              className={`kuro-interactive min-h-11 rounded-xl px-5 py-2.5 text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-ink)] ${
                display.canStartPodcast
                  ? "bg-[var(--kuro-studio-accent)] text-[#1A0F0A] shadow-[0_10px_28px_-10px_rgba(255,122,77,0.75)] hover:bg-[var(--kuro-studio-accent-hover)]"
                  : "cursor-not-allowed border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-muted)]"
              }`}
            >
              Start podcast
            </button>
          ) : null}

          {view.canRetry ? (
            <button
              type="button"
              onClick={onRetryFailedTurns}
              className="kuro-interactive min-h-11 rounded-xl bg-[var(--kuro-studio-accent)] px-4 py-2.5 text-sm font-extrabold text-[#1A0F0A] hover:bg-[var(--kuro-studio-accent-hover)]"
            >
              {view.isConfigBlocked ? "Retry" : "Retry failed turn"}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onCancelAndEdit}
            className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] px-4 py-2.5 text-sm font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)]"
          >
            Cancel and edit
          </button>
        </div>
      </div>
    </section>
  );
}
