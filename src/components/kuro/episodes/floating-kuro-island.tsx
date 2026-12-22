"use client";

import { ArrowUpRight, Play, Plus, Sparkles } from "lucide-react";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";

export type FloatingIslandMode = "hidden" | "cooking" | "ready" | "create";

export interface FloatingKuroIslandProps {
  visible?: boolean;
  mode?: FloatingIslandMode;
  /** Honest real-milestone status line (e.g., "Writing script...", "Voices 2/4", "Ready! Tap to watch"). */
  headline?: string;
  episodeTitle?: string;
  /** Honest progress ratio in [0, 1] derived strictly from computeHonestWarmupProgress. */
  progress?: number;
  /** When true, centers the floating Create island above mobile bottom nav (`< md`). */
  mobileCentered?: boolean;
  reducedMotion?: boolean;
  onOpenPreparation?: () => void;
  onCreateEpisode: () => void;
}

/**
 * Unified Bottom-Right Floating Kuro Island powered by living 2.5D `KuroMascotSvg` (`WP-013C`):
 * - Zero clipping of cat ears or floating 3D golden base ring (`overflow-visible` + top breathing room)
 * - Background compilation (`cooking`): honest real-milestone progress (`Writing script...`, `Voices 2/4`)
 * - Non-Episodes `ready`: `"Ready! Tap to watch"` with starry eyes
 * - `#episodes` (idle OR finished at 100%): sleek coral `+ Create new episode` pill (NEVER `"Ready! Tap to watch"` on `#episodes`)
 */
export function FloatingKuroIsland({
  visible = true,
  mode = "create",
  headline,
  episodeTitle,
  progress = 0,
  mobileCentered = false,
  reducedMotion = false,
  onOpenPreparation,
  onCreateEpisode,
}: FloatingKuroIslandProps) {
  if (!visible || mode === "hidden") {
    return null;
  }

  const positionClass = mobileCentered
    ? "fixed bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] left-1/2 z-30 max-w-[calc(100vw-32px)] -translate-x-1/2 overflow-visible md:hidden"
    : "fixed right-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-40 max-w-[calc(100vw-32px)] overflow-visible md:right-6 md:bottom-6";

  if (mode === "cooking" || mode === "ready") {
    const isReady = mode === "ready";
    const clampedPct = Math.round(Math.max(0.04, Math.min(1, progress)) * 100);
    const displayHeadline = headline ?? (isReady ? "Ready! Tap to watch" : "Preparing studio...");
    const displayTitle = episodeTitle?.trim() || "Preparing your conversation";

    return (
      <div
        data-kuro-floating-island="true"
        data-testid="floating-kuro-island"
        data-mode={mode}
        className={positionClass}
      >
        <div className="relative flex items-center overflow-visible">
          <div
            aria-hidden="true"
            data-floating-kuro-centered="true"
            className="pointer-events-none absolute top-1/2 left-1.5 z-20 h-[72px] w-[72px] -translate-y-[calc(50%+7px)] overflow-visible md:left-2 md:h-[86px] md:w-[86px]"
          >
            <KuroMascotSvg
              state={isReady ? "ready" : "preparing"}
              finishMode="plush"
              eyeExpressionOverride={isReady ? "starry" : "normal"}
              reducedMotion={reducedMotion}
              enableParallax={!reducedMotion}
              interactive={false}
              className="h-full w-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.52)]"
              ariaLabel="Kuro companion monitoring episode progress"
              testId="floating-island-kuro-svg"
            />
          </div>

          <button
            type="button"
            data-testid="floating-cooking-pill"
            onClick={onOpenPreparation ?? onCreateEpisode}
            className={`kuro-interactive group relative z-10 w-[288px] cursor-pointer rounded-full border py-2.5 pr-4 pl-[82px] text-left shadow-[0_18px_42px_rgba(0,0,0,0.62)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B] sm:w-[324px] md:w-[376px] md:py-3.5 md:pr-5 md:pl-[94px] ${
              isReady
                ? "border-[#38E8FF]/55 bg-[#1D1814] hover:bg-[#261F1A]"
                : "border-[#FAF7F2]/18 bg-[#1A1613] hover:bg-[#241E19]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {isReady ? (
                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#38E8FF]" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#D94B2B]"
                    />
                  )}
                  <p className="font-display truncate text-[12.5px] font-semibold text-[#FAF7F2] tabular-nums">
                    {displayHeadline}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#A89A8B]">
                  {displayTitle}
                </p>
              </div>

              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isReady
                    ? "bg-[#D94B2B] text-[#FAF7F2] group-hover:bg-[#E25A3B]"
                    : "bg-[#28211C] text-[#F5BE58] group-hover:bg-[#352C25]"
                }`}
              >
                {isReady ? (
                  <Play aria-hidden="true" className="ml-0.5 h-3.5 w-3.5 fill-current" />
                ) : (
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                )}
              </span>
            </div>

            <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#2A231D]">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${clampedPct}%`,
                  backgroundColor: isReady ? "#38E8FF" : "#D94B2B",
                }}
              />
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-kuro-floating-island="true"
      data-testid="floating-kuro-island"
      data-mode="create"
      data-mobile-centered={mobileCentered ? "true" : undefined}
      className={positionClass}
    >
      <div className="relative flex items-center overflow-visible">
        <div
          aria-hidden="true"
          data-floating-kuro-centered="true"
          className="pointer-events-none absolute top-[40%] left-1.5 z-20 h-[66px] w-[66px] -translate-y-1/2 overflow-visible md:left-2 md:h-[78px] md:w-[78px]"
        >
          <KuroMascotSvg
            state="idle"
            finishMode="plush"
            reducedMotion={reducedMotion}
            enableParallax={!reducedMotion}
            interactive={false}
            className="h-full w-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.48)]"
            ariaLabel="Kuro companion inviting you to create a new episode"
            testId="floating-island-kuro-svg"
          />
        </div>

        <button
          type="button"
          data-kuro-floating-create="true"
          data-testid="floating-create-episode-btn"
          onClick={onCreateEpisode}
          aria-label="Create new episode with Kuro"
          className="kuro-interactive kuro-floating-island-btn kuro-hw-cta kuro-hw-press relative z-10 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-[#FAF7F2]/20 bg-[#D94B2B] py-2.5 pr-5 pl-[78px] font-display text-[13.5px] font-semibold whitespace-nowrap text-[#FAF7F2] shadow-[0_16px_36px_rgba(217,75,43,0.36)] transition-[background-color,transform] hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] md:min-h-[58px] md:px-6 md:pl-[90px] md:text-[15.5px]"
        >
          <Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Create new episode</span>
        </button>
      </div>
    </div>
  );
}
