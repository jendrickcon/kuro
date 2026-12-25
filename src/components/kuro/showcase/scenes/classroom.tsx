import React from "react";
import {
  SHOWCASE_PALETTE,
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";
import {
  CLASSROOM_ROOM,
  CLASSROOM_SEATING,
  projectCharacterScale,
  projectClassroomPoint,
  resolveClassroomCamera,
  type ClassroomCamera,
  type DeskSpec,
  type StudentSeatSpec,
} from "@/lib/showcase/classroom-projection";
import { ArtStyleDefs } from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { computeClassroomKuroState } from "@/lib/showcase/kuro-showcase-director";
import {
  CEILING_Y_BOT,
  computeCeilingActorsState,
  resolveCeilingOpenerCamera,
} from "@/lib/showcase/ceiling-opener";
import {
  CeilingOpener3DStructure,
  CeilingOpenerSkyBackdrop,
} from "../CeilingOpener3DLayer";
import type { ShowcaseSceneProps } from "./types";

function polyPts(pts: Array<{ x: number; y: number }>): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

/**
 * Artisanal architectural walnut & oak lecture podium scaled dynamically by true 3D camera depth.
 * Strictly centered at X = 0, Z = 6.8 with a raised front reading crown so perched Kuro sits
 * naturally tucked behind the crown lip for authentic foreground depth!
 */
const ClassroomPodium3D: React.FC<{
  x: number;
  baseY: number;
  pxPerMeter: number;
  glowPulse: number;
  uid: string;
}> = ({ x, baseY, pxPerMeter, glowPulse, uid }) => {
  // Base design is 1.1m tall (crown rises cleanly to -116 local units) scaled by pxPerMeter / 100
  const s = pxPerMeter / 100;
  return (
    <g transform={`translate(${x.toFixed(1)} ${baseY.toFixed(1)}) scale(${s.toFixed(4)})`}>
      {/* Soft Grounded Floor Contact Shadow */}
      <ellipse cx="0" cy="2.5" rx="44" ry="7.5" fill="#1C140E" opacity="0.3" />

      {/* Two-Tier Stepped Hardwood Base Plinth + Subtle Brass Kick Strip */}
      <rect
        x="-37"
        y="-7.5"
        width="74"
        height="8.5"
        rx="2"
        fill="#53301A"
        stroke="#361E0F"
        strokeWidth="1.5"
      />
      <rect
        x="-32"
        y="-14"
        width="64"
        height="7"
        rx="1.6"
        fill="#734426"
        stroke="#462815"
        strokeWidth="1.4"
      />
      <line x1="-30" y1="-11" x2="30" y2="-11" stroke="#D9A858" strokeWidth="1.2" opacity="0.6" />

      {/* Main Sculpted Tapered Oak Column with Architectural Side Pilasters */}
      <polygon
        points="-30,-98 30,-98 27,-14 -27,-14"
        fill={`url(#cls-wood-podium-${uid})`}
        stroke="#462815"
        strokeWidth="1.8"
      />
      <polygon
        points="-30,-98 30,-98 27,-14 -27,-14"
        fill={`url(#cls-woodgrain-${uid})`}
        opacity="0.3"
      />
      {/* Sunlit Left Architectural Pilaster & Shaded Right Pilaster */}
      <polygon points="-30,-98 -21,-98 -19.5,-14 -27,-14" fill="#DDA672" opacity="0.44" />
      <polygon points="21,-98 30,-98 27,-14 19.5,-14" fill="#472714" opacity="0.34" />

      {/* Vertical Fluted Hardwood Slats on Lower Front Apron */}
      <rect
        x="-18.5"
        y="-60"
        width="37"
        height="41"
        rx="2"
        fill="#784626"
        stroke="#4E2D18"
        strokeWidth="1.3"
      />
      {[-13, -8, -3, 2, 7, 12].map((sx) => (
        <g key={sx}>
          <rect x={sx - 1.5} y="-58" width="3.2" height="37" rx="0.8" fill="#A66A3E" />
          <line x1={sx - 1.2} y1="-57.5" x2={sx - 1.2} y2="-21.5" stroke="#DFAD7D" strokeWidth="0.7" opacity="0.55" />
          <line x1={sx + 1.6} y1="-57.5" x2={sx + 1.6} y2="-21.5" stroke="#4D2C16" strokeWidth="0.8" opacity="0.65" />
        </g>
      ))}

      {/* Upper Recessed Shield Panel + Embossed Brass Kuro Medallion */}
      <rect
        x="-19.5"
        y="-92"
        width="39"
        height="27"
        rx="3"
        fill="#693C20"
        stroke="#472714"
        strokeWidth="1.4"
      />
      <rect
        x="-17"
        y="-89.5"
        width="34"
        height="22"
        rx="2"
        fill="none"
        stroke="#E4B568"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <g transform="translate(0 -78.5) scale(1.06)" opacity="0.94">
        <circle cx="0" cy="0" r="8.8" fill="#522E17" stroke="#F0C46B" strokeWidth="1.35" />
        <path d="M -4.2 -3.2 L -6.4 -7.8 L -1.5 -5.0 Z" fill="#F8D684" />
        <path d="M 4.2 -3.2 L 6.4 -7.8 L 1.5 -5.0 Z" fill="#F8D684" />
        <ellipse cx="0" cy="0.6" rx="5.4" ry="4.6" fill="#F8D684" />
        <circle cx="-1.9" cy="0.2" r="1.0" fill="#462815" />
        <circle cx="1.9" cy="0.2" r="1.0" fill="#462815" />
      </g>

      {/* Raised Architectural Crown Capital & Angled Front Lectern Lip (Occludes Perched Kuro's Lower Rim!) */}
      {/* Deep shadow line directly beneath overhanging crown */}
      <polygon points="-32,-98 32,-98 29,-93 -29,-93" fill="#3B2010" opacity="0.42" />
      {/* Overhanging Angled Reading Crown Box */}
      <polygon
        points="-40,-115 40,-115 35,-97 -35,-97"
        fill="#C68754"
        stroke="#462815"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Left Sunlit Crown Highlight & Right Shaded Return */}
      <polygon points="-38,-113 4,-113 0,-99 -33,-99" fill="#E9B888" opacity="0.34" />
      <polygon points="22,-113 38,-113 33,-99 19,-99" fill="#5E351A" opacity="0.26" />
      {/* Beveled Top Crown Molded Rim */}
      <rect
        x="-41.5"
        y="-117"
        width="83"
        height="5.2"
        rx="2"
        fill="#E3B180"
        stroke="#4E2D18"
        strokeWidth="1.4"
      />
      <line x1="-39" y1="-115.6" x2="24" y2="-115.6" stroke="#FFF0D2" strokeWidth="1.1" opacity="0.72" />
      {/* Subtle Brass Accent Bar Across Front Crown Fascia */}
      <line x1="-30" y1="-103" x2="30" y2="-103" stroke="#F0C46B" strokeWidth="1.4" opacity="0.72" />
      {/* Warm Glowing Gold Dock Aura Peeking Softly Behind the Top Crown Rim */}
      <ellipse
        cx="0"
        cy="-117.2"
        rx={(17 + glowPulse * 3.2).toFixed(1)}
        ry={(3.4 + glowPulse * 0.9).toFixed(1)}
        fill="none"
        stroke={SHOWCASE_PALETTE.gold}
        strokeWidth="1.8"
        opacity={(0.48 + glowPulse * 0.36).toFixed(2)}
      />

      {/* Sleek Curved Gooseneck Condenser Microphone Mounted on Right Crown Edge */}
      <circle cx="29" cy="-114.5" r="3" fill="#333B4A" stroke="#1E232E" strokeWidth="0.9" />
      <path
        d="M 29 -114.5 C 36 -129, 32 -139, 21 -136"
        fill="none"
        stroke="#272D3A"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <ellipse
        cx="19"
        cy="-135.5"
        rx="4.4"
        ry="2.9"
        fill="#1B202A"
        transform="rotate(-14 19 -135.5)"
      />
      <circle cx="17.5" cy="-136" r="0.95" fill="#94A3B8" />
    </g>
  );
};

/**
 * Renders one 3D-projected textured wooden double-desk pinned permanently to its
 * exact world (X, Z) coordinates on the classroom floor.
 */
const ClassroomDoubleDesk3D: React.FC<{
  desk: DeskSpec;
  cam: ClassroomCamera;
  uid: string;
}> = ({ desk, cam, uid }) => {
  const xL = desk.centerX - desk.width * 0.5;
  const xR = desk.centerX + desk.width * 0.5;
  const zFar = desk.centerZ + desk.depth * 0.5;
  const zNear = desk.centerZ - desk.depth * 0.5;
  const topY = desk.topY;

  const pTopFL = projectClassroomPoint(xL, topY, zFar, cam);
  const pTopFR = projectClassroomPoint(xR, topY, zFar, cam);
  const pTopNR = projectClassroomPoint(xR, topY, zNear, cam);
  const pTopNL = projectClassroomPoint(xL, topY, zNear, cam);

  if (!pTopNL.visible || !pTopNR.visible) return null;
  // Cull desks completely outside viewport with generous margin
  const minX = Math.min(pTopFL.x, pTopNL.x);
  const maxX = Math.max(pTopFR.x, pTopNR.x);
  if (maxX < -60 || minX > 420 || pTopFL.y > 700) return null;

  const pEdgeNL = projectClassroomPoint(xL, topY - 0.05, zNear, cam);
  const pEdgeNR = projectClassroomPoint(xR, topY - 0.05, zNear, cam);
  const pCubbyNL = projectClassroomPoint(xL + 0.04, topY - 0.16, zNear + 0.04, cam);
  const pCubbyNR = projectClassroomPoint(xR - 0.04, topY - 0.16, zNear + 0.04, cam);
  const pCubbyTopNL = projectClassroomPoint(xL + 0.04, topY - 0.05, zNear + 0.04, cam);
  const pCubbyTopNR = projectClassroomPoint(xR - 0.04, topY - 0.05, zNear + 0.04, cam);

  const pFloorNL = projectClassroomPoint(xL + 0.05, 0, zNear + 0.04, cam);
  const pFloorNR = projectClassroomPoint(xR - 0.05, 0, zNear + 0.04, cam);
  const pFloorFL = projectClassroomPoint(xL + 0.05, 0, zFar - 0.04, cam);
  const pFloorFR = projectClassroomPoint(xR - 0.05, 0, zFar - 0.04, cam);

  const legW = clamp(pTopNL.pxPerMeter * 0.036, 1.4, 4.2);
  const isLeftBlock = desk.blockSide === "left";

  // Helper to project a prop sitting directly on the desktop surface
  const propAnchor = (offsetX: number, offsetZ: number) =>
    projectClassroomPoint(desk.centerX + offsetX, topY + 0.005, desk.centerZ + offsetZ, cam);

  return (
    <g filter={`url(#paper-sm-cls-${uid})`}>
      {/* Soft Grounded Ambient-Occlusion Shadow Under Desk */}
      <polygon
        points={polyPts([
          projectClassroomPoint(xL - 0.04, 0, zFar + 0.04, cam),
          projectClassroomPoint(xR + 0.08, 0, zFar + 0.04, cam),
          projectClassroomPoint(xR + 0.08, 0, zNear - 0.04, cam),
          projectClassroomPoint(xL - 0.04, 0, zNear - 0.04, cam),
        ])}
        fill="#2A1E13"
        opacity="0.16"
      />

      {/* Far Steel Desk Legs */}
      <line
        x1={pFloorFL.x.toFixed(1)}
        y1={pFloorFL.y.toFixed(1)}
        x2={projectClassroomPoint(xL + 0.05, topY - 0.04, zFar - 0.04, cam).x.toFixed(1)}
        y2={projectClassroomPoint(xL + 0.05, topY - 0.04, zFar - 0.04, cam).y.toFixed(1)}
        stroke="#464E59"
        strokeWidth={(legW * 0.85).toFixed(1)}
        strokeLinecap="round"
      />
      <line
        x1={pFloorFR.x.toFixed(1)}
        y1={pFloorFR.y.toFixed(1)}
        x2={projectClassroomPoint(xR - 0.05, topY - 0.04, zFar - 0.04, cam).x.toFixed(1)}
        y2={projectClassroomPoint(xR - 0.05, topY - 0.04, zFar - 0.04, cam).y.toFixed(1)}
        stroke="#3A414C"
        strokeWidth={(legW * 0.85).toFixed(1)}
        strokeLinecap="round"
      />

      {/* Recessed Under-Desk Wooden Book Cubby / Apron */}
      <polygon
        points={polyPts([pCubbyTopNL, pCubbyTopNR, pCubbyNR, pCubbyNL])}
        fill="#7C5333"
        stroke="#593A22"
        strokeWidth="0.9"
      />

      {/* Near Steel Desk Legs with Subtle Floor Glides */}
      <line
        x1={pFloorNL.x.toFixed(1)}
        y1={pFloorNL.y.toFixed(1)}
        x2={projectClassroomPoint(xL + 0.05, topY - 0.04, zNear + 0.04, cam).x.toFixed(1)}
        y2={projectClassroomPoint(xL + 0.05, topY - 0.04, zNear + 0.04, cam).y.toFixed(1)}
        stroke="#596370"
        strokeWidth={legW.toFixed(1)}
        strokeLinecap="round"
      />
      <line
        x1={pFloorNR.x.toFixed(1)}
        y1={pFloorNR.y.toFixed(1)}
        x2={projectClassroomPoint(xR - 0.05, topY - 0.04, zNear + 0.04, cam).x.toFixed(1)}
        y2={projectClassroomPoint(xR - 0.05, topY - 0.04, zNear + 0.04, cam).y.toFixed(1)}
        stroke="#49525E"
        strokeWidth={legW.toFixed(1)}
        strokeLinecap="round"
      />

      {/* Textured Warm Oak Perspective Desktop */}
      <polygon
        points={polyPts([pTopFL, pTopFR, pTopNR, pTopNL])}
        fill={isLeftBlock ? `url(#cls-desk-sun-${uid})` : `url(#cls-desk-shade-${uid})`}
        stroke="#734A2B"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Wood Grain Texture Overlay on Desktop */}
      <polygon
        points={polyPts([pTopFL, pTopFR, pTopNR, pTopNL])}
        fill={`url(#cls-woodgrain-${uid})`}
        opacity="0.26"
      />
      {/* Warm Sunlit Bevel Along Far/Left Edge of Desktop */}
      <line
        x1={pTopFL.x.toFixed(1)}
        y1={pTopFL.y.toFixed(1)}
        x2={pTopFR.x.toFixed(1)}
        y2={pTopFR.y.toFixed(1)}
        stroke="#F2D0A4"
        strokeWidth="1"
        opacity={isLeftBlock ? "0.62" : "0.34"}
      />

      {/* Thick Wooden Front Desk Fascia Lip */}
      <polygon
        points={polyPts([pTopNL, pTopNR, pEdgeNR, pEdgeNL])}
        fill={isLeftBlock ? "#B0784A" : "#9C683E"}
        stroke="#664023"
        strokeWidth="1"
      />

      {/* Varied Tactile Study Props Resting Directly on the 3D Desktop */}
      {desk.props.map((prop, pi) => {
        const offsetX = pi === 0 ? -0.32 : 0.31;
        const p = propAnchor(offsetX, 0.04);
        const ps = p.pxPerMeter * 0.016;

        if (prop === "laptop") {
          return (
            <g key={pi} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${ps.toFixed(3)})`}>
              <ellipse cx="0" cy="2" rx="14" ry="3" fill="#2A1D12" opacity="0.24" />
              <polygon points="-13,1 13,1 11,-15 -11,-15" fill="#D5DEE8" stroke="#64748B" strokeWidth="1.4" />
              <polygon points="-11,-15 11,-15 9,-12 -9,-12" fill="#F1F5F9" opacity="0.8" />
              <circle cx="0" cy="-7" r="1.8" fill="#94A3B8" />
            </g>
          );
        }
        if (prop === "open_notebook") {
          return (
            <g key={pi} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${ps.toFixed(3)})`}>
              <polygon points="-13,2 13,2 11,-4 -11,-4" fill="#FAF6EE" stroke="#B8AC99" strokeWidth="1.1" />
              <line x1="0" y1="-4" x2="0" y2="2" stroke="#94A3B8" strokeWidth="1.1" />
              <line x1="-9" y1="-1.5" x2="-2" y2="-1.5" stroke="#CBD5E1" strokeWidth="0.9" />
              <line x1="2" y1="-1.5" x2="9" y2="-1.5" stroke="#CBD5E1" strokeWidth="0.9" />
            </g>
          );
        }
        if (prop === "textbook_stack") {
          return (
            <g key={pi} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${ps.toFixed(3)})`}>
              <rect x="-11" y="-5" width="22" height="5" rx="1" fill="#466982" stroke="#2D4659" strokeWidth="1" />
              <rect x="-9" y="-9.5" width="18" height="4.5" rx="1" fill="#B55B4A" stroke="#7D3B2E" strokeWidth="1" />
            </g>
          );
        }
        if (prop === "water_bottle") {
          return (
            <g key={pi} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${ps.toFixed(3)})`}>
              <rect x="-3.5" y="-13" width="7" height="13" rx="2.2" fill="#7AC5D4" stroke="#468594" strokeWidth="1" />
              <rect x="-2.4" y="-15.5" width="4.8" height="3" rx="0.8" fill="#3B4959" />
            </g>
          );
        }
        return (
          <g key={pi} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${ps.toFixed(3)})`}>
            <rect x="-9" y="-4" width="18" height="4.5" rx="2" fill="#D99B43" stroke="#8F6122" strokeWidth="1" />
          </g>
        );
      })}
    </g>
  );
};

/**
 * Renders one richly textured, non-flat seated student + contoured bent-plywood chair
 * pinned strictly to their exact 3D world (X, Z) seat position!
 */
const ClassroomSeatedStudent3D: React.FC<{
  stu: StudentSeatSpec;
  cam: ClassroomCamera;
  t: number;
  uid: string;
}> = ({ stu, cam, t, uid }) => {
  const pFloor = projectClassroomPoint(stu.worldX, 0, stu.worldZ, cam);
  if (!pFloor.visible || pFloor.x < -70 || pFloor.x > 430 || pFloor.y > 760) {
    return null;
  }

  // Exact metric scale: 100 local units = 1.0m at this student's exact 3D seat depth!
  const s = pFloor.pxPerMeter / 100;
  const isSunlitSide = stu.worldX < 0;

  // Natural gentle living breathing & subtle glance toward board/neighbor (ZERO sliding!)
  const breatheY = Math.sin(t * 2.1 + stu.phase) * 0.9;
  const headNod = Math.sin(t * 1.45 + stu.phase * 1.3) * 1.8 + stu.headTiltDeg;
  const bodyLean = stu.leanDeg + Math.sin(t * 1.1 + stu.phase) * 0.8;
  const hS = stu.heightScale;
  const wS = stu.shoulderScale;

  // Seat top height ≈ 0.44m, chair backrest spans 0.46m..0.82m, seated head top ≈ 1.24m
  return (
    <g
      transform={`translate(${pFloor.x.toFixed(1)} ${pFloor.y.toFixed(1)}) scale(${s.toFixed(4)})`}
      filter={`url(#paper-sm-cls-${uid})`}
    >
      {/* Grounded Floor Shadow Under Chair */}
      <ellipse cx="2" cy="1.5" rx="22" ry="4.5" fill="#2A1E13" opacity="0.2" />

      {/* Brushed-Steel Chair Legs & Backrest Frame */}
      <line x1="-15" y1="0" x2="-15" y2="-48" stroke="#4C5663" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="15" y1="0" x2="15" y2="-48" stroke="#3C4450" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="-14" y1="-44" x2="14" y2="-44" stroke="#5D6775" strokeWidth="3" />

      {/* Student Torso + Textured Garment + Unique Head Seen From Behind */}
      <g transform={`translate(0 ${breatheY.toFixed(1)}) rotate(${bodyLean.toFixed(1)} 0 -55)`}>
        {/* Textured Shoulders & Back Silhouette */}
        <path
          d={`M ${(-24 * wS).toFixed(1)} -44 L ${(-22 * wS).toFixed(1)} ${(-92 * hS).toFixed(1)} Q 0 ${(-104 * hS).toFixed(1)} ${(22 * wS).toFixed(1)} ${(-92 * hS).toFixed(1)} L ${(24 * wS).toFixed(1)} -44 Z`}
          fill={stu.garmentColor}
        />
        {/* Subtle Woven Knit/Cotton Fabric Texture Overlay */}
        <path
          d={`M ${(-24 * wS).toFixed(1)} -44 L ${(-22 * wS).toFixed(1)} ${(-92 * hS).toFixed(1)} Q 0 ${(-104 * hS).toFixed(1)} ${(22 * wS).toFixed(1)} ${(-92 * hS).toFixed(1)} L ${(24 * wS).toFixed(1)} -44 Z`}
          fill={`url(#cls-fabric-${uid})`}
          opacity="0.24"
        />
        {/* Right-Side Cool Shading Fold for 3D Form */}
        <path
          d={`M ${(5 * wS).toFixed(1)} ${(-99 * hS).toFixed(1)} Q ${(16 * wS).toFixed(1)} ${(-96 * hS).toFixed(1)} ${(22 * wS).toFixed(1)} ${(-92 * hS).toFixed(1)} L ${(24 * wS).toFixed(1)} -44 L ${(7 * wS).toFixed(1)} -44 Z`}
          fill={stu.garmentShadow}
          opacity="0.48"
        />
        {/* Warm Left-Window Daylight Rim Highlight */}
        <path
          d={`M ${(-22 * wS).toFixed(1)} ${(-91 * hS).toFixed(1)} Q ${(-14 * wS).toFixed(1)} ${(-98 * hS).toFixed(1)} ${(-5 * wS).toFixed(1)} ${(-99 * hS).toFixed(1)} L ${(-13 * wS).toFixed(1)} -44 L ${(-23 * wS).toFixed(1)} -44 Z`}
          fill="#FFF2D6"
          opacity={isSunlitSide ? "0.24" : "0.11"}
        />

        {/* Garment-Specific Tailoring Details (Hoodie Hood, Denim Seams, Cardigan Collar, Blazer) */}
        {stu.garmentKind === "hoodie" && (
          <path
            d={`M ${(-14 * wS).toFixed(1)} ${(-96 * hS).toFixed(1)} Q 0 ${(-81 * hS).toFixed(1)} ${(14 * wS).toFixed(1)} ${(-96 * hS).toFixed(1)} Q 0 ${(-102 * hS).toFixed(1)} ${(-14 * wS).toFixed(1)} ${(-96 * hS).toFixed(1)} Z`}
            fill={stu.garmentShadow}
            stroke={stu.garmentAccent}
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        )}
        {stu.garmentKind === "denim_jacket" && (
          <g stroke={stu.garmentAccent} strokeOpacity="0.45" strokeWidth="1.2" fill="none">
            <line x1={(-20 * wS).toFixed(1)} y1={(-84 * hS).toFixed(1)} x2={(20 * wS).toFixed(1)} y2={(-84 * hS).toFixed(1)} />
            <line x1={(-10 * wS).toFixed(1)} y1={(-84 * hS).toFixed(1)} x2={(-9 * wS).toFixed(1)} y2="-54" />
            <line x1={(10 * wS).toFixed(1)} y1={(-84 * hS).toFixed(1)} x2={(9 * wS).toFixed(1)} y2="-54" />
          </g>
        )}
        {(stu.garmentKind === "cardigan" || stu.garmentKind === "vest_shirt") && (
          <path
            d={`M ${(-10 * wS).toFixed(1)} ${(-98 * hS).toFixed(1)} Q 0 ${(-90 * hS).toFixed(1)} ${(10 * wS).toFixed(1)} ${(-98 * hS).toFixed(1)}`}
            fill="none"
            stroke={stu.garmentAccent}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        {stu.garmentKind === "blazer" && (
          <g>
            <path
              d={`M ${(-9 * wS).toFixed(1)} ${(-98 * hS).toFixed(1)} L 0 ${(-93 * hS).toFixed(1)} L ${(9 * wS).toFixed(1)} ${(-98 * hS).toFixed(1)}`}
              fill="none"
              stroke={stu.garmentAccent}
              strokeWidth="2.2"
            />
            <line x1="0" y1={(-88 * hS).toFixed(1)} x2="0" y2="-54" stroke={stu.garmentShadow} strokeWidth="1.2" />
          </g>
        )}

        {/* Neck */}
        <rect
          x="-5.2"
          y={(-104 * hS).toFixed(1)}
          width="10.4"
          height="10"
          rx="3.5"
          fill={stu.skinTone}
        />

        {/* Head & 9 Distinct Handcrafted Hairstyles From Behind */}
        <g transform={`translate(${(stu.lookBoardBias * 2.2).toFixed(1)} ${(-116 * hS).toFixed(1)}) rotate(${headNod.toFixed(1)})`}>
          {/* Ears (Subtle 3D turn based on lookBoardBias) */}
          <ellipse cx={(-14.5 + stu.lookBoardBias * 1.4).toFixed(1)} cy="1.5" rx="2.8" ry="4.2" fill={stu.skinTone} />
          <ellipse cx={(14.5 + stu.lookBoardBias * 1.4).toFixed(1)} cy="1.5" rx="2.8" ry="4.2" fill={stu.skinTone} />

          {/* Base Cranium Hair Shape */}
          <ellipse cx="0" cy="-1" rx="15.2" ry="16" fill={stu.hairColor} />

          {/* Hairstyle-Specific Sculpted Silhouettes */}
          {stu.hairStyle === "messy_bun" && (
            <g>
              <circle cx="0" cy="-19" r="7.5" fill={stu.hairColor} />
              <circle cx="-2.5" cy="-20.5" r="4.5" fill={stu.hairHighlight} opacity="0.55" />
              <rect x="-5.5" y="-14" width="11" height="2.6" rx="1.2" fill={stu.garmentAccent} />
            </g>
          )}
          {stu.hairStyle === "low_ponytail" && (
            <g>
              <rect x="-4.5" y="9" width="9" height="3" rx="1.2" fill={stu.garmentAccent} />
              <path d="M -5 11 Q -8 24 -3 31 Q 3 29 5 22 Q 7 15 4 11 Z" fill={stu.hairColor} />
              <path d="M -2 13 Q -3 22 -1 27" fill="none" stroke={stu.hairHighlight} strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
            </g>
          )}
          {stu.hairStyle === "wavy_bob" && (
            <path
              d="M -16 -3 Q -18 11 -13 18 Q -4 21 0 18 Q 5 21 14 18 Q 18 10 16 -3 Z"
              fill={stu.hairColor}
            />
          )}
          {stu.hairStyle === "layered_long" && (
            <g>
              <path
                d="M -16 -2 Q -18 18 -14 30 Q 0 34 14 30 Q 18 18 16 -2 Z"
                fill={stu.hairColor}
              />
              <path d="M -9 4 Q -10 18 -8 26" fill="none" stroke={stu.hairHighlight} strokeWidth="2.1" opacity="0.45" strokeLinecap="round" />
            </g>
          )}
          {stu.hairStyle === "twin_braids" && (
            <g>
              {[-10, 10].map((bx) => (
                <g key={bx}>
                  <circle cx={bx} cy="15" r="4.2" fill={stu.hairColor} />
                  <circle cx={bx * 1.08} cy="21" r="3.8" fill={stu.hairColor} />
                  <circle cx={bx * 1.12} cy="26.5" r="3.2" fill={stu.hairColor} />
                  <rect x={bx - 3} y="10" width="6" height="2.2" rx="1" fill={stu.garmentAccent} />
                </g>
              ))}
            </g>
          )}
          {stu.hairStyle === "curly_afro" && (
            <g fill={stu.hairColor}>
              <circle cx="-11" cy="-9" r="9.5" />
              <circle cx="11" cy="-9" r="9.5" />
              <circle cx="0" cy="-14" r="10.5" />
              <circle cx="-14" cy="2" r="7.5" />
              <circle cx="14" cy="2" r="7.5" />
              <circle cx="-6" cy="-14" r="6" fill={stu.hairHighlight} opacity="0.4" />
            </g>
          )}
          {stu.hairStyle === "beanie" && (
            <g>
              <path d="M -15.5 -2 Q -15 -21 0 -21 Q 15 -21 15.5 -2 Z" fill={stu.garmentAccent} />
              <rect x="-16" y="-4" width="32" height="6.5" rx="3" fill={stu.garmentColor} stroke={stu.garmentShadow} strokeWidth="1" />
              <circle cx="0" cy="-21.5" r="4.2" fill={stu.garmentAccent} />
            </g>
          )}
          {stu.hairStyle === "headphones_short" && (
            <g>
              <path d="M -15.5 0 A 16.5 16.5 0 0 1 15.5 0" fill="none" stroke="#2D3748" strokeWidth="3.2" />
              <rect x="-18.5" y="-5" width="4.8" height="10.5" rx="2.2" fill="#3B495E" />
              <rect x="13.7" y="-5" width="4.8" height="10.5" rx="2.2" fill="#3B495E" />
            </g>
          )}

          {/* Curved Directional Hair Specular Sheen Arc (Left Sunlit Side) */}
          {stu.hairStyle !== "beanie" && (
            <path
              d="M -11 -8 Q -4 -14 5 -10"
              fill="none"
              stroke={stu.hairHighlight}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity={isSunlitSide ? "0.75" : "0.48"}
            />
          )}
        </g>
      </g>

      {/* Contoured Bent-Plywood Student Chair Backrest (Overlaps Lower Back Cleanly!) */}
      <g>
        {/* Twin Chrome Backrest Supports */}
        <line x1="-11" y1="-44" x2="-11" y2="-72" stroke="#5A6472" strokeWidth="2.8" />
        <line x1="11" y1="-44" x2="11" y2="-72" stroke="#47505C" strokeWidth="2.8" />
        {/* Molded Wooden Backrest with Wood Grain & Warm Rim */}
        <path
          d="M -21 -74 Q 0 -78 21 -74 L 20 -46 Q 0 -43 -20 -46 Z"
          fill={isSunlitSide ? `url(#cls-chair-sun-${uid})` : `url(#cls-chair-shade-${uid})`}
          stroke="#6A4326"
          strokeWidth="1.4"
        />
        <path
          d="M -21 -74 Q 0 -78 21 -74 L 20 -46 Q 0 -43 -20 -46 Z"
          fill={`url(#cls-woodgrain-${uid})`}
          opacity="0.28"
        />
        {/* Recessed Bent-Wood Hand Slot & Sunlit Top Edge */}
        <rect x="-6.5" y="-69" width="13" height="3.2" rx="1.6" fill="#59361E" opacity="0.55" />
        <path
          d="M -19 -73.5 Q -6 -76 8 -74.5"
          fill="none"
          stroke="#F0CC9E"
          strokeWidth="1.3"
          opacity={isSunlitSide ? "0.6" : "0.3"}
        />
        {/* Brass Rivets on Chair Back */}
        <circle cx="-11" cy="-58" r="1.3" fill="#4B301B" opacity="0.7" />
        <circle cx="11" cy="-58" r="1.3" fill="#4B301B" opacity="0.7" />

        {/* Draped Student Backpack Hanging Naturally Over Selected Chairs */}
        {stu.chairBagColor && (
          <g transform="translate(-12 -64)">
            <rect
              x="0"
              y="0"
              width="24"
              height="27"
              rx="6"
              fill={stu.chairBagColor}
              stroke="#1E293B"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <rect x="0" y="0" width="24" height="27" rx="6" fill={`url(#cls-fabric-${uid})`} opacity="0.22" />
            <path d="M 3 10 Q 12 14 21 10" fill="none" stroke="#0F172A" strokeOpacity="0.32" strokeWidth="1.4" />
            <rect x="4.5" y="13" width="15" height="9.5" rx="3" fill="#0F172A" fillOpacity="0.2" />
            <line x1="7" y1="15.5" x2="17" y2="15.5" stroke="#E2E8F0" strokeOpacity="0.55" strokeWidth="1.2" />
          </g>
        )}
      </g>
    </g>
  );
};

/**
 * Overhauled Wide Architectural Classroom Scene (c2: 38–41.5s, c2b: 41.5–45s)
 * Built directly from the Kuro Classroom Blueprint (8.0m × 8.0m × 3.0m, 1.4m center aisle,
 * 24 pinned students across 3 rows, centered wooden podium, true 3D pinhole dolly with ZERO
 * fake parallax, tactile wood/fabric/plaster textures, and diagonal window daylight).
 */
export const ClassroomScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
}) => {
  const cam = resolveClassroomCamera(t);
  const P = (x: number, y: number, z: number) => projectClassroomPoint(x, y, z, cam);

  // Room 8 corner points (near Z=0.05 clipped safely in front of camera, far Z=8.0 front wall)
  const zNearWall = Math.max(0.1, cam.camZ + 0.45);
  const zFar = CLASSROOM_ROOM.depth;
  const hW = CLASSROOM_ROOM.halfWidth;
  const H = CLASSROOM_ROOM.height;

  const flFarL = P(-hW, 0, zFar);
  const flFarR = P(hW, 0, zFar);
  const ceilFarL = P(-hW, H, zFar);
  const ceilFarR = P(hW, H, zFar);

  const flNearL = P(-hW, 0, zNearWall);
  const flNearR = P(hW, 0, zNearWall);
  const ceilNearL = P(-hW, H, zNearWall);
  const ceilNearR = P(hW, H, zNearWall);

  // Chalkboard exact 3D quad on front wall (4.2m W × 1.2m H)
  const bHalfW = CLASSROOM_ROOM.boardWidth * 0.5;
  const bTL = P(-bHalfW, CLASSROOM_ROOM.boardTopY, zFar);
  const bTR = P(bHalfW, CLASSROOM_ROOM.boardTopY, zFar);
  const bBL = P(-bHalfW, CLASSROOM_ROOM.boardBottomY, zFar);
  const boardCx = (bTL.x + bTR.x) * 0.5;
  const boardCy = (bTL.y + bBL.y) * 0.5;
  const boardW = bTR.x - bTL.x;
  const boardH = bBL.y - bTL.y;

  // Clock centered directly ABOVE chalkboard (X = 0, Y = 2.58, Z = 8.0)
  const clockPt = P(0, CLASSROOM_ROOM.clockY, zFar);
  const clockR = clamp(clockPt.pxPerMeter * 0.2, 6.5, 16);

  // Compact DOCX flies from back-left student desk onto chalkboard (40.7–41.95s) -> diagram draws
  const docFlyP = smoothstep(rangeProgress(t, 40.7, 41.95));
  const burstP = rangeProgress(t, 41.9, 42.75);
  const diagramP = smoothstep(rangeProgress(t, 42.0, 43.65));

  // Sam entrance through right-wall door into open floor beside Leo (44.2–45.65s), then +0.5s longer 3-host hold until 47.0s!
  const doorOpen = smoothstep(rangeProgress(t, 44.2, 44.8));
  const samWalkP = smoothstep(rangeProgress(t, 44.4, 45.65));
  const samActionP = rangeProgress(t, 44.4, 47.0);
  const samWorldX = lerp(CLASSROOM_ROOM.samStartX, CLASSROOM_ROOM.samTargetX, samWalkP);
  // Smooth 0..1 arm-gesture crossfade for Maya & Leo as Sam joins (eliminates 1-frame hand blink!)
  const hostGestureBlend = smoothstep(rangeProgress(t, 44.35, 45.25));

  const isOpenerActive = t >= 47.0;
  const isTransitionHandoff = t >= 48.0;
  const openerActors = isOpenerActive
    ? computeCeilingActorsState(t, resolveCeilingOpenerCamera(t))
    : null;

  // Hosts stay 100% pinned solidly to the classroom floor (Y = 0) until 44.6s,
  // then lift smoothly off the floor into the opening corridor (matching windowZoom seamlessly at 45.0s!)
  const mayaPos = openerActors?.hosts[0]?.worldPos;
  const leoPos = openerActors?.hosts[1]?.worldPos;
  const samPos = openerActors?.hosts[2]?.worldPos;

  const mayaPt = P(
    mayaPos ? mayaPos.x : CLASSROOM_ROOM.mayaX,
    mayaPos ? mayaPos.y : 0,
    mayaPos ? mayaPos.z : CLASSROOM_ROOM.mayaZ
  );
  const leoPt = P(
    leoPos ? leoPos.x : CLASSROOM_ROOM.leoX,
    leoPos ? leoPos.y : 0,
    leoPos ? leoPos.z : CLASSROOM_ROOM.leoZ
  );
  const samPt = P(
    samPos ? samPos.x : samWorldX,
    samPos ? samPos.y : 0,
    samPos ? samPos.z : CLASSROOM_ROOM.samZ
  );
  const podiumPt = P(CLASSROOM_ROOM.podiumX, 0, CLASSROOM_ROOM.podiumZ);

  const hostScale = projectCharacterScale(CLASSROOM_ROOM.mayaZ, cam);
  const samScale = projectCharacterScale(CLASSROOM_ROOM.samZ, cam);

  // Shared smooth Kuro podium perch & lift-off state (0.00px locked to 3D Kuro!)
  const clsKuro = computeClassroomKuroState(t);
  const kuroPt = clsKuro.kuroPt;
  const kuroDockBasePt = clsKuro.kuroDockBasePt;
  const kuroScale = clsKuro.kuroScale;

  // DOCX handout launch origin pinned to row-1 left desk
  const docStartPt = P(-1.45, 0.82, 4.3);

  // Use bottom of ceiling slab (2.75m) as wall top once 3D ceiling opener activates so walls butt flush against tiles
  const wallTopY = isOpenerActive ? CEILING_Y_BOT : H;
  const wCeilFarL = P(-hW, wallTopY, zFar);
  const wCeilFarR = P(hW, wallTopY, zFar);
  const wCeilNearL = P(-hW, wallTopY, zNearWall);
  const wCeilNearR = P(hW, wallTopY, zNearWall);

  return (
    <g
      transform={
        isOpenerActive && !isTransitionHandoff && Math.abs(cam.rollDeg) > 0.01
          ? `rotate(${cam.rollDeg.toFixed(2)} 180 320)`
          : undefined
      }
    >
      <defs>
        <linearGradient id={`cls-wall-front-${uid}`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#F6ECD8" />
          <stop offset="52%" stopColor="#EDE0C7" />
          <stop offset="100%" stopColor="#DECBAE" />
        </linearGradient>
        <linearGradient id={`cls-wall-left-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F2E6CF" />
          <stop offset="100%" stopColor="#DFCEB3" />
        </linearGradient>
        <linearGradient id={`cls-wall-right-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D6C3A5" />
          <stop offset="100%" stopColor="#C4B090" />
        </linearGradient>
        <linearGradient id={`cls-ceil-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9DEC8" />
          <stop offset="100%" stopColor="#D8C9AE" />
        </linearGradient>
        <linearGradient id={`cls-floor-${uid}`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#DFC39B" />
          <stop offset="46%" stopColor="#D2B38A" />
          <stop offset="100%" stopColor="#BD9C72" />
        </linearGradient>
        <linearGradient id={`cls-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CFEAF9" />
          <stop offset="68%" stopColor="#ECF7EE" />
          <stop offset="100%" stopColor="#FFF7DB" />
        </linearGradient>
        <linearGradient id={`cls-board-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2B463D" />
          <stop offset="55%" stopColor="#233A33" />
          <stop offset="100%" stopColor="#1C302A" />
        </linearGradient>
        <linearGradient id={`cls-desk-sun-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DFAD78" />
          <stop offset="58%" stopColor="#C9925C" />
          <stop offset="100%" stopColor="#B37C48" />
        </linearGradient>
        <linearGradient id={`cls-desk-shade-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#CC9864" />
          <stop offset="62%" stopColor="#B88350" />
          <stop offset="100%" stopColor="#9E6D3E" />
        </linearGradient>
        <linearGradient id={`cls-chair-sun-${uid}`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#D69F6A" />
          <stop offset="60%" stopColor="#B67E4C" />
          <stop offset="100%" stopColor="#946236" />
        </linearGradient>
        <linearGradient id={`cls-chair-shade-${uid}`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#BE8958" />
          <stop offset="65%" stopColor="#9E6B3E" />
          <stop offset="100%" stopColor="#7D512C" />
        </linearGradient>
        <linearGradient id={`cls-wood-podium-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#C28151" />
          <stop offset="55%" stopColor="#A6693D" />
          <stop offset="100%" stopColor="#854F2B" />
        </linearGradient>
        <linearGradient id={`cls-sunbeam-${uid}`} x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stopColor="#FFF7D4" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#FFF4CC" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFF4CC" stopOpacity="0" />
        </linearGradient>

        {/* Tactile Procedural Wood Grain Pattern */}
        <pattern id={`cls-woodgrain-${uid}`} width="28" height="10" patternUnits="userSpaceOnUse">
          <path d="M 0 2 Q 14 0.8 28 2.2" fill="none" stroke="#5E3A1E" strokeWidth="0.7" opacity="0.5" />
          <path d="M 0 6 Q 10 7.4 28 5.6" fill="none" stroke="#4D2E16" strokeWidth="0.65" opacity="0.45" />
          <path d="M 0 9 Q 18 8.2 28 9.2" fill="none" stroke="#F5D6B0" strokeWidth="0.55" opacity="0.4" />
        </pattern>

        {/* Subtle Woven Fabric Texture for Student Garments & Backpacks */}
        <pattern id={`cls-fabric-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M 0 3 L 6 3 M 3 0 L 3 6" stroke="#FFFFFF" strokeWidth="0.45" opacity="0.28" />
          <circle cx="1.5" cy="1.5" r="0.55" fill="#1C1917" opacity="0.22" />
          <circle cx="4.5" cy="4.5" r="0.55" fill="#1C1917" opacity="0.18" />
        </pattern>

        {/* Subtle Warm Plaster Wall Speckle */}
        <pattern id={`cls-plaster-${uid}`} width="36" height="36" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="9" r="0.8" fill="#8C7355" opacity="0.14" />
          <circle cx="21" cy="5" r="0.7" fill="#FFFFFF" opacity="0.2" />
          <circle cx="30" cy="19" r="0.9" fill="#8C7355" opacity="0.12" />
          <circle cx="12" cy="28" r="0.8" fill="#FFFFFF" opacity="0.18" />
          <circle cx="27" cy="31" r="0.7" fill="#8C7355" opacity="0.14" />
        </pattern>
      </defs>

      {/* Paper-Cutout Parity Shadows (paper-sm / paper-md) */}
      <ArtStyleDefs uid={`cls-${uid}`} artStyle="paper-cutout" />

      {/* Warm Room Overscan Base (or 4-Layer Parallax Sky when 3D Ceiling Opener starts at 44.0s!) */}
      {!isOpenerActive && <rect x="-40" y="-40" width="440" height="720" fill="#E3D4BA" />}
      {isOpenerActive && !isTransitionHandoff && (
        <CeilingOpenerSkyBackdrop t={t} uid={uid} />
      )}

      {/* =================================================================== */}
      {/* 1. TRUE 3D ARCHITECTURAL ENCLOSURE (Ceiling, Floor, 3 Walls)        */}
      {/* =================================================================== */}

      {/* Standard Flat Ceiling Plane (38.0–44.0s) — Replaced by True 3D 0.25m-Thick Sliding Ceiling at 44.0s! */}
      {!isOpenerActive && (
        <g>
          <polygon points={polyPts([ceilNearL, ceilNearR, ceilFarR, ceilFarL])} fill={`url(#cls-ceil-${uid})`} />

          {/* Converging Ceiling Acoustic Grid Seams */}
          {[2.0, 4.0, 6.0].map((gz) => {
            if (gz <= zNearWall + 0.1) return null;
            const pL = P(-hW, H, gz);
            const pR = P(hW, H, gz);
            return (
              <line
                key={`cg-z-${gz}`}
                x1={pL.x.toFixed(1)}
                y1={pL.y.toFixed(1)}
                x2={pR.x.toFixed(1)}
                y2={pR.y.toFixed(1)}
                stroke="#C2B295"
                strokeWidth="1"
                opacity="0.65"
              />
            );
          })}
          {[-2.0, 0, 2.0].map((gx) => {
            const pN = P(gx, H, zNearWall);
            const pF = P(gx, H, zFar);
            return (
              <line
                key={`cg-x-${gx}`}
                x1={pN.x.toFixed(1)}
                y1={pN.y.toFixed(1)}
                x2={pF.x.toFixed(1)}
                y2={pF.y.toFixed(1)}
                stroke="#C2B295"
                strokeWidth="1"
                opacity="0.6"
              />
            );
          })}

          {/* Converging Recessed Warm Ceiling Light Panels (Matches Blueprint!) */}
          <g opacity="0.94">
            {[
              { x0: -2.8, x1: -1.1, z0: 2.2, z1: 3.3 },
              { x0: 1.1, x1: 2.8, z0: 2.2, z1: 3.3 },
              { x0: -2.6, x1: -1.0, z0: 4.5, z1: 5.5 },
              { x0: 1.0, x1: 2.6, z0: 4.5, z1: 5.5 },
              { x0: -1.6, x1: 1.6, z0: 6.4, z1: 7.0 },
            ].map((lp, li) => {
              if (lp.z1 <= zNearWall + 0.1) return null;
              const z0c = Math.max(zNearWall, lp.z0);
              return (
                <polygon
                  key={li}
                  points={polyPts([
                    P(lp.x0, H - 0.01, z0c),
                    P(lp.x1, H - 0.01, z0c),
                    P(lp.x1, H - 0.01, lp.z1),
                    P(lp.x0, H - 0.01, lp.z1),
                  ])}
                  fill="#FFFDF2"
                  stroke="#D1C2A5"
                  strokeWidth="1.2"
                />
              );
            })}
          </g>
        </g>
      )}

      {/* Hardwood Perspective Floor Plane (Y = 0) */}
      <polygon points={polyPts([flFarL, flFarR, flNearR, flNearL])} fill={`url(#cls-floor-${uid})`} />

      {/* Center 1.4m Aisle Subtle Warm Sheen Highlight */}
      <polygon
        points={polyPts([
          P(-0.7, 0, zFar),
          P(0.7, 0, zFar),
          P(0.7, 0, zNearWall),
          P(-0.7, 0, zNearWall),
        ])}
        fill="#EFE0C2"
        opacity="0.22"
      />

      {/* Converging 3D Hardwood Floorboard Planks */}
      {[-3.2, -2.4, -1.6, -0.7, 0, 0.7, 1.6, 2.4, 3.2].map((fx) => {
        const pF = P(fx, 0, zFar);
        const pN = P(fx, 0, zNearWall);
        return (
          <line
            key={`fl-x-${fx}`}
            x1={pF.x.toFixed(1)}
            y1={pF.y.toFixed(1)}
            x2={pN.x.toFixed(1)}
            y2={pN.y.toFixed(1)}
            stroke="#A8845B"
            strokeWidth="0.95"
            opacity="0.34"
          />
        );
      })}
      {[1.5, 2.8, 4.1, 5.4, 6.7, 7.5].map((fz) => {
        if (fz <= zNearWall + 0.1) return null;
        const pL = P(-hW, 0, fz);
        const pR = P(hW, 0, fz);
        return (
          <line
            key={`fl-z-${fz}`}
            x1={pL.x.toFixed(1)}
            y1={pL.y.toFixed(1)}
            x2={pR.x.toFixed(1)}
            y2={pR.y.toFixed(1)}
            stroke="#A8845B"
            strokeWidth="0.9"
            opacity="0.28"
          />
        );
      })}

      {/* Left Angled Perspective Wall (X = -4.0m) with 3 Sunlit Campus Windows */}
      <polygon points={polyPts([wCeilNearL, wCeilFarL, flFarL, flNearL])} fill={`url(#cls-wall-left-${uid})`} />
      {/* Wainscoting Lower Dado Rail Along Left Wall */}
      <polygon
        points={polyPts([P(-hW, 0.85, zNearWall), P(-hW, 0.85, zFar), flFarL, flNearL])}
        fill="#D5C0A0"
        opacity="0.58"
      />
      <line
        x1={P(-hW, 0.85, zNearWall).x.toFixed(1)}
        y1={P(-hW, 0.85, zNearWall).y.toFixed(1)}
        x2={P(-hW, 0.85, zFar).x.toFixed(1)}
        y2={P(-hW, 0.85, zFar).y.toFixed(1)}
        stroke="#B59B78"
        strokeWidth="1.6"
      />
      {/* 3 Tall Sunlit Classroom Windows (Z = [1.4,2.75], [3.55,4.9], [5.7,7.05]) */}
      {CLASSROOM_ROOM.windowRangesZ.map(([z0, z1], wi) => {
        if (z1 <= zNearWall + 0.08) return null;
        const cz0 = Math.max(zNearWall, z0);
        const wTL = P(-hW, CLASSROOM_ROOM.windowTopY, cz0);
        const wTR = P(-hW, CLASSROOM_ROOM.windowTopY, z1);
        const wBR = P(-hW, CLASSROOM_ROOM.windowSillY, z1);
        const wBL = P(-hW, CLASSROOM_ROOM.windowSillY, cz0);
        const zMid = (cz0 + z1) * 0.5;
        const foliagePt = P(-hW - 0.15, 1.38, zMid);
        return (
          <g key={`win-${wi}`}>
            <polygon
              points={polyPts([wTL, wTR, wBR, wBL])}
              fill={`url(#cls-sky-${uid})`}
              stroke="#9C7A58"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Soft Campus Foliage Glimpsed Outside Window */}
            <ellipse
              cx={foliagePt.x.toFixed(1)}
              cy={foliagePt.y.toFixed(1)}
              rx={(foliagePt.pxPerMeter * 0.24).toFixed(1)}
              ry={(foliagePt.pxPerMeter * 0.26).toFixed(1)}
              fill="#8BBD7E"
              opacity="0.62"
            />
            {/* Window Mullion Crossbars */}
            <line
              x1={P(-hW, CLASSROOM_ROOM.windowTopY, zMid).x.toFixed(1)}
              y1={P(-hW, CLASSROOM_ROOM.windowTopY, zMid).y.toFixed(1)}
              x2={P(-hW, CLASSROOM_ROOM.windowSillY, zMid).x.toFixed(1)}
              y2={P(-hW, CLASSROOM_ROOM.windowSillY, zMid).y.toFixed(1)}
              stroke="#9C7A58"
              strokeWidth="1.6"
            />
            <line
              x1={P(-hW, 1.72, cz0).x.toFixed(1)}
              y1={P(-hW, 1.72, cz0).y.toFixed(1)}
              x2={P(-hW, 1.72, z1).x.toFixed(1)}
              y2={P(-hW, 1.72, z1).y.toFixed(1)}
              stroke="#9C7A58"
              strokeWidth="1.4"
            />
          </g>
        );
      })}

      {/* Right Angled Perspective Wall (X = +4.0m) with Cork Notice Board & Sliding Door */}
      <polygon points={polyPts([wCeilFarR, wCeilNearR, flNearR, flFarR])} fill={`url(#cls-wall-right-${uid})`} />
      {/* Wainscoting Lower Dado Rail Along Right Wall */}
      <polygon
        points={polyPts([P(hW, 0.85, zFar), P(hW, 0.85, zNearWall), flNearR, flFarR])}
        fill="#C2AE8E"
        opacity="0.58"
      />
      {/* Right-Wall Cork Notice Board (Z = 2.5..5.1) */}
      {CLASSROOM_ROOM.noticeZFar > zNearWall + 0.1 && (() => {
        const nz0 = Math.max(zNearWall, CLASSROOM_ROOM.noticeZNear);
        const nz1 = CLASSROOM_ROOM.noticeZFar;
        const nTL = P(hW, CLASSROOM_ROOM.noticeTopY, nz1);
        const nTR = P(hW, CLASSROOM_ROOM.noticeTopY, nz0);
        const nBR = P(hW, CLASSROOM_ROOM.noticeBottomY, nz0);
        const nBL = P(hW, CLASSROOM_ROOM.noticeBottomY, nz1);
        return (
          <g>
            <polygon
              points={polyPts([nTL, nTR, nBR, nBL])}
              fill="#BD834E"
              stroke="#7A4F2B"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* Pinned Notices on Right Corkboard */}
            {[
              { zA: 4.9, zB: 4.2, yA: 1.96, yB: 1.56, col: "#FAF7F2" },
              { zA: 4.0, zB: 3.3, yA: 1.92, yB: 1.52, col: "#F5CE6B" },
              { zA: 4.8, zB: 4.1, yA: 1.46, yB: 1.16, col: "#6DB3C2" },
              { zA: 3.9, zB: 3.1, yA: 1.42, yB: 1.14, col: "#E37964" },
            ].map((pin, pi) => {
              if (pin.zB <= zNearWall + 0.1) return null;
              return (
                <polygon
                  key={pi}
                  points={polyPts([
                    P(hW, pin.yA, pin.zA),
                    P(hW, pin.yA, Math.max(zNearWall, pin.zB)),
                    P(hW, pin.yB, Math.max(zNearWall, pin.zB)),
                    P(hW, pin.yB, pin.zA),
                  ])}
                  fill={pin.col}
                />
              );
            })}
          </g>
        );
      })()}

      {/* Right-Wall Classroom Entrance Door (Z = 6.2..7.2) Opening for Sam */}
      {(() => {
        const dNear = CLASSROOM_ROOM.doorZNear;
        const dFar = CLASSROOM_ROOM.doorZFar;
        const dTop = CLASSROOM_ROOM.doorHeight;
        const dTL = P(hW, dTop, dFar);
        const dTR = P(hW, dTop, dNear);
        const dBR = P(hW, 0, dNear);
        const dBL = P(hW, 0, dFar);
        const slideOffset = doorOpen * 0.78;
        const leafNear = dNear - slideOffset;
        const leafFar = dFar - slideOffset;
        return (
          <g>
            {/* Warm sunlit corridor reveal behind open door */}
            <polygon
              points={polyPts([dTL, dTR, dBR, dBL])}
              fill="#FFF3D1"
              opacity={(0.24 + doorOpen * 0.72).toFixed(2)}
            />
            {/* Sliding Wooden Door Panel */}
            <polygon
              points={polyPts([
                P(hW, dTop, leafFar),
                P(hW, dTop, Math.max(zNearWall, leafNear)),
                P(hW, 0, Math.max(zNearWall, leafNear)),
                P(hW, 0, leafFar),
              ])}
              fill="#BA9670"
              stroke="#7A5233"
              strokeWidth="2"
            />
            {/* Frosted Upper Door Window */}
            <polygon
              points={polyPts([
                P(hW, dTop - 0.18, leafFar - 0.14),
                P(hW, dTop - 0.18, Math.max(zNearWall, leafNear + 0.14)),
                P(hW, 1.24, Math.max(zNearWall, leafNear + 0.14)),
                P(hW, 1.24, leafFar - 0.14),
              ])}
              fill="#DAEAF5"
              opacity="0.88"
            />
            {/* Outer Door Frame */}
            <polygon
              points={polyPts([dTL, dTR, dBR, dBL])}
              fill="none"
              stroke="#7A5233"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          </g>
        );
      })()}

      {/* Front Classroom Wall (Z = 8.0m) */}
      <polygon points={polyPts([wCeilFarL, wCeilFarR, flFarR, flFarL])} fill={`url(#cls-wall-front-${uid})`} />
      <polygon points={polyPts([wCeilFarL, wCeilFarR, flFarR, flFarL])} fill={`url(#cls-plaster-${uid})`} />
      {/* Front Wall Baseboard & Wainscoting Trim */}
      <polygon
        points={polyPts([P(-hW, 0.85, zFar), P(hW, 0.85, zFar), flFarR, flFarL])}
        fill="#DECBB0"
        opacity="0.48"
      />
      <line
        x1={P(-hW, 0.85, zFar).x.toFixed(1)}
        y1={P(-hW, 0.85, zFar).y.toFixed(1)}
        x2={P(hW, 0.85, zFar).x.toFixed(1)}
        y2={P(hW, 0.85, zFar).y.toFixed(1)}
        stroke="#C4AD8D"
        strokeWidth="1.4"
      />
      {/* Soft Corner & Ceiling Ambient Occlusion Lines */}
      <line x1={wCeilFarL.x.toFixed(1)} y1={wCeilFarL.y.toFixed(1)} x2={wCeilFarR.x.toFixed(1)} y2={wCeilFarR.y.toFixed(1)} stroke="#A99478" strokeWidth="1.4" opacity="0.55" />
      <line x1={flFarL.x.toFixed(1)} y1={flFarL.y.toFixed(1)} x2={flFarR.x.toFixed(1)} y2={flFarR.y.toFixed(1)} stroke="#9E8260" strokeWidth="1.8" opacity="0.6" />
      <line x1={wCeilFarL.x.toFixed(1)} y1={wCeilFarL.y.toFixed(1)} x2={flFarL.x.toFixed(1)} y2={flFarL.y.toFixed(1)} stroke="#B59F82" strokeWidth="1.2" opacity="0.5" />
      <line x1={wCeilFarR.x.toFixed(1)} y1={wCeilFarR.y.toFixed(1)} x2={flFarR.x.toFixed(1)} y2={flFarR.y.toFixed(1)} stroke="#A38C6F" strokeWidth="1.2" opacity="0.55" />

      {/* True 3D 0.25m-Thick Sliding Acoustic Ceiling Tiles & Volumetric Light Shaft (44.0–45.0s) */}
      {isOpenerActive && !isTransitionHandoff && (
        <CeilingOpener3DStructure t={t} uid={uid} />
      )}

      {/* Soft Diagonal Warm Window Daylight Shafts Falling Across Left Desks & Floor */}
      <polygon
        points={polyPts([
          P(-hW, 2.35, 4.9),
          P(-hW, 2.35, 7.0),
          P(0.9, 0, 7.4),
          P(-1.2, 0, 3.6),
        ])}
        fill={`url(#cls-sunbeam-${uid})`}
        pointerEvents="none"
      />

      {/* =================================================================== */}
      {/* 2. CENTERED ANALOG WALL CLOCK ABOVE BOARD + WIDE CHALKBOARD         */}
      {/* =================================================================== */}

      {/* Analog Wall Clock Centered Directly Above Chalkboard (Exact Blueprint Match!) */}
      <g transform={`translate(${clockPt.x.toFixed(1)} ${clockPt.y.toFixed(1)})`}>
        <circle cx="1.2" cy="1.6" r={clockR.toFixed(1)} fill="#3B2E22" opacity="0.18" />
        <circle
          cx="0"
          cy="0"
          r={clockR.toFixed(1)}
          fill="#FAF7F2"
          stroke="#5C5570"
          strokeWidth={(clockR * 0.2).toFixed(1)}
        />
        <line
          x1="0"
          y1="0"
          x2="0"
          y2={(-clockR * 0.5).toFixed(1)}
          stroke="#22202B"
          strokeWidth="1.4"
          strokeLinecap="round"
          transform="rotate(55)"
        />
        <line
          x1="0"
          y1="0"
          x2="0"
          y2={(-clockR * 0.7).toFixed(1)}
          stroke="#D94B2B"
          strokeWidth="1.1"
          strokeLinecap="round"
          transform={`rotate(${((t * 6) % 360).toFixed(1)})`}
        />
        <circle cx="0" cy="0" r="1.3" fill="#22202B" />
      </g>

      {/* Wide Centered Chalkboard (4.2m × 1.2m) */}
      <g filter={`url(#paper-sm-cls-${uid})`}>
        {/* Outer Warm Oak Frame */}
        <rect
          x={(bTL.x - 4).toFixed(1)}
          y={(bTL.y - 4).toFixed(1)}
          width={(boardW + 8).toFixed(1)}
          height={(boardH + 8).toFixed(1)}
          rx="4"
          fill="#8A5734"
          stroke="#5E381E"
          strokeWidth="1.4"
        />
        {/* Textured Deep Slate-Green Chalkboard Surface */}
        <rect
          x={bTL.x.toFixed(1)}
          y={bTL.y.toFixed(1)}
          width={boardW.toFixed(1)}
          height={boardH.toFixed(1)}
          rx="1.5"
          fill={`url(#cls-board-${uid})`}
        />
        {/* Subtle Realistic Chalk Dust Eraser Smudges */}
        <ellipse
          cx={(boardCx - boardW * 0.16).toFixed(1)}
          cy={(boardCy - boardH * 0.08).toFixed(1)}
          rx={(boardW * 0.24).toFixed(1)}
          ry={(boardH * 0.18).toFixed(1)}
          fill="#FAF7F2"
          opacity="0.035"
        />
        <ellipse
          cx={(boardCx + boardW * 0.2).toFixed(1)}
          cy={(boardCy + boardH * 0.14).toFixed(1)}
          rx={(boardW * 0.18).toFixed(1)}
          ry={(boardH * 0.15).toFixed(1)}
          fill="#FAF7F2"
          opacity="0.03"
        />
        {/* Bottom Chalk Tray + Chalk Sticks + Felt Eraser */}
        <rect
          x={(bBL.x - 6).toFixed(1)}
          y={(bBL.y + 1.5).toFixed(1)}
          width={(boardW + 12).toFixed(1)}
          height="5"
          rx="1.8"
          fill="#A66D46"
          stroke="#633D22"
          strokeWidth="1"
        />
        <rect x={(bBL.x + boardW * 0.16).toFixed(1)} y={(bBL.y - 0.8).toFixed(1)} width="11" height="2.6" rx="1" fill="#FAF7F2" />
        <rect x={(bBL.x + boardW * 0.24).toFixed(1)} y={(bBL.y - 0.8).toFixed(1)} width="9" height="2.6" rx="1" fill={SHOWCASE_PALETTE.gold} />
        <rect x={(bBL.x + boardW * 0.72).toFixed(1)} y={(bBL.y - 2.6).toFixed(1)} width="14" height="4.5" rx="1" fill="#475569" />

        {/* Chalk Artwork Scaled Cleanly Inside the Live Projected Chalkboard */}
        <g
          transform={`translate(${boardCx.toFixed(1)} ${boardCy.toFixed(1)}) scale(${(boardW / 248).toFixed(4)}) translate(-124 -42)`}
        >
          {/* Ambient Solar System Chalk Sketch */}
          <g opacity={(1 - diagramP * 0.72).toFixed(2)}>
            <circle cx="42" cy="30" r="8" fill="#F2C252" opacity="0.82" />
            <ellipse cx="56" cy="44" rx="28" ry="12" fill="none" stroke="#FAF7F2" strokeOpacity="0.28" strokeWidth="1.2" transform="rotate(-14 56 44)" />
            <ellipse cx="56" cy="44" rx="44" ry="19" fill="none" stroke="#FAF7F2" strokeOpacity="0.2" strokeWidth="1.1" transform="rotate(-14 56 44)" />
            <circle cx="78" cy="49" r="4" fill="#6BB6C9" opacity="0.82" />
            <circle cx="198" cy="36" r="12" fill="none" stroke="#FAF7F2" strokeOpacity="0.3" strokeWidth="1.2" />
            <circle cx="198" cy="36" r="4" fill="#E88B68" opacity="0.72" />
          </g>

          {/* Animated Visual Breakdown Diagram (DOCX -> IDEAS -> SHOW) */}
          {diagramP > 0.02 && (
            <g opacity={diagramP}>
              <text
                x="124"
                y="14"
                fill="#FAF7F2"
                fontSize="8.8"
                fontWeight="800"
                letterSpacing="1.1"
                textAnchor="middle"
                fontFamily="system-ui, sans-serif"
              >
                VISUAL BREAKDOWN
              </text>

              <rect x="14" y="24" width="56" height="36" rx="6.5" fill="#FAF7F2" fillOpacity="0.1" stroke={SHOWCASE_PALETTE.gold} strokeWidth="2" />
              <text x="42" y="40" fill={SHOWCASE_PALETTE.gold} fontSize="8" fontWeight="800" textAnchor="middle" fontFamily="system-ui, sans-serif">
                DOCX
              </text>
              <text x="42" y="51" fill="#E2E8F0" fontSize="6.4" textAnchor="middle" fontFamily="system-ui, sans-serif">
                Handout
              </text>

              <path d="M 73 42 L 91 42" stroke="#FAF7F2" strokeWidth="2" strokeLinecap="round" />
              <polygon points="90,38.5 96.5,42 90,45.5" fill="#FAF7F2" />

              <circle cx="124" cy="42" r="22" fill={SHOWCASE_PALETTE.cyan} fillOpacity="0.14" stroke={SHOWCASE_PALETTE.cyan} strokeWidth="2.2" />
              <text x="124" y="40" fill={SHOWCASE_PALETTE.cyan} fontSize="7.6" fontWeight="800" textAnchor="middle" fontFamily="system-ui, sans-serif">
                IDEAS
              </text>
              <text x="124" y="50" fill="#FAF7F2" fontSize="6.2" textAnchor="middle" fontFamily="system-ui, sans-serif">
                Connected
              </text>

              <path d="M 149 42 L 167 42" stroke="#FAF7F2" strokeWidth="2" strokeLinecap="round" />
              <polygon points="166,38.5 172.5,42 166,45.5" fill="#FAF7F2" />

              <rect x="176" y="24" width="56" height="36" rx="6.5" fill={SHOWCASE_PALETTE.coral} fillOpacity="0.18" stroke={SHOWCASE_PALETTE.coral} strokeWidth="2" />
              <text x="204" y="40" fill={SHOWCASE_PALETTE.coral} fontSize="8" fontWeight="800" textAnchor="middle" fontFamily="system-ui, sans-serif">
                SHOW
              </text>
              <text x="204" y="51" fill="#FAF7F2" fontSize="6.4" textAnchor="middle" fontFamily="system-ui, sans-serif">
                Clear Flow
              </text>

              <path d="M 28 71 Q 124 65 220 71" fill="none" stroke="#FAF7F2" strokeOpacity="0.35" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          )}
        </g>
      </g>

      {/* Chalk Impact Sparkle Burst */}
      {burstP > 0 && burstP < 1 && (
        <g opacity={1 - burstP}>
          <circle
            cx={boardCx.toFixed(1)}
            cy={boardCy.toFixed(1)}
            r={(8 + burstP * 48).toFixed(1)}
            fill="none"
            stroke={SHOWCASE_PALETTE.gold}
            strokeWidth="2.2"
          />
          {Array.from({ length: 8 }, (_, idx) => {
            const a = (idx / 8) * Math.PI * 2;
            const dist = 10 + burstP * 42;
            return (
              <circle
                key={idx}
                cx={(boardCx + Math.cos(a) * dist).toFixed(1)}
                cy={(boardCy + Math.sin(a) * dist).toFixed(1)}
                r="2.2"
                fill={idx % 2 === 0 ? SHOWCASE_PALETTE.gold : SHOWCASE_PALETTE.cyan}
              />
            );
          })}
        </g>
      )}

      {/* =================================================================== */}
      {/* 3. LOCKED FRONT STAGE: MAYA, LEO, CENTERED PODIUM, SAM, AND KURO    */}
      {/* =================================================================== */}

      {/* Maya, Leo, and Sam (Grounded through 47.6s -> lifting smoothly 47.6–48.0s; foreshortened rising view takes over at 48.0s!) */}
      {!isTransitionHandoff && (
        <g>
          {/* Maya Standing Left of Centered Podium (X = -0.78, Z = 6.95) — Smooth Gesture Crossfade! */}
          <ArticulatedCharacter
            actorKey="maya"
            x={mayaPt.x}
            y={mayaPt.y}
            scale={hostScale}
            t={t}
            action="stand_idle"
            blendFromAction="point_explain"
            actionBlend={hostGestureBlend}
            view="front"
            phase={0.3}
            styleMode="editorial"
            isSpeaking={activeSpeaker === "Maya" || (voiceEnergies ? voiceEnergies.maya >= 0.08 : false)}
            voiceEnergy={voiceEnergies?.maya}
            happyOverride={samWalkP > 0.45 && cam.ceilingCueP < 0.35}
          />

          {/* Leo Standing Right of Centered Podium (X = +0.76, Z = 6.95) — Smooth Gesture Crossfade, Zero Facing Snap! */}
          <ArticulatedCharacter
            actorKey="leo"
            x={leoPt.x}
            y={leoPt.y}
            scale={hostScale}
            t={t}
            action="stand_idle"
            blendFromAction="point_explain"
            actionBlend={hostGestureBlend}
            view="front"
            phase={1.8}
            facing={1}
            styleMode="editorial"
            isSpeaking={activeSpeaker === "Leo" || (voiceEnergies ? voiceEnergies.leo >= 0.08 : false)}
            voiceEnergy={voiceEnergies?.leo}
            happyOverride={samWalkP > 0.45 && cam.ceilingCueP < 0.35}
          />

          {/* Sam Entering Smoothly From Right Door Into Open Floor Beside Leo */}
          {t >= 44.4 && (
            <ArticulatedCharacter
              actorKey="sam"
              x={samPt.x}
              y={samPt.y}
              scale={samScale}
              t={t}
              action="enter_wave"
              view={samWalkP >= 0.92 ? "front" : samWalkP >= 0.78 ? "threeQuarter" : "side"}
              localP={samActionP}
              phase={0.9}
              facing={-1}
              styleMode="editorial"
              isSpeaking={activeSpeaker === "Sam" || (voiceEnergies ? voiceEnergies.sam >= 0.08 : false)}
              voiceEnergy={voiceEnergies?.sam}
              happyOverride={cam.ceilingCueP < 0.4}
            />
          )}

          {/* Subtle Welcome Sparkles Around Sam */}
          {samWalkP > 0.4 && samWalkP < 0.99 && (
            <g opacity={Math.sin(samWalkP * Math.PI)}>
              <circle cx={(samPt.x - 18).toFixed(1)} cy={(samPt.y - 102 * samScale).toFixed(1)} r="3" fill={SHOWCASE_PALETTE.gold} />
              <circle cx={(samPt.x + 16).toFixed(1)} cy={(samPt.y - 90 * samScale).toFixed(1)} r="2.4" fill={SHOWCASE_PALETTE.cyan} />
              <circle cx={(samPt.x - 22).toFixed(1)} cy={(samPt.y - 76 * samScale).toFixed(1)} r="2.4" fill="#5CD98E" />
            </g>
          )}
        </g>
      )}

      {/* Perched SVG Kuro (rendered behind podium crown for genuine depth when perched!) */}
      {!hideKuroActor && cam.ceilingCueP < 0.16 && (
        <ShowcaseKuroActor
          x={kuroPt.x}
          y={kuroPt.y}
          scale={kuroScale}
          t={t}
          action={clsKuro.action}
          localP={cam.ceilingCueP}
          yawDeg={clsKuro.yawDeg}
          pitchDeg={clsKuro.pitchDeg}
          expression={clsKuro.expression}
          renderStyle="plush"
        />
      )}

      {/* DEAD-CENTER ARCHITECTURAL WOODEN PODIUM (X = 0.0, Z = 6.8) */}
      <ClassroomPodium3D
        x={podiumPt.x}
        baseY={podiumPt.y}
        pxPerMeter={podiumPt.pxPerMeter}
        glowPulse={0.5 + 0.5 * Math.sin(t * 3.2)}
        uid={uid}
      />

      {/* Kuro Motion Trail & Rising SVG Kuro (clears crown cleanly during 44–45s lift-off!) */}
      {cam.ceilingCueP > 0.05 && (
        <KuroMotionTrail
          headX={kuroPt.x}
          headY={kuroPt.y + 8}
          tailX={kuroDockBasePt.x}
          tailY={kuroDockBasePt.y}
          ctrlX={lerp(kuroDockBasePt.x, kuroPt.x, 0.45)}
          ctrlY={lerp(kuroDockBasePt.y, kuroPt.y, 0.55)}
          t={t}
          maxHalfWidth={7.4}
          renderStyle="plush"
          sparkleDensity={0.85}
          intensity={cam.ceilingCueP * 0.92}
        />
      )}
      {!hideKuroActor && cam.ceilingCueP >= 0.16 && (
        <ShowcaseKuroActor
          x={kuroPt.x}
          y={kuroPt.y}
          scale={kuroScale}
          t={t}
          action={clsKuro.action}
          localP={cam.ceilingCueP}
          yawDeg={clsKuro.yawDeg}
          pitchDeg={clsKuro.pitchDeg}
          expression={clsKuro.expression}
          renderStyle="plush"
        />
      )}

      {/* =================================================================== */}
      {/* 4. 3 ROWS OF PINNED 3D DOUBLE-DESKS & 24 UNIQUE TEXTURED STUDENTS   */}
      {/*    (True Painter's Order Far->Near, 1.4m Center Aisle, ZERO Drift!) */}
      {/* =================================================================== */}
      {[2, 1, 0].map((rowIdx) => {
        const rowDesks = CLASSROOM_SEATING.desks.filter((d) => d.rowIdx === rowIdx);
        const rowStudents = CLASSROOM_SEATING.students.filter((s) => s.rowIdx === rowIdx);
        return (
          <g key={`class-row-${rowIdx}`}>
            {/* Render all 4 double-desks in this row first (farther than seated students) */}
            {rowDesks.map((desk) => (
              <ClassroomDoubleDesk3D key={desk.id} desk={desk} cam={cam} uid={uid} />
            ))}
            {/* Render all 8 unique seated students + textured chairs in this row */}
            {rowStudents.map((stu) => (
              <ClassroomSeatedStudent3D key={stu.id} stu={stu} cam={cam} t={t} uid={uid} />
            ))}
          </g>
        );
      })}

      {/* Compact DOCX Handout Flying From Pinned Left Desk -> Chalkboard */}
      {t >= 40.6 && t < 42.05 && (
        <g
          transform={`translate(${lerp(docStartPt.x, boardCx, docFlyP).toFixed(1)} ${(lerp(docStartPt.y, boardCy, docFlyP) - Math.sin(docFlyP * Math.PI) * 52).toFixed(1)}) rotate(${(docFlyP * 320 - 20).toFixed(1)}) scale(${(0.9 - docFlyP * 0.34).toFixed(3)})`}
        >
          <rect x="-12" y="-15" width="24" height="30" rx="3" fill="#FAF7F2" stroke="#2B6CB0" strokeWidth="1.6" />
          <rect x="-8.5" y="-11" width="17" height="6.5" rx="1.2" fill="#2B6CB0" />
          <text
            x="0"
            y="-6"
            fill="#FAF7F2"
            fontSize="4.6"
            fontWeight="900"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
          >
            DOCX
          </text>
          <line x1="-7.5" y1="1.5" x2="7.5" y2="1.5" stroke="#64748B" strokeWidth="1.4" />
          <line x1="-7.5" y1="6" x2="5.5" y2="6" stroke="#64748B" strokeWidth="1.4" />
          <line x1="-7.5" y1="10.5" x2="6.5" y2="10.5" stroke="#64748B" strokeWidth="1.4" />
        </g>
      )}

      {/* Subtle Floating Sunlit Dust Motes */}
      {Array.from({ length: 10 }, (_, i) => (
        <circle
          key={i}
          cx={(34 + seededRand(i * 13 + 2) * 292 + Math.sin(t * 0.7 + i) * 7).toFixed(1)}
          cy={(120 + seededRand(i * 19 + 5) * 280 - cam.ceilingCueP * 18).toFixed(1)}
          r="1.15"
          fill="#FFFDF5"
          opacity="0.3"
        />
      ))}
    </g>
  );
};
