import { KURO_MASCOT_PERF_THRESHOLDS } from "@/lib/experience/kuro-mascot-identity";

export interface VisibilityLoopOptions {
  element: Element;
  isActive: () => boolean;
  onFrame: (nowMs: number, mode: "active" | "idle") => void;
  idleFps?: number;
}

export interface VisibilityLoopHandle {
  start: () => void;
  notifyActivity: () => void;
  dispose: () => void;
  isRunning: () => boolean;
  isVisible: () => boolean;
}

/**
 * Coordinated animation loop enforcing Kuro's render-loop policy:
 * - Offscreen (`IntersectionObserver`) -> 0 FPS
 * - Hidden tab (`document.hidden`) -> 0 FPS
 * - Visible + idle -> throttled (~20 FPS default) for breathing & blinks
 * - Visible + active interaction/transition -> full rAF (~60 FPS)
 */
export function createVisibilityLoop(options: VisibilityLoopOptions): VisibilityLoopHandle {
  const { element, isActive, onFrame } = options;
  const idleIntervalMs = Math.round(
    1000 / Math.max(1, options.idleFps ?? KURO_MASCOT_PERF_THRESHOLDS.idleFpsCap),
  );

  let started = false;
  let disposed = false;
  let intersecting = true;
  let running = false;
  let rafId = 0;
  let timeoutId = 0;

  function clearScheduled() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timeoutId) {
      window.clearTimeout(timeoutId);
      timeoutId = 0;
    }
    running = false;
  }

  function canRender(): boolean {
    if (disposed || !started) return false;
    if (typeof document !== "undefined" && document.hidden) return false;
    return intersecting;
  }

  function scheduleNext() {
    if (!canRender() || running) return;
    running = true;

    if (isActive()) {
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    timeoutId = window.setTimeout(() => {
      timeoutId = 0;
      if (!canRender()) {
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    }, idleIntervalMs);
  }

  function tick(nowMs: number) {
    rafId = 0;
    running = false;
    if (!canRender()) return;

    const mode: "active" | "idle" = isActive() ? "active" : "idle";
    onFrame(nowMs, mode);
    scheduleNext();
  }

  const observer =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1];
            if (!entry) return;
            const nextVisible = entry.isIntersecting || entry.intersectionRatio > 0;
            if (nextVisible === intersecting) return;
            intersecting = nextVisible;
            if (!intersecting) {
              clearScheduled();
            } else {
              scheduleNext();
            }
          },
          { threshold: 0.01 },
        )
      : null;

  observer?.observe(element);

  function handleVisibilityChange() {
    if (typeof document !== "undefined" && document.hidden) {
      clearScheduled();
    } else {
      scheduleNext();
    }
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  return {
    start() {
      if (disposed || started) return;
      started = true;
      if (canRender()) {
        onFrame(performance.now(), isActive() ? "active" : "idle");
        scheduleNext();
      }
    },
    notifyActivity() {
      if (!canRender()) return;
      if (timeoutId) {
        window.clearTimeout(timeoutId);
        timeoutId = 0;
        running = false;
      }
      scheduleNext();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearScheduled();
      observer?.disconnect();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    },
    isRunning: () => running,
    isVisible: () => canRender(),
  };
}
