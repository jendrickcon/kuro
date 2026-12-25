import React from "react";
import { SHOWCASE_PALETTE, clamp, lerp, seededRand } from "@/lib/showcase/meet-kuro-showcase";

export interface DimensionalCrackProps {
  cx: number;
  cy: number;
  /** Overall scale (1.0 for Studio full monitor, ~0.78 for Train Phone POV) */
  scale?: number;
  /** 0..1 progressive crack growth: 0 = invisible, 0.35 = small crack, 0.75 = branched fracture, 1 = full rift */
  crackP: number;
  /** 0..1 how wide the dimensional tear opens in the center for Kuro to pass through */
  portalOpen: number;
  /** 0..1 inward vortex suction pull when Kuro is drawn back into the crack */
  suckInP?: number;
  /** Master time for subtle electric crackle */
  t: number;
  uid: string;
}

/**
 * Shared progressive dimensional crack & glowing rift portal.
 * Used identically in Studio (a3/a4 emergence + end-of-Studio suck-back) and Train Phone POV (b2).
 * Grows organically: small hairline crack -> wider jagged branching fracture -> glowing cyan/gold portal.
 */
export const DimensionalCrack: React.FC<DimensionalCrackProps> = ({
  cx,
  cy,
  scale = 1,
  crackP,
  portalOpen,
  suckInP = 0,
  t,
  uid,
}) => {
  const cP = clamp(crackP, 0, 1);
  const oP = clamp(portalOpen, 0, 1);
  const sP = clamp(suckInP, 0, 1);
  if (cP <= 0.005 && oP <= 0.005) return null;

  // Stepped subtle electric shimmer (~16 Hz)
  const tick = Math.floor(t * 16);
  const jx = (seededRand(tick * 13 + 7) - 0.5) * 1.6 * cP;
  const jy = (seededRand(tick * 19 + 3) - 0.5) * 1.4 * cP;

  // Stage 1 (0..0.42): central hairline crack grows from tiny 14px split -> 52px fracture
  const coreLen = lerp(7, 54, clamp(cP / 0.65, 0, 1));
  // Stage 2 (0.30..0.85): branching fissures shoot outward
  const branchP = clamp((cP - 0.28) / 0.52, 0, 1);
  // Stage 3 (0.55..1.0): outer spider-veins & glass stress shards
  const outerP = clamp((cP - 0.52) / 0.48, 0, 1);

  // Rift mouth width expands with portalOpen (and shrinks down cleanly as portalOpen closes)
  const mouthHalfW = lerp(1.2, 26, oP) * (1 + Math.sin(t * 18) * 0.04 * oP);
  const mouthHalfH = lerp(coreLen * 0.55, 48, oP);

  // Build jagged outer rift polygon around the vertical-diagonal fissure
  const topTipX = 8 * (coreLen / 54);
  const topTipY = -mouthHalfH;
  const botTipX = -9 * (coreLen / 54);
  const botTipY = mouthHalfH;

  const riftPath =
    `M ${topTipX.toFixed(1)} ${topTipY.toFixed(1)} ` +
    `L ${(mouthHalfW * 0.65 + 4).toFixed(1)} ${(-mouthHalfH * 0.42).toFixed(1)} ` +
    `L ${(mouthHalfW + 3).toFixed(1)} ${(-mouthHalfH * 0.06).toFixed(1)} ` +
    `L ${(mouthHalfW * 0.72).toFixed(1)} ${(mouthHalfH * 0.44).toFixed(1)} ` +
    `L ${botTipX.toFixed(1)} ${botTipY.toFixed(1)} ` +
    `L ${(-mouthHalfW * 0.74).toFixed(1)} ${(mouthHalfH * 0.36).toFixed(1)} ` +
    `L ${(-mouthHalfW - 3).toFixed(1)} ${(mouthHalfH * 0.04).toFixed(1)} ` +
    `L ${(-mouthHalfW * 0.62 - 3).toFixed(1)} ${(-mouthHalfH * 0.46).toFixed(1)} Z`;

  // Inner bright core tear
  const innerW = mouthHalfW * 0.62;
  const innerH = mouthHalfH * 0.76;
  const innerRiftPath =
    `M ${(topTipX * 0.7).toFixed(1)} ${(-innerH).toFixed(1)} ` +
    `L ${(innerW * 0.7).toFixed(1)} ${(-innerH * 0.38).toFixed(1)} ` +
    `L ${innerW.toFixed(1)} 0 ` +
    `L ${(innerW * 0.65).toFixed(1)} ${(innerH * 0.42).toFixed(1)} ` +
    `L ${(botTipX * 0.7).toFixed(1)} ${innerH.toFixed(1)} ` +
    `L ${(-innerW * 0.7).toFixed(1)} ${(innerH * 0.34).toFixed(1)} ` +
    `L ${(-innerW).toFixed(1)} 2 ` +
    `L ${(-innerW * 0.62).toFixed(1)} ${(-innerH * 0.42).toFixed(1)} Z`;

  // Branch fissures (grow smoothly outward along their path segments)
  const branches: Array<{ pts: Array<[number, number]>; start: number; width: number }> = [
    {
      pts: [
        [2, -8],
        [16, -24],
        [30, -32],
        [46, -48],
      ],
      start: 0.25,
      width: 2.1,
    },
    {
      pts: [
        [-2, 6],
        [-18, 22],
        [-32, 28],
        [-48, 44],
      ],
      start: 0.3,
      width: 2.0,
    },
    {
      pts: [
        [-4, -10],
        [-20, -22],
        [-38, -20],
        [-54, -34],
      ],
      start: 0.38,
      width: 1.7,
    },
    {
      pts: [
        [4, 10],
        [22, 18],
        [36, 30],
        [52, 26],
      ],
      start: 0.44,
      width: 1.7,
    },
    {
      pts: [
        [8, -22],
        [24, -16],
        [44, -18],
      ],
      start: 0.56,
      width: 1.35,
    },
    {
      pts: [
        [-10, 18],
        [-28, 12],
        [-46, 16],
      ],
      start: 0.62,
      width: 1.35,
    },
  ];

  const buildPartialPolyline = (pts: Array<[number, number]>, prog: number) => {
    const p = clamp(prog, 0, 1);
    if (p <= 0.01) return "";
    const segs = pts.length - 1;
    const total = p * segs;
    const out: string[] = [`M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`];
    for (let i = 0; i < segs; i++) {
      if (total <= i) break;
      const segP = clamp(total - i, 0, 1);
      const x = lerp(pts[i][0], pts[i + 1][0], segP);
      const y = lerp(pts[i][1], pts[i + 1][1], segP);
      out.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return out.join(" ");
  };

  return (
    <g
      transform={`translate(${(cx + jx).toFixed(1)} ${(cy + jy).toFixed(1)}) scale(${scale.toFixed(3)})`}
      pointerEvents="none"
    >
      <defs>
        <radialGradient id={`dcrack-halo-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="32%" stopColor={SHOWCASE_PALETTE.cyan} stopOpacity="0.62" />
          <stop offset="68%" stopColor="#6E44FF" stopOpacity="0.24" />
          <stop offset="100%" stopColor={SHOWCASE_PALETTE.cyan} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`dcrack-void-${uid}`} cx="50%" cy="50%" r="56%">
          <stop offset="0%" stopColor="#09071A" />
          <stop offset="62%" stopColor="#161442" />
          <stop offset="88%" stopColor="#2CD9F0" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </radialGradient>
      </defs>

      {/* Soft Dimensional Aura Halo */}
      <ellipse
        cx="0"
        cy="0"
        rx={(24 + cP * 34 + oP * 38).toFixed(1)}
        ry={(28 + cP * 36 + oP * 32).toFixed(1)}
        fill={`url(#dcrack-halo-${uid})`}
        opacity={(0.26 + cP * 0.42 + oP * 0.28).toFixed(2)}
      />

      {/* Chromatic RGB Fringe Branches (subtle glitch edge) */}
      {branchP > 0.02 && (
        <g opacity={(0.52 * cP).toFixed(2)}>
          {branches.map((br, bi) => {
            const p = clamp((cP - br.start) / (1 - br.start + 0.01), 0, 1);
            const dStr = buildPartialPolyline(br.pts, p);
            if (!dStr) return null;
            return (
              <g key={`rgb-${bi}`}>
                <path
                  d={dStr}
                  transform="translate(-1.8 0.8)"
                  fill="none"
                  stroke="#FF3B5C"
                  strokeWidth={br.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.72"
                />
                <path
                  d={dStr}
                  transform="translate(1.8 -0.8)"
                  fill="none"
                  stroke={SHOWCASE_PALETTE.cyan}
                  strokeWidth={br.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.82"
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Primary Dark Fracture & Glowing Cyan Edge Branches */}
      {branches.map((br, bi) => {
        const p = clamp((cP - br.start) / (1 - br.start + 0.01), 0, 1);
        const dStr = buildPartialPolyline(br.pts, p);
        if (!dStr) return null;
        return (
          <g key={`br-${bi}`}>
            <path
              d={dStr}
              fill="none"
              stroke={SHOWCASE_PALETTE.cyan}
              strokeWidth={(br.width + 2.2).toFixed(1)}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={(0.48 + oP * 0.35).toFixed(2)}
            />
            <path
              d={dStr}
              fill="none"
              stroke="#0B0E20"
              strokeWidth={(br.width + 0.5).toFixed(1)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={dStr}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={(br.width * 0.55).toFixed(1)}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />
          </g>
        );
      })}

      {/* Central Jagged Hairline -> Widening Dimensional Rift Portal */}
      <path
        d={riftPath}
        fill={oP > 0.06 ? `url(#dcrack-void-${uid})` : "#0B0E20"}
        stroke={SHOWCASE_PALETTE.cyan}
        strokeWidth={(2.4 + oP * 2.4).toFixed(1)}
        strokeLinejoin="round"
      />
      <path
        d={riftPath}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={(1.2 + oP * 0.9).toFixed(1)}
        strokeLinejoin="round"
        opacity="0.92"
      />

      {/* Glowing Inner Energy Rim When Portal Is Open */}
      {oP > 0.08 && (
        <path
          d={innerRiftPath}
          fill="#0B0A22"
          stroke={SHOWCASE_PALETTE.gold}
          strokeWidth="1.5"
          strokeLinejoin="round"
          opacity={(0.75 * oP).toFixed(2)}
        />
      )}

      {/* Glass Fracture Shards & Sparks Radiating Around the Crack */}
      {outerP > 0.05 &&
        Array.from({ length: 8 }, (_, si) => {
          const ang = (si / 8) * Math.PI * 2 + 0.35;
          const baseDist = 20 + seededRand(si * 13 + 5) * 28;
          // During suck-back, shards pull INWARD toward the vortex center!
          const dist = sP > 0.02
            ? lerp(baseDist + 16, 4, (sP * 1.3 + si * 0.12) % 1)
            : baseDist + oP * 14 + Math.sin(t * 7 + si) * 3;
          const sx = Math.cos(ang) * dist;
          const sy = Math.sin(ang) * dist * 0.85;
          const sz = (si % 2 === 0 ? 3.4 : 2.3) * (0.65 + oP * 0.45);
          return (
            <polygon
              key={`shard-${si}`}
              points={`${sx.toFixed(1)},${(sy - sz).toFixed(1)} ${(sx + sz * 0.7).toFixed(1)},${sy.toFixed(1)} ${sx.toFixed(1)},${(sy + sz).toFixed(1)} ${(sx - sz * 0.7).toFixed(1)},${sy.toFixed(1)}`}
              fill={si % 3 === 0 ? SHOWCASE_PALETTE.gold : si % 3 === 1 ? SHOWCASE_PALETTE.cyan : "#FFFFFF"}
              opacity={(outerP * 0.88).toFixed(2)}
            />
          );
        })}

      {/* Swirling Inward Vortex Arcs During End-of-Studio Suck-Back! */}
      {sP > 0.04 && oP > 0.08 && (
        <g opacity={(Math.sin(sP * Math.PI) * 0.92).toFixed(2)}>
          {[0, 1, 2, 3].map((vi) => {
            const rot = t * 240 + vi * 90;
            const r = lerp(52, 8, sP);
            return (
              <path
                key={`vort-${vi}`}
                d={`M ${r.toFixed(1)} 0 A ${r.toFixed(1)} ${(r * 0.78).toFixed(1)} 0 0 1 0 ${(r * 0.78).toFixed(1)}`}
                transform={`rotate(${rot.toFixed(1)})`}
                fill="none"
                stroke={vi % 2 === 0 ? SHOWCASE_PALETTE.cyan : SHOWCASE_PALETTE.gold}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      )}
    </g>
  );
};
