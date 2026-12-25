"use client";

import type { CSSProperties } from "react";

interface PoofCloudSpec {
  id: number;
  dx: number;
  dy: number;
  size: number;
  fill: string;
  shade: string;
  rotateDeg: number;
  delayMs: number;
}

interface PoofSparkleSpec {
  id: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
  delayMs: number;
}

const DEFAULT_POOF_CLOUDS: readonly PoofCloudSpec[] = Object.freeze(
  Array.from({ length: 10 }, (_, idx) => {
    const angle = (idx / 10) * Math.PI * 2 - Math.PI / 5;
    const dist = idx % 2 === 0 ? 112 : 86;
    const tones = [
      { fill: "#FFF8EC", shade: "#E9D9BF" },
      { fill: "#F5E9D3", shade: "#D8C29F" },
      { fill: "#DFF9FF", shade: "#9FE8FA" },
      { fill: "#FFFDF6", shade: "#EFE0C4" },
    ];
    const tone = tones[idx % tones.length];
    return {
      id: idx,
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist * 0.88),
      size: idx % 3 === 0 ? 54 : idx % 3 === 1 ? 44 : 38,
      fill: tone.fill,
      shade: tone.shade,
      rotateDeg: Math.round((angle * 180) / Math.PI) % 360,
      delayMs: (idx % 3) * 26,
    };
  }),
);

const DEFAULT_POOF_SPARKLES: readonly PoofSparkleSpec[] = Object.freeze(
  Array.from({ length: 8 }, (_, idx) => {
    const angle = (idx / 8) * Math.PI * 2 + Math.PI / 8;
    const dist = idx % 2 === 0 ? 136 : 114;
    const palette = ["#FFE08A", "#5CE8FF", "#FFFBF0", "#F6C25B"];
    return {
      id: idx,
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist * 0.9),
      size: idx % 2 === 0 ? 22 : 16,
      color: palette[idx % palette.length],
      delayMs: 28 + (idx % 4) * 22,
    };
  }),
);

export interface KuroPoofBurstSvgProps {
  burstKey: number;
  variant?: "default" | "compact";
  reducedMotion?: boolean;
}

/**
 * Shared stylized `*POOF!*` cartoon smoke-cloud, twin-star sparkle, and speed-arc
 * burst overlay rendered by both `KuroMascot3D` and `KuroMascot` (SVG fallback).
 */
export function KuroPoofBurstSvg({
  burstKey,
  variant = "default",
  reducedMotion = false,
}: KuroPoofBurstSvgProps) {
  if (burstKey <= 0) return null;

  const scale = variant === "compact" ? 0.86 : 1;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      data-testid="kuro-poof-burst"
      data-poof-style="stylized-clouds"
      className="pointer-events-none absolute inset-0 z-30 overflow-visible"
    >
      {/* Delicate radial speed & swirl arcs */}
      <svg
        viewBox="0 0 240 240"
        className={`absolute top-1/2 left-1/2 h-[220px] w-[220px] overflow-visible ${
          reducedMotion ? "-translate-x-1/2 -translate-y-1/2 opacity-60" : "kuro-poof-ring"
        }`}
      >
        <g fill="none" strokeLinecap="round">
          <path
            d="M 52 72 A 84 84 0 0 1 118 36"
            stroke="#FFF3DC"
            strokeWidth="3.2"
            opacity="0.82"
          />
          <path
            d="M 186 78 A 84 84 0 0 1 198 148"
            stroke="#5CE8FF"
            strokeWidth="2.8"
            opacity="0.78"
          />
          <path
            d="M 152 198 A 84 84 0 0 1 78 190"
            stroke="#FFE08A"
            strokeWidth="3"
            opacity="0.76"
          />
          <path
            d="M 40 132 A 82 82 0 0 1 56 84"
            stroke="#FFF8EC"
            strokeWidth="2.2"
            strokeDasharray="10 10"
            opacity="0.64"
          />
          <line x1="120" y1="18" x2="120" y2="34" stroke="#FFE08A" strokeWidth="2.6" opacity="0.75" />
          <line x1="214" y1="118" x2="198" y2="120" stroke="#5CE8FF" strokeWidth="2.6" opacity="0.75" />
          <line x1="26" y1="126" x2="42" y2="124" stroke="#FFF3DC" strokeWidth="2.6" opacity="0.75" />
        </g>
      </svg>

      {/* Multi-lobe scalloped cartoon smoke puffs */}
      {DEFAULT_POOF_CLOUDS.map((cloud) => {
        const w = Math.round(cloud.size * scale);
        const h = Math.round(cloud.size * 0.82 * scale);
        const dx = Math.round(cloud.dx * scale);
        const dy = Math.round(cloud.dy * scale);
        return (
          <svg
            key={cloud.id}
            viewBox="0 0 64 52"
            width={w}
            height={h}
            className={`absolute top-1/2 left-1/2 overflow-visible ${
              reducedMotion ? "-translate-x-1/2 -translate-y-1/2 opacity-75" : "kuro-poof-cloud"
            }`}
            style={
              {
                animationDelay: `${cloud.delayMs}ms`,
                "--poof-x": `${dx}px`,
                "--poof-y": `${dy}px`,
              } as CSSProperties
            }
          >
            <g transform={`rotate(${cloud.rotateDeg * 0.14} 32 26)`}>
              {/* Underside puff shadow lobe */}
              <path
                d="M16 42 C8 42 4 35 6 28 C7 22 13 19 18 20 C21 12 31 9 39 13 C45 11 54 15 56 23 C61 26 62 34 57 39 C53 43 46 44 41 42 C35 46 23 46 16 42 Z"
                fill={cloud.shade}
                transform="translate(1.5, 2.5)"
                opacity="0.78"
              />
              {/* Main scalloped cartoon smoke cloud */}
              <path
                d="M16 41 C8 41 4 34 6 27 C7 21 13 18 18 19 C21 11 31 8 39 12 C45 10 54 14 56 22 C61 25 62 33 57 38 C53 42 46 43 41 41 C35 45 23 45 16 41 Z"
                fill={cloud.fill}
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeOpacity="0.65"
              />
              {/* Inner fluffy puff curl highlight */}
              <path
                d="M19 25 C21 19 28 17 34 19 M40 20 C45 19 50 22 51 27"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.72"
              />
            </g>
          </svg>
        );
      })}

      {/* 4-pointed twin-star sparkles */}
      {DEFAULT_POOF_SPARKLES.map((spark) => {
        const size = Math.round(spark.size * scale);
        const dx = Math.round(spark.dx * scale);
        const dy = Math.round(spark.dy * scale);
        return (
          <svg
            key={spark.id}
            viewBox="0 0 28 28"
            width={size}
            height={size}
            className={`absolute top-1/2 left-1/2 overflow-visible ${
              reducedMotion ? "-translate-x-1/2 -translate-y-1/2 opacity-80" : "kuro-poof-sparkle"
            }`}
            style={
              {
                animationDelay: `${spark.delayMs}ms`,
                "--spark-x": `${dx}px`,
                "--spark-y": `${dy}px`,
              } as CSSProperties
            }
          >
            <path
              d="M11 2 C12.1 8.8 14.2 10.9 21 12 C14.2 13.1 12.1 15.2 11 22 C9.9 15.2 7.8 13.1 1 12 C7.8 10.9 9.9 8.8 11 2 Z"
              fill={spark.color}
            />
            <path
              d="M21.5 14.5 C22 17.4 23 18.4 26 19 C23 19.6 22 20.6 21.5 23.5 C21 20.6 20 19.6 17 19 C20 18.4 21 17.4 21.5 14.5 Z"
              fill="#FFFDF8"
              opacity="0.92"
            />
          </svg>
        );
      })}
    </div>
  );
}
