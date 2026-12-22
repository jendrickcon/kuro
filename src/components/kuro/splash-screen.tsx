"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";

export interface SplashScreenProps {
  onFinish: () => void;
}

const SPLASH_FADE_START_MS = 1920;
const SPLASH_DONE_MS = 2220;
const SPLASH_REDUCED_DONE_MS = 380;
const SPLASH_FRAME_COUNT = 24;
const SPLASH_ANIM_DURATION_MS = 1450;
const SPLASH_SETTLED_TRANSLATE_X = `translate3d(-${((SPLASH_FRAME_COUNT - 1) / SPLASH_FRAME_COUNT) * 100}%, 0, 0)`;

/**
 * In-memory broadcast ident splash overlay shown once per `/` load, featuring
 * Kuro's pre-rendered 24-frame 3D plush sprite played deterministically via rAF
 * (with quiet click / Escape dismissal and SVG fallback on image error).
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [isExiting, setIsExiting] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [splashImgFailed, setSplashImgFailed] = useState(false);
  const [spriteLoaded, setSpriteLoaded] = useState(false);
  const dismissedRef = useRef(false);
  const spriteImgRef = useRef<HTMLImageElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }, []);

  const dismissImmediately = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    clearScheduledTimers();
    setIsExiting(true);
    const finishTimer = window.setTimeout(() => {
      onFinish();
    }, 160);
    timersRef.current.push(finishTimer);
  }, [clearScheduledTimers, onFinish]);

  useEffect(() => {
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.getAttribute("data-reduced-motion") === "true";

    const syncRaf = window.requestAnimationFrame(() => {
      setPrefersReducedMotion(reduced);
    });

    if (reduced && spriteImgRef.current) {
      spriteImgRef.current.style.transform = SPLASH_SETTLED_TRANSLATE_X;
    }

    if (reduced) {
      const quickTimer = window.setTimeout(() => {
        if (!dismissedRef.current) {
          dismissedRef.current = true;
          onFinish();
        }
      }, SPLASH_REDUCED_DONE_MS);
      timersRef.current.push(quickTimer);
    } else {
      const exitTimer = window.setTimeout(() => {
        setIsExiting(true);
      }, SPLASH_FADE_START_MS);
      const doneTimer = window.setTimeout(() => {
        if (!dismissedRef.current) {
          dismissedRef.current = true;
          onFinish();
        }
      }, SPLASH_DONE_MS);
      timersRef.current.push(exitTimer, doneTimer);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        dismissImmediately();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(syncRaf);
      window.removeEventListener("keydown", handleKeyDown);
      clearScheduledTimers();
    };
  }, [clearScheduledTimers, dismissImmediately, onFinish]);

  useEffect(() => {
    if (splashImgFailed) return;
    const el = spriteImgRef.current;
    if (!el) return;

    const reduced =
      prefersReducedMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.getAttribute("data-reduced-motion") === "true";
    if (reduced) {
      el.style.transform = SPLASH_SETTLED_TRANSLATE_X;
      return;
    }

    if (!spriteLoaded && !(el.complete && el.naturalWidth > 0)) {
      return;
    }

    let rafId = 0;
    let lastFrame = -1;
    const startMs = performance.now();

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startMs);
      const progress = Math.min(1, elapsed / SPLASH_ANIM_DURATION_MS);
      const frameIdx = Math.min(
        SPLASH_FRAME_COUNT - 1,
        Math.floor(progress * SPLASH_FRAME_COUNT),
      );
      if (frameIdx !== lastFrame) {
        lastFrame = frameIdx;
        el.style.transform = `translate3d(-${(frameIdx / SPLASH_FRAME_COUNT) * 100}%, 0, 0)`;
      }
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    el.style.transform = "translate3d(0%, 0, 0)";
    lastFrame = 0;
    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion, splashImgFailed, spriteLoaded]);

  return (
    <div
      role="region"
      aria-label="Kuro studio intro"
      data-kuro-splash="true"
      data-exiting={isExiting ? "true" : "false"}
      onClick={dismissImmediately}
      className="kuro-splash-overlay fixed inset-0 z-50 flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-4 text-[var(--kuro-studio-ink)]"
    >
      <div className="flex w-full max-w-sm flex-col items-center justify-center gap-3 text-center">
        {!splashImgFailed ? (
          <div
            role="img"
            aria-label="Kuro studio guide mascot"
            data-kuro-splash-3d="true"
            data-kuro-splash-sprite="true"
            data-testid="splash-kuro-3d-img"
            className="aspect-square w-[min(66vw,264px)] max-h-[48dvh] overflow-hidden drop-shadow-[0_24px_42px_rgba(0,0,0,0.48)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={spriteImgRef}
              src="/kuro-splash-3d-sheet.webp"
              alt=""
              aria-hidden="true"
              decoding="sync"
              onLoad={() => setSpriteLoaded(true)}
              onError={() => setSplashImgFailed(true)}
              style={{
                transform: prefersReducedMotion
                  ? SPLASH_SETTLED_TRANSLATE_X
                  : "translate3d(0%, 0, 0)",
              }}
              className="block h-full w-[2400%] max-w-none select-none will-change-transform"
            />
          </div>
        ) : (
          <KuroMascotSvg
            state="idle"
            finishMode="plush"
            reducedMotion={prefersReducedMotion}
            enableParallax={false}
            interactive={false}
            ariaLabel="Kuro studio guide mascot"
            testId="splash-kuro-svg"
            className="w-[min(64vw,248px)] max-h-[46dvh] aspect-[348/352]"
          />
        )}

        <div className="kuro-splash-wordmark space-y-1">
          <p className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Kuro
          </p>
          <p className="text-sm font-medium text-[var(--kuro-studio-ink-muted)] sm:text-base">
            More voices. Clearer ideas.
          </p>
        </div>
      </div>
    </div>
  );
}
