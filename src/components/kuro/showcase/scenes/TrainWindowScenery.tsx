import React from "react";

export interface TrainWindowSceneryProps {
  /** Unique suffix for SVG gradient IDs */
  uid: string;
  /** Left X coordinate of the clipped window region */
  x: number;
  /** Top Y coordinate of the clipped window region */
  y: number;
  /** Width of the window region */
  width: number;
  /** Height of the window region */
  height: number;
  /** Horizontal parallax scroll offset in px (positive advances left-to-right motion -> scenery scrolls left) */
  scrollPx: number;
  /** Optional subtle diagonal specular glass glint */
  showGlint?: boolean;
}

/**
 * Shared Outside-the-Train Sunset Scenery used identically across:
 * - Train doorway shots (16–20s, 23–24s, 71–76s)
 * - Train aisle chase central bay windows & twin double-door windows (24–32s)
 *
 * Guarantees identical sunset palette (violet -> dusty coral -> warm gold),
 * consistent LEFT-side sun glow direction, distant city skyline silhouettes,
 * rolling warm hills, horizon trees, and tiny flying birds across every train shot!
 */
export const TrainWindowScenery: React.FC<TrainWindowSceneryProps> = ({
  uid,
  x,
  y,
  width,
  height,
  scrollPx,
  showGlint = true,
}) => {
  const tileW = 320;
  const cityOff = -(((scrollPx * 0.45) % tileW) + tileW) % tileW;
  const hillOff = -(((scrollPx * 0.78) % tileW) + tileW) % tileW;
  const treeOff = -(((scrollPx * 1.15) % tileW) + tileW) % tileW;
  const birdOff = -(((scrollPx * 0.16) % 180) + 180) % 180;

  // Map canonical 0..178 vertical scenery space cleanly to any window height
  const scaleY = height / 178;

  return (
    <g>
      <defs>
        {/* Unified Sunset Sky Gradient (Violet -> Dusty Coral -> Sunset Gold -> Pale Warm Horizon) */}
        <linearGradient id={`tws-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6D699F" />
          <stop offset="42%" stopColor="#CD8E86" />
          <stop offset="74%" stopColor="#F5BD78" />
          <stop offset="100%" stopColor="#FCE7B4" />
        </linearGradient>
        {/* Consistent Sun Glow Originating from the LEFT across all train shots */}
        <radialGradient id={`tws-sun-${uid}`} cx="14%" cy="68%" r="62%">
          <stop offset="0%" stopColor="#FFF5CC" stopOpacity="0.68" />
          <stop offset="46%" stopColor="#FFD28A" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFD28A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky Base & Left-Origin Sun Glow */}
      <rect x={x} y={y} width={width} height={height} fill={`url(#tws-sky-${uid})`} />
      <rect x={x} y={y} width={width} height={height} fill={`url(#tws-sun-${uid})`} />

      {/* Vertically normalized scenery strip (canonical height = 178, y=0..178) */}
      <g transform={`translate(0 ${y.toFixed(2)}) scale(1 ${scaleY.toFixed(4)})`}>
        {/* Soft Warm Sunset Cloud Bands */}
        <ellipse cx={x + width * 0.28} cy="48" rx="46" ry="8.5" fill="#E8AC92" opacity="0.46" />
        <ellipse cx={x + width * 0.72} cy="74" rx="42" ry="7.5" fill="#FAD49E" opacity="0.5" />

        {/* Tiny Silhouetted Flying Birds */}
        <g
          transform={`translate(${(x + 28 + birdOff).toFixed(1)} 48)`}
          fill="none"
          stroke="#5C4D68"
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.72"
        >
          {[0, 180].map((bo) => (
            <g key={bo} transform={`translate(${bo} 0)`}>
              <path d="M 0 0 Q 3 -3 6 0 Q 9 -3 12 0" />
              <path d="M -12 12 Q -9.5 9.5 -7 12 Q -4.5 9.5 -2 12" />
              <path d="M 16 14 Q 18.2 12 20.5 14 Q 22.8 12 25 14" />
            </g>
          ))}
        </g>

        {/* Layer 1 (0.45x): Distant Violet-Amber City Skyline Silhouettes */}
        <g transform={`translate(${(x + cityOff).toFixed(1)} 0)`} fill="#896980" opacity="0.68">
          {[0, tileW, tileW * 2].map((off) => (
            <g key={off} transform={`translate(${off} 0)`}>
              <rect x="6" y="102" width="26" height="78" />
              <rect x="38" y="84" width="22" height="96" />
              <rect x="66" y="108" width="30" height="72" />
              <rect x="108" y="92" width="24" height="88" />
              <rect x="140" y="104" width="32" height="76" />
              <rect x="184" y="82" width="26" height="98" />
              <rect x="220" y="98" width="34" height="82" />
              <rect x="266" y="90" width="28" height="90" />
            </g>
          ))}
        </g>

        {/* Layer 2 (0.78x): Rolling Warm Sunset Hills */}
        <g transform={`translate(${(x + hillOff).toFixed(1)} 0)`} fill="#A77A84" opacity="0.76">
          {[0, tileW, tileW * 2].map((off) => (
            <path
              key={off}
              transform={`translate(${off} 0)`}
              d="M 0 180 L 0 132 Q 52 108 112 126 Q 178 100 242 124 Q 288 112 320 126 L 320 180 Z"
            />
          ))}
        </g>

        {/* Layer 3 (1.15x): Silhouetted Horizon Trees & Cypresses */}
        <g transform={`translate(${(x + treeOff).toFixed(1)} 0)`} fill="#6F5568" opacity="0.82">
          {[0, tileW, tileW * 2].map((off) => (
            <g key={off} transform={`translate(${off} 0)`}>
              <path d="M 0 180 L 0 148 Q 22 126 44 146 Q 74 132 106 150 Q 134 122 164 148 Q 204 134 242 150 Q 278 128 310 148 L 320 148 L 320 180 Z" />
              <ellipse cx="52" cy="134" rx="4.2" ry="12" />
              <ellipse cx="212" cy="132" rx="3.8" ry="11" />
              <ellipse cx="224" cy="136" rx="3.2" ry="9" />
            </g>
          ))}
        </g>
      </g>

      {/* Subtle Diagonal Glass Reflection */}
      {showGlint && (
        <polygon
          points={`${(x + width * 0.16).toFixed(1)},${y} ${(x + width * 0.42).toFixed(1)},${y} ${(x + width * 0.08).toFixed(1)},${y + height} ${(x - width * 0.12).toFixed(1)},${y + height}`}
          fill="#FFFFFF"
          opacity="0.14"
        />
      )}
    </g>
  );
};
