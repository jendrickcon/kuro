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

/**
 * Live Create preview speech cadence (`Hz`) aligned per Art Style.
 */
export const PREVIEW_SPEECH_HZ: Readonly<Record<StudioArtStyle, number>> = Object.freeze({
  "editorial-vector": 15,
  risograph: 15,
  "paper-cutout": 15,
  "pixel-art": 9,
  claymation: 8,
  sketchbook: 10,
});

/**
 * Live Player speech scheduler rate (`Hz`): smooth 15 Hz for continuous styles and authentic stepped rates elsewhere.
 */
export const PLAYER_SPEECH_HZ: Readonly<Record<StudioArtStyle, number>> = Object.freeze({
  "editorial-vector": 15,
  risograph: 15,
  "paper-cutout": 15,
  "pixel-art": 9,
  claymation: 8,
  sketchbook: 10,
});

/**
 * Computes the Wide camera CSS transform transition per Art Style (transform-only, respects reduced motion).
 */
export function resolveWideTransformTransition(
  artStyle: StudioArtStyle,
  reducedMotion = false,
): string {
  if (reducedMotion) return "none";
  if (artStyle === "pixel-art") return "transform 720ms steps(3, end)";
  if (artStyle === "claymation") return "transform 720ms steps(4, end)";
  return "transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)";
}

export interface AdaptivePerfGuard {
  recordSample: (intervalMs: number) => boolean;
  isDegraded: () => boolean;
  reset: (nextTargetIntervalMs?: number) => void;
}

/**
 * Tracks frame-to-frame intervals over consecutive 1-second windows.
 * When median interval exceeds `2x` the target for 3 consecutive windows,
 * locks into degraded mode (halved rate + zero turbulence) for the rest of the session.
 */
export function createAdaptivePerfGuard(initialTargetIntervalMs: number): AdaptivePerfGuard {
  let targetMs = Math.max(16, initialTargetIntervalMs);
  let degraded = false;
  let slowWindowStreak = 0;
  let windowElapsedMs = 0;
  let windowSamples: number[] = [];

  const evaluateWindow = () => {
    if (windowSamples.length === 0) return;
    const sorted = [...windowSamples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
    if (median > targetMs * 2) {
      slowWindowStreak += 1;
      if (slowWindowStreak >= 3) {
        degraded = true;
      }
    } else {
      slowWindowStreak = 0;
    }
    windowElapsedMs = 0;
    windowSamples = [];
  };

  return {
    recordSample(intervalMs: number): boolean {
      if (degraded || !Number.isFinite(intervalMs) || intervalMs <= 0) {
        return degraded;
      }
      windowSamples.push(intervalMs);
      windowElapsedMs += intervalMs;
      if (windowElapsedMs >= 1000) {
        evaluateWindow();
      }
      return degraded;
    },
    isDegraded: () => degraded,
    reset(nextTargetIntervalMs?: number) {
      if (typeof nextTargetIntervalMs === "number" && Number.isFinite(nextTargetIntervalMs)) {
        targetMs = Math.max(16, nextTargetIntervalMs);
      }
      if (!degraded) {
        slowWindowStreak = 0;
        windowElapsedMs = 0;
        windowSamples = [];
      }
    },
  };
}

export interface ClayJitterSample {
  dx: number;
  dy: number;
  rotDeg: number;
}

export interface AstroZeroGravityMotion {
  floatY: number;
  rollDeg: number;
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
  /** Gentle upward framing shift (%) keeping body-centered zoom hosts cleanly centered without bottom gap. */
  panYPct: number;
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
 * Deterministic low-frequency zero-gravity float and gentle weightless roll for `astro` Cast Style.
 * Offset per host so Maya, Leo, and Sam float asynchronously; returns zero motion under `reducedMotion`.
 */
export function computeAstroZeroGravityMotion(
  elapsedSec: number,
  hostIndex = 0,
  reducedMotion = false,
): AstroZeroGravityMotion {
  if (reducedMotion) {
    return { floatY: 0, rollDeg: 0 };
  }
  const safeSec = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const phase = hostIndex * 1.3;
  return {
    floatY: Number((Math.sin(safeSec * 1.45 + phase) * 6.5).toFixed(2)),
    rollDeg: Number((Math.sin(safeSec * 0.95 + phase) * 2.4).toFixed(2)),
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
    left: 40,
    center: 310,
    right: 580,
  };
  return {
    x: xByZone[zone],
    y: 132,
    width: 820,
    height: 310,
  };
}

/**
 * Body-centered Host Focus camera zoom and pan over the continuous Wide desk.
 * Frames the speaking host's head in the center/upper-center with torso, hands, and textured
 * studio desk below while keeping neighboring co-hosts partially visible and strictly edge-safe.
 */
export function computeHostFocusTransform(
  activeSpeaker: CanonicalKuromateKey | "guest",
  hostCount: 2 | 3,
  panYPctOverride?: number,
): WideBroadcastTransform {
  const zone = resolveHostRoomZone(activeSpeaker, hostCount);
  if (hostCount === 2) {
    const panX = zone === "left" ? 11.8 : zone === "right" ? -11.8 : 0;
    return {
      zoom: 1.34,
      panXPct: panX,
      panYPct: panYPctOverride ?? -5.5,
    };
  }
  if (zone === "center") {
    return {
      zoom: 1.28,
      panXPct: 0,
      panYPct: panYPctOverride ?? -5.2,
    };
  }
  return {
    zoom: 1.42,
    panXPct: zone === "left" ? 13.8 : -13.8,
    panYPct: panYPctOverride ?? -5.8,
  };
}

/**
 * Progress-eased zoom and pan transform over continuous Wide seating (`0..0.14` hold Wide, `0.14..0.42` ease into Host Focus).
 */
export function computeWideBroadcastTransform(
  activeSpeaker: CanonicalKuromateKey | "guest",
  hostCount: 2 | 3,
  turnProgress: number,
): WideBroadcastTransform {
  const clampedProgress = Number.isFinite(turnProgress)
    ? Math.min(1, Math.max(0, turnProgress))
    : 0;
  if (clampedProgress < 0.14) {
    return { zoom: 1, panXPct: 0, panYPct: 0 };
  }

  const ramp = Math.min(1, Math.max(0, (clampedProgress - 0.14) / 0.28));
  const eased = 1 - Math.pow(1 - ramp, 3);
  const focus = computeHostFocusTransform(activeSpeaker, hostCount);
  const zoom = Number((1 + (focus.zoom - 1) * eased).toFixed(4));
  const panXPct = Number((focus.panXPct * eased).toFixed(3));
  const panYPct = Number((focus.panYPct * eased).toFixed(3));

  return {
    zoom,
    panXPct,
    panYPct,
  };
}

/**
 * Converts a camera zoom + pan% into an edge-clamped SVG `viewBox`
 * so Pixel Art canvases render zoomed framing natively at discrete integer pixels without blurry CSS scaling.
 */
export function computeWideSvgViewBox(
  baseW: number,
  baseH: number,
  zoom: number,
  panXPct: number,
  originYRatio = 0.82,
  panYPct = 0,
): PanoramicViewBox {
  const safeZoom = Number.isFinite(zoom) && zoom > 1 ? zoom : 1;
  if (safeZoom <= 1.001) {
    return { x: 0, y: 0, width: baseW, height: baseH };
  }
  const vw = baseW / safeZoom;
  const vh = baseH / safeZoom;
  const panOffset = (Number.isFinite(panXPct) ? panXPct / 100 : 0) * baseW;
  const panYOffset = (Number.isFinite(panYPct) ? panYPct / 100 : 0) * baseH;
  const x = Math.max(0, Math.min(baseW - vw, (baseW - vw) * 0.5 - panOffset));
  const y = Math.max(0, Math.min(baseH - vh, (baseH - vh) * originYRatio - panYOffset));
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    width: Number(vw.toFixed(2)),
    height: Number(vh.toFixed(2)),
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
      ? { x: 785, y: -125, width: 290, height: 1030 }
      : { x: 365, y: -125, width: 290, height: 1030 };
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
