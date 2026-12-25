import React from "react";
import {
  SHOWCASE_PALETTE,
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { computeNoirKuroState } from "@/lib/showcase/kuro-showcase-director";
import type { ShowcaseSceneProps } from "./types";

/**
 * 1950s Monochrome Noir Broadcast News Studio (c6: 67.0–73.0s).
 * Full 3D-perspective mid-century studio architecture:
 * - Overhead Fresnel studio spotlights, perforated acoustic panels, 3D depth-boxed "ON AIR" / "TX OFFLINE" sign,
 *   and deep-silled rain window with Venetian blinds casting chiaroscuro light beams
 * - True 3D-perspective CRT monitor bolted onto a heavy steel wall-mount shelf & angled brackets (NOT floating!)
 *   with coiled coax conduit cable, cooling louvers, and progressive 3-bonk reactions when Kuro flies in from the
 *   LEFT and bonks it 3 times before unlocking glowing "OFFLINE MODE READY ✓"
 * - Left teletype wire machine resting solidly on a 3D newsroom side credenza/table (NOT floating!)
 * - Heroic larger anchor trio (Maya, Leo, Sam) poised behind a 3D slanted broadcast anchor desk & integrated
 *   center mixing/reel-to-reel console with faders, LEDs, braided XLR mic cable, and bluish "EXPORT" cartridge bay!
 */
export const NoirScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
}) => {
  // Transmitter fails right as the Noir broadcast opens (73.0–80.5s) so Kuro flies in from the LEFT,
  // hovers center, notices the static TV, zips up for 3 bonks, pauses after OFFLINE MODE READY ✓, then delivers EXPORT!
  const signalLost = t >= 74.08;
  const flickerDim =
    t >= 73.85 && t < 74.35 ? Math.abs(Math.sin(t * 44)) * 0.34 : 0;

  // Reel-to-reel spools turn smoothly and continuously — physical offline resilience!
  const reelAngle = ((t - 73) * 185) % 360;
  const vuNeedleDeg = -28 + Math.sin(t * 11) * 18 + Math.cos(t * 7.3) * 10;

  // Shared smooth Kuro left-entry -> center hover -> 3x TV bonks -> offline pause -> console export delivery
  const nrKuro = computeNoirKuroState(t);
  const kuroDiveP = nrKuro.kuroDiveP;
  const tapeSlotP = nrKuro.tapeSlotP;
  const offlineReadyP = nrKuro.offlineReadyP;
  const bonkCount = nrKuro.bonkCount;
  const tvJoltY = Math.abs(nrKuro.tvImpactJolt) * 4.4;
  const tvJoltRot = nrKuro.tvImpactJolt * 5.0;
  const exportLit = smoothstep(rangeProgress(t, 79.25, 79.58));

  const kuroX = nrKuro.kuroX;
  const kuroY = nrKuro.kuroY;

  // Teletype paper strip scrolls steadily upward on left credenza
  const tickerScroll = ((t - 73) * 26) % 48;

  // CRT snow static stepped cleanly at 18fps
  const staticFrame = Math.floor(t * 18);

  return (
    <g>
      <defs>
        <linearGradient id={`noir-room-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#13151B" />
          <stop offset="52%" stopColor="#20242C" />
          <stop offset="100%" stopColor="#0E1015" />
        </linearGradient>
        <linearGradient id={`noir-win-rain-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#383F4C" />
          <stop offset="55%" stopColor="#586170" />
          <stop offset="100%" stopColor="#292F39" />
        </linearGradient>
        <linearGradient id={`noir-spot-cone-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.22" />
          <stop offset="55%" stopColor="#CBD5E1" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`noir-crt-shell-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2C313C" />
          <stop offset="55%" stopColor="#1A1D24" />
          <stop offset="100%" stopColor="#101217" />
        </linearGradient>
        <linearGradient id={`noir-crt-side-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0C0E13" />
          <stop offset="100%" stopColor="#1E222B" />
        </linearGradient>
        <linearGradient id={`noir-desk-top-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B404C" />
          <stop offset="100%" stopColor="#272B35" />
        </linearGradient>
        <linearGradient id={`noir-console-face-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2B303B" />
          <stop offset="100%" stopColor="#191C24" />
        </linearGradient>
        <linearGradient id={`noir-export-blue-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E40AF" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <radialGradient id={`noir-studio-halo-${uid}`} cx="50%" cy="48%" r="54%">
          <stop offset="0%" stopColor="#F1F5F9" stopOpacity="0.3" />
          <stop offset="55%" stopColor="#CBD5E1" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0" />
        </radialGradient>
        {/* Perforated 1950s Studio Acoustic Wall Tile Pattern */}
        <pattern id={`noir-acoustic-${uid}`} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="1" fill="#0B0D12" opacity="0.55" />
          <circle cx="10.5" cy="3.5" r="1" fill="#0B0D12" opacity="0.55" />
          <circle cx="3.5" cy="10.5" r="1" fill="#0B0D12" opacity="0.55" />
          <circle cx="10.5" cy="10.5" r="1" fill="#0B0D12" opacity="0.55" />
        </pattern>
        <clipPath id={`noir-studio-win-${uid}`}>
          <rect x="20" y="96" width="192" height="218" rx="3" />
        </clipPath>
        <clipPath id={`noir-crt-screen-${uid}`}>
          <rect x="246" y="136" width="84" height="58" rx="9" />
        </clipPath>
      </defs>

      {/* Overscan Monochrome 1950s Broadcast Studio Walls */}
      <rect x="-50" y="-40" width="460" height="720" fill={`url(#noir-room-${uid})`} />

      {/* Perforated Acoustic Broadcast Wall Tiles & Architectural Studio Dado Rail */}
      <rect x="-40" y="74" width="440" height="260" fill={`url(#noir-acoustic-${uid})`} opacity="0.72" />
      {[84, 152, 220, 288, 352].map((wx) => (
        <line
          key={wx}
          x1={wx}
          y1="74"
          x2={wx}
          y2="462"
          stroke="#2E333E"
          strokeWidth="1.3"
          opacity="0.7"
        />
      ))}
      <rect x="-50" y="332" width="460" height="10" fill="#2A2F3A" stroke="#454C5B" strokeWidth="1.2" />
      <rect x="-50" y="342" width="460" height="130" fill="#171A21" />

      {/* Overhead Studio Pipe Grid & Twin Fresnel Spotlight Fixtures Casting Soft Volumetric Cones */}
      <g>
        <rect x="-40" y="18" width="440" height="5" fill="#323845" />
        <line x1="-40" y1="19" x2="400" y2="19" stroke="#5A6273" strokeWidth="1.2" />
        {/* Left & Right Fresnel Studio Spotlight Cans */}
        {[66, 294].map((lx, li) => (
          <g key={lx}>
            <polygon
              points={`${lx - 14},38 ${lx + 14},38 ${lx + (li === 0 ? 110 : 72)},440 ${lx - (li === 0 ? 72 : 110)},440`}
              fill={`url(#noir-spot-cone-${uid})`}
              opacity={(1 - flickerDim * 0.7).toFixed(2)}
              pointerEvents="none"
            />
            <rect x={lx - 3} y="18" width="6" height="10" fill="#4B5261" />
            <g transform={`translate(${lx} 32) rotate(${li === 0 ? 18 : -18})`}>
              <rect x="-12" y="-7" width="24" height="15" rx="3" fill="#1A1E26" stroke="#646C7A" strokeWidth="1.6" />
              <line x1="-15" y1="8" x2="15" y2="8" stroke="#94A3B8" strokeWidth="2.2" />
              <ellipse cx="0" cy="8.5" rx="8.5" ry="2.2" fill="#F8FAFC" opacity="0.82" />
            </g>
          </g>
        ))}
      </g>

      {/* 3D Depth-Boxed Suspended 1950s Studio "ON AIR" / "TX OFFLINE" Lightbox */}
      <g transform="translate(180 54)">
        {/* Steel Conduit Drop Rods */}
        <line x1="-40" y1="-36" x2="-40" y2="-16" stroke="#646C7A" strokeWidth="2.6" />
        <line x1="40" y1="-36" x2="40" y2="-16" stroke="#646C7A" strokeWidth="2.6" />
        {/* 3D Top Bevel & Right Side Depth Cheek */}
        <polygon points="-58,-15 58,-15 63,-19 -53,-19" fill="#3B4250" />
        <polygon points="58,-15 63,-19 63,11 58,15" fill="#1E222B" />
        <polygon points="-58,15 58,15 63,11 -53,11" fill="#0B0D11" />
        {/* Main Front Metal Housing */}
        <rect x="-58" y="-15" width="116" height="30" rx="4" fill="#111319" stroke="#6C7587" strokeWidth="2" />
        <rect
          x="-51"
          y="-9.5"
          width="102"
          height="19"
          rx="2.5"
          fill={signalLost && offlineReadyP < 0.2 ? "#1A1E26" : offlineReadyP >= 0.2 ? "#17335C" : "#E2E8F0"}
          stroke={offlineReadyP >= 0.2 ? "#38BDF8" : "#475569"}
          strokeWidth="1.1"
          opacity={signalLost && offlineReadyP < 0.2 ? "0.9" : (0.94 - flickerDim).toFixed(2)}
        />
        <text
          x="0"
          y="3.5"
          fill={signalLost && offlineReadyP < 0.2 ? "#5A6273" : offlineReadyP >= 0.2 ? "#E0F2FE" : "#0F1117"}
          fontSize="9"
          fontWeight="900"
          letterSpacing="1.6"
          textAnchor="middle"
          fontFamily="monospace"
        >
          {offlineReadyP >= 0.2 ? "LOCAL TAPE" : signalLost ? "TX OFFLINE" : "ON AIR"}
        </text>
      </g>

      {/* Recessed Rainy Studio Window with True 3D Jambs, Deep Sill & Venetian Blinds */}
      <g>
        {/* Outer Recessed Wall Frame & Deep 3D Window Sill */}
        <rect x="14" y="90" width="204" height="230" rx="5" fill="#0B0D11" stroke="#4A5262" strokeWidth="3" />
        {/* 3D Inner Top & Left Recessed Jamb Depth */}
        <polygon points="16,92 216,92 212,96 20,96" fill="#2A2F3A" />
        <polygon points="16,92 20,96 20,314 16,318" fill="#1F242D" />
        <g clipPath={`url(#noir-studio-win-${uid})`}>
          <rect x="20" y="96" width="192" height="218" fill={`url(#noir-win-rain-${uid})`} />

          {/* Distant Rainy 1950s City Skyline Silhouette Outside Window */}
          <path
            d="M 20 314 L 20 226 L 42 226 L 42 194 L 74 194 L 74 240 L 102 240 L 102 182 L 138 182 L 138 232 L 168 232 L 168 204 L 212 204 L 212 314 Z"
            fill="#1F242E"
            opacity="0.74"
          />

          {/* Diagonal Noir Rain Streaks Pouring Outside Glass */}
          {Array.from({ length: 22 }, (_, i) => {
            const rx = ((seededRand(i * 13 + 1) * 212 + t * 72) % 212) + 12;
            const ry = ((seededRand(i * 19 + 4) * 224 + t * 285) % 224) + 88;
            const len = 14 + (i % 3) * 7;
            return (
              <line
                key={i}
                x1={rx.toFixed(1)}
                y1={ry.toFixed(1)}
                x2={(rx - len * 0.32).toFixed(1)}
                y2={(ry + len).toFixed(1)}
                stroke="#E2E8F0"
                strokeWidth={i % 4 === 0 ? "1.3" : "0.8"}
                opacity="0.46"
              />
            );
          })}

          {/* Crisp Horizontal Venetian Blind Slats + Pull Cords */}
          {Array.from({ length: 13 }, (_, bi) => (
            <rect
              key={bi}
              x="20"
              y={100 + bi * 16}
              width="192"
              height="6.2"
              fill="#13161C"
              opacity="0.88"
            />
          ))}
          <line x1="62" y1="96" x2="62" y2="314" stroke="#363B47" strokeWidth="1.4" />
          <line x1="170" y1="96" x2="170" y2="314" stroke="#363B47" strokeWidth="1.4" />
        </g>
        {/* Protruding 3D Wooden/Slate Window Sill With Underside Shadow */}
        <polygon points="10,316 222,316 226,324 6,324" fill="#3B4250" stroke="#5B6374" strokeWidth="1.3" />
        <rect x="6" y="324" width="220" height="5" fill="#181B22" />
      </g>

      {/* Slanted Venetian Blind Chiaroscuro Light Beams Across Studio Wall & Hosts */}
      <g opacity={(0.11 - flickerDim * 0.09).toFixed(2)} pointerEvents="none">
        {[0, 1, 2, 3, 4].map((bi) => (
          <polygon
            key={bi}
            points={`24,${116 + bi * 34} 210,${116 + bi * 34} 336,${218 + bi * 34} 104,${218 + bi * 34}`}
            fill="#F8FAFC"
          />
        ))}
      </g>

      {/* Backlit Silver Studio Rim Halo Lifting Contrast Behind Black Fedoras */}
      <rect x="-20" y="210" width="400" height="250" fill={`url(#noir-studio-halo-${uid})`} />

      {/* ===================================================================== */}
      {/* 3D STEEL WALL-MOUNT SHELF + 3D PERSPECTIVE CRT MONITOR (NOT FLOATING!) */}
      {/* ===================================================================== */}
      <g>
        {/* Coiled Broadcast Coax/Power Cable Running Into Wall Conduit Box */}
        <path
          d="M 232 198 C 218 228, 226 266, 246 286 C 258 298, 272 294, 286 306"
          fill="none"
          stroke="#0D1015"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <path
          d="M 232 198 C 218 228, 226 266, 246 286 C 258 298, 272 294, 286 306"
          fill="none"
          stroke="#3E4554"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <rect x="282" y="298" width="16" height="22" rx="2" fill="#2A303B" stroke="#525B6B" strokeWidth="1.4" />

        {/* Heavy Bolted Steel Wall Bracket Plate & Twin Angled Support Gussets */}
        <rect x="234" y="220" width="114" height="10" fill="#252A34" stroke="#525A69" strokeWidth="1.5" />
        {/* Left & Right Heavy Angled Steel Wall Gusset Struts */}
        <polygon points="244,228 256,228 244,274 236,274" fill="#1C2028" stroke="#474F5E" strokeWidth="1.3" />
        <polygon points="326,228 338,228 338,274 328,274" fill="#171A22" stroke="#474F5E" strokeWidth="1.3" />
        <line x1="244" y1="266" x2="274" y2="228" stroke="#5B6374" strokeWidth="2.8" />
        <line x1="330" y1="266" x2="300" y2="228" stroke="#4A5261" strokeWidth="2.8" />
        {/* Mounting Plate Bolts */}
        {[240, 333].map((bx) => (
          <g key={bx}>
            <circle cx={bx} cy="242" r="2.2" fill="#8C95A6" />
            <circle cx={bx} cy="264" r="2.2" fill="#8C95A6" />
          </g>
        ))}

        {/* 3D Perspective Heavy Steel Shelf Platform Directly Supporting CRT Monitor */}
        <polygon
          points="222,216 350,216 344,225 228,225"
          fill="#4A5262"
          stroke="#7A8496"
          strokeWidth="1.4"
        />
        <rect x="228" y="225" width="116" height="6" fill="#232832" stroke="#4E5666" strokeWidth="1.2" />
        {/* Contact Shadow Cast By CRT Onto Steel Shelf */}
        <ellipse cx="284" cy="220" rx="52" ry="4" fill="#07080B" opacity="0.65" />

        {/* 3D Perspective Vintage Bakelite CRT Monitor (Jolts Physically on All 3 Bonks!) */}
        <g
          transform={`translate(286 ${(172 + tvJoltY).toFixed(1)}) rotate(${tvJoltRot.toFixed(2)}) translate(-286 -172)`}
        >
          {/* Classic Rabbit-Ear V-Antennas Mounted on 3D Top Cap (Wobble on Each Bonk!) */}
          <ellipse cx="286" cy="118" rx="12" ry="3.5" fill="#2B303B" stroke="#646C7A" strokeWidth="1.2" />
          <line
            x1="280"
            y1="118"
            x2={(258 + nrKuro.tvImpactJolt * 10).toFixed(1)}
            y2="98"
            stroke="#8E97A8"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="292"
            y1="118"
            x2={(314 + nrKuro.tvImpactJolt * 10).toFixed(1)}
            y2="98"
            stroke="#8E97A8"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx={(258 + nrKuro.tvImpactJolt * 10).toFixed(1)} cy="98" r="2.4" fill="#E2E8F0" />
          <circle cx={(314 + nrKuro.tvImpactJolt * 10).toFixed(1)} cy="98" r="2.4" fill="#E2E8F0" />

          {/* 3D Perspective Left Side Housing Cheek + Top Roof Bevel (True Box Depth!) */}
          <polygon
            points="222,126 238,118 338,118 344,126"
            fill="#343A47"
            stroke="#6C7587"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="222,126 238,118 238,214 222,220"
            fill={`url(#noir-crt-side-${uid})`}
            stroke="#4E5666"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Side Cooling Ventilation Louvers on Left 3D Housing Cheek */}
          {[0, 1, 2, 3, 4, 5].map((vi) => (
            <line
              key={vi}
              x1="225"
              y1={140 + vi * 10}
              x2="234"
              y2={136 + vi * 10}
              stroke="#07080B"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          ))}

          {/* Main Heavy 3D Front Bezel Housing */}
          <rect
            x="234"
            y="124"
            width="110"
            height="96"
            rx="10"
            fill={`url(#noir-crt-shell-${uid})`}
            stroke="#646C7C"
            strokeWidth="2.2"
          />
          {/* Deeply Recessed CRT Tube Mask */}
          <rect x="240" y="130" width="96" height="70" rx="10" fill="#080A0D" stroke="#3B4250" strokeWidth="1.8" />

          {/* Tally Status LED + Rotary Tuning Dials + Speaker Louvers Along Lower Front Bezel */}
          <circle
            cx="248"
            cy="209"
            r="3"
            fill={offlineReadyP > 0.3 ? "#38BDF8" : signalLost ? "#EF4444" : "#22C55E"}
          />
          <circle cx="261" cy="209" r="5" fill="#2A303C" stroke="#858E9E" strokeWidth="1.4" />
          <line x1="261" y1="205" x2="263" y2="209" stroke="#CBD5E1" strokeWidth="1.2" />
          <circle cx="276" cy="209" r="5" fill="#2A303C" stroke="#858E9E" strokeWidth="1.4" />
          <line x1="276" y1="205" x2="274" y2="209" stroke="#CBD5E1" strokeWidth="1.2" />
          <rect x="290" y="204.5" width="44" height="9" rx="2" fill="#171A22" stroke="#3B4250" strokeWidth="1" />
          {[0, 1, 2, 3, 4, 5].map((gi) => (
            <line key={gi} x1={294 + gi * 7} y1="206" x2={294 + gi * 7} y2="212" stroke="#525B6B" strokeWidth="1.5" />
          ))}

          {/* Clipped Curved CRT Phosphor Glass Screen */}
          <g clipPath={`url(#noir-crt-screen-${uid})`}>
            <rect x="246" y="136" width="84" height="58" fill="#171C24" />

            {!signalLost ? (
              <g>
                {/* Live 1950s Monochrome Test Bars + Oscilloscope Waveform */}
                {[0, 1, 2, 3, 4].map((bi) => (
                  <rect
                    key={bi}
                    x={246 + bi * 17}
                    y="136"
                    width="17"
                    height="16"
                    fill={["#CBD5E1", "#94A3B8", "#64748B", "#475569", "#334155"][bi]}
                    opacity="0.72"
                  />
                ))}
                <path
                  d={`M 248 170 Q 262 ${(160 + Math.sin(t * 14) * 9).toFixed(1)} 276 170 T 304 170 T 328 170`}
                  fill="none"
                  stroke="#F8FAFC"
                  strokeWidth="2"
                />
                <text
                  x="288"
                  y="188"
                  fill="#E2E8F0"
                  fontSize="6.5"
                  fontWeight="800"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  LIVE SIGNAL
                </text>
              </g>
            ) : offlineReadyP < 0.08 ? (
              <g>
                {/* Progressive 3-Bonk CRT Reaction: 0=NO SIGNAL -> 1=STATIC TEAR -> 2=SYNC/TEST BARS! */}
                {bonkCount === 2 && (
                  <g opacity="0.65">
                    {[0, 1, 2, 3, 4, 5].map((bi) => (
                      <rect
                        key={bi}
                        x={246 + bi * 14}
                        y="136"
                        width="14"
                        height="58"
                        fill={["#E2E8F0", "#38BDF8", "#94A3B8", "#1E3A8A", "#CBD5E1", "#334155"][bi]}
                      />
                    ))}
                  </g>
                )}
                {Array.from({ length: bonkCount === 1 ? 36 : 26 }, (_, si) => {
                  const sx = 246 + seededRand(staticFrame * 13 + si * 7) * 76;
                  const sy = 136 + seededRand(staticFrame * 17 + si * 11) * 54;
                  const sw = (bonkCount >= 1 ? 8 : 4) + seededRand(staticFrame + si) * 18;
                  return (
                    <rect
                      key={si}
                      x={sx.toFixed(1)}
                      y={sy.toFixed(1)}
                      width={sw.toFixed(1)}
                      height={bonkCount === 1 ? "3.8" : "3"}
                      fill={si % 3 === 0 && bonkCount === 2 ? "#7DD3FC" : si % 2 === 0 ? "#E2E8F0" : "#64748B"}
                      opacity={bonkCount === 2 ? "0.42" : "0.6"}
                    />
                  );
                })}
                <rect x="252" y="153" width="72" height="23" rx="3" fill="#090B0F" opacity="0.9" />
                <text
                  x="288"
                  y="168"
                  fill={bonkCount === 2 ? "#7DD3FC" : "#FAF7F2"}
                  fontSize="8.5"
                  fontWeight="900"
                  letterSpacing="0.7"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {bonkCount === 0
                    ? "NO SIGNAL"
                    : bonkCount === 1
                      ? "SYNC ERR!"
                      : "TUNING..."}
                </text>
              </g>
            ) : (
              <g opacity={offlineReadyP.toFixed(2)}>
                {/* Fixed After Kuro's 3rd Bonk -> Crisp Glowing OFFLINE MODE READY ✓! */}
                <rect x="246" y="136" width="84" height="58" fill="#0D192B" />
                <circle cx="288" cy="151" r="8" fill="#2563EB" stroke="#7DD3FC" strokeWidth="1.4" />
                <path
                  d="M 284 151 L 286.8 153.8 L 292.5 148"
                  fill="none"
                  stroke="#FAF7F2"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  x="288"
                  y="172"
                  fill="#7DD3FC"
                  fontSize="7.3"
                  fontWeight="900"
                  letterSpacing="0.6"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  OFFLINE MODE
                </text>
                <text
                  x="288"
                  y="184"
                  fill="#FAF7F2"
                  fontSize="8.2"
                  fontWeight="900"
                  letterSpacing="0.9"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  READY ✓
                </text>
              </g>
            )}

            {/* Brief CRT Phosphor Horizontal Sync Flash On Each Bonk */}
            {nrKuro.tvImpactBurst > 0.08 && (
              <rect
                x="246"
                y={(158 + nrKuro.tvImpactJolt * 12).toFixed(1)}
                width="84"
                height="7"
                fill="#FFFFFF"
                opacity={(nrKuro.tvImpactBurst * 0.78).toFixed(2)}
              />
            )}

            {/* Curved Glass Highlight Reflection + CRT Scanlines */}
            <path
              d="M 250 140 Q 270 137 294 140 L 252 162 Z"
              fill="#FFFFFF"
              opacity="0.09"
            />
            {Array.from({ length: 15 }, (_, li) => (
              <line
                key={li}
                x1="246"
                y1={138 + li * 4}
                x2="330"
                y2={138 + li * 4}
                stroke="#000000"
                strokeOpacity="0.28"
                strokeWidth="1"
              />
            ))}
          </g>

          {/* Comic Impact Rays & Sparks Bursting Around TV Roof On Each of the 3 Bonks! */}
          {nrKuro.tvImpactBurst > 0.02 && (
            <g opacity={nrKuro.tvImpactBurst.toFixed(2)} pointerEvents="none">
              {[
                { x1: 252, y1: 114, x2: 238, y2: 103, col: SHOWCASE_PALETTE.gold },
                { x1: 270, y1: 109, x2: 263, y2: 92, col: "#7DD3FC" },
                { x1: 304, y1: 109, x2: 311, y2: 92, col: "#7DD3FC" },
                { x1: 322, y1: 114, x2: 336, y2: 103, col: SHOWCASE_PALETTE.gold },
              ].map((ray, ri) => (
                <line
                  key={ri}
                  x1={ray.x1}
                  y1={ray.y1}
                  x2={ray.x2}
                  y2={ray.y2}
                  stroke={ray.col}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              ))}
              <ellipse
                cx="286"
                cy="118"
                rx={(14 + (1 - nrKuro.tvImpactBurst) * 26).toFixed(1)}
                ry="4.5"
                fill="none"
                stroke="#7DD3FC"
                strokeWidth="2"
              />
            </g>
          )}
        </g>
      </g>

      {/* ===================================================================== */}
      {/* LEFT TELETYPE MACHINE ON SOLID 3D NEWSROOM CREDENZA/TABLE (GROUNDED!) */}
      {/* ===================================================================== */}
      <g>
        {/* 3D Side Credenza Steel Legs Extending Solidly Behind Anchor Desk */}
        <rect x="6" y="402" width="6" height="68" fill="#1C2028" stroke="#474F5E" strokeWidth="1" />
        <rect x="62" y="402" width="6" height="68" fill="#14171E" stroke="#3F4756" strokeWidth="1" />
        {/* 3D Credenza Cabinet Box with Drawer & Chrome Pull */}
        <polygon points="-4,376 74,376 68,384 -4,384" fill="#3B4250" stroke="#646C7C" strokeWidth="1.3" />
        <rect x="-4" y="384" width="72" height="24" fill="#232731" stroke="#4E5666" strokeWidth="1.4" />
        <rect x="4" y="389" width="56" height="14" rx="1.5" fill="#1A1E26" stroke="#424957" strokeWidth="1" />
        <rect x="24" y="394.5" width="16" height="3" rx="1.5" fill="#94A3B8" />
        {/* Contact Shadow Directly Beneath Teletype Chassis */}
        <ellipse cx="33" cy="380" rx="28" ry="3.5" fill="#07080B" opacity="0.65" />

        {/* 3D Clacking 1950s Teletype Wire Machine Sitting Firmly On Credenza */}
        <g transform="translate(6 318)">
          {/* Scrolling White Wire Ticker Paper Strip Feeding Out Top */}
          <rect x="8" y="-34" width="38" height="44" rx="2" fill="#E5E7EB" stroke="#94A3B8" strokeWidth="0.9" />
          {[0, 1, 2, 3, 4].map((li) => {
            const ly = -28 + ((li * 9 - tickerScroll + 48) % 42);
            return (
              <line
                key={li}
                x1="13"
                y1={ly.toFixed(1)}
                x2={li % 2 === 0 ? "41" : "34"}
                y2={ly.toFixed(1)}
                stroke="#374151"
                strokeWidth="1.6"
              />
            );
          })}
          {/* 3D Top Sloped Platen & Side Depth Panel */}
          <polygon points="0,8 54,8 59,3 5,3" fill="#3E4452" stroke="#646C7A" strokeWidth="1.2" />
          <polygon points="54,8 59,3 59,57 54,62" fill="#1A1E26" stroke="#474F5E" strokeWidth="1.2" />
          <rect x="0" y="8" width="54" height="54" rx="5" fill="#2A2F3A" stroke="#5B6374" strokeWidth="1.8" />
          <rect x="6" y="16" width="42" height="14" rx="2" fill="#14171E" stroke="#3C4352" strokeWidth="1" />
          <rect x="8" y="36" width="38" height="18" rx="3" fill="#3B414F" stroke="#525A69" strokeWidth="1" />
          {/* Little Mechanical Teletype Key Rows */}
          {[0, 1, 2, 3, 4].map((ki) => (
            <rect key={ki} x={11 + ki * 6.8} y="41" width="4.5" height="4" rx="0.8" fill="#CBD5E1" opacity="0.7" />
          ))}
        </g>
      </g>

      {/* ===================================================================== */}
      {/* HEROIC BIGGER NOIR ANCHOR TRIO BEHIND THE BROADCAST DESK!             */}
      {/* Maya: Blue lapel pin | Leo: Orange necktie | Sam: Emerald bow tie     */}
      {/* ===================================================================== */}
      <ArticulatedCharacter
        actorKey="maya"
        x={74}
        y={518}
        scale={1.54}
        t={t}
        action="noir_brace"
        phase={0.3}
        styleMode="noir"
        cast="noir"
        facing={1}
        isSpeaking={activeSpeaker === "Maya" || (voiceEnergies ? voiceEnergies.maya >= 0.08 : false)}
        voiceEnergy={voiceEnergies?.maya}
      />
      <ArticulatedCharacter
        actorKey="leo"
        x={180}
        y={520}
        scale={1.58}
        t={t}
        action="noir_brace"
        phase={1.5}
        styleMode="noir"
        cast="noir"
        facing={1}
        isSpeaking={activeSpeaker === "Leo" || (voiceEnergies ? voiceEnergies.leo >= 0.08 : false)}
        voiceEnergy={voiceEnergies?.leo}
      />
      <ArticulatedCharacter
        actorKey="sam"
        x={286}
        y={518}
        scale={1.54}
        t={t}
        action="noir_brace"
        phase={2.8}
        styleMode="noir"
        cast="noir"
        facing={-1}
        isSpeaking={activeSpeaker === "Sam" || (voiceEnergies ? voiceEnergies.sam >= 0.08 : false)}
        voiceEnergy={voiceEnergies?.sam}
      />

      {/* ===================================================================== */}
      {/* UNIFIED 3D BROADCAST ANCHOR DESK + INTEGRATED SLANTED MIXING CONSOLE! */}
      {/* ===================================================================== */}
      <g>
        {/* 3D Perspective Broad Broadcast Anchor Desk Top & Beveled Front Fascia */}
        <polygon
          points="-40,446 400,446 420,480 -60,480"
          fill={`url(#noir-desk-top-${uid})`}
          stroke="#646C7C"
          strokeWidth="2"
        />
        {/* Sunlit Specular Rim Along Desk Front Edge */}
        <line x1="-50" y1="480" x2="410" y2="480" stroke="#8C96A8" strokeWidth="2.2" />
        {/* Deep Desk Apron & Brushed Chrome Architectural Trim Stripes */}
        <rect x="-50" y="480" width="460" height="200" fill="#161920" />
        <rect x="-50" y="480" width="460" height="7" fill="#3B4250" />
        <line x1="-40" y1="506" x2="400" y2="506" stroke="#646C7C" strokeWidth="2.2" opacity="0.6" />
        <line x1="-40" y1="514" x2="400" y2="514" stroke="#474E5C" strokeWidth="1.2" opacity="0.5" />

        {/* Left Desk Wing: Newsroom Press Scripts, Coffee Mug & Braided XLR Mic Cable */}
        <g transform="translate(8 452)">
          <polygon points="0,14 42,10 49,25 7,29" fill="#D5DBE5" stroke="#64748B" strokeWidth="0.9" />
          <line x1="8" y1="16" x2="34" y2="13.5" stroke="#4B5563" strokeWidth="1.4" />
          <line x1="10" y1="21" x2="32" y2="19" stroke="#4B5563" strokeWidth="1.4" />
        </g>

        {/* Braided Black XLR Microphone Cord Curving Naturally From KURO Mic Into Center Console! */}
        <path
          d="M 80 462 C 88 475, 102 478, 114 472"
          fill="none"
          stroke="#0B0D12"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M 80 462 C 88 475, 102 478, 114 472"
          fill="none"
          stroke="#525A6B"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Classic Chrome "KURO" Ribbon Broadcast Mic */}
        <g transform="translate(68 400)">
          <ellipse cx="0" cy="63" rx="18" ry="6" fill="#15181F" stroke="#768094" strokeWidth="1.6" />
          <rect x="-3" y="34" width="6" height="29" fill="#94A3B8" />
          <rect x="-18" y="34" width="36" height="14" rx="2.5" fill="#101217" stroke="#CBD5E1" strokeWidth="1.4" />
          <text
            x="0"
            y="43.5"
            fill="#FAF7F2"
            fontSize="6.8"
            fontWeight="900"
            letterSpacing="0.9"
            textAnchor="middle"
            fontFamily="monospace"
          >
            KURO
          </text>
          <rect x="-11" y="4" width="22" height="30" rx="11" fill="#CBD5E1" stroke="#475569" strokeWidth="1.8" />
          {[10, 15, 20, 25].map((my) => (
            <line key={my} x1="-9" y1={my} x2="9" y2={my} stroke="#334155" strokeWidth="1.6" />
          ))}
          <path d="M -14 18 Q -14 34 0 34 Q 14 34 14 18" fill="none" stroke="#94A3B8" strokeWidth="2.2" />
        </g>

        {/* Right Desk Wing: Ceramic Broadcast Coffee Mug + Vintage Bakelite Rotary Telephone */}
        <g transform="translate(274 452)">
          <rect x="0" y="4" width="13" height="15" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="1.3" />
          <path d="M 13 7 Q 18 7 18 11.5 Q 18 16 13 16" fill="none" stroke="#CBD5E1" strokeWidth="2" />
          <ellipse cx="6.5" cy="4.5" rx="6" ry="2.2" fill="#27201C" />
        </g>
        <g transform="translate(314 440)">
          <path d="M -20 26 L -15 4 L 15 4 L 20 26 Z" fill="#111318" stroke="#525B6B" strokeWidth="1.6" />
          <circle cx="0" cy="17" r="7.5" fill="#D5DBE5" stroke="#2D323E" strokeWidth="1.6" />
          <circle cx="0" cy="17" r="3" fill="#14171E" />
          <path d="M -22 5 Q 0 -7 22 5 L 18 10 Q 0 1 -18 10 Z" fill="#1A1E26" stroke="#646C7A" strokeWidth="1.4" />
          <circle cx="-20" cy="6.5" r="4.5" fill="#232833" />
          <circle cx="20" cy="6.5" r="4.5" fill="#232833" />
        </g>

        {/* ================================================================= */}
        {/* INTEGRATED 3D SLANTED MIXING & REEL-TO-REEL CONSOLE (Centered!)   */}
        {/* ================================================================= */}
        <g transform="translate(96 448)">
          {/* Grounded Contact Shadow Along Desk Seam */}
          <polygon points="-10,118 178,118 172,126 -4,126" fill="#07080B" opacity="0.65" />

          {/* 3D Slanted Brushed-Aluminum Console Side Cheeks (Perspective Trapezoid!) */}
          <polygon
            points="6,0 162,0 174,116 -6,116"
            fill={`url(#noir-console-face-${uid})`}
            stroke="#7A8496"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Left & Right Heavy Angled Console End-Cheeks */}
          <polygon points="6,0 14,0 6,116 -6,116" fill="#3B4252" stroke="#646C7C" strokeWidth="1.2" />
          <polygon points="154,0 162,0 174,116 162,116" fill="#1F242E" stroke="#525A6B" strokeWidth="1.2" />
          {/* Top Metallic Bevel Lip */}
          <polygon points="6,0 162,0 158,-6 10,-6" fill="#525B6E" stroke="#858FA3" strokeWidth="1.2" />

          {/* Left Channel Strip: Broadcast Mixing Faders & Live Green/Blue LEDs */}
          <g transform="translate(14 14)">
            <rect x="0" y="0" width="22" height="92" rx="3" fill="#12151C" stroke="#3F4756" strokeWidth="1.1" />
            {[6, 15].map((fx, fi) => {
              const faderY = 34 + Math.sin(t * 2.4 + fi * 2.1) * 14;
              return (
                <g key={fx}>
                  <circle cx={fx} cy="9" r="2" fill={fi === 0 ? "#22C55E" : "#38BDF8"} />
                  <line x1={fx} y1="18" x2={fx} y2="82" stroke="#3B4250" strokeWidth="2" strokeLinecap="round" />
                  <rect
                    x={fx - 3.5}
                    y={faderY.toFixed(1)}
                    width="7"
                    height="10"
                    rx="1.2"
                    fill="#CBD5E1"
                    stroke="#1E222B"
                    strokeWidth="1"
                  />
                  <line x1={fx - 2.5} y1={(faderY + 5).toFixed(1)} x2={fx + 2.5} y2={(faderY + 5).toFixed(1)} stroke="#1E222B" strokeWidth="1" />
                </g>
              );
            })}
          </g>

          {/* Right Channel Strip: Rotary Trim Pots & Broadcast Tally Switches */}
          <g transform="translate(132 14)">
            <rect x="0" y="0" width="22" height="92" rx="3" fill="#12151C" stroke="#3F4756" strokeWidth="1.1" />
            {[16, 36, 56].map((ky, ki) => (
              <g key={ky}>
                <circle cx="11" cy={ky} r="5.5" fill="#2A303C" stroke="#858E9E" strokeWidth="1.2" />
                <line
                  x1="11"
                  y1={ky}
                  x2={11 + (ki === 1 ? -3 : 3)}
                  y2={ky - 3.5}
                  stroke="#F8FAFC"
                  strokeWidth="1.2"
                />
              </g>
            ))}
            <rect x="5" y="72" width="12" height="6" rx="1.5" fill={exportLit > 0.3 ? "#38BDF8" : "#475569"} />
            <rect x="5" y="81" width="12" height="6" rx="1.5" fill="#22C55E" opacity="0.85" />
          </g>

          {/* Recessed Central Reel-to-Reel Transport Bay */}
          <rect x="40" y="8" width="88" height="58" rx="4" fill="#11141B" stroke="#4E5666" strokeWidth="1.4" />
          <path d="M 60 35 L 50 59 L 118 59 L 108 35" fill="none" stroke="#94A3B8" strokeWidth="1.5" />

          {/* LEFT SPINNING REEL (Continuously Spinning!) */}
          <g transform={`translate(62 35) rotate(${reelAngle.toFixed(1)})`}>
            <circle cx="0" cy="0" r="18.5" fill="#3B414F" stroke="#CBD5E1" strokeWidth="2" />
            <circle cx="0" cy="0" r="12" fill="#161A22" />
            {[0, 120, 240].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <path d="M -3 -5 L 3 -5 L 4.5 -16 L -4.5 -16 Z" fill="#11141A" />
              </g>
            ))}
            <circle cx="0" cy="0" r="4.5" fill="#E2E8F0" />
            <circle cx="0" cy="0" r="1.8" fill="#1E222B" />
          </g>

          {/* RIGHT SPINNING REEL */}
          <g transform={`translate(106 35) rotate(${(reelAngle * 1.12).toFixed(1)})`}>
            <circle cx="0" cy="0" r="18.5" fill="#3B414F" stroke="#CBD5E1" strokeWidth="2" />
            <circle cx="0" cy="0" r="12" fill="#161A22" />
            {[0, 120, 240].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <path d="M -3 -5 L 3 -5 L 4.5 -16 L -4.5 -16 Z" fill="#11141A" />
              </g>
            ))}
            <circle cx="0" cy="0" r="4.5" fill="#E2E8F0" />
            <circle cx="0" cy="0" r="1.8" fill="#1E222B" />
          </g>

          {/* Chrome Tape Head & Pinch Rollers */}
          <rect x="74" y="54" width="20" height="9" rx="2" fill="#94A3B8" />
          <circle cx="52" cy="58" r="2.8" fill="#CBD5E1" />
          <circle cx="116" cy="58" r="2.8" fill="#CBD5E1" />

          {/* Lower Console Control Panel: Illuminated VU Meter + Bluish EXPORT Cartridge Bay */}
          <rect x="40" y="72" width="38" height="32" rx="3.5" fill="#0E1117" stroke="#525A69" strokeWidth="1.2" />
          <path d="M 45 93 Q 59 78 73 93" fill="none" stroke="#CBD5E1" strokeWidth="1.3" />
          <line
            x1="59"
            y1="98"
            x2={(59 + Math.sin((vuNeedleDeg * Math.PI) / 180) * 14).toFixed(1)}
            y2={(98 - Math.cos((vuNeedleDeg * Math.PI) / 180) * 14).toFixed(1)}
            stroke={SHOWCASE_PALETTE.cyan}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <text x="59" y="80" fill="#94A3B8" fontSize="4.8" fontWeight="800" textAnchor="middle" fontFamily="monospace">
            VU TAPE
          </text>

          {/* Tape Cartridge Bay Directly Beside VU Meter */}
          <rect
            x="82"
            y="72"
            width="46"
            height="32"
            rx="3.5"
            fill="#0F1117"
            stroke={exportLit > 0.3 ? "#38BDF8" : "#525A69"}
            strokeWidth="1.6"
          />
          {tapeSlotP > 0.02 ? (
            <g
              transform={`translate(105 ${lerp(56, 88, tapeSlotP).toFixed(1)})`}
              opacity={clamp(tapeSlotP * 1.4, 0, 1)}
            >
              <rect
                x="-21"
                y="-11"
                width="42"
                height="22"
                rx="3.5"
                fill={`url(#noir-export-blue-${uid})`}
                stroke="#BAE6FD"
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="2.8"
                fill="#FAF7F2"
                fontSize="6.6"
                fontWeight="900"
                letterSpacing="0.5"
                textAnchor="middle"
                fontFamily="monospace"
              >
                EXPORT
              </text>
            </g>
          ) : (
            <text x="105" y="90" fill="#64748B" fontSize="5.4" fontWeight="800" textAnchor="middle" fontFamily="monospace">
              EXPORT BAY
            </text>
          )}

          {/* Sleek Glowing Bluish EXPORT READY Confirmation Pill Above Centered Console */}
          {exportLit > 0.05 && (
            <g opacity={exportLit} transform="translate(84 -15)">
              <rect
                x="-58"
                y="-11"
                width="116"
                height="22"
                rx="6.5"
                fill={`url(#noir-export-blue-${uid})`}
                stroke="#BAE6FD"
                strokeWidth="1.5"
              />
              <path
                d="M -45 1 L -42 -2.5 L -39 1 M -42 -2.5 L -42 3.8 M -46 5.6 L -38 5.6"
                fill="none"
                stroke="#FAF7F2"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="6"
                y="3.2"
                fill="#FAF7F2"
                fontSize="7.8"
                fontWeight="900"
                letterSpacing="0.6"
                textAnchor="middle"
                fontFamily="monospace"
              >
                EXPORT READY ✓
              </text>
            </g>
          )}
        </g>
      </g>

      {/* Monochrome Noir Kuro Entering From LEFT -> 3x TV Bonks -> Swooping Down Carrying Bluish EXPORT Sign! */}
      {nrKuro.visible && (
        <g>
          {nrKuro.exportHoldP > 0.03 && (
            <g
              transform={`translate(${(kuroX - 18).toFixed(1)} ${(kuroY + 18).toFixed(1)}) rotate(${lerp(-10, 0, kuroDiveP).toFixed(1)})`}
              opacity={nrKuro.exportHoldP.toFixed(2)}
            >
              <rect x="-32" y="-13" width="64" height="26" rx="7" fill="#38BDF8" opacity="0.28" />
              <rect
                x="-29"
                y="-11"
                width="58"
                height="22"
                rx="5"
                fill={`url(#noir-export-blue-${uid})`}
                stroke="#E0F2FE"
                strokeWidth="1.5"
              />
              <rect x="-26" y="-8.5" width="52" height="4.5" rx="2" fill="#FFFFFF" opacity="0.2" />
              <path
                d="M -21 0.5 L -18 -3 L -15 0.5 M -18 -3 L -18 3.2 M -22 5.2 L -14 5.2"
                fill="none"
                stroke="#FAF7F2"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="6"
                y="3"
                fill="#FAF7F2"
                fontSize="7.2"
                fontWeight="900"
                letterSpacing="0.7"
                textAnchor="middle"
                fontFamily="monospace"
              >
                EXPORT
              </text>
            </g>
          )}
          {/* Dynamic Swooping Trail on Left Entry, Zip-to-TV, & Console Export Delivery */}
          {((nrKuro.enterFromLeftP > 0.05 && nrKuro.enterFromLeftP < 0.94) ||
            (nrKuro.zipToTvP > 0.05 && nrKuro.zipToTvP < 0.94) ||
            (kuroDiveP > 0.08 && tapeSlotP < 0.85)) && (
            <KuroMotionTrail
              headX={kuroX}
              headY={kuroY - 2}
              tailX={kuroDiveP > 0.08 ? kuroX + 54 : kuroX - 62}
              tailY={kuroDiveP > 0.08 ? kuroY - 76 : kuroY + 24}
              ctrlX={kuroDiveP > 0.08 ? kuroX + 36 : kuroX - 28}
              ctrlY={kuroDiveP > 0.08 ? kuroY - 34 : kuroY + 6}
              t={t}
              maxHalfWidth={7.2}
              renderStyle="noir"
              sparkleDensity={0.72}
              intensity={0.84 * (1 - tapeSlotP * 0.7)}
            />
          )}
          {!hideKuroActor && (
            <ShowcaseKuroActor
              x={kuroX}
              y={kuroY}
              scale={0.68}
              t={t}
              action={nrKuro.action}
              localP={kuroDiveP}
              yawDeg={nrKuro.yawDeg}
              pitchDeg={nrKuro.pitchDeg}
              rotation={nrKuro.rollDeg}
              expression={nrKuro.expression}
              renderStyle="noir"
            />
          )}
        </g>
      )}

      {/* Subtle 1950s Film-Noir Chiaroscuro Vignette */}
      <rect
        x="-12"
        y="-12"
        width="384"
        height="664"
        fill="none"
        stroke="#050608"
        strokeWidth="26"
        opacity="0.5"
        pointerEvents="none"
      />
    </g>
  );
};
