/**
 * WP-012.6 — mascot pointer/touch interaction.
 *
 * Rebuilt from the AI Studio `pointer-tracker.ts` idea with the constraints Kuro requires:
 * scroll must never be blocked, updates are throttled, and all output is expressed as
 * CSS custom properties so React never re-renders per frame.
 */

export interface MascotGaze {
  /** Normalized -1..1 horizontal target (negative = left). */
  x: number;
  /** Normalized -1..1 vertical target (negative = up). */
  y: number;
}

export const MASCOT_YAW_LIMIT_DEG = 10;
export const MASCOT_PITCH_LIMIT_DEG = 6;
/** Maximum gaze updates per second while the pointer moves. */
export const MASCOT_GAZE_MAX_HZ = 30;
/** Idle time before easing back to center. */
export const MASCOT_IDLE_RESET_MS = 6000;
/** Minimum pointer travel (px) before touch drag engages gaze tracking. */
export const MASCOT_TOUCH_DRAG_THRESHOLD_PX = 14;

export const MASCOT_GAZE_IDLE: MascotGaze = Object.freeze({ x: 0, y: 0 });

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(-1, value));
}

/**
 * Converts a pointer position relative to an element's center into a clamped gaze target.
 * `rect` may be any DOMRect-like object with left/top/width/height.
 */
export function toMascotGaze(
  pointer: { clientX: number; clientY: number },
  rect: { left: number; top: number; width: number; height: number },
): MascotGaze {
  // A zero-sized box has no meaningful centre: report a centred gaze instead of
  // dividing by a floored 1px half-width, which would clamp to a corner.
  if (!(rect.width > 0) || !(rect.height > 0)) return { x: 0, y: 0 };
  const halfWidth = rect.width / 2;
  const halfHeight = rect.height / 2;
  const centerX = rect.left + halfWidth;
  const centerY = rect.top + halfHeight;
  return {
    x: clampUnit((pointer.clientX - centerX) / halfWidth),
    y: clampUnit((pointer.clientY - centerY) / halfHeight),
  };
}

/** Applies the reduced yaw/pitch limits to a normalized gaze target. */
export function toLimitedRotation(gaze: MascotGaze): { yawDeg: number; pitchDeg: number } {
  return {
    yawDeg: clampUnit(gaze.x) * MASCOT_YAW_LIMIT_DEG,
    pitchDeg: clampUnit(gaze.y) * MASCOT_PITCH_LIMIT_DEG,
  };
}

/** Formats gaze as CSS custom properties for the mascot element. */
export function toGazeCssVars(gaze: MascotGaze): Record<string, string> {
  const { yawDeg, pitchDeg } = toLimitedRotation(gaze);
  return {
    "--kuro-mascot-yaw": `${yawDeg.toFixed(2)}deg`,
    "--kuro-mascot-pitch": `${pitchDeg.toFixed(2)}deg`,
    "--kuro-mascot-gaze-x": clampUnit(gaze.x).toFixed(3),
    "--kuro-mascot-gaze-y": clampUnit(gaze.y).toFixed(3),
  };
}

export interface GazeThrottle {
  /** Returns true when a new frame may be emitted, and records the timestamp if so. */
  shouldEmit: (nowMs?: number) => boolean;
  /** Resets internal timing (used when tracking resumes). */
  reset: () => void;
}

/** Creates a simple time-based throttle (default 30 Hz). */
export function createGazeThrottle(
  maxHz: number = MASCOT_GAZE_MAX_HZ,
  now: () => number = () => Date.now(),
): GazeThrottle {
  const minIntervalMs = 1000 / Math.max(1, maxHz);
  let lastEmitMs = Number.NEGATIVE_INFINITY;
  return {
    shouldEmit(atMs: number = now()) {
      if (atMs - lastEmitMs < minIntervalMs) return false;
      lastEmitMs = atMs;
      return true;
    },
    reset() {
      lastEmitMs = Number.NEGATIVE_INFINITY;
    },
  };
}

export interface TouchDragState {
  active: boolean;
  startX: number;
  startY: number;
}

/**
 * Decides whether a touch gesture should drive gaze.
 *
 * Scroll safety: gaze tracking engages only after the finger has travelled past a threshold
 * WITHOUT the contact being treated as a scroll. Gestures that begin as vertical scrolling
 * (or that move mostly vertically) are left entirely to the browser — we never call
 * preventDefault, and the mascot element also sets `touch-action: pan-y`.
 */
export function resolveTouchDrag(
  state: TouchDragState,
  point: { clientX: number; clientY: number },
  thresholdPx: number = MASCOT_TOUCH_DRAG_THRESHOLD_PX,
): { engage: boolean; next: TouchDragState } {
  if (!state.active) {
    return { engage: false, next: state };
  }
  const dx = Math.abs(point.clientX - state.startX);
  const dy = Math.abs(point.clientY - state.startY);
  if (dx < thresholdPx && dy < thresholdPx) {
    return { engage: false, next: state };
  }
  // Mostly-vertical movement is a page scroll, not a mascot drag.
  if (dy >= dx) {
    return { engage: false, next: state };
  }
  return { engage: true, next: state };
}

/** True when reduced motion or an explicit low-power signal requires a static mascot. */
export function shouldDisableMascotMotion(input: {
  prefersReducedMotion: boolean;
  hardwareConcurrency?: number;
  saveData?: boolean;
}): boolean {
  if (input.prefersReducedMotion) return true;
  if (input.saveData) return true;
  if (typeof input.hardwareConcurrency === "number" && input.hardwareConcurrency <= 2) {
    return true;
  }
  return false;
}

/**
 * Idle-reset controller for pointer gaze.
 *
 * Tracks the last movement timestamp and returns to center after `MASCOT_IDLE_RESET_MS`
 * without interaction. Kept as a small closure so it needs no React state.
 */
export interface IdleGazeController {
  updateTo: (
    clientX: number,
    clientY: number,
    rect: { left: number; top: number; width: number; height: number },
    nowMs?: number,
  ) => MascotGaze;
  /** Returns the idle gaze and clears the activity timestamp. */
  reset: () => MascotGaze;
  /** True when the controller has been idle long enough to re-center. */
  shouldRecenter: (nowMs?: number) => boolean;
}

export function createIdleGazeController(
  idleResetMs: number = MASCOT_IDLE_RESET_MS,
  now: () => number = () => Date.now(),
): IdleGazeController {
  let lastActivityMs = now();
  return {
    updateTo(clientX, clientY, rect, nowMs) {
      const at = nowMs ?? now();
      lastActivityMs = at;
      return toMascotGaze({ clientX, clientY }, rect);
    },
    reset() {
      lastActivityMs = now();
      return MASCOT_GAZE_IDLE;
    },
    shouldRecenter(nowMs) {
      return (nowMs ?? now()) - lastActivityMs >= idleResetMs;
    },
  };
}
