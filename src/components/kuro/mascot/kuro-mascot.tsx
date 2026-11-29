"use client";

import { useRef } from "react";
import type { MascotGaze } from "@/lib/experience/mascot-interaction";
import { KuroMascotIdent } from "@/components/kuro/kuro-mascot-ident";
import type { MascotState } from "@/lib/experience/mascot-messages";

export interface KuroMascotProps {
  state: MascotState;
  className?: string;
  /** Normalized gaze target already clamped by mascot-interaction. null = centered. */
  gaze?: MascotGaze | null;
  /** When false, all idle motion is disabled (reduced motion / low power). */
  motionEnabled?: boolean;
  /** Tap/click handler for advancing the speech bubble. */
  onActivate?: () => void;
  /** Accessible label for the interactive wrapper; omit to render as decorative. */
  activationLabel?: string;
}

/**
 * WP-012.6 replaceable mascot boundary.
 *
 * Owns no data and performs no requests. All gaze values are applied as CSS custom
 * properties so the mascot never re-renders on pointer movement. Swapping the renderer
 * inside (e.g. for owner artwork) must not require changes in Home.
 */
export function KuroMascot({
  state,
  className = "",
  gaze = null,
  motionEnabled = true,
  onActivate,
  activationLabel,
}: KuroMascotProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  const style: Record<string, string> = motionEnabled
    ? {
        "--kuro-mascot-yaw": `${((gaze?.x ?? 0) * 10).toFixed(2)}deg`,
        "--kuro-mascot-pitch": `${((gaze?.y ?? 0) * 6).toFixed(2)}deg`,
        "--kuro-mascot-gaze-x": (gaze?.x ?? 0).toFixed(3),
        "--kuro-mascot-gaze-y": (gaze?.y ?? 0).toFixed(3),
      }
    : {
        "--kuro-mascot-yaw": "0deg",
        "--kuro-mascot-pitch": "0deg",
        "--kuro-mascot-gaze-x": "0",
        "--kuro-mascot-gaze-y": "0",
      };

  const body = (
    <div
      ref={stageRef}
      data-kuro-mascot-boundary="true"
      data-mascot-state={state}
      data-mascot-motion={motionEnabled ? "on" : "off"}
      style={style}
      className={`kuro-mascot-gaze-stage relative ${className}`}
    >
      <KuroMascotIdent mode="static" />
    </div>
  );

  if (!onActivate) {
    return body;
  }

  return (
    <button
      type="button"
      onClick={onActivate}
      aria-label={activationLabel ?? "Talk to the Kuromate"}
      className="kuro-mascot-activation block w-full cursor-pointer rounded-3xl bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--kuro-accent)]"
    >
      {body}
    </button>
  );
}
