"use client";

import { useEffect, type RefObject } from "react";

export const SPOTLIGHT_VICINITY_RADIUS_PX = 130;
export const MAGNETIC_ORB_VICINITY_RADIUS_PX = 115;
export const MAGNETIC_ORB_MAX_PULL_PX = 5.5;

export interface ProximityRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Euclidean distance from `(px, py)` to the nearest edge of `rect` (`0` when inside).
 */
export function computeRectDistance(px: number, py: number, rect: ProximityRectLike): number {
  const right = rect.left + rect.width;
  const bottom = rect.top + rect.height;
  const dx = px < rect.left ? rect.left - px : px > right ? px - right : 0;
  const dy = py < rect.top ? rect.top - py : py > bottom ? py - bottom : 0;
  return Math.hypot(dx, dy);
}

/**
 * Smooth spotlight opacity in `[0, 1]` that begins illuminating as the pointer enters
 * `radiusPx` vicinity around a card and peaks smoothly inside it.
 */
export function computeSpotlightAlpha(
  distancePx: number,
  radiusPx = SPOTLIGHT_VICINITY_RADIUS_PX,
): number {
  if (!Number.isFinite(distancePx) || !Number.isFinite(radiusPx) || radiusPx <= 0) return 0;
  if (distancePx <= 0) return 1;
  if (distancePx >= radiusPx) return 0;
  const t = 1 - distancePx / radiusPx;
  // Smooth cubic ease-out falloff so edge bloom feels calm and continuous
  return Number((t * t * (3 - 2 * t)).toFixed(4));
}

/**
 * Smooth magnetic attraction offset `{ x, y }` in pixels for a circular orb within `radiusPx`
 * of its border, bounded strictly within `maxPullPx`.
 */
export function computeMagneticOffset(
  px: number,
  py: number,
  rect: ProximityRectLike,
  radiusPx = MAGNETIC_ORB_VICINITY_RADIUS_PX,
  maxPullPx = MAGNETIC_ORB_MAX_PULL_PX,
): { x: number; y: number } {
  if (!Number.isFinite(px) || !Number.isFinite(py) || radiusPx <= 0 || maxPullPx <= 0) {
    return { x: 0, y: 0 };
  }
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const halfRadius = Math.max(1, Math.min(rect.width, rect.height) / 2);
  const dx = px - cx;
  const dy = py - cy;
  const distFromCenter = Math.hypot(dx, dy);
  const edgeDist = Math.max(0, distFromCenter - halfRadius);

  if (edgeDist >= radiusPx || distFromCenter < 0.001) {
    return { x: 0, y: 0 };
  }

  const closeness = 1 - edgeDist / radiusPx;
  const ease = closeness * closeness * (3 - 2 * closeness);
  // Gently ramp up from exact center so hovering dead-center doesn't jitter
  const centerRamp = Math.min(1, distFromCenter / Math.max(8, halfRadius * 0.65));
  const mag = maxPullPx * ease * centerRamp;

  return {
    x: Number(((dx / distFromCenter) * mag).toFixed(2)),
    y: Number(((dy / distFromCenter) * mag).toFixed(2)),
  };
}

export interface UseProximityFieldOptions {
  reducedMotion?: boolean;
  enabled?: boolean;
}

/**
 * Direct-DOM rAF proximity driver (`WP-013C`) with zero React re-renders per pointer frame.
 * Active strictly on desktop fine-pointer hover devices and disabled under `reducedMotion`.
 */
export function useProximityField(
  containerRef: RefObject<HTMLElement | null>,
  options: UseProximityFieldOptions = {},
): void {
  const { reducedMotion = false, enabled = true } = options;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion || !enabled) return;
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let rafId = 0;
    let pointerX = 0;
    let pointerY = 0;
    let hasPending = false;

    const resetAll = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      hasPending = false;
      const root = containerRef.current;
      if (!root) return;
      root.querySelectorAll<HTMLElement>('[data-kuro-spotlight="true"]').forEach((el) => {
        el.style.setProperty("--kuro-spot-alpha", "0");
      });
      root.querySelectorAll<HTMLElement>('[data-kuro-magnetic-orb="true"]').forEach((el) => {
        el.style.setProperty("--kuro-mag-x", "0px");
        el.style.setProperty("--kuro-mag-y", "0px");
      });
    };

    const flush = () => {
      rafId = 0;
      if (!hasPending) return;
      hasPending = false;
      const root = containerRef.current;
      if (!root) return;

      const spotlights = root.querySelectorAll<HTMLElement>('[data-kuro-spotlight="true"]');
      spotlights.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const dist = computeRectDistance(pointerX, pointerY, rect);
        const alpha = computeSpotlightAlpha(dist, SPOTLIGHT_VICINITY_RADIUS_PX);
        if (alpha > 0) {
          el.style.setProperty("--kuro-spot-x", `${(pointerX - rect.left).toFixed(1)}px`);
          el.style.setProperty("--kuro-spot-y", `${(pointerY - rect.top).toFixed(1)}px`);
        }
        el.style.setProperty("--kuro-spot-alpha", alpha.toFixed(3));
      });

      const orbs = root.querySelectorAll<HTMLElement>('[data-kuro-magnetic-orb="true"]');
      orbs.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const offset = computeMagneticOffset(
          pointerX,
          pointerY,
          rect,
          MAGNETIC_ORB_VICINITY_RADIUS_PX,
          MAGNETIC_ORB_MAX_PULL_PX,
        );
        el.style.setProperty("--kuro-mag-x", `${offset.x.toFixed(2)}px`);
        el.style.setProperty("--kuro-mag-y", `${offset.y.toFixed(2)}px`);
      });
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      hasPending = true;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", resetAll);
    window.addEventListener("blur", resetAll);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", resetAll);
      window.removeEventListener("blur", resetAll);
      resetAll();
    };
  }, [containerRef, enabled, reducedMotion]);
}
