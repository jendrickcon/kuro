/**
 * WP-012.6 — pure mascot speech-bubble controller.
 *
 * Rebuilt from the AI Studio message idea. Deliberately pure: no DOM, no timers, no React.
 * It answers three questions deterministically:
 *   1. what should the bubble say next,
 *   2. when is it allowed to change,
 *   3. what happens when the tab is hidden.
 */

export type MascotState =
  | "idle"
  | "greeting"
  | "listening"
  | "ready"
  | "preparing"
  | "error";

export const MASCOT_MESSAGES: Readonly<Record<MascotState, readonly string[]>> = Object.freeze({
  greeting: Object.freeze([
    "Welcome to Kuro.",
    "More voices, clearer ideas.",
    "What should we explore today?",
    "Drop a reading or topic — we'll make it click.",
    "Maya, Leo, and Sam are warming up the mics.",
    "Commute-ready study podcasts in seconds.",
    "Psst… try tapping the glowing K.",
    "My headphones are fluffier than they look.",
    "Quick recap or deep dive? Your call.",
  ]),
  idle: Object.freeze([
    "Paste a topic or a chunk of your reading.",
    "I'll turn it into a conversation you can actually follow.",
    "Two Kuromates, or three?",
  ]),
  listening: Object.freeze([
    "Take your time — your draft stays here.",
    "Go ahead, I'm listening.",
  ]),
  ready: Object.freeze([
    "Ready when you are.",
    "Everything's set. Press Create episode.",
  ]),
  preparing: Object.freeze([
    "Give me a moment — I'm lining up the voices.",
    "Preparing your conversation.",
  ]),
  error: Object.freeze([
    "That didn't come through. Want to try again?",
    "Something broke on the way. Your text is still safe.",
  ]),
});

/** Playful reactions triggered when the user clicks Kuro rapidly (4+ taps in 4.5s). */
export const MASCOT_SPAM_CLICK_MESSAGES: readonly string[] = Object.freeze([
  "Hey! That tickles!",
  "Easy there — my plush fur is getting frizzy!",
  "Okay, okay, I'm awake!",
  "Stop clicking me now!",
  "You're gonna poke a hole in my headphones!",
  "I'm a microphone, not a stress ball!",
  "Alright, truce — let's make a podcast?",
]);

/** Fallback order used when a state has no messages (defensive, never expected). */
const FALLBACK_ORDER: readonly MascotState[] = ["idle", "greeting"];

export const MASCOT_FIRST_MESSAGE_DELAY_MS = 600;
export const MASCOT_ROTATION_INTERVAL_MS = 7000;
export const MASCOT_TAP_THROTTLE_MS = 2500;

export interface MascotMessageState {
  /** Current mascot state that drives the pool. */
  state: MascotState;
  /** Index within the active pool. */
  index: number;
  /** Timestamp (ms) of the last accepted change, or null if none yet. */
  lastChangeMs: number | null;
}

export function createMascotMessageState(state: MascotState = "idle"): MascotMessageState {
  return { state, index: 0, lastChangeMs: null };
}

export function getMascotPool(state: MascotState): readonly string[] {
  const pool = MASCOT_MESSAGES[state];
  if (pool && pool.length > 0) return pool;
  const fallback = FALLBACK_ORDER.find((candidate) => MASCOT_MESSAGES[candidate].length > 0);
  return fallback ? MASCOT_MESSAGES[fallback] : [];
}

/** Returns the message currently shown for the given state. */
export function getCurrentMascotMessage(state: MascotMessageState): string {
  const pool = getMascotPool(state.state);
  if (pool.length === 0) return "";
  return pool[state.index % pool.length];
}

/** Advances to the next message, never repeating the previous one. */
export function nextMascotMessage(
  state: MascotMessageState,
  nowMs: number,
): MascotMessageState {
  const pool = getMascotPool(state.state);
  if (pool.length <= 1) {
    return { ...state, lastChangeMs: nowMs };
  }
  return { ...state, index: (state.index + 1) % pool.length, lastChangeMs: nowMs };
}

/** Switches state, restarting the pool but preserving rate-limit bookkeeping. */
export function setMascotState(
  state: MascotMessageState,
  nextState: MascotState,
  nowMs: number,
): MascotMessageState {
  if (state.state === nextState) return state;
  return { ...state, state: nextState, index: 0, lastChangeMs: nowMs };
}

/**
 * Whether a user-initiated tap may advance the bubble.
 * Throttled to one advance per `MASCOT_TAP_THROTTLE_MS`.
 */
export function canTapAdvance(
  state: MascotMessageState,
  nowMs: number,
  throttleMs: number = MASCOT_TAP_THROTTLE_MS,
): boolean {
  if (state.lastChangeMs === null) return true;
  return nowMs - state.lastChangeMs >= throttleMs;
}

/** Whether the automatic rotation should advance at `nowMs`. */
export function isRotationDue(
  state: MascotMessageState,
  nowMs: number,
  intervalMs: number = MASCOT_ROTATION_INTERVAL_MS,
): boolean {
  if (state.lastChangeMs === null) return false;
  return nowMs - state.lastChangeMs >= intervalMs;
}

/**
 * Hidden-tab timer policy.
 *
 * When the document becomes hidden all bubble timers stop. On return, the controller resumes
 * from the remaining time instead of firing a burst of catch-up rotations.
 */
export interface MascotTimerState {
  running: boolean;
  /** Remaining ms until the next automatic rotation. */
  remainingMs: number;
  /** Timestamp the timer started running, or null while paused. */
  startedAtMs: number | null;
}

export function createMascotTimerState(remainingMs: number = MASCOT_ROTATION_INTERVAL_MS): MascotTimerState {
  return { running: false, remainingMs, startedAtMs: null };
}

export function startMascotTimer(timer: MascotTimerState, nowMs: number): MascotTimerState {
  if (timer.running) return timer;
  return { ...timer, running: true, startedAtMs: nowMs };
}

/** Pauses the timer, preserving exactly how much time was left. No catch-up bursts. */
export function pauseMascotTimer(timer: MascotTimerState, nowMs: number): MascotTimerState {
  if (!timer.running || timer.startedAtMs === null) {
    return { ...timer, running: false, startedAtMs: null };
  }
  const elapsed = Math.max(0, nowMs - timer.startedAtMs);
  return {
    running: false,
    remainingMs: Math.max(0, timer.remainingMs - elapsed),
    startedAtMs: null,
  };
}

export function resetMascotTimer(
  timer: MascotTimerState,
  nowMs: number,
  intervalMs: number = MASCOT_ROTATION_INTERVAL_MS,
): MascotTimerState {
  return { running: timer.running, remainingMs: intervalMs, startedAtMs: timer.running ? nowMs : null };
}

/**
 * Applies a document-visibility change to the timer.
 * Hidden → pause. Visible → resume with the remaining time intact.
 */
export function applyVisibilityChange(
  timer: MascotTimerState,
  hidden: boolean,
  nowMs: number,
): MascotTimerState {
  return hidden ? pauseMascotTimer(timer, nowMs) : startMascotTimer(timer, nowMs);
}
