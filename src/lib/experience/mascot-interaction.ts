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
/** Calm hover pause (ms) before emitting an ambient hero soundwave ripple. */
export const MASCOT_POINTER_DWELL_MS = 300;
/** Minimum pointer displacement (px) required to re-arm the dwell ripple at a new spot. */
const MASCOT_DWELL_MOVE_THRESHOLD_PX = 10;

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

/* ------------------------------------------------------------------------------------------------
 * WP-012.6 final patch — full-hero 2.5D interaction field.
 *
 * The original implementation tracked the pointer only inside the mascot panel and pushed every
 * sample through React state. This controller instead:
 *
 * - listens on the whole Home hero (one normalized field, not just the SVG);
 * - samples into refs, writes one eased first step when idle, then continues in requestAnimationFrame;
 * - eases toward the target so the body visibly *turns* rather than snapping;
 * - returns gently to neutral when interaction ends;
 * - never calls preventDefault, so vertical scrolling always survives on touch;
 * - stops all work when the tab is hidden or the component unmounts.
 *
 * No React, no storage, no network. The React layer only mounts and disposes it.
 * ---------------------------------------------------------------------------------------------- */

/**
 * Visual transform ranges for the layered mascot. Values are the *maximum* applied at full
 * deflection; they are intentionally small so the microphone silhouette stays readable.
 */
export const HERO_TRANSFORM_RANGES = Object.freeze({
  /** Body rotation, degrees. */
  bodyYawDeg: 7,
  bodyPitchDeg: 4,
  /** Body translation, pixels. */
  bodyShiftPx: 5,
  /** Eye travel, pixels. Base (socket+iris) is small; the pupil travels furthest. */
  eyeXPx: 2.5,
  eyeYPx: 1.6,
  pupilXPx: 5.5,
  pupilYPx: 3.4,
  /** Face tier — deliberately smaller than the body so the hierarchy reads body > head > face. */
  faceShiftPx: 3,
  faceYawDeg: 1.5,
  facePitchDeg: 1,
  /** Headset / earcup / cat-ear parallax, pixels (counter-rotated slightly for depth). */
  headsetShiftPx: 2.5,
  headsetYawDeg: 3,
  /** Floating ring counter-parallax, pixels. */
  ringShiftPx: 3.5,
  /** Speech bubble parallax, pixels. */
  bubbleShiftPx: 2,
});

/** Easing factor per animation frame at ~60fps (0..1). Lower = smoother/laggier. */
export const HERO_EASE = 0.14;
/** Touch: how long the mascot stays deflected after a tap before returning to neutral. */
export const TOUCH_RETURN_MS = 650;

export interface HeroField {
  /** -1..1, already clamped. */
  x: number;
  /** -1..1, already clamped. */
  y: number;
}

export const HERO_FIELD_CENTER: Readonly<HeroField> = Object.freeze({ x: 0, y: 0 });

/** Normalizes a client point into -1..1 against a rect, clamping outside points. */
export function normalizeHeroPoint(
  point: { clientX: number; clientY: number },
  rect: { left: number; top: number; width: number; height: number },
): HeroField {
  if (!(rect.width > 0) || !(rect.height > 0)) return { ...HERO_FIELD_CENTER };
  const nx = (point.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
  const ny = (point.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
  return { x: clampUnit(nx), y: clampUnit(ny) };
}

/** Frame-rate independent ease from `current` toward `target`. */
export function easeHeroField(current: HeroField, target: HeroField, factor = HERO_EASE): HeroField {
  const f = Math.max(0, Math.min(1, factor));
  return {
    x: current.x + (target.x - current.x) * f,
    y: current.y + (target.y - current.y) * f,
  };
}

export function isHeroFieldSettled(field: HeroField, epsilon = 0.0015): boolean {
  return Math.abs(field.x) < epsilon && Math.abs(field.y) < epsilon;
}

/**
 * Maps a normalized field to the CSS custom properties consumed by the mascot stylesheet.
 * Pure, so the exact ranges are testable without a DOM.
 */
export function heroFieldToCssVars(
  field: HeroField,
  options: { eyesOnly?: boolean } = {},
): Record<string, string> {
  const r = HERO_TRANSFORM_RANGES;
  const eyesOnly = Boolean(options.eyesOnly);

  const bodyYaw = eyesOnly ? 0 : field.x * r.bodyYawDeg;
  const bodyPitch = eyesOnly ? 0 : field.y * r.bodyPitchDeg;

  return {
    "--kuro-hero-x": field.x.toFixed(4),
    "--kuro-hero-y": field.y.toFixed(4),
    "--kuro-hero-body-rot": `${bodyYaw.toFixed(3)}deg`,
    "--kuro-hero-body-tilt": `${(bodyPitch * -1).toFixed(3)}deg`,
    "--kuro-hero-body-shift-x": `${(eyesOnly ? 0 : field.x * r.bodyShiftPx).toFixed(2)}px`,
    "--kuro-hero-body-shift-y": `${(eyesOnly ? 0 : field.y * r.bodyShiftPx * 0.4).toFixed(2)}px`,
    "--kuro-hero-eye-x": `${(field.x * r.eyeXPx).toFixed(2)}px`,
    "--kuro-hero-eye-y": `${(field.y * r.eyeYPx).toFixed(2)}px`,
    "--kuro-hero-iris-x": `${(field.x * r.eyeXPx * 0.6).toFixed(2)}px`,
    "--kuro-hero-iris-y": `${(field.y * r.eyeYPx * 0.6).toFixed(2)}px`,
    "--kuro-hero-pupil-x": `${(field.x * r.pupilXPx).toFixed(2)}px`,
    "--kuro-hero-pupil-y": `${(field.y * r.pupilYPx).toFixed(2)}px`,
    "--kuro-hero-face-x": `${(eyesOnly ? 0 : field.x * r.faceShiftPx).toFixed(2)}px`,
    "--kuro-hero-face-y": `${(eyesOnly ? 0 : field.y * r.faceShiftPx * 0.6).toFixed(2)}px`,
    "--kuro-hero-face-rot": `${(eyesOnly ? 0 : field.x * r.faceYawDeg).toFixed(3)}deg`,
    "--kuro-hero-face-tilt": `${(eyesOnly ? 0 : field.y * r.facePitchDeg * -1).toFixed(3)}deg`,
    "--kuro-hero-headset-x": `${(eyesOnly ? 0 : field.x * r.headsetShiftPx).toFixed(2)}px`,
    "--kuro-hero-headset-y": `${(eyesOnly ? 0 : field.y * r.headsetShiftPx * 0.5).toFixed(2)}px`,
    "--kuro-hero-headset-rot": `${(eyesOnly ? 0 : field.x * r.headsetYawDeg).toFixed(3)}deg`,
    "--kuro-hero-ring-x": `${(eyesOnly ? 0 : field.x * -r.ringShiftPx).toFixed(2)}px`,
    "--kuro-hero-ring-y": `${(eyesOnly ? 0 : field.y * -r.ringShiftPx * 0.5).toFixed(2)}px`,
    "--kuro-hero-bubble-x": `${(field.x * r.bubbleShiftPx).toFixed(2)}px`,
    "--kuro-hero-bubble-y": `${(field.y * r.bubbleShiftPx * 0.5).toFixed(2)}px`,
  };
}

/** Neutral (all-zero) variables, used for reduced motion and initial paint. */
export function neutralHeroVars(): Record<string, string> {
  return heroFieldToCssVars(HERO_FIELD_CENTER);
}

export interface HeroPointerChannel {
  x: number;
  y: number;
  active: boolean;
  lastActivityMs: number;
}

export interface HeroInteractionOptions {
  /** The element that receives pointer/touch input (the whole hero). */
  field: HTMLElement;
  /** Element receiving the CSS custom properties (mascot + bubble wrapper). */
  surface: HTMLElement;
  /** True on touch-first devices. */
  hasFinePointer: boolean;
  /** Eyes-only mode for low-power devices. */
  eyesOnly?: boolean;
  /** Optional mutable ref mirrored in parallel for procedural 3D tracking (no React renders). */
  fieldRef?: { current: HeroPointerChannel };
  /** Extra callback fired on a tap/click of the mascot itself. */
  onActivate?: () => void;
  /** Optional element whose taps advance the bubble (defaults to `surface`). */
  activationTarget?: HTMLElement | null;
  /** Optional callback fired once after a fine pointer rests calmly for `dwellMs` inside the field. */
  onPointerDwell?: (point: { x: number; y: number }) => void;
  /** Calm hover threshold in ms before firing `onPointerDwell` (default 300ms). */
  dwellMs?: number;
}

export interface HeroInteractionHandle {
  dispose: () => void;
  /** Exposed for tests/telemetry: number of rAF frames that wrote variables. */
  readonly framesWritten: () => number;
}

/**
 * Mounts the hero interaction field. Writes CSS variables from a single rAF loop and stops
 * the loop whenever the field is settled, so an idle Home costs nothing.
 */
export function attachHeroInteraction(options: HeroInteractionOptions): HeroInteractionHandle {
  const { field, surface, hasFinePointer } = options;
  const eyesOnly = Boolean(options.eyesOnly);
  const activationTarget = options.activationTarget ?? surface;

  const target: HeroField = { ...HERO_FIELD_CENTER };
  const current: HeroField = { ...HERO_FIELD_CENTER };

  let rafId = 0;
  let running = false;
  let disposed = false;
  let framesWritten = 0;
  let touchActive = false;
  let touchStart: { x: number; y: number } | null = null;
  let touchReturnTimer: ReturnType<typeof setTimeout> | null = null;
  let dwellTimer: ReturnType<typeof setTimeout> | null = null;
  let lastDwellSpot: { x: number; y: number } | null = null;
  let lastDwellEmitSpot: { x: number; y: number } | null = null;
  const dwellDelayMs = Math.max(120, options.dwellMs ?? MASCOT_POINTER_DWELL_MS);

  function clearDwellTimer() {
    if (dwellTimer) {
      clearTimeout(dwellTimer);
      dwellTimer = null;
    }
  }

  function schedulePointerDwell(localX: number, localY: number) {
    if (!hasFinePointer || eyesOnly || !options.onPointerDwell || disposed || document.hidden) return;
    if (
      lastDwellEmitSpot &&
      Math.hypot(localX - lastDwellEmitSpot.x, localY - lastDwellEmitSpot.y) < MASCOT_DWELL_MOVE_THRESHOLD_PX
    ) {
      return;
    }
    if (
      lastDwellSpot &&
      Math.hypot(localX - lastDwellSpot.x, localY - lastDwellSpot.y) < 3 &&
      dwellTimer
    ) {
      return;
    }
    lastDwellSpot = { x: localX, y: localY };
    clearDwellTimer();
    dwellTimer = setTimeout(() => {
      dwellTimer = null;
      if (disposed || document.hidden) return;
      lastDwellEmitSpot = { x: localX, y: localY };
      options.onPointerDwell?.({ x: localX, y: localY });
    }, dwellDelayMs);
  }

  function write(f: HeroField) {
    const vars = heroFieldToCssVars(f, { eyesOnly });
    for (const [key, value] of Object.entries(vars)) {
      surface.style.setProperty(key, value);
    }
    if (options.fieldRef) {
      const active = !isHeroFieldSettled(target) || touchActive;
      options.fieldRef.current = {
        x: eyesOnly ? 0 : f.x,
        y: eyesOnly ? 0 : -f.y,
        active,
        lastActivityMs:
          active && typeof performance !== "undefined" ? performance.now() : options.fieldRef.current.lastActivityMs,
      };
    }
    framesWritten += 1;
  }

  function tick() {
    rafId = 0;
    if (disposed) return;

    const next = easeHeroField(current, target);
    current.x = next.x;
    current.y = next.y;
    write(current);

    const settled = isHeroFieldSettled(current) && isHeroFieldSettled(target);
    if (settled) {
      current.x = 0;
      current.y = 0;
      target.x = 0;
      target.y = 0;
      write(current);
      running = false;
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (running || disposed) return;
    if (document.hidden) return;
    running = true;
    rafId = requestAnimationFrame(tick);
  }

  function updateTargetFromPoint(clientX: number, clientY: number, rect?: DOMRect) {
    const resolvedRect = rect ?? field.getBoundingClientRect();
    const normalized = normalizeHeroPoint({ clientX, clientY }, resolvedRect);
    target.x = normalized.x;
    target.y = normalized.y;
    if (options.fieldRef && !eyesOnly) {
      options.fieldRef.current.lastActivityMs =
        typeof performance !== "undefined" ? performance.now() : Date.now();
    }
    applyFirstEasedStepIfSettled();
    ensureRunning();
  }

  /**
   * Start visibly moving on the first sample, then let the rAF loop continue easing to target.
   */
  function applyFirstEasedStepIfSettled() {
    if (running || !isHeroFieldSettled(current)) return;
    const firstStep = easeHeroField(current, target);
    current.x = firstStep.x;
    current.y = firstStep.y;
    write(current);
  }

  function onPointerMove(event: PointerEvent) {
    if (event.pointerType === "touch") return; // touch handled in the drag path
    const rect = field.getBoundingClientRect();
    updateTargetFromPoint(event.clientX, event.clientY, rect);
    schedulePointerDwell(event.clientX - rect.left, event.clientY - rect.top);
  }

  function onPointerLeave() {
    clearDwellTimer();
    lastDwellSpot = null;
    lastDwellEmitSpot = null;
    target.x = 0;
    target.y = 0;
    ensureRunning();
  }

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    if (!touch) return;
    touchActive = true;
    touchStart = { x: touch.clientX, y: touch.clientY };
    if (touchReturnTimer) {
      clearTimeout(touchReturnTimer);
      touchReturnTimer = null;
    }
    updateTargetFromPoint(touch.clientX, touch.clientY);
  }

  function onTouchMove(event: TouchEvent) {
    if (!touchActive || !touchStart) return;
    const touch = event.touches[0];
    if (!touch) return;
    const dx = Math.abs(touch.clientX - touchStart.x);
    const dy = Math.abs(touch.clientY - touchStart.y);
    // Predominantly-vertical movement is a scroll: stop driving the mascot and let it happen.
    if (dy > dx * 1.5 && dy > 8) {
      target.x = 0;
      target.y = 0;
      ensureRunning();
      return;
    }
    updateTargetFromPoint(touch.clientX, touch.clientY);
  }

  function scheduleReturnToNeutral() {
    if (touchReturnTimer) clearTimeout(touchReturnTimer);
    touchReturnTimer = setTimeout(() => {
      touchReturnTimer = null;
      target.x = 0;
      target.y = 0;
      ensureRunning();
    }, TOUCH_RETURN_MS);
  }

  function onTouchEnd() {
    touchActive = false;
    touchStart = null;
    scheduleReturnToNeutral();
  }

  function onActivateClick(event: MouseEvent) {
    if (disposed) return;
    const el = event.target as Node | null;
    if (!el || !activationTarget.contains(el)) return;
    options.onActivate?.();
  }

  /** Hidden tab: stop the loop entirely; visible tab: resume only if not settled. */
  function onVisibilityChange() {
    if (document.hidden) {
      clearDwellTimer();
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      return;
    }
    ensureRunning();
  }

  // `pointermove` is passive and only used for fine pointers; touch uses dedicated handlers.
  if (hasFinePointer) {
    field.addEventListener("pointermove", onPointerMove, { passive: true });
    field.addEventListener("pointerleave", onPointerLeave, { passive: true });
  }
  field.addEventListener("touchstart", onTouchStart, { passive: true });
  field.addEventListener("touchmove", onTouchMove, { passive: true });
  field.addEventListener("touchend", onTouchEnd, { passive: true });
  field.addEventListener("touchcancel", onTouchEnd, { passive: true });
  if (options.onActivate) {
    activationTarget.addEventListener("click", onActivateClick);
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  write(current);

  return {
    dispose() {
      disposed = true;
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      clearDwellTimer();
      if (touchReturnTimer) clearTimeout(touchReturnTimer);
      field.removeEventListener("pointermove", onPointerMove);
      field.removeEventListener("pointerleave", onPointerLeave);
      field.removeEventListener("touchstart", onTouchStart);
      field.removeEventListener("touchmove", onTouchMove);
      field.removeEventListener("touchend", onTouchEnd);
      field.removeEventListener("touchcancel", onTouchEnd);
      activationTarget.removeEventListener("click", onActivateClick);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
    framesWritten: () => framesWritten,
  };
}
