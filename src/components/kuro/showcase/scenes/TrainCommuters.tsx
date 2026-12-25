import React from "react";

export interface SeatedCommuterProps {
  /** Seat center X in bay-local coordinates */
  x: number;
  /** Top of teal seat cushion Y in bay-local coordinates */
  seatY: number;
  /** Floor Y where the commuter's front shoes rest cleanly */
  floorY: number;
  /** Unique commuter preset (0..5) */
  preset: number;
  /** Master time in seconds for subtle breathing & train sway */
  t: number;
  /** Head turn & surprise reaction driven by computePassengerReaction */
  headTurnDeg: number;
  /** 0..1 lingering amazement/reaction strength while & after Kuro/hosts pass */
  reactIntensity?: number;
  /** 0..1 slipstream breeze gust as runners sweep past */
  windGust?: number;
  /** Character scale (matches aisle runner proportions ~1.0 = canonical) */
  scale?: number;
}

export interface StandingDoorCommuterProps {
  /** Floor-anchored X coordinate in front of the double doors */
  x: number;
  /** Floor Y coordinate where front shoes stay planted with zero slide */
  floorY: number;
  /** Overhead rail Y (for preset 0 holding an overhead grab strap) */
  railY: number;
  /** Door-side vertical pole X (for preset 1 holding the door pole) */
  poleX: number;
  /** Unique standing commuter preset (0..1) */
  preset: number;
  /** Master time in seconds */
  t: number;
  /** Head turn & surprise reaction as runners zip past */
  headTurnDeg: number;
  /** 0..1 lingering amazement/reaction strength */
  reactIntensity?: number;
  /** 0..1 slipstream gust */
  windGust?: number;
  /** Scale relative to canonical rig */
  scale?: number;
}

interface SeatedDesign {
  skin: string;
  skinShadow: string;
  cheek: string;
  hair: string;
  hairHi: string;
  coat: string;
  coatShadow: string;
  coatHi: string;
  inner: string;
  accent: string;
  pants: string;
  pantsShadow: string;
  shoe: string;
  sole: string;
  headRx: number;
  headRy: number;
  shoulderW: number;
  torsoH: number;
}

const SEATED_DESIGNS: SeatedDesign[] = [
  // 0: Office Salaryman (charcoal blazer, burgundy tie, glasses, folded newspaper)
  {
    skin: "#F4C295",
    skinShadow: "#DB9C68",
    cheek: "#EC897B",
    hair: "#242736",
    hairHi: "#424861",
    coat: "#384152",
    coatShadow: "#252B38",
    coatHi: "#56627A",
    inner: "#F4F6FA",
    accent: "#B83B4A",
    pants: "#252A36",
    pantsShadow: "#171B24",
    shoe: "#242732",
    sole: "#5C6270",
    headRx: 11.4,
    headRy: 12.2,
    shoulderW: 16.5,
    torsoH: 33,
  },
  // 1: Art Student (terracotta beret, mustard sweater, wavy bob, sketchbook)
  {
    skin: "#EAB286",
    skinShadow: "#C98C5E",
    cheek: "#E67E73",
    hair: "#2E1E1A",
    hairHi: "#543931",
    coat: "#E0A52B",
    coatShadow: "#BA8116",
    coatHi: "#F2C65E",
    inner: "#FAF4E6",
    accent: "#C94D3D",
    pants: "#324966",
    pantsShadow: "#203147",
    shoe: "#B8483B",
    sole: "#FAF6EE",
    headRx: 10.8,
    headRy: 11.4,
    shoulderW: 14.5,
    torsoH: 30,
  },
  // 2: Grandpa (newsboy cap, olive cardigan, silver mustache, wooden cane)
  {
    skin: "#F2C098",
    skinShadow: "#D49B71",
    cheek: "#E68D80",
    hair: "#CFD5DF",
    hairHi: "#EEF2F7",
    coat: "#5F7454",
    coatShadow: "#43543B",
    coatHi: "#809874",
    inner: "#F5EBDC",
    accent: "#8C5835",
    pants: "#4E453B",
    pantsShadow: "#352F28",
    shoe: "#4B3626",
    sole: "#2B1E15",
    headRx: 11.5,
    headRy: 11.8,
    shoulderW: 15.8,
    torsoH: 31,
  },
  // 3: Tech Commuter (fluffy curls, burnt-orange puffer vest over navy, travel coffee mug)
  {
    skin: "#B5784E",
    skinShadow: "#8E5935",
    cheek: "#C46D5B",
    hair: "#1E1A24",
    hairHi: "#3A3447",
    coat: "#D96634",
    coatShadow: "#B0491E",
    coatHi: "#F08B5D",
    inner: "#293954",
    accent: "#F4F6F9",
    pants: "#2B3140",
    pantsShadow: "#1B202B",
    shoe: "#ECEFF5",
    sole: "#2B3140",
    headRx: 11.2,
    headRy: 11.6,
    shoulderW: 16.0,
    torsoH: 32,
  },
  // 4: Music Lover (denim jacket, sherpa collar, coral headphones, paperback book)
  {
    skin: "#F7C9A2",
    skinShadow: "#DDA476",
    cheek: "#F08E85",
    hair: "#6B4028",
    hairHi: "#945D3E",
    coat: "#446D99",
    coatShadow: "#2E4F73",
    coatHi: "#6A94BF",
    inner: "#FAF5EB",
    accent: "#F06458",
    pants: "#282633",
    pantsShadow: "#181721",
    shoe: "#282B36",
    sole: "#FAF6EE",
    headRx: 10.6,
    headRy: 11.2,
    shoulderW: 14.4,
    torsoH: 29.5,
  },
  // 5: Businesswoman (low bun, camel trench coat, crimson scarf, tablet)
  {
    skin: "#D99C72",
    skinShadow: "#B3774E",
    cheek: "#D97B6E",
    hair: "#1F1B26",
    hairHi: "#3D364A",
    coat: "#C99F6E",
    coatShadow: "#A1794B",
    coatHi: "#E0BC90",
    inner: "#272C3A",
    accent: "#B83344",
    pants: "#232733",
    pantsShadow: "#151821",
    shoe: "#2D2226",
    sole: "#171113",
    headRx: 10.8,
    headRy: 11.5,
    shoulderW: 15.0,
    torsoH: 31,
  },
];

/**
 * Richly shaded, non-flat 2.5D seated metro commuter sitting properly ON the teal commuter bench:
 * - Grounded cast shadow on seat cushion & floor
 * - Foreshortened seated thighs resting on cushion, vertical shins, front-view shoes planted on floor
 * - Natural bent arms holding distinct commuter props on lap (never splayed flat sideways!)
 * - Expressive head turn, startled brow/mouth, and torso lean-back as Kuro & the hosts sprint past
 */
export const SeatedCommuter: React.FC<SeatedCommuterProps> = ({
  x,
  seatY,
  floorY,
  preset,
  t,
  headTurnDeg,
  reactIntensity = 0,
  windGust = 0,
  scale = 1.0,
}) => {
  const idx = ((preset % SEATED_DESIGNS.length) + SEATED_DESIGNS.length) % SEATED_DESIGNS.length;
  const d = SEATED_DESIGNS[idx];
  const r = Math.max(reactIntensity, Math.min(1, Math.abs(headTurnDeg) / 16));
  const reacting = r > 0.28;
  const breath = Math.sin(t * 2.1 + idx * 1.4);
  const trainSway = Math.sin(t * 2.3 + idx * 0.9) * 1.3;
  // Distinct body-language lean per passenger (some recoil back, some lean forward curious!)
  const leanProfile =
    idx === 0
      ? -6.5 * r // Salaryman recoils back in shock
      : idx === 1
        ? 5.5 * r // Art student leans forward eagerly peeking right
        : idx === 2
          ? -3.0 * r // Grandpa leans slightly back holding his cap
          : idx === 3
            ? -7.5 * r // Tech commuter jolts back protecting coffee!
            : idx === 4
              ? 4.2 * r // Music lover leans curiously right
              : 2.5 * r; // Businesswoman tilts amusedly right
  const leanDeg = trainSway + headTurnDeg * 0.14 + leanProfile;

  // Compute local coordinates relative to seat anchor (0, 0) = seat cushion surface at (x, seatY)
  const localFloorY = (floorY - seatY) / scale;
  const kneeY = 12.5;
  const hipY = -2;
  const shoulderY = hipY - d.torsoH;
  const headY = shoulderY - d.headRy - 3.2;

  return (
    <g transform={`translate(${x.toFixed(1)} ${seatY.toFixed(1)}) scale(${scale.toFixed(3)})`}>
      {/* Soft Ambient Shadow Under Thighs on Teal Cushion & Beneath Shoes on Floor */}
      <ellipse cx="0" cy="4.5" rx="18" ry="4.6" fill="#0F464F" opacity="0.26" />
      <ellipse cx="0" cy={(localFloorY + 1.5).toFixed(1)} rx="15" ry="3.8" fill="#171D26" opacity="0.28" />

      {/* SEATED LEGS: Foreshortened Thighs on Cushion + Vertical Shins + Planted Front Shoes */}
      {[-1, 1].map((side) => {
        const hx = side * 6.8;
        const kx = side * 6.2;
        const ankleY = localFloorY - 3.6;
        return (
          <g key={side}>
            {/* Foreshortened thigh resting cleanly on seat cushion */}
            <path
              d={`M ${(hx - 5.2).toFixed(1)} -4 L ${(hx + 5.2).toFixed(1)} -4 L ${(kx + 5.0).toFixed(1)} ${kneeY} Q ${kx.toFixed(1)} ${kneeY + 4.4} ${(kx - 5.0).toFixed(1)} ${kneeY} Z`}
              fill={d.pantsShadow}
            />
            {/* Highlighted knee front cap */}
            <ellipse cx={kx.toFixed(1)} cy={(kneeY + 0.6).toFixed(1)} rx="5.0" ry="4.2" fill={d.pants} />
            <ellipse
              cx={(kx - 1.1).toFixed(1)}
              cy={(kneeY - 0.5).toFixed(1)}
              rx="2.2"
              ry="1.8"
              fill="#FFFFFF"
              opacity="0.08"
            />
            {/* Vertical tapered shin descending cleanly to floor */}
            <path
              d={`M ${(kx - 4.2).toFixed(1)} ${kneeY + 0.5} L ${(kx + 4.2).toFixed(1)} ${kneeY + 0.5} L ${(kx + 3.2).toFixed(1)} ${ankleY.toFixed(1)} L ${(kx - 3.2).toFixed(1)} ${ankleY.toFixed(1)} Z`}
              fill={d.pants}
            />
            {/* Inner leg shading for 2.5D depth */}
            <path
              d={`M ${kx.toFixed(1)} ${kneeY + 1} L ${(kx + 4.0 * side).toFixed(1)} ${kneeY + 1} L ${(kx + 3.0 * side).toFixed(1)} ${ankleY.toFixed(1)} L ${kx.toFixed(1)} ${ankleY.toFixed(1)} Z`}
              fill={d.pantsShadow}
              opacity="0.38"
            />
            {/* Front-view rounded shoe planted flat on floor */}
            <g transform={`translate(${(kx + side * 0.6).toFixed(1)} ${(ankleY - 1.4).toFixed(1)})`}>
              <path
                d="M -4.2 0 L 4.2 0 Q 5.7 2.2 5.4 5.0 Q 0 5.9 -5.4 5.0 Q -5.7 2.2 -4.2 0 Z"
                fill={d.shoe}
              />
              <path d="M -5.4 3.8 Q 0 4.5 5.4 3.8 L 5.2 5.3 Q 0 6.0 -5.2 5.3 Z" fill={d.sole} />
              <line x1="-2.2" y1="1.3" x2="2.2" y2="1.3" stroke={d.sole} strokeWidth="0.95" strokeLinecap="round" opacity="0.8" />
            </g>
          </g>
        );
      })}

      {/* Art Student's Canvas Tote Resting on Seat/Floor Beside Knee */}
      {idx === 1 && (
        <g transform={`translate(15.5 ${(localFloorY - 22).toFixed(1)})`}>
          <path d="M 3 2 Q 8 -8 13 2" fill="none" stroke="#D9C7A6" strokeWidth="1.8" />
          <rect x="0" y="2" width="16" height="19" rx="3" fill="#F2E7D0" />
          <rect x="0" y="14" width="16" height="7" rx="2" fill="#DFD0B0" />
          <circle cx="8" cy="10" r="3.2" fill="#C94D3D" opacity="0.85" />
        </g>
      )}

      {/* SWAYING TORSO, LAYERED CLOTHING, ARMS, HEAD & PROPS */}
      <g transform={`translate(0 ${hipY}) rotate(${leanDeg.toFixed(1)}) scale(${(1 + breath * 0.012).toFixed(4)} 1) translate(0 ${-hipY})`}>
        {/* Main Sculpted Torso Coat / Jacket / Sweater */}
        <path
          d={`M ${-d.shoulderW} ${shoulderY + 3} Q 0 ${shoulderY - 4} ${d.shoulderW} ${shoulderY + 3} L ${d.shoulderW - 1.4} ${hipY + 3} Q 0 ${hipY + 7} ${-(d.shoulderW - 1.4)} ${hipY + 3} Z`}
          fill={d.coat}
        />
        {/* 2.5D Directional Side Shading & Top Rim Highlight */}
        <path
          d={`M 2 ${shoulderY - 1} Q ${d.shoulderW * 0.65} ${shoulderY} ${d.shoulderW} ${shoulderY + 3} L ${d.shoulderW - 1.4} ${hipY + 3} Q ${d.shoulderW * 0.5} ${hipY + 5.5} 2 ${hipY + 5.5} Z`}
          fill={d.coatShadow}
          opacity="0.44"
        />
        <path
          d={`M ${-d.shoulderW + 1.8} ${shoulderY + 5} L ${-d.shoulderW + 2.6} ${hipY}`}
          fill="none"
          stroke={d.coatHi}
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Outfit-Specific Layered Details */}
        {idx === 0 && (
          <>
            {/* Salaryman V-neck dress shirt, lapels & burgundy tie */}
            <polygon points={`-5.5,${shoulderY} 5.5,${shoulderY} 0,${shoulderY + 15}`} fill={d.inner} />
            <polygon points={`-1.7,${shoulderY + 2} 1.7,${shoulderY + 2} 2.4,${shoulderY + 15} 0,${shoulderY + 18.5} -2.4,${shoulderY + 15}`} fill={d.accent} />
            <path d={`M -7.5 ${shoulderY + 1} L -2.2 ${shoulderY + 16} L -8.8 ${shoulderY + 11} Z`} fill={d.coatHi} opacity="0.5" />
            <path d={`M 7.5 ${shoulderY + 1} L 2.2 ${shoulderY + 16} L 8.8 ${shoulderY + 11} Z`} fill={d.coatShadow} opacity="0.6" />
          </>
        )}
        {idx === 1 && (
          <>
            {/* Art Student Peter-Pan collar + knitted ribs */}
            <path d={`M -6.5 ${shoulderY + 1} Q -3 ${shoulderY + 7} 0 ${shoulderY + 3} Q 3 ${shoulderY + 7} 6.5 ${shoulderY + 1} Z`} fill={d.inner} />
            <line x1="-8" y1={shoulderY + 9} x2="-8" y2={hipY + 1} stroke={d.coatShadow} strokeWidth="1.2" opacity="0.35" />
            <line x1="0" y1={shoulderY + 7} x2="0" y2={hipY + 2} stroke={d.coatShadow} strokeWidth="1.2" opacity="0.35" />
            <line x1="8" y1={shoulderY + 9} x2="8" y2={hipY + 1} stroke={d.coatShadow} strokeWidth="1.2" opacity="0.35" />
          </>
        )}
        {idx === 2 && (
          <>
            {/* Grandpa V-cardigan over cream henley + wooden buttons */}
            <polygon points={`-5.5,${shoulderY} 5.5,${shoulderY} 0,${shoulderY + 13}`} fill={d.inner} />
            <line x1="0" y1={shoulderY + 12} x2="0" y2={hipY + 4} stroke={d.coatShadow} strokeWidth="1.4" />
            {[15, 21, 27].map((by) => (
              <circle key={by} cx="2.2" cy={shoulderY + by} r="1.2" fill={d.accent} />
            ))}
          </>
        )}
        {idx === 3 && (
          <>
            {/* Tech Commuter Quilted Puffer Vest Horizontal Baffles over Navy Sleeves */}
            {[-23, -15, -7].map((qy) => (
              <line key={qy} x1={-d.shoulderW + 4} y1={qy} x2={d.shoulderW - 4} y2={qy} stroke={d.coatShadow} strokeWidth="1.6" opacity="0.5" />
            ))}
            <rect x="-1.2" y={shoulderY + 1} width="2.4" height={d.torsoH + 2} fill={d.coatShadow} opacity="0.55" />
          </>
        )}
        {idx === 4 && (
          <>
            {/* Music Lover Denim Jacket Sherpa Collar + Striped Tee + Coral Headphones Around Neck */}
            <rect x="-5.4" y={shoulderY + 1} width="10.8" height={d.torsoH + 1} fill={d.inner} />
            {[7, 13, 19, 25].map((sy) => (
              <line key={sy} x1="-5.2" y1={shoulderY + sy} x2="5.2" y2={shoulderY + sy} stroke="#364154" strokeWidth="1.5" opacity="0.6" />
            ))}
            <path d={`M -8.5 ${shoulderY + 1} Q -4 ${shoulderY + 8} -5 ${shoulderY + 1} Z`} fill="#FAF4E8" />
            <path d={`M 8.5 ${shoulderY + 1} Q 4 ${shoulderY + 8} 5 ${shoulderY + 1} Z`} fill="#FAF4E8" />
            {/* Coral headphone cups resting on collarbone */}
            <path d={`M -7.5 ${shoulderY + 4} Q 0 ${shoulderY + 10} 7.5 ${shoulderY + 4}`} fill="none" stroke="#2D3140" strokeWidth="2.2" />
            <ellipse cx="-6.8" cy={shoulderY + 6.5} rx="3.2" ry="4.0" fill={d.accent} />
            <ellipse cx="6.8" cy={shoulderY + 6.5} rx="3.2" ry="4.0" fill={d.accent} />
          </>
        )}
        {idx === 5 && (
          <>
            {/* Businesswoman Crimson Scarf (tail flutters right in slipstream!) + Trench Belt & Lapels */}
            <path d={`M -9 ${shoulderY + 1} Q 0 ${shoulderY + 7} 9 ${shoulderY + 1} L 8 ${shoulderY + 8} Q 0 ${shoulderY + 12} -8 ${shoulderY + 8} Z`} fill={d.accent} />
            <path
              d={`M 2.5 ${shoulderY + 7} L ${(6.5 + windGust * 9 + r * 4).toFixed(1)} ${(shoulderY + 21 - windGust * 4).toFixed(1)} L ${(1.2 + windGust * 8 + r * 3.5).toFixed(1)} ${(shoulderY + 22 - windGust * 3).toFixed(1)} L -1.5 ${shoulderY + 8} Z`}
              fill={d.accent}
            />
            <rect x={-d.shoulderW + 1} y={hipY - 7} width={(d.shoulderW - 1) * 2} height="3.6" rx="1.2" fill={d.coatShadow} />
            <rect x="-2.4" y={hipY - 7.5} width="4.8" height="4.6" rx="1" fill="#E8BE5D" />
          </>
        )}

        {/* NECK & CAST CHIN SHADOW */}
        <rect x="-3.4" y={shoulderY - 6} width="6.8" height="9" rx="3" fill={d.skinShadow} />

        {/* EXPRESSIVE 2.5D HEAD WITH UNIQUE HAIR, ACCESSORIES & SURPRISE REACTION */}
        <g transform={`translate(0 ${headY.toFixed(1)}) rotate(${(headTurnDeg * 0.55).toFixed(1)})`}>
          {/* Back Hair Layer (for Art Student & Music Lover & Businesswoman Bun) */}
          {idx === 1 && (
            <path d="M -13 -3 Q -15 7 -11 14 L -6.5 13 L -6.5 2 L 6.5 2 L 6.5 13 L 11 14 Q 15 7 13 -3 Z" fill={d.hair} />
          )}
          {idx === 4 && (
            <path d="M -13.5 -2 Q -15.5 8 -11.5 15 L -6.8 13.5 L -6.8 2 L 6.8 2 L 6.8 13.5 L 11.5 15 Q 15.5 8 13.5 -2 Z" fill={d.hair} />
          )}
          {idx === 5 && (
            <circle cx="9.5" cy="-6.5" r="5.5" fill={d.hair} />
          )}
          {idx === 3 && (
            <g fill={d.hair}>
              <circle cx="-9" cy="-9" r="5.5" />
              <circle cx="0" cy="-12.5" r="6.2" />
              <circle cx="9" cy="-9" r="5.5" />
              <circle cx="-11" cy="-2" r="4.6" />
              <circle cx="11" cy="-2" r="4.6" />
            </g>
          )}

          {/* Ears */}
          <ellipse cx={-d.headRx + 0.5} cy="1.2" rx="2.6" ry="3.4" fill={d.skinShadow} />
          <ellipse cx={d.headRx - 0.5} cy="1.2" rx="2.6" ry="3.4" fill={d.skinShadow} />
          {idx === 5 && (
            <>
              <circle cx={-d.headRx + 0.3} cy="4.4" r="1.4" fill="none" stroke="#F0C65B" strokeWidth="1" />
              <circle cx={d.headRx - 0.3} cy="4.4" r="1.4" fill="none" stroke="#F0C65B" strokeWidth="1" />
            </>
          )}

          {/* Soft-Shaded Face */}
          <ellipse cx="0" cy="0" rx={d.headRx} ry={d.headRy} fill={d.skin} />
          <path
            d={`M 2 ${-d.headRy + 1} A ${d.headRx} ${d.headRy} 0 0 1 2 ${d.headRy - 1} Q ${d.headRx * 0.45} 0 2 ${-d.headRy + 1} Z`}
            fill={d.skinShadow}
            opacity="0.28"
          />
          <ellipse cx="-5.8" cy="3.2" rx="2.4" ry="1.4" fill={d.cheek} opacity="0.42" />
          <ellipse cx="5.8" cy="3.2" rx="2.4" ry="1.4" fill={d.cheek} opacity="0.42" />

          {/* Front Hair & Hats */}
          {idx === 0 && (
            <path d="M -11.5 -2 Q -11 -13.5 0 -13.5 Q 11.5 -13.5 11.5 -2 Q 5 -8 -3 -5 Q -8 -3 -11.5 -2 Z" fill={d.hair} />
          )}
          {idx === 1 && (
            <>
              <path d="M -11 -2 Q -9 -12 0 -11.5 Q 9 -12 11 -2 Q 4 -7 -4 -6 Z" fill={d.hair} />
              {/* Terracotta Art Beret */}
              <path d="M -12 -7 Q -2 -17 11 -12 Q 15 -8 10 -5 Q -2 -7 -12 -7 Z" fill={d.accent} />
              <path d="M 0 -14 L 2 -17" stroke={d.accent} strokeWidth="2" strokeLinecap="round" />
            </>
          )}
          {idx === 2 && (
            <>
              {/* Grandpa side silver hair + Tweed Flat Cap */}
              <ellipse cx="-10" cy="-2" rx="2.8" ry="4.2" fill={d.hair} />
              <ellipse cx="10" cy="-2" rx="2.8" ry="4.2" fill={d.hair} />
              <path d="M -12 -5 Q 0 -16 12 -5 Z" fill="#6F6556" />
              <path d="M -12 -5 Q 2 -8 14 -3.5 Q 2 -2.5 -12 -5 Z" fill="#524A3E" />
            </>
          )}
          {idx === 3 && (
            <g>
              {/* Full continuous curly afro hairline covering upper forehead seamlessly (zero balding gap!) */}
              <path
                d="M -11.6 -2.2 C -12.6 -7.6 -10.4 -13.6 -4.6 -14.4 C -1.4 -15.6 1.8 -15.6 4.8 -14.4 C 10.6 -13.4 12.6 -7.6 11.6 -2.2 C 9.8 -5.4 7.4 -7.0 4.6 -6.4 C 2.4 -7.6 -2.4 -7.6 -4.6 -6.4 C -7.4 -7.0 -9.8 -5.4 -11.6 -2.2 Z"
                fill={d.hair}
              />
              <circle cx="-6.8" cy="-10.6" r="3.4" fill={d.hair} />
              <circle cx="0" cy="-12.2" r="4.0" fill={d.hair} />
              <circle cx="6.8" cy="-10.6" r="3.4" fill={d.hair} />
              <path
                d="M -5.8 -11.4 Q -3.0 -13.2 -0.4 -11.6 M 1.6 -11.8 Q 4.4 -13.2 6.6 -11.0"
                fill="none"
                stroke={d.hairHi}
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.72"
              />
            </g>
          )}
          {idx === 4 && (
            <path d="M -11 -2 Q -10 -12.5 0 -12.5 Q 10 -12.5 11 -2 Q 4 -7 -2 -4 Q -7 -5 -11 -2 Z" fill={d.hair} />
          )}
          {idx === 5 && (
            <path d="M -11 -2 Q -10 -12.5 0 -12.5 Q 10 -12.5 11 -2 Q 4 -8 -4 -6 Z" fill={d.hair} />
          )}

          {/* Facial Features shifting toward where Kuro & hosts ran, with UNIQUE reaction per commuter! */}
          <g transform={`translate(${(headTurnDeg * 0.16 + r * 1.4).toFixed(1)} 0)`}>
            {/* Unique Eyebrows per preset */}
            {idx === 5 && reacting ? (
              /* Businesswoman: amused skeptical raised right brow! */
              <>
                <path d="M -6.0 -3.4 Q -3.8 -4.0 -1.8 -3.3" fill="none" stroke={d.hair} strokeWidth="1.25" strokeLinecap="round" />
                <path d="M 1.5 -5.3 Q 3.9 -7.2 6.3 -5.0" fill="none" stroke={d.hair} strokeWidth="1.25" strokeLinecap="round" />
              </>
            ) : idx === 4 && reacting ? (
              /* Music Lover: curious excited arched brows */
              <>
                <path d="M -6.1 -4.6 Q -3.8 -6.3 -1.6 -4.6" fill="none" stroke={d.hair} strokeWidth="1.25" strokeLinecap="round" />
                <path d="M 1.6 -4.6 Q 3.8 -6.3 6.1 -4.6" fill="none" stroke={d.hair} strokeWidth="1.25" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path
                  d={reacting ? "M -6.2 -5.0 Q -3.8 -6.9 -1.5 -5.1" : "M -6.0 -3.6 Q -3.8 -4.4 -1.8 -3.6"}
                  fill="none"
                  stroke={idx === 2 ? "#B5BCC8" : d.hair}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <path
                  d={reacting ? "M 1.5 -5.1 Q 3.8 -6.9 6.2 -5.0" : "M 1.8 -3.6 Q 3.8 -4.4 6.0 -3.6"}
                  fill="none"
                  stroke={idx === 2 ? "#B5BCC8" : d.hair}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Eyes glancing toward the exit doors when reacting! */}
            {(() => {
              const gazeX = reacting ? 1.05 : 0;
              const eyeR = reacting && (idx === 0 || idx === 3 || idx === 1) ? 2.05 : 1.65;
              return (
                <>
                  <circle cx={(-3.9 + gazeX).toFixed(2)} cy="-0.4" r={eyeR} fill="#1A1A26" />
                  <circle cx={(-3.3 + gazeX).toFixed(2)} cy="-1.0" r="0.55" fill="#FFFFFF" />
                  <circle cx={(3.9 + gazeX).toFixed(2)} cy="-0.4" r={eyeR} fill="#1A1A26" />
                  <circle cx={(4.5 + gazeX).toFixed(2)} cy="-1.0" r="0.55" fill="#FFFFFF" />
                </>
              );
            })()}

            {/* Glasses (Salaryman Rectangular, Tech Commuter Round) */}
            {idx === 0 && (
              <g fill="none" stroke="#222634" strokeWidth="1.15">
                <rect x="-7.2" y="-3.0" width="6.0" height="4.8" rx="1.4" />
                <rect x="1.2" y="-3.0" width="6.0" height="4.8" rx="1.4" />
                <line x1="-1.2" y1="-0.8" x2="1.2" y2="-0.8" />
              </g>
            )}
            {idx === 3 && (
              <g fill="none" stroke="#4A2F20" strokeWidth="1.2">
                <circle cx="-4.0" cy="-0.4" r="3.2" />
                <circle cx="4.0" cy="-0.4" r="3.2" />
                <line x1="-0.8" y1="-0.4" x2="0.8" y2="-0.4" />
              </g>
            )}

            {/* Grandpa Silver Mustache */}
            {idx === 2 && (
              <path d="M -5.4 3.4 Q -2.2 1.8 0 3.2 Q 2.2 1.8 5.4 3.4 Q 2.5 5.4 0 4.4 Q -2.5 5.4 -5.4 3.4 Z" fill={d.hairHi} />
            )}

            {/* Distinct Mouth Reaction per Commuter! */}
            {reacting && (idx === 0 || idx === 3) ? (
              /* Salaryman & Coffee Tech Commuter: startled wide "O" mouth */
              <ellipse cx="0.4" cy="5.0" rx="2.2" ry="2.8" fill="#6F232C" />
            ) : reacting && idx === 1 ? (
              /* Art Student: delighted wide open laugh/wow smile! */
              <path d="M -3.4 4.2 Q 0 8.8 3.6 4.2 Z" fill="#7D2A34" />
            ) : reacting && idx === 2 ? (
              /* Grandpa: amazed little "o" under mustache */
              <circle cx="0.4" cy="6.4" r="1.8" fill="#6F232C" />
            ) : reacting && idx === 4 ? (
              /* Music Lover: big intrigued/amused grin */
              <path d="M -3.2 4.5 Q 0.4 7.8 3.6 4.2" fill="none" stroke="#8A4438" strokeWidth="1.45" strokeLinecap="round" />
            ) : idx === 5 ? (
              /* Businesswoman: warm open-mouth teeth smile! */
              <g>
                <path
                  d={reacting ? "M -3.4 4.1 Q 0.4 9.2 3.8 3.9 Z" : "M -3.1 4.2 Q 0.2 8.4 3.3 4.2 Z"}
                  fill="#8B2D38"
                />
                {/* Crisp white upper teeth row inside open smile */}
                <path
                  d={reacting ? "M -2.7 4.3 Q 0.2 5.4 3.0 4.2 L 2.5 5.9 Q 0.2 6.5 -2.2 5.9 Z" : "M -2.5 4.4 Q 0.1 5.3 2.6 4.4 L 2.2 5.7 Q 0.1 6.2 -2.0 5.7 Z"}
                  fill="#FFFFFF"
                />
                {/* Subtle smile lip outline */}
                <path
                  d={reacting ? "M -3.4 4.1 Q 0.4 9.2 3.8 3.9" : "M -3.1 4.2 Q 0.2 8.4 3.3 4.2"}
                  fill="none"
                  stroke="#7A3238"
                  strokeWidth="0.9"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <path
                d={`M -2.5 ${idx === 2 ? "6.0" : "4.8"} Q 0 ${idx === 2 ? "7.0" : "6.0"} 2.5 ${idx === 2 ? "6.0" : "4.8"}`}
                fill="none"
                stroke="#8A4438"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Subtle Comic Reaction Marks (only brief tiny accents on highest shock presets 0 & 3) */}
          {reacting && idx === 3 && (
            <g stroke="#4FE3F0" strokeWidth="1.25" strokeLinecap="round" opacity={(r * 0.85).toFixed(2)}>
              <line x1="-13" y1="-11" x2="-16.5" y2="-14" />
              <line x1="-14.5" y1="-6.5" x2="-18.5" y2="-7.5" />
            </g>
          )}
        </g>

        {/* NATURAL INWARD-CURVED ARMS + DISTINCT REACTIVE LAP PROPS */}
        {(() => {
          const sleeveColor = idx === 3 ? d.inner : d.coat;
          const sleeveShadow = idx === 3 ? "#1A2538" : d.coatShadow;
          const handY = hipY + 1.5;
          // Preset 2 (Grandpa) lifts his right hand up to hold his flat cap when reacting!
          const grandpaCapHold = idx === 2 && reacting;
          // Preset 1 (Art Student) raises right hand excitedly pointing/waving right!
          const artRaiseHand = idx === 1 && reacting;
          // Preset 3 (Tech Commuter) jerks coffee cup upward & tilted!
          const cupLiftY = idx === 3 ? -r * 5.2 : 0;
          // Preset 4 (Music Lover) lowers book slightly to look over it!
          const bookDropY = idx === 4 ? r * 3.8 : 0;
          return (
            <g>
              {/* Left Curved Sleeve */}
              <path
                d={`M ${-d.shoulderW + 1} ${shoulderY + 5} Q ${-d.shoulderW - 4.2} ${shoulderY + 19} -7.2 ${(handY + cupLiftY + bookDropY).toFixed(1)}`}
                fill="none"
                stroke={sleeveColor}
                strokeWidth="6.4"
                strokeLinecap="round"
              />
              <path
                d={`M ${-d.shoulderW + 1} ${shoulderY + 7} Q ${-d.shoulderW - 3.0} ${shoulderY + 21} -7.0 ${(handY + 1.4 + cupLiftY + bookDropY).toFixed(1)}`}
                fill="none"
                stroke={sleeveShadow}
                strokeWidth="2.0"
                strokeLinecap="round"
                opacity="0.4"
              />
              {/* Right Curved Sleeve (custom reactive pose for Grandpa cap-hold & Art Student delighted gesture!) */}
              {grandpaCapHold ? (
                <>
                  <path
                    d={`M ${d.shoulderW - 1} ${shoulderY + 5} Q ${d.shoulderW + 8} ${shoulderY - 2} 10.5 ${(headY - 7).toFixed(1)}`}
                    fill="none"
                    stroke={sleeveColor}
                    strokeWidth="6.2"
                    strokeLinecap="round"
                  />
                  <ellipse cx="10.2" cy={(headY - 7.5).toFixed(1)} rx="3.1" ry="2.7" fill={d.skin} />
                </>
              ) : artRaiseHand ? (
                <>
                  <path
                    d={`M ${d.shoulderW - 1} ${shoulderY + 5} Q ${d.shoulderW + 7} ${shoulderY + 12} ${(d.shoulderW + 4.5).toFixed(1)} ${(shoulderY + 2).toFixed(1)}`}
                    fill="none"
                    stroke={sleeveColor}
                    strokeWidth="6.2"
                    strokeLinecap="round"
                  />
                  <ellipse cx={(d.shoulderW + 4.8).toFixed(1)} cy={(shoulderY + 1.2).toFixed(1)} rx="3.1" ry="2.7" fill={d.skin} />
                </>
              ) : (
                <>
                  <path
                    d={`M ${d.shoulderW - 1} ${shoulderY + 5} Q ${d.shoulderW + 4.2} ${shoulderY + 19} 7.2 ${(handY + cupLiftY + bookDropY).toFixed(1)}`}
                    fill="none"
                    stroke={sleeveColor}
                    strokeWidth="6.4"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${d.shoulderW - 1} ${shoulderY + 7} Q ${d.shoulderW + 3.0} ${shoulderY + 21} 7.0 ${(handY + 1.4 + cupLiftY + bookDropY).toFixed(1)}`}
                    fill="none"
                    stroke={sleeveShadow}
                    strokeWidth="2.0"
                    strokeLinecap="round"
                    opacity="0.4"
                  />
                </>
              )}

              {/* Unique Commuter Prop with Reactive Animation */}
              {idx === 0 && (
                // Folded Newspaper (lifts & tilts awkwardly when startled!)
                <g transform={`translate(0 ${(handY - 1 - r * 5.2).toFixed(1)}) rotate(${(-r * 11).toFixed(1)})`}>
                  <rect x="-10.5" y="-9" width="21" height="14.5" rx="1.5" fill="#F6F1E4" stroke="#C8C0AE" strokeWidth="0.9" />
                  <line x1="0" y1="-9" x2="0" y2="5.5" stroke="#D1C8B6" strokeWidth="1.2" />
                  <rect x="-8.5" y="-6.5" width="6.5" height="2.4" fill="#324159" opacity="0.7" />
                  <line x1="-8.5" y1="-1.5" x2="-2" y2="-1.5" stroke="#9B9281" strokeWidth="1.2" />
                  <line x1="2" y1="-5.5" x2="8.5" y2="-5.5" stroke="#9B9281" strokeWidth="1.2" />
                  <line x1="2" y1="-2" x2="8.5" y2="-2" stroke="#9B9281" strokeWidth="1.2" />
                </g>
              )}
              {idx === 1 && (
                // Sketchbook resting on lap (tilts up eagerly as she watches!)
                <g transform={`translate(-2 ${(handY + 1.5 - r * 2.5).toFixed(1)}) rotate(${(-4 - r * 8).toFixed(1)})`}>
                  <rect x="-9.5" y="-5.5" width="19" height="12" rx="1.6" fill="#FAF6EE" stroke="#363B4A" strokeWidth="1.1" />
                  <rect x="-9.5" y="-5.5" width="3" height="12" fill="#C94D3D" />
                  <path d="M -3 1 Q 1 -3 5 1" fill="none" stroke="#687285" strokeWidth="1.1" />
                </g>
              )}
              {idx === 2 && (
                // Polished Wooden Walking Cane Planted Between Grandpa's Knees
                <g>
                  <line x1="0" y1={handY - 1} x2="0" y2={localFloorY + 1} stroke="#7A4B2A" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M -4.5 -1 Q 0 -5 4.5 -1" transform={`translate(0 ${handY})`} fill="none" stroke="#5E371C" strokeWidth="3.4" strokeLinecap="round" />
                </g>
              )}
              {idx === 3 && (
                // Warm Ceramic Travel Coffee Mug Tilts & Splashes Tiny Droplets When Startled!
                <g transform={`translate(${(r * 2.2).toFixed(1)} ${(handY - 2 + cupLiftY).toFixed(1)}) rotate(${(r * 16).toFixed(1)})`}>
                  <path d="M -4.2 -5 L 4.2 -5 L 3.4 5.5 L -3.4 5.5 Z" fill="#FAF7F2" />
                  <rect x="-4.0" y="-1.2" width="8.0" height="3.8" fill="#C98752" />
                  <rect x="-4.8" y="-6.8" width="9.6" height="2.2" rx="1" fill="#2B3140" />
                  {reacting && (
                    <g fill="#7A4522" opacity={(r * 0.9).toFixed(2)}>
                      <circle cx="5.2" cy="-10.2" r="1.45" />
                      <circle cx="8.4" cy="-7.6" r="1.05" />
                    </g>
                  )}
                </g>
              )}
              {idx === 4 && (
                // Paperback Novel Lowered Slightly to Peek Over It
                <g transform={`translate(0 ${(handY + bookDropY).toFixed(1)}) rotate(${(r * 6).toFixed(1)})`}>
                  <path d="M -9.5 -5 L 0 -3.2 L 9.5 -5 L 9.5 6 L 0 7.5 L -9.5 6 Z" fill="#F7F0E2" stroke="#D96458" strokeWidth="1.2" />
                  <line x1="0" y1="-3.2" x2="0" y2="7.5" stroke="#C7B9A3" strokeWidth="1" />
                </g>
              )}
              {idx === 5 && (
                // Sleek Commuter Tablet Tilted Slightly Right
                <g transform={`translate(${(r * 1.6).toFixed(1)} ${(handY + 1).toFixed(1)}) rotate(${(r * 8).toFixed(1)})`}>
                  <rect x="-9" y="-5" width="18" height="11.5" rx="2" fill="#232836" />
                  <rect x="-7.6" y="-3.8" width="15.2" height="9.0" rx="1.2" fill="#465878" />
                  <line x1="-5" y1="-1" x2="4" y2="-1" stroke="#A7D8F0" strokeWidth="1.1" opacity="0.7" />
                </g>
              )}

              {/* Hands Holding the Lap Prop */}
              <ellipse cx="-7.2" cy={(handY + 0.5 + cupLiftY + bookDropY).toFixed(1)} rx="3.1" ry="2.7" fill={d.skin} />
              {!grandpaCapHold && !artRaiseHand && (
                <ellipse cx="7.2" cy={(handY + 0.5 + cupLiftY + bookDropY).toFixed(1)} rx="3.1" ry="2.7" fill={d.skin} />
              )}
            </g>
          );
        })()}
      </g>
    </g>
  );
};

/**
 * Richly shaded 2.5D Standing Door-Front Commuter standing naturally in front of the double doors:
 * - Feet stay 100% friction-pinned flat on the metro floor (zero slide!)
 * - Preset 0: Tall Slate-Navy Wool Coat Commuter reaching UP to grip an overhead golden-yellow grab strap
 * - Preset 1: Forest-Green Bomber Jacket + Beanie Commuter clutching the vertical golden-yellow door pole
 */
export const StandingDoorCommuter: React.FC<StandingDoorCommuterProps> = ({
  x,
  floorY,
  railY,
  poleX,
  preset,
  t,
  headTurnDeg,
  reactIntensity = 0,
  windGust = 0,
  scale = 1.0,
}) => {
  const isWoolCoat = preset % 2 === 0;
  const r = Math.max(reactIntensity, Math.min(1, Math.abs(headTurnDeg) / 16));
  const surprised = r > 0.28;
  const sway = Math.sin(t * 2.1 + preset * 1.7) * 1.4;
  const torsoLean = sway * 1.2 + headTurnDeg * 0.14 + (isWoolCoat ? -4.5 * r : 3.5 * r);

  const legLen = 42;
  const hipY = -legLen - 3;
  const torsoH = isWoolCoat ? 35 : 32;
  const shoulderY = hipY - torsoH;
  const headY = shoulderY - 14.5;

  // Palette per standing commuter
  const skin = isWoolCoat ? "#F2C39B" : "#D4956A";
  const skinShadow = isWoolCoat ? "#D59D72" : "#B07249";
  const coat = isWoolCoat ? "#32435E" : "#3E6B52";
  const coatShadow = isWoolCoat ? "#212D40" : "#294A38";
  const coatHi = isWoolCoat ? "#4E658A" : "#5D8F73";
  const accent = isWoolCoat ? "#E6A938" : "#E8B73B";
  const pants = isWoolCoat ? "#252936" : "#2C3447";
  const hair = isWoolCoat ? "#7A3D29" : "#1E202B";

  // Target hand grip coordinates in local floor-anchored units
  const localRailY = (railY - floorY) / scale;
  const localPoleX = (poleX - x) / scale;
  // Blueprint strap drops exactly 46px from handrail (y=89) to strap ring bottom (y=135)
  const localStrapTotalDrop = 46 / scale;
  const localStrapCordLen = Math.max(8, localStrapTotalDrop - 9.5);
  const localStrapHandY = localRailY + localStrapTotalDrop - 1.5;

  return (
    <g transform={`translate(${x.toFixed(1)} ${floorY.toFixed(1)}) scale(${scale.toFixed(3)})`}>
      {/* Grounded Floor Shadow Under Planted Shoes */}
      <ellipse cx="0" cy="1.6" rx="16.5" ry="4.0" fill="#171D26" opacity="0.28" />

      {/* Friction-Pinned Straight Standing Legs (Shoes Glued to Floor at ±6.5, 0 while Pelvis Sways!) */}
      {[-1, 1].map((side) => {
        const fx = side * 6.4;
        const hx = fx + sway;
        return (
          <g key={side}>
            <path
              d={`M ${(hx - 4.4).toFixed(1)} ${hipY} L ${(hx + 4.4).toFixed(1)} ${hipY} L ${(fx + 3.2).toFixed(1)} -4.5 L ${(fx - 3.2).toFixed(1)} -4.5 Z`}
              fill={pants}
            />
            <path
              d={`M ${hx.toFixed(1)} ${hipY} L ${(hx + 4.2 * side).toFixed(1)} ${hipY} L ${(fx + 3.0 * side).toFixed(1)} -4.5 L ${fx.toFixed(1)} -4.5 Z`}
              fill="#141822"
              opacity="0.32"
            />
            {/* Front-View Sneaker/Boot Planted Flat */}
            <g transform={`translate(${(fx + side * 0.6).toFixed(1)} -5.0)`}>
              <path
                d="M -4.2 0 L 4.2 0 Q 5.6 2.2 5.3 5.0 Q 0 5.8 -5.3 5.0 Q -5.6 2.2 -4.2 0 Z"
                fill={isWoolCoat ? "#382924" : "#242834"}
              />
              <path
                d="M -5.3 3.8 Q 0 4.5 5.3 3.8 L 5.1 5.3 Q 0 5.9 -5.1 5.3 Z"
                fill={isWoolCoat ? "#1E1614" : "#F5F3EE"}
              />
            </g>
          </g>
        );
      })}

      {/* Overhead Grab Strap + Mount Bracket for Preset 0 (Hanging Strictly from Handrail y=89 to y=135!) */}
      {isWoolCoat && (
        <g transform={`translate(14.5 ${localRailY.toFixed(1)})`}>
          <rect x="-4.5" y="-2.5" width="9" height="3.8" rx="1.6" fill="#9AA6B6" />
          <rect x="-1.2" y="0" width="2.4" height={localStrapCordLen.toFixed(1)} fill="#E0A51B" />
          <polygon
            points={`0,${(localStrapCordLen - 1.5).toFixed(1)} -6.2,${localStrapTotalDrop.toFixed(1)} 6.2,${localStrapTotalDrop.toFixed(1)}`}
            fill="none"
            stroke="#F7C93B"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* SWAYING TORSO, COAT, HEAD & FREE ARM */}
      <g transform={`translate(${sway.toFixed(2)} ${hipY}) rotate(${torsoLean.toFixed(1)}) translate(0 ${-hipY})`}>
        {/* Coat / Bomber Jacket Silhouette */}
        {isWoolCoat ? (
          <>
            {/* Long Double-Breasted Slate-Navy Wool Overcoat */}
            <path
              d={`M -16.5 ${shoulderY + 2} Q 0 ${shoulderY - 4} 16.5 ${shoulderY + 2} L 18 ${hipY + 14} Q 0 ${hipY + 17} -18 ${hipY + 14} Z`}
              fill={coat}
            />
            <path
              d={`M 2 ${shoulderY - 2} Q 10 ${shoulderY} 16.5 ${shoulderY + 2} L 18 ${hipY + 14} Q 9 ${hipY + 16} 2 ${hipY + 16} Z`}
              fill={coatShadow}
              opacity="0.45"
            />
            <path d={`M -14.5 ${shoulderY + 5} L -15.5 ${hipY + 12}`} stroke={coatHi} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
            {/* Warm Ochre Scarf (tail flutters right in slipstream!) + Double-Breasted Buttons */}
            <path d={`M -9 ${shoulderY + 1} Q 0 ${shoulderY + 7} 9 ${shoulderY + 1} L 8 ${shoulderY + 8} Q 0 ${shoulderY + 12} -8 ${shoulderY + 8} Z`} fill={accent} />
            <path
              d={`M -5 ${shoulderY + 7} L ${(-7.5 + windGust * 11 + r * 4).toFixed(1)} ${(shoulderY + 21 - windGust * 3.5).toFixed(1)} L ${(-2.5 + windGust * 10 + r * 3.5).toFixed(1)} ${(shoulderY + 22 - windGust * 3).toFixed(1)} L 0 ${shoulderY + 8} Z`}
              fill={accent}
            />
            {[-21, -13, -5].map((by) => (
              <g key={by}>
                <circle cx="-4.2" cy={hipY + by} r="1.15" fill="#182130" />
                <circle cx="4.2" cy={hipY + by} r="1.15" fill="#182130" />
              </g>
            ))}
            {/* Left Arm Holding Leather Messenger Satchel */}
            <path
              d={`M -15.5 ${shoulderY + 5} Q -19.5 ${shoulderY + 20} -17 ${hipY + 4}`}
              fill="none"
              stroke={coat}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <circle cx="-17" cy={hipY + 5.5} r="3.2" fill={skin} />
            <g transform={`translate(-22 ${hipY + 7})`}>
              <rect x="0" y="0" width="12" height="16" rx="2.5" fill="#7D4F31" />
              <rect x="0" y="0" width="12" height="6" rx="2" fill="#96613E" />
              <rect x="4.8" y="4.5" width="2.4" height="2.6" rx="0.6" fill="#E8BE5D" />
            </g>
          </>
        ) : (
          <>
            {/* Forest-Green Bomber Jacket + Ribbed Hem & Cream Inner Tee */}
            <path
              d={`M -15.5 ${shoulderY + 2} Q 0 ${shoulderY - 4} 15.5 ${shoulderY + 2} L 14.5 ${hipY + 2} Q 0 ${hipY + 5} -14.5 ${hipY + 2} Z`}
              fill={coat}
            />
            <path
              d={`M 2 ${shoulderY - 1} Q 9 ${shoulderY} 15.5 ${shoulderY + 2} L 14.5 ${hipY + 2} Q 8 ${hipY + 4} 2 ${hipY + 4} Z`}
              fill={coatShadow}
              opacity="0.45"
            />
            <rect x="-5.5" y={shoulderY + 1} width="11" height={torsoH} fill="#F4F1E8" />
            <rect x="-14.6" y={hipY - 2.5} width="29.2" height="4.8" rx="1.6" fill={coatShadow} />
            {/* Backpack Straps */}
            <rect x="-11.5" y={shoulderY + 1} width="3.0" height={torsoH - 6} rx="1.2" fill="#2A2F3D" />
            <rect x="8.5" y={shoulderY + 1} width="3.0" height={torsoH - 6} rx="1.2" fill="#2A2F3D" />
            {/* Right Arm Relaxed Holding Phone / Book by Chest */}
            <path
              d={`M 14.5 ${shoulderY + 5} Q 18.5 ${shoulderY + 18} 9.5 ${shoulderY + 20}`}
              fill="none"
              stroke="#ECE7DB"
              strokeWidth="6.2"
              strokeLinecap="round"
            />
            <rect x="5" y={shoulderY + 13} width="6.2" height="9.4" rx="1.4" fill="#222736" />
            <circle cx="9.2" cy={shoulderY + 19.5} r="3.0" fill={skin} />
          </>
        )}

        {/* Neck & Expressive Head */}
        <rect x="-3.4" y={shoulderY - 5.5} width="6.8" height="8.5" rx="3" fill={skinShadow} />
        <g transform={`translate(0 ${headY.toFixed(1)}) rotate(${(headTurnDeg * 0.55).toFixed(1)})`}>
          <ellipse cx="-10.8" cy="1" rx="2.5" ry="3.3" fill={skinShadow} />
          <ellipse cx="10.8" cy="1" rx="2.5" ry="3.3" fill={skinShadow} />
          <ellipse cx="0" cy="0" rx="11.0" ry="11.8" fill={skin} />
          <path d="M 2 -11 A 11 11.8 0 0 1 2 11 Q 5 0 2 -11 Z" fill={skinShadow} opacity="0.26" />
          {isWoolCoat ? (
            <path d="M -11.5 -2 Q -10 -14 0 -13.5 Q 11 -13.5 11.5 -2 Q 5 -8 -2 -5 Q -7 -7 -11.5 -2 Z" fill={hair} />
          ) : (
            <>
              <path d="M -11 -2 Q -10 -12 0 -12 Q 10 -12 11 -2 Z" fill={hair} />
              {/* Knit Mustard Beanie */}
              <path d="M -11.5 -4 Q -10 -16 0 -16.5 Q 10 -16 11.5 -4 Z" fill={accent} />
              <rect x="-12" y="-6.2" width="24" height="4.2" rx="2.1" fill="#D19A22" />
            </>
          )}
          <g transform={`translate(${(headTurnDeg * 0.16 + r * 1.2).toFixed(1)} 0)`}>
            <path
              d={surprised ? "M -6.0 -4.8 Q -3.8 -6.5 -1.6 -5.0" : "M -5.8 -3.5 Q -3.8 -4.3 -1.8 -3.5"}
              fill="none"
              stroke={hair}
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <path
              d={surprised ? "M 1.6 -5.0 Q 3.8 -6.5 6.0 -4.8" : "M 1.8 -3.5 Q 3.8 -4.3 5.8 -3.5"}
              fill="none"
              stroke={hair}
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <circle cx={(-3.8 + (surprised ? 1.0 : 0)).toFixed(1)} cy="-0.4" r={surprised ? "1.95" : "1.6"} fill="#1A1A26" />
            <circle cx={(-3.2 + (surprised ? 1.0 : 0)).toFixed(1)} cy="-1.0" r="0.52" fill="#FFFFFF" />
            <circle cx={(3.8 + (surprised ? 1.0 : 0)).toFixed(1)} cy="-0.4" r={surprised ? "1.95" : "1.6"} fill="#1A1A26" />
            <circle cx={(4.4 + (surprised ? 1.0 : 0)).toFixed(1)} cy="-1.0" r="0.52" fill="#FFFFFF" />
            {surprised ? (
              isWoolCoat ? (
                <ellipse cx="0.4" cy="4.9" rx="2.1" ry="2.7" fill="#6F232C" />
              ) : (
                <path d="M -3.0 4.4 Q 0.4 7.8 3.5 4.2" fill="none" stroke="#8A4438" strokeWidth="1.4" strokeLinecap="round" />
              )
            ) : (
              <path d="M -2.5 4.8 Q 0 6.0 2.5 4.8" fill="none" stroke="#8A4438" strokeWidth="1.25" strokeLinecap="round" />
            )}
          </g>
        </g>
      </g>

      {/* FLOOR-ANCHORED GRIPPING ARM (Pinned to Overhead Grab Strap at y=135 OR Vertical Door Pole!) */}
      {isWoolCoat ? (
        // Right Arm Reaching Up Naturally to Clutch the Yellow Triangular Grab Strap!
        <g>
          <path
            d={`M ${(15.5 + sway).toFixed(1)} ${(shoulderY + 4).toFixed(1)} Q ${(22.0 + sway * 0.5).toFixed(1)} ${((shoulderY + localStrapHandY) * 0.52).toFixed(1)} 14.5 ${localStrapHandY.toFixed(1)}`}
            fill="none"
            stroke={coat}
            strokeWidth="6.4"
            strokeLinecap="round"
          />
          <circle cx="14.5" cy={localStrapHandY.toFixed(1)} r="3.4" fill={skin} />
        </g>
      ) : (
        // Left Arm Reaching Out to Grip the Vertical Door-Side Yellow Pole!
        <g>
          <path
            d={`M ${(-14.5 + sway).toFixed(1)} ${(shoulderY + 5).toFixed(1)} Q ${((-14.5 + localPoleX) * 0.5).toFixed(1)} ${(shoulderY + 14).toFixed(1)} ${localPoleX.toFixed(1)} ${(shoulderY + 9).toFixed(1)}`}
            fill="none"
            stroke="#ECE7DB"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <ellipse cx={localPoleX.toFixed(1)} cy={(shoulderY + 9).toFixed(1)} rx="3.4" ry="3.2" fill={skin} />
        </g>
      )}
    </g>
  );
};
