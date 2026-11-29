"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SessionEpisodeRecord } from "@/lib/experience/session-episode-store";
import { KuroMascot } from "@/components/kuro/mascot/kuro-mascot";
import { SpeechBubble } from "@/components/kuro/mascot/speech-bubble";
import {
  createGazeThrottle,
  createIdleGazeController,
  shouldDisableMascotMotion,
  toGazeCssVars,
  MASCOT_GAZE_IDLE,
  type MascotGaze,
} from "@/lib/experience/mascot-interaction";
import {
  applyVisibilityChange,
  canTapAdvance,
  createMascotMessageState,
  createMascotTimerState,
  getCurrentMascotMessage,
  nextMascotMessage,
  resetMascotTimer,
  MASCOT_FIRST_MESSAGE_DELAY_MS,
  MASCOT_ROTATION_INTERVAL_MS,
  type MascotMessageState,
  type MascotTimerState,
} from "@/lib/experience/mascot-messages";

export interface HomeScreenProps {
  demoGreetingEnabled: boolean;
  sessionCount: number;
  continueEntry: SessionEpisodeRecord | null;
  onToggleDemoGreeting: () => void;
  onCreateNew: () => void;
  onOpenEpisodes: () => void;
  onContinueListening: (entryId: string) => void;
}

const HOME_PROMPT_SUGGESTIONS = [
  "Paste a chunk of your reading",
  "Try a topic you keep forgetting",
  "Turn a problem set into a conversation",
] as const;

interface BubbleState {
  message: MascotMessageState;
  timer: MascotTimerState;
}

const INITIAL_BUBBLE_STATE: BubbleState = {
  message: createMascotMessageState("greeting"),
  timer: createMascotTimerState(MASCOT_FIRST_MESSAGE_DELAY_MS),
};

/**
 * WP-012.6 — mascot-led Home.
 *
 * A dark studio stage with the Kuromate as the dominant visual, one speech bubble, and a
 * single primary action. Desktop is a two-column studio; mobile is a mascot-first stack.
 *
 * Home never offers Sample Preview (owner decision 2): the sample lives on the Create screen.
 */
export function HomeScreen({
  demoGreetingEnabled,
  sessionCount,
  continueEntry,
  onToggleDemoGreeting,
  onCreateNew,
  onOpenEpisodes,
  onContinueListening,
}: HomeScreenProps) {
  const headline = demoGreetingEnabled ? "Hello, Jendrick!" : "Welcome to Kuro";

  const [bubble, setBubble] = useState<BubbleState>(INITIAL_BUBBLE_STATE);
  const [gaze, setGaze] = useState<MascotGaze>(MASCOT_GAZE_IDLE);
  const [motionEnabled, setMotionEnabled] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const throttleRef = useRef(createGazeThrottle());

  // Reduced motion / low power detection happens after mount so SSR markup stays stable.
  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    const evaluate = () =>
      setMotionEnabled(
        !shouldDisableMascotMotion({
          prefersReducedMotion: motionQuery.matches,
          hardwareConcurrency: navigator.hardwareConcurrency,
          saveData: Boolean(saveData),
        }),
      );
    evaluate();
    motionQuery.addEventListener("change", evaluate);
    return () => motionQuery.removeEventListener("change", evaluate);
  }, []);

  // Bubble rotation — an external 500 ms ticker that pauses while the tab is hidden.
  useEffect(() => {
    const id = window.setInterval(() => {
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
        };
      });
    }, 500);

    const onVisibility = () => {
      const now = Date.now();
      setBubble((prev) => ({
        ...prev,
        timer: applyVisibilityChange(prev.timer, document.hidden, now),
      }));
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Pointer gaze — fine pointers only, throttled, applied to CSS variables via state.
  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const stage = stageRef.current;
    if (!motionEnabled || !finePointer || !stage) return;

    const idle = createIdleGazeController();
    const onMove = (event: PointerEvent) => {
      if (!throttleRef.current.shouldEmit()) return;
      setGaze(idle.updateTo(event.clientX, event.clientY, stage.getBoundingClientRect()));
    };
    const onLeave = () => setGaze(idle.reset());

    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, [motionEnabled]);

  function handleActivateMascot() {
    const now = Date.now();
    setBubble((prev) => {
      if (!canTapAdvance(prev.message, now)) return prev;
      return {
        message: nextMascotMessage(prev.message, now),
        timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS),
      };
    });
  }

  const bubbleMessage = useMemo(() => getCurrentMascotMessage(bubble.message), [bubble.message]);
  const gazeVars = useMemo(() => toGazeCssVars(gaze), [gaze]);
  const effectiveGaze = motionEnabled ? gaze : MASCOT_GAZE_IDLE;

  return (
    <section aria-label="Home" className="mx-auto w-full max-w-[1100px]">
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
        {/* Mascot-first column */}
        <div
          ref={stageRef}
          data-kuro-slot="home-mascot-stage"
          className="order-1 flex w-full flex-col items-center justify-center rounded-3xl bg-[var(--kuro-studio-bg)] px-4 pt-6 pb-5 shadow-inner sm:px-8 sm:pt-8 lg:min-h-[460px]"
          style={gazeVars}
        >
          <SpeechBubble message={bubbleMessage} className="mb-4" />
          <KuroMascot
            state={bubble.message.state}
            gaze={effectiveGaze}
            motionEnabled={motionEnabled}
            onActivate={handleActivateMascot}
            activationLabel="Talk to the Kuromate studio guide"
            className="w-full max-w-[300px] sm:max-w-[340px] lg:max-w-[380px]"
          />
          <p className="mt-3 text-center text-[11px] font-semibold tracking-wide text-[var(--kuro-studio-ink)]/55">
            Kuromate studio guide
          </p>
        </div>

        {/* Copy + actions column */}
        <div className="order-2 w-full space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="text-xs font-semibold text-[var(--kuro-accent-ink)]">
              More voices. Clearer ideas.
            </p>

            <button
              type="button"
              aria-pressed={demoGreetingEnabled}
              onClick={onToggleDemoGreeting}
              className={`kuro-interactive min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold ${
                demoGreetingEnabled
                  ? "border-[var(--kuro-accent)] bg-[var(--kuro-accent-soft)] text-[var(--kuro-accent-ink)]"
                  : "border-[var(--kuro-border)] bg-[var(--kuro-surface-muted)] text-[var(--kuro-ink)] hover:border-[var(--kuro-border-strong)]"
              }`}
            >
              {demoGreetingEnabled ? "Demo greeting on" : "Preview demo greeting"}
            </button>
          </div>

          <div className="space-y-2.5">
            <h1
              tabIndex={-1}
              className="font-display text-3xl font-extrabold tracking-tight text-[var(--kuro-ink)] outline-none sm:text-4xl"
            >
              {headline}
            </h1>
            <p className="text-pretty-kuro text-sm leading-relaxed text-[var(--kuro-ink-muted)] sm:text-base">
              Turn a difficult topic or pasted reading into a short multi-Kuromate conversation with
              distinct voices, synchronized captions, and downloadable audio.
            </p>
          </div>

          <ul className="space-y-1.5">
            {HOME_PROMPT_SUGGESTIONS.map((suggestion) => (
              <li
                key={suggestion}
                className="flex items-center gap-2 text-sm text-[var(--kuro-ink-muted)]"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--kuro-accent)]"
                />
                {suggestion}
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={onCreateNew}
              className="kuro-interactive min-h-12 rounded-xl bg-[var(--kuro-accent)] px-5 py-3 text-sm font-bold text-white hover:bg-[var(--kuro-accent-hover)]"
            >
              Create episode
            </button>

            {sessionCount > 0 ? (
              <button
                type="button"
                onClick={onOpenEpisodes}
                className="kuro-interactive inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--kuro-border-strong)] bg-[var(--kuro-surface)] px-4 py-3 text-sm font-bold text-[var(--kuro-ink)] hover:bg-[var(--kuro-surface-muted)]"
              >
                <span>Episodes from this session</span>
                <span className="font-mono-kuro rounded-full bg-[var(--kuro-surface-muted)] px-2 py-0.5 text-xs font-bold text-[var(--kuro-ink)]">
                  {sessionCount}
                </span>
              </button>
            ) : (
              <p className="text-xs text-[var(--kuro-ink-muted)]">
                Your episodes will appear here after you create one.
              </p>
            )}
          </div>

          {continueEntry ? (
            <button
              type="button"
              onClick={() => onContinueListening(continueEntry.entryId)}
              className="kuro-interactive flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--kuro-ready-border)] bg-[var(--kuro-ready-bg)]/50 px-4 py-3 text-left hover:bg-[var(--kuro-ready-bg)]"
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-[var(--kuro-ready-ink)]">
                  Continue listening
                </span>
                <span className="mt-0.5 block truncate font-display text-sm font-extrabold text-[var(--kuro-ink)]">
                  {continueEntry.episode.title}
                </span>
              </span>
              <span aria-hidden="true" className="shrink-0 font-bold text-[var(--kuro-ready-ink)]">
                →
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
