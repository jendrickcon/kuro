import * as THREE from "three";
import { KURO_MASCOT_PALETTE } from "@/lib/experience/kuro-mascot-identity";
import type { DisposableRegistry } from "@/lib/experience/webgl/disposal";

export interface KuroMascot3DMaterials {
  silverBody: THREE.MeshPhysicalMaterial;
  silverBezel: THREE.MeshStandardMaterial;
  slateMetal: THREE.MeshStandardMaterial;
  darkRecess: THREE.MeshStandardMaterial;
  ventSlot: THREE.MeshStandardMaterial;
  cobaltEarcup: THREE.MeshPhysicalMaterial;
  creamCushion: THREE.MeshStandardMaterial;
  navyBand: THREE.MeshStandardMaterial;
  coralButton: THREE.MeshStandardMaterial;
  eyeMaterial: THREE.MeshStandardMaterial;
  eyeCatchlight: THREE.MeshBasicMaterial;
  eyeGlow: THREE.MeshBasicMaterial;
  smileMaterial: THREE.MeshStandardMaterial;
  haloMaterial: THREE.MeshStandardMaterial;
  haloUnderGlow: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
}

function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 122 + Math.floor(((Math.sin(y * 0.73) + Math.cos(y * 1.91)) * 0.5 + 0.5) * 24);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    const w = 18 + (i % 46);
    const v = 108 + (i % 38);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, w, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}

function createSoftRadialGlowTexture(
  innerRgba: string,
  midRgba: string,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural radial cyan eye surface texture matching `KuroMascotIdent`:
 * outer `#00B4DF` rim -> `#38E8FF` iris -> soft dark `#0B2B36` center pupil.
 */
function createEyeIrisTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = KURO_MASCOT_PALETTE.eyeCyan;
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.5);
  grad.addColorStop(0, "rgba(11, 43, 54, 0.62)");
  grad.addColorStop(0.32, "rgba(11, 43, 54, 0.55)");
  grad.addColorStop(0.36, KURO_MASCOT_PALETTE.eyeCyan);
  grad.addColorStop(0.86, KURO_MASCOT_PALETTE.eyeCyan);
  grad.addColorStop(1, KURO_MASCOT_PALETTE.eyeCyanRim);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Shared 16-material PBR/emissive set for the procedural Kuro 3D mascot.
 * All textures are generated in-memory via offscreen `<canvas>` (`0` external URLs).
 */
export function createKuroMascot3DMaterials(
  registry: DisposableRegistry,
  maxAnisotropy: number,
): KuroMascot3DMaterials {
  const brushedTex = registry.trackTexture(createBrushedMetalTexture(maxAnisotropy));
  const cyanGlowTex = registry.trackTexture(
    createSoftRadialGlowTexture("rgba(56, 232, 255, 0.72)", "rgba(56, 232, 255, 0.22)"),
  );
  const warmHaloGlowTex = registry.trackTexture(
    createSoftRadialGlowTexture("rgba(245, 190, 88, 0.52)", "rgba(245, 160, 62, 0.14)"),
  );
  const contactShadowTex = registry.trackTexture(
    createSoftRadialGlowTexture("rgba(6, 4, 3, 0.65)", "rgba(6, 4, 3, 0.22)"),
  );
  const eyeIrisTex = registry.trackTexture(createEyeIrisTexture());

  return {
    silverBody: registry.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.silverBody),
        metalness: 0.72,
        roughness: 0.28,
        clearcoat: 0.32,
        clearcoatRoughness: 0.24,
        ...(brushedTex ? { bumpMap: brushedTex, bumpScale: 0.004 } : {}),
        envMapIntensity: 1.15,
      }),
    ),
    silverBezel: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.silverBezel),
        metalness: 0.82,
        roughness: 0.22,
        envMapIntensity: 1.25,
      }),
    ),
    slateMetal: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.slateMetal),
        metalness: 0.78,
        roughness: 0.34,
        envMapIntensity: 1.05,
      }),
    ),
    darkRecess: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.displayDark),
        metalness: 0.16,
        roughness: 0.54,
        envMapIntensity: 0.6,
      }),
    ),
    ventSlot: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.ventDark),
        metalness: 0.35,
        roughness: 0.52,
        envMapIntensity: 0.55,
      }),
    ),
    cobaltEarcup: registry.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.headsetCobalt),
        metalness: 0.22,
        roughness: 0.28,
        clearcoat: 0.52,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.1,
      }),
    ),
    creamCushion: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.creamTrim),
        metalness: 0.02,
        roughness: 0.78,
        envMapIntensity: 0.45,
      }),
    ),
    navyBand: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.bandNavy),
        metalness: 0.2,
        roughness: 0.46,
        envMapIntensity: 0.85,
      }),
    ),
    coralButton: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.coralAccent),
        emissive: new THREE.Color(KURO_MASCOT_PALETTE.coralEmissive),
        emissiveIntensity: 0.35,
        metalness: 0.08,
        roughness: 0.3,
      }),
    ),
    eyeMaterial: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.eyeCyan),
        ...(eyeIrisTex ? { map: eyeIrisTex, emissiveMap: eyeIrisTex } : {}),
        emissive: new THREE.Color(KURO_MASCOT_PALETTE.eyeCyanEmissive),
        emissiveIntensity: 0.92,
        roughness: 0.18,
        metalness: 0.0,
        toneMapped: false,
      }),
    ),
    eyeCatchlight: registry.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.eyeCatchlight),
        toneMapped: false,
      }),
    ),
    eyeGlow: registry.trackMaterial(
      new THREE.MeshBasicMaterial({
        ...(cyanGlowTex ? { map: cyanGlowTex } : {}),
        color: new THREE.Color("#1EE0FF"),
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
    smileMaterial: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.eyeCyan),
        emissive: new THREE.Color(KURO_MASCOT_PALETTE.eyeCyanEmissive),
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.0,
        toneMapped: false,
      }),
    ),
    haloMaterial: registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(KURO_MASCOT_PALETTE.haloGold),
        emissive: new THREE.Color(KURO_MASCOT_PALETTE.haloEmissive),
        emissiveIntensity: 0.48,
        metalness: 0.58,
        roughness: 0.26,
        envMapIntensity: 1.15,
      }),
    ),
    haloUnderGlow: registry.trackMaterial(
      new THREE.MeshBasicMaterial({
        ...(warmHaloGlowTex ? { map: warmHaloGlowTex } : {}),
        color: new THREE.Color(KURO_MASCOT_PALETTE.haloGold),
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    contactShadow: registry.trackMaterial(
      new THREE.MeshBasicMaterial({
        ...(contactShadowTex ? { map: contactShadowTex } : {}),
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    ),
  };
}
