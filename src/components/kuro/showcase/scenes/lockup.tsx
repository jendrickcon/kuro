import React from "react";
import {
  SHOWCASE_PALETTE,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";
import { easeOutBack, volumeStretch } from "@/lib/showcase/character-rig";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import type { ShowcaseSceneProps } from "./types";

/**
 * Finale Brand Lockup (d3: 76–80s).
 * Full overscan warm dark Kuro studio canvas (#141210), acoustic wood slats,
 * radiant golden studio spotlight, orbiting halo rings, sweeping volumetric fading swoop trail,
 * real 3D Fluffy Plush Kuro hero (composited by ShowcaseStage) or 2.5D plush fallback,
 * kinetic "Kuro" wordmark, and shimmering "More voices. Clearer ideas." tagline.
 */
export const LockupScene: React.FC<ShowcaseSceneProps> = ({
  t,
  uid,
  hideKuroActor = false,
}) => {
  const swoopRaw = rangeProgress(t, 88.5, 89.32);
  const swoop = smoothstep(swoopRaw);
  const settleBounce = Math.sin(rangeProgress(t, 89.18, 89.85) * Math.PI);
  const { scaleX: kSx, scaleY: kSy } = volumeStretch(
    (1 - swoop) * 0.14 - settleBounce * 0.12
  );

  // Curved Bézier swoop from upper-right (316, 128) -> control (236, 174) -> center (180, 254)
  const inv = 1 - swoop;
  const kuroX = inv * inv * 316 + 2 * inv * swoop * 236 + swoop * swoop * 180;
  const kuroY =
    inv * inv * 128 +
    2 * inv * swoop * 174 +
    swoop * swoop * 254 +
    Math.sin(t * 3.2) * 5 * swoop;
  const kuroTilt = (1 - swoop) * -26 + Math.sin(t * 2.4) * 2.5 * swoop;

  const titleIn = easeOutBack(rangeProgress(t, 88.85, 89.65));
  const tagIn = smoothstep(rangeProgress(t, 89.4, 90.25));
  const shimmerX = -80 + rangeProgress(t, 89.9, 92.1) * 440;

  return (
    <g>
      <defs>
        <radialGradient id={`lk-spot-${uid}`} cx="50%" cy="40%" r="54%">
          <stop offset="0%" stopColor="#F5B942" stopOpacity="0.22" />
          <stop offset="48%" stopColor="#D94B2B" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#141210" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`lk-shimmer-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F5B942" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFF7D6" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#F5B942" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Full Overscan Warm Dark Studio Background */}
      <rect x="-50" y="-40" width="460" height="720" fill={SHOWCASE_PALETTE.darkBg} />

      {/* Subtle Vertical Studio Acoustic Wood Slats Across Overscan */}
      {Array.from({ length: 19 }, (_, i) => (
        <rect
          key={i}
          x={-48 + i * 24.5}
          y="-40"
          width="11"
          height="720"
          fill="#1E1A17"
          opacity="0.58"
        />
      ))}

      {/* Warm Radial Spotlight Glow */}
      <rect x="-50" y="-40" width="460" height="720" fill={`url(#lk-spot-${uid})`} />

      {/* Delicate Orbiting Studio Halo Rings Behind Kuro */}
      <g opacity={swoop * 0.48}>
        <circle
          cx="180"
          cy="252"
          r={(78 + Math.sin(t * 2) * 3).toFixed(1)}
          fill="none"
          stroke={SHOWCASE_PALETTE.gold}
          strokeWidth="1.2"
          strokeDasharray="6 8"
          transform={`rotate(${((t - 88.5) * 14).toFixed(1)} 180 252)`}
        />
        <circle
          cx="180"
          cy="252"
          r={(104 + Math.cos(t * 1.8) * 3).toFixed(1)}
          fill="none"
          stroke={SHOWCASE_PALETTE.cyan}
          strokeWidth="1"
          strokeDasharray="3 12"
          opacity="0.55"
          transform={`rotate(${(-(t - 88.5) * 10).toFixed(1)} 180 252)`}
        />
      </g>

      {/* Soft Floating Warm Golden Bokeh Motes */}
      {Array.from({ length: 18 }, (_, i) => {
        const bx = -10 + seededRand(i * 11 + 2) * 380 + Math.sin(t * 0.9 + i) * 10;
        const by = 40 + seededRand(i * 17 + 5) * 520 + Math.cos(t * 0.8 + i) * 10;
        const br = 1.6 + seededRand(i * 23) * 3.2;
        return (
          <circle
            key={i}
            cx={bx.toFixed(1)}
            cy={by.toFixed(1)}
            r={br.toFixed(1)}
            fill={
              i % 3 === 0
                ? SHOWCASE_PALETTE.cyan
                : i % 2 === 0
                  ? SHOWCASE_PALETTE.gold
                  : SHOWCASE_PALETTE.coral
            }
            opacity={(0.14 + 0.16 * Math.sin(t * 2.2 + i)).toFixed(2)}
          />
        );
      })}

      {/* Sweeping Volumetric Golden-Cyan Fading Swoop Trail Behind Kuro */}
      {swoopRaw > 0.04 && t < 91.1 && (
        <KuroMotionTrail
          headX={kuroX}
          headY={kuroY + 2}
          tailX={324}
          tailY={122}
          ctrlX={246}
          ctrlY={164}
          t={t}
          maxHalfWidth={11}
          renderStyle="plush"
          sparkleDensity={1.0}
          intensity={
            Math.min(1, swoopRaw * 2.1) *
            (1 - smoothstep(rangeProgress(t, 89.5, 91.05)))
          }
        />
      )}

      {/* Sculpted 2.5D Fluffy Kuro Fallback (hidden cleanly when real 3D Fluffy Plush Hero is active) */}
      {!hideKuroActor && (
        <g
          opacity={Math.min(1, swoop * 1.35)}
          transform={`translate(${kuroX.toFixed(1)} ${kuroY.toFixed(1)}) rotate(${kuroTilt.toFixed(1)}) scale(${kSx.toFixed(3)} ${kSy.toFixed(3)})`}
        >
          <ShowcaseKuroActor
            x={0}
            y={0}
            scale={0.86 + swoop * 0.48}
            t={t}
            action={swoopRaw < 0.96 ? "swoop_hero" : "wave_celebrate"}
            localP={swoopRaw}
            expression="starry"
            renderStyle="plush"
          />
        </g>
      )}

      {/* Kinetic "Kuro" Wordmark */}
      <g
        opacity={Math.min(1, Math.max(0, titleIn))}
        transform={`translate(180 ${(398 + (1 - titleIn) * 18).toFixed(1)})`}
      >
        <text
          x="0"
          y="0"
          fill={SHOWCASE_PALETTE.cream}
          fontSize="54"
          fontWeight="900"
          letterSpacing="-1.6"
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          Kuro
        </text>
        <circle cx="64" cy="-6" r="5.5" fill={SHOWCASE_PALETTE.brandCoral} />
      </g>

      {/* Minimal Warm Divider Rule */}
      <line
        x1={(180 - 44 * tagIn).toFixed(1)}
        y1="422"
        x2={(180 + 44 * tagIn).toFixed(1)}
        y2="422"
        stroke={SHOWCASE_PALETTE.gold}
        strokeWidth="1.6"
        strokeOpacity="0.6"
        strokeLinecap="round"
      />

      {/* Tagline: "More voices. Clearer ideas." */}
      <g
        opacity={tagIn}
        transform={`translate(180 ${(452 + (1 - tagIn) * 12).toFixed(1)})`}
      >
        <text
          x="0"
          y="0"
          fill="#E8DFD1"
          fontSize="15.5"
          fontWeight="600"
          letterSpacing="0.3"
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          More voices. Clearer ideas.
        </text>
        <rect
          x={shimmerX.toFixed(1)}
          y="-16"
          width="54"
          height="22"
          fill={`url(#lk-shimmer-${uid})`}
          opacity="0.22"
        />
      </g>
    </g>
  );
};
