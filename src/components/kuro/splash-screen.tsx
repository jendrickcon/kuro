"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";

export interface SplashScreenProps {
  onFinish: () => void;
}

const SPLASH_FADE_START_MS = 2050;
const SPLASH_DONE_MS = 2350;
const SPLASH_REDUCED_DONE_MS = 380;

/**
 * In-memory broadcast ident splash overlay shown once per `/` load, featuring
 * Kuro's pre-rendered 60fps H.264 3D plush MP4 video (static 3D PNG for reduced
 * motion, living 2.5D KuroMascotSvg on video error, quiet click / Escape dismiss).
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [isExiting, setIsExiting] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [splashVideoFailed, setSplashVideoFailed] = useState(false);
  const dismissedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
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

    if (!reduced && videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch(() => {});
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

  return (
    <div
      role="region"
      aria-label="Kuro studio intro"
      data-kuro-splash="true"
      data-exiting={isExiting ? "true" : "false"}
      onClick={dismissImmediately}
      className="kuro-splash-overlay fixed inset-0 z-50 flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-4 text-[var(--kuro-studio-ink)]"
    >
      <div aria-hidden="true" className="kuro-acoustic-slats pointer-events-none absolute inset-0" />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center justify-center gap-3.5 text-center">
        {!splashVideoFailed ? (
          <div
            data-kuro-splash-3d="true"
            data-testid="splash-kuro-3d-img"
            className="aspect-square w-[min(68vw,284px)] max-h-[48dvh] overflow-hidden"
            style={{
              maskImage: "radial-gradient(circle closest-side, black 66%, transparent 99%)",
              WebkitMaskImage: "radial-gradient(circle closest-side, black 66%, transparent 99%)",
            }}
          >
            {prefersReducedMotion ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src="/kuro-splash-3d.png"
                alt="Kuro studio guide mascot"
                onError={() => setSplashVideoFailed(true)}
                className="block h-full w-full select-none object-contain"
              />
            ) : (
              <video
                ref={videoRef}
                src="/kuro-splash-3d.mp4"
                poster="/kuro-splash-3d.png"
                autoPlay
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
                aria-label="Kuro studio guide mascot"
                onError={() => setSplashVideoFailed(true)}
                className="block h-full w-full select-none object-contain"
              />
            )}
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

        <div className="kuro-splash-wordmark flex flex-col items-center gap-2">
          <p className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-[2.65rem]">
            Kuro<span className="text-[var(--kuro-studio-accent)]">.</span>
          </p>
          <span
            aria-hidden="true"
            className="h-px w-20 bg-gradient-to-r from-transparent via-[#E7BD65]/65 to-transparent"
          />
          <p className="text-sm font-medium text-[var(--kuro-studio-ink-muted)] sm:text-base">
            More voices. Clearer ideas.
          </p>
        </div>
      </div>
    </div>
  );
}
