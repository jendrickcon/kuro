import { KURO_MASCOT_PERF_THRESHOLDS } from "@/lib/experience/kuro-mascot-identity";

export interface PerformanceGuardOptions {
  warmupMs?: number;
  minAcceptableFps?: number;
  sustainedLowFpsMs?: number;
  windowSampleMs?: number;
}

export interface PerformanceGuardUpdate {
  downgraded: boolean;
  measuredFps: number | null;
  lowFpsStreakMs: number;
  inWarmup: boolean;
}

export interface PerformanceGuard {
  start: (nowMs: number) => void;
  recordFrame: (nowMs: number, mode: "active" | "idle") => PerformanceGuardUpdate;
  isDowngraded: () => boolean;
  reset: () => void;
}

/**
 * Rolling FPS monitor that ignores initial shader compilation warm-up and
 * intentional idle throttling, triggering a permanent one-way downgrade only
 * when active rendering sustains below threshold for the configured duration.
 */
export function createPerformanceGuard(
  options: PerformanceGuardOptions = {},
): PerformanceGuard {
  const warmupMs = options.warmupMs ?? KURO_MASCOT_PERF_THRESHOLDS.warmupMs;
  const minAcceptableFps = options.minAcceptableFps ?? KURO_MASCOT_PERF_THRESHOLDS.minAcceptableFps;
  const sustainedLowFpsMs =
    options.sustainedLowFpsMs ?? KURO_MASCOT_PERF_THRESHOLDS.sustainedLowFpsMs;
  const windowSampleMs = options.windowSampleMs ?? 500;

  let startMs: number | null = null;
  let windowStartMs: number | null = null;
  let windowFrames = 0;
  let lowFpsStreakMs = 0;
  let downgraded = false;
  let lastMeasuredFps: number | null = null;

  return {
    start(nowMs: number) {
      startMs = nowMs;
      windowStartMs = null;
      windowFrames = 0;
      lowFpsStreakMs = 0;
      lastMeasuredFps = null;
    },

    recordFrame(nowMs: number, mode: "active" | "idle"): PerformanceGuardUpdate {
      if (downgraded) {
        return {
          downgraded: true,
          measuredFps: lastMeasuredFps,
          lowFpsStreakMs,
          inWarmup: false,
        };
      }

      if (startMs === null) {
        startMs = nowMs;
      }

      const inWarmup = nowMs - startMs < warmupMs;
      if (inWarmup || mode !== "active") {
        // Ignore shader warm-up and intentional idle throttling windows.
        windowStartMs = null;
        windowFrames = 0;
        if (inWarmup) {
          lowFpsStreakMs = 0;
        }
        return {
          downgraded: false,
          measuredFps: lastMeasuredFps,
          lowFpsStreakMs,
          inWarmup,
        };
      }

      if (windowStartMs === null) {
        windowStartMs = nowMs;
        windowFrames = 0;
        return {
          downgraded: false,
          measuredFps: lastMeasuredFps,
          lowFpsStreakMs,
          inWarmup: false,
        };
      }

      windowFrames += 1;
      const elapsedMs = nowMs - windowStartMs;
      if (elapsedMs <= 0) {
        return {
          downgraded: false,
          measuredFps: lastMeasuredFps,
          lowFpsStreakMs,
          inWarmup: false,
        };
      }
      if (elapsedMs > 1500) {
        // Tab or screen pause gap — treat as a clean resume rather than 0 FPS.
        windowStartMs = nowMs;
        windowFrames = 0;
        return {
          downgraded: false,
          measuredFps: lastMeasuredFps,
          lowFpsStreakMs,
          inWarmup: false,
        };
      }
      if (elapsedMs < windowSampleMs) {
        return {
          downgraded: false,
          measuredFps: lastMeasuredFps,
          lowFpsStreakMs,
          inWarmup: false,
        };
      }

      const fps = Math.round((windowFrames * 1000) / Math.max(1, elapsedMs));
      lastMeasuredFps = fps;
      windowStartMs = nowMs;
      windowFrames = 0;

      if (fps < minAcceptableFps) {
        lowFpsStreakMs += elapsedMs;
        if (lowFpsStreakMs >= sustainedLowFpsMs) {
          downgraded = true;
        }
      } else {
        lowFpsStreakMs = 0;
      }

      return {
        downgraded,
        measuredFps: fps,
        lowFpsStreakMs,
        inWarmup: false,
      };
    },

    isDowngraded() {
      return downgraded;
    },

    reset() {
      startMs = null;
      windowStartMs = null;
      windowFrames = 0;
      lowFpsStreakMs = 0;
      downgraded = false;
      lastMeasuredFps = null;
    },
  };
}
