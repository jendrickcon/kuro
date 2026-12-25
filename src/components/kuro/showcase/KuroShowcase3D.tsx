import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  buildKuroMascotRig,
  type KuroMascotRig,
} from "@/lib/experience/mascot-3d/plush-geometry";
import type { KuroFinishMode } from "@/lib/experience/mascot-3d/types";
import type { KuroFaceExpression, KuroSolvedPose } from "@/lib/showcase/kuro-rig";
import { KuroRigActor } from "./KuroRigActor";

export interface KuroShowcase3DProps {
  pose: KuroSolvedPose;
  finishMode?: KuroFinishMode;
  t: number;
  reducedMotion?: boolean;
  className?: string;
  /** Optional drag-to-orbit callback for interactive Kuro Rig Studio */
  onDragOrbit?: (deltaYawDeg: number, deltaPitchDeg: number) => void;
  /** Camera distance multiplier (default 1.0; smaller = larger Kuro in frame) */
  cameraZoom?: number;
  /** When true, keeps the WebGL context warm in memory without scheduling renders */
  paused?: boolean;
  /** When true, renders the WebGL canvas at crisp low-res nearest-neighbor pixels (Space scene) */
  pixelated?: boolean;
}

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === "undefined") {
    return { supported: false, isSoftwareGl: false };
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl2") as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl") as WebGLRenderingContext | null);
    if (!gl) return { supported: false, isSoftwareGl: false };

    let rendererStr = "";
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      rendererStr = String(
        gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || ""
      ).toLowerCase();
    } else {
      rendererStr = String(gl.getParameter(gl.RENDERER) || "").toLowerCase();
    }

    const isSoftwareGl =
      rendererStr.includes("swiftshader") ||
      rendererStr.includes("llvmpipe") ||
      rendererStr.includes("software") ||
      rendererStr.includes("mesa offscreen") ||
      rendererStr.includes("warp");

    const loseExt = gl.getExtension("WEBGL_lose_context");
    loseExt?.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

type Base3DExpr = "normal" | "squint" | "dizzy" | "starry" | "happy" | "sleepy";

function setSingleEyeNode(
  nodes: KuroMascotRig["leftEyeExpressions"],
  expr: Base3DExpr
): void {
  nodes.normal.visible = expr === "normal";
  nodes.squint.visible = expr === "squint";
  nodes.dizzy.visible = expr === "dizzy";
  nodes.starry.visible = expr === "starry";
  nodes.happy.visible = expr === "happy";
  nodes.sleepy.visible = expr === "sleepy";
}

function apply12FaceExpression(
  rig: KuroMascotRig,
  expr: KuroFaceExpression
): {
  eyeScaleX: number;
  eyeScaleY: number;
  leftRotZ: number;
  rightRotZ: number;
  eyeGlow: number;
} {
  let left: Base3DExpr = "normal";
  let right: Base3DExpr = "normal";
  let eyeScaleX = 1;
  let eyeScaleY = 1;
  let leftRotZ = 0;
  let rightRotZ = 0;
  let eyeGlow = 1.65;

  switch (expr) {
    case "happy":
      left = "happy";
      right = "happy";
      eyeGlow = 1.85;
      break;
    case "starry":
      left = "starry";
      right = "starry";
      eyeScaleX = 1.08;
      eyeScaleY = 1.08;
      eyeGlow = 2.25;
      break;
    case "wink_left":
      left = "happy";
      right = "normal";
      eyeGlow = 1.9;
      break;
    case "wink_right":
      left = "normal";
      right = "happy";
      eyeGlow = 1.9;
      break;
    case "mischievous":
      left = "squint";
      right = "happy";
      leftRotZ = -0.14;
      rightRotZ = 0.08;
      eyeGlow = 1.95;
      break;
    case "surprised":
      left = "normal";
      right = "normal";
      eyeScaleX = 1.2;
      eyeScaleY = 1.28;
      eyeGlow = 2.1;
      break;
    case "excited":
      left = "starry";
      right = "starry";
      eyeScaleX = 1.15;
      eyeScaleY = 1.15;
      eyeGlow = 2.35;
      break;
    case "squint":
      left = "squint";
      right = "squint";
      break;
    case "determined":
      left = "squint";
      right = "squint";
      leftRotZ = -0.18;
      rightRotZ = 0.18;
      eyeGlow = 2.05;
      break;
    case "dizzy":
      left = "dizzy";
      right = "dizzy";
      break;
    case "sleepy":
      left = "sleepy";
      right = "sleepy";
      eyeGlow = 1.15;
      break;
    case "normal":
    default:
      left = "normal";
      right = "normal";
      break;
  }

  setSingleEyeNode(rig.leftEyeExpressions, left);
  setSingleEyeNode(rig.rightEyeExpressions, right);
  return { eyeScaleX, eyeScaleY, leftRotZ, rightRotZ, eyeGlow };
}

/**
 * Prop-driven real Three.js 3D Fluffy Plush / Studio Kuro renderer.
 * Synchronizes deterministically to KuroSolvedPose (full 360° yaw, pitch, roll,
 * squash-and-stretch, independent cat ear physics, floating gold ring lag,
 * all 12 visor expressions, animated EQ bars, and reactive smile).
 *
 * Uses coalesced on-demand rendering + WebGL2 fenceSync pacing on software WebGL
 * so headless rendering and interactive dragging stay buttery smooth.
 */
export const KuroShowcase3D: React.FC<KuroShowcase3DProps> = ({
  pose,
  finishMode = "plush",
  t,
  reducedMotion = false,
  className = "w-full h-full",
  onDragOrbit,
  cameraZoom = 1,
  paused = false,
  pixelated = false,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const poseRef = useRef(pose);
  const finishRef = useRef<KuroFinishMode>(finishMode);
  const timeRef = useRef(t);
  const zoomRef = useRef(cameraZoom);
  const pausedRef = useRef(paused);
  const pixelatedRef = useRef(pixelated);
  const wasPausedRef = useRef(paused);
  const dragCallbackRef = useRef(onDragOrbit);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const renderImmediateRef = useRef<(() => void) | null>(null);
  const syncPixelModeRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    poseRef.current = pose;
    finishRef.current = finishMode;
    timeRef.current = t;
    zoomRef.current = cameraZoom;
    pausedRef.current = paused;
    pixelatedRef.current = pixelated;
    dragCallbackRef.current = onDragOrbit;
  }, [pose, finishMode, t, cameraZoom, paused, pixelated, onDragOrbit]);

  // Flush the very first frame synchronously when becoming visible so a stale previous-scene pose NEVER flashes!
  useLayoutEffect(() => {
    const justUnpaused = wasPausedRef.current && !paused;
    wasPausedRef.current = paused;
    if (justUnpaused) {
      renderImmediateRef.current?.();
    }
  }, [paused]);

  // Update WebGL pixel-art resolution & nearest-neighbor upscaling without tearing down context
  useEffect(() => {
    syncPixelModeRef.current?.();
  }, [pixelated]);

  // Trigger a coalesced render whenever visible and pose / finishMode / time / zoom changes
  useEffect(() => {
    if (!paused) {
      requestRenderRef.current?.();
    }
  }, [pose, finishMode, t, cameraZoom, paused]);

  useEffect(() => {
    if (reducedMotion) return;
    const hostEl = hostRef.current;
    if (!hostEl) return;

    const { supported, isSoftwareGl } = detectWebGLSupport();
    if (!supported) {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = finishRef.current === "plush" ? 0.98 : 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.touchAction = dragCallbackRef.current ? "none" : "auto";

    const applyPixelRatio = () => {
      if (pixelatedRef.current) {
        renderer.setPixelRatio(0.42);
        canvas.style.imageRendering = "pixelated";
      } else {
        const cap = isSoftwareGl ? 1 : 1.5;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
        canvas.style.imageRendering = "auto";
      }
    };
    applyPixelRatio();
    hostEl.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    const updateCameraPos = () => {
      const z = 4.65 / Math.max(0.5, zoomRef.current);
      camera.position.set(0, 0.04, z);
      camera.lookAt(0, -0.06, 0);
    };
    updateCameraPos();

    // Procedural Studio Environment Map (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Warm tactile 3-point lighting tailored for fluffy yarn + gold ring + glowing visor
    const hemiLight = new THREE.HemisphereLight(0xf8ede0, 0x2c1e16, 0.62);
    scene.add(hemiLight);

    const warmKeyLight = new THREE.DirectionalLight(0xffe4c2, 2.24);
    warmKeyLight.position.set(-2.8, 3.0, 3.4);
    if (!isSoftwareGl) {
      warmKeyLight.castShadow = true;
      warmKeyLight.shadow.mapSize.set(1024, 1024);
      warmKeyLight.shadow.camera.near = 0.5;
      warmKeyLight.shadow.camera.far = 9.5;
      warmKeyLight.shadow.camera.left = -1.7;
      warmKeyLight.shadow.camera.right = 1.7;
      warmKeyLight.shadow.camera.top = 1.7;
      warmKeyLight.shadow.camera.bottom = -1.7;
      warmKeyLight.shadow.bias = -0.0006;
      warmKeyLight.shadow.normalBias = 0.018;
      warmKeyLight.shadow.radius = 3.2;
    }
    scene.add(warmKeyLight);

    const rimLight = new THREE.DirectionalLight(0xf3cc8d, 1.05);
    rimLight.position.set(3.0, 1.9, -2.5);
    scene.add(rimLight);

    const cyanFillLight = new THREE.PointLight(0x52e8ff, 0.52, 6.0, 1.8);
    cyanFillLight.position.set(1.6, -0.8, 2.0);
    scene.add(cyanFillLight);

    const warmUnderBounce = new THREE.PointLight(0xe6a850, 0.72, 5.5, 1.8);
    warmUnderBounce.position.set(-0.2, -1.7, 1.25);
    scene.add(warmUnderBounce);

    const syncLightingForFinish = (mode: KuroFinishMode) => {
      if (mode === "plush") {
        renderer.toneMappingExposure = 0.98;
        hemiLight.intensity = 0.62;
        warmKeyLight.intensity = 2.24;
        rimLight.color.set("#F4CC8E");
        rimLight.intensity = 1.05;
        warmUnderBounce.intensity = 0.72;
      } else {
        renderer.toneMappingExposure = 1.1;
        hemiLight.intensity = 0.96;
        warmKeyLight.intensity = 2.05;
        rimLight.color.set("#52E8FF");
        rimLight.intensity = 1.38;
        warmUnderBounce.intensity = 1.28;
      }
    };
    syncLightingForFinish(finishRef.current);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const rig = buildKuroMascotRig(maxAnisotropy, finishRef.current);
    scene.add(rig.root);

    const leftCatEar = rig.catEarsGroup.getObjectByName("KuroLeftCatEar");
    const rightCatEar = rig.catEarsGroup.getObjectByName("KuroRightCatEar");
    const baseLeftEarRotZ = leftCatEar ? leftCatEar.rotation.z : 0;
    const baseRightEarRotZ = rightCatEar ? rightCatEar.rotation.z : 0;
    const baseHeadsetY = rig.headsetGroup.position.y;
    const baseHaloY = rig.haloGroup.position.y;
    const baseLeftEyePos = rig.leftEyePivot.position.clone();
    const baseRightEyePos = rig.rightEyePivot.position.clone();
    const baseSmileY = rig.smileGroup.position.y;

    // Pre-allocated scratch object for EQ instanced mesh updates (zero per-frame GC!)
    const eqDummy = new THREE.Object3D();
    let appliedFinish: KuroFinishMode = finishRef.current;
    let disposed = false;
    let framePending = false;
    let dirtyWhileInFlight = false;
    let rafId = 0;

    const applyPoseToRig = () => {
      const p = poseRef.current;
      const nowT = timeRef.current;

      if (appliedFinish !== finishRef.current) {
        appliedFinish = finishRef.current;
        rig.setFinishMode(appliedFinish);
        syncLightingForFinish(appliedFinish);
      }

      updateCameraPos();

      const yawRad = (p.yawDeg * Math.PI) / 180;
      const pitchRad = (p.pitchDeg * Math.PI) / 180;
      const rollRad = (-p.rollDeg * Math.PI) / 180;

      // Body orientation, bob, and volume-preserving squash & stretch
      rig.micPivot.position.set(p.swayX * 0.012, -p.bobY * 0.012, 0);
      rig.micPivot.rotation.order = "YXZ";
      rig.micPivot.rotation.set(pitchRad, yawRad, rollRad);
      rig.micPivot.scale.set(p.scaleX, p.scaleY, p.scaleX);

      // Headband secondary overlap lag
      rig.headsetGroup.position.y = baseHeadsetY - p.headbandLagY * 0.022;

      // Independent cat ear physics (perk, fold-back when zipping, joyful wiggles)
      if (leftCatEar) {
        leftCatEar.rotation.z =
          baseLeftEarRotZ - (p.leftEarRotDeg * Math.PI) / 180;
      }
      if (rightCatEar) {
        rightCatEar.rotation.z =
          baseRightEarRotZ - (p.rightEarRotDeg * Math.PI) / 180;
      }

      // Floating golden ring follow-through, tilt, and spin
      rig.haloGroup.position.set(
        p.ringOffsetX * 0.016,
        baseHaloY - p.ringOffsetY * 0.016,
        0
      );
      rig.haloGroup.rotation.set(
        pitchRad * 0.35,
        p.ringSpinRad,
        (-p.ringTiltDeg * Math.PI) / 180
      );
      rig.haloGroup.scale.setScalar(p.ringScale);

      // Orbiting 3D sparkles group reactive visibility & rotation
      rig.sparksGroup.visible = p.auraEnergy > 0.08;
      rig.sparksGroup.rotation.y = nowT * 1.15;
      rig.sparksGroup.scale.setScalar(0.85 + p.auraEnergy * 0.3);

      // 12-expression visor eyes + blink + gaze tracking
      const exprMeta = apply12FaceExpression(rig, p.expression);
      const blinkScaleY = Math.max(0.08, 1 - p.blinkClosure * 0.92);
      const gazeX = p.eyeLookX * 0.012;
      const gazeY = -p.eyeLookY * 0.011;

      rig.leftEyePivot.position.set(
        baseLeftEyePos.x + gazeX,
        baseLeftEyePos.y + gazeY,
        baseLeftEyePos.z
      );
      rig.rightEyePivot.position.set(
        baseRightEyePos.x + gazeX,
        baseRightEyePos.y + gazeY,
        baseRightEyePos.z
      );
      rig.leftEyePivot.scale.set(
        exprMeta.eyeScaleX,
        exprMeta.eyeScaleY * blinkScaleY,
        1
      );
      rig.rightEyePivot.scale.set(
        exprMeta.eyeScaleX,
        exprMeta.eyeScaleY * blinkScaleY,
        1
      );
      rig.leftEyePivot.rotation.z = exprMeta.leftRotZ;
      rig.rightEyePivot.rotation.z = exprMeta.rightRotZ;
      rig.eyeMaterial.emissiveIntensity = exprMeta.eyeGlow;

      // Expressive mouth / smile response
      let smileSx = 1;
      let smileSy = 1;
      let smileYOffset = 0;
      if (p.mouthStyle === "wave_sing" || p.mouthStyle === "grin") {
        smileSx = 1.14 + p.mouthAmplitude * 0.14;
        smileSy = 1.18 + p.mouthAmplitude * 0.42;
      } else if (p.mouthStyle === "open_o") {
        smileSx = 0.52;
        smileSy = 1.55;
        smileYOffset = -0.018;
      } else if (p.mouthStyle === "smirk") {
        smileSx = 1.18;
        smileSy = 1.12;
      } else if (p.mouthStyle === "hum") {
        smileSx = 0.58;
        smileSy = 0.72;
      } else if (p.mouthStyle === "wobble") {
        smileSx = 0.94;
        smileSy = 1.1 + Math.sin(nowT * 14) * 0.16;
      }
      rig.smileGroup.position.y = baseSmileY + smileYOffset;
      rig.smileGroup.scale.set(smileSx, smileSy, 1);

      // Animated 7-bar chest equalizer
      const eqCount = rig.eqBarBasePositions.length;
      for (let i = 0; i < eqCount; i++) {
        const bp = rig.eqBarBasePositions[i];
        const wave = 0.5 + 0.5 * Math.sin(nowT * 9.5 + i * 1.15);
        const barScale = Math.max(
          0.22,
          bp.baseScale * (0.35 + p.eqEnergy * (0.45 + wave * 0.95))
        );
        eqDummy.position.set(bp.x, bp.y, bp.z);
        eqDummy.rotation.set(0, 0, 0);
        eqDummy.scale.set(1, barScale, 1);
        eqDummy.updateMatrix();
        rig.eqBarsMesh.setMatrixAt(i, eqDummy.matrix);
      }
      rig.eqBarsMesh.instanceMatrix.needsUpdate = true;
    };

    const afterDraw = (cb: () => void) => {
      if (!isSoftwareGl) {
        cb();
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        if (!sync) {
          cb();
          return;
        }
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.TIMEOUT_EXPIRED) {
            rafId = window.requestAnimationFrame(poll);
          } else {
            gl.deleteSync(sync);
            cb();
          }
        };
        rafId = window.requestAnimationFrame(poll);
      } else {
        rafId = window.requestAnimationFrame(cb);
      }
    };

    const renderNow = () => {
      if (disposed) return;
      if (pausedRef.current) {
        framePending = false;
        return;
      }
      applyPoseToRig();
      renderer.render(scene, camera);
      afterDraw(() => {
        framePending = false;
        if (dirtyWhileInFlight && !disposed && !pausedRef.current) {
          dirtyWhileInFlight = false;
          requestRender();
        }
      });
    };

    const renderImmediate = () => {
      if (disposed || pausedRef.current) return;
      applyPoseToRig();
      renderer.render(scene, camera);
    };
    renderImmediateRef.current = renderImmediate;

    const requestRender = () => {
      if (disposed || pausedRef.current) return;
      if (framePending) {
        dirtyWhileInFlight = true;
        return;
      }
      framePending = true;
      rafId = window.requestAnimationFrame(renderNow);
    };
    requestRenderRef.current = requestRender;

    const updateSize = () => {
      if (disposed) return;
      const w = Math.max(1, hostEl.clientWidth);
      const h = Math.max(1, hostEl.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      applyPixelRatio();
      renderer.setSize(w, h, false);
      applyPoseToRig();
      renderer.render(scene, camera);
    };
    syncPixelModeRef.current = updateSize;
    updateSize();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateSize)
        : null;
    resizeObserver?.observe(hostEl);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      renderImmediateRef.current = null;
      syncPixelModeRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      rig.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentNode === hostEl) {
        hostEl.removeChild(canvas);
      }
    };
  }, [reducedMotion]);

  // Pointer drag-to-orbit support for interactive Kuro Rig Studio
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onDragOrbit) return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !onDragOrbit) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    onDragOrbit(dx * 0.72, -dy * 0.42);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Graceful SVG fallback when WebGL is unavailable or reducedMotion is active
  if (webglFailed || reducedMotion) {
    return (
      <div
        className={`relative ${className}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <svg viewBox="0 0 316 316" className="w-full h-full block">
          <KuroRigActor
            x={158}
            y={156}
            scale={2.5}
            t={t}
            action={pose.action}
            expression={pose.expression}
            yawDeg={pose.yawDeg}
            pitchDeg={pose.pitchDeg}
            renderStyle={finishMode === "plush" ? "plush" : "studio"}
            showAuraSparks={pose.auraEnergy > 0.15}
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      data-testid="kuro-showcase-3d"
      data-finish={finishMode}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`relative ${onDragOrbit ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${className}`}
    />
  );
};
