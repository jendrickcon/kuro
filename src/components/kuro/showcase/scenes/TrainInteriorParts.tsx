import React from "react";
import { TRAIN_BAND, TRAIN_WALL, nearPlaneParallaxX } from "@/lib/showcase/train-car-geometry";

/**
 * Shared SVG material definitions for the enclosed commuter train interior (`train.tsx` & `aisle.tsx`):
 * - Subtle optical Depth-of-Field blur for the far wall (`stdDeviation="0.85"`) while near plane stays razor-sharp
 * - 3D cylindrical golden-yellow pole & rail gradients (darker side edge + crisp specular highlight)
 * - Curved upholstered teal bench cushion gradients + woven fabric crosshatch texture pattern
 * - Dark soft wall-ceiling & wall-floor ambient-occlusion corner gradients
 */
export const TrainMaterialDefs: React.FC<{ uid: string; panBlurX?: number }> = ({
  uid,
  panBlurX = 0,
}) => (
  <defs>
    {/* Subtle optical Depth-of-Field blur for far wall plane & windows */}
    <filter id={`tr-wall-dof-${uid}`} x="-4%" y="-4%" width="108%" height="108%">
      <feGaussianBlur stdDeviation="0.85" />
    </filter>
    {/* Optional horizontal whip-pan motion blur filter during fast chase pans */}
    <filter id={`tr-pan-blur-${uid}`} x="-8%" y="-2%" width="116%" height="104%">
      <feGaussianBlur stdDeviation={`${panBlurX.toFixed(2)} 0`} />
    </filter>
    <filter id={`tr-fg-blur-${uid}`} x="-25%" y="-10%" width="150%" height="120%">
      <feGaussianBlur stdDeviation="2.4 0.35" />
    </filter>

    {/* Metallic brushed-steel sliding doors */}
    <linearGradient id={`tr-door-steel-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#BCC4D0" />
      <stop offset="52%" stopColor="#B2BAC7" />
      <stop offset="100%" stopColor="#99A3B2" />
    </linearGradient>

    {/* 3D Cylindrical Golden-Yellow Pole (darker side edge + specular highlight!) */}
    <linearGradient id={`tr-pole-vert-${uid}`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#B57D0B" />
      <stop offset="22%" stopColor="#FFE67C" />
      <stop offset="36%" stopColor="#FFF7C8" />
      <stop offset="56%" stopColor="#F4BE2A" />
      <stop offset="82%" stopColor="#C88E10" />
      <stop offset="100%" stopColor="#8F5F06" />
    </linearGradient>

    {/* 3D Cylindrical Golden-Yellow Overhead Handrail */}
    <linearGradient id={`tr-rail-horiz-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF4B8" />
      <stop offset="28%" stopColor="#FFE068" />
      <stop offset="62%" stopColor="#EAA91E" />
      <stop offset="100%" stopColor="#996708" />
    </linearGradient>

    {/* Curved Upholstered Seat Backrest Cushion (vertical highlight -> teal mid -> lower crevice shadow) */}
    <linearGradient id={`tr-seat-back-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#70E5EE" />
      <stop offset="16%" stopColor="#42C7D4" />
      <stop offset="66%" stopColor="#279AA6" />
      <stop offset="92%" stopColor="#1A717C" />
      <stop offset="100%" stopColor="#12555E" />
    </linearGradient>

    {/* Curved Upholstered Seat Pan Cushion (front rolled lip highlight -> deep underside shadow) */}
    <linearGradient id={`tr-seat-pan-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#85EEF6" />
      <stop offset="34%" stopColor="#46CBD7" />
      <stop offset="76%" stopColor="#218B97" />
      <stop offset="100%" stopColor="#145C66" />
    </linearGradient>

    {/* Brushed Metal Under-Seat Frame */}
    <linearGradient id={`tr-seat-frame-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#95A1B2" />
      <stop offset="40%" stopColor="#6D788A" />
      <stop offset="100%" stopColor="#4C5666" />
    </linearGradient>

    {/* Subtle Woven Upholstery Fabric Texture Pattern */}
    <pattern id={`tr-fabric-weave-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
      <path d="M 0 3 H 6 M 3 0 V 6" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.14" />
      <path d="M 0 0 L 6 6 M 6 0 L 0 6" stroke="#0C454D" strokeWidth="0.55" opacity="0.12" />
    </pattern>

    {/* Perspective Metro Floor Gradient */}
    <linearGradient id={`tr-floor-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#858F9E" />
      <stop offset="48%" stopColor="#727D8C" />
      <stop offset="100%" stopColor="#586372" />
    </linearGradient>

    {/* Dark Soft Ambient-Occlusion Corner Gradients */}
    <linearGradient id={`tr-ao-ceil-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#1B2230" stopOpacity="0.34" />
      <stop offset="100%" stopColor="#1B2230" stopOpacity="0" />
    </linearGradient>
    <linearGradient id={`tr-ao-wallbase-${uid}`} x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stopColor="#1B2230" stopOpacity="0.30" />
      <stop offset="100%" stopColor="#1B2230" stopOpacity="0" />
    </linearGradient>
    <linearGradient id={`tr-ao-floorbase-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#161C27" stopOpacity="0.32" />
      <stop offset="100%" stopColor="#161C27" stopOpacity="0" />
    </linearGradient>
    <linearGradient id={`tr-ceil-glow-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF5D6" stopOpacity="0.30" />
      <stop offset="100%" stopColor="#FFF5D6" stopOpacity="0" />
    </linearGradient>
  </defs>
);

/**
 * Tactile 2.5D Upholstered Commuter Bench Unit (`seatTop = 289`, wallBase = `346`):
 * - Curved backrest & seat pan cushions with highlight/shadow gradient
 * - Stitched dashed upholstery seams + light piping dividing each seat
 * - Fabric weave overlay (combined with `paper-md` texture filter on parent layer)
 * - Tubular brushed-metal under-seat frame, recessed shadow cavity, and floor cast shadow beneath
 */
export const TrainBenchUnit: React.FC<{
  x: number;
  width: number;
  seatCount: number;
  uid: string;
}> = ({ x, width, seatCount, uid }) => {
  const backTopY = TRAIN_WALL.seatTop - 48; // 241
  const seatW = width / seatCount;
  const divs = Array.from({ length: Math.max(0, seatCount - 1) }, (_, i) => (i + 1) * seatW);

  return (
    <g transform={`translate(${x.toFixed(1)} ${backTopY})`}>
      {/* Soft Dark Floor Contact Shadow Beneath Bench */}
      <ellipse
        cx={(width * 0.5).toFixed(1)}
        cy="107.5"
        rx={(width * 0.5 + 4).toFixed(1)}
        ry="5.5"
        fill="#141A24"
        opacity="0.36"
      />

      {/* Recessed Dark Under-Bench Shadow Cavity & Brushed-Metal Frame */}
      <rect x="6" y="61" width={width - 12} height="43" rx="2" fill="#3B4454" opacity="0.88" />
      {/* Tubular Brushed-Steel Under-Seat Support Rail & Legs */}
      <rect x="2" y="60" width={width - 4} height="6.5" rx="2" fill={`url(#tr-seat-frame-${uid})`} />
      <rect x="4" y="61" width={width - 8} height="1.5" rx="0.7" fill="#C7D0DE" opacity="0.65" />
      <rect x="10" y="66" width="6.5" height="39" rx="1.6" fill={`url(#tr-seat-frame-${uid})`} />
      <rect x={width - 16.5} y="66" width="6.5" height="39" rx="1.6" fill={`url(#tr-seat-frame-${uid})`} />
      {width > 180 && (
        <rect
          x={(width * 0.5 - 3.25).toFixed(1)}
          y="66"
          width="6.5"
          height="39"
          rx="1.6"
          fill={`url(#tr-seat-frame-${uid})`}
        />
      )}
      {/* Brushed Kick-Panel Crossbar */}
      <rect x="14" y="88" width={width - 28} height="7" rx="1.5" fill="#5D687A" />
      <line x1="15" y1="89.4" x2={width - 15} y2="89.4" stroke="#A6B2C4" strokeWidth="1" opacity="0.6" />

      {/* Sculpted Curved Backrest Cushion (y = 0..49) */}
      <path
        d={`M 4 0 L ${width - 4} 0 Q ${width} 0 ${width} 6 L ${width} 47 Q ${width} 50 ${width - 4} 50 L 4 50 Q 0 50 0 47 L 0 6 Q 0 0 4 0 Z`}
        fill={`url(#tr-seat-back-${uid})`}
      />
      {/* Woven Upholstery Fabric Texture Overlay on Backrest */}
      <rect x="1" y="1" width={width - 2} height="48" rx="5" fill={`url(#tr-fabric-weave-${uid})`} />
      {/* Curved Top Bolster Highlight Across Backrest */}
      <path
        d={`M 6 3.2 Q ${(width * 0.5).toFixed(1)} 1.6 ${width - 6} 3.2`}
        fill="none"
        stroke="#A4F4FA"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.72"
      />
      {/* Lumbar Contour Shadow Crease */}
      <rect x="2" y="42" width={width - 4} height="7" fill="#0F4E57" opacity="0.34" />

      {/* Individual Curved Seat Pan Cushions (top exact at y = 48 -> stage y = 289!) */}
      <path
        d={`M -2 48 L ${width + 2} 48 Q ${width + 4} 53 ${width + 2} 61 Q ${(width * 0.5).toFixed(1)} 63.5 -2 61 Q -4 53 -2 48 Z`}
        fill={`url(#tr-seat-pan-${uid})`}
      />
      {/* Woven Fabric Overlay on Seat Pan */}
      <rect x="-2" y="48" width={width + 4} height="13" rx="4" fill={`url(#tr-fabric-weave-${uid})`} />
      {/* Front Rolled Knee-Bolster Specular Highlight */}
      <line x1="3" y1="50.5" x2={width - 3} y2="50.5" stroke="#B6F8FC" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />

      {/* Stitched Upholstery Seams + Light Piping Separating Every Seat */}
      {divs.map((dx, i) => (
        <g key={i}>
          {/* Recessed vertical seat crease */}
          <line x1={dx.toFixed(1)} y1="3" x2={dx.toFixed(1)} y2="60" stroke="#11545E" strokeWidth="1.9" opacity="0.65" />
          {/* Stitched dashed seam thread */}
          <line
            x1={(dx - 1.3).toFixed(1)}
            y1="5"
            x2={(dx - 1.3).toFixed(1)}
            y2="59"
            stroke="#0E444D"
            strokeWidth="0.9"
            strokeDasharray="2.8 2.2"
            opacity="0.78"
          />
          {/* Subtle convex cushion edge highlight */}
          <line x1={(dx + 1.4).toFixed(1)} y1="4" x2={(dx + 1.4).toFixed(1)} y2="59" stroke="#9EF3FA" strokeWidth="1.1" opacity="0.52" />
        </g>
      ))}

      {/* Metallic Side Armrest End-Caps */}
      <rect x="-2.5" y="14" width="3.5" height="48" rx="1.75" fill="#95A2B4" />
      <rect x={width - 1} y="14" width="3.5" height="48" rx="1.75" fill="#788496" />
    </g>
  );
};

/**
 * Single Dark Charcoal Orange-Dot LED Route Sign tucked strictly above a double door (`y = 64..84`).
 * Never rendered on aisle walls so at most 1 route display appears in any wide shot!
 */
export const TrainDoorRouteSign: React.FC<{
  x: number;
  width: number;
  activeStopIdx: number;
}> = ({ x, width, activeStopIdx }) => (
  <g transform={`translate(${x.toFixed(1)} ${TRAIN_WALL.routeSignTop})`}>
    <rect x="0" y="0" width={width} height={TRAIN_WALL.routeSignHeight} rx="4.5" fill="#AEB6C4" />
    <rect x="2.5" y="2" width={width - 5} height={TRAIN_WALL.routeSignHeight - 4} rx="3.2" fill="#2B303B" />
    <line x1="10" y1="11" x2={width - 20} y2="11" stroke="#E89E4A" strokeWidth="1.8" />
    {[16, 34, 52, 70, 88].map((dx, di) => (
      <g key={dx}>
        <rect x={dx - 4.5} y="4.5" width="9" height="1.6" rx="0.8" fill="#7D8699" opacity="0.72" />
        <circle
          cx={dx}
          cy="11"
          r={di === activeStopIdx ? "3.0" : "2.2"}
          fill={di <= activeStopIdx ? "#FF9C42" : "#F5B862"}
        />
      </g>
    ))}
    <path
      d={`M ${width - 16} 7.2 L ${width - 11.5} 11 L ${width - 16} 14.8`}
      fill="none"
      stroke="#F08F42"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx={width - 7} cy="11" r="1.2" fill="#F5B25C" opacity="0.9" />
  </g>
);

/**
 * Near-Plane Vertical Grab Pole (~40cm in front of the wall, moving at 1.15x parallax!):
 * - Soft cast shadow on the far wall plane (`wallX + 7`)
 * - Brushed-steel wall mount brackets + angled standoff struts connecting `wallX` -> `nearX`
 * - 3D cylindrical yellow shaft with darker right edge, bright specular highlight stripe,
 *   and clean T-collar stop at `railY = 89` (NEVER extends into the ceiling!).
 */
export const TrainNearPlanePole: React.FC<{
  wallScreenX: number;
  uid: string;
  parallaxFactor?: number;
  /** Optional explicit nearX override (e.g., locked to student grip pole in static Shot 1) */
  nearScreenXOverride?: number;
}> = ({ wallScreenX, uid, parallaxFactor = 1.15, nearScreenXOverride }) => {
  const railY = TRAIN_WALL.railY; // 89
  const wallBase = TRAIN_BAND.wallBase; // 346
  const nearX =
    nearScreenXOverride !== undefined
      ? nearScreenXOverride
      : nearPlaneParallaxX(wallScreenX, parallaxFactor);
  // Subtle perspective floor-anchor drop (~40cm forward of wallBase -> y = 351)
  const poleFootY = wallBase + 5;

  return (
    <g>
      {/* 1. Soft Cast Shadow on the Wall Behind the Pole */}
      <rect
        x={(wallScreenX + 5.5).toFixed(1)}
        y={railY + 2}
        width="7.5"
        height={wallBase - railY - 1}
        rx="3"
        fill="#1D2432"
        opacity="0.18"
      />
      {/* Shadow on Floor Connecting Wall Shadow to Pole Base */}
      <line
        x1={nearX.toFixed(1)}
        y1={poleFootY}
        x2={(wallScreenX + 9).toFixed(1)}
        y2={wallBase + 1}
        stroke="#1A202D"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.24"
      />

      {/* 2. Brushed-Steel Wall Mounting Plates & 40cm Standoff Brackets (wallX -> nearX) */}
      {[railY + 14, 246].map((by) => (
        <g key={by}>
          {/* Wall anchor flange plate */}
          <rect x={(wallScreenX - 5).toFixed(1)} y={by - 7} width="10" height="14" rx="2.5" fill="#929DAE" />
          <circle cx={wallScreenX.toFixed(1)} cy={by - 4} r="1.1" fill="#5A6475" />
          <circle cx={wallScreenX.toFixed(1)} cy={by + 4} r="1.1" fill="#5A6475" />
          {/* 3D Standoff Strut Arm from Wall Plate to Near-Plane Pole */}
          <line
            x1={wallScreenX.toFixed(1)}
            y1={by + 1}
            x2={nearX.toFixed(1)}
            y2={by + 2.5}
            stroke="#596375"
            strokeWidth="4.4"
            strokeLinecap="round"
          />
          <line
            x1={wallScreenX.toFixed(1)}
            y1={by - 0.2}
            x2={nearX.toFixed(1)}
            y2={by + 1.2}
            stroke="#C5CEDB"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Pole collar clamp */}
          <rect x={(nearX - 5.8).toFixed(1)} y={by - 2.2} width="11.6" height="7" rx="2" fill="#8C97A8" />
        </g>
      ))}

      {/* 3. Near-Plane 3D Cylindrical Yellow Pole Shaft (STOPS CLEANLY AT railY = 89!) */}
      <rect
        x={(nearX - 4.5).toFixed(1)}
        y={railY}
        width="9.0"
        height={poleFootY - railY}
        rx="3.4"
        fill={`url(#tr-pole-vert-${uid})`}
      />
      {/* Crisp Narrow Specular Highlight Stripe */}
      <rect
        x={(nearX - 2.2).toFixed(1)}
        y={railY + 4}
        width="1.4"
        height={poleFootY - railY - 10}
        rx="0.7"
        fill="#FFFCE0"
        opacity="0.82"
      />
      {/* Darker Ambient Right Rim */}
      <rect
        x={(nearX + 3.1).toFixed(1)}
        y={railY + 2}
        width="1.3"
        height={poleFootY - railY - 4}
        rx="0.6"
        fill="#7A5004"
        opacity="0.52"
      />

      {/* Metallic T-Collar Cap cleanly terminating pole at handrail y = 89 */}
      <rect x={(nearX - 6.8).toFixed(1)} y={railY - 4.8} width="13.6" height="9.4" rx="2.8" fill="#A2AEBE" />
      <rect x={(nearX - 5.2).toFixed(1)} y={railY - 3.6} width="10.4" height="2.2" rx="1.1" fill="#E3E9F2" opacity="0.75" />

      {/* Floor Base Flange (near plane y = 351) */}
      <ellipse cx={nearX.toFixed(1)} cy={poleFootY + 1.2} rx="9.2" ry="3.2" fill="#5A6475" />
      <rect x={(nearX - 6.2).toFixed(1)} y={poleFootY - 6} width="12.4" height="7.5" rx="2.4" fill="#AEB8C7" />
      <rect x={(nearX - 4.5).toFixed(1)} y={poleFootY - 4.8} width="4" height="5" rx="1" fill="#E4EAF2" opacity="0.6" />
    </g>
  );
};

/**
 * Continuous Near-Plane Overhead Golden-Yellow Handrail (`y = 89`) with cast wall shadow & specular highlight.
 */
export const TrainOverheadHandrail: React.FC<{
  x: number;
  width: number;
  uid: string;
}> = ({ x, width, uid }) => {
  const railY = TRAIN_WALL.railY;
  return (
    <g>
      {/* Cast Wall Shadow Below Near-Plane Overhead Rail */}
      <rect x={x} y={railY + 5.5} width={width} height="4.5" rx="2" fill="#1D2432" opacity="0.16" />
      {/* 3D Cylindrical Handrail Bar */}
      <rect x={x} y={railY - 3.8} width={width} height="7.6" rx="3.8" fill={`url(#tr-rail-horiz-${uid})`} />
      {/* Sharp Upper Specular Highlight */}
      <rect x={x} y={railY - 2.6} width={width} height="1.6" rx="0.8" fill="#FFFCE0" opacity="0.88" />
      {/* Darker Underside Edge */}
      <rect x={x} y={railY + 2.4} width={width} height="1.3" rx="0.6" fill="#7D5205" opacity="0.5" />
    </g>
  );
};
