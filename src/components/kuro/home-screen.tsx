"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { SHOWCASE_DURATION } from "@/lib/episode/fixtures";
import type { SessionEpisodeRecord } from "@/lib/experience/session-episode-store";
import { KuroMascot } from "@/components/kuro/mascot/kuro-mascot";
import { SpeechBubble } from "@/components/kuro/mascot/speech-bubble";
import { KURO_MASCOT_COPY } from "@/lib/experience/kuro-mascot-identity";
import type { KuroFinishMode } from "@/lib/experience/mascot-3d/types";
import {
  attachHeroInteraction,
  shouldDisableMascotMotion,
  type HeroInteractionHandle,
  type HeroPointerChannel,
} from "@/lib/experience/mascot-interaction";
import {
  applyVisibilityChange,
  canTapAdvance,
  createMascotMessageState,
  createMascotTimerState,
  getCurrentMascotMessage,
  nextMascotMessage,
  resetMascotTimer,
  MASCOT_ROTATION_INTERVAL_MS,
  type MascotMessageState,
  type MascotTimerState,
} from "@/lib/experience/mascot-messages";

export interface HomeScreenProps {
  sessionCount: number;
  continueEntry: SessionEpisodeRecord | null;
  onTrySample: () => void;
  onCreateNew: () => void;
  onOpenEpisodes: () => void;
  onContinueListening: (entryId: string) => void;
}

interface BubbleState {
  message: MascotMessageState;
  timer: MascotTimerState;
  announce: boolean;
}

const INITIAL_BUBBLE_STATE: BubbleState = {
  message: createMascotMessageState("greeting"),
  timer: createMascotTimerState(MASCOT_ROTATION_INTERVAL_MS),
  announce: false,
};

/**
 * WP-012.7 — mascot-led dark studio Home.
 *
 * Full-bleed dark broadcast studio with Kuro's procedural Three.js guide mascot (SVG
 * fallback preserved for reduced-motion/unavailable/low-power/error conditions), whole-hero
 * scroll-safe pointer tracking via mutable refs, automatic silent bubble rotation, keyboard/
 * tap-accessible activation with tap-only screen-reader announcements, and unconditional
 * "Episodes from this session" CTA.
 */
export function HomeScreen({
  sessionCount,
  continueEntry,
  onTrySample,
  onCreateNew,
  onOpenEpisodes,
  onContinueListening,
}: HomeScreenProps) {
  const [bubble, setBubble] = useState<BubbleState>(INITIAL_BUBBLE_STATE);
  const [finishMode, setFinishMode] = useState<KuroFinishMode>("plush");
  const [poofMessage, setPoofMessage] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [eyesOnly, setEyesOnly] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const fieldSurfaceRef = useRef<HTMLDivElement | null>(null);
  const dwellLayerRef = useRef<HTMLDivElement | null>(null);
  const poofTimerRef = useRef<number | null>(null);
  const pointerFieldRef = useRef<HeroPointerChannel>({
    x: 0,
    y: 0,
    active: false,
    lastActivityMs: 0,
  });
  const tapSignalRef = useRef(0);

  // User-triggered tap / click / Enter / Space advances the bubble and announces politely.
  const handleActivateMascot = useCallback(() => {
    const now = Date.now();
    tapSignalRef.current += 1;
    setBubble((prev) => {
      if (!canTapAdvance(prev.message, now)) return prev;
      return {
        message: nextMascotMessage(prev.message, now),
        timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS),
        announce: true,
      };
    });
  }, []);

  // 5-click *POOF!* toggles between Fluffy Plush and Studio finish with a polite speech-bubble toast.
  const handlePoofTransform = useCallback(() => {
    setFinishMode((prev) => {
      const next: KuroFinishMode = prev === "plush" ? "studio" : "plush";
      setPoofMessage(next === "studio" ? "*Poof!* Studio finish!" : "*Poof!* Fluffy plush!");
      if (poofTimerRef.current !== null) {
        window.clearTimeout(poofTimerRef.current);
      }
      poofTimerRef.current = window.setTimeout(() => {
        setPoofMessage(null);
        poofTimerRef.current = null;
      }, 2600);
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (poofTimerRef.current !== null) {
        window.clearTimeout(poofTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    const evaluate = () => {
      const reduce = motionQuery.matches;
      const disabled = shouldDisableMascotMotion({
        prefersReducedMotion: reduce,
        hardwareConcurrency: navigator.hardwareConcurrency,
        saveData: Boolean(saveData),
      });
      setPrefersReducedMotion(reduce);
      setMotionEnabled(!disabled);
      setEyesOnly(!reduce && disabled);
    };
    evaluate();
    motionQuery.addEventListener("change", evaluate);
    return () => motionQuery.removeEventListener("change", evaluate);
  }, []);

  // Full-hero interaction field writing CSS variables + mutable 3D pointer ref (`0` React commits/frame).
  useEffect(() => {
    const hero = heroRef.current;
    const surface = fieldSurfaceRef.current;
    const dwellLayer = dwellLayerRef.current;
    if (!hero || !surface) return;

    if (!motionEnabled && !eyesOnly) {
      surface.style.setProperty("--kuro-hero-x", "0");
      surface.style.setProperty("--kuro-hero-y", "0");
      pointerFieldRef.current = { x: 0, y: 0, active: false, lastActivityMs: 0 };
      return;
    }

    const dwellCleanupTimers = new Set<number>();

    const spawnDwellWave = ({ x, y }: { x: number; y: number }) => {
      if (!dwellLayer || !motionEnabled || prefersReducedMotion) return;
      while (dwellLayer.childElementCount >= 3) {
        dwellLayer.firstElementChild?.remove();
      }

      const pulse = document.createElement("span");
      pulse.className = "kuro-dwell-pulse";
      pulse.setAttribute("data-kuro-dwell-pulse", "true");
      pulse.style.left = `${Math.round(x)}px`;
      pulse.style.top = `${Math.round(y)}px`;

      for (const ringClass of ["", " kuro-dwell-ring--cyan", " kuro-dwell-ring--outer"]) {
        const ring = document.createElement("span");
        ring.className = `kuro-dwell-ring${ringClass}`;
        pulse.appendChild(ring);
      }

      dwellLayer.appendChild(pulse);
      const timerId = window.setTimeout(() => {
        dwellCleanupTimers.delete(timerId);
        pulse.remove();
      }, 1750);
      dwellCleanupTimers.add(timerId);
    };

    const handle: HeroInteractionHandle = attachHeroInteraction({
      field: hero,
      surface,
      hasFinePointer: window.matchMedia("(pointer: fine)").matches,
      eyesOnly: !motionEnabled && eyesOnly,
      fieldRef: pointerFieldRef,
      dwellMs: 300,
      onPointerDwell: motionEnabled && !prefersReducedMotion ? spawnDwellWave : undefined,
    });

    return () => {
      handle.dispose();
      dwellCleanupTimers.forEach((id) => window.clearTimeout(id));
      dwellCleanupTimers.clear();
      if (dwellLayer) dwellLayer.replaceChildren();
    };
  }, [motionEnabled, eyesOnly, prefersReducedMotion]);

  // Automatic silent speech-bubble rotation; starts on mount when visible, pauses when hidden.
  useEffect(() => {
    const syncToVisibility = () => {
      const now = Date.now();
      setBubble((prev) => ({
        ...prev,
        timer: applyVisibilityChange(prev.timer, document.hidden, now),
      }));
    };

    syncToVisibility();

    const id = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      setBubble((prev) => {
        const { timer, message } = prev;
        if (!timer.running) return prev;
        const startedAt = timer.startedAtMs ?? now;
        const elapsed = now - startedAt;
        if (elapsed < timer.remainingMs) {
          return timer.startedAtMs === null
            ? { ...prev, timer: { ...timer, startedAtMs: now } }
            : prev;
        }
        return {
          message: nextMascotMessage(message, now),
          timer: resetMascotTimer(timer, now, MASCOT_ROTATION_INTERVAL_MS),
          announce: false,
        };
      });
    }, 500);

    document.addEventListener("visibilitychange", syncToVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", syncToVisibility);
    };
  }, []);

  const bubbleMessage = getCurrentMascotMessage(bubble.message);

  return (
    <section
      ref={heroRef}
      aria-label="Home"
      data-kuro-hero="home"
      data-hero-motion={motionEnabled ? "on" : "off"}
      className="kuro-hero relative flex min-h-[calc(100dvh-3.625rem)] flex-col justify-center overflow-hidden bg-[var(--kuro-studio-bg)] px-4 pt-3 pb-[5.25rem] text-[var(--kuro-studio-ink)] sm:px-8 sm:pt-6 md:pb-6 lg:h-[calc(100dvh-3.625rem)] lg:max-h-[calc(100dvh-3.625rem)] lg:px-10 lg:py-6"
    >
      {/* Decorative broadcast studio backdrop & subtle acoustic slats (never intercepts input). */}
      <div aria-hidden="true" className="kuro-acoustic-slats pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="kuro-hero-light pointer-events-none absolute inset-0" />
      <div
        ref={dwellLayerRef}
        aria-hidden="true"
        className="kuro-hero-dwell-layer pointer-events-none absolute inset-0 overflow-hidden"
      />
      <div aria-hidden="true" className="kuro-hero-floor pointer-events-none absolute inset-x-0 bottom-0" />

      <div
        ref={fieldSurfaceRef}
        className="kuro-hero-field relative z-10 mx-auto grid w-full max-w-[1140px] items-center gap-3 sm:gap-5 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.95fr)] lg:gap-4"
      >
        {/* Copy + actions (desktop: left; mobile: below mascot) */}
        <div className="order-2 min-w-0 lg:order-1 lg:pr-1">
          <p className="text-[11px] font-bold tracking-[0.18em] text-[var(--kuro-studio-accent)] uppercase">
            More voices. Clearer ideas.
          </p>

          <h1
            tabIndex={-1}
            className="mt-2 font-display text-[1.75rem] leading-[1.08] font-extrabold tracking-tight text-[var(--kuro-studio-ink)] outline-none sm:mt-3 sm:text-5xl lg:text-[3.35rem]"
          >
            Hear any topic click.
          </h1>

          <p className="text-pretty-kuro mt-2 max-w-[46ch] text-[13px] leading-snug text-[var(--kuro-studio-muted)] sm:mt-3.5 sm:text-base sm:leading-relaxed">
            Drop in a topic or study notes. Your Kuromates turn it into a voiced multi-host
            podcast—with synced captions and downloadable audio.
          </p>

          <div
            data-kuro-home-cta-row="true"
            className="mt-4 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 lg:flex-nowrap"
          >
            <button
              type="button"
              onClick={onCreateNew}
              data-kuro-home-primary-cta="true"
              className="kuro-interactive inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--kuro-studio-accent)] px-6 py-2.5 text-[15px] font-bold whitespace-nowrap text-[#1A0F0A] shadow-[0_10px_30px_-12px_rgba(255,122,77,0.75)] hover:bg-[var(--kuro-studio-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-ink)] sm:min-h-12 sm:py-3"
            >
              Create a new episode
              <span aria-hidden="true">→</span>
            </button>

            <button
              type="button"
              onClick={onOpenEpisodes}
              data-kuro-home-episodes-cta="true"
              className="kuro-interactive inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--kuro-studio-border)] bg-transparent px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:min-h-12 sm:py-3"
            >
              Episodes from this session
              <span className="font-mono-kuro rounded-full bg-[var(--kuro-studio-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--kuro-studio-muted)]">
                {sessionCount}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onTrySample}
            className="kuro-interactive mt-3 inline-flex min-h-11 max-w-full items-center gap-3 rounded-xl px-2 text-left text-sm font-semibold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--kuro-studio-accent)] text-[#1A0F0A]">
              <Play size={16} fill="currentColor" aria-hidden="true" />
            </span>
            <span>
              Play Meet Kuro
              <span className="block text-xs font-normal text-[var(--kuro-studio-muted)]">
                Prerecorded demo · {SHOWCASE_DURATION} · No setup
              </span>
            </span>
          </button>

          {continueEntry ? (
            <button
              type="button"
              onClick={() => onContinueListening(continueEntry.entryId)}
              className="kuro-interactive mt-3 flex w-full max-w-sm items-center justify-between gap-3 rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/60 px-5 py-2.5 text-left hover:border-[var(--kuro-studio-border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:mt-4 sm:py-3"
            >
              <span className="min-w-0">
                <span className="block text-[10px] font-bold tracking-[0.12em] text-[var(--kuro-studio-accent)] uppercase">
                  Continue listening
                </span>
                <span className="mt-0.5 block truncate font-display text-sm font-extrabold text-[var(--kuro-studio-ink)]">
                  {continueEntry.episode.title}
                </span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-[var(--kuro-studio-muted)]">
                →
              </span>
            </button>
          ) : null}
        </div>

        {/* Mascot (desktop: right; mobile: above copy) */}
        <div className="order-1 flex min-w-0 flex-col items-center lg:order-2">
          <div className="relative flex w-full flex-col items-center">
            <SpeechBubble
              message={poofMessage ?? bubbleMessage}
              announce={Boolean(poofMessage) || bubble.announce}
              reducedMotion={prefersReducedMotion}
              tone="studio"
              className="kuro-speech-bubble mb-1 w-full max-w-[265px] sm:max-w-[330px] lg:-translate-x-6"
            />
            <div className="w-full max-w-[min(220px,28dvh)] sm:max-w-[300px] lg:max-w-[min(450px,56dvh)] xl:max-w-[min(490px,60dvh)]">
              <KuroMascot
                state={bubble.message.state}
                finishMode={finishMode}
                motionEnabled={motionEnabled}
                enable3D
                isHomeRoute
                lowPower={!motionEnabled && eyesOnly}
                pointerFieldRef={pointerFieldRef}
                tapSignalRef={tapSignalRef}
                onActivate={handleActivateMascot}
                onPoofTransform={handlePoofTransform}
                activationLabel={KURO_MASCOT_COPY.activationLabel}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
