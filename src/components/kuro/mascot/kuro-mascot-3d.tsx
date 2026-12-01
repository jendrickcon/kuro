"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  KURO_MASCOT_PERF_THRESHOLDS,
  type MascotFallbackReason,
  type SharedMascotState,
} from "@/lib/experience/kuro-mascot-identity";
import { buildKuroMascot3DRig } from "@/lib/experience/mascot-3d/geometry";
import {
  createMascot3DAnimationRuntime,
  stepMascot3DRig,
  type HeroPointerChannel,
} from "@/lib/experience/mascot-3d/animation";
import { createDisposableRegistry } from "@/lib/experience/webgl/disposal";
import { createPerformanceGuard } from "@/lib/experience/webgl/performance-guard";
import { createVisibilityLoop } from "@/lib/experience/webgl/visibility-loop";

export interface KuroMascot3DTelemetry {
  fps: number | null;
  triangles: number;
  drawCalls: number;
  materials: number;
  framesRendered: number;
  rendererName: string;
}

export interface KuroMascot3DProps {
  state: SharedMascotState;
  pointerFieldRef?: MutableRefObject<HeroPointerChannel>;
  tapSignalRef?: MutableRefObject<number>;
  maxDpr?: number;
  lowPower?: boolean;
  onReady?: () => void;
  onFallback?: (reason: MascotFallbackReason) => void;
  onTelemetry?: (telemetry: KuroMascot3DTelemetry) => void;
  className?: string;
}

const NEUTRAL_POINTER: HeroPointerChannel = {
  x: 0,
  y: 0,
  active: false,
  lastActivityMs: 0,
};

/**
 * Asset-free procedural Three.js canvas view of Kuro's studio-guide mascot.
 * Driven strictly by mutable refs, visibility-gated (`0` FPS when hidden/offscreen),
 * and permanently downgrades to SVG on WebGL errors, context loss, or sustained <24 FPS.
 */
export function KuroMascot3D({
  state,
  pointerFieldRef,
  tapSignalRef,
  maxDpr = KURO_MASCOT_PERF_THRESHOLDS.maxDprNormal,
  lowPower = false,
  onReady,
  onFallback,
  onTelemetry,
  className = "",
}: KuroMascot3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<SharedMascotState>(state);
  const pointerRef = useRef(pointerFieldRef);
  const tapRef = useRef(tapSignalRef);
  const onReadyRef = useRef(onReady);
  const onFallbackRef = useRef(onFallback);
  const onTelemetryRef = useRef(onTelemetry);

  useEffect(() => {
    stateRef.current = state;
    pointerRef.current = pointerFieldRef;
    tapRef.current = tapSignalRef;
    onReadyRef.current = onReady;
    onFallbackRef.current = onFallback;
    onTelemetryRef.current = onTelemetry;
  }, [state, pointerFieldRef, tapSignalRef, onReady, onFallback, onTelemetry]);

  useEffect(() => {
    const hostEl = hostRef.current;
    if (!hostEl) return;

    const registry = createDisposableRegistry();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = registry.trackRenderer(
        new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "default",
        }),
      );
    } catch {
      registry.disposeAll();
      onFallbackRef.current?.("webgl-init-error");
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.touchAction = "pan-y";
    hostEl.appendChild(canvas);
    registry.trackCleanup(() => {
      if (canvas.parentElement === hostEl) {
        hostEl.removeChild(canvas);
      }
    });

    const gl = renderer.getContext();
    const debugExt = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererName = String(
      gl.getParameter(debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "",
    );

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 30);
    camera.position.set(0, 0.06, 4.95);
    camera.lookAt(0, -0.05, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = registry.trackTarget(pmremGenerator.fromScene(roomEnv, 0.04));
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    scene.add(new THREE.HemisphereLight(0xd9ecff, 0x3b2618, 0.95));

    const warmKeyLight = new THREE.DirectionalLight(0xffdfba, 2.05);
    warmKeyLight.position.set(-2.4, 3.2, 3.8);
    scene.add(warmKeyLight);

    const cyanRimLight = new THREE.DirectionalLight(0x52e8ff, 1.35);
    cyanRimLight.position.set(2.9, 1.8, -2.6);
    scene.add(cyanRimLight);

    const warmUnderBounce = new THREE.PointLight(0xf5be58, 1.4, 5.5, 1.8);
    warmUnderBounce.position.set(0, -1.65, 1.1);
    scene.add(warmUnderBounce);

    const rig = buildKuroMascot3DRig(renderer.capabilities.getMaxAnisotropy());
    scene.add(rig.root);
    registry.trackCleanup(() => rig.dispose());

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      onFallbackRef.current?.("webgl-context-lost");
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);
    registry.trackCleanup(() => canvas.removeEventListener("webglcontextlost", handleContextLost));

    const syncSize = () => {
      const w = Math.max(1, hostEl.clientWidth);
      const h = Math.max(1, hostEl.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };
    syncSize();

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncSize) : null;
    resizeObserver?.observe(hostEl);
    registry.trackCleanup(() => resizeObserver?.disconnect());

    renderer.compile(scene, camera);

    const startMs = performance.now();
    const runtime = createMascot3DAnimationRuntime(startMs);
    const perfGuard = createPerformanceGuard();
    perfGuard.start(startMs);

    let lastSeenTap = tapRef.current?.current ?? 0;
    let lastStateSeen: SharedMascotState = stateRef.current;
    let lastTransitionMs = 0;
    let framesRendered = 0;
    let downgraded = false;

    const isActivelyAnimating = () => {
      const pointer = pointerRef.current?.current ?? NEUTRAL_POINTER;
      const now = performance.now();
      const currentTap = tapRef.current?.current ?? 0;
      if (currentTap !== lastSeenTap) {
        lastSeenTap = currentTap;
        runtime.tapBounce = 1;
        lastTransitionMs = now;
      }
      if (stateRef.current !== lastStateSeen) {
        lastStateSeen = stateRef.current;
        lastTransitionMs = now;
      }
      return (
        pointer.active ||
        now - pointer.lastActivityMs < 750 ||
        now - lastTransitionMs < 750 ||
        runtime.tapBounce > 0.02 ||
        Math.abs(runtime.pointerX) > 0.005 ||
        Math.abs(runtime.pointerY) > 0.005
      );
    };

    const loop = createVisibilityLoop({
      element: hostEl,
      isActive: isActivelyAnimating,
      idleFps: KURO_MASCOT_PERF_THRESHOLDS.idleFpsCap,
      onFrame: (nowMs, mode) => {
        if (downgraded) return;
        const currentTap = tapRef.current?.current ?? 0;
        if (currentTap !== lastSeenTap) {
          lastSeenTap = currentTap;
          runtime.tapBounce = 1;
          lastTransitionMs = nowMs;
        }
        const pointer = pointerRef.current?.current ?? NEUTRAL_POINTER;
        stepMascot3DRig(rig, runtime, pointer, stateRef.current, nowMs, lowPower);
        renderer.render(scene, camera);
        framesRendered += 1;

        const perfStatus = perfGuard.recordFrame(nowMs, mode);
        if (perfStatus.measuredFps !== null || framesRendered === 1) {
          onTelemetryRef.current?.({
            fps: perfStatus.measuredFps,
            triangles: renderer.info.render.triangles,
            drawCalls: renderer.info.render.calls,
            materials: rig.materialCount,
            framesRendered,
            rendererName,
          });
        }
        if (perfStatus.downgraded) {
          downgraded = true;
          loop.dispose();
          registry.disposeAll();
          onFallbackRef.current?.("low-fps");
        }
      },
    });
    registry.trackCleanup(() => loop.dispose());

    loop.start();
    onReadyRef.current?.();

    return () => {
      registry.disposeAll();
    };
  }, [lowPower, maxDpr]);

  return (
    <div
      ref={hostRef}
      data-kuro-mascot-renderer="three"
      className={`h-full w-full ${className}`}
      style={{ touchAction: "pan-y" }}
    />
  );
}
