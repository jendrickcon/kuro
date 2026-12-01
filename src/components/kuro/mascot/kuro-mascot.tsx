"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { KuroMascotIdent } from "@/components/kuro/kuro-mascot-ident";
import { KuroMascot3DLoader } from "@/components/kuro/mascot/kuro-mascot-3d-loader";
import {
  KURO_MASCOT_COPY,
  KURO_MASCOT_PERF_THRESHOLDS,
  type MascotFallbackReason,
} from "@/lib/experience/kuro-mascot-identity";
import type { HeroPointerChannel, MascotGaze } from "@/lib/experience/mascot-interaction";
import type { MascotState } from "@/lib/experience/mascot-messages";
import {
  evaluateWebGLCapability,
  probeBrowserWebGLSupport,
  readBrowserHardwareConcurrency,
  readBrowserSaveData,
} from "@/lib/experience/webgl/capabilities";

export interface KuroMascotProps {
  state: MascotState;
  className?: string;
  /** Normalized gaze target already clamped by mascot-interaction. null = centered. */
  gaze?: MascotGaze | null;
  /** When false, all idle motion is disabled (reduced motion / low power). */
  motionEnabled?: boolean;
  /** Tap/click handler for advancing the speech bubble. */
  onActivate?: () => void;
  /** Accessible label for the interactive wrapper; omit to use the default studio guide label. */
  activationLabel?: string;
  /** Enable procedural Three.js renderer on Home when capability & performance gates pass. */
  enable3D?: boolean;
  /** Route guard ensuring 3D loads only on Home. */
  isHomeRoute?: boolean;
  /** Low-power hint passed to the 3D renderer (caps DPR & disables body tilt). */
  lowPower?: boolean;
  /** Shared mutable full-hero pointer ref (zero React commits per frame). */
  pointerFieldRef?: MutableRefObject<HeroPointerChannel>;
  /** Incremented on tap/Enter/Space so the 3D rig triggers a responsive bounce. */
  tapSignalRef?: MutableRefObject<number>;
  /** Optional status callback for telemetry/tests. */
  onRendererStatus?: (renderer: "svg" | "three", reason: MascotFallbackReason | null) => void;
}

/**
 * Kuro studio-guide mascot boundary (`WP-012.7`).
 *
 * Renders `KuroMascotIdent` cleanly on SSR and initial hydration, evaluates WebGL,
 * reduced-motion, Save-Data, low-power hardware, and software-renderer gates inside
 * `useEffect`, and conditionally lazy-loads the procedural Three.js mascot ONLY when
 * `shouldEnable3D === true`. Downgrades permanently to SVG on failure or sustained <24 FPS.
 */
export function KuroMascot({
  state,
  className = "",
  gaze = null,
  motionEnabled = true,
  onActivate,
  activationLabel,
  enable3D = false,
  isHomeRoute = true,
  lowPower = false,
  pointerFieldRef,
  tapSignalRef,
  onRendererStatus,
}: KuroMascotProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const onRendererStatusRef = useRef(onRendererStatus);

  const [shouldEnable3D, setShouldEnable3D] = useState(false);
  const [maxDpr, setMaxDpr] = useState<number>(KURO_MASCOT_PERF_THRESHOLDS.maxDprNormal);
  const [threeReady, setThreeReady] = useState(false);
  const [permanentlyDowngraded, setPermanentlyDowngraded] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<MascotFallbackReason | null>("ssr");

  useEffect(() => {
    onRendererStatusRef.current = onRendererStatus;
  }, [onRendererStatus]);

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
  }, [enable3D, isHomeRoute, permanentlyDowngraded]);

  const handle3DFallback = (reason: MascotFallbackReason) => {
    setPermanentlyDowngraded(true);
    setShouldEnable3D(false);
    setThreeReady(false);
    setFallbackReason(reason);
    onRendererStatusRef.current?.("svg", reason);
  };

  const handle3DReady = () => {
    if (permanentlyDowngraded) return;
    setThreeReady(true);
    setFallbackReason(null);
    onRendererStatusRef.current?.("three", null);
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

  const body = (
    <div
      ref={stageRef}
      data-kuro-mascot-boundary="true"
      data-mascot-state={state}
      data-mascot-motion={motionEnabled ? "on" : "off"}
      data-mascot-renderer={showThree ? "three" : "svg"}
      data-mascot-fallback={fallbackReason ?? "none"}
      style={style}
      className={`kuro-mascot-gaze-stage relative aspect-[320/290] touch-pan-y ${className}`}
    >
      {!showThree ? <KuroMascotIdent mode="static" className="h-full w-full" /> : null}

      {mountThreeLoader ? (
        <div
          className={`absolute inset-0 transition-opacity duration-200 ${
            showThree ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <KuroMascot3DLoader
            state={state}
            pointerFieldRef={pointerFieldRef}
            tapSignalRef={tapSignalRef}
            maxDpr={maxDpr}
            lowPower={lowPower}
            onReady={handle3DReady}
            onFallback={handle3DFallback}
          />
        </div>
      ) : null}
    </div>
  );

  if (!onActivate) {
    return body;
  }

  return (
    <button
      type="button"
      onClick={onActivate}
      aria-label={activationLabel ?? KURO_MASCOT_COPY.activationLabel}
      className="kuro-mascot-activation block min-h-11 min-w-11 w-full touch-pan-y cursor-pointer rounded-3xl bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--kuro-accent)]"
    >
      {body}
    </button>
  );
}
