import * as THREE from "three";
import {
  KURO_MASCOT_INTERACTION_LIMITS,
  type SharedMascotState,
} from "@/lib/experience/kuro-mascot-identity";
import type { KuroMascot3DRig } from "@/lib/experience/mascot-3d/geometry";

/** Shared mutable pointer channel updated from full-hero tracking without React renders. */
export interface HeroPointerChannel {
  /** Normalized horizontal deflection (-1..1, +1 right). */
  x: number;
  /** Normalized vertical deflection (-1..1, +1 up in 3D space). */
  y: number;
  active: boolean;
  lastActivityMs: number;
}

export interface Mascot3DAnimationRuntime {
  pointerX: number;
  pointerY: number;
  proximity: number;
  elapsedSec: number;
  lastTimeMs: number;
  nextBlinkAtSec: number;
  blinkTimerSec: number;
  tapBounce: number;
  smileScaleX: number;
  smileScaleY: number;
  eyeGlow: number;
  haloGlow: number;
  tiltZ: number;
  leanForward: number;
  eqEnergy: number;
  eqDummy: THREE.Object3D;
}

export interface Mascot3DTargets {
  eyeOffsetX: number;
  eyeOffsetY: number;
  headYawRad: number;
  headPitchRad: number;
  headsetParallaxX: number;
  headsetParallaxY: number;
  haloOffsetX: number;
  haloOffsetY: number;
  smileGlowBoost: number;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSec: number,
): number {
  const safeDt = Math.max(0, Math.min(dtSec, 0.1));
  const factor = 1 - Math.exp(-lambda * safeDt);
  return current + (target - current) * factor;
}

export function createMascot3DAnimationRuntime(nowMs: number): Mascot3DAnimationRuntime {
  return {
    pointerX: 0,
    pointerY: 0,
    proximity: 0,
    elapsedSec: 0,
    lastTimeMs: nowMs,
    nextBlinkAtSec: 2.8,
    blinkTimerSec: -1,
    tapBounce: 0,
    smileScaleX: 1,
    smileScaleY: 1,
    eyeGlow: 1.4,
    haloGlow: 0.65,
    tiltZ: 0,
    leanForward: 0,
    eqEnergy: 0.45,
    eqDummy: new THREE.Object3D(),
  };
}

export function computeMascot3DTargets(
  dampedX: number,
  dampedY: number,
  proximity: number,
): Mascot3DTargets {
  const x = clampUnit(dampedX);
  const y = clampUnit(dampedY);
  const prox = Math.max(0, Math.min(1, proximity));
  const maxYawRad = (KURO_MASCOT_INTERACTION_LIMITS.maxYawDeg * Math.PI) / 180;
  const maxPitchRad = (KURO_MASCOT_INTERACTION_LIMITS.maxPitchDeg * Math.PI) / 180;

  return {
    eyeOffsetX: x * 0.056,
    eyeOffsetY: y * 0.04,
    headYawRad: x * maxYawRad,
    headPitchRad: -y * maxPitchRad,
    headsetParallaxX: x * 0.024,
    headsetParallaxY: y * 0.016,
    haloOffsetX: -x * 0.055,
    haloOffsetY: -y * 0.024,
    smileGlowBoost: prox,
  };
}

function resolveStateProfile(state: SharedMascotState) {
  switch (state) {
    case "ready":
      return { smileY: 1.2, smileX: 1.06, eyeGlow: 1.8, haloGlow: 1.0, tiltZ: 0, lean: -0.025, eq: 0.68 };
    case "error":
      return { smileY: 0.28, smileX: 0.88, eyeGlow: 1.15, haloGlow: 0.42, tiltZ: -0.06, lean: 0, eq: 0.22 };
    case "preparing":
      return { smileY: 0.88, smileX: 1.0, eyeGlow: 1.5, haloGlow: 0.82, tiltZ: 0, lean: 0, eq: 1.0 };
    case "listening":
      return { smileY: 1.05, smileX: 1.04, eyeGlow: 1.72, haloGlow: 0.72, tiltZ: 0.05, lean: 0.06, eq: 0.78 };
    case "greeting":
      return { smileY: 1.1, smileX: 1.02, eyeGlow: 1.55, haloGlow: 0.74, tiltZ: 0.02, lean: 0.01, eq: 0.52 };
    case "idle":
    default:
      return { smileY: 1.0, smileX: 1.0, eyeGlow: 1.45, haloGlow: 0.65, tiltZ: 0, lean: 0, eq: 0.42 };
  }
}

export function stepMascot3DRig(
  rig: KuroMascot3DRig,
  runtime: Mascot3DAnimationRuntime,
  pointer: HeroPointerChannel,
  state: SharedMascotState,
  nowMs: number,
  idleDampingOnly: boolean,
): void {
  const rawDt = (nowMs - runtime.lastTimeMs) / 1000;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.08);
  runtime.lastTimeMs = nowMs;
  runtime.elapsedSec += dt;

  const desiredActive = pointer.active;
  const desiredX = desiredActive ? clampUnit(pointer.x) : 0;
  const desiredY = desiredActive ? clampUnit(pointer.y) : 0;
  const lambda = desiredActive ? 7.5 : 4.2;

  runtime.pointerX = dampValue(runtime.pointerX, desiredX, lambda, dt);
  runtime.pointerY = dampValue(runtime.pointerY, desiredY, lambda, dt);

  const dist = Math.hypot(desiredX, desiredY);
  const desiredProx = desiredActive ? Math.max(0.25, 1 - Math.min(dist, 1.35) * 0.45) : 0;
  runtime.proximity = dampValue(runtime.proximity, desiredProx, 5.5, dt);

  const targets = computeMascot3DTargets(
    idleDampingOnly ? 0 : runtime.pointerX,
    idleDampingOnly ? 0 : runtime.pointerY,
    runtime.proximity,
  );

  const profile = resolveStateProfile(state);
  runtime.smileScaleY = dampValue(runtime.smileScaleY, profile.smileY, 6, dt);
  runtime.smileScaleX = dampValue(runtime.smileScaleX, profile.smileX, 6, dt);
  runtime.eyeGlow = dampValue(runtime.eyeGlow, profile.eyeGlow, 6, dt);
  runtime.haloGlow = dampValue(runtime.haloGlow, profile.haloGlow, 5, dt);
  runtime.tiltZ = dampValue(runtime.tiltZ, profile.tiltZ, 5, dt);
  runtime.leanForward = dampValue(runtime.leanForward, profile.lean, 5, dt);
  runtime.eqEnergy = dampValue(runtime.eqEnergy, profile.eq, 6, dt);

  // Blink cycle every ~4-6.5 seconds
  if (runtime.blinkTimerSec < 0 && runtime.elapsedSec >= runtime.nextBlinkAtSec) {
    runtime.blinkTimerSec = 0;
  }
  let blinkScaleY = 1;
  if (runtime.blinkTimerSec >= 0) {
    runtime.blinkTimerSec += dt;
    const blinkDur = 0.17;
    if (runtime.blinkTimerSec >= blinkDur) {
      runtime.blinkTimerSec = -1;
      runtime.nextBlinkAtSec = runtime.elapsedSec + 4.4 + ((runtime.elapsedSec * 1.7) % 2.2);
    } else {
      const p = runtime.blinkTimerSec / blinkDur;
      blinkScaleY = 1 - Math.sin(p * Math.PI) * 0.92;
    }
  }

  // Playful tap bounce
  runtime.tapBounce = dampValue(runtime.tapBounce, 0, 8.5, dt);
  const bounceLift = Math.sin(runtime.tapBounce * Math.PI) * 0.085;
  const bounceSquash = 1 + Math.sin(runtime.tapBounce * Math.PI) * 0.045;

  const floatSpeed = state === "preparing" ? 2.4 : 1.45;
  const floatY = Math.sin(runtime.elapsedSec * floatSpeed) * 0.042;
  const preparingYaw = state === "preparing" ? Math.sin(runtime.elapsedSec * 2.1) * 0.075 : 0;

  rig.micPivot.position.set(0, floatY + bounceLift, 0);
  rig.micPivot.rotation.set(
    targets.headPitchRad + runtime.leanForward,
    targets.headYawRad + preparingYaw,
    runtime.tiltZ,
  );
  rig.micPivot.scale.set(
    1 / Math.sqrt(bounceSquash),
    bounceSquash,
    1 / Math.sqrt(bounceSquash),
  );

  rig.headsetGroup.position.set(targets.headsetParallaxX, targets.headsetParallaxY, 0);

  const haloSpinSpeed = state === "preparing" ? 0.55 : 0.22;
  rig.haloGroup.position.set(
    targets.haloOffsetX,
    -1.24 + targets.haloOffsetY - floatY * 0.35,
    -0.02,
  );
  rig.haloGroup.rotation.y = runtime.elapsedSec * haloSpinSpeed;

  const eyeBreath = 1 + Math.sin(runtime.elapsedSec * 2.1) * 0.025;
  rig.eyesGroup.position.set(targets.eyeOffsetX, 0.068 + targets.eyeOffsetY, 0.044);
  rig.leftEyePivot.scale.set(eyeBreath, eyeBreath * blinkScaleY, 1);
  rig.rightEyePivot.scale.set(eyeBreath, eyeBreath * blinkScaleY, 1);

  rig.materials.eyeMaterial.emissiveIntensity =
    runtime.eyeGlow * 0.56 + Math.sin(runtime.elapsedSec * 2.1) * 0.05 + targets.smileGlowBoost * 0.14;
  rig.materials.eyeGlow.opacity = 0.4 + targets.smileGlowBoost * 0.14;

  const smileShimmer = 1 + Math.sin(runtime.elapsedSec * 2.8) * (0.05 + targets.smileGlowBoost * 0.06);
  rig.smileGroup.position.set(targets.eyeOffsetX * 0.45, -0.145 + targets.eyeOffsetY * 0.35, 0.038);
  rig.smileGroup.scale.set(runtime.smileScaleX, runtime.smileScaleY * smileShimmer, 1);
  rig.materials.smileMaterial.emissiveIntensity =
    0.85 + targets.smileGlowBoost * 0.22 + Math.sin(runtime.elapsedSec * 3.1) * 0.06;
  rig.materials.haloMaterial.emissiveIntensity =
    runtime.haloGlow + Math.sin(runtime.elapsedSec * 1.6) * 0.07;
  rig.materials.haloUnderGlow.opacity =
    0.34 + (state === "ready" ? 0.16 : 0) + Math.sin(runtime.elapsedSec * 1.6) * 0.04;

  // Lower equalizer bars
  const dummy = runtime.eqDummy;
  const eqPos = rig.eqBarBasePositions;
  for (let i = 0; i < eqPos.length; i++) {
    const bar = eqPos[i];
    const wave =
      0.55 +
      0.45 * Math.sin(runtime.elapsedSec * (2.5 + runtime.eqEnergy * 3.4) + i * 0.85);
    const sy = Math.max(0.25, bar.baseScale * (0.45 + wave * (0.4 + runtime.eqEnergy * 0.7)));
    dummy.position.set(bar.x, bar.y, bar.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, sy, 1);
    dummy.updateMatrix();
    rig.eqBarsMesh.setMatrixAt(i, dummy.matrix);
  }
  rig.eqBarsMesh.instanceMatrix.needsUpdate = true;
}
