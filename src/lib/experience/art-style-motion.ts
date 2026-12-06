import type { CanonicalKuromateKey, StudioArtStyle } from "@/lib/experience/studio-style";

/**
 * Classic 4x4 ordered Bayer threshold matrix retained for deterministic halftone/dither compatibility.
 */
export const BAYER_4X4: readonly number[] = Object.freeze([
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
]);

export const ART_STYLE_SPEECH_HZ: Readonly<Record<StudioArtStyle, number>> = Object.freeze({
  "editorial-vector": 12,
  risograph: 10,
  "paper-cutout": 10,
  "pixel-art": 9,
  claymation: 8,
  sketchbook: 10,
});

export interface ClayJitterSample {
  dx: number;
  dy: number;
  rotDeg: number;
}

export interface PanoramicViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type StudioRoomZone = "left" | "center" | "right";
export type ResolvedDonorCameraShot = "split" | "three-row" | "closeup" | "wide";

export interface WideBroadcastTransform {
  zoom: number;
  /** Edge-safe horizontal CSS translateX percentage strictly clamped within pan limits. */
  panXPct: number;
}

export interface PixelArtBufferDimensions {
  width: number;
  height: number;
}

/**
 * Quantizes continuous playback seconds to stepped frame rates for
 * Pixel Art (9 fps) and stop-motion Claymation (8 fps).
 */
export function quantizeArtStyleTime(
  elapsedSec: number,
  artStyle: StudioArtStyle,
): number {
  const safe = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  if (artStyle === "claymation") {
    return Math.floor(safe * 8) / 8;
  }
  if (artStyle === "pixel-art") {
    return Math.floor(safe * 9) / 9;
  }
  return safe;
}

/**
 * Deterministic 8 fps micro-jitter for hand-molded Claymation forms.
 * Returns zero jitter when `reducedMotion` is enabled.
 */
export function computeClaymationJitter(
  steppedSec: number,
  seedOffset = 0,
  reducedMotion = false,
): ClayJitterSample {
  if (reducedMotion) {
    return { dx: 0, dy: 0, rotDeg: 0 };
  }
  const safeSec = Number.isFinite(steppedSec) ? Math.max(0, steppedSec) : 0;
  const frame = Math.floor(safeSec * 8);
  const hashA = Math.sin(frame * 12.9898 + seedOffset * 78.233) * 43758.5453;
  const hashB = Math.sin(frame * 41.1353 + seedOffset * 19.719) * 28461.1731;
  const hashC = Math.sin(frame * 27.619 + seedOffset * 53.11) * 19532.811;

  const frac = (n: number) => n - Math.floor(n);
  return {
    dx: Number(((frac(hashA) - 0.5) * 1.4).toFixed(2)),
    dy: Number(((frac(hashB) - 0.5) * 1.2).toFixed(2)),
    rotDeg: Number(((frac(hashC) - 0.5) * 1.25).toFixed(2)),
  };
}

/**
 * Maps canonical Kuromate key and active host count (`2` | `3`) to panoramic studio room zone.
 */
export function resolveHostRoomZone(
  hostKey: CanonicalKuromateKey | "guest",
  hostCount: 2 | 3 = 3,
): StudioRoomZone {
  if (hostKey === "maya") return "left";
  if (hostCount === 3) {
    return hostKey === "leo" ? "center" : "right";
  }
  return hostKey === "leo" ? "right" : "center";
}

/**
 * Computes panoramic viewBox crop for one horizontal strip in a 3-row wide stack.
 */
export function computeThreeRowZoneViewBox(
  zone: StudioRoomZone,
): PanoramicViewBox {
  const xByZone: Record<StudioRoomZone, number> = {
    left: 162,
    center: 490,
    right: 818,
  };
  return {
    x: xByZone[zone],
    y: 146,
    width: 460,
    height: 230,
  };
}

/**
 * Edge-safe Wide broadcast zoom and pan transform adapted from donor studio motion math.
 */
export function computeWideBroadcastTransform(
  activeSpeaker: CanonicalKuromateKey | "guest",
  hostCount: 2 | 3,
  turnProgress: number,
): WideBroadcastTransform {
  const zone = resolveHostRoomZone(activeSpeaker, hostCount);
  const clampedProgress = Number.isFinite(turnProgress)
    ? Math.min(1, Math.max(0, turnProgress))
    : 0;
  if (zone === "center" || clampedProgress < 0.12) {
    return { zoom: 1, panXPct: 0 };
  }

  const ramp = Math.min(1, Math.max(0, (clampedProgress - 0.12) / 0.18));
  const eased = 1 - Math.pow(1 - ramp, 3);
  const targetZoom = hostCount === 3 ? 1.26 : 1.2;
  const zoom = Number((1 + (targetZoom - 1) * eased).toFixed(4));
  const maxSafePanPct = ((zoom - 1) / (2 * zoom)) * 100;
  const desiredPct = maxSafePanPct * 0.92;
  const signedPan = zone === "left" ? desiredPct : -desiredPct;

  return {
    zoom,
    panXPct: Number(signedPan.toFixed(3)),
  };
}

/**
 * Maps donor panoramic camera framing over the 1440x960 continuous reference plane.
 */
export function computePanoramicCameraViewBox(
  shot: ResolvedDonorCameraShot,
  activeSpeaker: CanonicalKuromateKey | "guest",
  splitPane?: "left" | "right",
  hostCount: 2 | 3 = 3,
): PanoramicViewBox {
  if (shot === "split") {
    return splitPane === "right"
      ? { x: 870, y: 0, width: 270, height: 960 }
      : { x: 300, y: 0, width: 270, height: 960 };
  }
  if (shot === "three-row") {
    return computeThreeRowZoneViewBox(resolveHostRoomZone(activeSpeaker, hostCount));
  }
  if (shot === "closeup") {
    const zone = resolveHostRoomZone(activeSpeaker, hostCount);
    const xByZone: Record<StudioRoomZone, number> = {
      left: 215,
      center: 495,
      right: 775,
    };
    return {
      x: xByZone[zone],
      y: 127,
      width: 450,
      height: 800,
    };
  }
  return {
    x: 360,
    y: -253,
    width: 720,
    height: 1280,
  };
}

/**
 * Computes bounded integer offscreen pixel-buffer dimensions from the rendered stage aspect ratio
 * so portrait stages (~9:16 -> 150x266) and compact previews stay crisp without distortion.
 */
export function computePixelArtBufferSize(
  stageWidth: number,
  stageHeight: number,
  maxLongEdge = 266,
): PixelArtBufferDimensions {
  const safeW = Number.isFinite(stageWidth) && stageWidth > 0 ? stageWidth : 540;
  const safeH = Number.isFinite(stageHeight) && stageHeight > 0 ? stageHeight : 960;
  const aspect = safeW / safeH;

  if (aspect <= 1) {
    const height = Math.max(96, Math.min(maxLongEdge, Math.round(maxLongEdge)));
    const width = Math.max(72, Math.min(200, Math.round(height * aspect)));
    return { width, height };
  }

  const boundedMaxW = Math.min(220, maxLongEdge);
  const width = Math.max(120, Math.round(boundedMaxW));
  const height = Math.max(72, Math.min(200, Math.round(width / aspect)));
  return { width, height };
}

/**
 * Crisp aliased cel-pixel post-pass for a low-resolution RGBA buffer:
 * hard-snaps alpha (0 or 255), snaps dark anti-aliased edge pixels to cel ink `#111014`,
 * and quantizes RGB channels cleanly to 8-step cel tones with zero muddy dither static.
 */
export function snapCrispCelPixelBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): void {
  const total = Math.min(data.length, Math.max(0, width * height * 4));
  for (let i = 0; i < total; i += 4) {
    const a = data[i + 3];
    if (a < 128) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 0;
      continue;
    }

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxCh = Math.max(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    if (luma < 36 && maxCh < 52) {
      data[i] = 17;
      data[i + 1] = 16;
      data[i + 2] = 20;
    } else {
      data[i] = Math.round(r / 8) * 8;
      data[i + 1] = Math.round(g / 8) * 8;
      data[i + 2] = Math.round(b / 8) * 8;
    }
    data[i + 3] = 255;
  }
}
