"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckCircle2, Library, Play, Plus, RotateCcw, Sparkles } from "lucide-react";
import type { Episode } from "@contracts/episode.schema";
import {
  KuroBreakoutOverlay,
  type BreakoutStudioRect,
} from "@/components/kuro/mascot/kuro-breakout-overlay";
import { KuroMascot } from "@/components/kuro/mascot/kuro-mascot";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import {
  RISO_PALETTE,
  SKETCHBOOK_PALETTE,
  StageArtStyleDefsRoot,
} from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  computeHonestWarmupProgress,
  computeWarmupSetupMilestones,
  resolvePreparationDisplayState,
  type BatchLoadingView,
} from "@/lib/episode/unified-loading-state";
import {
  WALL_ESCAPE_OVERSHOOT_PX,
  computeRoomNormalizedBounds,
  createInitialPoofComboState,
  createInitialRoomRoamState,
  evaluateRoomWallPress,
  registerKuroPokeCombo,
  stepRoomRoam,
  type CornerName,
  type KuroVisualExtents,
  type RoomRoamState,
  type WallSquishState,
} from "@/lib/experience/mascot-3d/plush-physics";
import type { KuroFinishMode, LoadingStageId } from "@/lib/experience/mascot-3d/types";
import type { LookDirection, SpeechFrameSample } from "@/lib/experience/speech-visemes";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  formatStudioStyleSummary,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const WARMUP_PHASES = [
  { step: 1, label: "Script" },
  { step: 2, label: "Check" },
  { step: 3, label: "Voices" },
  { step: 4, label: "On Air" },
] as const;

const ARRIVING_SPEAKER_POSE: SpeechFrameSample = {
  viseme: "open-ah",
  energy: 0.54,
  headBobY: -1.1,
  headTiltDeg: 1.5,
  gestureAmount: 0.36,
  earBounceDeg: 1.8,
  eyebrowState: "happy",
};

const ARRIVING_LISTENER_POSE: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.08,
  headBobY: 0,
  headTiltDeg: -0.9,
  gestureAmount: 0.08,
  earBounceDeg: 0.5,
  eyebrowState: "thoughtful",
};

const EMPTY_WALL_SQUISH: WallSquishState = {
  edge: null,
  edgeX: null,
  edgeY: null,
  corner: null,
  px: 0,
  py: 0,
  amountX: 0,
  amountY: 0,
  amount: 0,
};

export interface GenerationStatusProps {
  view: BatchLoadingView;
  episode: Episode | null;
  topicPreview?: string;
  studioStyle?: StudioStyleConfig;
  isPreviewMode?: boolean;
  onReplayPreview?: () => void;
  onExitPreview?: () => void;
  onStartPodcast: () => void;
  onRetryFailedTurns: () => void;
  onCancelAndEdit: () => void;
  onBrowseEpisodes?: () => void;
  onTrySample?: () => void;
}

function resolveArrivalLookDirection(
  seatIdx: number,
  totalHosts: number,
): LookDirection {
  if (seatIdx === 0) return "right";
  if (seatIdx === totalHosts - 1) return "left";
  return "left";
}

/**
 * Screen 3 — Panoramic Studio Warm-Up (`WP-013C`).
 * Drives its glowing SVG perimeter trace, room lighting, arriving Kuromates, and interactive
 * Plush Kuro strictly from real script-generation & `EpisodeBatchCompiler` milestones (zero
 * fake timers, zero `1x/4x` speed switches). Keeps Kuro 100% interactive at 100% (never
 * auto-docking) while enforcing `NO AUDIO, NO ADVANCE`.
 */
const QUARTERLY_PROGRESS_CEILINGS = [0.24, 0.49, 0.74, 0.94] as const;

function resolveNextQuarterlyCeiling(realProgress: number): number {
  for (const ceiling of QUARTERLY_PROGRESS_CEILINGS) {
    if (realProgress < ceiling - 0.004) return ceiling;
  }
  return 0.94;
}

const KURO_PEEK_HOLD_MS = 2000;

export function GenerationStatus({
  view,
  episode,
  topicPreview,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  isPreviewMode = false,
  onReplayPreview,
  onExitPreview,
  onStartPodcast,
  onRetryFailedTurns,
  onCancelAndEdit,
  onBrowseEpisodes,
  onTrySample,
}: GenerationStatusProps) {
  const uid = useId().replace(/:/g, "");
  const pixelDefsUid = `wpx-${uid}`;

  const [reducedMotion, setReducedMotion] = useState(false);
  const [pulseTick, setPulseTick] = useState(0);
  const [dancePhase, setDancePhase] = useState(0);
  const [finishMode, setFinishMode] = useState<KuroFinishMode>("plush");
  const [isDraggingKuro, setIsDraggingKuro] = useState(false);
  const [hasUserMovedKuro, setHasUserMovedKuro] = useState(false);
  const [isKuroEscaped, setIsKuroEscaped] = useState(false);
  const [escapeInitialPos, setEscapeInitialPos] = useState<{
    x: number;
    y: number;
    launchVx?: number;
    launchVy?: number;
    corner?: CornerName;
  }>({ x: 0.5, y: 0.5 });

  const [roomPos, setRoomPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.54 });
  const [roomMotion, setRoomMotion] = useState<{
    angleDeg: number;
    scaleX: number;
    scaleY: number;
  }>({ angleDeg: 0, scaleX: 1, scaleY: 1 });
  const [isRoomTossing, setIsRoomTossing] = useState(false);
  const [studioRect, setStudioRect] = useState<BreakoutStudioRect | null>(null);
  const [wallSquish, setWallSquish] = useState<WallSquishState>(EMPTY_WALL_SQUISH);
  const [mountElapsedMs, setMountElapsedMs] = useState(0);
  const [visualProgress, setVisualProgress] = useState(() =>
    computeHonestWarmupProgress(view),
  );
  const [pokeSignal, setPokeSignal] = useState(0);
  const [pokeComboStep, setPokeComboStep] = useState(1);
  const [poofSignal, setPoofSignal] = useState(0);
  const [happySignal, setHappySignal] = useState(0);
  const [celebrateSignal, setCelebrateSignal] = useState(0);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frameSize, setFrameSize] = useState<{ width: number; height: number }>({
    width: 800,
    height: 450,
  });
  const roomRef = useRef<HTMLDivElement | null>(null);
  const actorRef = useRef<HTMLDivElement | null>(null);
  const pixelSvgRef = useRef<SVGSVGElement | null>(null);
  const roamRef = useRef<RoomRoamState>({
    ...createInitialRoomRoamState(),
    x: 0.5,
    y: 0.54,
  });
  const poofComboRef = useRef(createInitialPoofComboState());
  const prevEpisodeIdRef = useRef<string | null>(episode?.id ?? null);
  const dragMetaRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastMs: number;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastMs: 0,
  });

  const getKuroVisualExtents = useCallback((): KuroVisualExtents => {
    const actorSize = actorRef.current?.offsetWidth || 136;
    return {
      halfW: actorSize * 0.32,
      topH: actorSize * 0.37,
      bottomH: actorSize * 0.4,
    };
  }, []);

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

  // Measure actual frame aspect ratio (1:1 on mobile, 16:9 on desktop) so SVG perimeter stroke stays uniform
  useEffect(() => {
    const node = frameRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const nextW = Math.max(120, Math.round(rect.width));
      const nextH = Math.max(120, Math.round(rect.height));
      setFrameSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  // Only reset interactive breakout state when a DIFFERENT episode begins preparing
  // (never when `episode` transitions null -> generated Episode during the same warm-up!).
  useEffect(() => {
    const nextId = episode?.id ?? null;
    const prevId = prevEpisodeIdRef.current;
    prevEpisodeIdRef.current = nextId;
    if (!prevId || !nextId || prevId === nextId) return;
    const rafId = window.requestAnimationFrame(() => {
      setIsKuroEscaped(false);
      setHasUserMovedKuro(false);
      setWallSquish(EMPTY_WALL_SQUISH);
      setMountElapsedMs(0);
      setVisualProgress(0.08);
      roamRef.current = {
        ...createInitialRoomRoamState(),
        x: 0.5,
        y: 0.54,
      };
      setRoomPos({ x: 0.5, y: 0.54 });
      setRoomMotion({ angleDeg: 0, scaleX: 1, scaleY: 1 });
      setIsRoomTossing(false);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [episode?.id]);

  // Keep studioRect synced while Kuro is escaped so the bottom-right dock pill aligns to the studio frame
  useEffect(() => {
    if (!isKuroEscaped) return;
    const syncRect = () => {
      const node = frameRef.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      setStudioRect({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });
    };
    syncRect();
    window.addEventListener("resize", syncRect);
    window.addEventListener("scroll", syncRect, { passive: true });
    return () => {
      window.removeEventListener("resize", syncRect);
      window.removeEventListener("scroll", syncRect);
    };
  }, [isKuroEscaped]);

  // Decorative studio pulse & joyful Kuro idle dance (stopped under reduced motion or hidden tab)
  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setPulseTick((t) => t + 1);
      setDancePhase((p) => p + 0.14);
    }, 110);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const display = resolvePreparationDisplayState(view, { skipIntroMotion: false });
  const isBusy =
    view.stage === "generating_script" ||
    view.stage === "validating_script" ||
    view.stage === "compiling_quick" ||
    view.stage === "compiling_opening";
  const isReady = view.stage === "ready_to_play";
  const isFailure = view.stage === "failed_retryable" || view.stage === "failed_blocking";
  const isCompilingVoices =
    view.stage === "compiling_quick" || view.stage === "compiling_opening";

  const realProgress = computeHonestWarmupProgress(view);
  const progressMetaRef = useRef({ realProgress, isBusy, isReady });
  useEffect(() => {
    progressMetaRef.current = { realProgress, isBusy, isReady };
  }, [realProgress, isBusy, isReady]);

  // Continuous sub-milestone visual glide capped below the next quarterly checkpoint (never fakes 100%!)
  // plus mount-elapsed clock driving Kuro's 0-2s swaying peek -> 2s jump to center.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setMountElapsedMs((ms) => (ms >= 60_000 ? ms : ms + 100));
      const { realProgress: target, isBusy: busy, isReady: ready } = progressMetaRef.current;
      setVisualProgress((prev) => {
        if (ready) return 1;
        if (reducedMotion || !busy) return target;
        if (prev < target) {
          const step = Math.max(0.008, (target - prev) * 0.32);
          return Math.min(target, Number((prev + step).toFixed(4)));
        }
        const ceiling = resolveNextQuarterlyCeiling(target);
        if (prev >= ceiling) return prev;
        const remaining = ceiling - prev;
        const glideStep = Math.max(0.0014, Math.min(0.0032, remaining * 0.055));
        return Math.min(ceiling, Number((prev + glideStep).toFixed(4)));
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const effectiveVisualProgress = isReady
    ? 1
    : reducedMotion || !isBusy
      ? realProgress
      : Math.max(realProgress, Math.min(0.94, visualProgress));
  const nextCheckpointCeiling = resolveNextQuarterlyCeiling(realProgress);
  const isWaitingAtCheckpoint =
    isBusy &&
    !reducedMotion &&
    Math.abs(nextCheckpointCeiling - effectiveVisualProgress) < 0.012;

  // Drive lights, desk props, and arriving Kuromates continuously alongside effectiveVisualProgress,
  // while keeping showCompletionOverlay strictly gated on real isReady (never faking 100%!).
  const rawTimeline = computeWarmupSetupMilestones(effectiveVisualProgress);
  const timeline = {
    ...rawTimeline,
    showCompletionOverlay: isReady,
  };
  const kuroIsPeeking = !isFailure && view.stage !== "cancelled";
  const kuroIsCentered = mountElapsedMs >= KURO_PEEK_HOLD_MS || isReady || reducedMotion;
  const dashOffset = Math.max(0, 1000 * (1 - effectiveVisualProgress));

  const baseHosts = useMemo(
    () =>
      episode?.hosts && episode.hosts.length > 0
        ? episode.hosts
        : getFixtureByHostCount(view.hostCount).hosts,
    [episode, view.hostCount],
  );

  const seats = useMemo(
    () =>
      baseHosts.map((host, idx) => ({
        host,
        idx,
        key: host.id,
        name: resolveKuromateDisplayName(host, studioStyle.displayNames, idx),
        arrivalSide: (idx === 0 ? "left" : idx === baseHosts.length - 1 ? "right" : "bottom") as
          | "left"
          | "right"
          | "bottom",
        seatSide: (idx === 0 ? "left" : idx === baseHosts.length - 1 ? "right" : "center") as
          | "left"
          | "center"
          | "right",
      })),
    [baseHosts, studioStyle.displayNames],
  );

  const handleDockKuroBack = useCallback(() => {
    setIsKuroEscaped(false);
    setWallSquish(EMPTY_WALL_SQUISH);
    setHasUserMovedKuro(false);
    setIsRoomTossing(false);
    roamRef.current = {
      ...createInitialRoomRoamState(),
      x: 0.5,
      y: 0.54,
    };
    setRoomPos({ x: 0.5, y: 0.54 });
    setRoomMotion({ angleDeg: 0, scaleX: 1, scaleY: 1 });
    setHappySignal((n) => n + 1);
  }, []);

  const handleToggleFinishMode = useCallback(() => {
    setFinishMode((m) => (m === "plush" ? "studio" : "plush"));
  }, []);

  // Trigger joyful Kuro reactions at real setup milestones & 5s center jump — NEVER auto-dock at 100%!
  const prevMilestonesRef = useRef({
    peek: false,
    kuro: false,
    cast: false,
    ready: false,
  });
  useEffect(() => {
    let triggerHappy = false;
    let triggerCelebrate = false;
    if (!prevMilestonesRef.current.peek && kuroIsPeeking) triggerHappy = true;
    if (!prevMilestonesRef.current.kuro && kuroIsCentered) triggerHappy = true;
    if (!prevMilestonesRef.current.cast && timeline.castArriving) triggerHappy = true;
    if (!prevMilestonesRef.current.ready && timeline.showCompletionOverlay) triggerCelebrate = true;
    prevMilestonesRef.current = {
      peek: kuroIsPeeking,
      kuro: kuroIsCentered,
      cast: timeline.castArriving,
      ready: timeline.showCompletionOverlay,
    };
    if (!triggerHappy && !triggerCelebrate) return;
    const rafId = window.requestAnimationFrame(() => {
      if (triggerHappy) setHappySignal((n) => n + 1);
      if (triggerCelebrate) setCelebrateSignal((n) => n + 1);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    kuroIsPeeking,
    kuroIsCentered,
    timeline.castArriving,
    timeline.showCompletionOverlay,
  ]);

  // Glide, elastic wall-impact squash & ragdoll spin loop when user tosses Kuro inside the studio room
  useEffect(() => {
    if (reducedMotion || isDraggingKuro || isKuroEscaped) return;
    const isMovingInitially =
      Math.hypot(roamRef.current.vx, roamRef.current.vy) >= 0.015 ||
      Math.abs(roamRef.current.angleDeg ?? 0) > 0.25 ||
      Math.abs(roamRef.current.angularVel ?? 0) > 0.6 ||
      Math.abs((roamRef.current.impactScaleX ?? 1) - 1) > 0.005 ||
      Math.abs((roamRef.current.impactScaleY ?? 1) - 1) > 0.005;
    if (!isMovingInitially) return;

    let rafId = 0;
    let lastMs = performance.now();
    let elapsed = 0;
    let settled = false;

    const stepLoop = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      elapsed += dt;

      const roomEl = roomRef.current;
      const bounds = roomEl
        ? computeRoomNormalizedBounds(
            roomEl.clientWidth,
            roomEl.clientHeight,
            getKuroVisualExtents(),
          )
        : undefined;
      const { next, bouncedEdge } = stepRoomRoam(roamRef.current, dt, elapsed, bounds);
      roamRef.current = next;
      setRoomPos({ x: next.x, y: next.y });
      setRoomMotion({
        angleDeg: next.angleDeg ?? 0,
        scaleX: next.impactScaleX ?? 1,
        scaleY: next.impactScaleY ?? 1,
      });

      if (bouncedEdge) {
        setHappySignal((n) => n + 1);
      }

      const stillActive =
        !next.dragging &&
        (Math.hypot(next.vx, next.vy) >= 0.015 ||
          Math.abs(next.angleDeg ?? 0) > 0.25 ||
          Math.abs(next.angularVel ?? 0) > 0.6 ||
          Math.abs((next.impactScaleX ?? 1) - 1) > 0.005 ||
          Math.abs((next.impactScaleY ?? 1) - 1) > 0.005);

      if (stillActive) {
        rafId = window.requestAnimationFrame(stepLoop);
      } else if (!settled) {
        settled = true;
        setRoomMotion({ angleDeg: 0, scaleX: 1, scaleY: 1 });
        setIsRoomTossing(false);
      }
    };

    rafId = window.requestAnimationFrame(stepLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [getKuroVisualExtents, isDraggingKuro, isKuroEscaped, reducedMotion]);

  // Global window pointer tracking while dragging Kuro — edge/corner squish + breakout escape!
  useEffect(() => {
    if (!isDraggingKuro) return;

    const handleMove = (e: PointerEvent) => {
      if (!roamRef.current.dragging) return;
      if (dragMetaRef.current.pointerId !== null && e.pointerId !== dragMetaRef.current.pointerId) {
        return;
      }
      const roomEl = roomRef.current;
      if (!roomEl) return;

      const rect = roomEl.getBoundingClientRect();
      const now = performance.now();
      const dt = Math.max(0.008, (now - dragMetaRef.current.lastMs) / 1000);
      const dxPx = e.clientX - dragMetaRef.current.lastX;
      const dyPx = e.clientY - dragMetaRef.current.lastY;

      const evalRes = evaluateRoomWallPress(
        e.clientX,
        e.clientY,
        rect,
        getKuroVisualExtents(),
        WALL_ESCAPE_OVERSHOOT_PX,
      );

      if (evalRes.shouldEscape) {
        const vw = Math.max(320, window.innerWidth || 1280);
        const vh = Math.max(480, window.innerHeight || 800);
        roamRef.current.dragging = false;
        dragMetaRef.current.pointerId = null;
        setIsDraggingKuro(false);
        setWallSquish(EMPTY_WALL_SQUISH);
        const fRect = frameRef.current?.getBoundingClientRect();
        if (fRect) {
          setStudioRect({
            left: fRect.left,
            top: fRect.top,
            right: fRect.right,
            bottom: fRect.bottom,
            width: fRect.width,
            height: fRect.height,
          });
        }
        setEscapeInitialPos({
          x: Math.max(0.08, Math.min(0.92, e.clientX / vw)),
          y: Math.max(0.1, Math.min(0.86, e.clientY / vh)),
          launchVx: evalRes.launchDir.x * 0.42,
          launchVy: evalRes.launchDir.y * 0.36,
          corner: evalRes.corner ?? undefined,
        });
        setIsKuroEscaped(true);
        return;
      }

      roamRef.current.x = evalRes.x;
      roamRef.current.y = evalRes.y;
      roamRef.current.vx = Math.max(
        -1.6,
        Math.min(1.6, (dxPx / Math.max(120, rect.width) / dt) * 0.5),
      );
      roamRef.current.vy = Math.max(
        -1.6,
        Math.min(1.6, (dyPx / Math.max(120, rect.height) / dt) * 0.5),
      );

      dragMetaRef.current.lastX = e.clientX;
      dragMetaRef.current.lastY = e.clientY;
      dragMetaRef.current.lastMs = now;

      setRoomPos({ x: evalRes.x, y: evalRes.y });
      setWallSquish({
        edge: evalRes.pressedEdge,
        edgeX: evalRes.edgeX,
        edgeY: evalRes.edgeY,
        corner: evalRes.corner,
        px: evalRes.px,
        py: evalRes.py,
        amountX: Math.min(1, evalRes.wallPressX),
        amountY: Math.min(1, evalRes.wallPressY),
        amount: Math.min(1, evalRes.wallPress),
      });
    };

    const handleUp = (e: PointerEvent) => {
      if (dragMetaRef.current.pointerId !== null && e.pointerId !== dragMetaRef.current.pointerId) {
        return;
      }
      const totalMoved = Math.hypot(
        e.clientX - dragMetaRef.current.startX,
        e.clientY - dragMetaRef.current.startY,
      );
      roamRef.current.dragging = false;
      dragMetaRef.current.pointerId = null;
      setIsDraggingKuro(false);
      setWallSquish(EMPTY_WALL_SQUISH);

      if (totalMoved < 9) {
        const res = registerKuroPokeCombo(poofComboRef.current, performance.now());
        poofComboRef.current = res.next;
        if (res.triggered) {
          setPoofSignal((n) => n + 1);
          setFinishMode((m) => (m === "plush" ? "studio" : "plush"));
        } else {
          setPokeComboStep(res.step);
          setPokeSignal((n) => n + 1);
        }
      } else {
        setHasUserMovedKuro(true);
        if (!reducedMotion && Math.hypot(roamRef.current.vx, roamRef.current.vy) >= 0.04) {
          roamRef.current.angularVel = Math.max(
            -380,
            Math.min(380, roamRef.current.vx * 260 - roamRef.current.vy * 115),
          );
          setIsRoomTossing(true);
        }
      }
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [getKuroVisualExtents, isDraggingKuro, reducedMotion]);

  const handleKuroPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!kuroIsCentered || isKuroEscaped) return;
    e.preventDefault();
    e.stopPropagation();

    const now = performance.now();
    roamRef.current.dragging = true;
    roamRef.current.vx = 0;
    roamRef.current.vy = 0;
    roamRef.current.angularVel = 0;
    roamRef.current.angleDeg = 0;
    roamRef.current.impactScaleX = 1;
    roamRef.current.impactScaleY = 1;
    setRoomMotion({ angleDeg: 0, scaleX: 1, scaleY: 1 });
    setIsRoomTossing(false);
    dragMetaRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastMs: now,
    };
    setIsDraggingKuro(true);
  };

  const isNoir = studioStyle.castStyle === "noir";
  const isRiso = studioStyle.artStyle === "risograph";
  const isSketch = studioStyle.artStyle === "sketchbook";
  const isPixel = studioStyle.artStyle === "pixel-art";

  const deskTopBg = isSketch
    ? isNoir
      ? "#D6D4CF"
      : "#E9D9B8"
    : isRiso
      ? RISO_PALETTE.coral
      : isNoir
        ? "#474D61"
        : "#B8603F";
  const deskBodyBg = isSketch
    ? isNoir
      ? "#4A4C54"
      : SKETCHBOOK_PALETTE.ink
    : isRiso
      ? RISO_PALETTE.cobaltDeep
      : isNoir
        ? "#1C1F29"
        : "#4B2230";
  const deskStroke = isPixel ? "#111014" : isSketch ? SKETCHBOOK_PALETTE.ink : "none";

  const lampFlicker =
    !reducedMotion && timeline.phase === "power-on"
      ? 0.88 + 0.12 * Math.sin(pulseTick * 1.4)
      : 1;
  const effectiveLights = Math.min(1, timeline.lightsLevel * lampFlicker);
  const roomBrightness = 0.28 + effectiveLights * 0.42 + (timeline.propsVisible ? 0.3 : 0);

  const stageMood: LoadingStageId =
    view.stepNumber <= 1 ? 1 : view.stepNumber === 2 ? 3 : view.stepNumber === 3 ? 5 : 6;

  const isPeekingLively =
    !reducedMotion &&
    kuroIsPeeking &&
    !kuroIsCentered &&
    !isKuroEscaped &&
    !isFailure;
  const peekSwayX = isPeekingLively ? Math.sin(dancePhase * 1.15) * 0.022 : 0;
  const peekBobYPct = isPeekingLively ? Math.sin(dancePhase * 2.1) * 1.35 : 0;
  const peekTiltDeg = isPeekingLively ? Math.sin(dancePhase * 1.15) * 8.5 : 0;

  const isDancingInPlace =
    !reducedMotion &&
    kuroIsCentered &&
    !isDraggingKuro &&
    !isRoomTossing &&
    !isKuroEscaped &&
    !isFailure;
  const isCelebrating = isReady && !reducedMotion;

  const danceOffsetX =
    isDancingInPlace && !hasUserMovedKuro
      ? Math.sin(dancePhase * (isCelebrating ? 1.25 : 0.85)) * (isCelebrating ? 0.07 : 0.05)
      : 0;
  const danceOffsetY = isDancingInPlace
    ? -Math.abs(Math.sin(dancePhase * (isCelebrating ? 2.45 : 1.7))) *
      (isCelebrating ? 0.05 : hasUserMovedKuro ? 0.018 : 0.032)
    : 0;
  const celebratoryWiggleDeg =
    isCelebrating && isDancingInPlace ? Math.sin(dancePhase * 2.45) * 7 : 0;

  const activeKuroAngleDeg = reducedMotion
    ? 0
    : !kuroIsCentered
      ? peekTiltDeg
      : roomMotion.angleDeg + celebratoryWiggleDeg;
  const activeKuroScaleX = reducedMotion ? 1 : roomMotion.scaleX;
  const activeKuroScaleY = reducedMotion ? 1 : roomMotion.scaleY;

  const displayKuroLeftPct =
    !kuroIsCentered
      ? (0.5 + peekSwayX) * 100
      : (roomPos.x + danceOffsetX) * 100;
  const displayKuroTopPct = !kuroIsPeeking
    ? 126
    : !kuroIsCentered
      ? 96.5 + peekBobYPct
      : (roomPos.y + danceOffsetY) * 100;

  const shouldAnimateWarmup = !reducedMotion && !isFailure && view.stage !== "cancelled";
  const roomCrop = getVisualRoomCrop();
  const resolvedTitle = episode?.title ?? view.panelTitle;
  const resolvedTopicSnippet = (episode?.topic ?? topicPreview ?? "").trim();
  const styleSummaryLine = formatStudioStyleSummary(studioStyle);

  const statusHeadline =
    view.stage === "generating_script"
      ? "Writing script for your Kuromates..."
      : view.stage === "validating_script"
        ? "Checking script & visual cues..."
        : isCompilingVoices
          ? `Warming up voices (${view.voicesReadyCount} of ${view.voicesTargetCount} ready)...`
          : isReady
            ? "Studio is on air & ready!"
            : view.stepHeading;

  const singleVoiceCounter =
    isCompilingVoices || isReady
      ? `${view.voicesReadyCount} of ${view.voicesTargetCount} voice turns ready`
      : view.stage === "validating_script"
        ? "Checking turn cues & host seats..."
        : isFailure || view.stage === "cancelled"
          ? `${view.voicesReadyCount} of ${view.voicesTargetCount} voice turns preserved`
          : "Warming up broadcast studio...";

  const strokeColor = isReady ? "#38E8FF" : isFailure ? "#F59E0B" : "#D94B2B";

  const pixelTriggerKey = isPixel
    ? `${studioStyle.backdrop}-${studioStyle.castStyle}-${seats.length}-${timeline.propsVisible ? 1 : 0}-${Math.round(timeline.deskPopProgress * 14)}-${timeline.castArriving ? 1 : 0}-${Math.round(timeline.castWalkProgress * 16)}-${reducedMotion ? 0 : Math.floor(pulseTick / 3)}`
    : "";

  const tensionStrength = Math.min(1, wallSquish.amount);
  const showTensionGlow = isDraggingKuro && tensionStrength > 0.08;

  return (
    <section
      aria-label="Preparing your conversation"
      className="mx-auto flex w-full max-w-[880px] flex-col items-center justify-center py-2 sm:py-4"
    >
      {/* Compact Header: Episode Title + Style Summary */}
      <div className="mb-3.5 flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h1 className="font-display truncate text-[20px] font-bold tracking-tight text-[#FAF7F2] sm:text-[24px]">
            {resolvedTitle}
          </h1>
          <p className="mt-0.5 truncate text-[12.5px] text-[#A89A8B]">
            {resolvedTopicSnippet ? `${styleSummaryLine} · ${resolvedTopicSnippet}` : styleSummaryLine}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-start gap-2 sm:justify-end">
          {isPreviewMode ? (
            <span
              data-testid="warmup-preview-mode-badge"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#F5BE58]/40 bg-[#F5BE58]/12 px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wide whitespace-nowrap text-[#F5BE58]"
            >
              Preview Mode · 30s Mock
            </span>
          ) : null}

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap ${
              isReady
                ? "border-[#38E8FF]/50 bg-[#38E8FF]/14 text-[#38E8FF]"
                : isFailure
                  ? "border-amber-400/45 bg-amber-500/14 text-amber-200"
                  : "border-[#FAF7F2]/14 bg-[#1E1A17] text-[#E6DDD2]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                isReady ? "bg-[#38E8FF]" : isFailure ? "bg-amber-400" : "bg-[#D94B2B]"
              }`}
            />
            {isReady
              ? "On Air Ready"
              : isFailure
                ? view.isConfigBlocked
                  ? "Setup required"
                  : "Action needed"
                : view.stage === "cancelled"
                  ? "Cancelled"
                  : "Studio Warm-Up"}
          </span>
        </div>
      </div>

      {/* Panoramic Studio Warm-Up Frame Wrapped in Glowing Clockwise SVG Perimeter Trace */}
      <div
        ref={frameRef}
        data-testid="warmup-perimeter-frame"
        data-kuro-prepare-stage="true"
        data-art-style={studioStyle.artStyle}
        data-studio-backdrop={studioStyle.backdrop}
        data-cast-style={studioStyle.castStyle}
        data-warmup-stage={view.stage}
        data-beat-id={view.broadcastBeatId}
        data-beat-phase={isReady ? "ready" : isBusy ? "active" : "recovery"}
        className={`relative w-full rounded-[24px] bg-[#181411] p-[6px] transition-shadow duration-500 ${
          timeline.showCompletionOverlay
            ? "shadow-[0_0_42px_rgba(56,232,255,0.28),0_28px_72px_rgba(0,0,0,0.68)]"
            : "shadow-[0_28px_72px_rgba(0,0,0,0.62)]"
        }`}
      >
        {/* Clockwise Animated SVG Perimeter Border matched 1:1 to rendered frame size (uniform 1:1 & 16:9 stroke) */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${frameSize.width} ${frameSize.height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-30 h-full w-full"
        >
          <defs>
            <linearGradient id={`warmup-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#D94B2B" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#38E8FF" />
            </linearGradient>
            <filter id={`warmup-glow-${uid}`}>
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect
            x="3"
            y="3"
            width={Math.max(20, frameSize.width - 6)}
            height={Math.max(20, frameSize.height - 6)}
            rx="21"
            fill="none"
            stroke="rgba(250,247,242,0.1)"
            strokeWidth="3"
          />

          <rect
            data-testid="warmup-perimeter-stroke"
            x="3"
            y="3"
            width={Math.max(20, frameSize.width - 6)}
            height={Math.max(20, frameSize.height - 6)}
            rx="21"
            fill="none"
            stroke={isReady ? "#38E8FF" : isFailure ? "#F59E0B" : `url(#warmup-grad-${uid})`}
            strokeWidth={isReady ? "5.2" : "4.5"}
            strokeLinecap="round"
            pathLength={1000}
            strokeDasharray="1000"
            strokeDashoffset={dashOffset}
            filter={`url(#warmup-glow-${uid})`}
            className="transition-[stroke-dashoffset] duration-150 ease-out"
          />

          {isWaitingAtCheckpoint ? (
            <rect
              data-testid="warmup-checkpoint-shimmer"
              data-warmup-checkpoint-glow="true"
              x="3"
              y="3"
              width={Math.max(20, frameSize.width - 6)}
              height={Math.max(20, frameSize.height - 6)}
              rx="21"
              fill="none"
              stroke="#FFE3A8"
              strokeWidth="6.5"
              strokeLinecap="round"
              pathLength={1000}
              strokeDasharray="1000"
              strokeDashoffset={dashOffset}
              filter={`url(#warmup-glow-${uid})`}
              className="kuro-warmup-perimeter-shimmer"
            />
          ) : null}
        </svg>

        {/* Inner Panoramic Studio Room — Mobile 1:1 (max 48dvh) -> Desktop 16:9 */}
        <div
          ref={roomRef}
          data-testid="warmup-studio-room"
          data-phase={timeline.phase}
          data-art-style={studioStyle.artStyle}
          data-kuro-state={
            isKuroEscaped
              ? "escaped"
              : kuroIsCentered
                ? "dancing"
                : kuroIsPeeking
                  ? "peeking"
                  : "hidden"
          }
          className="relative aspect-square max-h-[48dvh] w-full overflow-hidden rounded-[18px] bg-[#0E0C0A] select-none [--prep-desk-h:48px] sm:aspect-[16/9] sm:max-h-none sm:[--prep-desk-h:62px]"
        >
          {/* Offscreen Unified Panoramic SVG for Crisp Aliased Pixel Art Mode */}
          {isPixel ? (
            <svg
              ref={pixelSvgRef}
              width="800"
              height="450"
              viewBox="0 0 800 450"
              shapeRendering="crispEdges"
              aria-hidden="true"
              style={{
                position: "absolute",
                width: 0,
                height: 0,
                opacity: 0,
                pointerEvents: "none",
              }}
            >
              <StageArtStyleDefsRoot
                uid={pixelDefsUid}
                artStyle="pixel-art"
                isNoir={isNoir}
                reducedMotion={reducedMotion}
              />
              <StudioPanoramicRoom
                backdrop={studioStyle.backdrop}
                artStyle="pixel-art"
                castStyle={studioStyle.castStyle}
                crop={roomCrop}
                panoramicLandscape
                animateWarmup={shouldAnimateWarmup}
                defsUid={pixelDefsUid}
                reducedMotion={reducedMotion}
                embedded
                embeddedBox={{ x: 0, y: 0, width: 800, height: 450 }}
              />

              {timeline.castArriving
                ? seats.map((seat) => {
                    const isThree = seats.length === 3;
                    const walk = timeline.castWalkProgress;
                    const targetX = isThree
                      ? seat.idx === 0
                        ? 150
                        : seat.idx === 1
                          ? 312
                          : 474
                      : seat.idx === 0
                        ? 200
                        : 410;
                    const startDelta =
                      seat.idx === 0 ? -240 : seat.idx === seats.length - 1 ? 240 : 210;
                    const curX = targetX + startDelta * (1 - walk);
                    const bobY =
                      !reducedMotion && walk < 0.98
                        ? Math.abs(Math.sin(walk * Math.PI * 5 + seat.idx)) * -7
                        : 0;
                    const scale = isThree ? 0.68 : 0.74;
                    const baseY = isThree ? 204 : 186;
                    return (
                      <g
                        key={seat.key}
                        transform={`translate(${curX.toFixed(1)}, ${(baseY + bobY).toFixed(1)}) scale(${scale})`}
                        opacity={Math.min(1, 0.25 + walk * 0.9)}
                      >
                        <KuromateCharacterSvg
                          host={seat.host}
                          hostIndex={seat.idx}
                          castStyle={studioStyle.castStyle}
                          artStyle="pixel-art"
                          speech={seat.idx === 0 ? ARRIVING_SPEAKER_POSE : ARRIVING_LISTENER_POSE}
                          isSpeaking={seat.idx === 0}
                          lookDirection={resolveArrivalLookDirection(seat.idx, seats.length)}
                          elapsedSec={1.2 + (reducedMotion ? 0 : Math.floor(pulseTick / 3) * 0.22)}
                          seatSide={seat.seatSide}
                          defsUid={pixelDefsUid}
                          reducedMotion={reducedMotion}
                          embedded
                        />
                      </g>
                    );
                  })
                : null}

              {timeline.propsVisible ? (
                <g
                  transform={`translate(0, ${((1 - timeline.deskPopProgress) * 62).toFixed(1)})`}
                  opacity={Math.min(1, 0.2 + timeline.deskPopProgress * 0.85)}
                >
                  <path
                    d="M16 368 L92 400 L132 384"
                    fill="none"
                    stroke="#111014"
                    strokeWidth="8"
                    strokeLinecap="square"
                  />
                  <rect
                    x="120"
                    y="374"
                    width="32"
                    height="16"
                    fill="#2D2B54"
                    stroke="#111014"
                    strokeWidth="4"
                  />
                  <rect
                    x="144"
                    y="379"
                    width="7"
                    height="7"
                    fill={timeline.castArriving ? "#38E8FF" : "#F59E0B"}
                  />

                  <path
                    d="M784 368 L708 400 L668 384"
                    fill="none"
                    stroke="#111014"
                    strokeWidth="8"
                    strokeLinecap="square"
                  />
                  <rect
                    x="648"
                    y="374"
                    width="32"
                    height="16"
                    fill="#2D2B54"
                    stroke="#111014"
                    strokeWidth="4"
                  />
                  <rect
                    x="650"
                    y="379"
                    width="7"
                    height="7"
                    fill={timeline.castArriving ? "#38E8FF" : "#F59E0B"}
                  />

                  <rect
                    x="0"
                    y="404"
                    width="800"
                    height="14"
                    fill={deskTopBg}
                    stroke="#111014"
                    strokeWidth="4"
                  />
                  <rect x="0" y="418" width="800" height="34" fill={deskBodyBg} />
                </g>
              ) : null}
            </svg>
          ) : null}

          {/* Panoramic Studio Backdrop Layer */}
          <div
            className="absolute inset-0 transition-[filter,transform] duration-500 ease-out"
            style={{
              filter: `brightness(${roomBrightness.toFixed(2)}) saturate(${(
                0.6 +
                effectiveLights * 0.4
              ).toFixed(2)})`,
              transform: `scale(${(1.03 - effectiveLights * 0.03).toFixed(3)})`,
            }}
          >
            {isPixel ? (
              <PixelArtCanvas
                sourceRef={pixelSvgRef}
                triggerKey={pixelTriggerKey}
                defaultWidth={224}
                defaultHeight={126}
                maxLongEdge={224}
                className="block h-full w-full"
              />
            ) : (
              <StudioPanoramicRoom
                backdrop={studioStyle.backdrop}
                artStyle={studioStyle.artStyle}
                castStyle={studioStyle.castStyle}
                crop={roomCrop}
                panoramicLandscape
                animateWarmup={shouldAnimateWarmup}
                reducedMotion={reducedMotion}
              />
            )}
          </div>

          {/* Overhead Warm Studio Lamp Light Pools */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              background:
                "radial-gradient(36% 48% at 24% 8%, rgba(245,190,88,0.22) 0%, transparent 72%), radial-gradient(36% 48% at 76% 8%, rgba(245,190,88,0.22) 0%, transparent 72%)",
              opacity: isPixel ? effectiveLights * 0.45 : effectiveLights,
            }}
          />

          {/* Non-Pixel Arriving Kuromates — anchored to desk height so torsos tuck cleanly behind the z-15 desk top lip */}
          {!isPixel ? (
            <div
              data-testid="warmup-cast-layer"
              aria-label="Hosts arriving in studio seats"
              className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--prep-desk-h)*0.22)] z-10 flex items-end justify-center"
            >
              {seats.map((seat) => {
                const isThree = seats.length === 3;
                const walk = timeline.castWalkProgress;
                const startOffsetPct =
                  seat.idx === 0 ? -195 : seat.idx === seats.length - 1 ? 195 : 160;
                const translateXPct = timeline.castArriving
                  ? startOffsetPct * (1 - walk)
                  : startOffsetPct;
                const walkStepBobPx =
                  !reducedMotion && timeline.castArriving && walk < 0.98
                    ? Math.abs(Math.sin(walk * Math.PI * 5 + seat.idx)) * -7
                    : 0;
                const widthClass = isThree
                  ? seat.idx === 1
                    ? "w-[28%] sm:w-[22.5%] -mx-1 z-20"
                    : "w-[26%] sm:w-[21%] -mx-1 z-10"
                  : "w-[33%] sm:w-[25%] mx-1 sm:mx-2 z-10";

                return (
                  <div
                    key={seat.key}
                    data-warmup-seat={seat.name}
                    data-arrival-side={seat.arrivalSide}
                    data-arrived={timeline.castArriving ? "true" : "false"}
                    className={`${widthClass} kuro-warmup-host transition-opacity duration-300`}
                    style={{
                      opacity: timeline.castArriving ? Math.min(1, 0.25 + walk * 0.9) : 0,
                      transform: `translate3d(${translateXPct.toFixed(1)}%, ${walkStepBobPx.toFixed(1)}px, 0)`,
                      transition: reducedMotion
                        ? "opacity 200ms ease-out"
                        : "transform 280ms cubic-bezier(0.22,1,0.36,1), opacity 280ms ease-out",
                    }}
                  >
                    <KuromateCharacterSvg
                      host={seat.host}
                      hostIndex={seat.idx}
                      castStyle={studioStyle.castStyle}
                      artStyle={studioStyle.artStyle}
                      speech={seat.idx === 0 ? ARRIVING_SPEAKER_POSE : ARRIVING_LISTENER_POSE}
                      isSpeaking={timeline.castArriving && seat.idx === 0}
                      lookDirection={resolveArrivalLookDirection(seat.idx, seats.length)}
                      elapsedSec={1.2 + (reducedMotion ? 0 : pulseTick * 0.08)}
                      seatSide={seat.seatSide}
                      reducedMotion={reducedMotion}
                    />
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Non-Pixel Wide Studio Desk & Boom Mics Settling In */}
          {!isPixel ? (
            <div
              data-testid="warmup-desk-props"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-15"
              style={{
                opacity: timeline.propsVisible
                  ? Math.min(1, 0.2 + timeline.deskPopProgress * 0.85)
                  : 0,
                transform: `translateY(${((1 - timeline.deskPopProgress) * 56).toFixed(1)}px)`,
                transition: reducedMotion
                  ? "opacity 200ms ease-out"
                  : "transform 340ms cubic-bezier(0.22,1,0.36,1), opacity 280ms ease-out",
              }}
            >
              <svg viewBox="0 0 800 92" preserveAspectRatio="none" className="block h-[var(--prep-desk-h)] w-full">
                <path
                  d="M16 14 L88 44 L128 28"
                  fill="none"
                  stroke={isSketch ? SKETCHBOOK_PALETTE.ink : "#232145"}
                  strokeWidth={isSketch ? "5.5" : "7"}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x="118"
                  y="16"
                  width="34"
                  height="18"
                  rx="9"
                  transform="rotate(-24 135 25)"
                  fill={isSketch ? "#F5EBD8" : "#2D2B54"}
                  stroke={deskStroke}
                  strokeWidth={isSketch ? 2.5 : 0}
                />
                <circle
                  cx="143"
                  cy="22"
                  r="4"
                  fill={timeline.castArriving ? "#38E8FF" : "#F59E0B"}
                />

                <path
                  d="M784 14 L712 44 L672 28"
                  fill="none"
                  stroke={isSketch ? SKETCHBOOK_PALETTE.ink : "#232145"}
                  strokeWidth={isSketch ? "5.5" : "7"}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x="648"
                  y="16"
                  width="34"
                  height="18"
                  rx="9"
                  transform="rotate(24 665 25)"
                  fill={isSketch ? "#F5EBD8" : "#2D2B54"}
                  stroke={deskStroke}
                  strokeWidth={isSketch ? 2.5 : 0}
                />
                <circle
                  cx="657"
                  cy="22"
                  r="4"
                  fill={timeline.castArriving ? "#38E8FF" : "#F59E0B"}
                />

                <rect
                  x="0"
                  y="50"
                  width="800"
                  height="14"
                  fill={deskTopBg}
                  stroke={deskStroke}
                  strokeWidth={isSketch ? 2.4 : 0}
                />
                <rect x="0" y="64" width="800" height="28" fill={deskBodyBg} />
              </svg>
            </div>
          ) : null}

          {/* Localized Proximity Corner & Edge Contact Glow Tracking Kuro's Exact Pressed Coordinates */}
          {showTensionGlow ? (
            <div
              aria-hidden="true"
              data-testid="wall-squish-tension-glow"
              data-glow-origin={`${displayKuroLeftPct.toFixed(1)},${displayKuroTopPct.toFixed(1)}`}
              className="pointer-events-none absolute inset-0 z-25 overflow-hidden rounded-[18px] transition-opacity duration-100"
              style={{
                background: `radial-gradient(ellipse 48% 52% at ${displayKuroLeftPct.toFixed(1)}% ${displayKuroTopPct.toFixed(1)}%, rgba(56, 232, 255, ${(0.28 + tensionStrength * 0.44).toFixed(2)}) 0%, rgba(245, 190, 88, ${(0.18 + tensionStrength * 0.28).toFixed(2)}) 34%, transparent 72%)`,
              }}
            >
              <div
                className="absolute inset-0 rounded-[18px] border-[4px] border-[#38E8FF]"
                style={{
                  opacity: Math.min(1, 0.42 + tensionStrength * 0.58),
                  boxShadow: "inset 0 0 22px rgba(56, 232, 255, 0.72), inset 0 0 10px rgba(245, 190, 88, 0.48)",
                  WebkitMaskImage: `radial-gradient(ellipse 52% 54% at ${displayKuroLeftPct.toFixed(1)}% ${displayKuroTopPct.toFixed(1)}%, black 0%, rgba(0,0,0,0.85) 26%, transparent 66%)`,
                  maskImage: `radial-gradient(ellipse 52% 54% at ${displayKuroLeftPct.toFixed(1)}% ${displayKuroTopPct.toFixed(1)}%, black 0%, rgba(0,0,0,0.85) 26%, transparent 66%)`,
                }}
              />
            </div>
          ) : null}

          {/* Interactive Plush Kuro Mascot — 0-2s Swaying Non-Grabbable Peek -> 2s Jump to Center */}
          {!isKuroEscaped ? (
            <div
              ref={actorRef}
              data-testid="warmup-interactive-kuro"
              data-celebrating={isReady ? "true" : "false"}
              data-kuro-grabbable={kuroIsCentered ? "true" : "false"}
              onPointerDown={handleKuroPointerDown}
              title="Poke, drag against any wall to escape, or toss Kuro!"
              className={`absolute z-30 h-[116px] w-[116px] touch-none sm:h-[158px] sm:w-[158px] ${
                kuroIsPeeking
                  ? isDraggingKuro
                    ? "pointer-events-auto cursor-grabbing"
                    : "pointer-events-auto cursor-grab"
                  : "pointer-events-none"
              }`}
              style={{
                left: `${displayKuroLeftPct.toFixed(2)}%`,
                top: `${displayKuroTopPct.toFixed(2)}%`,
                opacity: kuroIsPeeking ? 1 : 0,
                transform: `translate(-50%, -50%) rotate(${activeKuroAngleDeg.toFixed(1)}deg) scale(${activeKuroScaleX.toFixed(3)}, ${activeKuroScaleY.toFixed(3)})`,
                transition:
                  isDraggingKuro || isRoomTossing || reducedMotion
                    ? "none"
                    : kuroIsCentered
                      ? "left 140ms linear, top 520ms cubic-bezier(0.34,1.56,0.64,1), opacity 240ms ease-out"
                      : "left 110ms linear, top 140ms linear, opacity 220ms ease-out",
              }}
            >
              {isReady && !reducedMotion ? (
                <div
                  aria-hidden="true"
                  data-testid="kuro-ready-celebration-sparks"
                  className="pointer-events-none absolute -inset-5 z-20"
                >
                  {[
                    { left: "12%", top: "18%", color: "#38E8FF", size: 11, delay: "0s" },
                    { left: "84%", top: "14%", color: "#F5BE58", size: 13, delay: "0.35s" },
                    { left: "8%", top: "68%", color: "#F5BE58", size: 9, delay: "0.7s" },
                    { left: "88%", top: "64%", color: "#38E8FF", size: 10, delay: "0.5s" },
                    { left: "48%", top: "2%", color: "#FF7B5E", size: 10, delay: "0.2s" },
                  ].map((sp, i) => (
                    <svg
                      key={i}
                      viewBox="0 0 16 16"
                      width={sp.size}
                      height={sp.size}
                      className="kuro-ready-spark absolute"
                      style={{
                        left: sp.left,
                        top: sp.top,
                        color: sp.color,
                        animationDelay: sp.delay,
                      }}
                    >
                      <path
                        d="M8 0.5 C8.8 5.6 10.4 7.2 15.5 8 C10.4 8.8 8.8 10.4 8 15.5 C7.2 10.4 5.6 8.8 0.5 8 C5.6 7.2 7.2 5.6 8 0.5 Z"
                        fill="currentColor"
                      />
                    </svg>
                  ))}
                </div>
              ) : null}

              <KuroMascot
                state={isReady ? "ready" : "preparing"}
                finishMode={finishMode}
                eyeExpressionOverride={isReady || wallSquish.amount > 0.65 ? "starry" : "normal"}
                stageMood={stageMood}
                motionEnabled={!reducedMotion}
                enable3D
                isHomeRoute={false}
                allowMascot3DSurface
                roomRoamMode
                wallSquish={wallSquish}
                pokeSignal={pokeSignal}
                pokeComboStep={pokeComboStep}
                poofSignal={poofSignal}
                happySignal={happySignal}
                celebrateSignal={celebrateSignal}
                showOrbitSparks={isReady}
                className="h-full w-full"
              />
            </div>
          ) : null}

          {/* Top Stage Pips (Script · Check · Voices · On Air) */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-25 flex items-center justify-center sm:inset-x-4 sm:top-3.5">
            <ol
              aria-label="Preparation phases"
              className="inline-flex items-center gap-2.5 rounded-full border border-[#FAF7F2]/14 bg-[#141210]/94 px-3 py-1.5 sm:gap-5 sm:px-3.5"
            >
              {WARMUP_PHASES.map((phase) => {
                const done = isReady || view.stepNumber > phase.step;
                const current = !isReady && !isFailure && view.stepNumber === phase.step;
                return (
                  <li
                    key={phase.step}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap"
                  >
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full transition-colors"
                      style={{
                        backgroundColor: done
                          ? isReady
                            ? "#38E8FF"
                            : "#F59E0B"
                          : current
                            ? "#D94B2B"
                            : "rgba(250,247,242,0.22)",
                      }}
                    />
                    <span className={done || current ? "text-[#FAF7F2]" : "text-[#FAF7F2]/40"}>
                      {phase.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* 100% Ready Banner (pointer-events-none so Kuro stays 100% interactive!) */}
          {timeline.showCompletionOverlay ? (
            <div
              data-testid="warmup-completion-overlay"
              className="pointer-events-none absolute inset-0 z-25 flex flex-col items-center justify-start bg-[#120F0D]/62 px-5 pt-11 text-center sm:px-6 sm:pt-15"
            >
              <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-[#38E8FF]/50 bg-[#38E8FF]/16 px-3.5 py-1 text-[12px] font-mono font-semibold tracking-wide text-[#38E8FF] shadow-[0_6px_18px_rgba(0,0,0,0.35)] sm:mb-2">
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Episode Ready</span>
              </div>

              <h2 className="font-display line-clamp-1 max-w-[540px] text-[16.5px] leading-tight font-bold text-[#FAF7F2] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:line-clamp-2 sm:text-[25px]">
                {resolvedTitle}
              </h2>

              <p className="mt-1 text-[11.5px] text-[#D6C7B6] drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] sm:text-[12px]">
                {seats.map((s) => s.name).join(" · ")}
              </p>
            </div>
          ) : null}

          {/* Honest Bottom Studio Status Bar (Always renders exactly one voice counter) */}
          <div
            role="status"
            aria-live="polite"
            data-kuro-recovery-slot="preparation"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-25 flex items-end justify-between gap-3 bg-gradient-to-t from-[#100D0B]/94 via-[#100D0B]/58 to-transparent px-4 pt-10 pb-3 sm:px-5 sm:pb-3.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div aria-hidden="true" className="flex h-5 shrink-0 items-end gap-[3px]">
                {[0.5, 0.95, 0.68, 0.85].map((base, idx) => (
                  <span
                    key={idx}
                    className="w-[3px] rounded-full transition-[height,background-color] duration-200"
                    style={{
                      height: reducedMotion
                        ? `${Math.round(35 + 35 * base)}%`
                        : `${Math.round(
                            35 + 55 * Math.abs(Math.sin(pulseTick * 0.45 + idx * 1.1) * base),
                          )}%`,
                      backgroundColor: strokeColor,
                    }}
                  />
                ))}
              </div>

              <div className="min-w-0">
                <p
                  data-testid="warmup-status-line"
                  className="font-display truncate text-[13.5px] font-semibold text-[#FAF7F2] tabular-nums sm:text-[15px]"
                >
                  {statusHeadline}
                </p>
                <p
                  data-kuro-voice-counter="true"
                  className="font-mono-kuro truncate text-[11px] font-medium text-[#C8B9A8]"
                >
                  {singleVoiceCounter}
                </p>
              </div>
            </div>

            {timeline.kuroPeeking && !isKuroEscaped && !isFailure ? (
              <span className="hidden text-[11px] font-medium whitespace-nowrap text-[#C8B9A8]/88 sm:inline">
                {wallSquish.amount > 0.35
                  ? "Keep pulling to break Kuro out!"
                  : "Poke or pull Kuro past a wall"}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Optional Provider Fallback or Failure Notices */}
      {view.fallbackNotice ? (
        <p className="mt-3 w-full rounded-2xl border border-[var(--kuro-studio-warn-border)] bg-[var(--kuro-studio-warn-bg)] px-4 py-2 text-xs font-semibold text-[var(--kuro-studio-warn-ink)]">
          {view.fallbackNotice}
        </p>
      ) : null}

      {isFailure ? (
        <div className="mt-3 w-full rounded-2xl border border-[var(--kuro-studio-warn-border)] bg-[#1E1A17] px-4 py-3 text-xs text-[#E6DDD2]">
          <p className="font-semibold text-[#FAF7F2]">{view.stepHeading}</p>
          <p className="mt-0.5 text-[#A89A8B]">{view.statusText}</p>
        </div>
      ) : null}

      {/* Bottom Action Row — All Controls `rounded-full` */}
      <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2.5 sm:mt-5">
        {isPreviewMode ? (
          <div
            data-testid="warmup-preview-actions"
            className="flex w-full max-w-[560px] flex-wrap items-center justify-center gap-2.5"
          >
            {isReady ? (
              <button
                type="button"
                data-testid="play-the-episode-btn"
                disabled={!display.canStartPodcast}
                onClick={onStartPodcast}
                className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#D94B2B] px-5 text-sm font-semibold whitespace-nowrap text-[#FAF7F2] shadow-[0_12px_28px_rgba(217,75,43,0.34)] transition-[background-color,transform] hover:bg-[#E25A3B] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2]"
              >
                <Play aria-hidden="true" className="h-4 w-4 fill-current" />
                <span>Play sample preview</span>
              </button>
            ) : null}
            {onReplayPreview ? (
              <button
                type="button"
                data-testid="warmup-preview-replay-btn"
                onClick={onReplayPreview}
                className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#F5BE58]/35 bg-[#1E1A17] px-5 text-xs font-semibold whitespace-nowrap text-[#F5BE58] transition-colors hover:bg-[#28221D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5BE58]"
              >
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Replay 30s</span>
              </button>
            ) : null}
            {onExitPreview ? (
              <button
                type="button"
                data-testid="warmup-preview-exit-btn"
                onClick={onExitPreview}
                className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#FAF7F2]/16 bg-transparent px-5 text-xs font-semibold whitespace-nowrap text-[#C8B9A8] transition-colors hover:border-[#FAF7F2]/28 hover:bg-[#1E1A17] hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
              >
                <span>Exit preview</span>
              </button>
            ) : null}
          </div>
        ) : isReady ? (
          <div
            data-testid="warmup-completion-actions"
            className="flex w-full max-w-[540px] flex-wrap items-center justify-center gap-2.5 sm:flex-nowrap"
          >
            <button
              type="button"
              data-testid="play-the-episode-btn"
              disabled={!display.canStartPodcast}
              onClick={onStartPodcast}
              className={`kuro-interactive inline-flex min-h-12 flex-[1.4] items-center justify-center gap-2 rounded-full px-6 text-[14.5px] font-semibold whitespace-nowrap transition-[background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] ${
                display.canStartPodcast
                  ? "cursor-pointer bg-[#D94B2B] text-[#FAF7F2] shadow-[0_12px_28px_rgba(217,75,43,0.34)] hover:bg-[#E25A3B] active:scale-[0.99]"
                  : "cursor-not-allowed border border-[#FAF7F2]/14 bg-[#1E1A17] text-[#A89A8B]"
              }`}
            >
              <Play aria-hidden="true" className="h-4 w-4 fill-current" />
              <span>Play the episode</span>
            </button>

            <button
              type="button"
              data-testid="create-another-episode-btn"
              onClick={onCancelAndEdit}
              className="kuro-interactive inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17] px-5 text-[13.5px] font-semibold whitespace-nowrap text-[#FAF7F2]/92 transition-colors hover:bg-[#28221D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
            >
              <Plus aria-hidden="true" className="h-4 w-4 text-[#A89A8B]" />
              <span>Create another episode</span>
            </button>
          </div>
        ) : isBusy ? (
          <>
            {onBrowseEpisodes ? (
              <button
                type="button"
                data-testid="browse-episodes-while-loading-btn"
                onClick={onBrowseEpisodes}
                className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17] px-5 text-[13.5px] font-medium whitespace-nowrap text-[#FAF7F2]/92 transition-colors hover:bg-[#28221D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
              >
                <Library aria-hidden="true" className="h-4 w-4 text-[#A89A8B]" />
                <span>Browse Episodes while loading</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onCancelAndEdit}
              className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#FAF7F2]/12 bg-transparent px-5 text-[13.5px] font-medium whitespace-nowrap text-[#C8B9A8] transition-colors hover:border-[#FAF7F2]/24 hover:bg-[#1E1A17] hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
            >
              <span>Cancel and edit</span>
            </button>
          </>
        ) : (
          <>
            {view.canRetry ? (
              <button
                type="button"
                onClick={onRetryFailedTurns}
                className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-[#D94B2B] px-5 text-sm font-bold whitespace-nowrap text-[#FAF7F2] transition-colors hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2]"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                <span>{view.isConfigBlocked ? "Retry" : "Retry failed turn"}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onCancelAndEdit}
              className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#FAF7F2]/16 bg-[#1E1A17] px-5 text-sm font-semibold whitespace-nowrap text-[#FAF7F2] transition-colors hover:bg-[#28221D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
            >
              <span>Cancel and edit</span>
            </button>

            {view.isConfigBlocked && onTrySample ? (
              <button
                type="button"
                onClick={onTrySample}
                className="kuro-interactive inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#FAF7F2]/16 bg-[#241E19] px-5 text-sm font-semibold whitespace-nowrap text-[#FAF7F2] transition-colors hover:border-[#D94B2B]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
              >
                <Sparkles aria-hidden="true" className="h-4 w-4 text-[#F5BE58]" />
                <span>Try a sample episode</span>
              </button>
            ) : null}
          </>
        )}
      </div>

      {/* Full-Viewport Free-Roaming Breakout Overlay (Never auto-docked at 100%) */}
      <KuroBreakoutOverlay
        visible={isKuroEscaped}
        initialPos={escapeInitialPos}
        studioRect={studioRect}
        finishMode={finishMode}
        mascotState={isReady ? "ready" : "preparing"}
        reducedMotion={reducedMotion}
        lowPowerMode={false}
        onToggleFinishMode={handleToggleFinishMode}
        onDockBack={handleDockKuroBack}
      />
    </section>
  );
}
