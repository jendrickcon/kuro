"use client";

import React, { useEffect, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  KURO_MASCOT_COPY,
  KURO_MASCOT_PERF_THRESHOLDS,
  type MascotFallbackReason,
  type SharedMascotState,
} from "@/lib/experience/kuro-mascot-identity";
import type { HeroPointerChannel } from "@/lib/experience/mascot-interaction";
import {
  buildKuroMascotRig,
  type KuroMascotRig,
} from "@/lib/experience/mascot-3d/plush-geometry";
import {
  computeWallSquishScale,
  createInitialPlushPhysics,
  createInitialPoofComboState,
  evaluatePullToEscape,
  feedCircularRubSample,
  POOF_SPIN_DURATION_SEC,
  PULL_ESCAPE_THRESHOLD_PX,
  registerKuroPokeCombo,
  resolveActiveEyeExpression,
  stepPlushPhysics,
  triggerPlushCelebrate,
  triggerPlushHappy,
  triggerPlushPoke,
  triggerPlushPoofSpin,
  type WallSquishState,
} from "@/lib/experience/mascot-3d/plush-physics";
import {
  computeMascotRigTargets,
  createInitialPointerState,
  dampValue,
  normalizePointerToStage,
  normalizeViewportPointerToMascot,
  stepPointerState,
  TOUCH_HOLD_DEFAULT_MS,
} from "@/lib/experience/mascot-3d/pointer-tracker";
import type {
  KuroEyeExpression,
  KuroFinishMode,
  KuroInteractionTarget,
  KuroMascotState,
  KuroMascotTelemetry,
  LoadingStageId,
} from "@/lib/experience/mascot-3d/types";
import { createPerformanceGuard } from "@/lib/experience/webgl/performance-guard";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";
import { KuroPoofBurstSvg } from "@/components/kuro/mascot/kuro-poof-burst";

const MASCOT_TAP_THROTTLE_MS = 450;

function normalizeMascotState(state: SharedMascotState | KuroMascotState): KuroMascotState {
  if (state === "greeting") return "idle";
  if (state === "error") return "recovery";
  return state;
}

export interface KuroMascot3DProps {
  state: SharedMascotState | KuroMascotState;
  finishMode?: KuroFinishMode;
  eyeExpressionOverride?: KuroEyeExpression;
  interactionTarget?: KuroInteractionTarget;
  pointerFieldRef?: MutableRefObject<HeroPointerChannel>;
  tapSignalRef?: MutableRefObject<number>;
  maxDpr?: number;
  lowPower?: boolean;
  lowPowerMode?: boolean;
  reducedMotion?: boolean;
  isActive?: boolean;
  splashProgress?: number;
  onReady?: () => void;
  onFallback?: (reason: MascotFallbackReason) => void;
  onTelemetry?: (telemetry: KuroMascotTelemetry) => void;
  onMascotTap?: () => void;
  activationLabel?: string;
  forceSvgFallback?: boolean;
  showOrbitSparks?: boolean;
  stageMood?: LoadingStageId | null;
  celebrateSignal?: number;
  happySignal?: number;
  pokeSignal?: number;
  pokeComboStep?: number;
  poofSignal?: number;
  onPoofTransform?: () => void;
  wallSquish?: WallSquishState;
  roomRoamMode?: boolean;
  pullToEscapeEnabled?: boolean;
  homeElasticDrag?: boolean;
  pullThresholdPx?: number;
  onPullTensionChange?: (tension: number) => void;
  onEscapeFrame?: (initialViewportPos: { x: number; y: number }) => void;
  onDizzyTrigger?: () => void;
  compact?: boolean;
  className?: string;
}

// Pre-allocated scratch object for zero-GC instanced EQ bar animation
const _eqDummy = new THREE.Object3D();

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, isSoftwareGl: false };
  }
  try {
    const probeCanvas = document.createElement("canvas");
    const gl =
      probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
    if (!gl) return { supported: false, isSoftwareGl: false };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

export function KuroMascot3D({
  state,
  finishMode = "plush",
  eyeExpressionOverride,
  interactionTarget,
  pointerFieldRef,
  tapSignalRef,
  maxDpr = KURO_MASCOT_PERF_THRESHOLDS.maxDprNormal,
  lowPower = false,
  lowPowerMode = false,
  reducedMotion = false,
  isActive = true,
  splashProgress = 1,
  onReady,
  onFallback,
  onTelemetry,
  onMascotTap,
  activationLabel,
  forceSvgFallback = false,
  showOrbitSparks = false,
  stageMood = null,
  celebrateSignal = 0,
  happySignal = 0,
  pokeSignal = 0,
  pokeComboStep = 1,
  poofSignal = 0,
  onPoofTransform,
  wallSquish,
  roomRoamMode = false,
  pullToEscapeEnabled = false,
  homeElasticDrag = false,
  pullThresholdPx = PULL_ESCAPE_THRESHOLD_PX,
  onPullTensionChange,
  onEscapeFrame,
  onDizzyTrigger,
  compact = false,
  className = "",
}: KuroMascot3DProps) {
  const effectiveLowPower = lowPower || lowPowerMode;
  const normalizedState = normalizeMascotState(state);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<KuroMascotRig | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [displayedEyeExpr, setDisplayedEyeExpr] = useState<KuroEyeExpression>(
    eyeExpressionOverride ?? "normal",
  );
  const [poofBurstId, setPoofBurstId] = useState(0);
  const poofBurstTimerRef = useRef<number | null>(null);

  // Store mutable props in refs via useEffect so React updates never tear down the WebGL context.
  const stateRef = useRef<KuroMascotState>(normalizedState);
  const finishModeRef = useRef<KuroFinishMode>(finishMode);
  const eyeOverrideRef = useRef<KuroEyeExpression | undefined>(eyeExpressionOverride);
  const externalTargetRef = useRef(interactionTarget);
  const pointerFieldRefStore = useRef(pointerFieldRef);
  const tapSignalRefStore = useRef(tapSignalRef);
  const maxDprRef = useRef(maxDpr);
  const reducedMotionRef = useRef(reducedMotion);
  const isActiveRef = useRef(isActive);
  const syncActiveLoopRef = useRef<(() => void) | null>(null);
  const lowPowerModeRef = useRef(effectiveLowPower);
  const splashProgressRef = useRef(splashProgress);
  const showOrbitSparksRef = useRef(showOrbitSparks);
  const stageMoodRef = useRef<LoadingStageId | null>(stageMood);
  const wallSquishRef = useRef<WallSquishState>({
    edge: null,
    amount: 0,
    px: 0,
    py: 0,
  });
  const roomRoamModeRef = useRef(roomRoamMode);
  const pullEnabledRef = useRef(pullToEscapeEnabled);
  const homeElasticDragRef = useRef(homeElasticDrag);
  const pullThresholdRef = useRef(pullThresholdPx);
  const onReadyRef = useRef(onReady);
  const onFallbackRef = useRef(onFallback);
  const onTelemetryRef = useRef(onTelemetry);
  const onMascotTapRef = useRef(onMascotTap);
  const onPoofTransformRef = useRef(onPoofTransform);
  const onPullTensionRef = useRef(onPullTensionChange);
  const onEscapeFrameRef = useRef(onEscapeFrame);
  const onDizzyTriggerRef = useRef(onDizzyTrigger);

  useEffect(() => {
    stateRef.current = normalizedState;
    finishModeRef.current = finishMode;
    eyeOverrideRef.current = eyeExpressionOverride;
    externalTargetRef.current = interactionTarget;
    pointerFieldRefStore.current = pointerFieldRef;
    tapSignalRefStore.current = tapSignalRef;
    maxDprRef.current = maxDpr;
    reducedMotionRef.current = reducedMotion;
    isActiveRef.current = isActive;
    lowPowerModeRef.current = effectiveLowPower;
    splashProgressRef.current = splashProgress;
    showOrbitSparksRef.current = showOrbitSparks;
    stageMoodRef.current = stageMood;
    wallSquishRef.current = wallSquish ?? { edge: null, amount: 0, px: 0, py: 0 };
    roomRoamModeRef.current = roomRoamMode;
    pullEnabledRef.current = pullToEscapeEnabled;
    homeElasticDragRef.current = homeElasticDrag;
    pullThresholdRef.current = pullThresholdPx;
    onReadyRef.current = onReady;
    onFallbackRef.current = onFallback;
    onTelemetryRef.current = onTelemetry;
    onMascotTapRef.current = onMascotTap;
    onPoofTransformRef.current = onPoofTransform;
    onPullTensionRef.current = onPullTensionChange;
    onEscapeFrameRef.current = onEscapeFrame;
    onDizzyTriggerRef.current = onDizzyTrigger;
  }, [
    normalizedState,
    finishMode,
    eyeExpressionOverride,
    interactionTarget,
    pointerFieldRef,
    tapSignalRef,
    maxDpr,
    reducedMotion,
    isActive,
    effectiveLowPower,
    splashProgress,
    showOrbitSparks,
    stageMood,
    wallSquish,
    roomRoamMode,
    pullToEscapeEnabled,
    homeElasticDrag,
    pullThresholdPx,
    onReady,
    onFallback,
    onTelemetry,
    onMascotTap,
    onPoofTransform,
    onPullTensionChange,
    onEscapeFrame,
    onDizzyTrigger,
  ]);

  useEffect(() => {
    isActiveRef.current = isActive;
    syncActiveLoopRef.current?.();
  }, [isActive]);

  // Internal pointer + plush soft-body physics refs
  const localPointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const pointerStateRef = useRef(createInitialPointerState());
  const physicsRef = useRef(createInitialPlushPhysics());
  const poofComboRef = useRef(createInitialPoofComboState());
  const lastPokeClickMsRef = useRef(0);
  const lastTapMsRef = useRef(0);
  const activePointerIdRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const escapedDuringDragRef = useRef(false);
  const elasticDraggingRef = useRef(false);
  const hoverOrbitLastMsRef = useRef(0);
  const lastReportedTensionRef = useRef(0);
  const lastDisplayedExprRef = useRef<KuroEyeExpression>(eyeExpressionOverride ?? "normal");
  const [lastPokeReaction, setLastPokeReaction] = useState<string>("none");

  const triggerPoofBurst = () => {
    setPoofBurstId((n) => n + 1);
    if (poofBurstTimerRef.current !== null) {
      window.clearTimeout(poofBurstTimerRef.current);
    }
    poofBurstTimerRef.current = window.setTimeout(() => {
      setPoofBurstId(0);
      poofBurstTimerRef.current = null;
    }, 860);
  };

  useEffect(() => {
    return () => {
      if (poofBurstTimerRef.current !== null) {
        window.clearTimeout(poofBurstTimerRef.current);
      }
    };
  }, []);

  // Reactively swap Fluffy Plush Fur vs Original Studio materials
  useEffect(() => {
    rigRef.current?.setFinishMode(finishMode);
  }, [finishMode]);

  // Celebratory starry bounce trigger
  const prevCelebrateRef = useRef(celebrateSignal);
  useEffect(() => {
    if (celebrateSignal > prevCelebrateRef.current) {
      prevCelebrateRef.current = celebrateSignal;
      triggerPlushCelebrate(physicsRef.current);
    }
  }, [celebrateSignal]);

  // Happy ^ ^ soft bounce trigger (e.g. desk/wall land in panoramic studio)
  const prevHappyRef = useRef(happySignal);
  useEffect(() => {
    if (happySignal > prevHappyRef.current) {
      prevHappyRef.current = happySignal;
      triggerPlushHappy(physicsRef.current);
    }
  }, [happySignal]);

  // External poke squish trigger (from panoramic studio room tap handler)
  const prevPokeRef = useRef(pokeSignal);
  useEffect(() => {
    if (pokeSignal > prevPokeRef.current) {
      prevPokeRef.current = pokeSignal;
      triggerPlushPoke(
        physicsRef.current,
        localPointerRef.current.x,
        pokeComboStep,
      );
      rigRef.current?.setEyeExpression("squint");
      lastDisplayedExprRef.current = "squint";
      const raf = window.requestAnimationFrame(() => setDisplayedEyeExpr("squint"));
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [pokeSignal, pokeComboStep]);

  // External 5-click *POOF!* transformation spin + cloud burst trigger (from Loading Studio)
  const prevPoofRef = useRef(poofSignal);
  useEffect(() => {
    if (poofSignal > prevPoofRef.current) {
      prevPoofRef.current = poofSignal;
      triggerPlushPoofSpin(physicsRef.current);
      rigRef.current?.setEyeExpression("starry");
      lastDisplayedExprRef.current = "starry";
      const raf = window.requestAnimationFrame(() => {
        triggerPoofBurst();
        setDisplayedEyeExpr("starry");
      });
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [poofSignal]);

  const shouldRenderSvgFallback =
    forceSvgFallback || reducedMotion || webglFailed;

  // Full-viewport cursor tracking (follows cursor anywhere across the screen relative to Kuro's live center)
  useEffect(() => {
    if (shouldRenderSvgFallback || compact || typeof window === "undefined") {
      return;
    }

    const onWindowPointerMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const { x, y } = normalizeViewportPointerToMascot(
        e.clientX,
        e.clientY,
        rect,
        window.innerWidth || 1280,
        window.innerHeight || 800,
      );
      localPointerRef.current = { x, y, active: true };

      // Fast intentional circular cursor orbit around Kuro (~145px) triggers dizzy (@ @) without holding mouse down.
      if (
        !roomRoamModeRef.current &&
        !reducedMotionRef.current &&
        !physicsRef.current.isPulling &&
        physicsRef.current.dizzyTimerSec <= 0
      ) {
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const relX = e.clientX - cx;
        const relY = e.clientY - cy;
        const dist = Math.hypot(relX, relY);
        const nowMs = performance.now();
        const prevMs = hoverOrbitLastMsRef.current || nowMs;
        const dtSec = Math.min(0.25, Math.max(0.008, (nowMs - prevMs) / 1000));
        hoverOrbitLastMsRef.current = nowMs;
        if (dist >= 16 && dist <= 145) {
          const becameDizzy = feedCircularRubSample(physicsRef.current, relX, relY, {
            dtSec,
            minAngularSpeedRadPerSec: 4.2,
            thresholdRad: Math.PI * 3.6,
          });
          if (becameDizzy) {
            onDizzyTriggerRef.current?.();
          }
        } else {
          physicsRef.current.lastDragAngle = null;
        }
      }
    };

    const onWindowPointerReset = () => {
      if (!physicsRef.current.isPulling) {
        localPointerRef.current.active = false;
      }
    };

    const onWindowMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget && !physicsRef.current.isPulling) {
        localPointerRef.current.active = false;
      }
    };

    window.addEventListener("pointermove", onWindowPointerMove, {
      passive: true,
    });
    document.addEventListener("pointerleave", onWindowPointerReset);
    window.addEventListener("mouseout", onWindowMouseOut);
    window.addEventListener("blur", onWindowPointerReset);

    return () => {
      window.removeEventListener("pointermove", onWindowPointerMove);
      document.removeEventListener("pointerleave", onWindowPointerReset);
      window.removeEventListener("mouseout", onWindowMouseOut);
      window.removeEventListener("blur", onWindowPointerReset);
    };
  }, [shouldRenderSvgFallback, compact]);

  useEffect(() => {
    if (shouldRenderSvgFallback) {
      onTelemetryRef.current?.({
        fps: 0,
        triangles: 0,
        drawCalls: 0,
        mode: "svg-fallback",
      });
    }
  }, [shouldRenderSvgFallback]);

  useEffect(() => {
    if (shouldRenderSvgFallback) return;
    const hostEl = canvasHostRef.current;
    if (!hostEl) return;

    const { supported, isSoftwareGl } = detectWebGLSupport();
    if (!supported) {
      const raf = window.requestAnimationFrame(() => setWebglFailed(true));
      onFallbackRef.current?.("webgl-unavailable");
      return () => window.cancelAnimationFrame(raf);
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      const raf = window.requestAnimationFrame(() => setWebglFailed(true));
      onFallbackRef.current?.("webgl-init-error");
      return () => window.cancelAnimationFrame(raf);
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure =
      finishModeRef.current === "plush" ? 0.94 : 1.1;
    renderer.shadowMap.enabled = !compact;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);

    const applyPixelRatio = () => {
      const cap = isSoftwareGl || lowPowerModeRef.current ? 1 : Math.min(1.5, maxDprRef.current);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    };
    applyPixelRatio();

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.touchAction =
      pullEnabledRef.current || roomRoamModeRef.current || homeElasticDragRef.current
        ? "none"
        : "pan-y";
    hostEl.appendChild(canvas);

    // Scene & Camera (hero portrait on Home, extra breathing headroom in roomRoamMode so bulge never clips)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(compact ? 35 : 33, 1, 0.1, 30);
    if (compact) {
      camera.position.set(0, 0.34, 3.65);
      camera.lookAt(0, 0.22, 0);
    } else if (roomRoamMode) {
      camera.position.set(0, 0.04, 5.65);
      camera.lookAt(0, -0.05, 0);
    } else {
      camera.position.set(0, 0.06, 6.85);
      camera.lookAt(0, 0.06, 0);
    }

    // Procedural Studio Environment Map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Warm tactile side-key with soft self-shadows + gentle warm rim lighting
    const hemiLight = new THREE.HemisphereLight(0xf6ead8, 0x2a1d14, 0.54);
    scene.add(hemiLight);

    const warmKeyLight = new THREE.DirectionalLight(0xffe1bc, 2.18);
    warmKeyLight.position.set(-2.9, 3.1, 3.35);
    if (!compact) {
      warmKeyLight.castShadow = true;
      const shadowRes = isSoftwareGl ? 512 : 1024;
      warmKeyLight.shadow.mapSize.set(shadowRes, shadowRes);
      warmKeyLight.shadow.camera.near = 0.5;
      warmKeyLight.shadow.camera.far = 9.5;
      warmKeyLight.shadow.camera.left = -1.65;
      warmKeyLight.shadow.camera.right = 1.65;
      warmKeyLight.shadow.camera.top = 1.65;
      warmKeyLight.shadow.camera.bottom = -1.65;
      warmKeyLight.shadow.bias = -0.0006;
      warmKeyLight.shadow.normalBias = 0.018;
      warmKeyLight.shadow.radius = 3.5;
    }
    scene.add(warmKeyLight);

    const rimLight = new THREE.DirectionalLight(0xf0c589, 0.96);
    rimLight.position.set(3.1, 1.8, -2.5);
    scene.add(rimLight);

    const warmUnderBounce = new THREE.PointLight(0xd99e4e, 0.65, 5.5, 1.8);
    warmUnderBounce.position.set(0.3, -1.65, 1.2);
    scene.add(warmUnderBounce);

    const syncLightingForFinish = (mode: KuroFinishMode) => {
      if (mode === "plush") {
        renderer.toneMappingExposure = 0.94;
        hemiLight.intensity = 0.54;
        warmKeyLight.intensity = 2.18;
        rimLight.color.set("#F2C98A");
        rimLight.intensity = 0.96;
        warmUnderBounce.intensity = 0.65;
      } else {
        renderer.toneMappingExposure = 1.1;
        hemiLight.intensity = 0.95;
        warmKeyLight.intensity = 2.05;
        rimLight.color.set("#52E8FF");
        rimLight.intensity = 1.35;
        warmUnderBounce.intensity = 1.35;
      }
    };
    syncLightingForFinish(finishModeRef.current);

    // Build 100% procedural composite Kuro Mascot Rig
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const rig = buildKuroMascotRig(maxAnisotropy, finishModeRef.current);
    rigRef.current = rig;
    scene.add(rig.root);

    const updateSize = () => {
      if (hostEl.clientWidth < 8 || hostEl.clientHeight < 8) return;
      const w = hostEl.clientWidth;
      const h = hostEl.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      applyPixelRatio();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };
    updateSize();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateSize)
        : null;
    resizeObserver?.observe(hostEl);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let isContextLost = false;
    let isIntersecting = true;
    let isWindowFocused =
      typeof document === "undefined" ? true : document.hasFocus();
    let rafId = 0;
    let timeoutId = 0;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;
    let nextBlinkAtSec = 2.6 + Math.random() * 2.4;
    let blinkTimerSec = -1;
    let appliedExpr: KuroEyeExpression = "normal";
    let appliedFinish: KuroFinishMode = finishModeRef.current;
    let lastSeenExternalTap = tapSignalRefStore.current?.current ?? 0;

    const currentStateMix = {
      smileScaleY: 1,
      smileScaleX: 1,
      eyeGlow: 1.5,
      haloGlow: 0.65,
      tiltZ: 0,
      leanForward: 0,
      eqEnergy: 0.45,
      wallPxSmooth: 0,
      wallPySmooth: 0,
    };

    const perfGuard = createPerformanceGuard();
    perfGuard.start(lastTimeMs);
    const RESUME_GRACE_MS = 4000;
    let resumeGraceUntilMs = lastTimeMs + RESUME_GRACE_MS;

    let fpsFrames = 0;
    let fpsWindowStart = performance.now();
    let lastAppliedLowPower = lowPowerModeRef.current;

    const shouldPauseLoop = () =>
      disposed ||
      isContextLost ||
      !isActiveRef.current ||
      (typeof document !== "undefined" && document.hidden) ||
      !isIntersecting;

    let scheduleNextFrame: () => void = () => {};

    const resumeLoopWithGrace = () => {
      if (shouldPauseLoop()) return;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      const now = performance.now();
      lastTimeMs = now;
      resumeGraceUntilMs = now + RESUME_GRACE_MS;
      perfGuard.start(now);
      fpsFrames = 0;
      fpsWindowStart = now;
      if (hostEl.clientWidth >= 8 && hostEl.clientHeight >= 8) {
        updateSize();
      }
      scheduleNextFrame();
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      onFallbackRef.current?.("webgl-context-lost");
    };
    const handleContextRestored = () => {
      if (disposed) return;
      isContextLost = false;
      onReadyRef.current?.();
      resumeLoopWithGrace();
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (shouldPauseLoop()) return;
          const status = sync
            ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
            : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, compact ? 110 : 80);
          }
        };
        timeoutId = window.setTimeout(poll, 8);
      } else {
        timeoutId = window.setTimeout(cb, compact ? 115 : 85);
      }
    };

    scheduleNextFrame = () => {
      if (shouldPauseLoop()) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else if (lowPowerModeRef.current || compact) {
        timeoutId = window.setTimeout(() => {
          if (!shouldPauseLoop()) {
            rafId = requestAnimationFrame(tick);
          }
        }, 28);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (shouldPauseLoop()) return;

      const nowMs = performance.now();
      const rawDt = (nowMs - lastTimeMs) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.08);
      lastTimeMs = nowMs;
      elapsedSec += dt;

      // Sync external tap signal (if parent triggers a bounce via ref)
      const extTap = tapSignalRefStore.current?.current ?? 0;
      if (extTap !== lastSeenExternalTap) {
        lastSeenExternalTap = extTap;
        triggerPlushPoke(physicsRef.current, 0, 1);
      }

      // Sync exposure & lighting immediately if Plush vs Studio toggled
      if (appliedFinish !== finishModeRef.current) {
        appliedFinish = finishModeRef.current;
        syncLightingForFinish(appliedFinish);
      }

      if (lastAppliedLowPower !== lowPowerModeRef.current) {
        lastAppliedLowPower = lowPowerModeRef.current;
        applyPixelRatio();
        if (hostEl.clientWidth >= 8 && hostEl.clientHeight >= 8) {
          renderer.setSize(hostEl.clientWidth, hostEl.clientHeight, false);
        }
      }

      // 1. Step damped pointer physics (local viewport gaze -> shared hero ref -> external target)
      const heroPointer = pointerFieldRefStore.current?.current;
      const activeInput: KuroInteractionTarget | undefined = localPointerRef.current.active
        ? localPointerRef.current
        : heroPointer?.active
          ? { x: heroPointer.x, y: -heroPointer.y, active: true }
          : externalTargetRef.current;

      pointerStateRef.current = stepPointerState(
        pointerStateRef.current,
        activeInput,
        nowMs,
        dt,
      );

      const rigTargets = computeMascotRigTargets(
        pointerStateRef.current.currentX,
        pointerStateRef.current.currentY,
        pointerStateRef.current.proximity,
        reducedMotionRef.current,
      );

      // 2. Step plush soft-body damped spring physics
      const phys = physicsRef.current;
      stepPlushPhysics(phys, dt, reducedMotionRef.current);

      const ws = wallSquishRef.current;
      const targetPx = Math.max(-1, Math.min(1, ws.px ?? 0));
      const targetPy = Math.max(-1, Math.min(1, ws.py ?? 0));
      const isWallSquishing = Math.hypot(targetPx, targetPy) > 0.04;

      currentStateMix.wallPxSmooth = dampValue(
        currentStateMix.wallPxSmooth,
        targetPx,
        Math.abs(targetPx) > 0.01 ? 22 : 14,
        dt,
      );
      currentStateMix.wallPySmooth = dampValue(
        currentStateMix.wallPySmooth,
        targetPy,
        Math.abs(targetPy) > 0.01 ? 22 : 14,
        dt,
      );

      const activeExpr: KuroEyeExpression = isWallSquishing
        ? "squint"
        : resolveActiveEyeExpression(phys, eyeOverrideRef.current);
      if (activeExpr !== appliedExpr) {
        appliedExpr = activeExpr;
        rig.setEyeExpression(activeExpr);
      }
      if (activeExpr !== lastDisplayedExprRef.current) {
        lastDisplayedExprRef.current = activeExpr;
        setDisplayedEyeExpr(activeExpr);
      }

      // 3. Compute mascot state + stage mood targets
      const currentState = stateRef.current;
      const stageMoodVal = stageMoodRef.current;

      const targetSmileScaleY =
        phys.squintTimerSec > 0 || isWallSquishing
          ? 1.3
          : currentState === "ready"
            ? 1.24
            : currentState === "recovery"
              ? 0.25
              : currentState === "preparing"
                ? 0.9
                : 1.0;
      const targetSmileScaleX =
        phys.squintTimerSec > 0 || isWallSquishing
          ? 1.12
          : currentState === "ready"
            ? 1.08
            : currentState === "listening"
              ? 1.04
              : currentState === "recovery"
                ? 0.88
                : 1.0;
      const targetEyeGlow =
        activeExpr === "starry"
          ? 1.95
          : currentState === "listening"
            ? 1.72
            : currentState === "ready"
              ? 1.85
              : currentState === "recovery"
                ? 1.1
                : 1.45;
      const targetHaloGlow =
        stageMoodVal === 5
          ? 1.05
          : currentState === "ready"
            ? 1.0
            : currentState === "preparing"
              ? 0.8
              : 0.62;

      const stageTiltZ =
        stageMoodVal === 1
          ? 0.1 + Math.sin(elapsedSec * 1.4) * 0.04
          : stageMoodVal === 4
            ? Math.sin(elapsedSec * 4.4) * 0.07
            : currentState === "listening"
              ? 0.055
              : currentState === "recovery"
                ? -0.065
                : 0;
      const stageNodPitch =
        stageMoodVal === 3
          ? Math.sin(elapsedSec * 5.2) * 0.085
          : stageMoodVal === 4
            ? Math.abs(Math.sin(elapsedSec * 4.4)) * 0.055
            : 0;
      const targetLeanForward =
        stageMoodVal === 1
          ? 0.05
          : currentState === "listening"
            ? 0.065
            : currentState === "ready"
              ? -0.03
              : 0;
      const targetEqEnergy =
        stageMoodVal === 4
          ? 1.25
          : stageMoodVal === 5 || stageMoodVal === 6
            ? 0.95
            : currentState === "preparing"
              ? 1.0
              : currentState === "listening"
                ? 0.78
                : currentState === "ready"
                  ? 0.68
                  : currentState === "recovery"
                    ? 0.22
                    : 0.42;

      currentStateMix.smileScaleY = dampValue(currentStateMix.smileScaleY, targetSmileScaleY, 7, dt);
      currentStateMix.smileScaleX = dampValue(currentStateMix.smileScaleX, targetSmileScaleX, 7, dt);
      currentStateMix.eyeGlow = dampValue(currentStateMix.eyeGlow, targetEyeGlow, 6, dt);
      currentStateMix.haloGlow = dampValue(currentStateMix.haloGlow, targetHaloGlow, 5, dt);
      currentStateMix.tiltZ = dampValue(currentStateMix.tiltZ, stageTiltZ, 5.5, dt);
      currentStateMix.leanForward = dampValue(currentStateMix.leanForward, targetLeanForward, 5, dt);
      currentStateMix.eqEnergy = dampValue(currentStateMix.eqEnergy, targetEqEnergy, 6, dt);

      // 4. Natural randomized blink every 4-7 seconds (normal eyes only)
      if (blinkTimerSec < 0 && elapsedSec >= nextBlinkAtSec) {
        blinkTimerSec = 0;
      }
      let blinkScaleY = 1;
      if (blinkTimerSec >= 0) {
        blinkTimerSec += dt;
        const blinkDur = 0.17;
        if (blinkTimerSec >= blinkDur) {
          blinkTimerSec = -1;
          nextBlinkAtSec = elapsedSec + 4.0 + Math.random() * 3.0;
        } else if (activeExpr === "normal") {
          const p = blinkTimerSec / blinkDur;
          blinkScaleY = 1 - Math.sin(p * Math.PI) * 0.92;
        }
      }

      // 5. Plush soft-body squash/stretch + simultaneous X/Y wall & 4-corner wedge squish
      const squashVal = Math.max(-0.28, Math.min(0.32, phys.squash.value));
      const scaleY = 1 + squashVal;
      const scaleX = 1 / Math.sqrt(Math.max(0.68, scaleY));
      const scaleZ = scaleX;

      const sx = currentStateMix.wallPxSmooth;
      const sy = currentStateMix.wallPySmooth;
      const wAmt = Math.min(1, Math.hypot(sx, sy));
      const cornerMix = Math.min(1, Math.min(Math.abs(sx), Math.abs(sy)) * 1.4);
      const wallDef = computeWallSquishScale(sx, sy);

      const trembleFactor =
        !reducedMotionRef.current && wAmt > 0.48
          ? ((wAmt - 0.48) / 0.52) * (0.6 + cornerMix * 0.4)
          : 0;
      const trembleX =
        trembleFactor > 0 ? Math.sin(elapsedSec * 58) * 0.024 * trembleFactor : 0;
      const trembleY =
        trembleFactor > 0 ? Math.cos(elapsedSec * 67) * 0.02 * trembleFactor : 0;
      const trembleRotZ =
        trembleFactor > 0 ? Math.sin(elapsedSec * 52) * 0.05 * trembleFactor : 0;

      rig.root.scale.set(wallDef.scaleX, wallDef.scaleY, wallDef.scaleZ);
      rig.root.position.set(
        trembleX,
        (1 - wallDef.scaleY) * -0.045 + trembleY,
        0,
      );

      const shakeOffYaw =
        phys.shakeOffTimerSec > 0
          ? Math.sin(phys.shakeOffTimerSec * 36) *
            0.22 *
            (phys.shakeOffTimerSec / 0.52)
          : 0;
      const celebrateHopY =
        phys.celebrateTimerSec > 0
          ? Math.abs(Math.sin(phys.celebrateTimerSec * 7.2)) *
            0.22 *
            Math.min(1, phys.celebrateTimerSec)
          : 0;
      const stageBeatBobY =
        stageMoodVal === 4
          ? Math.abs(Math.sin(elapsedSec * 4.4)) * 0.07
          : stageMoodVal === 6
            ? Math.abs(Math.sin(elapsedSec * 3.6)) * 0.09
            : 0;

      const floatSpeed = currentState === "preparing" ? 2.4 : 1.45;
      const floatDamp = 1 - Math.min(1, wAmt * 1.4);
      const floatY = Math.sin(elapsedSec * floatSpeed) * 0.036 * floatDamp;
      const preparingYaw =
        currentState === "preparing" ? Math.sin(elapsedSec * 2.1) * 0.064 : 0;

      const sp = Math.max(0, Math.min(1, splashProgressRef.current));
      const easeOutBack = 1 - Math.pow(1 - sp, 3);
      const bodyAssembleY = (1 - easeOutBack) * -0.45;
      const headsetAssembleY = (1 - easeOutBack) * 0.55;
      const haloAssembleScale = 0.35 + easeOutBack * 0.65;

      const pullStretch = phys.isPulling ? Math.min(1.25, phys.pullTension) : 0;
      const isHomeDragActive =
        homeElasticDragRef.current && !pullEnabledRef.current && phys.isPulling;
      const pullShiftX = phys.isPulling
        ? isHomeDragActive
          ? Math.max(-0.34, Math.min(0.34, phys.pullX * Math.min(0.85, pullStretch) * 0.34))
          : phys.pullX * pullStretch * 0.42
        : 0;
      const maxDownY = 0.14;
      const maxUpY = 0.2;
      const pullShiftY = phys.isPulling
        ? isHomeDragActive
          ? Math.max(-maxDownY, Math.min(maxUpY, phys.pullY * Math.min(0.85, pullStretch) * 0.24))
          : phys.pullY * pullStretch * 0.32
        : 0;

      const poofProgress =
        phys.poofSpinTimerSec > 0
          ? 1 - phys.poofSpinTimerSec / POOF_SPIN_DURATION_SEC
          : 0;
      const poofSpinYaw =
        poofProgress > 0
          ? (1 - Math.pow(1 - poofProgress, 3)) * Math.PI * 2 +
            Math.sin(poofProgress * Math.PI) * 0.22
          : 0;
      const poofPopHopY =
        poofProgress > 0 ? Math.sin(poofProgress * Math.PI) * 0.24 : 0;

      // Non-repeating varied click reactions (squish-pop, hop-twirl, shy-lean, giggle-wiggle, camera-boop)
      let reactHopY = 0;
      let reactYaw = 0;
      let reactPitch = 0;
      let reactTiltZ = 0;
      let reactZ = 0;
      if (phys.activePokeReaction && phys.pokeReactionTimerSec > 0) {
        const dur = Math.max(0.2, phys.pokeReactionDurationSec);
        const p = Math.max(0, Math.min(1, 1 - phys.pokeReactionTimerSec / dur));
        const env = Math.sin(p * Math.PI);
        const rSign = phys.pokeReactionSign || 1;
        switch (phys.activePokeReaction) {
          case "squish-pop":
            reactHopY = Math.sin(p * Math.PI * 2) * 0.055 * (1 - p);
            break;
          case "hop-twirl":
            reactHopY = env * 0.26;
            reactYaw = (1 - Math.pow(1 - p, 2.4)) * Math.PI * 2 * rSign;
            break;
          case "shy-lean":
            reactPitch = -env * 0.22;
            reactTiltZ = env * 0.18 * -rSign;
            reactZ = -env * 0.22;
            break;
          case "giggle-wiggle":
            reactYaw = Math.sin(p * Math.PI * 4) * 0.28 * (1 - p * 0.65);
            reactTiltZ = Math.sin(p * Math.PI * 4) * 0.16 * (1 - p * 0.65);
            break;
          case "camera-boop":
            reactZ = env * 0.48;
            reactPitch = env * 0.14;
            reactHopY = env * 0.08;
            break;
        }
      }

      const dizzyWobbleZ =
        phys.dizzyTimerSec > 0 ? Math.sin(elapsedSec * 9.5) * 0.14 : 0;

      const pivotY =
        floatY +
        bodyAssembleY +
        celebrateHopY +
        poofPopHopY +
        reactHopY +
        stageBeatBobY * floatDamp +
        phys.leanY.value * 0.24 +
        pullShiftY * 0.42 +
        squashVal * 0.12;
      rig.micPivot.position.set(
        phys.leanX.value * 0.28 + pullShiftX * 0.42,
        pivotY,
        reactZ,
      );
      rig.micPivot.rotation.set(
        rigTargets.headPitchRad +
          currentStateMix.leanForward +
          stageNodPitch +
          reactPitch -
          phys.leanY.value * 0.22,
        rigTargets.headYawRad +
          preparingYaw +
          shakeOffYaw +
          poofSpinYaw +
          reactYaw +
          phys.twistZ.value * 0.22,
        currentStateMix.tiltZ +
          reactTiltZ +
          dizzyWobbleZ -
          phys.leanX.value * 0.24 +
          phys.twistZ.value * 0.24 +
          wallDef.cornerTiltZ +
          trembleRotZ,
      );
      rig.micPivot.scale.set(scaleX, scaleY, scaleZ);

      // Clean volume-preserving drag deformation (never balloon-stretch on Home drag!)
      if (isHomeDragActive) {
        const dragSquashY = Math.max(0.96, Math.min(1.04, 1 - Math.abs(pullShiftX) * 0.08 + Math.abs(pullShiftY) * 0.06));
        const dragSquashX = 1 / Math.sqrt(dragSquashY);
        rig.bodyGroup.position.set(
          pullShiftX * 0.32 + wallDef.puffX,
          pullShiftY * 0.26 + wallDef.puffY,
          0,
        );
        rig.bodyGroup.scale.set(dragSquashX, dragSquashY, 1);
        rig.yokeGroup.position.set(pullShiftX * 0.16, pullShiftY * 0.14, 0);
        rig.yokeGroup.rotation.z = phys.leanX.value * 0.1 - pullShiftX * 0.14;
      } else {
        const subtleBodyScaleY = 1 + Math.min(0.04, Math.abs(pullShiftY) * 0.08);
        const subtleBodyScaleX = 1 / Math.sqrt(subtleBodyScaleY);
        rig.bodyGroup.position.set(
          pullShiftX * 0.36 + wallDef.puffX,
          pullShiftY * 0.3 + wallDef.puffY,
          0,
        );
        rig.bodyGroup.scale.set(subtleBodyScaleX, subtleBodyScaleY, 1);
        rig.yokeGroup.position.set(pullShiftX * 0.12, pullShiftY * 0.12, 0);
        rig.yokeGroup.rotation.z = phys.leanX.value * 0.12 - pullShiftX * 0.16;
      }

      rig.headsetGroup.position.set(0, headsetAssembleY, 0);
      rig.headsetGroup.rotation.set(0, 0, 0);
      const earTipBounce = Math.max(
        -0.06,
        Math.min(0.06, phys.earFlop.value * 0.14),
      );
      rig.catEarsGroup.rotation.x = earTipBounce + wAmt * 0.04;
      rig.catEarsGroup.rotation.z = -earTipBounce * 0.45;

      const haloSpinSpeed =
        appliedFinish === "plush"
          ? 0.05
          : currentState === "preparing"
            ? 0.55
            : 0.22;
      const desiredHaloY =
        -1.155 +
        rigTargets.haloOffsetY * 0.26 * floatDamp +
        floatY * 0.55 +
        pullShiftY * 0.16;
      // Hard vertical clearance floor so Kuro's chin/yoke never clips into the gold ring
      const bodyBottomFloorY = pivotY + rig.bodyGroup.position.y * scaleY - 1.07 * scaleY;
      const safeHaloY = Math.min(desiredHaloY, bodyBottomFloorY - 0.08);
      rig.haloGroup.position.set(
        rigTargets.haloOffsetX * 0.42 * floatDamp + pullShiftX * 0.18,
        safeHaloY,
        -0.01,
      );
      rig.haloGroup.rotation.set(
        phys.ringWobbleX.value * 0.22 * floatDamp,
        elapsedSec * haloSpinSpeed,
        phys.ringWobbleZ.value * 0.22 * floatDamp,
      );
      rig.haloGroup.scale.setScalar(haloAssembleScale);

      const showSparks =
        showOrbitSparksRef.current ||
        phys.celebrateTimerSec > 0 ||
        stageMoodVal === 1 ||
        stageMoodVal === 6;
      rig.sparksGroup.visible = showSparks;
      if (showSparks) {
        rig.sparksGroup.rotation.y =
          elapsedSec * (stageMoodVal === 6 ? 1.85 : 0.95);
        rig.sparksGroup.rotation.z = Math.sin(elapsedSec * 1.4) * 0.16;
        const sparkPulse = 0.92 + Math.sin(elapsedSec * 4.2) * 0.1;
        rig.sparksGroup.scale.setScalar(sparkPulse);
      }

      const eyeBreath = 1 + Math.sin(elapsedSec * 2.1) * 0.022;
      rig.eyesGroup.position.set(
        rigTargets.eyeOffsetX,
        0.26 + rigTargets.eyeOffsetY,
        0.624,
      );
      const eyeReveal = Math.max(0.01, Math.min(1, (sp - 0.32) / 0.4));
      const starryPulse =
        activeExpr === "starry" ? 1 + Math.sin(elapsedSec * 9.5) * 0.1 : 1;
      const cornerEyeSqueezeX =
        activeExpr === "squint" ? 1 + cornerMix * wAmt * 0.18 : 1;
      const cornerEyeSqueezeY =
        activeExpr === "squint" ? 1 - cornerMix * wAmt * 0.16 : 1;

      rig.leftEyePivot.scale.set(
        eyeBreath * eyeReveal * starryPulse * cornerEyeSqueezeX,
        eyeBreath * blinkScaleY * eyeReveal * starryPulse * cornerEyeSqueezeY,
        1,
      );
      rig.rightEyePivot.scale.set(
        eyeBreath * eyeReveal * starryPulse * cornerEyeSqueezeX,
        eyeBreath * blinkScaleY * eyeReveal * starryPulse * cornerEyeSqueezeY,
        1,
      );

      if (activeExpr === "dizzy") {
        rig.leftEyeExpressions.dizzy.rotation.z = elapsedSec * 7.2;
        rig.rightEyeExpressions.dizzy.rotation.z = -elapsedSec * 7.2;
      } else if (activeExpr === "starry") {
        rig.leftEyeExpressions.starry.rotation.z = Math.sin(elapsedSec * 3.8) * 0.14;
        rig.rightEyeExpressions.starry.rotation.z = -Math.sin(elapsedSec * 3.8) * 0.14;
      }

      if (appliedFinish === "plush") {
        rig.eyeMaterial.emissiveIntensity =
          0.09 +
          (activeExpr === "starry" ? 0.1 : 0) +
          rigTargets.smileGlowBoost * 0.03;
        rig.eyeGlowMaterial.opacity = 0;
        rig.smileMaterial.emissiveIntensity =
          0.08 + rigTargets.smileGlowBoost * 0.03;
        rig.smileGlowMaterial.opacity = 0;
        rig.earcupAccentMaterial.emissiveIntensity =
          stageMoodVal === 4
            ? 0.2 + Math.abs(Math.sin(elapsedSec * 4.4)) * 0.12
            : 0.1;
        rig.haloMaterial.emissiveIntensity = 0.02;
        rig.haloUnderGlowMaterial.opacity = 0.12;
      } else {
        const eyeEmissive =
          currentStateMix.eyeGlow * 0.62 +
          Math.sin(elapsedSec * 2.1) * 0.06 +
          rigTargets.smileGlowBoost * 0.16;
        rig.eyeMaterial.emissiveIntensity = eyeEmissive;
        rig.eyeGlowMaterial.opacity = 0.42 + rigTargets.smileGlowBoost * 0.16;
        rig.smileMaterial.emissiveIntensity =
          0.86 +
          rigTargets.smileGlowBoost * 0.24 +
          Math.sin(elapsedSec * 3.1) * 0.08;
        rig.smileGlowMaterial.opacity = 0.24 + rigTargets.smileGlowBoost * 0.18;
        const earBeatGlow =
          stageMoodVal === 4
            ? 1.45 + Math.abs(Math.sin(elapsedSec * 4.4)) * 0.85
            : currentState === "listening"
              ? 1.15
              : 0.72;
        rig.earcupAccentMaterial.emissiveIntensity =
          earBeatGlow + rigTargets.smileGlowBoost * 0.25;
        rig.haloMaterial.emissiveIntensity =
          currentStateMix.haloGlow + Math.sin(elapsedSec * 1.6) * 0.08;
        rig.haloUnderGlowMaterial.opacity =
          0.34 + (currentState === "ready" ? 0.2 : 0) + Math.sin(elapsedSec * 1.6) * 0.05;
      }

      const pokeSmileBounce =
        phys.squintTimerSec > 0 || isWallSquishing
          ? 1 + Math.sin(elapsedSec * 18) * 0.14
          : 1;
      const smileShimmer =
        (1 +
          Math.sin(elapsedSec * (currentState === "preparing" ? 5.2 : 2.8)) *
            (0.05 + rigTargets.smileGlowBoost * 0.06)) *
        pokeSmileBounce;
      const smileReveal = Math.max(0.01, Math.min(1, (sp - 0.45) / 0.4));
      rig.smileGroup.position.set(
        rigTargets.eyeOffsetX * 0.45,
        0.045 + rigTargets.eyeOffsetY * 0.35,
        0.618,
      );
      rig.smileGroup.scale.set(
        currentStateMix.smileScaleX * smileReveal,
        currentStateMix.smileScaleY * smileShimmer * smileReveal,
        1,
      );

      const eqPos = rig.eqBarBasePositions;
      for (let i = 0; i < eqPos.length; i++) {
        const bar = eqPos[i];
        const wave =
          0.55 +
          0.45 *
            Math.sin(
              elapsedSec * (2.6 + currentStateMix.eqEnergy * 3.5) + i * 0.85,
            );
        const syBar = Math.max(
          0.25,
          bar.baseScale * (0.45 + wave * (0.4 + currentStateMix.eqEnergy * 0.7)),
        );
        _eqDummy.position.set(bar.x, bar.y, bar.z);
        _eqDummy.rotation.set(0, 0, 0);
        _eqDummy.scale.set(1, syBar, 1);
        _eqDummy.updateMatrix();
        rig.eqBarsMesh.setMatrixAt(i, _eqDummy.matrix);
      }
      rig.eqBarsMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      // Never count unfocused Chromium rAF throttling or resume spikes as slow GPU!
      const isFocusedActive =
        isWindowFocused &&
        (typeof document === "undefined" ? true : !document.hidden) &&
        isIntersecting &&
        rawDt <= 0.25;
      if (!isSoftwareGl && !lowPowerModeRef.current && !compact) {
        if (isFocusedActive && nowMs >= resumeGraceUntilMs) {
          const perfStatus = perfGuard.recordFrame(nowMs, "active");
          if (perfStatus.downgraded) {
            disposed = true;
            cancelAnimationFrame(rafId);
            clearTimeout(timeoutId);
            setWebglFailed(true);
            onFallbackRef.current?.("low-fps");
            return;
          }
        } else {
          perfGuard.recordFrame(nowMs, "idle");
        }
      }

      fpsFrames++;
      const fpsElapsed = nowMs - fpsWindowStart;
      if (fpsElapsed >= 500) {
        const fps = Math.round((fpsFrames * 1000) / fpsElapsed);
        onTelemetryRef.current?.({
          fps,
          triangles: renderer.info.render.triangles,
          drawCalls: renderer.info.render.calls,
          mode: isSoftwareGl ? "software-webgl" : "webgl",
        });
        fpsFrames = 0;
        fpsWindowStart = nowMs;
      }

      scheduleNextFrame();
    };

    const handleWindowFocus = () => {
      isWindowFocused = true;
      resumeLoopWithGrace();
    };
    const handleWindowBlur = () => {
      isWindowFocused = false;
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        clearTimeout(timeoutId);
      } else {
        resumeLoopWithGrace();
      }
    };
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (!roomRoamMode && typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const visibleNow = entries.some((entry) => entry.isIntersecting);
          const wasIntersecting = isIntersecting;
          isIntersecting = visibleNow;
          if (!visibleNow) {
            cancelAnimationFrame(rafId);
            clearTimeout(timeoutId);
          } else if (!wasIntersecting && !disposed && !isContextLost && isActiveRef.current && !document.hidden) {
            resumeLoopWithGrace();
          }
        },
        { threshold: 0.01 },
      );
      intersectionObserver.observe(hostEl);
    }

    syncActiveLoopRef.current = () => {
      if (isActiveRef.current) {
        const rect = hostEl.getBoundingClientRect();
        if (rect.width >= 8 && rect.height >= 8) {
          isIntersecting = true;
        }
      }
      if (shouldPauseLoop()) {
        cancelAnimationFrame(rafId);
        clearTimeout(timeoutId);
      } else {
        resumeLoopWithGrace();
      }
    };

    onReadyRef.current?.();
    if (isActiveRef.current) {
      tick();
    }

    return () => {
      disposed = true;
      syncActiveLoopRef.current = null;
      rigRef.current = null;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      rig.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === hostEl) {
        hostEl.removeChild(canvas);
      }
    };
  }, [shouldRenderSvgFallback, compact, roomRoamMode]);

  const resetPullState = () => {
    const phys = physicsRef.current;
    phys.isPulling = false;
    phys.pullX = 0;
    phys.pullY = 0;
    phys.pullTension = 0;
    phys.lastDragAngle = null;
    if (elasticDraggingRef.current) {
      elasticDraggingRef.current = false;
      const el = stageRef.current;
      if (el) {
        el.dataset.homeDragging = "false";
        el.style.transition = reducedMotionRef.current
          ? "none"
          : "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)";
        el.style.transform = "translate3d(0px, 0px, 0)";
      }
    }
    if (lastReportedTensionRef.current !== 0) {
      lastReportedTensionRef.current = 0;
      onPullTensionRef.current?.(0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const { x, y } = normalizePointerToStage(e.clientX, e.clientY, rect);
    localPointerRef.current = { x, y, active: true };

    if (roomRoamModeRef.current) return;

    const start = pointerDownPosRef.current;
    if (!start || escapedDuringDragRef.current) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const phys = physicsRef.current;

    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const becameDizzy = feedCircularRubSample(
      phys,
      e.clientX - centerX,
      e.clientY - centerY,
    );
    if (becameDizzy) {
      onDizzyTriggerRef.current?.();
    }

    if (homeElasticDragRef.current && !pullEnabledRef.current) {
      const rawDist = Math.hypot(dx, dy);
      if (rawDist > 6) {
        const maxElasticPx = 42;
        const clampedMag = maxElasticPx * Math.tanh(rawDist / 85);
        const dirX = dx / rawDist;
        const dirY = dy / rawDist;
        const offX = dirX * clampedMag;
        const offY = Math.min(16, dirY * clampedMag);
        elasticDraggingRef.current = true;
        el.dataset.homeDragging = "true";
        el.style.transition = "none";
        el.style.transform = `translate3d(${offX.toFixed(1)}px, ${offY.toFixed(1)}px, 0)`;
        phys.isPulling = true;
        phys.pullX = dirX;
        phys.pullY = -dirY;
        phys.pullTension = Math.min(1.05, rawDist / 85);
        phys.squintTimerSec = Math.max(phys.squintTimerSec, 0.16);
      }
      return;
    }

    if (pullEnabledRef.current) {
      const pullEval = evaluatePullToEscape(dx, dy, pullThresholdRef.current);
      if (pullEval.tension > 0.14) {
        phys.isPulling = true;
        phys.pullX = pullEval.normX;
        phys.pullY = pullEval.normY;
        phys.pullTension = pullEval.tension;
        if (Math.abs(pullEval.tension - lastReportedTensionRef.current) > 0.04) {
          lastReportedTensionRef.current = pullEval.tension;
          onPullTensionRef.current?.(pullEval.tension);
        }

        if (pullEval.shouldEscape) {
          escapedDuringDragRef.current = true;
          resetPullState();
          pointerDownPosRef.current = null;
          if (activePointerIdRef.current !== null) {
            try {
              el.releasePointerCapture(activePointerIdRef.current);
            } catch {
              // ignore
            }
            activePointerIdRef.current = null;
          }
          const vw = Math.max(320, window.innerWidth || 1280);
          const vh = Math.max(480, window.innerHeight || 800);
          onEscapeFrameRef.current?.({
            x: Math.max(0.14, Math.min(0.86, e.clientX / vw)),
            y: Math.max(0.16, Math.min(0.8, e.clientY / vh)),
          });
        }
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const { x, y } = normalizePointerToStage(e.clientX, e.clientY, rect);
    localPointerRef.current = { x, y, active: true };
    pointerStateRef.current.targetX = x;
    pointerStateRef.current.targetY = y;

    if (roomRoamModeRef.current) return;

    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    escapedDuringDragRef.current = false;
    physicsRef.current.lastDragAngle = null;

    if (pullEnabledRef.current || homeElasticDragRef.current) {
      try {
        el.setPointerCapture(e.pointerId);
        activePointerIdRef.current = e.pointerId;
      } catch {
        // ignore
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (roomRoamModeRef.current) return;

    const nowMs = performance.now();
    const el = stageRef.current;

    if (activePointerIdRef.current !== null && el) {
      try {
        el.releasePointerCapture(activePointerIdRef.current);
      } catch {
        // ignore
      }
      activePointerIdRef.current = null;
    }

    if (e.pointerType === "touch" || e.pointerType === "pen") {
      pointerStateRef.current.touchHoldUntilMs = nowMs + TOUCH_HOLD_DEFAULT_MS;
      localPointerRef.current.active = false;
    }

    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;

    if (physicsRef.current.isPulling && !escapedDuringDragRef.current) {
      physicsRef.current.squash.velocity -= 4.2;
      physicsRef.current.earFlop.velocity += 5.2;
    }
    resetPullState();

    if (start && !escapedDuringDragRef.current) {
      const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (dist <= 16 && nowMs - lastPokeClickMsRef.current >= 45) {
        lastPokeClickMsRef.current = nowMs;
        const combo = registerKuroPokeCombo(poofComboRef.current, nowMs);
        poofComboRef.current = combo.next;

        if (combo.triggered) {
          triggerPlushPoofSpin(physicsRef.current);
          triggerPoofBurst();
          rigRef.current?.setEyeExpression("starry");
          lastDisplayedExprRef.current = "starry";
          setDisplayedEyeExpr("starry");
          onPoofTransformRef.current?.();
        } else {
          const pickedReaction = triggerPlushPoke(
            physicsRef.current,
            localPointerRef.current.x,
            combo.step,
          );
          setLastPokeReaction(pickedReaction);
          const nextExpr = resolveActiveEyeExpression(physicsRef.current, eyeOverrideRef.current);
          rigRef.current?.setEyeExpression(nextExpr);
          lastDisplayedExprRef.current = nextExpr;
          setDisplayedEyeExpr(nextExpr);
          if (nowMs - lastTapMsRef.current >= MASCOT_TAP_THROTTLE_MS) {
            lastTapMsRef.current = nowMs;
            onMascotTapRef.current?.();
          }
        }
      }
    }
    escapedDuringDragRef.current = false;
  };

  const handlePointerLeave = () => {
    if (!physicsRef.current.isPulling && !roomRoamModeRef.current) {
      pointerDownPosRef.current = null;
      physicsRef.current.lastDragAngle = null;
    }
  };

  const handlePointerCancel = () => {
    pointerDownPosRef.current = null;
    escapedDuringDragRef.current = false;
    resetPullState();
  };

  const handleKeyboardTap = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const nowMs = performance.now();
      const combo = registerKuroPokeCombo(poofComboRef.current, nowMs);
      poofComboRef.current = combo.next;
      if (combo.triggered) {
        triggerPlushPoofSpin(physicsRef.current);
        triggerPoofBurst();
        rigRef.current?.setEyeExpression("starry");
        lastDisplayedExprRef.current = "starry";
        setDisplayedEyeExpr("starry");
        onPoofTransformRef.current?.();
      } else {
        triggerPlushPoke(physicsRef.current, 0, combo.step);
        rigRef.current?.setEyeExpression("squint");
        lastDisplayedExprRef.current = "squint";
        setDisplayedEyeExpr("squint");
        if (nowMs - lastTapMsRef.current >= MASCOT_TAP_THROTTLE_MS) {
          lastTapMsRef.current = nowMs;
          onMascotTapRef.current?.();
        }
      }
    }
  };

  if (shouldRenderSvgFallback) {
    return (
      <KuroMascotSvg
        state={normalizedState}
        finishMode={finishMode}
        eyeExpressionOverride={
          wallSquish?.edge && wallSquish.amount > 0.06
            ? "squint"
            : eyeExpressionOverride
        }
        reducedMotion={reducedMotion}
        enableParallax={!reducedMotion && !roomRoamMode}
        interactive={!roomRoamMode}
        onClick={roomRoamMode ? undefined : onMascotTap}
        ariaLabel={activationLabel ?? KURO_MASCOT_COPY.activationLabel}
        className={className}
      />
    );
  }

  return (
    <div
      ref={stageRef}
      role={roomRoamMode ? undefined : "button"}
      tabIndex={roomRoamMode ? undefined : 0}
      aria-label={
        roomRoamMode
          ? undefined
          : activationLabel ??
            "Kuro studio companion. Tap to squish, tap 5 times to poof-transform, or press Enter for a new prompt."
      }
      data-kuro-mascot-renderer="three"
      data-testid={compact ? "kuro-mascot-mini" : "kuro-mascot-3d"}
      data-mascot-state={normalizedState}
      data-finish-mode={finishMode}
      data-eye-expression={displayedEyeExpr}
      data-poke-reaction={lastPokeReaction}
      data-home-dragging="false"
      data-wall-squish={
        wallSquish?.corner
          ? `${wallSquish.corner}:${wallSquish.amount.toFixed(2)}`
          : wallSquish?.edge
            ? `${wallSquish.edge}:${wallSquish.amount.toFixed(2)}`
            : "none"
      }
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onKeyDown={roomRoamMode ? undefined : handleKeyboardTap}
      className={`relative h-full w-full select-none ${
        roomRoamMode
          ? ""
          : "cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#32C5E9]/60 rounded-full"
      } ${className}`}
      style={{
        touchAction: pullToEscapeEnabled || roomRoamMode || homeElasticDrag ? "none" : "pan-y",
      }}
    >
      <div
        ref={canvasHostRef}
        className="h-full w-full"
        style={{
          touchAction: pullToEscapeEnabled || roomRoamMode || homeElasticDrag ? "none" : "pan-y",
        }}
      />

      {/* 5-Click *POOF!* Stylized SVG Smoke Clouds, Twin-Star Sparkles & Speed Arcs */}
      {poofBurstId > 0 && !compact ? (
        <KuroPoofBurstSvg burstKey={poofBurstId} reducedMotion={reducedMotion} />
      ) : null}
    </div>
  );
}
