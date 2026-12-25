"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";
import { KuroMascot3DLoader } from "@/components/kuro/mascot/kuro-mascot-3d-loader";
import { KuroPoofBurstSvg } from "@/components/kuro/mascot/kuro-poof-burst";
import {
  KURO_MASCOT_COPY,
  KURO_MASCOT_PERF_THRESHOLDS,
  type MascotFallbackReason,
} from "@/lib/experience/kuro-mascot-identity";
import type { HeroPointerChannel, MascotGaze } from "@/lib/experience/mascot-interaction";
import type { MascotState } from "@/lib/experience/mascot-messages";
import {
  createInitialPoofComboState,
  registerKuroPokeCombo,
  type WallSquishState,
} from "@/lib/experience/mascot-3d/plush-physics";
import type {
  KuroEyeExpression,
  KuroFinishMode,
  KuroMascotState,
  LoadingStageId,
} from "@/lib/experience/mascot-3d/types";
import {
  evaluateWebGLCapability,
  probeBrowserWebGLSupport,
  readBrowserHardwareConcurrency,
  readBrowserSaveData,
} from "@/lib/experience/webgl/capabilities";

export interface KuroMascotProps {
  state: MascotState | KuroMascotState;
  finishMode?: KuroFinishMode;
  eyeExpressionOverride?: KuroEyeExpression;
  className?: string;
  /** Normalized gaze target already clamped by mascot-interaction. null = centered. */
  gaze?: MascotGaze | null;
  /** When false, all idle motion is disabled (reduced motion / low power). */
  motionEnabled?: boolean;
  /** Tap/click handler for advancing the speech bubble. */
  onActivate?: () => void;
  /** Fired on 5th consecutive tap to toggle Plush <-> Studio finish. */
  onPoofTransform?: () => void;
  /** Accessible label for the interactive wrapper; omit to use the default studio guide label. */
  activationLabel?: string;
  /** Enable procedural Three.js renderer when capability & performance gates pass. */
  enable3D?: boolean;
  /** Pauses 3D rAF while hidden without disposing the WebGL context (zero-blink return). */
  isActive?: boolean;
  /** Route guard ensuring 3D loads only on approved mascot surfaces. */
  isHomeRoute?: boolean;
  /** Allows 3D mascot on approved WP-013C Loading Studio & Breakout surfaces. */
  allowMascot3DSurface?: boolean;
  /** Enables bounded elastic rubber-band dragging + snap-back on Home. */
  homeElasticDrag?: boolean;
  /** Fired when rapid circular rubbing or hover sweeps trigger dizzy eyes. */
  onDizzyTrigger?: () => void;
  /** Increment to manually reset transient fallback state and force-rebuild 3D Kuro. */
  retrySignal?: number;
  /** Low-power hint passed to the 3D renderer (caps DPR & reduces load). */
  lowPower?: boolean;
  /** Shared mutable full-hero pointer ref (zero React commits per frame). */
  pointerFieldRef?: MutableRefObject<HeroPointerChannel>;
  /** Incremented on tap/Enter/Space so the 3D rig triggers a responsive bounce. */
  tapSignalRef?: MutableRefObject<number>;
  /** Active Loading Studio stage for tailored rhythmic motion. */
  stageMood?: LoadingStageId | null;
  /** True when hosted inside Loading Studio or Breakout overlay (parent owns drag/toss). */
  roomRoamMode?: boolean;
  /** Continuous directional wall squish state inside Loading Studio. */
  wallSquish?: WallSquishState;
  pokeSignal?: number;
  pokeComboStep?: number;
  poofSignal?: number;
  happySignal?: number;
  celebrateSignal?: number;
  showOrbitSparks?: boolean;
  /** Optional status callback for telemetry/tests. */
  onRendererStatus?: (renderer: "svg" | "three", reason: MascotFallbackReason | null) => void;
}

/**
 * In-memory module-scope capability cache for the current browser session.
 * Prevents a split-second SVG fallback flash when navigating back to `#home`
 * after WebGL 3D has already been verified ready, while preserving identical
 * SSR + initial hydration SVG output on first visit.
 */
const session3DCache: {
  verified: boolean;
  maxDpr: number;
  permanentlyDowngraded: boolean;
  downgradeReason: MascotFallbackReason | null;
} = {
  verified: false,
  maxDpr: KURO_MASCOT_PERF_THRESHOLDS.maxDprNormal,
  permanentlyDowngraded: false,
  downgradeReason: null,
};

/**
 * Kuro studio-guide mascot boundary (`WP-012.7` + `WP-013C`).
 *
 * Renders sculpted living 2.5D `KuroMascotSvg` cleanly on SSR and initial hydration,
 * evaluates WebGL, reduced-motion, Save-Data, low-power hardware, and software-renderer
 * gates inside `useEffect`, and conditionally lazy-loads the procedural Plush Three.js
 * mascot ONLY when `shouldEnable3D === true`. Downgrades permanently to 2.5D SVG on
 * failure or sustained <24 FPS.
 */
export function KuroMascot({
  state,
  finishMode = "plush",
  eyeExpressionOverride,
  className = "",
  gaze = null,
  motionEnabled = true,
  onActivate,
  onPoofTransform,
  activationLabel,
  enable3D = false,
  isActive = true,
  isHomeRoute = true,
  allowMascot3DSurface = false,
  homeElasticDrag = false,
  onDizzyTrigger,
  retrySignal = 0,
  lowPower = false,
  pointerFieldRef,
  tapSignalRef,
  stageMood = null,
  roomRoamMode = false,
  wallSquish,
  pokeSignal = 0,
  pokeComboStep = 1,
  poofSignal = 0,
  happySignal = 0,
  celebrateSignal = 0,
  showOrbitSparks = false,
  onRendererStatus,
}: KuroMascotProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const onRendererStatusRef = useRef(onRendererStatus);
  const svgPoofComboRef = useRef(createInitialPoofComboState());
  const svgPoofTimerRef = useRef<number | null>(null);
  const recoveryTimerRef = useRef<number | null>(null);
  const recoverAnimTimerRef = useRef<number | null>(null);
  const wasTransientFallbackRef = useRef(false);
  const [svgPoofBurstId, setSvgPoofBurstId] = useState(0);
  const [transientFallback, setTransientFallback] = useState(false);
  const [threeRecoveryKey, setThreeRecoveryKey] = useState(0);
  const [showRecoverEnter, setShowRecoverEnter] = useState(false);

  const surfacePermitted = isHomeRoute || allowMascot3DSurface;
  const canResumeVerified3D =
    typeof window !== "undefined" &&
    enable3D &&
    surfacePermitted &&
    session3DCache.verified &&
    !session3DCache.permanentlyDowngraded &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !readBrowserSaveData();

  const [shouldEnable3D, setShouldEnable3D] = useState(canResumeVerified3D);
  const [maxDpr, setMaxDpr] = useState<number>(
    canResumeVerified3D ? session3DCache.maxDpr : KURO_MASCOT_PERF_THRESHOLDS.maxDprNormal,
  );
  const [threeReady, setThreeReady] = useState(false);
  const [permanentlyDowngraded, setPermanentlyDowngraded] = useState(
    session3DCache.permanentlyDowngraded,
  );
  const [fallbackReason, setFallbackReason] = useState<MascotFallbackReason | null>(
    session3DCache.permanentlyDowngraded
      ? session3DCache.downgradeReason
      : canResumeVerified3D
        ? "loading"
        : "ssr",
  );

  useEffect(() => {
    onRendererStatusRef.current = onRendererStatus;
  }, [onRendererStatus]);

  useEffect(() => {
    return () => {
      if (svgPoofTimerRef.current !== null) {
        window.clearTimeout(svgPoofTimerRef.current);
      }
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
      }
      if (recoverAnimTimerRef.current !== null) {
        window.clearTimeout(recoverAnimTimerRef.current);
      }
    };
  }, []);

  // Manual retry trigger (from silhouette Refresh button) immediately clears transient fallback and rebuilds WebGL.
  const prevRetrySignalRef = useRef(retrySignal);
  useEffect(() => {
    if (retrySignal <= prevRetrySignalRef.current) return;
    prevRetrySignalRef.current = retrySignal;
    if (recoveryTimerRef.current !== null) {
      window.clearTimeout(recoveryTimerRef.current);
      recoveryTimerRef.current = null;
    }
    const rafId = window.requestAnimationFrame(() => {
      const probe = probeBrowserWebGLSupport();
      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      const decision = evaluateWebGLCapability({
        isHomeRoute,
        allowMascot3DSurface,
        reducedMotion: motionQuery.matches,
        saveData: readBrowserSaveData(),
        hardwareConcurrency: readBrowserHardwareConcurrency(),
        webglSupported: probe.supported,
        isSoftwareRenderer: probe.isSoftwareRenderer,
        performanceDowngraded: false,
      });
      if (!decision.allowWebGL) {
        onRendererStatusRef.current?.("svg", decision.fallbackReason);
        return;
      }
      session3DCache.permanentlyDowngraded = false;
      session3DCache.downgradeReason = null;
      setPermanentlyDowngraded(false);
      setTransientFallback(false);
      setThreeReady(false);
      setMaxDpr(decision.maxDpr);
      setShouldEnable3D(true);
      setFallbackReason("loading");
      setThreeRecoveryKey((k) => k + 1);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [retrySignal, isHomeRoute, allowMascot3DSurface]);

  // Auto-recover 3D Kuro smoothly when window regains focus or 500ms after context eviction.
  useEffect(() => {
    if (!transientFallback || permanentlyDowngraded || !enable3D) return;
    if (typeof window === "undefined") return;

    const triggerRecoveryAttempt = (delayMs = 500) => {
      if (permanentlyDowngraded || document.hidden || !document.hasFocus()) return;
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
      recoveryTimerRef.current = window.setTimeout(() => {
        recoveryTimerRef.current = null;
        if (permanentlyDowngraded || document.hidden || !document.hasFocus()) return;
        setShouldEnable3D(true);
        setThreeRecoveryKey((k) => k + 1);
      }, delayMs);
    };

    const onFocusOrVisible = () => {
      if (!document.hidden && document.hasFocus()) {
        triggerRecoveryAttempt(500);
      }
    };

    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    if (!document.hidden && document.hasFocus()) {
      triggerRecoveryAttempt(500);
    }

    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
    };
  }, [transientFallback, permanentlyDowngraded, enable3D]);

  const prevExternalPoofRef = useRef(poofSignal);
  useEffect(() => {
    if (poofSignal > prevExternalPoofRef.current) {
      prevExternalPoofRef.current = poofSignal;
      const raf = window.requestAnimationFrame(() => {
        setSvgPoofBurstId((n) => n + 1);
        if (svgPoofTimerRef.current !== null) {
          window.clearTimeout(svgPoofTimerRef.current);
        }
        svgPoofTimerRef.current = window.setTimeout(() => {
          setSvgPoofBurstId(0);
          svgPoofTimerRef.current = null;
        }, 820);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [poofSignal]);

  useEffect(() => {
    let rafId = 0;

    if (!enable3D) {
      rafId = window.requestAnimationFrame(() => {
        setShouldEnable3D(false);
        setFallbackReason("static-context");
        onRendererStatusRef.current?.("svg", "static-context");
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    if (permanentlyDowngraded) {
      rafId = window.requestAnimationFrame(() => {
        setShouldEnable3D(false);
        setThreeReady(false);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const evaluate = () => {
      if (permanentlyDowngraded) return;
      const probe = probeBrowserWebGLSupport();
      const decision = evaluateWebGLCapability({
        isHomeRoute,
        allowMascot3DSurface,
        reducedMotion: motionQuery.matches,
        saveData: readBrowserSaveData(),
        hardwareConcurrency: readBrowserHardwareConcurrency(),
        webglSupported: probe.supported,
        isSoftwareRenderer: probe.isSoftwareRenderer,
        performanceDowngraded: permanentlyDowngraded,
      });

      setMaxDpr(decision.maxDpr);
      if (decision.allowWebGL) {
        setShouldEnable3D(true);
        setFallbackReason("loading");
      } else {
        setShouldEnable3D(false);
        setThreeReady(false);
        setFallbackReason(decision.fallbackReason);
        onRendererStatusRef.current?.("svg", decision.fallbackReason);
      }
    };

    rafId = window.requestAnimationFrame(evaluate);
    motionQuery.addEventListener("change", evaluate);
    return () => {
      window.cancelAnimationFrame(rafId);
      motionQuery.removeEventListener("change", evaluate);
    };
  }, [enable3D, isHomeRoute, allowMascot3DSurface, permanentlyDowngraded]);

  const handle3DFallback = (reason: MascotFallbackReason) => {
    // Only true hardware impossibility locks out 3D permanently; context loss & transient low-fps ALWAYS recover.
    const isHardwareImpossible =
      reason === "webgl-unavailable" ||
      reason === "software-renderer" ||
      reason === "reduced-motion" ||
      reason === "save-data";

    if (reason === "webgl-context-lost" || reason === "low-fps") {
      wasTransientFallbackRef.current = true;
      setTransientFallback(true);
      setShouldEnable3D(false);
      setThreeReady(false);
      setFallbackReason(reason);
      onRendererStatusRef.current?.("svg", reason);
      return;
    }

    if (isHardwareImpossible) {
      session3DCache.verified = false;
      session3DCache.permanentlyDowngraded = true;
      session3DCache.downgradeReason = reason;
      setTransientFallback(false);
      setPermanentlyDowngraded(true);
      setShouldEnable3D(false);
      setThreeReady(false);
      setFallbackReason(reason);
      onRendererStatusRef.current?.("svg", reason);
      return;
    }

    wasTransientFallbackRef.current = true;
    setTransientFallback(true);
    setShouldEnable3D(false);
    setThreeReady(false);
    setFallbackReason(reason);
    onRendererStatusRef.current?.("svg", reason);
  };

  const handle3DReady = () => {
    if (permanentlyDowngraded) return;
    session3DCache.verified = true;
    session3DCache.maxDpr = maxDpr;
    if (wasTransientFallbackRef.current) {
      wasTransientFallbackRef.current = false;
      setShowRecoverEnter(true);
      if (recoverAnimTimerRef.current !== null) {
        window.clearTimeout(recoverAnimTimerRef.current);
      }
      recoverAnimTimerRef.current = window.setTimeout(() => {
        setShowRecoverEnter(false);
        recoverAnimTimerRef.current = null;
      }, 540);
    }
    setTransientFallback(false);
    setThreeReady(true);
    setFallbackReason(null);
    onRendererStatusRef.current?.("three", null);
  };

  const handleSvgActivate = () => {
    // Disable 5-click *POOF!* on the Home missing-Kuro silhouette — clicking only cycles messages.
    if (isHomeRoute && enable3D) {
      onActivate?.();
      return;
    }
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const combo = registerKuroPokeCombo(svgPoofComboRef.current, nowMs);
    svgPoofComboRef.current = combo.next;
    if (combo.triggered && onPoofTransform) {
      setSvgPoofBurstId((n) => n + 1);
      if (svgPoofTimerRef.current !== null) {
        window.clearTimeout(svgPoofTimerRef.current);
      }
      svgPoofTimerRef.current = window.setTimeout(() => {
        setSvgPoofBurstId(0);
        svgPoofTimerRef.current = null;
      }, 820);
      onPoofTransform();
      return;
    }
    onActivate?.();
  };

  const style: Record<string, string> = motionEnabled
    ? {
        "--kuro-mascot-yaw": `${((gaze?.x ?? 0) * 10).toFixed(2)}deg`,
        "--kuro-mascot-pitch": `${((gaze?.y ?? 0) * 6).toFixed(2)}deg`,
        "--kuro-mascot-gaze-x": (gaze?.x ?? 0).toFixed(3),
        "--kuro-mascot-gaze-y": (gaze?.y ?? 0).toFixed(3),
      }
    : {
        "--kuro-mascot-yaw": "0deg",
        "--kuro-mascot-pitch": "0deg",
        "--kuro-mascot-gaze-x": "0",
        "--kuro-mascot-gaze-y": "0",
      };

  const mountThreeLoader = enable3D && shouldEnable3D && !permanentlyDowngraded;
  const showThree = mountThreeLoader && threeReady;
  const svgReducedMotion = !motionEnabled;
  const effectiveSvgEye: KuroEyeExpression =
    wallSquish?.edge && wallSquish.amount > 0.06
      ? "squint"
      : eyeExpressionOverride ?? "normal";

  const aspectClass = roomRoamMode ? "aspect-square" : "aspect-[320/290]";
  const touchClass = roomRoamMode ? "touch-none" : "touch-pan-y";

  const body = (
    <div
      ref={stageRef}
      data-kuro-mascot-boundary="true"
      data-mascot-state={state}
      data-finish-mode={finishMode}
      data-mascot-motion={motionEnabled ? "on" : "off"}
      data-mascot-renderer={showThree ? "three" : "svg"}
      data-mascot-fallback={fallbackReason ?? "none"}
      data-transient-fallback={transientFallback ? "true" : "false"}
      data-permanently-downgraded={permanentlyDowngraded ? "true" : "false"}
      style={style}
      className={`kuro-mascot-gaze-stage relative ${aspectClass} ${touchClass} ${className}`}
    >
      {/* Always render Living 2.5D Kuro underneath until 3D finishes cross-fading in (zero blank frames on Home return!) */}
      <div
        aria-hidden={showThree ? "true" : undefined}
        className={`h-full w-full transition-opacity duration-200 ${
          showThree ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <KuroMascotSvg
          state={state}
          finishMode={finishMode}
          variant={isHomeRoute && enable3D ? "missing-silhouette" : "full"}
          eyeExpressionOverride={effectiveSvgEye}
          reducedMotion={svgReducedMotion}
          enableParallax={motionEnabled && !roomRoamMode}
          interactive={!roomRoamMode && Boolean(onActivate) && !showThree}
          ariaLabel={activationLabel ?? KURO_MASCOT_COPY.activationLabel}
          className="h-full w-full"
        />
      </div>

      {svgPoofBurstId > 0 && !showThree ? (
        <KuroPoofBurstSvg
          burstKey={svgPoofBurstId}
          variant="compact"
          reducedMotion={svgReducedMotion}
        />
      ) : null}

      {mountThreeLoader ? (
        <div
          className={`absolute inset-0 transition-opacity duration-200 ${
            showThree ? "opacity-100" : "pointer-events-none opacity-0"
          } ${showRecoverEnter && motionEnabled ? "kuro-3d-recover-enter" : ""}`}
        >
          <KuroMascot3DLoader
            key={`kuro-3d-${threeRecoveryKey}`}
            state={state}
            finishMode={finishMode}
            eyeExpressionOverride={eyeExpressionOverride}
            pointerFieldRef={pointerFieldRef}
            tapSignalRef={tapSignalRef}
            maxDpr={maxDpr}
            lowPower={lowPower}
            reducedMotion={!motionEnabled}
            isActive={isActive}
            activationLabel={activationLabel ?? KURO_MASCOT_COPY.activationLabel}
            onMascotTap={onActivate}
            onPoofTransform={onPoofTransform}
            onDizzyTrigger={onDizzyTrigger}
            stageMood={stageMood}
            roomRoamMode={roomRoamMode}
            homeElasticDrag={homeElasticDrag}
            wallSquish={wallSquish}
            pokeSignal={pokeSignal}
            pokeComboStep={pokeComboStep}
            poofSignal={poofSignal}
            happySignal={happySignal}
            celebrateSignal={celebrateSignal}
            showOrbitSparks={showOrbitSparks}
            onReady={handle3DReady}
            onFallback={handle3DFallback}
          />
        </div>
      ) : null}
    </div>
  );

  // Never nest an outer <button> around KuroMascot3D's interactive role="button" or in roomRoamMode.
  if (!onActivate || roomRoamMode || showThree) {
    return body;
  }

  return (
    <button
      type="button"
      onClick={handleSvgActivate}
      aria-label={activationLabel ?? KURO_MASCOT_COPY.activationLabel}
      className="kuro-mascot-activation block min-h-11 min-w-11 w-full touch-pan-y cursor-pointer rounded-3xl bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--kuro-accent)]"
    >
      {body}
    </button>
  );
}
