"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { SessionEpisodeRecord } from "@/lib/experience/session-episode-store";
import { KuroMascot } from "@/components/kuro/mascot/kuro-mascot";
import { SpeechBubble } from "@/components/kuro/mascot/speech-bubble";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { KURO_MASCOT_COPY } from "@/lib/experience/kuro-mascot-identity";
import type { KuroFinishMode } from "@/lib/experience/mascot-3d/types";
import type { SpeechFrameSample } from "@/lib/experience/speech-visemes";
import { getFocusSeatCrop } from "@/lib/experience/studio-room";
import {
  STUDIO_ART_STYLE_OPTIONS,
  STUDIO_BACKDROP_OPTIONS,
  STUDIO_CAST_STYLE_OPTIONS,
  type CanonicalKuromateKey,
  type StudioArtStyle,
  type StudioBackdrop,
  type StudioCastStyle,
} from "@/lib/experience/studio-style";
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
  onCreateNew: () => void;
  onOpenEpisodes: () => void;
  onContinueListening: (entryId: string) => void;
}

export interface HomeHostCombo {
  artStyle: StudioArtStyle;
  castStyle: StudioCastStyle;
  backdrop: StudioBackdrop;
  cursor: number;
}

export type HomeHostComboMap = Record<CanonicalKuromateKey, HomeHostCombo>;

export const INITIAL_HOME_HOST_COMBOS: HomeHostComboMap = {
  maya: {
    artStyle: "editorial-vector",
    castStyle: "classic",
    backdrop: "classic-studio",
    cursor: 0,
  },
  leo: {
    artStyle: "risograph",
    castStyle: "scholar",
    backdrop: "classroom",
    cursor: 1,
  },
  sam: {
    artStyle: "paper-cutout",
    castStyle: "pets",
    backdrop: "observatory",
    cursor: 2,
  },
};

const ART_IDS: readonly StudioArtStyle[] = STUDIO_ART_STYLE_OPTIONS.map((o) => o.value);
const CAST_IDS: readonly StudioCastStyle[] = STUDIO_CAST_STYLE_OPTIONS.map((o) => o.value);
const BACKDROP_IDS: readonly StudioBackdrop[] = STUDIO_BACKDROP_OPTIONS.map((o) => o.value);

const ART_LABEL_BY_ID: Readonly<Record<StudioArtStyle, string>> = Object.fromEntries(
  STUDIO_ART_STYLE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<StudioArtStyle, string>;

const CAST_LABEL_BY_ID: Readonly<Record<StudioCastStyle, string>> = Object.fromEntries(
  STUDIO_CAST_STYLE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<StudioCastStyle, string>;

const BACKDROP_LABEL_BY_ID: Readonly<Record<StudioBackdrop, string>> = Object.fromEntries(
  STUDIO_BACKDROP_OPTIONS.map((o) => [o.value, o.label]),
) as Record<StudioBackdrop, string>;

/**
 * Pure deterministic host-orb style cycler guaranteeing Maya, Leo, and Sam always display
 * 3 strictly distinct (Art Style, Cast Style, Backdrop) combinations simultaneously.
 */
export function cycleUniqueHostCombo(
  current: HomeHostComboMap,
  targetKey: CanonicalKuromateKey,
): HomeHostComboMap {
  const otherKeys = (["maya", "leo", "sam"] as const).filter((k) => k !== targetKey);
  const usedArts = new Set(otherKeys.map((k) => current[k].artStyle));
  const usedCasts = new Set(otherKeys.map((k) => current[k].castStyle));
  const usedBackdrops = new Set(otherKeys.map((k) => current[k].backdrop));

  const prev = current[targetKey];
  const baseStep = prev.cursor + 1;

  for (let offset = 0; offset < 48; offset += 1) {
    const step = baseStep + offset;
    const artStyle = ART_IDS[step % ART_IDS.length] ?? "editorial-vector";
    const castStyle = CAST_IDS[(step * 5 + 1) % CAST_IDS.length] ?? "classic";
    const backdrop = BACKDROP_IDS[(step * 3 + 1) % BACKDROP_IDS.length] ?? "classic-studio";
    const isSameAsPrev =
      artStyle === prev.artStyle &&
      castStyle === prev.castStyle &&
      backdrop === prev.backdrop;
    if (
      !isSameAsPrev &&
      !usedArts.has(artStyle) &&
      !usedCasts.has(castStyle) &&
      !usedBackdrops.has(backdrop)
    ) {
      return {
        ...current,
        [targetKey]: { artStyle, castStyle, backdrop, cursor: step },
      };
    }
  }

  // Deterministic fallback picking first unused value on each axis
  const fallbackArt = ART_IDS.find((a) => !usedArts.has(a) && a !== prev.artStyle) ??
    ART_IDS.find((a) => !usedArts.has(a)) ??
    prev.artStyle;
  const fallbackCast = CAST_IDS.find((c) => !usedCasts.has(c) && c !== prev.castStyle) ??
    CAST_IDS.find((c) => !usedCasts.has(c)) ??
    prev.castStyle;
  const fallbackBackdrop = BACKDROP_IDS.find((b) => !usedBackdrops.has(b) && b !== prev.backdrop) ??
    BACKDROP_IDS.find((b) => !usedBackdrops.has(b)) ??
    prev.backdrop;

  return {
    ...current,
    [targetKey]: {
      artStyle: fallbackArt,
      castStyle: fallbackCast,
      backdrop: fallbackBackdrop,
      cursor: baseStep,
    },
  };
}

const HOME_ORB_SPEECH_IDLE: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.05,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "happy",
};

const HOME_ORB_SPEECH_ACTIVE: SpeechFrameSample = {
  viseme: "grin-laugh",
  energy: 0.34,
  headBobY: -1.4,
  headTiltDeg: 2.2,
  gestureAmount: 0.42,
  earBounceDeg: 2.5,
  eyebrowState: "happy",
};

const HOME_HOST_SPECS: ReadonlyArray<{
  key: CanonicalKuromateKey;
  id: string;
  name: string;
  initial: string;
  voiceId: string;
  accentColor: string;
  tintBg: string;
  glowShadow: string;
  waveDelay: string;
  shortPitch: string;
}> = Object.freeze([
  {
    key: "maya",
    id: "host_maya",
    name: "Maya",
    initial: "M",
    voiceId: "kuromate_maya_v1",
    accentColor: "#3B82F6",
    tintBg: "rgba(59, 130, 246, 0.16)",
    glowShadow: "0 10px 26px rgba(59, 130, 246, 0.32)",
    waveDelay: "0s",
    shortPitch: "turns tricky topics into clear stories",
  },
  {
    key: "leo",
    id: "host_leo",
    name: "Leo",
    initial: "L",
    voiceId: "kuromate_leo_v1",
    accentColor: "#F59E0B",
    tintBg: "rgba(245, 158, 11, 0.16)",
    glowShadow: "0 10px 26px rgba(245, 158, 11, 0.32)",
    waveDelay: "-1.15s",
    shortPitch: "asks the sharp questions you’re thinking",
  },
  {
    key: "sam",
    id: "host_sam",
    name: "Sam",
    initial: "S",
    voiceId: "kuromate_sam_v1",
    accentColor: "#10B981",
    tintBg: "rgba(16, 185, 129, 0.16)",
    glowShadow: "0 10px 26px rgba(16, 185, 129, 0.32)",
    waveDelay: "-2.3s",
    shortPitch: "pressure-tests every take & edge case",
  },
]);

const HOST_ORB_LOCK_MS = 5000;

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
 * WP-012.7 / WP-013C — mascot-led dark studio Home.
 *
 * Full-bleed dark broadcast studio with Kuro's procedural Plush 3D guide mascot (seamless
 * Living 2.5D SVG underneath with zero blank gap on return), intertwining wave-outline
 * interactive host squircles (desktop vertical column right beside Kuro + mobile 5s
 * transparent nav-bar peek), whole-hero scroll-safe pointer tracking via mutable refs,
 * automatic silent bubble rotation, and unconditional "Episodes from this session" CTA.
 */
export function HomeScreen({
  sessionCount,
  continueEntry,
  onCreateNew,
  onOpenEpisodes,
  onContinueListening,
}: HomeScreenProps) {
  const homeUid = useId().replace(/:/g, "");
  const [bubble, setBubble] = useState<BubbleState>(INITIAL_BUBBLE_STATE);
  const [finishMode, setFinishMode] = useState<KuroFinishMode>("plush");
  const [poofMessage, setPoofMessage] = useState<string | null>(null);
  const [hostCombos, setHostCombos] = useState<HomeHostComboMap>(INITIAL_HOME_HOST_COMBOS);
  const [hoveredHostKey, setHoveredHostKey] = useState<CanonicalKuromateKey | null>(null);
  const [activeTapHostKey, setActiveTapHostKey] = useState<CanonicalKuromateKey | null>(null);
  const [orbTickSec, setOrbTickSec] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [eyesOnly, setEyesOnly] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const fieldSurfaceRef = useRef<HTMLDivElement | null>(null);
  const dwellLayerRef = useRef<HTMLDivElement | null>(null);
  const poofTimerRef = useRef<number | null>(null);
  const hostOrbTimerRef = useRef<number | null>(null);
  const hostCombosRef = useRef<HomeHostComboMap>(INITIAL_HOME_HOST_COMBOS);
  const pointerFieldRef = useRef<HeroPointerChannel>({
    x: 0,
    y: 0,
    active: false,
    lastActivityMs: 0,
  });
  const tapSignalRef = useRef(0);

  useEffect(() => {
    hostCombosRef.current = hostCombos;
  }, [hostCombos]);

  // Gentle swaying animation clock only while a host squircle is hovered or tap-active
  const hasAnyActiveOrb = hoveredHostKey !== null || activeTapHostKey !== null;
  useEffect(() => {
    if (!hasAnyActiveOrb || prefersReducedMotion) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setOrbTickSec((prev) => Number((prev + 0.12).toFixed(2)));
    }, 120);
    return () => window.clearInterval(id);
  }, [hasAnyActiveOrb, prefersReducedMotion]);

  // User-triggered tap / click / Enter / Space advances the bubble and announces politely.
  const handleActivateMascot = useCallback(() => {
    const now = Date.now();
    tapSignalRef.current += 1;
    setActiveTapHostKey(null);
    setPoofMessage(null);
    if (poofTimerRef.current !== null) {
      window.clearTimeout(poofTimerRef.current);
      poofTimerRef.current = null;
    }
    if (hostOrbTimerRef.current !== null) {
      window.clearTimeout(hostOrbTimerRef.current);
      hostOrbTimerRef.current = null;
    }
    setBubble((prev) => {
      if (!canTapAdvance(prev.message, now)) return prev;
      return {
        message: nextMascotMessage(prev.message, now),
        timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS),
        announce: true,
      };
    });
  }, []);

  // Interactive host squircle tap/click: cycles a guaranteed-unique (Art x Cast x Backdrop)
  // combo, locks circular lens + mobile 5s nav-bar peek, and makes Kuro bounce & introduce the host!
  const handleCycleHostOrb = useCallback((spec: (typeof HOME_HOST_SPECS)[number]) => {
    const now = Date.now();
    const nextCombos = cycleUniqueHostCombo(hostCombosRef.current, spec.key);
    hostCombosRef.current = nextCombos;
    setHostCombos(nextCombos);
    setActiveTapHostKey(spec.key);
    tapSignalRef.current += 1;

    const picked = nextCombos[spec.key];
    const castLabel = CAST_LABEL_BY_ID[picked.castStyle] ?? picked.castStyle;
    const artLabel = ART_LABEL_BY_ID[picked.artStyle] ?? picked.artStyle;
    const backdropLabel = BACKDROP_LABEL_BY_ID[picked.backdrop] ?? picked.backdrop;

    setPoofMessage(
      `Meet ${spec.name} — ${castLabel} · ${artLabel} · ${backdropLabel}!`,
    );
    setBubble((prev) => ({
      ...prev,
      timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS + 2000),
      announce: false,
    }));

    if (poofTimerRef.current !== null) {
      window.clearTimeout(poofTimerRef.current);
    }
    poofTimerRef.current = window.setTimeout(() => {
      setPoofMessage(null);
      poofTimerRef.current = null;
    }, HOST_ORB_LOCK_MS);

    if (hostOrbTimerRef.current !== null) {
      window.clearTimeout(hostOrbTimerRef.current);
    }
    hostOrbTimerRef.current = window.setTimeout(() => {
      setActiveTapHostKey(null);
      hostOrbTimerRef.current = null;
    }, HOST_ORB_LOCK_MS);
  }, []);

  // 5-click *POOF!* toggles between Fluffy Plush and Studio finish with a polite speech-bubble toast.
  const handlePoofTransform = useCallback(() => {
    setActiveTapHostKey(null);
    if (hostOrbTimerRef.current !== null) {
      window.clearTimeout(hostOrbTimerRef.current);
      hostOrbTimerRef.current = null;
    }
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
      if (hostOrbTimerRef.current !== null) {
        window.clearTimeout(hostOrbTimerRef.current);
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
  const activeMobileSpec = activeTapHostKey
    ? HOME_HOST_SPECS.find((s) => s.key === activeTapHostKey) ?? null
    : null;
  const activeMobileIdx = activeMobileSpec
    ? HOME_HOST_SPECS.findIndex((s) => s.key === activeMobileSpec.key)
    : 0;
  const activeMobileCombo = activeMobileSpec ? hostCombos[activeMobileSpec.key] : null;
  const focusCropCenter = getFocusSeatCrop("center");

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
        className="kuro-hero-field relative z-10 mx-auto grid w-full max-w-[1180px] items-center gap-3 sm:gap-5 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.95fr)] lg:gap-4"
      >
        {/* Copy + actions (desktop: left; mobile: below mascot & squircles) */}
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

        {/* Mascot + Intertwining Wave-Outline Host Squircles (Desktop: vertical column right beside Kuro; Mobile: horizontal row below Kuro) */}
        <div className="order-1 flex min-w-0 flex-col items-center gap-2.5 md:flex-row md:items-center md:justify-center md:gap-4 lg:order-2">
          <div className="relative flex w-full max-w-[min(220px,26dvh)] flex-col items-center sm:max-w-[276px] md:max-w-[330px] lg:max-w-[min(410px,53dvh)] xl:max-w-[min(440px,56dvh)]">
            <SpeechBubble
              message={poofMessage ?? bubbleMessage}
              announce={Boolean(poofMessage) || bubble.announce}
              reducedMotion={prefersReducedMotion}
              tone="studio"
              className="kuro-speech-bubble mb-1.5"
            />
            <div className="w-full">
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

          {/* 3 Intertwining Translucent Wave-Outline Host Squircles */}
          <div
            role="group"
            aria-label="Preview Kuromates"
            data-kuro-host-squircles="true"
            className="relative flex flex-row items-center justify-center py-1 md:flex-col md:py-2"
          >
            {HOME_HOST_SPECS.map((spec, idx) => {
              const combo = hostCombos[spec.key];
              const isHovered = hoveredHostKey === spec.key;
              const isTapLocked = activeTapHostKey === spec.key;
              const isExpanded = isHovered || isTapLocked;
              const orbDefsUid = `${homeUid}-orb-${spec.key}`;
              const overlapClass =
                idx === 0
                  ? ""
                  : "-ml-2.5 md:ml-0 md:-mt-3";

              return (
                <button
                  key={spec.key}
                  type="button"
                  data-kuro-host-squircle={spec.key}
                  data-expanded={isExpanded ? "true" : "false"}
                  data-art-style={combo.artStyle}
                  data-cast-style={combo.castStyle}
                  data-backdrop={combo.backdrop}
                  aria-pressed={isTapLocked}
                  aria-label={`Preview ${spec.name} (${CAST_LABEL_BY_ID[combo.castStyle]} · ${ART_LABEL_BY_ID[combo.artStyle]} · ${BACKDROP_LABEL_BY_ID[combo.backdrop]})`}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== "touch") {
                      setHoveredHostKey(spec.key);
                    }
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType !== "touch") {
                      setHoveredHostKey((prev) => (prev === spec.key ? null : prev));
                    }
                  }}
                  onFocus={() => setHoveredHostKey(spec.key)}
                  onBlur={() =>
                    setHoveredHostKey((prev) => (prev === spec.key ? null : prev))
                  }
                  onClick={() => handleCycleHostOrb(spec)}
                  style={{
                    backgroundColor: isExpanded ? "rgba(22, 18, 15, 0.88)" : spec.tintBg,
                    boxShadow: isExpanded
                      ? spec.glowShadow
                      : "0 8px 20px rgba(0, 0, 0, 0.32)",
                  }}
                  className={`kuro-host-squircle-btn group relative flex h-[60px] w-[60px] shrink-0 cursor-pointer items-center justify-center overflow-hidden backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#FAF7F2] md:h-[74px] md:w-[74px] lg:h-[82px] lg:w-[82px] ${overlapClass} ${
                    isExpanded
                      ? "z-30 scale-[1.16] rounded-full md:-translate-y-1.5 md:translate-x-1"
                      : "z-10 rounded-[28%] hover:z-20"
                  }`}
                >
                  {/* Animated Looping Wave-Outline SVG Perimeter */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    className="pointer-events-none absolute inset-0 z-30 h-full w-full"
                  >
                    <rect
                      x="3.5"
                      y="3.5"
                      width="93"
                      height="93"
                      rx={isExpanded ? 46.5 : 27}
                      fill="none"
                      stroke={spec.accentColor}
                      strokeOpacity={isExpanded ? 0.55 : 0.34}
                      strokeWidth="2.5"
                    />
                    <rect
                      x="3.5"
                      y="3.5"
                      width="93"
                      height="93"
                      rx={isExpanded ? 46.5 : 27}
                      fill="none"
                      stroke={spec.accentColor}
                      strokeWidth={isExpanded ? 4.2 : 3.4}
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray="24 76"
                      style={{ animationDelay: spec.waveDelay }}
                      className={prefersReducedMotion ? undefined : "kuro-squircle-wave-stroke"}
                    />
                  </svg>

                  {/* Resting Translucent Center Glyph (stays visible in glowing circle on mobile; fades out on desktop as lens reveals host) */}
                  <span
                    aria-hidden="true"
                    className={`relative z-10 flex flex-col items-center justify-center transition-opacity duration-200 ${
                      isExpanded ? "opacity-100 md:opacity-0" : "opacity-100"
                    }`}
                  >
                    <span
                      className="font-display text-sm font-extrabold tracking-tight md:text-base"
                      style={{ color: spec.accentColor }}
                    >
                      {spec.initial}
                    </span>
                    <span className="mt-0.5 text-[9px] font-semibold tracking-wider text-[#FAF7F2]/75 uppercase">
                      {spec.name}
                    </span>
                  </span>

                  {/* Desktop Circular Lens Interior: Matching Studio Backdrop + Swaying Live Kuromate */}
                  <div
                    aria-hidden="true"
                    data-kuro-host-orb-lens={spec.key}
                    className={`pointer-events-none absolute inset-0 z-20 hidden overflow-hidden rounded-full transition-opacity duration-250 md:block ${
                      isExpanded ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    {isExpanded ? (
                      <>
                        <div className="absolute inset-0">
                          <StudioPanoramicRoom
                            backdrop={combo.backdrop}
                            artStyle={combo.artStyle}
                            castStyle={combo.castStyle}
                            crop={focusCropCenter}
                            cameraMode="focus"
                            defsUid={orbDefsUid}
                            reducedMotion={prefersReducedMotion}
                            disableTurbulence
                          />
                        </div>
                        <div
                          className={`absolute inset-x-0 -bottom-2 flex items-end justify-center ${
                            prefersReducedMotion ? "" : "kuro-host-orb-sway"
                          }`}
                        >
                          <div className="h-[88px] w-[72px] shrink-0">
                            <KuromateCharacterSvg
                              host={{
                                id: spec.id,
                                name: spec.name,
                                accentColor: spec.accentColor,
                                voiceId: spec.voiceId,
                              }}
                              hostIndex={idx}
                              castStyle={combo.castStyle}
                              artStyle={combo.artStyle}
                              speech={isTapLocked ? HOME_ORB_SPEECH_ACTIVE : HOME_ORB_SPEECH_IDLE}
                              isSpeaking={isTapLocked}
                              lookDirection="center"
                              elapsedSec={prefersReducedMotion ? 0 : orbTickSec}
                              defsUid={orbDefsUid}
                              reducedMotion={prefersReducedMotion}
                              disableTurbulence
                            />
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Nav-Bar Peek (< 768px): Transparent Kuromate bust rising cleanly behind z-30 bottom nav for 5s (NO backdrop, pointer-events-none!) */}
      {activeMobileSpec && activeMobileCombo ? (
        <div
          key={`mobile-peek-${activeMobileSpec.key}-${activeMobileCombo.cursor}`}
          aria-hidden="true"
          data-kuro-mobile-host-peek={activeMobileSpec.key}
          data-art-style={activeMobileCombo.artStyle}
          data-cast-style={activeMobileCombo.castStyle}
          className="kuro-mobile-host-peek pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+2.6rem)] z-20 flex justify-center md:hidden"
        >
          <div
            className={`h-[132px] w-[108px] drop-shadow-[0_14px_26px_rgba(0,0,0,0.62)] ${
              prefersReducedMotion ? "" : "kuro-host-orb-sway"
            }`}
          >
            <KuromateCharacterSvg
              host={{
                id: activeMobileSpec.id,
                name: activeMobileSpec.name,
                accentColor: activeMobileSpec.accentColor,
                voiceId: activeMobileSpec.voiceId,
              }}
              hostIndex={activeMobileIdx}
              castStyle={activeMobileCombo.castStyle}
              artStyle={activeMobileCombo.artStyle}
              speech={HOME_ORB_SPEECH_ACTIVE}
              isSpeaking
              lookDirection="center"
              elapsedSec={prefersReducedMotion ? 0 : orbTickSec}
              defsUid={`${homeUid}-mobpeek`}
              reducedMotion={prefersReducedMotion}
              disableTurbulence
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
