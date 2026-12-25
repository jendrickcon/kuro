import React from "react";
import {
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";
import { solveCharacterPose } from "@/lib/showcase/character-rig";
import { ArtStyleDefs, RISO_PALETTE } from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { computeNeighborhoodKuroState } from "@/lib/showcase/kuro-showcase-director";
import type { ShowcaseSceneProps } from "./types";

interface UniquePedestrianProps {
  x: number;
  y: number;
  scale: number;
  t: number;
  facing: 1 | -1;
  groundSpeed: number;
  phase: number;
  persona: "claire_trench" | "marcus_corduroy" | "hana_cardigan";
  glanceUp?: number; // 0..1 looking up at Kuro
}

/**
 * Handcrafted, non-generic neighborhood passerby driven by our exact zero-slide
 * foot-locked IK solver (`solveCharacterPose`), with bespoke hairstyles, layered
 * twilight coats/scarves, directional streetlamp rim highlights, and candid props.
 */
const NeighborhoodPedestrian: React.FC<UniquePedestrianProps> = ({
  x,
  y,
  scale,
  t,
  facing,
  groundSpeed,
  phase,
  persona,
  glanceUp = 0,
}) => {
  const pose = solveCharacterPose({
    action: "walk_stroll",
    actorKey: "stu",
    t,
    phase,
    groundSpeed,
    actorScale: scale,
  });

  const cfg =
    persona === "claire_trench"
      ? {
          skin: "#F4C9A8",
          skinShade: "#D69E79",
          cheek: "#E9897E",
          hair: "#7A3B28",
          hairHi: "#A6563D",
          coat: "#6B8676",
          coatShade: "#4B6255",
          coatHi: "#8BA796",
          scarf: "#F3E5CE",
          pants: "#272C3D",
          pantsShade: "#1A1E2B",
          shoe: "#5E3A2B",
          sole: "#E9DFD1",
          bag: "#8F4A37",
          hat: "#D9A441",
        }
      : persona === "marcus_corduroy"
        ? {
            skin: "#A86C49",
            skinShade: "#855033",
            cheek: "#9E5842",
            hair: "#1B1618",
            hairHi: "#3A2F35",
            coat: "#B3633D",
            coatShade: "#844326",
            coatHi: "#D17E55",
            scarf: "#EFE6D5",
            pants: "#2F3D52",
            pantsShade: "#1F2938",
            shoe: "#24262E",
            sole: "#F0ECE4",
            bag: "#3B4B59",
            hat: "#384B66",
          }
        : {
            skin: "#F7D3B5",
            skinShade: "#DCAB89",
            cheek: "#F28F94",
            hair: "#241F2D",
            hairHi: "#443B54",
            coat: "#8A4B63",
            coatShade: "#633245",
            coatHi: "#AB647F",
            scarf: "#F6EFE4",
            pants: "#262D40",
            pantsShade: "#181D2B",
            shoe: "#E8E2D5",
            sole: "#3F3D45",
            bag: "#E6C574",
            hat: "#E6B450",
          };

  const hipAnchorX = pose.hipX;
  const hipAnchorY = -44 + pose.hipY;
  const upperLegLen = 22;
  const lowerLegLen = 22;
  const upperArmLen = 14.5;
  const lowerArmLen = 13.5;

  const renderJointLeg = (
    joint: { upperDeg: number; lowerDeg: number; footDeg?: number },
    isBack: boolean
  ) => {
    const legCol = isBack ? cfg.pantsShade : cfg.pants;
    const shoeCol = isBack ? "#20222A" : cfg.shoe;
    return (
      <g transform={`translate(${hipAnchorX.toFixed(1)} ${hipAnchorY.toFixed(1)}) rotate(${joint.upperDeg.toFixed(1)})`}>
        <line
          x1="0"
          y1="0"
          x2="0"
          y2={upperLegLen}
          stroke={legCol}
          strokeWidth="8.2"
          strokeLinecap="round"
        />
        <g transform={`translate(0 ${upperLegLen}) rotate(${joint.lowerDeg.toFixed(1)})`}>
          <line
            x1="0"
            y1="0"
            x2="0"
            y2={lowerLegLen - 3.5}
            stroke={legCol}
            strokeWidth="7.8"
            strokeLinecap="round"
          />
          <g transform={`translate(0 ${(lowerLegLen - 3.5).toFixed(1)}) rotate(${(joint.footDeg ?? 0).toFixed(1)})`}>
            <path
              d="M -5.2 -1.8 L 9.5 -1.4 Q 13 0.5 11.8 4.2 L -5.8 4.2 Z"
              fill={shoeCol}
            />
            <rect x="-5.8" y="3" width="17.6" height="2.2" rx="1" fill={cfg.sole} />
          </g>
        </g>
      </g>
    );
  };

  const renderJointArm = (
    joint: { upperDeg: number; lowerDeg: number },
    isBack: boolean,
    holdProp?: "coffee" | "tote" | "none"
  ) => (
    <g
      transform={`translate(${(hipAnchorX + (isBack ? -1.5 : 1.5)).toFixed(1)} ${(hipAnchorY - 28).toFixed(1)}) rotate(${(pose.torsoDeg + joint.upperDeg).toFixed(1)})`}
    >
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={upperArmLen}
        stroke={isBack ? cfg.coatShade : cfg.coat}
        strokeWidth="6.8"
        strokeLinecap="round"
      />
      <g transform={`translate(0 ${upperArmLen}) rotate(${joint.lowerDeg.toFixed(1)})`}>
        <line
          x1="0"
          y1="0"
          x2="0"
          y2={lowerArmLen}
          stroke={isBack ? cfg.coatShade : cfg.coat}
          strokeWidth="6.2"
          strokeLinecap="round"
        />
        <circle
          cx="0"
          cy={lowerArmLen}
          r="3.5"
          fill={isBack ? cfg.skinShade : cfg.skin}
        />
        {holdProp === "coffee" && (
          <g
            transform={`translate(3.2 ${(lowerArmLen - 1.5).toFixed(1)}) rotate(${(-(pose.torsoDeg + joint.upperDeg + joint.lowerDeg)).toFixed(1)})`}
          >
            <polygon points="-3.6,-6.5 3.6,-6.5 2.7,5 -2.7,5" fill="#F7F1E6" />
            <rect x="-3.4" y="-2.2" width="6.8" height="4.2" fill="#B87648" />
            <rect x="-4.2" y="-8.2" width="8.4" height="2.2" rx="0.8" fill="#2A272B" />
            <path
              d={`M -1 -10 Q ${(Math.sin(t * 4) * 2).toFixed(1)} -14 1 -18`}
              fill="none"
              stroke="#FFF4DC"
              strokeWidth="1.1"
              opacity="0.6"
            />
          </g>
        )}
        {holdProp === "tote" && (
          <g
            transform={`translate(0 ${(lowerArmLen + 1).toFixed(1)}) rotate(${(-(pose.torsoDeg + joint.upperDeg + joint.lowerDeg)).toFixed(1)})`}
          >
            <path
              d="M -4 0 Q 0 8 4 0"
              fill="none"
              stroke="#A8823A"
              strokeWidth="1.6"
            />
            <rect
              x="-7"
              y="6"
              width="14.5"
              height="16"
              rx="2.4"
              fill={cfg.bag}
              stroke="#8F6A29"
              strokeWidth="1"
            />
            <rect
              x="-4.5"
              y="1.5"
              width="4.2"
              height="7"
              rx="1"
              fill="#FAF7F2"
              transform="rotate(-12 -2 5)"
            />
          </g>
        )}
      </g>
    </g>
  );

  // Subtle shoulder sway & candid head nod/glance up
  const headPitch = -glanceUp * 14 + pose.headDeg * 0.55;
  const hairBounce = Math.sin(t * 7.2 + phase) * 1.4 + pose.scarfLagDeg * 0.25;

  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(facing * scale).toFixed(3)} ${scale.toFixed(3)})`}>
      {/* Soft Grounded Sidewalk Contact Shadow */}
      <ellipse cx="0" cy="1.8" rx="16.5" ry="3.6" fill="#171929" opacity="0.34" />

      {/* Back Arm */}
      {renderJointArm(pose.leftArm, true, "none")}

      {/* Back Leg */}
      {renderJointLeg(pose.leftLeg, true)}

      {/* Front Leg */}
      {renderJointLeg(pose.rightLeg, false)}

      {/* Sculpted Layered Coat / Cardigan Torso with Twilight Rim Lighting */}
      <g transform={`translate(${hipAnchorX.toFixed(1)} ${hipAnchorY.toFixed(1)}) rotate(${pose.torsoDeg.toFixed(1)})`}>
        {persona === "claire_trench" ? (
          <g>
            {/* Flowing Mid-Thigh Trench Coat */}
            <path
              d="M -10 -31 Q 0 -35 9 -30 L 13 6 Q 1 9 -13 6 Z"
              fill={cfg.coat}
            />
            <path d="M -10 -31 L -4 -31 L -7 6 L -13 6 Z" fill={cfg.coatShade} opacity="0.7" />
            <path d="M 3 -31 L 9 -20 L 4 -18 Z" fill={cfg.coatHi} />
            <rect x="-11" y="-12" width="22" height="3.2" rx="1" fill={cfg.coatShade} />
            <rect x="2" y="-12.5" width="3.5" height="4.2" rx="0.8" fill="#D9A441" />
            <line x1="-6" y1="-31" x2="8" y2="-4" stroke={cfg.bag} strokeWidth="2.4" />
            <rect x="-14" y="-8" width="11" height="10" rx="2.5" fill={cfg.bag} />
            {/* Cozy Knit Scarf Draped Around Neck */}
            <path
              d="M -8 -33 Q 2 -27 10 -32 L 9 -25 Q 1 -22 -7 -26 Z"
              fill={cfg.scarf}
            />
            <path
              d={`M -6 -27 L ${(-11 + hairBounce * 0.5).toFixed(1)} -16 L ${(-5 + hairBounce * 0.4).toFixed(1)} -15 L -2 -26 Z`}
              fill="#E5D3B8"
            />
          </g>
        ) : persona === "marcus_corduroy" ? (
          <g>
            {/* Cream Turtleneck Under Open Corduroy Jacket */}
            <rect x="-8" y="-32" width="17" height="31" rx="5" fill={cfg.scarf} />
            {/* Corduroy Jacket with Textured Vertical Ribs */}
            <path
              d="M -11 -32 Q -3 -35 5 -32 L 6 1 L -12 1 Z"
              fill={cfg.coat}
            />
            <path d="M 4 -32 L 10 -30 L 10 1 L 4 1 Z" fill={cfg.coatHi} opacity="0.92" />
            {[-8, -5, -2].map((rx) => (
              <line
                key={rx}
                x1={rx}
                y1="-30"
                x2={rx}
                y2="0"
                stroke={cfg.coatShade}
                strokeWidth="0.9"
                opacity="0.5"
              />
            ))}
            <line x1="-7" y1="-32" x2="7" y2="-2" stroke="#222C38" strokeWidth="2.6" />
            <rect x="-15" y="-9" width="13" height="11" rx="2.2" fill={cfg.bag} />
            <rect x="-15" y="-9" width="13" height="4.5" rx="1.5" fill="#4C5E70" />
          </g>
        ) : (
          <g>
            {/* Collared Cream Blouse Under Oversized Plum Cardigan */}
            <path d="M -9 -31 Q 0 -34 9 -30 L 10 3 L -11 3 Z" fill={cfg.coat} />
            <path d="M 2 -31 L 9 -29 L 9 3 L 2 3 Z" fill={cfg.coatHi} opacity="0.55" />
            <polygon points="-2,-32 6,-31 4,-24 -1,-26" fill={cfg.scarf} />
            <circle cx="5.5" cy="-19" r="1.1" fill="#F2DC9B" />
            <circle cx="5.5" cy="-12" r="1.1" fill="#F2DC9B" />
            <circle cx="5.5" cy="-5" r="1.1" fill="#F2DC9B" />
            <rect x="-3" y="-9" width="8" height="7" rx="1.6" fill={cfg.coatShade} opacity="0.5" />
          </g>
        )}

        {/* Warm Twilight Streetlamp Rim Accent on Front Edge of Coat */}
        <line
          x1="9.5"
          y1="-28"
          x2="10.2"
          y2="-2"
          stroke="#FFE4A0"
          strokeWidth="1.2"
          opacity="0.38"
        />

        {/* Neck & Bespoke Expressive Side-3/4 Head */}
        <rect x="-3" y="-39" width="6.2" height="8" rx="2.5" fill={cfg.skinShade} />
        <g transform={`translate(0 -46) rotate(${headPitch.toFixed(1)})`}>
          {persona === "claire_trench" && (
            <path
              d={`M -13 -3 Q -15 8 ${(-10 + hairBounce * 0.4).toFixed(1)} 13 Q -2 12 2 6 Z`}
              fill={cfg.hair}
            />
          )}
          {persona === "hana_cardigan" && (
            <g>
              <circle cx="-8.5" cy="-13" r="6.5" fill={cfg.hair} />
              <circle cx="-11" cy="-11" r="4.2" fill={cfg.hairHi} opacity="0.7" />
              <rect
                x="-6"
                y="-11.5"
                width="5"
                height="2"
                rx="1"
                fill={cfg.hat}
                transform="rotate(-24 -4 -10)"
              />
            </g>
          )}
          {persona === "marcus_corduroy" && (
            <g>
              <circle cx="-3" cy="-9" r="9.5" fill={cfg.hair} />
              <circle cx="-10" cy="-4" r="6.8" fill={cfg.hair} />
              <circle cx="4" cy="-10" r="7.5" fill={cfg.hair} />
              <circle cx="-8" cy="-11" r="5.5" fill={cfg.hairHi} opacity="0.55" />
            </g>
          )}

          {/* Sculpted Head Profile */}
          <ellipse cx="1" cy="0" rx="10.2" ry="11.2" fill={cfg.skin} />
          <path d="M 10.2 -1.2 L 12.2 1.2 L 10.2 2.4" fill={cfg.skin} />
          <ellipse cx="5.2" cy="3.8" rx="2.7" ry="1.6" fill={cfg.cheek} opacity="0.52" />
          <circle cx="6.2" cy="-1.2" r="1.55" fill="#181A24" />
          <circle cx="6.8" cy="-1.8" r="0.5" fill="#FFFFFF" />
          <path
            d="M 5.6 5.2 Q 8.2 6.8 10.2 5.0"
            fill="none"
            stroke="#59352A"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {persona === "claire_trench" && (
            <g>
              <path
                d="M -10 -4 Q -4 -14 9 -9 Q 11 -3 6 -3 Q 1 -7 -5 -2 Z"
                fill={cfg.hair}
              />
              <path
                d="M -14 -8 Q -6 -19 9 -13 Q 11 -9 6 -8 Q -4 -9 -13 -6 Z"
                fill={cfg.hat}
              />
              <circle cx="-2" cy="-16.2" r="1.6" fill="#B58328" />
            </g>
          )}
          {persona === "marcus_corduroy" && (
            <g>
              <path
                d="M -5 -13 Q 1 -16 4 -11"
                fill="none"
                stroke="#2C3545"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <rect x="-3.5" y="-3.5" width="5.5" height="8.5" rx="2.6" fill="#2A3342" />
              <rect x="-2.2" y="-1.8" width="2.2" height="5" rx="1" fill="#F2B84B" />
            </g>
          )}
          {persona === "hana_cardigan" && (
            <g>
              <path
                d="M -10 -2 Q -7 -13 8 -10 Q 11 -5 7 -3 Q 2 -6 -4 -2 L -7 4 Q -11 2 -10 -2 Z"
                fill={cfg.hair}
              />
              <path
                d="M -4 -9 Q 2 -10 7 -7"
                fill="none"
                stroke={cfg.hairHi}
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.65"
              />
            </g>
          )}

          {persona !== "marcus_corduroy" && (
            <circle cx="-2.2" cy="1.2" r="2.6" fill={cfg.skin} />
          )}
        </g>
      </g>

      {/* Front Arm with Natural Prop (Coffee Cup / Tote / Free Swing) */}
      {renderJointArm(
        pose.rightArm,
        false,
        persona === "claire_trench"
          ? "coffee"
          : persona === "hana_cardigan"
            ? "tote"
            : "none"
      )}
    </g>
  );
};

/**
 * Overhauled Risograph Twilight Neighborhood Street (c1: 32–38s).
 * - Wide, distinct, architecturally layered 2-story homes (Victorian 3D Bay Townhouse,
 *   Tudor Half-Timber Craftsman, Coastal Gambrel Clapboard, Urban Brick Brownstone) with
 *   roof shingles, deep eave shadows, glowing furnished interiors, ivy trellises, and trees.
 * - Realistic compressed foreshortened sidewalk (y=510..568) + granite curb + wet-sheen twilight road.
 * - 5 candid, completely distinct neighborhood walkers including opposite-direction passersby!
 */
export const NeighborhoodScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
}) => {
  const localT = clamp(t - 34.0, 0, 6.5);
  const cameraPanSpeed = 28; // calm evening tracking pan
  const sidewalkScroll = localT * cameraPanSpeed;
  const houseScroll = localT * 13;
  const lampScroll = localT * 24;

  // Shared walkers + Kuro hop path & smooth velocity-derived 3D yaw (0.00px locked to 3D Kuro!)
  const {
    walkers,
    hopSchedule,
    fromW,
    hopCycle,
    segFrac,
    hopArc,
    crownY,
    kuroX,
    kuroY,
    kuroScale,
    yawDeg: kuroYawDeg,
  } = computeNeighborhoodKuroState(t);

  const scriptOpen = smoothstep(rangeProgress(t, 34.55, 35.65));
  // Slowly glide the Live Script window from upper sky down toward upper-center for a balanced composition!
  const scriptCenterY = lerp(104, 188, smoothstep(rangeProgress(t, 35.15, 40.2)));
  const collectedCount = hopSchedule.filter((h) => t >= h.impactT + 0.36).length;

  // =========================================================================
  // 4 WIDE, ARCHITECTURALLY DISTINCT 2-STORY TWILIGHT HOMES (820px TILE!)
  // =========================================================================
  const TILE_W = 820;

  const renderUniqueNeighborhoodBlock = (tileOffset: number) => (
    <g key={tileOffset} transform={`translate(${tileOffset} 0)`}>
      {/* Background Twilight Trees & Dusk Cedar Alley Fences Behind & Between Houses */}
      <g fill="#222C42" opacity="0.9">
        <circle cx="198" cy="252" r="36" />
        <circle cx="222" cy="268" r="30" />
        <circle cx="408" cy="240" r="42" />
        <circle cx="430" cy="262" r="32" />
        <circle cx="618" cy="248" r="38" />
        <circle cx="812" cy="256" r="36" />
      </g>
      {/* Subtle Cedar Backyard Fences Filling Alley Gaps Between Homes (Zero Black Voids!) */}
      {[194, 400, 608, 808].map((ax) => (
        <g key={ax}>
          <rect x={ax} y="378" width="22" height="102" fill="#3B3A4E" />
          <line x1={ax + 7} y1="378" x2={ax + 7} y2="480" stroke="#29283B" strokeWidth="1.2" />
          <line x1={ax + 15} y1="378" x2={ax + 15} y2="480" stroke="#29283B" strokeWidth="1.2" />
          <circle cx={ax + 11} cy="374" r="14" fill="#2B443B" />
        </g>
      ))}

      {/* ------------------------------------------------------------------- */}
      {/* HOUSE 1 (x=0, w=202): Terracotta Victorian 3D Bay-Window Townhouse  */}
      {/* ------------------------------------------------------------------- */}
      <g transform="translate(0 0)">
        {/* Tall Brick Chimney with Twin Clay Pots */}
        <rect x="26" y="168" width="22" height="68" fill="#6F3332" />
        <rect x="23" y="165" width="28" height="6" fill="#8E4743" />
        <rect x="28" y="157" width="6" height="8" rx="1" fill="#A65E4E" />
        <rect x="38" y="157" width="6" height="8" rx="1" fill="#A65E4E" />

        {/* Steep Slate Pitched Roof Behind Gable */}
        <polygon points="-4,242 101,158 206,242" fill="#2A3046" />
        {/* Roof Slate Shingle Rows */}
        {[182, 198, 214, 230].map((ry) => {
          const frac = (ry - 158) / 84;
          const hw = frac * 102;
          return (
            <line
              key={ry}
              x1={(101 - hw).toFixed(1)}
              y1={ry}
              x2={(101 + hw).toFixed(1)}
              y2={ry}
              stroke="#3C4461"
              strokeWidth="1.4"
              opacity="0.6"
            />
          );
        })}

        {/* Main Terracotta Brick Body + Side Depth Wall */}
        <rect x="6" y="242" width="190" height="236" fill="#A44D44" />
        {/* Shaded Right Architectural Return for 3D Massing */}
        <rect x="184" y="242" width="12" height="236" fill="#78342F" />
        {/* Subtle Horizontal Masonry Brick Courses */}
        {[258, 272, 286, 300, 314, 328, 342, 356].map((by) => (
          <line
            key={by}
            x1="6"
            y1={by}
            x2="184"
            y2={by}
            stroke="#833A34"
            strokeWidth="1"
            opacity="0.42"
          />
        ))}
        <rect x="6" y="242" width="190" height="236" fill={`url(#riso-dots-riso-hood-${uid})`} opacity="0.22" />

        {/* Gable Front Triangle + Cream Scalloped Bargeboard */}
        <polygon points="10,242 101,168 192,242" fill="#9E4840" />
        <polyline
          points="0,244 101,160 202,244"
          fill="none"
          stroke="#F2EAE0"
          strokeWidth="4.8"
          strokeLinejoin="round"
        />
        <rect x="3" y="240" width="196" height="7" fill="#EAE0D4" />
        {/* Deep Cast Shadow Below Roof Eave */}
        <rect x="6" y="247" width="190" height="10" fill="#3B1D24" opacity="0.34" />

        {/* Arched Victorian Attic Window */}
        <path
          d="M 88 232 L 88 208 A 13 13 0 0 1 114 208 L 114 232 Z"
          fill="#FFDC8A"
          stroke="#F2EAE0"
          strokeWidth="3"
        />
        <line x1="101" y1="196" x2="101" y2="232" stroke="#F2EAE0" strokeWidth="1.8" />
        <line x1="88" y1="214" x2="114" y2="214" stroke="#F2EAE0" strokeWidth="1.8" />

        {/* 2nd Floor Left Tall Double-Hung Window with Warm Interior Curtain */}
        <rect x="24" y="268" width="38" height="58" fill="#FFDC8C" stroke="#F2EAE0" strokeWidth="3.2" />
        <path d="M 25.5 270 L 40 270 Q 34 294 25.5 316 Z" fill="#C97E4B" opacity="0.58" />
        <line x1="24" y1="296" x2="62" y2="296" stroke="#F2EAE0" strokeWidth="2.2" />
        <rect x="20" y="326" width="46" height="5.5" fill="#E3D7CA" />

        {/* 2nd Floor Projecting 3D Bay Window (Center-Right) */}
        <g>
          {/* Triangular Cast Shadow Under Projecting Bay */}
          <polygon points="82,334 176,334 166,352 92,352" fill="#3E1D21" opacity="0.44" />
          {/* Bay Roof Cap */}
          <polygon points="78,266 90,256 168,256 180,266" fill="#323850" />
          <rect x="78" y="265" width="102" height="4.5" fill="#F2EAE0" />
          {/* Left Angled Bay Facet */}
          <polygon points="82,270 98,270 98,332 82,326" fill="#E3AC59" stroke="#F2EAE0" strokeWidth="2.6" />
          {/* Center Bright Bay Window with Silhouetted Lamp Inside */}
          <rect x="98" y="270" width="60" height="62" fill="#FFE39C" stroke="#F2EAE0" strokeWidth="2.8" />
          <path d="M 118 330 L 122 314 L 134 314 L 138 330 Z" fill="#B56E3B" opacity="0.55" />
          <polygon points="122,304 134,304 138,314 118,314" fill="#FFF7D6" opacity="0.88" />
          <line x1="128" y1="270" x2="128" y2="332" stroke="#F2EAE0" strokeWidth="2" />
          <line x1="98" y1="300" x2="158" y2="300" stroke="#F2EAE0" strokeWidth="2" />
          {/* Right Shaded Angled Bay Facet */}
          <polygon points="158,270 174,270 174,326 158,332" fill="#C98F49" stroke="#F2EAE0" strokeWidth="2.6" />
          {/* Bay Base Corbel Trim */}
          <polygon points="80,326 176,326 170,336 86,336" fill="#E8DDD0" />
        </g>

        {/* Deep Recessed Front Porch Roof + Shadowed Interior */}
        <polygon points="4,366 16,348 186,348 198,366" fill="#2A3046" />
        <rect x="4" y="366" width="194" height="7" fill="#F2EAE0" />
        {/* Deep Shaded Porch Recess */}
        <rect x="14" y="373" width="172" height="102" fill="#592A2D" opacity="0.52" />

        {/* Victorian Front Door + Hanging Warm Porch Lantern */}
        <rect x="28" y="384" width="38" height="76" fill="#63362B" stroke="#F2EAE0" strokeWidth="2.8" />
        <path d="M 34 416 L 34 398 A 13 13 0 0 1 60 398 L 60 416 Z" fill="#FFE094" opacity="0.92" />
        <circle cx="59" cy="432" r="2.2" fill="#F5C963" />
        {/* Hanging Porch Lantern */}
        <line x1="80" y1="373" x2="80" y2="386" stroke="#222536" strokeWidth="1.6" />
        <circle cx="80" cy="391" r="14" fill="#FFE08C" opacity="0.28" />
        <rect x="76" y="386" width="8" height="10" rx="2" fill="#FFE8A6" stroke="#222536" strokeWidth="1.4" />

        {/* Ground Floor Warm Parlor Window */}
        <rect x="98" y="384" width="70" height="58" fill="#FFDF92" stroke="#F2EAE0" strokeWidth="3" />
        <path d="M 100 386 L 116 386 Q 112 414 100 436 Z" fill="#C97E4B" opacity="0.45" />
        <path d="M 166 386 L 150 386 Q 154 414 166 436 Z" fill="#C97E4B" opacity="0.45" />
        <line x1="133" y1="384" x2="133" y2="442" stroke="#F2EAE0" strokeWidth="2.2" />
        <line x1="98" y1="414" x2="168" y2="414" stroke="#F2EAE0" strokeWidth="2" />

        {/* Turned Cream Porch Columns & Balustrade */}
        {[12, 86, 180].map((cx) => (
          <g key={cx}>
            <rect x={cx} y="373" width="8" height="92" fill="#EFE7DC" />
            <rect x={cx + 5} y="373" width="3" height="92" fill="#D4C7B8" />
            <rect x={cx - 2} y="373" width="12" height="5" fill="#F6F0E8" />
          </g>
        ))}
        <rect x="92" y="438" width="90" height="5" fill="#EFE7DC" />
        <rect x="92" y="460" width="90" height="5" fill="#DFD3C5" />
        {Array.from({ length: 9 }, (_, bi) => (
          <rect key={bi} x={98 + bi * 9.2} y="443" width="3" height="17" fill="#EFE7DC" />
        ))}
        {/* Potted Fern on Porch Step */}
        <polygon points="72,452 84,452 82,464 74,464" fill="#B55D3D" />
        <path d="M 78 452 Q 70 442 66 446 M 78 452 Q 78 438 80 440 M 78 452 Q 86 442 89 447" stroke="#4D7856" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* Stone Stoop Steps */}
        <rect x="22" y="460" width="52" height="6" fill="#D5C8BD" />
        <rect x="20" y="466" width="56" height="6" fill="#BEB0A4" />
        <rect x="18" y="472" width="60" height="6" fill="#A6988C" />
      </g>

      {/* ------------------------------------------------------------------- */}
      {/* HOUSE 2 (x=210, w=194): Honey-Ochre Tudor / Craftsman Cottage       */}
      {/* ------------------------------------------------------------------- */}
      <g transform="translate(210 0)">
        {/* Stone Chimney on Right Side */}
        <rect x="156" y="176" width="24" height="72" fill="#78757E" />
        <rect x="152" y="172" width="32" height="6" fill="#9B97A1" />

        {/* Clipped-Gable (Jerkinhead) Warm Charcoal Roof */}
        <polygon points="-6,256 32,188 162,188 200,256" fill="#323548" />
        {/* Half-Timbered Cream Stucco Upper Gable */}
        <polygon points="12,256 54,196 140,196 182,256" fill="#E8DBC5" />
        {/* Exposed Dark Oak Tudor Timbers */}
        <line x1="54" y1="196" x2="54" y2="256" stroke="#4E3529" strokeWidth="4.2" />
        <line x1="140" y1="196" x2="140" y2="256" stroke="#4E3529" strokeWidth="4.2" />
        <line x1="18" y1="242" x2="176" y2="242" stroke="#4E3529" strokeWidth="3.6" />
        <line x1="54" y1="242" x2="32" y2="226" stroke="#4E3529" strokeWidth="3.2" />
        <line x1="140" y1="242" x2="162" y2="226" stroke="#4E3529" strokeWidth="3.2" />
        <polyline
          points="-4,256 34,190 160,190 198,256"
          fill="none"
          stroke="#593C2E"
          strokeWidth="5"
          strokeLinejoin="round"
        />

        {/* Arched Palladian Triple Attic Window */}
        <rect x="64" y="218" width="16" height="22" fill="#3E4C66" stroke="#593C2E" strokeWidth="2.2" />
        <path d="M 83 240 L 83 214 A 14 14 0 0 1 111 214 L 111 240 Z" fill="#FFE094" stroke="#593C2E" strokeWidth="2.4" />
        <rect x="114" y="218" width="16" height="22" fill="#3E4C66" stroke="#593C2E" strokeWidth="2.2" />

        {/* Warm Honey-Ochre Main House Facade */}
        <rect x="6" y="256" width="182" height="222" fill="#C99645" />
        <rect x="176" y="256" width="12" height="222" fill="#9B702D" />
        <rect x="6" y="256" width="182" height="11" fill="#4E3529" opacity="0.28" />
        <rect x="6" y="256" width="182" height="222" fill={`url(#riso-dots-riso-hood-${uid})`} opacity="0.2" />

        {/* 2nd Floor Wide Craftsman Windows + Flower Box */}
        <rect x="22" y="278" width="54" height="52" fill="#FFE296" stroke="#F4ECE0" strokeWidth="3" />
        <line x1="49" y1="278" x2="49" y2="330" stroke="#F4ECE0" strokeWidth="2.4" />
        <line x1="22" y1="302" x2="76" y2="302" stroke="#F4ECE0" strokeWidth="2" />
        {/* Wooden Window Flower Box */}
        <rect x="18" y="330" width="62" height="10" rx="1.5" fill="#6E4530" />
        {[26, 38, 50, 62, 72].map((fx, fi) => (
          <circle key={fi} cx={fx} cy="328" r="4.2" fill={fi % 2 === 0 ? "#4D7856" : "#E07563"} />
        ))}

        {/* Right 2nd Floor Cozy Bedroom Window (Soft Dimmed Blue-Amber) */}
        <rect x="108" y="280" width="58" height="50" fill="#495773" stroke="#F4ECE0" strokeWidth="3" />
        <rect x="112" y="284" width="24" height="42" fill="#7D8CA8" opacity="0.25" />
        <line x1="137" y1="280" x2="137" y2="330" stroke="#F4ECE0" strokeWidth="2.4" />
        <line x1="108" y1="305" x2="166" y2="305" stroke="#F4ECE0" strokeWidth="2" />

        {/* Craftsman Stone-Pillar Porch Overhang */}
        <polygon points="0,368 12,350 182,350 194,368" fill="#3B3D52" />
        <rect x="2" y="368" width="190" height="8" fill="#593C2E" />
        {/* Warm Recessed Porch Glow */}
        <rect x="14" y="376" width="166" height="98" fill="#5E3D22" opacity="0.46" />

        {/* Ground Floor Glowing Parlor Window Left */}
        <rect x="24" y="388" width="66" height="54" fill="#FFE094" stroke="#F4ECE0" strokeWidth="2.8" />
        <line x1="46" y1="388" x2="46" y2="442" stroke="#F4ECE0" strokeWidth="2" />
        <line x1="68" y1="388" x2="68" y2="442" stroke="#F4ECE0" strokeWidth="2" />
        <line x1="24" y1="414" x2="90" y2="414" stroke="#F4ECE0" strokeWidth="1.8" />

        {/* Arched Oak Front Door with Glowing Stained-Glass Fanlight */}
        <path
          d="M 110 462 L 110 402 A 22 22 0 0 1 154 402 L 154 462 Z"
          fill="#75462D"
          stroke="#F4ECE0"
          strokeWidth="3"
        />
        <path d="M 116 406 A 16 16 0 0 1 148 406 Z" fill="#FFE18C" />
        <line x1="132" y1="390" x2="132" y2="406" stroke="#75462D" strokeWidth="1.6" />
        <circle cx="145" cy="434" r="2.2" fill="#F5C963" />

        {/* Tapered Stone Craftsman Pillars */}
        {[10, 96, 168].map((px) => (
          <g key={px}>
            <rect x={px + 2} y="376" width="8" height="44" fill="#F4ECE0" />
            <polygon points={`${px},420 ${px + 12},420 ${px + 15},474 ${px - 3},474`} fill="#9C9590" />
            <rect x={px - 2} y="418" width="16" height="5" fill="#D8CEC4" />
          </g>
        ))}

        {/* Climbing Ivy Trellis Along Right Stone Pillar */}
        <g stroke="#3F6B4E" strokeWidth="2" fill="none">
          <path d="M 176 472 Q 182 440 174 410 Q 170 390 178 376" />
        </g>
        {[456, 440, 424, 408, 392].map((iy, ii) => (
          <circle key={ii} cx={175 + (ii % 2 === 0 ? 4 : -3)} cy={iy} r="4.5" fill={ii % 2 === 0 ? "#477555" : "#355C43"} />
        ))}
      </g>

      {/* ------------------------------------------------------------------- */}
      {/* HOUSE 3 (x=412, w=202): Slate-Teal Coastal Gambrel Clapboard Home   */}
      {/* ------------------------------------------------------------------- */}
      <g transform="translate(412 0)">
        {/* Curved Gambrel / Mansard Slate Roof */}
        <polygon points="0,248 22,190 180,190 202,248" fill="#2A394C" />
        <polygon points="22,190 48,166 154,166 180,190" fill="#212D3D" />
        {/* Twin Projecting Dormer Windows */}
        {[
          { dx: 34, lit: true },
          { dx: 120, lit: false },
        ].map((d, di) => (
          <g key={di} transform={`translate(${d.dx} 188)`}>
            <polygon points="-4,16 22,-4 48,16" fill="#212D3D" stroke="#DCE5EE" strokeWidth="2.5" />
            <rect x="2" y="16" width="40" height="40" fill="#355F71" />
            <rect
              x="9"
              y="22"
              width="26"
              height="28"
              fill={d.lit ? "#FFE094" : "#3E4E68"}
              stroke="#DCE5EE"
              strokeWidth="2.4"
            />
            <line x1="9" y1="36" x2="35" y2="36" stroke="#DCE5EE" strokeWidth="1.6" />
          </g>
        ))}

        {/* Main Slate-Teal Clapboard Body */}
        <rect x="4" y="248" width="194" height="230" fill="#376274" />
        <rect x="186" y="248" width="12" height="230" fill="#254654" />
        {/* Dimensional Horizontal Clapboard Siding */}
        {Array.from({ length: 14 }, (_, ci) => (
          <line
            key={ci}
            x1="4"
            y1={258 + ci * 14}
            x2="186"
            y2={258 + ci * 14}
            stroke="#274A59"
            strokeWidth="1.1"
            opacity="0.52"
          />
        ))}
        <rect x="4" y="248" width="194" height="230" fill={`url(#riso-dots-riso-hood-${uid})`} opacity="0.22" />
        <rect x="0" y="244" width="202" height="6" fill="#E3EAF2" />

        {/* 2nd Floor Shuttered Windows */}
        {[
          { wx: 28, w: 46, lit: true },
          { wx: 112, w: 54, lit: true },
        ].map((win, wi) => (
          <g key={wi}>
            {/* Decorative Cream Louvered Shutters */}
            <rect x={win.wx - 11} y="270" width="10" height="56" fill="#C9D6E2" />
            <rect x={win.wx + win.w + 1} y="270" width="10" height="56" fill="#C9D6E2" />
            <rect
              x={win.wx}
              y="270"
              width={win.w}
              height="56"
              fill="#FFDF92"
              stroke="#EBF1F7"
              strokeWidth="2.8"
            />
            {/* Hanging Pendant Lamp Silhouette inside Right Window */}
            {wi === 1 && (
              <g>
                <line x1={win.wx + 27} y1="270" x2={win.wx + 27} y2="288" stroke="#8C6738" strokeWidth="1.4" />
                <path d={`M ${win.wx + 20} 294 Q ${win.wx + 27} 284 ${win.wx + 34} 294 Z`} fill="#B5753B" opacity="0.7" />
              </g>
            )}
            <line x1={win.wx + win.w * 0.5} y1="270" x2={win.wx + win.w * 0.5} y2="326" stroke="#EBF1F7" strokeWidth="2" />
            <line x1={win.wx} y1="298" x2={win.wx + win.w} y2="298" stroke="#EBF1F7" strokeWidth="1.8" />
          </g>
        ))}

        {/* Coastal Wraparound Porch Roof & Crisp White Trim */}
        <polygon points="0,366 10,348 192,348 202,366" fill="#233040" />
        <rect x="0" y="366" width="202" height="7" fill="#EBF1F7" />
        <rect x="10" y="373" width="182" height="102" fill="#1C3542" opacity="0.52" />

        {/* Welcoming Coral-Red Coastal Front Door */}
        <rect x="26" y="384" width="38" height="78" fill="#BD4D42" stroke="#EBF1F7" strokeWidth="2.8" />
        <rect x="33" y="392" width="24" height="28" fill="#FFE39C" stroke="#EBF1F7" strokeWidth="1.6" />
        <line x1="45" y1="392" x2="45" y2="420" stroke="#EBF1F7" strokeWidth="1.4" />
        <line x1="33" y1="406" x2="57" y2="406" stroke="#EBF1F7" strokeWidth="1.4" />
        {/* Warm Brass Wall Sconce */}
        <circle cx="74" cy="404" r="10" fill="#FFE08C" opacity="0.3" />
        <circle cx="74" cy="404" r="3" fill="#FFF8DC" />

        {/* Ground Floor Glowing Coastal Parlor Window */}
        <rect x="96" y="384" width="76" height="56" fill="#FFE296" stroke="#EBF1F7" strokeWidth="2.8" />
        <line x1="121" y1="384" x2="121" y2="440" stroke="#EBF1F7" strokeWidth="2" />
        <line x1="147" y1="384" x2="147" y2="440" stroke="#EBF1F7" strokeWidth="2" />
        <line x1="96" y1="412" x2="172" y2="412" stroke="#EBF1F7" strokeWidth="1.8" />

        {/* White Porch Columns & Railings */}
        {[8, 84, 186].map((cx) => (
          <rect key={cx} x={cx} y="373" width="7.5" height="94" fill="#EBF1F7" />
        ))}
        <rect x="88" y="438" width="100" height="4.5" fill="#EBF1F7" />
        <rect x="88" y="460" width="100" height="4.5" fill="#CED8E3" />
        {Array.from({ length: 10 }, (_, bi) => (
          <rect key={bi} x={94 + bi * 9.2} y="442" width="2.8" height="18" fill="#EBF1F7" />
        ))}
        <rect x="20" y="462" width="52" height="16" fill="#C4CCD4" />
      </g>

      {/* ------------------------------------------------------------------- */}
      {/* HOUSE 4 (x=622, w=190): Deep Indigo-Plum Urban Brick Brownstone     */}
      {/* ------------------------------------------------------------------- */}
      <g transform="translate(622 0)">
        {/* Ornate Stepped Classical Cornice Parapet */}
        <rect x="0" y="186" width="190" height="14" fill="#263452" />
        <rect x="-4" y="180" width="198" height="8" fill="#DCE3EE" />
        {/* Dentil Cornice Brackets */}
        {Array.from({ length: 10 }, (_, di) => (
          <rect key={di} x={8 + di * 18} y="189" width="7" height="9" fill="#B5C1D4" />
        ))}

        {/* Main Deep Indigo-Slate Brick Body */}
        <rect x="4" y="200" width="182" height="278" fill="#36486B" />
        <rect x="174" y="200" width="12" height="278" fill="#24314A" />
        <rect x="4" y="200" width="182" height="10" fill="#171E30" opacity="0.45" />
        <rect x="4" y="200" width="182" height="278" fill={`url(#riso-dots-riso-hood-${uid})`} opacity="0.24" />

        {/* 3rd Floor Arched Stone-Lintel Windows */}
        {[24, 78, 132].map((wx, wi) => (
          <g key={wi}>
            <path
              d={`M ${wx} 266 L ${wx} 230 A 16 16 0 0 1 ${wx + 32} 230 L ${wx + 32} 266 Z`}
              fill={wi === 1 ? "#FFE094" : "#2B3854"}
              stroke="#DCE3EE"
              strokeWidth="2.5"
            />
            <rect x={wx - 3} y="266" width="38" height="4.5" fill="#C5CEDE" />
          </g>
        ))}

        {/* 2nd Floor Tall Brownstone Windows + Wrought-Iron Juliet Balcony */}
        {[24, 80, 132].map((wx, wi) => (
          <g key={wi}>
            <rect x={wx - 3} y="286" width="38" height="6" fill="#C5CEDE" />
            <rect
              x={wx}
              y="292"
              width="32"
              height="62"
              fill={wi === 2 ? "#32405E" : "#FFDF92"}
              stroke="#E6ECF5"
              strokeWidth="2.6"
            />
            <line x1={wx} y1="322" x2={wx + 32} y2="322" stroke="#E6ECF5" strokeWidth="1.8" />
          </g>
        ))}
        {/* Wrought-Iron Juliet Balcony Spanning Left & Center 2nd Floor Windows */}
        <g stroke="#181D2B" strokeWidth="2.2" fill="none">
          <rect x="18" y="334" width="102" height="22" />
          {Array.from({ length: 11 }, (_, ri) => (
            <line key={ri} x1={26 + ri * 9} y1="334" x2={26 + ri * 9} y2="356" strokeWidth="1.4" />
          ))}
        </g>

        {/* Recessed Limestone Brownstone Entrance Stoop + Double Doors */}
        <rect x="18" y="376" width="66" height="98" fill="#C2C8D4" />
        <rect x="24" y="384" width="54" height="84" fill="#52332D" />
        {/* Arched Fanlight Transom */}
        <path d="M 28 402 A 23 16 0 0 1 74 402 Z" fill="#FFE190" />
        <line x1="51" y1="404" x2="51" y2="468" stroke="#361F1B" strokeWidth="2.2" />
        {/* Warm Parlor Window Right */}
        <rect x="104" y="384" width="62" height="64" fill="#FFDF92" stroke="#DCE3EE" strokeWidth="2.8" />
        <line x1="135" y1="384" x2="135" y2="448" stroke="#DCE3EE" strokeWidth="2" />
        <line x1="104" y1="416" x2="166" y2="416" stroke="#DCE3EE" strokeWidth="1.8" />
        {/* Stone Stoop Steps + Iron Handrails */}
        <rect x="18" y="460" width="66" height="6" fill="#D5DCE6" />
        <rect x="16" y="466" width="70" height="6" fill="#BCC4D1" />
        <rect x="14" y="472" width="74" height="6" fill="#A2AAB8" />
      </g>
    </g>
  );

  return (
    <g>
      <defs>
        <linearGradient id={`hood-twilight-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E2342" />
          <stop offset="44%" stopColor="#3B416B" />
          <stop offset="82%" stopColor="#7C687E" />
          <stop offset="100%" stopColor="#B88D82" />
        </linearGradient>
        <radialGradient id={`hood-lamp-cone-${uid}`} cx="50%" cy="0%" r="100%">
          <stop offset="0%" stopColor="#FFE496" stopOpacity="0.46" />
          <stop offset="56%" stopColor="#F5B942" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#F5B942" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`hood-sidewalk-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9C9CA8" />
          <stop offset="72%" stopColor="#8C8E9B" />
          <stop offset="100%" stopColor="#7C7F8E" />
        </linearGradient>
        <linearGradient id={`hood-road-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2D3145" />
          <stop offset="100%" stopColor="#202334" />
        </linearGradient>
      </defs>

      <ArtStyleDefs uid={`riso-hood-${uid}`} artStyle="risograph" />

      {/* Deep Twilight Indigo-to-Rose Dusk Sky (Full Vertical Coverage Down to Wall Line) */}
      <rect x="-50" y="-40" width="460" height="560" fill={`url(#hood-twilight-${uid})`} />
      <rect
        x="-50"
        y="-40"
        width="460"
        height="310"
        fill={`url(#riso-dots-blue-riso-hood-${uid})`}
        opacity="0.18"
      />

      {/* Soft Layered Twilight Clouds */}
      <g opacity="0.22" fill="#8C89B0">
        <path d="M -20 116 Q 42 98 96 112 Q 138 118 172 108 L 172 134 L -20 134 Z" />
        <path d="M 218 96 Q 278 78 342 94 Q 378 102 406 92 L 406 126 L 218 126 Z" />
      </g>

      {/* Twinkling Evening Stars */}
      {Array.from({ length: 18 }, (_, i) => {
        const sx = 12 + seededRand(i * 11 + 3) * 336;
        const sy = 14 + seededRand(i * 19 + 7) * 145;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i * 1.4));
        return (
          <circle
            key={i}
            cx={sx.toFixed(1)}
            cy={sy.toFixed(1)}
            r={i % 4 === 0 ? "1.6" : "1.1"}
            fill="#FFF3D1"
            opacity={tw.toFixed(2)}
          />
        );
      })}

      {/* Warm Golden Crescent Moon */}
      <g transform="translate(314 66)">
        <circle cx="0" cy="0" r="19" fill="#FFE6A8" opacity="0.18" />
        <circle cx="0" cy="0" r="12" fill="#FFF0BD" />
        <circle cx="5" cy="-3" r="10.5" fill="#272D52" />
      </g>

      {/* Wide, Unique, Architecturally Layered 2-Story Neighborhood Homes */}
      <g transform={`translate(${(-(houseScroll % TILE_W) - 56).toFixed(1)} 0)`}>
        {[-TILE_W, 0, TILE_W].map((off) => renderUniqueNeighborhoodBlock(off))}
      </g>

      {/* Low Textured Brick Garden Wall, Varied Botanical Hedges & Wrought Iron */}
      <g transform={`translate(${(-(lampScroll % 260)).toFixed(1)} 0)`}>
        {[-260, 0, 260, 520].map((off) => (
          <g key={off} transform={`translate(${off} 0)`}>
            {/* Layered Botanical Night Foliage (Pine, Sage, Flowering Twilight Hydrangeas) */}
            <path d="M 4 478 Q 22 448 44 460 Q 64 446 84 478 Z" fill="#2E4A3E" />
            <path d="M 24 478 Q 42 456 62 464 Q 78 456 96 478 Z" fill="#3E614F" />
            <circle cx="34" cy="466" r="2.2" fill="#D5D2E8" opacity="0.72" />
            <circle cx="42" cy="462" r="2" fill="#D5D2E8" opacity="0.68" />
            <circle cx="56" cy="467" r="2.2" fill="#F0B8B0" opacity="0.7" />
            <path d="M 134 478 Q 156 446 184 460 Q 204 444 232 462 Q 246 456 258 478 Z" fill="#325042" />
            <path d="M 152 478 Q 176 458 202 466 Q 226 456 248 478 Z" fill="#466B57" />

            {/* Textured Brick Garden Wall (y=476..510) */}
            <rect x="0" y="478" width="260" height="32" fill="#945049" />
            <rect x="0" y="478" width="260" height="32" fill={`url(#riso-dots-riso-hood-${uid})`} opacity="0.22" />
            {/* Limestone Wall Coping Cap + Shadow */}
            <rect x="0" y="474" width="260" height="5.5" fill="#D2B6A8" />
            <rect x="0" y="479.5" width="260" height="3" fill="#592826" opacity="0.34" />
            {[486, 494, 502].map((by, bi) => (
              <g key={by}>
                <line x1="0" y1={by} x2="260" y2={by} stroke="#6E3530" strokeWidth="1" opacity="0.58" />
                {Array.from({ length: 13 }, (_, xi) => (
                  <line
                    key={xi}
                    x1={xi * 20 + (bi % 2) * 10}
                    y1={by - 8}
                    x2={xi * 20 + (bi % 2) * 10}
                    y2={by}
                    stroke="#6E3530"
                    strokeWidth="0.9"
                    opacity="0.4"
                  />
                ))}
              </g>
            ))}
            {/* Brick Wall Piers with Stone Caps */}
            {[10, 134].map((px) => (
              <g key={px}>
                <rect x={px} y="471" width="18" height="39" fill="#A35A52" />
                <rect x={px + 14} y="471" width="4" height="39" fill="#6F3732" opacity="0.6" />
                <rect x={px - 2.5} y="467.5" width="23" height="5.5" fill="#DFC8BC" />
              </g>
            ))}
          </g>
        ))}
      </g>

      {/* =================================================================== */}
      {/* COMPRESSED NATURAL PERSPECTIVE SIDEWALK (y=510..568) + CURB + ROAD  */}
      {/* =================================================================== */}
      <rect x="-50" y="510" width="460" height="58" fill={`url(#hood-sidewalk-${uid})`} />
      <rect
        x="-50"
        y="510"
        width="460"
        height="58"
        fill={`url(#riso-dots-coarse-riso-hood-${uid})`}
        opacity="0.14"
      />
      {/* Base-of-Wall Ambient Occlusion Shadow */}
      <rect x="-50" y="510" width="460" height="7" fill="#323344" opacity="0.28" />

      {/* Foreshortened Sidewalk Slab Seams + Subtle Fallen Autumn Leaves */}
      <g transform={`translate(${(-(sidewalkScroll % 78)).toFixed(1)} 0)`}>
        {[-78, 0, 78, 156, 234, 312, 390, 468].map((jx, ji) => (
          <g key={jx}>
            <line
              x1={jx}
              y1="510"
              x2={jx - 16}
              y2="568"
              stroke="#525568"
              strokeWidth="1.2"
              opacity="0.34"
            />
            {/* Subtle alternate slab tint for tactile stone realism */}
            {ji % 2 === 0 && (
              <polygon
                points={`${jx},510 ${jx + 78},510 ${jx + 62},568 ${jx - 16},568`}
                fill="#FFFFFF"
                opacity="0.045"
              />
            )}
            {/* Occasional tiny fallen leaf on sidewalk edge */}
            <ellipse
              cx={jx + 28}
              cy={519 + (ji % 3) * 14}
              rx="3"
              ry="1.3"
              fill={ji % 2 === 0 ? "#B86E43" : "#C99848"}
              opacity="0.65"
              transform={`rotate(${(ji * 37) % 90} ${jx + 28} ${519 + (ji % 3) * 14})`}
            />
          </g>
        ))}
      </g>

      {/* Beveled Granite Curb + Gutter Shadow + Wet-Sheen Twilight Asphalt Street */}
      <rect x="-50" y="568" width="460" height="5" fill="#B0B3C2" />
      <rect x="-50" y="573" width="460" height="5" fill="#696D7D" />
      <rect x="-50" y="578" width="460" height="4" fill="#171926" opacity="0.55" />
      <rect x="-50" y="582" width="460" height="84" fill={`url(#hood-road-${uid})`} />
      {/* Subtle Painted Twilight Street Lane Dashes */}
      <g transform={`translate(${(-(sidewalkScroll * 1.15 % 96)).toFixed(1)} 0)`} opacity="0.22">
        {[-96, 0, 96, 192, 288, 384, 480].map((dx) => (
          <rect key={dx} x={dx} y="612" width="42" height="3.2" rx="1.5" fill="#D4C7A1" />
        ))}
      </g>

      {/* Vintage Black Street Lamps with Warm Golden Light Cones & Road Reflections */}
      <g transform={`translate(${(-(lampScroll % 200)).toFixed(1)} 0)`}>
        {[-200, 0, 200, 400, 600].map((lx) => (
          <g key={lx} transform={`translate(${lx + 72} 0)`}>
            {/* Warm Golden Cone Spill Across Wall & Compressed Sidewalk */}
            <polygon
              points="-10,362 10,362 66,568 -66,568"
              fill={`url(#hood-lamp-cone-${uid})`}
            />
            <ellipse cx="0" cy="540" rx="52" ry="11" fill="#FFE292" opacity="0.16" />
            {/* Soft Warm Lamp Sheen Reflected on Twilight Street */}
            <ellipse cx="0" cy="602" rx="34" ry="8" fill="#FFE08C" opacity="0.09" />
            {/* Cast-Iron Post */}
            <rect x="-2.4" y="362" width="4.8" height="150" fill="#1A1F2E" />
            <path d="M -6.5 512 L 6.5 512 L 4 492 L -4 492 Z" fill="#161A26" />
            <rect x="-7.5" y="510" width="15" height="4" rx="1.5" fill="#2A3145" />
            {/* Ornamental Crossbar */}
            <rect x="-9" y="370" width="18" height="2.4" rx="1" fill="#1A1F2E" />
            {/* Lantern Head */}
            <polygon points="-8,348 8,348 5,363 -5,363" fill="#FFE599" />
            <polygon points="-10.5,348 0,338.5 10.5,348" fill="#161A26" />
            <circle cx="0" cy="337" r="2" fill="#161A26" />
            <line x1="0" y1="348" x2="0" y2="363" stroke="#1A1F2E" strokeWidth="1.2" />
            <circle cx="0" cy="355" r="16" fill="#FFE08C" opacity="0.28" />
          </g>
        ))}
      </g>

      {/* Detailed Live Episode Script Editor Gliding Gently Toward Center */}
      {scriptOpen > 0.02 && (
        <g
          opacity={scriptOpen}
          transform={`translate(180 ${(scriptCenterY + Math.sin(t * 2.2) * 2.0).toFixed(1)}) scale(${(0.76 + scriptOpen * 0.24).toFixed(3)})`}
        >
          <rect x="-122" y="-68" width="248" height="148" rx="12" fill={RISO_PALETTE.coral} opacity="0.34" />
          <rect
            x="-126"
            y="-72"
            width="248"
            height="148"
            rx="12"
            fill="#FAF7F2"
            stroke={RISO_PALETTE.indigo}
            strokeWidth="2.2"
          />
          <rect x="-126" y="-72" width="248" height="24" rx="10" fill={RISO_PALETTE.indigo} />
          <rect x="-126" y="-56" width="248" height="8" fill={RISO_PALETTE.indigo} />
          <circle cx="-112" cy="-60" r="3.2" fill={RISO_PALETTE.coral} />
          <circle cx="-101" cy="-60" r="3.2" fill={RISO_PALETTE.marigold} />
          <circle cx="-90" cy="-60" r="3.2" fill={RISO_PALETTE.tealMid} />
          <text
            x="-76"
            y="-56.8"
            fill={RISO_PALETTE.paperLight}
            fontSize="7.4"
            fontWeight="800"
            letterSpacing="0.5"
            fontFamily="system-ui, sans-serif"
          >
            Meet Kuro — Live Script
          </text>
          <rect x="78" y="-66.5" width="34" height="13" rx="6.5" fill={RISO_PALETTE.coral} />
          <circle cx="85" cy="-60" r="2.2" fill="#FAF7F2" />
          <text
            x="91"
            y="-57.2"
            fill="#FAF7F2"
            fontSize="6.4"
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
          >
            LIVE
          </text>

          {(() => {
            const rows = [
              {
                speaker: "Maya",
                pillCol: RISO_PALETTE.cobaltMid,
                ts: "00:04",
                fullText: "Commute notes -> intro hook",
                startT: hopSchedule[0].impactT + 0.35,
              },
              {
                speaker: "Leo",
                pillCol: RISO_PALETTE.coral,
                ts: "00:11",
                fullText: "Turn docs & PDFs into dialogue",
                startT: hopSchedule[1].impactT + 0.35,
              },
              {
                speaker: "Sam",
                pillCol: RISO_PALETTE.tealMid,
                ts: "00:18",
                fullText: "Add visual breakdown cue",
                startT: hopSchedule[2].impactT + 0.35,
              },
              {
                speaker: "Maya",
                pillCol: RISO_PALETTE.cobaltMid,
                ts: "00:25",
                fullText: "Sync captions & export show",
                startT: hopSchedule[3].impactT + 0.35,
              },
            ];

            const activeRowIdx = Math.min(rows.length - 1, Math.max(0, collectedCount - 1));
            const blinkOn = Math.floor(t * 4.5) % 2 === 0;

            return rows.map((row, idx) => {
              const rowY = -36 + idx * 22;
              const isActive = idx === activeRowIdx;
              const typedP = clamp((t - row.startT) / 0.85, 0, 1);
              const charCount = Math.max(
                idx === 0 ? 6 : 0,
                Math.floor(row.fullText.length * typedP)
              );
              const shownText = row.fullText.slice(0, charCount);
              const isVisible = idx <= activeRowIdx;

              return (
                <g key={idx} opacity={isVisible ? 1 : 0.24}>
                  {isActive && (
                    <rect
                      x="-120"
                      y={rowY - 8}
                      width="236"
                      height="19"
                      rx="5"
                      fill="#FFE8B6"
                      opacity="0.72"
                    />
                  )}
                  <text
                    x="-114"
                    y={rowY + 4}
                    fill="#6E758C"
                    fontSize="6.4"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {row.ts}
                  </text>
                  <rect x="-89" y={rowY - 5} width="29" height="12.5" rx="4" fill={row.pillCol} />
                  <text
                    x="-74.5"
                    y={rowY + 3.6}
                    fill="#FAF7F2"
                    fontSize="6.5"
                    fontWeight="800"
                    textAnchor="middle"
                    fontFamily="system-ui, sans-serif"
                  >
                    {row.speaker}
                  </text>
                  <text
                    x="-54"
                    y={rowY + 4}
                    fill={RISO_PALETTE.indigo}
                    fontSize="7.3"
                    fontWeight={isActive ? "700" : "600"}
                    fontFamily="system-ui, sans-serif"
                  >
                    {shownText}
                  </text>
                  {isActive && blinkOn && (
                    <rect
                      x={(-53 + shownText.length * 4.05).toFixed(1)}
                      y={rowY - 4.5}
                      width="1.6"
                      height="10.5"
                      fill={RISO_PALETTE.coral}
                    />
                  )}
                </g>
              );
            });
          })()}

          <line x1="-118" y1="50" x2="114" y2="50" stroke={RISO_PALETTE.indigo} strokeOpacity="0.16" strokeWidth="1.2" />
          <circle cx="-111" cy="62" r="5" fill={RISO_PALETTE.coral} />
          <polygon points="-112.5,59.5 -108,62 -112.5,64.5" fill="#FAF7F2" />
          {Array.from({ length: 24 }, (_, wi) => {
            const barH = 3.5 + Math.abs(Math.sin(t * 7.5 + wi * 0.65)) * 10;
            const played = wi < 6 + Math.floor(clamp((t - 34.6) / 5.2, 0, 1) * 18);
            return (
              <rect
                key={wi}
                x={-98 + wi * 6.8}
                y={(62 - barH * 0.5).toFixed(1)}
                width="3.2"
                height={barH.toFixed(1)}
                rx="1.6"
                fill={played ? RISO_PALETTE.cobaltMid : "#C7CDD9"}
              />
            );
          })}
          <text
            x="112"
            y="64.5"
            fill={RISO_PALETTE.indigo}
            fontSize="6.5"
            fontWeight="800"
            fontFamily="monospace"
            textAnchor="end"
          >
            {Math.min(4, Math.max(0, collectedCount))}/4 NOTES
          </text>
        </g>
      )}

      {/* Illustrated Fluttering Risograph Paper Sheets Synced 100% to Kuro's Exact Hop Impact Order! */}
      {hopSchedule.map((hop, idx) => {
        const w = walkers[hop.walkerIdx];
        if (!w || !w.label) return null;
        const launchT = hop.impactT;
        const flyP = rangeProgress(t, launchT, launchT + 1.18);
        if (flyP <= 0 || flyP >= 1) return null;
        const ep = smoothstep(flyP);
        const originY = w.y - 88 * w.scale;
        const arcDir = idx % 2 === 0 ? -1 : 1;
        const sway = Math.sin(flyP * Math.PI * 2.4 + idx * 1.1) * 9;
        const cx =
          lerp(w.x, 180 + (idx - 1.5) * 14, ep) +
          Math.sin(ep * Math.PI) * (arcDir * 34) +
          sway * (1 - ep * 0.4);
        const cy = lerp(originY, scriptCenterY + 12, ep) - Math.sin(ep * Math.PI) * 44;
        const rot = (1 - ep) * (arcDir * 18) + Math.sin(flyP * 9.5 + idx * 1.4) * 12;
        const popScale = Math.min(1, flyP * 4.5);
        const baseScale = (0.55 + popScale * 0.45) * lerp(1.04, 0.58, ep) * (0.88 + w.scale * 0.14);
        const flutterX = baseScale * (0.87 + 0.13 * Math.cos(flyP * 9.2 + idx * 1.6));
        const flutterY = baseScale * (0.94 + 0.06 * Math.sin(flyP * 9.2 + idx * 1.6));
        const billow = Math.sin(flyP * 10.5 + idx * 1.8) * 2.6;
        const fadeOut = flyP > 0.82 ? clamp(1 - (flyP - 0.82) / 0.18, 0, 1) : 1;

          const accentColor =
            w.label === "NOTES"
              ? RISO_PALETTE.marigold
              : w.label === "IDEAS"
                ? "#F2A83B"
                : w.label === "PDF"
                  ? RISO_PALETTE.coral
                  : RISO_PALETTE.cobaltMid;

          const shadowTint =
            w.label === "PDF"
              ? RISO_PALETTE.coral
              : w.label === "DOC"
                ? RISO_PALETTE.cobaltMid
                : RISO_PALETTE.marigold;

          // Curved billowing sheet outline with folded top-right dog-ear corner
          const sheetPath = `M -17 ${(-22 + billow * 0.4).toFixed(1)} Q -3 ${(-23.5 - billow).toFixed(1)} 9 ${(-22 + billow * 0.3).toFixed(1)} L 18 -13 Q ${(19 + billow * 0.5).toFixed(1)} 4 ${(17 - billow * 0.4).toFixed(1)} 21 Q 0 ${(23 + billow).toFixed(1)} -17 ${(21 - billow * 0.3).toFixed(1)} Q ${(-19 - billow * 0.5).toFixed(1)} 0 -17 ${(-22 + billow * 0.4).toFixed(1)} Z`;

          // Mid-curve control for soft breeze wake ribbon
          const wakeCtrlX = lerp(w.x, cx, 0.52) + arcDir * 16;
          const wakeCtrlY = lerp(originY, cy, 0.46) + 18;
          const wakeAlpha = (1 - ep * 0.85) * fadeOut;

          return (
            <g key={`note-${w.id}`} opacity={fadeOut.toFixed(3)}>
              {/* Soft golden idea-pop halo at walker's head on launch */}
              {flyP < 0.38 && (
                <circle
                  cx={w.x.toFixed(1)}
                  cy={originY.toFixed(1)}
                  r={(7 + flyP * 38).toFixed(1)}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth={(2.2 * (1 - flyP / 0.38)).toFixed(2)}
                  opacity={(0.65 * (1 - flyP / 0.38)).toFixed(3)}
                />
              )}

              {/* Graceful curved breeze wake ribbon + floating sparkles */}
              <path
                d={`M ${w.x.toFixed(1)} ${originY.toFixed(1)} Q ${wakeCtrlX.toFixed(1)} ${wakeCtrlY.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`}
                fill="none"
                stroke="#FFF0C4"
                strokeWidth="4.2"
                strokeLinecap="round"
                opacity={(wakeAlpha * 0.24).toFixed(3)}
              />
              <path
                d={`M ${w.x.toFixed(1)} ${originY.toFixed(1)} Q ${wakeCtrlX.toFixed(1)} ${wakeCtrlY.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`}
                fill="none"
                stroke={accentColor}
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity={(wakeAlpha * 0.58).toFixed(3)}
              />
              {[0.32, 0.62, 0.84].map((sp, si) => {
                const inv = 1 - sp;
                const sx = inv * inv * w.x + 2 * inv * sp * wakeCtrlX + sp * sp * cx + (si - 1) * 3.5;
                const sy = inv * inv * originY + 2 * inv * sp * wakeCtrlY + sp * sp * cy + (si % 2 === 0 ? -3 : 3);
                const sr = (1.6 + sp * 1.4) * (0.7 + 0.3 * Math.sin(t * 9 + si * 2 + idx));
                return (
                  <path
                    key={si}
                    d={`M ${sx.toFixed(1)} ${(sy - sr * 1.5).toFixed(1)} L ${(sx + sr * 0.9).toFixed(1)} ${sy.toFixed(1)} L ${sx.toFixed(1)} ${(sy + sr * 1.5).toFixed(1)} L ${(sx - sr * 0.9).toFixed(1)} ${sy.toFixed(1)} Z`}
                    fill={si === 1 ? "#FFF7DB" : accentColor}
                    opacity={(wakeAlpha * 0.85).toFixed(3)}
                  />
                );
              })}

              {/* Fluttering Billowing Paper Sheet */}
              <g
                transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${flutterX.toFixed(3)} ${flutterY.toFixed(3)})`}
              >
                {/* Soft warm luminous lift halo behind sheet */}
                <ellipse cx="0" cy="0" rx="25" ry="29" fill="#FFF2C6" opacity="0.16" />
                {/* Soft misregistered Risograph paper drop shadow */}
                <g transform="translate(2.8 3.2)" opacity="0.28">
                  <path d={sheetPath} fill={shadowTint} />
                </g>

                {/* Main tactile cream paper sheet */}
                <path
                  d={sheetPath}
                  fill="#FFFBF2"
                  stroke={RISO_PALETTE.indigo}
                  strokeWidth="1.55"
                  strokeLinejoin="round"
                />
                {/* Subtle uncoated Risograph paper grain & soft bottom curl shading */}
                <path d={sheetPath} fill={`url(#riso-dots-riso-hood-${uid})`} opacity="0.16" />
                <path
                  d={`M -16 12 Q 0 ${(15 + billow * 0.6).toFixed(1)} 16 12 L 16 20 Q 0 ${(22 + billow).toFixed(1)} -16 20 Z`}
                  fill="#E8DAC5"
                  opacity="0.34"
                />

                {/* Folded top-right dog-ear corner flap + underside crease shadow */}
                <polygon points="8,-22 18,-13 8,-10.5" fill="#D5C8B8" opacity="0.55" />
                <path
                  d="M 9 -22 L 18 -13 L 10.2 -12.6 Q 9.2 -12.6 9.2 -13.6 Z"
                  fill="#F0E5D3"
                  stroke={RISO_PALETTE.indigo}
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />

                {/* Bespoke Illustrated Document Layout per Paper Type */}
                {w.label === "NOTES" && (
                  <g>
                    {/* Notebook binder holes + vertical coral margin rule */}
                    {[-11, 0, 11].map((hy) => (
                      <circle key={hy} cx="-13.5" cy={hy} r="1.35" fill="#D4C7B4" stroke={RISO_PALETTE.indigo} strokeWidth="0.6" />
                    ))}
                    <line x1="-9.5" y1="-19" x2="-9.5" y2="19" stroke={RISO_PALETTE.coral} strokeWidth="0.85" opacity="0.65" />
                    {/* Marigold highlighter swipe & crisp NOTES heading */}
                    <rect x="-7.5" y="-15.5" width="16.5" height="6.8" rx="1.5" fill={RISO_PALETTE.marigold} opacity="0.82" />
                    <text x="0.8" y="-10.4" fill={RISO_PALETTE.indigo} fontSize="4.9" fontWeight="900" textAnchor="middle" fontFamily="system-ui, sans-serif">
                      NOTES
                    </text>
                    {/* Ruled notebook lines + tiny bullet notes */}
                    {[-3.5, 2.5, 8.5, 14.5].map((ly, li) => (
                      <g key={ly}>
                        <circle cx="-6.8" cy={ly} r="1.05" fill={li === 0 ? RISO_PALETTE.coral : RISO_PALETTE.cobaltMid} />
                        <path
                          d={`M -4.2 ${ly} Q ${(2 + (li % 2) * 2).toFixed(1)} ${(ly - 0.9).toFixed(1)} ${(11 - (li % 3) * 2.5).toFixed(1)} ${ly}`}
                          fill="none"
                          stroke={RISO_PALETTE.indigo}
                          strokeWidth="1.25"
                          strokeLinecap="round"
                          opacity="0.82"
                        />
                      </g>
                    ))}
                  </g>
                )}

                {w.label === "IDEAS" && (
                  <g>
                    {/* Glowing hand-drawn lightbulb sketch */}
                    <circle cx="-1" cy="-7" r="6.8" fill="#FFE699" opacity="0.65" />
                    <path
                      d="M -1 -12.5 A 4.8 4.8 0 1 1 -3.8 -3.3 L -3 -1.2 L 1 -1.2 L 1.8 -3.3 A 4.8 4.8 0 0 1 -1 -12.5 Z"
                      fill="#FFD452"
                      stroke={RISO_PALETTE.indigo}
                      strokeWidth="1.15"
                      strokeLinejoin="round"
                    />
                    <line x1="-2.5" y1="0.8" x2="0.5" y2="0.8" stroke={RISO_PALETTE.indigo} strokeWidth="1.2" strokeLinecap="round" />
                    {/* Sunburst idea rays */}
                    <line x1="-1" y1="-16.2" x2="-1" y2="-14.2" stroke={RISO_PALETTE.coral} strokeWidth="1.15" strokeLinecap="round" />
                    <line x1="-9.2" y1="-8.5" x2="-7.2" y2="-8.2" stroke={RISO_PALETTE.coral} strokeWidth="1.15" strokeLinecap="round" />
                    <line x1="7.2" y1="-8.5" x2="5.2" y2="-8.2" stroke={RISO_PALETTE.coral} strokeWidth="1.15" strokeLinecap="round" />
                    {/* Crisp IDEAS label & sketch doodle lines */}
                    <rect x="-11.5" y="4.5" width="22" height="6.6" rx="1.6" fill={RISO_PALETTE.marigold} />
                    <text x="-0.5" y="9.5" fill={RISO_PALETTE.indigo} fontSize="4.9" fontWeight="900" textAnchor="middle" fontFamily="system-ui, sans-serif">
                      IDEAS
                    </text>
                    <path d="M -10 15.2 Q -2 13.6 9 15.4" fill="none" stroke={RISO_PALETTE.indigo} strokeWidth="1.25" strokeLinecap="round" opacity="0.72" />
                  </g>
                )}

                {w.label === "PDF" && (
                  <g>
                    {/* Crimson PDF ribbon badge */}
                    <rect x="-13" y="-16.5" width="18.5" height="7.5" rx="1.8" fill={RISO_PALETTE.coral} />
                    <text x="-3.8" y="-11.1" fill="#FFFBF2" fontSize="5.2" fontWeight="900" textAnchor="middle" fontFamily="system-ui, sans-serif">
                      PDF
                    </text>
                    {/* Embedded miniature 3-bar chart graphic box */}
                    <rect x="-12.5" y="-6.2" width="24" height="12.5" rx="1.8" fill="#F2E9DB" stroke="#D5C8B5" strokeWidth="0.9" />
                    <rect x="-9" y="0.2" width="3.8" height="4.6" rx="0.8" fill={RISO_PALETTE.tealMid} />
                    <rect x="-3.2" y="-3.2" width="3.8" height="8.0" rx="0.8" fill={RISO_PALETTE.marigold} />
                    <rect x="2.6" y="-1.4" width="3.8" height="6.2" rx="0.8" fill={RISO_PALETTE.cobaltMid} />
                    {/* Structured caption lines below chart */}
                    <line x1="-12" y1="10.2" x2="10.5" y2="10.2" stroke={RISO_PALETTE.indigo} strokeWidth="1.35" strokeLinecap="round" opacity="0.8" />
                    <line x1="-12" y1="14.6" x2="5.5" y2="14.6" stroke={RISO_PALETTE.indigo} strokeWidth="1.35" strokeLinecap="round" opacity="0.65" />
                  </g>
                )}

                {w.label === "DOC" && (
                  <g>
                    {/* Cobalt editorial header strip */}
                    <rect x="-13" y="-16.5" width="19" height="7.5" rx="1.8" fill={RISO_PALETTE.cobaltMid} />
                    <text x="-3.5" y="-11.1" fill="#FFFBF2" fontSize="5.2" fontWeight="900" textAnchor="middle" fontFamily="system-ui, sans-serif">
                      DOC
                    </text>
                    {/* Editorial paragraphs + tiny teal highlight callout */}
                    <rect x="-12.5" y="-5.5" width="24" height="4.4" rx="1.2" fill={RISO_PALETTE.tealMid} opacity="0.26" />
                    <line x1="-10.5" y1="-3.3" x2="8.5" y2="-3.3" stroke={RISO_PALETTE.indigo} strokeWidth="1.25" strokeLinecap="round" />
                    <line x1="-12" y1="2.8" x2="10.5" y2="2.8" stroke={RISO_PALETTE.indigo} strokeWidth="1.3" strokeLinecap="round" opacity="0.82" />
                    <line x1="-12" y1="7.2" x2="8.2" y2="7.2" stroke={RISO_PALETTE.indigo} strokeWidth="1.3" strokeLinecap="round" opacity="0.72" />
                    <line x1="-12" y1="11.6" x2="2.5" y2="11.6" stroke={RISO_PALETTE.indigo} strokeWidth="1.3" strokeLinecap="round" opacity="0.65" />
                    {/* Miniature emerald approval check badge */}
                    <circle cx="8.5" cy="13.8" r="3.6" fill={RISO_PALETTE.tealMid} />
                    <path d="M 6.9 13.8 L 8.1 15.0 L 10.3 12.6" fill="none" stroke="#FFFBF2" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                )}
              </g>
            </g>
          );
        })}

      {/* 5 Lively Back-to-Front Walkers (Mixed Left & Right Directions, Zero-Slide Foot IK!) */}
      {walkers.map((w) => {
        const distToKuro = Math.abs(w.x - kuroX);
        const glanceUp = clamp(1 - distToKuro / 120, 0, 1);

        if (w.kind === "maya" || w.kind === "leo") {
          return (
            <ArticulatedCharacter
              key={w.id}
              actorKey={w.kind}
              x={w.x}
              y={w.y}
              scale={w.scale}
              t={t}
              action="walk_stroll"
              facing={w.facing}
              phase={w.phase}
              groundSpeed={w.groundSpeed}
              styleMode="risograph"
              headTurnDeg={glanceUp * -8}
              isSpeaking={
                w.kind === "maya"
                  ? activeSpeaker === "Maya" || (voiceEnergies ? voiceEnergies.maya >= 0.08 : false)
                  : w.kind === "leo"
                    ? activeSpeaker === "Leo" || (voiceEnergies ? voiceEnergies.leo >= 0.08 : false)
                    : false
              }
              voiceEnergy={
                w.kind === "maya"
                  ? voiceEnergies?.maya
                  : w.kind === "leo"
                    ? voiceEnergies?.leo
                    : undefined
              }
            />
          );
        }

        return (
          <NeighborhoodPedestrian
            key={w.id}
            x={w.x}
            y={w.y}
            scale={w.scale}
            t={t}
            facing={w.facing}
            groundSpeed={w.groundSpeed}
            phase={w.phase}
            persona={w.kind}
            glanceUp={glanceUp}
          />
        );
      })}

      {/* Impact Bounce Ring Kissing the Top of Each Walker's Head Crown */}
      {hopArc < 0.25 && hopCycle < 3.4 && t < 38.7 && (
        <ellipse
          cx={kuroX.toFixed(1)}
          cy={(crownY + 1).toFixed(1)}
          rx={(14 * (1 - hopArc * 2.5)).toFixed(1)}
          ry="3.6"
          fill="none"
          stroke={RISO_PALETTE.marigold}
          strokeWidth="2.1"
          opacity="0.86"
        />
      )}

      {/* Volumetric Arched Risograph Fading Hop Trail Behind Kuro */}
      {kuroX < 428 && (
        <KuroMotionTrail
          headX={kuroX}
          headY={kuroY + 3}
          tailX={hopCycle >= 3 ? kuroX - 58 : fromW.x}
          tailY={hopCycle >= 3 ? kuroY + 16 : fromW.y - 92 * fromW.scale}
          ctrlX={(kuroX + (hopCycle >= 3 ? kuroX - 28 : fromW.x)) * 0.5}
          ctrlY={Math.min(kuroY, fromW.y - 92 * fromW.scale) - 26}
          t={t}
          maxHalfWidth={5.6}
          renderStyle="risograph"
          sparkleDensity={0.85}
          intensity={0.88 * clamp(1 - rangeProgress(kuroX, 360, 428), 0, 1)}
        />
      )}

      {/* Bouncing Kuro Hopping Across Walkers in Depth (hidden when real 3D Kuro overlay is active) */}
      {!hideKuroActor && (
        <ShowcaseKuroActor
          x={kuroX}
          y={kuroY}
          scale={kuroScale}
          t={t}
          action="hop_bounce"
          localP={segFrac}
          yawDeg={kuroYawDeg}
          expression="happy"
          renderStyle="risograph"
          showTrail={false}
        />
      )}

      {/* Authentic Uncoated Risograph Paper Grain Overlay */}
      <rect
        width="360"
        height="640"
        fill={`url(#riso-paper-riso-hood-${uid})`}
        opacity="0.32"
        pointerEvents="none"
      />
    </g>
  );
};
