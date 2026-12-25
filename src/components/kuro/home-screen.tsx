"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RefreshCw } from "lucide-react";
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
  createMascotMessageState,
  createMascotTimerState,
  getCurrentMascotMessage,
  nextMascotMessage,
  resetMascotTimer,
  MASCOT_ROTATION_INTERVAL_MS,
  MASCOT_SPAM_CLICK_MESSAGES,
  type MascotMessageState,
  type MascotTimerState,
} from "@/lib/experience/mascot-messages";

export interface HomeScreenProps {
  isActive?: boolean;
  sessionCount: number;
  continueEntry: SessionEpisodeRecord | null;
  mobileIslandSlotNode?: HTMLDivElement | null;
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

export type PixarKMood = "stand-up" | "stretch" | "peek" | "roll" | "shiver-yawn";

export const PIXAR_K_MOODS: readonly PixarKMood[] = Object.freeze([
  "stand-up",
  "stretch",
  "peek",
  "roll",
  "shiver-yawn",
] as const);

const PIXAR_K_MOOD_DURATIONS_MS: Readonly<Record<PixarKMood, number>> = Object.freeze({
  "stand-up": 1480,
  stretch: 1320,
  peek: 1520,
  roll: 1380,
  "shiver-yawn": 1420,
});

/**
 * Picks a randomized idle mood for the floor-resting Pixar "K" Easter egg, guaranteeing
 * consecutive triggers never repeat the immediately preceding mood.
 */
export function pickNextPixarKMood(lastMood: PixarKMood | null): PixarKMood {
  const candidates = PIXAR_K_MOODS.filter((mood) => mood !== lastMood);
  return candidates[Math.floor(Math.random() * candidates.length)] ?? "stand-up";
}

export const MISSING_KURO_MESSAGES: readonly string[] = Object.freeze([
  "Where did Kuro go?",
  "He was literally right here a second ago…",
  "Did someone leave the studio door open?",
  "Check behind the soundboard!",
  "Kuro stepped out for a quick break.",
]);

export const HOME_HOST_INTROS: Record<CanonicalKuromateKey, string> = Object.freeze({
  maya: "This is Maya! She turns dense notes into stories that click.",
  leo: "This is Leo! He asks the exact question you were thinking.",
  sam: "This is Sam! Always pressure-testing every take.",
});

export const HOME_HOST_DESCRIPTIONS: Record<
  CanonicalKuromateKey,
  readonly [string, string, string, string]
> = Object.freeze({
  maya: Object.freeze([
    "Maya turns dense notes into stories that click.",
    "Maya connects the big picture before diving deep.",
    "Maya loves clean analogies for tricky ideas.",
    "Maya keeps every episode flowing smoothly.",
  ] as const),
  leo: Object.freeze([
    "Leo asks the exact question you were thinking.",
    "Leo slows things down when a concept gets wild.",
    "Leo brings curiosity and sharp follow-ups.",
    "Leo tests big ideas with everyday examples.",
  ] as const),
  sam: Object.freeze([
    "Sam pressure-tests every take and edge case.",
    "Sam spots the hidden catch others walk right past.",
    "Sam loves a friendly debate that sharpens ideas.",
    "Sam keeps the trio honest with real-world nuance.",
  ] as const),
});

/**
 * Picks a randomized personality description for a Kuromate, guaranteeing consecutive
 * hovers or clicks never repeat the immediately preceding line.
 */
export function pickNextHostDescription(
  key: CanonicalKuromateKey,
  lastIndex: number | null,
): { text: string; index: number } {
  const pool = HOME_HOST_DESCRIPTIONS[key];
  const candidates = [0, 1, 2, 3].filter((idx) => idx !== lastIndex);
  const chosenIndex =
    candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  return {
    text: pool[chosenIndex] ?? pool[0],
    index: chosenIndex,
  };
}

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
  voiceId: string;
  accentColor: string;
  discFill: string;
  discGlow: string;
  activeShadow: string;
  driftClass: string;
}> = Object.freeze([
  {
    key: "maya",
    id: "host_maya",
    name: "Maya",
    voiceId: "kuromate_maya_v1",
    accentColor: "#3B82F6",
    discFill: "radial-gradient(circle at 34% 30%, rgba(147, 197, 253, 0.72), rgba(59, 130, 246, 0.44) 62%, rgba(29, 78, 216, 0.28) 100%)",
    discGlow: "0 0 26px rgba(59, 130, 246, 0.34), inset 0 1px 10px rgba(191, 219, 254, 0.32)",
    activeShadow: "0 14px 34px rgba(59, 130, 246, 0.45), 0 0 0 1.5px rgba(147, 197, 253, 0.42)",
    driftClass: "kuro-venn-drift-0",
  },
  {
    key: "leo",
    id: "host_leo",
    name: "Leo",
    voiceId: "kuromate_leo_v1",
    accentColor: "#F59E0B",
    discFill: "radial-gradient(circle at 34% 30%, rgba(253, 230, 138, 0.72), rgba(245, 158, 11, 0.44) 62%, rgba(180, 83, 9, 0.28) 100%)",
    discGlow: "0 0 26px rgba(245, 158, 11, 0.34), inset 0 1px 10px rgba(254, 243, 199, 0.32)",
    activeShadow: "0 14px 34px rgba(245, 158, 11, 0.45), 0 0 0 1.5px rgba(253, 230, 138, 0.42)",
    driftClass: "kuro-venn-drift-1",
  },
  {
    key: "sam",
    id: "host_sam",
    name: "Sam",
    voiceId: "kuromate_sam_v1",
    accentColor: "#10B981",
    discFill: "radial-gradient(circle at 34% 30%, rgba(167, 243, 208, 0.72), rgba(16, 185, 129, 0.44) 62%, rgba(4, 120, 87, 0.28) 100%)",
    discGlow: "0 0 26px rgba(16, 185, 129, 0.34), inset 0 1px 10px rgba(209, 250, 229, 0.32)",
    activeShadow: "0 14px 34px rgba(16, 185, 129, 0.45), 0 0 0 1.5px rgba(167, 243, 208, 0.42)",
    driftClass: "kuro-venn-drift-2",
  },
]);

const HOST_ORB_LOCK_MS = 5000;
const HOST_HOVER_REVERT_DELAY_MS = 1050;
const PIXAR_K_PROXIMITY_RADIUS_PX = 120;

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
 * Living 2.5D SVG underneath with zero blank gap on return), playful Pixar-lamp tilted "K"
 * Easter egg morphing into "Meet the Kuromates" + 3 borderless floating intertwining Venn
 * color circles (desktop hover push + 1050ms delayed revert + mobile 5s transparent nav-bar
 * peek), whole-hero scroll-safe pointer tracking via mutable refs, automatic silent bubble
 * rotation, and unconditional "Episodes from this session" CTA.
 */
export function HomeScreen({
  isActive = true,
  sessionCount,
  continueEntry,
  mobileIslandSlotNode = null,
  onCreateNew,
  onOpenEpisodes,
  onContinueListening,
}: HomeScreenProps) {
  const homeUid = useId().replace(/:/g, "");
  const [bubble, setBubble] = useState<BubbleState>(INITIAL_BUBBLE_STATE);
  const [finishMode, setFinishMode] = useState<KuroFinishMode>("plush");
  const [poofMessage, setPoofMessage] = useState<string | null>(null);
  const [kuromatesRevealed, setKuromatesRevealed] = useState(false);
  const [activeKMood, setActiveKMood] = useState<PixarKMood | null>(null);
  const [isPixarKHovered, setIsPixarKHovered] = useState(false);
  const [activeRenderer, setActiveRenderer] = useState<"three" | "svg" | null>(null);
  const [missingMsgIndex, setMissingMsgIndex] = useState(0);
  const [kuroRetrySignal, setKuroRetrySignal] = useState(0);
  const [hostCombos, setHostCombos] = useState<HomeHostComboMap>(INITIAL_HOME_HOST_COMBOS);
  const [hoveredHostKey, setHoveredHostKey] = useState<CanonicalKuromateKey | null>(null);
  const [activeTapHostKey, setActiveTapHostKey] = useState<CanonicalKuromateKey | null>(null);
  const [orbPopCounts, setOrbPopCounts] = useState<Record<CanonicalKuromateKey, number>>({
    maya: 0,
    leo: 0,
    sam: 0,
  });
  const [orbTickSec, setOrbTickSec] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [eyesOnly, setEyesOnly] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const fieldSurfaceRef = useRef<HTMLDivElement | null>(null);
  const dwellLayerRef = useRef<HTMLDivElement | null>(null);
  const pixarKRef = useRef<HTMLDivElement | null>(null);
  const poofTimerRef = useRef<number | null>(null);
  const hostOrbTimerRef = useRef<number | null>(null);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const pixarHopTimeoutRef = useRef<number | null>(null);
  const pixarHopEndRef = useRef<number | null>(null);
  const lastKMoodRef = useRef<PixarKMood | null>(null);
  const hostCombosRef = useRef<HomeHostComboMap>(INITIAL_HOME_HOST_COMBOS);
  const lastPointerTypeRef = useRef<string>("mouse");
  const introducedHostsRef = useRef<Record<CanonicalKuromateKey, boolean>>({
    maya: false,
    leo: false,
    sam: false,
  });
  const revertedSinceHoverRef = useRef<Record<CanonicalKuromateKey, boolean>>({
    maya: false,
    leo: false,
    sam: false,
  });
  const lastDescIdxRef = useRef<Record<CanonicalKuromateKey, number | null>>({
    maya: null,
    leo: null,
    sam: null,
  });
  const pointerFieldRef = useRef<HeroPointerChannel>({
    x: 0,
    y: 0,
    active: false,
    lastActivityMs: 0,
  });
  const tapSignalRef = useRef(0);
  const recentKuroTapTimesRef = useRef<number[]>([]);
  const spamClickIdxRef = useRef(0);

  useEffect(() => {
    hostCombosRef.current = hostCombos;
  }, [hostCombos]);

  // Randomized 5-mood idle pool for the resting "K" (stand-up, stretch, peek, roll, shiver-yawn),
  // non-repeating every 4.4s-7.2s and cancelled immediately on hover, focus, or reveal.
  useEffect(() => {
    if (!isActive || kuromatesRevealed || isPixarKHovered || prefersReducedMotion || !motionEnabled) return;
    let cancelled = false;

    const scheduleNextMood = () => {
      if (cancelled) return;
      const delayMs = 4400 + Math.round(Math.random() * 2800);
      pixarHopTimeoutRef.current = window.setTimeout(() => {
        if (cancelled) return;
        if (!document.hidden) {
          const nextMood = pickNextPixarKMood(lastKMoodRef.current);
          lastKMoodRef.current = nextMood;
          setActiveKMood(nextMood);
          pixarHopEndRef.current = window.setTimeout(() => {
            setActiveKMood(null);
            pixarHopEndRef.current = null;
          }, PIXAR_K_MOOD_DURATIONS_MS[nextMood]);
        }
        scheduleNextMood();
      }, delayMs);
    };

    scheduleNextMood();

    return () => {
      cancelled = true;
      if (pixarHopTimeoutRef.current !== null) {
        window.clearTimeout(pixarHopTimeoutRef.current);
        pixarHopTimeoutRef.current = null;
      }
      if (pixarHopEndRef.current !== null) {
        window.clearTimeout(pixarHopEndRef.current);
        pixarHopEndRef.current = null;
      }
      setActiveKMood(null);
    };
  }, [isActive, kuromatesRevealed, isPixarKHovered, prefersReducedMotion, motionEnabled]);

  // Magnetic pet-like proximity pull (~120px) on the unopened "K" via native pointermove + rAF (0 React re-renders!)
  useEffect(() => {
    const el = pixarKRef.current;
    if (!el || !isActive || kuromatesRevealed || prefersReducedMotion || !motionEnabled) {
      if (el) {
        el.style.setProperty("--kuro-k-pull-x", "0px");
        el.style.setProperty("--kuro-k-pull-y", "0px");
        el.style.setProperty("--kuro-k-tilt", "0deg");
        el.style.setProperty("--kuro-k-near", "0");
      }
      return;
    }
    if (!window.matchMedia("(pointer: fine)").matches) return;

    let rafId = 0;
    let latestX = -9999;
    let latestY = -9999;

    const applyPull = () => {
      rafId = 0;
      const node = pixarKRef.current;
      if (!node || document.hidden) return;
      const rect = node.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = latestX - cx;
      const dy = latestY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < PIXAR_K_PROXIMITY_RADIUS_PX && dist > 0.5) {
        const proximity = Math.pow(1 - dist / PIXAR_K_PROXIMITY_RADIUS_PX, 1.35);
        const pullX = (dx / dist) * 8.5 * proximity;
        const pullY = (dy / dist) * 7.0 * proximity;
        const tiltDeg = Math.max(-9, Math.min(9, (dx / PIXAR_K_PROXIMITY_RADIUS_PX) * 11 * proximity));
        node.style.setProperty("--kuro-k-pull-x", `${pullX.toFixed(2)}px`);
        node.style.setProperty("--kuro-k-pull-y", `${pullY.toFixed(2)}px`);
        node.style.setProperty("--kuro-k-tilt", `${tiltDeg.toFixed(2)}deg`);
        node.style.setProperty("--kuro-k-near", proximity.toFixed(3));
      } else {
        node.style.setProperty("--kuro-k-pull-x", "0px");
        node.style.setProperty("--kuro-k-pull-y", "0px");
        node.style.setProperty("--kuro-k-tilt", "0deg");
        node.style.setProperty("--kuro-k-near", "0");
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      latestX = event.clientX;
      latestY = event.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyPull);
      }
    };

    const resetPull = () => {
      latestX = -9999;
      latestY = -9999;
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyPull);
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("blur", resetPull);
    document.addEventListener("mouseleave", resetPull);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("blur", resetPull);
      document.removeEventListener("mouseleave", resetPull);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isActive, kuromatesRevealed, prefersReducedMotion, motionEnabled]);

  // Gentle swaying animation clock only while a Venn host circle is hovered or tap-active
  const hasAnyActiveOrb = isActive && (hoveredHostKey !== null || activeTapHostKey !== null);
  useEffect(() => {
    if (!hasAnyActiveOrb || prefersReducedMotion) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setOrbTickSec((prev) => Number((prev + 0.12).toFixed(2)));
    }, 120);
    return () => window.clearInterval(id);
  }, [hasAnyActiveOrb, prefersReducedMotion]);

  // User-triggered tap / click / Enter / Space immediately advances the bubble (and fires
  // funny reactions when clicked 4+ times rapidly within 4.5s).
  const handleActivateMascot = useCallback(() => {
    const now = Date.now();
    tapSignalRef.current += 1;
    setActiveTapHostKey(null);
    if (poofTimerRef.current !== null) {
      window.clearTimeout(poofTimerRef.current);
      poofTimerRef.current = null;
    }
    if (hostOrbTimerRef.current !== null) {
      window.clearTimeout(hostOrbTimerRef.current);
      hostOrbTimerRef.current = null;
    }
    if (activeRenderer === "svg") {
      setPoofMessage(null);
      setMissingMsgIndex((prev) => (prev + 1) % MISSING_KURO_MESSAGES.length);
      return;
    }
    const recent = recentKuroTapTimesRef.current.filter((t) => now - t <= 4500);
    recent.push(now);
    recentKuroTapTimesRef.current = recent;

    if (recent.length >= 4) {
      const funnyLine =
        MASCOT_SPAM_CLICK_MESSAGES[
          spamClickIdxRef.current % MASCOT_SPAM_CLICK_MESSAGES.length
        ] ?? MASCOT_SPAM_CLICK_MESSAGES[0];
      spamClickIdxRef.current += 1;
      setPoofMessage(funnyLine);
      poofTimerRef.current = window.setTimeout(() => {
        setPoofMessage(null);
        poofTimerRef.current = null;
      }, 3200);
      setBubble((prev) => ({
        ...prev,
        timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS),
        announce: true,
      }));
      return;
    }

    setPoofMessage(null);
    setBubble((prev) => ({
      message: nextMascotMessage(prev.message, now),
      timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS),
      announce: true,
    }));
  }, [activeRenderer]);

  // Reveal the 3 borderless floating Venn circles when the user discovers & clicks the floor-resting "K"
  const handleRevealKuromates = useCallback(() => {
    setKuromatesRevealed(true);
    setActiveKMood(null);
    setIsPixarKHovered(false);
    tapSignalRef.current += 1;
    setPoofMessage("Meet the Kuromates — hover or tap a color orb!");
    if (poofTimerRef.current !== null) {
      window.clearTimeout(poofTimerRef.current);
    }
    poofTimerRef.current = window.setTimeout(() => {
      setPoofMessage(null);
      poofTimerRef.current = null;
    }, 3400);
  }, []);

  const pickHostBubbleLine = useCallback((key: CanonicalKuromateKey): string => {
    if (!introducedHostsRef.current[key]) {
      introducedHostsRef.current[key] = true;
      return HOME_HOST_INTROS[key];
    }
    const pickedDesc = pickNextHostDescription(key, lastDescIdxRef.current[key]);
    lastDescIdxRef.current[key] = pickedDesc.index;
    return pickedDesc.text;
  }, []);

  const handleDizzyBubble = useCallback(() => {
    setActiveTapHostKey(null);
    setPoofMessage("Whoa—getting dizzy!");
    if (poofTimerRef.current !== null) {
      window.clearTimeout(poofTimerRef.current);
    }
    poofTimerRef.current = window.setTimeout(() => {
      setPoofMessage(null);
      poofTimerRef.current = null;
    }, 2600);
  }, []);

  // Desktop hover enter on a Venn circle: cancels delayed revert, auto-cycles fresh combo after revert,
  // expands the hovered orb, pushes the other 2 circles outward, and picks the intro or a fresh personality line.
  const handleHoverEnterHost = useCallback((spec: (typeof HOME_HOST_SPECS)[number]) => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    if (poofTimerRef.current !== null) {
      window.clearTimeout(poofTimerRef.current);
      poofTimerRef.current = null;
    }

    if (revertedSinceHoverRef.current[spec.key]) {
      revertedSinceHoverRef.current[spec.key] = false;
      const nextCombos = cycleUniqueHostCombo(hostCombosRef.current, spec.key);
      hostCombosRef.current = nextCombos;
      setHostCombos(nextCombos);
    }

    setHoveredHostKey(spec.key);
    setPoofMessage(pickHostBubbleLine(spec.key));
  }, [pickHostBubbleLine]);

  // Desktop hover leave: delays revert by ~1050ms (cancelled if re-entered), then marks orb ready to auto-cycle next hover.
  const handleHoverLeaveHost = useCallback((specKey: CanonicalKuromateKey) => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
    }
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      hoverLeaveTimerRef.current = null;
      revertedSinceHoverRef.current[specKey] = true;
      setHoveredHostKey((prev) => (prev === specKey ? null : prev));
      setPoofMessage(null);
    }, HOST_HOVER_REVERT_DELAY_MS);
  }, []);

  // Click / Tap on a Venn circle:
  // - Desktop: cycles a fresh unique (Art x Cast x Backdrop) combo & randomized description calmly (no Kuro tap spasm, no hover-out pin).
  // - Mobile / Touch (< 768px): cycles combo + raises transparent Kuromate bust behind z-30 bottom nav for 5s.
  const handleCycleHostOrb = useCallback((spec: (typeof HOME_HOST_SPECS)[number]) => {
    const now = Date.now();
    const isTouchOrMobile =
      lastPointerTypeRef.current === "touch" ||
      (typeof window !== "undefined" && window.innerWidth < 768);

    const nextCombos = cycleUniqueHostCombo(hostCombosRef.current, spec.key);
    hostCombosRef.current = nextCombos;
    setHostCombos(nextCombos);
    revertedSinceHoverRef.current[spec.key] = false;
    setOrbPopCounts((prev) => ({ ...prev, [spec.key]: prev[spec.key] + 1 }));

    setPoofMessage(pickHostBubbleLine(spec.key));
    setBubble((prev) => ({
      ...prev,
      timer: resetMascotTimer(prev.timer, now, MASCOT_ROTATION_INTERVAL_MS + 2000),
      announce: false,
    }));

    if (isTouchOrMobile) {
      setActiveTapHostKey(spec.key);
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
    } else {
      // Keep hovered state active while cursor remains over the circle, but never lock it open after leave!
      if (hoverLeaveTimerRef.current !== null) {
        window.clearTimeout(hoverLeaveTimerRef.current);
        hoverLeaveTimerRef.current = null;
      }
      setHoveredHostKey(spec.key);
    }
  }, [pickHostBubbleLine]);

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
      if (hoverLeaveTimerRef.current !== null) {
        window.clearTimeout(hoverLeaveTimerRef.current);
      }
      if (pixarHopTimeoutRef.current !== null) {
        window.clearTimeout(pixarHopTimeoutRef.current);
      }
      if (pixarHopEndRef.current !== null) {
        window.clearTimeout(pixarHopEndRef.current);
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
    if (!hero || !surface || !isActive) return;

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
  }, [isActive, motionEnabled, eyesOnly, prefersReducedMotion]);

  // Automatic silent speech-bubble rotation; starts on mount when visible, pauses when hidden.
  useEffect(() => {
    if (!isActive) return;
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
  }, [isActive]);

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
      className="kuro-hero relative flex min-h-[calc(100dvh-3.625rem)] flex-col justify-start overflow-hidden bg-[var(--kuro-studio-bg)] px-4 pt-5 pb-[5.25rem] text-[var(--kuro-studio-ink)] sm:justify-center sm:px-8 sm:pt-6 md:pb-6 lg:h-[calc(100dvh-3.625rem)] lg:max-h-[calc(100dvh-3.625rem)] lg:px-10 lg:py-6"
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
        className="kuro-hero-field relative z-10 mx-auto grid w-full max-w-[1180px] items-center gap-1.5 sm:gap-5 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.95fr)] lg:gap-4"
      >
        {/* Copy + actions (desktop: left; tablet/square/mobile: centered below mascot) */}
        <div className="order-2 flex min-w-0 flex-col items-center text-center lg:order-1 lg:items-start lg:pr-1 lg:text-left">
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

          <div className="mx-auto mt-3 flex w-full max-w-[460px] flex-col gap-2.5 sm:mt-7 sm:inline-flex sm:w-fit sm:max-w-full sm:flex-col sm:gap-3.5 lg:mx-0">
            <div
              data-kuro-home-cta-row="true"
              className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 lg:flex-nowrap"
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
                className="kuro-interactive hidden min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--kuro-studio-border)] bg-transparent px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] hover:bg-[var(--kuro-studio-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:inline-flex sm:min-h-12 sm:py-3"
              >
                Your Kuro Episodes
                <span className="font-mono-kuro rounded-full bg-[var(--kuro-studio-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--kuro-studio-muted)]">
                  {sessionCount}
                </span>
              </button>
            </div>

            {continueEntry ? (
              <button
                type="button"
                data-kuro-home-continue-cta="true"
                onClick={() => onContinueListening(continueEntry.entryId)}
                className="kuro-interactive flex w-full overflow-hidden items-center justify-between gap-3 rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]/60 px-5 py-2.5 text-left hover:border-[var(--kuro-studio-border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:py-3"
              >
                <span className="min-w-0 flex-1">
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
        </div>

        {/* Mascot + Pixar-Lamp "K" Easter Egg -> "Meet the Kuromates" Borderless Venn Circles */}
        <div className="order-1 flex min-w-0 flex-col items-center gap-3 pt-4 sm:flex-row sm:items-center sm:justify-center sm:gap-2 sm:pt-0 md:gap-1 lg:order-2 lg:pl-12 xl:pl-16">
          <div
            data-kuro-mascot-column="true"
            className={`relative flex shrink-0 flex-col items-center transition-[width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:-my-8 sm:w-[306px] sm:pt-[4.75rem] md:w-[366px] lg:-my-12 lg:w-[min(520px,70dvh)] xl:w-[min(568px,74dvh)] ${
              kuromatesRevealed
                ? "-my-6 w-[min(254px,31dvh)] pt-[7.5rem]"
                : "-my-8 w-[min(324px,42dvh)] pt-[3.25rem]"
            }`}
          >
            <div className="relative aspect-square w-full">
              <div
                data-kuro-bubble-anchor="true"
                className={`pointer-events-none absolute left-1/2 z-20 mb-2 flex w-[min(90vw,23rem)] -translate-x-1/2 items-center justify-center transition-[bottom] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:bottom-[calc(100%-2.25rem)] md:bottom-[calc(100%-2.75rem)] lg:bottom-[calc(100%-5.0rem)] xl:bottom-[calc(100%-5.35rem)] ${
                  kuromatesRevealed
                    ? "bottom-[calc(100%-1.8rem)]"
                    : "bottom-[calc(100%-2.6rem)]"
                }`}
              >
                <div className="relative inline-flex w-fit items-center">
                  <SpeechBubble
                    message={
                      poofMessage ??
                      (activeRenderer === "svg"
                        ? MISSING_KURO_MESSAGES[missingMsgIndex] ?? "Where did Kuro go?"
                        : bubbleMessage)
                    }
                    announce={Boolean(poofMessage) || bubble.announce}
                    reducedMotion={prefersReducedMotion}
                    tone="studio"
                    className={`kuro-speech-bubble pointer-events-auto !mx-0 ${
                      activeRenderer === "svg" ? "!max-w-[min(calc(100vw-6.5rem),19rem)]" : ""
                    }`}
                  />
                  {activeRenderer === "svg" ? (
                    <button
                      type="button"
                      data-kuro-restore-3d="true"
                      aria-label="Bring 3D Kuro back"
                      onClick={() => setKuroRetrySignal((n) => n + 1)}
                      className="kuro-interactive pointer-events-auto absolute top-1/2 left-full ml-1.5 inline-flex h-9 w-9 min-h-9 min-w-9 shrink-0 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#FAF7F2]/18 bg-[#1E1A17]/92 text-[#FAF7F2]/85 shadow-lg transition-colors hover:border-[#38E8FF]/60 hover:text-[#38E8FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38E8FF]"
                    >
                      <RefreshCw aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />
                    </button>
                  ) : null}
                </div>
              </div>
              <KuroMascot
                state={bubble.message.state}
                finishMode={finishMode}
                motionEnabled={motionEnabled}
                enable3D
                isActive={isActive}
                isHomeRoute
                homeElasticDrag
                retrySignal={kuroRetrySignal}
                onDizzyTrigger={handleDizzyBubble}
                lowPower={!motionEnabled && eyesOnly}
                pointerFieldRef={pointerFieldRef}
                tapSignalRef={tapSignalRef}
                onActivate={handleActivateMascot}
                onPoofTransform={handlePoofTransform}
                onRendererStatus={(renderer) => setActiveRenderer(renderer)}
                activationLabel={KURO_MASCOT_COPY.activationLabel}
                className="w-full"
              />
            </div>
          </div>

          {/* Desktop/Square-PWA Smooth-Width Right Slot: slides Kuro sideways without resizing him when "K" opens */}
          <div
            data-kuro-easter-slot="true"
            data-revealed={kuromatesRevealed ? "true" : "false"}
            className={`kuro-easter-slot relative hidden shrink-0 items-center justify-center transition-[width] duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:flex ${
              kuromatesRevealed
                ? "sm:w-[208px] sm:self-center sm:pt-12"
                : "sm:mb-10 sm:-ml-6 sm:w-[64px] sm:self-end md:mb-12 lg:mb-[48px] xl:mb-[54px]"
            }`}
          >
            {!kuromatesRevealed ? (
              <div
                ref={pixarKRef}
                className="kuro-pixar-k-magnet relative flex shrink-0 items-center justify-center py-1"
              >
                <button
                  type="button"
                  data-kuro-pixar-k="true"
                  data-hovered={isPixarKHovered ? "true" : "false"}
                  data-kuro-k-mood={activeKMood ?? "idle"}
                  aria-label="Meet the Kuromates"
                  aria-expanded="false"
                  onPointerEnter={() => {
                    if (pixarHopEndRef.current !== null) {
                      window.clearTimeout(pixarHopEndRef.current);
                      pixarHopEndRef.current = null;
                    }
                    setActiveKMood(null);
                    setIsPixarKHovered(true);
                  }}
                  onPointerLeave={() => setIsPixarKHovered(false)}
                  onFocus={() => {
                    if (pixarHopEndRef.current !== null) {
                      window.clearTimeout(pixarHopEndRef.current);
                      pixarHopEndRef.current = null;
                    }
                    setActiveKMood(null);
                    setIsPixarKHovered(true);
                  }}
                  onBlur={() => setIsPixarKHovered(false)}
                  onClick={handleRevealKuromates}
                  className="kuro-pixar-k-btn group relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#FAF7F2]/80"
                >
                  {/* Faint mysterious warm internal glow (brightens smoothly on proximity / hover) */}
                  <span
                    aria-hidden="true"
                    className="kuro-pixar-k-glow pointer-events-none absolute inset-1 rounded-full"
                  />
                  {/* Outer wrapper: screen-space mood physics (stand-up/stretch/peek/roll/shiver-yawn) + hover micro-twitch */}
                  <span
                    aria-hidden="true"
                    className={`kuro-pixar-k-hop relative z-10 inline-flex items-center justify-center ${
                      isPixarKHovered && !prefersReducedMotion
                        ? "kuro-pixar-k-hop--twitch"
                        : !isPixarKHovered && activeKMood && !prefersReducedMotion
                          ? activeKMood === "stand-up"
                            ? "kuro-pixar-k-hop--idle"
                            : `kuro-pixar-k-hop--${activeKMood}`
                          : ""
                    }`}
                  >
                    {/* Inner glyph: spine-down resting -90deg -> upright 0deg on hover or stand-up, plus peek/roll rotations */}
                    <span
                      data-kuro-pixar-k-glyph="true"
                      className={`kuro-pixar-k-glyph inline-flex items-center justify-center ${
                        !isPixarKHovered && activeKMood && !prefersReducedMotion
                          ? activeKMood === "stand-up"
                            ? "kuro-pixar-k-glyph--idle"
                            : `kuro-pixar-k-glyph--${activeKMood}`
                          : ""
                      }`}
                    >
                      <svg
                        viewBox="0 0 56 64"
                        className="h-10 w-9 overflow-visible drop-shadow-[0_6px_14px_rgba(255,180,115,0.22)]"
                      >
                        <defs>
                          <linearGradient id={`${homeUid}-pixar-k-fill`} x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FFF7EB" stopOpacity="0.86" />
                            <stop offset="52%" stopColor="#F5D7B2" stopOpacity="0.72" />
                            <stop offset="100%" stopColor="#E69E73" stopOpacity="0.62" />
                          </linearGradient>
                        </defs>
                        {/* Sleek vertical stem + playful lamp-head upper arm + grounded kick leg */}
                        <path
                          d="M14 9C14 6.8 15.8 5 18 5H22.2C24.4 5 26.2 6.8 26.2 9V28.4L39.6 12.2C41.1 10.4 43.8 10.2 45.6 11.7L47.3 13.1C49 14.6 49.2 17.2 47.7 19L35.4 33.4L48.6 50.8C50.1 52.8 49.6 55.6 47.6 57.1L45.8 58.4C43.8 59.9 41 59.4 39.5 57.4L26.2 39.4V54.8C26.2 57 24.4 58.8 22.2 58.8H18C15.8 58.8 14 57 14 54.8V9Z"
                          fill={`url(#${homeUid}-pixar-k-fill)`}
                        />
                        {/* Subtle specular sheen edge */}
                        <path
                          d="M17.6 8.8V28.5M42.8 14.5L32.8 26.6"
                          stroke="#FFFDF9"
                          strokeOpacity="0.52"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </span>
                </button>
              </div>
            ) : (
              <div
                data-kuro-venn-cluster="true"
                className={`kuro-venn-reveal relative flex shrink-0 flex-col items-center gap-2 py-1 md:items-center ${
                  prefersReducedMotion ? "" : "kuro-venn-reveal--animate"
                }`}
              >
                <p
                  data-kuro-meet-label="true"
                  className="pointer-events-none select-none whitespace-nowrap text-[11px] font-semibold tracking-[0.14em] text-[#FAF7F2]/68 uppercase"
                >
                  Meet the Kuromates
                </p>

                <div
                  role="group"
                  aria-label="Meet the Kuromates"
                  className="relative flex flex-row items-center justify-center px-4 py-3"
                >
                  {(() => {
                    const activeKey = hoveredHostKey ?? activeTapHostKey;
                    const activeIdx = activeKey
                      ? HOME_HOST_SPECS.findIndex((s) => s.key === activeKey)
                      : -1;

                    return HOME_HOST_SPECS.map((spec, idx) => {
                      const combo = hostCombos[spec.key];
                      const isHovered = hoveredHostKey === spec.key;
                      const isTapLocked = activeTapHostKey === spec.key;
                      const isExpanded = isHovered || isTapLocked;
                      const orbDefsUid = `${homeUid}-orb-${spec.key}`;
                      const overlapClass = idx === 0 ? "" : "-ml-3.5 sm:-ml-4";

                      let pushPx = 0;
                      if (activeIdx !== -1 && activeIdx !== idx) {
                        pushPx = idx < activeIdx ? -20 : 20;
                      }

                      const transformValue = isExpanded
                        ? "translate3d(0px, -2px, 0) scale(1.38)"
                        : pushPx !== 0
                          ? `translate3d(${pushPx}px, 0px, 0) scale(0.95)`
                          : "translate3d(0px, 0px, 0) scale(1)";

                      return (
                        <div
                          key={spec.key}
                          className={`pointer-events-none relative shrink-0 ${overlapClass} ${
                            isExpanded ? "z-30" : "z-10"
                          } ${
                            !isExpanded && !prefersReducedMotion ? spec.driftClass : ""
                          }`}
                        >
                          <button
                            type="button"
                            data-kuro-venn-orb={spec.key}
                            data-expanded={isExpanded ? "true" : "false"}
                            data-art-style={combo.artStyle}
                            data-cast-style={combo.castStyle}
                            data-backdrop={combo.backdrop}
                            aria-pressed={isTapLocked}
                            aria-label={`Meet ${spec.name}`}
                          onPointerDown={(event) => {
                            lastPointerTypeRef.current = event.pointerType || "mouse";
                          }}
                          onPointerEnter={(event) => {
                            lastPointerTypeRef.current = event.pointerType || "mouse";
                            if (event.pointerType !== "touch") {
                              handleHoverEnterHost(spec);
                            }
                          }}
                          onPointerLeave={(event) => {
                            if (event.pointerType !== "touch") {
                              handleHoverLeaveHost(spec.key);
                            }
                          }}
                          onFocus={() => {
                            if (hoveredHostKey !== spec.key) {
                              handleHoverEnterHost(spec);
                            }
                          }}
                          onBlur={() => handleHoverLeaveHost(spec.key)}
                          onClick={() => handleCycleHostOrb(spec)}
                          style={{
                            transform: transformValue,
                            background: isExpanded ? "rgba(20, 17, 15, 0.94)" : spec.discFill,
                            boxShadow: isExpanded ? spec.activeShadow : spec.discGlow,
                            ["--kuro-orb-accent" as string]: spec.accentColor,
                          }}
                          className="kuro-venn-circle-btn pointer-events-auto relative flex h-[56px] w-[56px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-0 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#FAF7F2] sm:h-[62px] sm:w-[62px] md:h-[66px] md:w-[66px]"
                        >
                          {orbPopCounts[spec.key] > 0 && !prefersReducedMotion ? (
                            <span
                              key={`pop-${spec.key}-${orbPopCounts[spec.key]}`}
                              aria-hidden="true"
                              className="kuro-venn-click-pop pointer-events-none absolute inset-0 z-30 rounded-full"
                            />
                          ) : null}
                          {/* Active Lens Interior: Matching Studio Backdrop + Swaying Live Kuromate + Subtle Name */}
                          <div
                            aria-hidden="true"
                            data-kuro-host-orb-lens={spec.key}
                            className={`kuro-venn-lens pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-full ${
                              isExpanded ? "opacity-100 scale-100" : "opacity-0 scale-95"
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
                                <div className="kuro-venn-host-rise absolute inset-x-0 -bottom-2 flex items-end justify-center">
                                  <div
                                    className={`h-[74px] w-[60px] shrink-0 md:h-[78px] md:w-[64px] ${
                                      prefersReducedMotion ? "" : "kuro-host-orb-sway"
                                    }`}
                                  >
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
                                      speech={HOME_ORB_SPEECH_ACTIVE}
                                      isSpeaking
                                      lookDirection="center"
                                      elapsedSec={prefersReducedMotion ? 0 : orbTickSec}
                                      defsUid={orbDefsUid}
                                      reducedMotion={prefersReducedMotion}
                                      disableTurbulence
                                    />
                                  </div>
                                </div>
                                <span
                                  data-kuro-venn-name={spec.key}
                                  className="absolute inset-x-0 bottom-0.5 z-30 text-center font-display text-[8.5px] font-extrabold tracking-wide text-[#FAF7F2] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                                >
                                  {spec.name}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </button>
                      </div>
                    );
                  });
                })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Top Sticky Bar Easter Egg (< 640px): small K peeking from behind bottom edge of top bar -> overlay row of 3 name-only circles */}
      {isActive && mobileIslandSlotNode
        ? createPortal(
            !kuromatesRevealed ? (
              <button
                type="button"
                data-kuro-mobile-island-k="true"
                data-kuro-k-mood={activeKMood ?? "idle"}
                aria-label="Meet the Kuromates"
                aria-expanded="false"
                onClick={handleRevealKuromates}
                className="kuro-mobile-island-k-btn pointer-events-auto relative flex h-11 w-11 cursor-pointer items-start justify-center overflow-visible rounded-full border-0 bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2]/80"
              >
                <span
                  aria-hidden="true"
                  className={`kuro-mobile-island-k-peek inline-flex -mt-3 items-center justify-center ${
                    activeKMood && !prefersReducedMotion ? "kuro-mobile-island-k-peek--active" : ""
                  }`}
                >
                  <svg
                    viewBox="0 0 56 64"
                    className="h-7 w-6 overflow-visible drop-shadow-[0_4px_10px_rgba(255,180,115,0.34)]"
                  >
                    <defs>
                      <linearGradient id={`${homeUid}-mob-k-fill`} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FFF7EB" stopOpacity="0.9" />
                        <stop offset="52%" stopColor="#F5D7B2" stopOpacity="0.78" />
                        <stop offset="100%" stopColor="#E69E73" stopOpacity="0.68" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M14 9C14 6.8 15.8 5 18 5H22.2C24.4 5 26.2 6.8 26.2 9V28.4L39.6 12.2C41.1 10.4 43.8 10.2 45.6 11.7L47.3 13.1C49 14.6 49.2 17.2 47.7 19L35.4 33.4L48.6 50.8C50.1 52.8 49.6 55.6 47.6 57.1L45.8 58.4C43.8 59.9 41 59.4 39.5 57.4L26.2 39.4V54.8C26.2 57 24.4 58.8 22.2 58.8H18C15.8 58.8 14 57 14 54.8V9Z"
                      fill={`url(#${homeUid}-mob-k-fill)`}
                    />
                  </svg>
                </span>
              </button>
            ) : (
              <div
                data-kuro-mobile-venn-overlay="true"
                className={`pointer-events-auto mt-0.5 flex max-w-[calc(100vw-24px)] flex-col items-center gap-0.5 rounded-2xl border border-[#FAF7F2]/12 bg-[#181411]/94 px-3 py-1 shadow-[0_12px_28px_rgba(0,0,0,0.62)] backdrop-blur-md ${
                  prefersReducedMotion ? "" : "kuro-venn-reveal--animate"
                }`}
              >
                <p
                  data-kuro-mobile-meet-label="true"
                  className="pointer-events-none select-none whitespace-nowrap text-[10px] font-semibold tracking-[0.13em] text-[#FAF7F2]/72 uppercase"
                >
                  Meet the Kuromates
                </p>
                <div
                  role="group"
                  aria-label="Meet the Kuromates"
                  className="flex items-center justify-center gap-2.5"
                >
                  {HOME_HOST_SPECS.map((spec) => {
                    const isTapLocked = activeTapHostKey === spec.key;
                    const combo = hostCombos[spec.key];
                    return (
                      <button
                        key={spec.key}
                        type="button"
                        data-kuro-mobile-venn-orb={spec.key}
                        data-active={isTapLocked ? "true" : "false"}
                        data-art-style={combo.artStyle}
                        data-cast-style={combo.castStyle}
                        data-backdrop={combo.backdrop}
                        aria-pressed={isTapLocked}
                        aria-label={`Meet ${spec.name}`}
                        onPointerDown={() => {
                          lastPointerTypeRef.current = "touch";
                        }}
                        onClick={() => handleCycleHostOrb(spec)}
                        style={{
                          background: spec.discFill,
                          boxShadow: isTapLocked ? spec.activeShadow : spec.discGlow,
                          ["--kuro-orb-accent" as string]: spec.accentColor,
                        }}
                        className={`kuro-interactive relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-0 font-display text-[11px] font-extrabold tracking-tight text-[#FAF7F2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] ${
                          isTapLocked ? "scale-105 ring-1 ring-[#FAF7F2]/60" : ""
                        }`}
                      >
                        {orbPopCounts[spec.key] > 0 && !prefersReducedMotion ? (
                          <span
                            key={`mob-pop-${spec.key}-${orbPopCounts[spec.key]}`}
                            aria-hidden="true"
                            className="kuro-venn-click-pop pointer-events-none absolute inset-0 rounded-full"
                          />
                        ) : null}
                        <span className="relative z-10">{spec.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ),
            mobileIslandSlotNode,
          )
        : null}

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
