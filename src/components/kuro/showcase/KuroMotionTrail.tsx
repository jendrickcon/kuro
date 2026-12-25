import React, { useId } from "react";
import {
  buildVolumetricTrailGeometry,
  type KuroRenderStyle,
} from "@/lib/showcase/kuro-rig";

export interface KuroMotionTrailProps {
  headX: number;
  headY: number;
  tailX: number;
  tailY: number;
  ctrlX?: number;
  ctrlY?: number;
  t: number;
  maxHalfWidth?: number;
  waveAmp?: number;
  opacity?: number;
  intensity?: number;
  sparkleDensity?: number;
  renderStyle?: KuroRenderStyle;
  includeNotes?: boolean;
}

interface TrailPalette {
  bloomHead: string;
  bloomMid: string;
  primaryHead: string;
  primaryMid: string;
  primaryTail: string;
  goldHead: string;
  goldMid: string;
  core: string;
  starCyan: string;
  starGold: string;
  starWhite: string;
}

function resolveTrailPalette(style: KuroRenderStyle): TrailPalette {
  switch (style) {
    case "noir":
      return {
        bloomHead: "#E2E8F0",
        bloomMid: "#94A3B8",
        primaryHead: "#F8FAFC",
        primaryMid: "#CBD5E1",
        primaryTail: "#64748B",
        goldHead: "#E5E7EB",
        goldMid: "#9CA3AF",
        core: "#FFFFFF",
        starCyan: "#F1F5F9",
        starGold: "#CBD5E1",
        starWhite: "#FFFFFF",
      };
    case "risograph":
      return {
        bloomHead: "#38D6E8",
        bloomMid: "#F5B942",
        primaryHead: "#52ECFA",
        primaryMid: "#22B8CF",
        primaryTail: "#1B6B93",
        goldHead: "#FFD466",
        goldMid: "#F59E0B",
        core: "#FFFDF5",
        starCyan: "#48E5F5",
        starGold: "#F5B942",
        starWhite: "#FFF9E6",
      };
    case "sketch":
      return {
        bloomHead: "#64D2F0",
        bloomMid: "#94A3B8",
        primaryHead: "#45C4E8",
        primaryMid: "#5B9BD5",
        primaryTail: "#94A3B8",
        goldHead: "#EAB308",
        goldMid: "#CA8A04",
        core: "#FFFDF8",
        starCyan: "#38BDF8",
        starGold: "#EAB308",
        starWhite: "#F8FAFC",
      };
    default:
      return {
        bloomHead: "#6CF4FF",
        bloomMid: "#3B82F6",
        primaryHead: "#9CF9FF",
        primaryMid: "#38E8FF",
        primaryTail: "#2563EB",
        goldHead: "#FFF0A8",
        goldMid: "#F5B841",
        core: "#FFFFFF",
        starCyan: "#6CF4FF",
        starGold: "#FFD66B",
        starWhite: "#FFFFFF",
      };
  }
}

/**
 * Volumetric, tapered, smoothly fading energy ribbon & stardust trail for Kuro.
 * Eliminates flat dashed SVG lines by combining:
 *  - Soft Gaussian outer bloom ribbon tapering to 0px width & 0 opacity at tail
 *  - Iridescent tapered cyan energy ribbon with head-to-tail linear alpha fade
 *  - Entwined braided golden harmonic ribbon
 *  - White-hot luminous core filament dissolving cleanly mid-trail
 *  - Drifting 4-point twinkling diamond stars, glowing bokeh motes, and fading ♪ notes
 */
export const KuroMotionTrail: React.FC<KuroMotionTrailProps> = ({
  headX,
  headY,
  tailX,
  tailY,
  ctrlX,
  ctrlY,
  t,
  maxHalfWidth = 9.5,
  waveAmp = 9.5,
  opacity = 1,
  intensity = 1,
  sparkleDensity = 1,
  renderStyle = "plush",
  includeNotes = true,
}) => {
  const rawUid = useId();
  const uid = `kmt-${rawUid.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const effectiveOpacity = Math.max(0, Math.min(1, opacity * intensity));

  if (effectiveOpacity <= 0.01) return null;

  const isPixel = renderStyle === "pixel";
  const pal = resolveTrailPalette(renderStyle);
  const geom = buildVolumetricTrailGeometry({
    headX,
    headY,
    tailX,
    tailY,
    ctrlX,
    ctrlY,
    t,
    maxHalfWidth,
    waveAmp,
    segments: isPixel ? 12 : 22,
    includeNotes: includeNotes && renderStyle !== "noir",
  });

  // Pixel-art style renders a crisp dithered 16-bit fading comet trail
  if (isPixel) {
    return (
      <g opacity={effectiveOpacity.toFixed(2)} shapeRendering="crispEdges" pointerEvents="none">
        {geom.samples.map((pt, idx) => {
          const u = pt.u;
          const size = Math.max(2, Math.round((1 - u) * maxHalfWidth * 1.45 / 2) * 2);
          const alpha = Math.pow(1 - u, 1.45) * 0.92;
          if (alpha < 0.04) return null;
          const sx = Math.round(pt.x / 2) * 2;
          const sy = Math.round(pt.y / 2) * 2;
          return (
            <g key={idx} opacity={alpha.toFixed(2)}>
              <rect
                x={sx - size / 2}
                y={sy - size / 2}
                width={size}
                height={size}
                fill={idx % 3 === 0 ? pal.goldHead : pal.primaryMid}
              />
              {u < 0.45 && (
                <rect
                  x={sx - 2}
                  y={sy - 2}
                  width={4}
                  height={4}
                  fill={pal.core}
                />
              )}
            </g>
          );
        })}
      </g>
    );
  }

  return (
    <g opacity={effectiveOpacity.toFixed(2)} pointerEvents="none">
      <defs>
        <filter id={`${uid}-bloom`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="4.4" />
        </filter>

        {/* Head-to-tail userSpaceOnUse gradients guarantee smooth dissolve to 0% opacity at tail! */}
        <linearGradient
          id={`${uid}-bloomGrad`}
          gradientUnits="userSpaceOnUse"
          x1={geom.head.x}
          y1={geom.head.y}
          x2={geom.tail.x}
          y2={geom.tail.y}
        >
          <stop offset="0%" stopColor={pal.bloomHead} stopOpacity="0.62" />
          <stop offset="42%" stopColor={pal.bloomMid} stopOpacity="0.28" />
          <stop offset="78%" stopColor={pal.primaryTail} stopOpacity="0.08" />
          <stop offset="100%" stopColor={pal.primaryTail} stopOpacity="0" />
        </linearGradient>

        <linearGradient
          id={`${uid}-primaryGrad`}
          gradientUnits="userSpaceOnUse"
          x1={geom.head.x}
          y1={geom.head.y}
          x2={geom.tail.x}
          y2={geom.tail.y}
        >
          <stop offset="0%" stopColor={pal.primaryHead} stopOpacity="0.94" />
          <stop offset="32%" stopColor={pal.primaryMid} stopOpacity="0.72" />
          <stop offset="68%" stopColor={pal.primaryTail} stopOpacity="0.24" />
          <stop offset="100%" stopColor={pal.primaryTail} stopOpacity="0" />
        </linearGradient>

        <linearGradient
          id={`${uid}-goldGrad`}
          gradientUnits="userSpaceOnUse"
          x1={geom.head.x}
          y1={geom.head.y}
          x2={geom.tail.x}
          y2={geom.tail.y}
        >
          <stop offset="0%" stopColor={pal.goldHead} stopOpacity="0.92" />
          <stop offset="40%" stopColor={pal.goldMid} stopOpacity="0.64" />
          <stop offset="76%" stopColor={pal.goldMid} stopOpacity="0.16" />
          <stop offset="100%" stopColor={pal.goldMid} stopOpacity="0" />
        </linearGradient>

        <linearGradient
          id={`${uid}-coreGrad`}
          gradientUnits="userSpaceOnUse"
          x1={geom.head.x}
          y1={geom.head.y}
          x2={geom.head.x + (geom.tail.x - geom.head.x) * 0.65}
          y2={geom.head.y + (geom.tail.y - geom.head.y) * 0.65}
        >
          <stop offset="0%" stopColor={pal.core} stopOpacity="0.95" />
          <stop offset="55%" stopColor={pal.primaryHead} stopOpacity="0.48" />
          <stop offset="100%" stopColor={pal.primaryMid} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Layer 1: Soft Atmospheric Outer Glow Ribbon */}
      <path
        d={geom.bloomRibbonPath}
        fill={`url(#${uid}-bloomGrad)`}
        filter={`url(#${uid}-bloom)`}
      />

      {/* Layer 2: Primary Iridescent Tapered Energy Ribbon */}
      <path d={geom.primaryRibbonPath} fill={`url(#${uid}-primaryGrad)`} />

      {/* Layer 3: Entwined Braided Golden Harmonic Ribbon */}
      <path d={geom.goldRibbonPath} fill={`url(#${uid}-goldGrad)`} />

      {/* Layer 4: White-Hot Luminous Core Filament */}
      <path d={geom.coreRibbonPath} fill={`url(#${uid}-coreGrad)`} />

      {/* Layer 5: Drifting Fading 4-Point Sparkle Stars, Glowing Motes & Musical Notes */}
      {geom.sparkles.map((sp, i) => {
        if (sp.opacity < 0.03) return null;
        if (sparkleDensity < 1 && (i % 10) / 10 >= sparkleDensity) return null;
        const fill =
          sp.colorSlot === "white"
            ? pal.starWhite
            : sp.colorSlot === "gold"
              ? pal.starGold
              : pal.starCyan;

        if (sp.kind === "note") {
          return (
            <text
              key={i}
              x={sp.x.toFixed(1)}
              y={sp.y.toFixed(1)}
              fill={pal.starGold}
              fontSize={sp.size.toFixed(1)}
              fontWeight="800"
              opacity={sp.opacity.toFixed(2)}
              textAnchor="middle"
              transform={`rotate(${(Math.sin(t * 4 + i) * 14).toFixed(1)} ${sp.x.toFixed(1)} ${sp.y.toFixed(1)})`}
            >
              {i % 2 === 0 ? "♪" : "♫"}
            </text>
          );
        }

        if (sp.kind === "star4") {
          const r = sp.size;
          const inner = r * 0.28;
          return (
            <g
              key={i}
              transform={`translate(${sp.x.toFixed(1)} ${sp.y.toFixed(1)}) rotate(${sp.rotationDeg.toFixed(1)})`}
              opacity={sp.opacity.toFixed(2)}
            >
              <path
                d={`M 0 ${-r} Q ${inner} ${-inner} ${r} 0 Q ${inner} ${inner} 0 ${r} Q ${-inner} ${inner} ${-r} 0 Q ${-inner} ${-inner} 0 ${-r} Z`}
                fill={fill}
              />
              <circle cx="0" cy="0" r={(r * 0.24).toFixed(1)} fill="#FFFFFF" />
            </g>
          );
        }

        return (
          <circle
            key={i}
            cx={sp.x.toFixed(1)}
            cy={sp.y.toFixed(1)}
            r={sp.size.toFixed(1)}
            fill={fill}
            opacity={sp.opacity.toFixed(2)}
          />
        );
      })}
    </g>
  );
};
