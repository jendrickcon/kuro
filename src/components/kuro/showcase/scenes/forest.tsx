import React from "react";
import {
  SHOWCASE_PALETTE,
  rangeProgress,
  seededRand,
  smoothstep,
  stepTime,
} from "@/lib/showcase/meet-kuro-showcase";
import {
  CLAYMATION_FPS,
  CLAY_STYLE_CAST_CYCLES,
  computeClayStyleShowcaseIndex,
  computeForestLanternAnchor,
  computeForestWildlifeState,
} from "@/lib/showcase/space-forest-sketch";
import { ArtStyleDefs } from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { computeForestKuroState } from "@/lib/showcase/kuro-showcase-director";
import { PLANET_MATCH_X, PLANET_MATCH_Y } from "./space";
import type { ShowcaseSceneProps } from "./types";

/**
 * Tactile Stop-Motion Claymation Moonlit Forest Plate (c4: 55.5–64.5s).
 * - Hand-pinched golden clay moon aligned at EXACT (274, 132) (#F5D67B) for Space -> Forest match cut.
 * - All 3 clay hosts and Kuro are ALREADY grounded & alive in the clearing as the moon zooms out!
 * - Physically grounded carved wooden clay lantern post with mossy stone collar & curled baby squirrel.
 * - Multi-layered lush moonlit forest with animated 16fps clay woodland wildlife.
 */
export const ForestScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
}) => {
  // Intentional 16fps stop-motion claymation cadence (snappy, tactile, never laggy!)
  const st = stepTime(t, CLAYMATION_FPS);
  const lantern = computeForestLanternAnchor();
  const wildlife = computeForestWildlifeState(t);

  const robotPeek =
    smoothstep(rangeProgress(t, 57.3, 58.1)) *
    (1 - smoothstep(rangeProgress(t, 59.7, 60.4)));
  const badgePop = smoothstep(rangeProgress(t, 59.3, 59.95));
  const activeStyleIdx = computeClayStyleShowcaseIndex(t);
  const activeStyleCycle = CLAY_STYLE_CAST_CYCLES[activeStyleIdx];
  const lanternSwing = Math.sin(st * 1.45) * 3.6;
  const lanternFlicker = 0.9 + 0.1 * Math.sin(st * 7.2);
  // Smooth keyframe crossfade into & out of bunny_surprise (zero 1-frame arm teleport!)
  const samSurpriseEnter = rangeProgress(t, 57.18, 57.62);
  const samSurpriseExit = rangeProgress(t, 59.52, 59.96);
  const samAction = t >= 57.18 && t < 59.52 ? "bunny_surprise" : "clay_hop";
  const samBlendFrom =
    t >= 57.18 && t < 57.62
      ? "clay_hop"
      : t >= 59.52 && t < 59.96
        ? "bunny_surprise"
        : undefined;
  const samActionBlend =
    t >= 57.18 && t < 57.62
      ? samSurpriseEnter
      : t >= 59.52 && t < 59.96
        ? samSurpriseExit
        : 1;

  // Sculpted puffy clay pine, oak, or silver-birch tree
  const renderSculptedClayTree = (
    key: string,
    tx: number,
    baseY: number,
    sc: number,
    foliageBase: string,
    foliageLit: string,
    foliageDark: string,
    kind: "pine" | "oak" | "birch"
  ) => (
    <g
      key={key}
      transform={`translate(${tx} ${baseY}) scale(${sc.toFixed(2)})`}
    >
      {kind === "birch" ? (
        <g>
          <path d="M -9 0 Q -8 -58 -6 -126 L 6 -126 Q 8 -58 9 0 Z" fill="#E6DEC8" />
          <path d="M -6 -16 Q -5 -60 -4 -116" fill="none" stroke="#F8F3E6" strokeWidth="2.8" strokeLinecap="round" opacity="0.7" />
          <path d="M -6 -28 L 2 -26 M -2 -52 L 6 -50 M -7 -78 L 1 -76 M -1 -102 L 5 -100" stroke="#4D453C" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d="M -14 0 Q -12 -52 -9 -112 L 9 -112 Q 12 -52 15 0 Z" fill="#68412E" />
          <path d="M -9 -12 Q -7 -54 -5 -102" fill="none" stroke="#966348" strokeWidth="3.8" strokeLinecap="round" opacity="0.65" />
          <path d="M 4 -24 Q 6 -58 5 -94" fill="none" stroke="#4A2D1F" strokeWidth="2.6" strokeLinecap="round" opacity="0.48" />
        </g>
      )}

      {kind === "pine" ? (
        <g>
          <ellipse cx="0" cy="-94" rx="58" ry="29" fill={foliageDark} />
          <ellipse cx="-2" cy="-102" rx="54" ry="25" fill={foliageBase} />
          <path d="M -38 -112 Q -10 -126 22 -114" fill="none" stroke={foliageLit} strokeWidth="5.5" strokeLinecap="round" opacity="0.65" />

          <ellipse cx="0" cy="-136" rx="45" ry="24" fill={foliageDark} />
          <ellipse cx="-2" cy="-144" rx="42" ry="21" fill={foliageBase} />
          <path d="M -28 -154 Q -6 -166 16 -154" fill="none" stroke={foliageLit} strokeWidth="5" strokeLinecap="round" opacity="0.7" />

          <ellipse cx="0" cy="-178" rx="30" ry="22" fill={foliageBase} />
          <circle cx="-7" cy="-186" r="11" fill={foliageLit} opacity="0.58" />
        </g>
      ) : (
        <g>
          <circle cx="-28" cy="-126" r="32" fill={foliageDark} />
          <circle cx="28" cy="-122" r="30" fill={foliageDark} />
          <circle cx="-22" cy="-134" r="30" fill={foliageBase} />
          <circle cx="22" cy="-132" r="28" fill={foliageBase} />
          <circle cx="0" cy="-156" r="36" fill={foliageBase} />
          <ellipse cx="-14" cy="-168" rx="17" ry="9.5" fill={foliageLit} opacity="0.68" transform="rotate(-18 -14 -168)" />
          <ellipse cx="-34" cy="-140" rx="11" ry="6.5" fill={foliageLit} opacity="0.5" transform="rotate(-24 -34 -140)" />
        </g>
      )}
    </g>
  );

  // Reusable sculpted clay fern frond cluster
  const renderClayFern = (x: number, y: number, sc: number, flip = 1) => (
    <g transform={`translate(${x} ${y}) scale(${(sc * flip).toFixed(2)} ${sc.toFixed(2)})`}>
      <path d="M 0 0 Q -12 -18 -26 -24" fill="none" stroke="#3E825E" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M 0 0 Q -2 -22 10 -30" fill="none" stroke="#4D9A6F" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M 0 0 Q 12 -14 24 -16" fill="none" stroke="#357051" strokeWidth="2.8" strokeLinecap="round" />
      <ellipse cx="-14" cy="-16" rx="5.5" ry="2.8" fill="#5CB382" transform="rotate(-28 -14 -16)" />
      <ellipse cx="-22" cy="-22" rx="4.5" ry="2.4" fill="#6CC793" transform="rotate(-32 -22 -22)" />
      <ellipse cx="4" cy="-18" rx="5.5" ry="2.8" fill="#5CB382" transform="rotate(24 4 -18)" />
      <ellipse cx="10" cy="-26" rx="4.5" ry="2.3" fill="#73CF9B" transform="rotate(34 10 -26)" />
      <ellipse cx="16" cy="-13" rx="4.8" ry="2.5" fill="#4D9A6F" transform="rotate(14 16 -13)" />
    </g>
  );

  return (
    <g>
      <defs>
        <linearGradient id={`clay-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0E2122" />
          <stop offset="46%" stopColor="#1A3B38" />
          <stop offset="100%" stopColor="#2F6152" />
        </linearGradient>
        <linearGradient id={`clay-mist-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7DC2A5" stopOpacity="0" />
          <stop offset="55%" stopColor="#7DC2A5" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#316351" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`clay-lantern-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFECAA" stopOpacity="0.72" />
          <stop offset="45%" stopColor="#F5B942" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F5B942" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`clay-moon-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF2BF" stopOpacity="0.58" />
          <stop offset="60%" stopColor="#F5D67B" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#FFF0B8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`clay-clearing-light-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FFF3C2" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFF3C2" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ArtStyleDefs uid={`clay-for-${uid}`} artStyle="claymation" />

      {/* Full Overscan Deep Moonlit Clay Twilight Sky */}
      <rect x="-80" y="-80" width="520" height="800" fill={`url(#clay-sky-${uid})`} />

      {/* Hand-Pinched Clay Twilight Stars */}
      {Array.from({ length: 18 }, (_, i) => {
        const sx = 12 + seededRand(i * 17 + 3) * 336;
        const sy = 14 + seededRand(i * 23 + 7) * 195;
        const twinkle = 0.35 + 0.55 * Math.abs(Math.sin(st * 1.9 + i * 1.3));
        const r = i % 4 === 0 ? 2.1 : 1.3;
        return (
          <circle
            key={`star-${i}`}
            cx={sx.toFixed(1)}
            cy={sy.toFixed(1)}
            r={r}
            fill={i % 3 === 0 ? "#FFF4C4" : "#D6F4E8"}
            opacity={twinkle.toFixed(2)}
          />
        );
      })}

      {/* HAND-PINCHED SCULPTED GOLDEN CLAY MOON AT EXACT (274, 132) MATCHING SPACE'S PLANET! */}
      <circle cx={PLANET_MATCH_X} cy={PLANET_MATCH_Y} r="82" fill={`url(#clay-moon-glow-${uid})`} />
      <g filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
        <circle cx={PLANET_MATCH_X} cy={PLANET_MATCH_Y} r="28" fill="#F5D67B" />
        <circle cx={PLANET_MATCH_X - 8} cy={PLANET_MATCH_Y - 8} r="9.5" fill="#FFF3C4" opacity="0.68" />
        <circle cx={PLANET_MATCH_X + 9} cy={PLANET_MATCH_Y + 6} r="6" fill="#E0BC5D" opacity="0.72" />
        <circle cx={PLANET_MATCH_X - 5} cy={PLANET_MATCH_Y + 11} r="4" fill="#E0BC5D" opacity="0.65" />
        {/* Soft Rounded Clay Night Clouds */}
        <g opacity="0.54" fill="#2A544A">
          <ellipse cx="72" cy="116" rx="46" ry="14" />
          <ellipse cx="94" cy="107" rx="28" ry="12" />
          <ellipse cx="218" cy="184" rx="48" ry="13" />
          <ellipse cx="240" cy="176" rx="26" ry="11" />
        </g>
      </g>

      {/* Far Misty Woodland Pine-Ridge Mountains */}
      <g>
        <path d="M -60 364 Q 56 300 162 332 Q 268 292 420 348 L 420 480 L -60 480 Z" fill="#15342C" />
        {/* Far pine silhouette crest bumps along ridge */}
        {[24, 58, 92, 132, 174, 214, 258, 298, 336].map((px, i) => (
          <path
            key={`far-pine-${i}`}
            d={`M ${px} ${300 + (i % 3) * 14} L ${px - 16} ${344 + (i % 2) * 10} L ${px + 16} ${344 + (i % 2) * 10} Z`}
            fill="#15342C"
          />
        ))}
        <path d="M -60 398 Q 92 346 196 376 Q 294 342 420 388 L 420 520 L -60 520 Z" fill="#1C4236" />
        <path d="M -30 374 Q 90 348 192 372" fill="none" stroke="#366E5A" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      </g>

      {/* Mid-Far Dense Multi-Species Clay Woodland Grove (single batched clay bevel filter for smooth 16fps!) */}
      <g opacity="0.94" filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
        {renderSculptedClayTree("bg-pine-1", 62, 422, 0.72, "#225341", "#44866B", "#15362A", "pine")}
        {renderSculptedClayTree("bg-birch-1", 108, 412, 0.64, "#3A7957", "#6BB387", "#23523B", "birch")}
        {renderSculptedClayTree("bg-pine-2", 156, 408, 0.68, "#1F4E3E", "#3D7E64", "#133227", "pine")}
        {renderSculptedClayTree("bg-oak-1", 214, 412, 0.65, "#2B6249", "#529873", "#1A402F", "oak")}
        {renderSculptedClayTree("bg-birch-2", 264, 416, 0.66, "#377554", "#65AE84", "#214E38", "birch")}
        {renderSculptedClayTree("bg-pine-3", 306, 424, 0.74, "#21503F", "#428368", "#143428", "pine")}
      </g>

      {/* Soft Moonlit Valley Mist Layer */}
      <rect x="-60" y="344" width="480" height="96" fill={`url(#clay-mist-${uid})`} />

      {/* Midground Rolling Woodland Bank */}
      <g>
        <path d="M -60 444 Q 96 392 198 418 Q 302 394 420 434 L 420 550 L -60 550 Z" fill="#265542" />
        <path d="M -20 424 Q 102 396 196 416" fill="none" stroke="#478668" strokeWidth="5.5" strokeLinecap="round" opacity="0.5" />
      </g>

      {/* ANIMATED 12fps CLAY RED FOX PEEKING BEHIND MOSSY FALLEN LOG (Mid-Left Clearing Gap) */}
      <g filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
        {/* Cozy Red Fox sitting right behind the mossy log with gentle breathing lean */}
        <g transform={`translate(136 ${(390 + wildlife.foxLeanY).toFixed(1)})`}>
          {/* Wagging Bushy White-Tipped Clay Fox Tail Curled Upward-Right (Clear of Maya's Ear!) */}
          <g transform={`translate(11 6) rotate(${(16 + wildlife.foxTailWagDeg * 0.7).toFixed(1)})`}>
            <path d="M 0 0 Q 16 -4 18 -20 Q 9 -24 2 -12 Q -1 -5 0 0 Z" fill="#D9652B" />
            <path d="M 18 -20 Q 13 -23 9 -18 Q 12 -12 17 -14 Z" fill="#FAF0DC" />
          </g>
          {/* Seated Clay Fox Body & Cream Chest */}
          <ellipse cx="0" cy="7" rx="14" ry="13" fill="#D9652B" />
          <ellipse cx="2" cy="9" rx="7.5" ry="9" fill="#FAF0DC" />
          {/* Fox Head With Curious Head Tilt & Asynchronous Ear Twitches */}
          <g transform={`translate(2 -11) rotate(${wildlife.foxHeadTiltDeg.toFixed(1)})`}>
            <g transform={`translate(-9 -8) rotate(${(-14 - wildlife.foxEarTwitchLeftDeg).toFixed(1)})`}>
              <path d="M -5 5 L 0 -11 L 6 4 Z" fill="#D9652B" />
              <path d="M -2 3 L 0 -6 L 3 3 Z" fill="#3B251E" />
            </g>
            <g transform={`translate(9 -8) rotate(${(14 + wildlife.foxEarTwitchRightDeg).toFixed(1)})`}>
              <path d="M -6 4 L 0 -11 L 5 5 Z" fill="#D9652B" />
              <path d="M -3 3 L 0 -6 L 2 3 Z" fill="#3B251E" />
            </g>
            {/* Fox Cheek Ruff & Snout */}
            <ellipse cx="0" cy="0" rx="13.5" ry="10.5" fill="#E37236" />
            <path d="M -12 2 Q -6 9 0 8 Q 6 9 12 2 Q 7 0 0 3 Q -7 0 -12 2 Z" fill="#FAF0DC" />
            {/* Blinking Expressive Clay Eyes */}
            {wildlife.foxBlink ? (
              <g stroke="#241914" strokeWidth="1.9" strokeLinecap="round" fill="none">
                <path d="M -7 -1 Q -4.5 1.2 -2 -1" />
                <path d="M 2 -1 Q 4.5 1.2 7 -1" />
              </g>
            ) : (
              <g>
                <circle cx="-4.8" cy="-1.5" r="2.2" fill="#231915" />
                <circle cx="4.8" cy="-1.5" r="2.2" fill="#231915" />
                <circle cx="-5.4" cy="-2.2" r="0.8" fill="#FFFFFF" />
                <circle cx="4.2" cy="-2.2" r="0.8" fill="#FFFFFF" />
              </g>
            )}
            {/* Cute Dark Clay Button Nose */}
            <ellipse cx="0" cy="4.2" rx="2.6" ry="1.8" fill="#231915" />
          </g>
        </g>

        {/* Sculpted Mossy Fallen Log & Golden Shelf Mushrooms in Front of Fox */}
        <g transform="translate(128 410)">
          <path d="M -38 2 Q 0 -7 42 4 L 40 18 Q 0 10 -36 16 Z" fill="#5D3A27" />
          <path d="M -32 0 Q 0 -8 34 2" fill="none" stroke="#85583D" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
          {/* Plush Green Moss Patch */}
          <path d="M -24 -1 Q -10 -8 8 -4 Q 18 -6 26 1 Q 8 4 -24 -1 Z" fill="#4C9669" />
          {/* Tiny Sculpted Shelf Mushrooms */}
          <ellipse cx="-16" cy="10" rx="7" ry="3.2" fill="#F2D184" />
          <ellipse cx="-8" cy="13" rx="5.5" ry="2.6" fill="#E3B962" />
          <ellipse cx="22" cy="9" rx="6" ry="2.8" fill="#F2D184" />
        </g>
      </g>

      {/* Playful Sculpted Clay Robot Peeking From Behind the Right Pine (Below Owl Branch) */}
      {robotPeek > 0.02 && (
        <g
          transform={`translate(${(344 - robotPeek * 48).toFixed(1)} 354) rotate(${(-14 + robotPeek * 8).toFixed(1)}) scale(0.92)`}
          filter={`url(#clay-sculpt-sm-clay-for-${uid})`}
        >
          <rect x="-18" y="-20" width="36" height="32" rx="10" fill="#94A3B8" />
          <line x1="0" y1="-20" x2="0" y2="-32" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="0" cy="-34" r="5" fill={SHOWCASE_PALETTE.coral} />
          <rect x="-12" y="-12" width="24" height="14" rx="5" fill="#1E293B" />
          <circle cx="-5" cy="-5" r="3" fill={SHOWCASE_PALETTE.cyan} />
          <circle cx="5" cy="-5" r="3" fill={SHOWCASE_PALETTE.cyan} />
          <rect x="-14" y="14" width="28" height="24" rx="8" fill="#64748B" />
        </g>
      )}

      {/* Flanking Tall Hero Sculpted Clay Trees With Gentle Moonlit Breeze Sway */}
      <g filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
        <g transform={`rotate(${wildlife.treeBreezeDeg.toFixed(2)} 14 488)`}>
          {renderSculptedClayTree("hero-left", 14, 488, 1.06, "#2C6B50", "#59A87E", "#1B4735", "oak")}
        </g>
        <g transform={`rotate(${(-wildlife.treeBreezeDeg * 0.85).toFixed(2)} 348 490)`}>
          {renderSculptedClayTree("hero-right", 348, 490, 1.04, "#29644C", "#549D78", "#184131", "pine")}
        </g>
      </g>

      {/* Sculpted Right Hero Pine Bough + ANIMATED 8fps CLAY WOODLAND OWL */}
      <g filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
        {/* Protruding Sturdy Clay Pine Branch Reaching Inward From Right Hero Tree */}
        <path
          d="M 352 288 Q 324 282 292 284"
          fill="none"
          stroke="#68412E"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 348 284 Q 322 279 295 281"
          fill="none"
          stroke="#916046"
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.7"
        />
        {/* Pine Needle Cluster At Branch Tip */}
        <ellipse cx="290" cy="284" rx="11" ry="6" fill="#3B8260" />

        {/* Perched Plump Clay Woodland Owl at (308, 272) */}
        <g transform="translate(308 272)">
          {/* Tiny Golden Clay Claws Gripping the Branch */}
          <path d="M -5 9 L -7 14 M -3 9 L -3 14 M 3 9 L 3 14 M 5 9 L 7 14" stroke="#EAB34B" strokeWidth="2.4" strokeLinecap="round" />
          {/* Plump Clay Owl Body */}
          <ellipse cx="0" cy="-2" rx="13.5" ry="15" fill="#7D5A44" />
          {/* Speckled Warm Cream Belly */}
          <ellipse cx="0" cy="1" rx="8.5" ry="10.5" fill="#EBDAC2" />
          <path d="M -4 -2 Q -2 0 0 -2 M 1 1 Q 3 3 5 1 M -3 4 Q -1 6 1 4" fill="none" stroke="#9E7B61" strokeWidth="1.6" strokeLinecap="round" />
          {/* Ruffling Clay Wings */}
          <ellipse
            cx="-12"
            cy="0"
            rx="5.2"
            ry="11"
            fill="#634533"
            transform={`rotate(${(10 + wildlife.owlWingRuffle).toFixed(1)} -12 -6)`}
          />
          <ellipse
            cx="12"
            cy="0"
            rx="5.2"
            ry="11"
            fill="#634533"
            transform={`rotate(${(-10 - wildlife.owlWingRuffle).toFixed(1)} 12 -6)`}
          />
          {/* Tilting Clay Owl Head */}
          <g transform={`translate(0 -14) rotate(${wildlife.owlHeadTiltDeg.toFixed(1)})`}>
            {/* Ear Tufts */}
            <path d="M -11 -4 L -13 -13 L -4 -8 Z" fill="#634533" />
            <path d="M 11 -4 L 13 -13 L 4 -8 Z" fill="#634533" />
            <ellipse cx="0" cy="0" rx="12.5" ry="10" fill="#8A644B" />
            {/* Facial Discs */}
            <circle cx="-5.2" cy="-0.5" r="5.6" fill="#F2E4CE" />
            <circle cx="5.2" cy="-0.5" r="5.6" fill="#F2E4CE" />
            {wildlife.owlBlink ? (
              <g stroke="#241914" strokeWidth="2" strokeLinecap="round" fill="none">
                <path d="M -8 -0.5 Q -5.2 2 -2.4 -0.5" />
                <path d="M 2.4 -0.5 Q 5.2 2 8 -0.5" />
              </g>
            ) : (
              <g>
                <circle cx="-5.2" cy="-0.5" r="3.6" fill="#F2C04B" />
                <circle cx="5.2" cy="-0.5" r="3.6" fill="#F2C04B" />
                <circle cx="-5.2" cy="-0.5" r="2.0" fill="#1D1614" />
                <circle cx="5.2" cy="-0.5" r="2.0" fill="#1D1614" />
                <circle cx="-6" cy="-1.3" r="0.8" fill="#FFFFFF" />
                <circle cx="4.4" cy="-1.3" r="0.8" fill="#FFFFFF" />
              </g>
            )}
            {/* Golden Clay Beak */}
            <polygon points="-2.4,2 2.4,2 0,6.2" fill="#E8A236" />
          </g>
        </g>
      </g>

      {/* PHYSICALLY GROUNDED CARVED WOODLAND LANTERN POST + WARM SWINGING CLAY LANTERN */}
      <g>
        {/* Warm Lantern Glow Pool */}
        <circle
          cx={lantern.hookX}
          cy={lantern.hookY + lantern.ropeLen + 18}
          r={84 * lanternFlicker}
          fill={`url(#clay-lantern-glow-${uid})`}
        />

        {/* Grounded Sculpted Clay Wooden Post Rooted at (postBaseX=48, postBaseY=492) */}
        <g filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
          {/* Vertical Crooked Woodland Post */}
          <path
            d={`M ${lantern.postBaseX - 7} ${lantern.postBaseY} Q ${lantern.postBaseX - 5} 402 ${lantern.armJointX - 5} ${lantern.armJointY - 12} L ${lantern.armJointX + 5} ${lantern.armJointY - 12} Q ${lantern.postBaseX + 6} 402 ${lantern.postBaseX + 8} ${lantern.postBaseY} Z`}
            fill="#6B422C"
          />
          {/* Warm Highlight Along Lantern-Facing Edge of Post */}
          <path
            d={`M ${lantern.armJointX + 2} ${lantern.armJointY - 8} Q ${lantern.postBaseX + 3} 402 ${lantern.postBaseX + 4} ${lantern.postBaseY - 10}`}
            fill="none"
            stroke="#A87450"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.72"
          />
          {/* Diagonal Wooden Support Bracket */}
          <path
            d={`M ${lantern.armJointX + 2} ${lantern.armJointY + 24} L ${lantern.armJointX + 22} ${lantern.armJointY - 2}`}
            fill="none"
            stroke="#593624"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          {/* Curved Projecting Arm Ending Exactly at (hookX=76, hookY=304) */}
          <path
            d={`M ${lantern.armJointX - 4} ${lantern.armJointY - 6} Q ${(lantern.armJointX + lantern.hookX) / 2} ${lantern.armJointY - 14} ${lantern.hookX + 4} ${lantern.hookY - 4}`}
            fill="none"
            stroke="#6B422C"
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          <path
            d={`M ${lantern.armJointX - 2} ${lantern.armJointY - 8} Q ${(lantern.armJointX + lantern.hookX) / 2} ${lantern.armJointY - 16} ${lantern.hookX + 2} ${lantern.hookY - 6}`}
            fill="none"
            stroke="#A36F4E"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.72"
          />
          {/* Carved Wooden Post Cap */}
          <ellipse cx={lantern.armJointX} cy={lantern.armJointY - 13} rx="9" ry="4" fill="#523120" />
          {/* Dark Clay-Iron Hook Loop Centered Exactly at (hookX, hookY) */}
          <circle cx={lantern.hookX} cy={lantern.hookY - 2} r="3.6" fill="none" stroke="#362825" strokeWidth="2.6" />
          {/* Coiled Mossy Vine Wrapping Up the Wooden Post */}
          <path
            d={`M ${lantern.postBaseX - 6} 466 Q ${lantern.postBaseX + 9} 450 ${lantern.postBaseX - 4} 432 Q ${lantern.postBaseX + 8} 414 ${lantern.postBaseX - 3} 396`}
            fill="none"
            stroke="#448B62"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <ellipse cx={lantern.postBaseX + 7} cy="444" rx="4.5" ry="2.6" fill="#63B884" transform={`rotate(-22 ${lantern.postBaseX + 7} 444)`} />
          <ellipse cx={lantern.postBaseX - 6} cy="418" rx="4.2" ry="2.4" fill="#59AB79" transform={`rotate(24 ${lantern.postBaseX - 6} 418)`} />
          {/* Grounding Mossy Collar & Stones At Post Base */}
          <ellipse cx={lantern.postBaseX} cy={lantern.postBaseY - 2} rx="15" ry="6.5" fill="#3B7A57" />
          <ellipse cx={lantern.postBaseX - 9} cy={lantern.postBaseY + 2} rx="7.5" ry="4.5" fill="#8A887E" />
          <ellipse cx={lantern.postBaseX + 10} cy={lantern.postBaseY + 3} rx="6.5" ry="4" fill="#77756C" />
        </g>

        {/* Tiny Clay Baby Squirrel Perched On Top of the Lantern Post Cap With Bouncing Tail & Curious Glance! */}
        <g transform={`translate(${lantern.armJointX} ${lantern.armJointY - 17})`} filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
          {/* Fluffy Curled Cinnamon Tail */}
          <g transform={`rotate(${wildlife.squirrelTailDeg.toFixed(1)} -4 0)`}>
            <path d="M -4 0 Q -15 -2 -14 -14 Q -8 -18 -3 -11 Q -6 -6 -2 -2 Z" fill="#B86435" />
          </g>
          <ellipse cx="0" cy="-3" rx="6" ry="7" fill="#C97340" />
          <ellipse cx="2.5" cy="-2" rx="3.2" ry="4.5" fill="#F0DFC4" />
          <g transform={`translate(3 -10) rotate(${wildlife.squirrelHeadDeg.toFixed(1)})`}>
            <circle cx="0" cy="0" r="5" fill="#C97340" />
            <circle cx="-2" cy="-4.5" r="2.2" fill="#B86435" />
            <circle cx="2.2" cy="-0.5" r="1.2" fill="#231915" />
            <circle cx="4.4" cy="0.5" r="1.1" fill="#231915" />
          </g>
        </g>

        {/* Swinging Clay Lantern Hanging Cleanly From (ropeTopX=76, ropeTopY=304) With 0px Gap */}
        <g transform={`translate(${lantern.ropeTopX} ${lantern.ropeTopY}) rotate(${lanternSwing.toFixed(1)})`}>
          <line x1="0" y1="0" x2="0" y2={lantern.ropeLen} stroke="#4C3325" strokeWidth="2.8" strokeLinecap="round" />
          <g transform={`translate(0 ${lantern.ropeLen})`} filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
            <circle cx="0" cy="0" r="3" fill="none" stroke="#4C3325" strokeWidth="2" />
            {/* Warm Clay Lantern Glass & Flame */}
            <rect x="-9.5" y="4" width="19" height="22" rx="6.5" fill="#F5B942" />
            <rect x="-5.5" y="7.5" width="11" height="14.5" rx="4" fill="#FFF7CC" opacity={lanternFlicker.toFixed(2)} />
            <ellipse cx="0" cy="15" rx="2.8" ry="4.5" fill="#FFFFFF" opacity="0.88" />
            {/* Lantern Roof & Base Frame */}
            <path d="M -13 6 Q 0 -4 13 6 Z" fill="#4D3022" />
            <rect x="-10.5" y="24" width="21" height="5" rx="2.5" fill="#4D3022" />
            <line x1="-6" y1="5" x2="-6" y2="25" stroke="#4D3022" strokeWidth="1.6" opacity="0.7" />
            <line x1="6" y1="5" x2="6" y2="25" stroke="#4D3022" strokeWidth="1.6" opacity="0.7" />
          </g>
        </g>
      </g>

      {/* ANIMATED 8fps FLUTTERING CLAY LUNA MOTH ORBITING THE LANTERN */}
      <g
        transform={`translate(${wildlife.mothX.toFixed(1)} ${wildlife.mothY.toFixed(1)})`}
        filter={`url(#clay-sculpt-sm-clay-for-${uid})`}
      >
        <g transform={`scale(${wildlife.mothWingFlap.toFixed(2)} 1)`}>
          <ellipse cx="-6.5" cy="-2" rx="6.5" ry="4.2" fill="#B9F0D6" transform="rotate(-18 -6.5 -2)" />
          <ellipse cx="6.5" cy="-2" rx="6.5" ry="4.2" fill="#B9F0D6" transform="rotate(18 6.5 -2)" />
          <ellipse cx="-4.5" cy="3.5" rx="4" ry="3" fill="#8EDCB8" transform="rotate(14 -4.5 3.5)" />
          <ellipse cx="4.5" cy="3.5" rx="4" ry="3" fill="#8EDCB8" transform="rotate(-14 4.5 3.5)" />
          <circle cx="-6" cy="-2" r="1.2" fill="#F5D67B" />
          <circle cx="6" cy="-2" r="1.2" fill="#F5D67B" />
        </g>
        <ellipse cx="0" cy="0" rx="1.6" ry="4.2" fill="#FAF0D7" />
      </g>

      {/* Warm Drifting Forest Fireflies */}
      {Array.from({ length: 16 }, (_, i) => {
        const fx = 18 + seededRand(i * 11 + 5) * 324 + Math.sin(st * 1.4 + i) * 11;
        const fy = 122 + seededRand(i * 19 + 9) * 288 + Math.cos(st * 1.2 + i) * 9;
        const glow = 0.35 + 0.55 * Math.abs(Math.sin(st * 2.5 + i * 1.7));
        return (
          <g key={`ff-${i}`} opacity={glow.toFixed(2)}>
            <circle cx={fx.toFixed(1)} cy={fy.toFixed(1)} r="5.5" fill={SHOWCASE_PALETTE.gold} opacity="0.28" />
            <circle cx={fx.toFixed(1)} cy={fy.toFixed(1)} r="2" fill="#FFF7C2" />
          </g>
        );
      })}

      {/* Sculpted Claymation Mossy Forest Clearing Floor + Ferns & Wildflowers */}
      <g>
        <path
          d="M -60 476 Q 90 450 180 468 Q 270 448 420 474 L 420 680 L -60 680 Z"
          fill="#2D6249"
        />
        <ellipse cx="180" cy="524" rx="170" ry="34" fill="#3D7E5E" opacity="0.86" />
        <ellipse cx="180" cy="524" rx="126" ry="20" fill="#529B74" opacity="0.58" />
        <ellipse cx="180" cy="522" rx="120" ry="22" fill={`url(#clay-clearing-light-${uid})`} />

        {/* Stepping Stones & Woodland Ferns Along Clearing Edge */}
        <ellipse cx="118" cy="534" rx="15" ry="5.5" fill="#8A887E" />
        <ellipse cx="236" cy="536" rx="13" ry="5" fill="#7D7B72" />
        <ellipse cx="176" cy="542" rx="11" ry="4" fill="#8F8D83" />

        {renderClayFern(58, 492, 0.85, 1)}
        {renderClayFern(226, 480, 0.72, -1)}
        {renderClayFern(314, 492, 0.82, -1)}

        {/* Tiny Hand-Pinched Woodland Wildflowers */}
        {[
          { x: 132, y: 504, c: "#FFE17D" },
          { x: 146, y: 512, c: "#F7A6B8" },
          { x: 218, y: 508, c: "#FFE17D" },
          { x: 244, y: 500, c: "#C7B8FF" },
          { x: 64, y: 516, c: "#FFE17D" },
        ].map((fl, idx) => (
          <g key={`fl-${idx}`} transform={`translate(${fl.x} ${fl.y})`}>
            <line x1="0" y1="0" x2="0" y2="7" stroke="#3E825E" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="0" cy="0" r="3" fill={fl.c} />
            <circle cx="0" cy="0" r="1.1" fill="#FFFDF5" />
          </g>
        ))}
      </g>

      {/* FULL-BODY 16fps CLAYMATION PETS — ALREADY GROUNDED & ALIVE AS THE MOON ZOOMS OUT! */}
      {/* Dog Maya (Left) */}
      <ArticulatedCharacter
        actorKey="maya"
        x={66}
        y={524}
        scale={1.18}
        t={st}
        action="clay_hop"
        view="front"
        phase={0.4}
        styleMode="clay"
        cast="dog"
        facing={1}
        isSpeaking={activeSpeaker === "Maya" || (voiceEnergies ? voiceEnergies.maya >= 0.09 : false)}
        voiceEnergy={voiceEnergies?.maya}
        smoothMotion={true}
        filterId={`clay-sculpt-sm-clay-for-${uid}`}
      />

      {/* Cat Leo (Center) */}
      <ArticulatedCharacter
        actorKey="leo"
        x={178}
        y={530}
        scale={1.2}
        t={st}
        action="clay_hop"
        view="front"
        phase={1.8}
        styleMode="clay"
        cast="cat"
        facing={1}
        isSpeaking={activeSpeaker === "Leo" || (voiceEnergies ? voiceEnergies.leo >= 0.09 : false)}
        voiceEnergy={voiceEnergies?.leo}
        smoothMotion={true}
        filterId={`clay-sculpt-sm-clay-for-${uid}`}
      />

      {/* Bunny Sam (Right — Full Sculpted Claymation Bunny with Smooth Action Blending!) */}
      <ArticulatedCharacter
        actorKey="sam"
        x={288}
        y={524}
        scale={1.18}
        t={st}
        action={samAction}
        blendFromAction={samBlendFrom}
        actionBlend={samActionBlend}
        view="front"
        phase={3.1}
        styleMode="clay"
        cast="bunny"
        facing={-1}
        isSpeaking={activeSpeaker === "Sam" || (voiceEnergies ? voiceEnergies.sam >= 0.09 : false)}
        voiceEnergy={voiceEnergies?.sam}
        smoothMotion={true}
        filterId={`clay-sculpt-sm-clay-for-${uid}`}
      />

      {/* Foreground Sculpted Clay Bank, Bushes, Spotted Toadstools & FORAGING CLAY HEDGEHOG */}
      <g filter={`url(#clay-sculpt-sm-clay-for-${uid})`}>
        <circle cx="-6" cy="528" r="34" fill="#21503B" />
        <circle cx="22" cy="544" r="22" fill="#2A6148" />
        <circle cx="366" cy="530" r="36" fill="#21503B" />
        <circle cx="338" cy="546" r="22" fill="#2A6148" />
        <path
          d="M -60 562 Q 92 542 180 556 Q 280 540 420 560 L 420 680 L -60 680 Z"
          fill="#1B3C2E"
        />
        {/* Left Spotted Red Clay Toadstool */}
        <g transform="translate(32 542)">
          <rect x="-5.5" y="0" width="11" height="17" rx="5" fill="#F2E6D0" />
          <path d="M -16 3 Q 0 -16 16 3 Q 0 7 -16 3 Z" fill={SHOWCASE_PALETTE.coral} />
          <circle cx="-5" cy="-3.5" r="2.4" fill="#FAF7F2" />
          <circle cx="4.5" cy="-5.5" r="2.2" fill="#FAF7F2" />
        </g>
        {/* Right Spotted Golden Clay Toadstool */}
        <g transform="translate(336 544) scale(0.84)">
          <rect x="-5" y="0" width="10" height="15" rx="4.5" fill="#F2E6D0" />
          <path d="M -15 3 Q 0 -15 15 3 Q 0 6 -15 3 Z" fill={SHOWCASE_PALETTE.gold} />
          <circle cx="-4" cy="-3" r="2.1" fill="#FAF7F2" />
          <circle cx="4" cy="-4.5" r="1.9" fill="#FAF7F2" />
        </g>
      </g>

      {/* ANIMATED 12fps FORAGING CLAY HEDGEHOG With Scurry-Pause-Sniff & Natural Turn */}
      <g
        transform={`translate(${(wildlife.hedgehogX - 66).toFixed(1)} ${(538 - wildlife.hedgehogBobY).toFixed(1)}) scale(${wildlife.hedgehogFacing} 1) rotate(${wildlife.hedgehogSniffDeg.toFixed(1)})`}
        filter={`url(#clay-sculpt-sm-clay-for-${uid})`}
      >
        <ellipse cx="0" cy="8.5" rx="13" ry="3.2" fill="#10291F" opacity="0.45" />
        {/* Rounded Clay Spiny Back */}
        <path d="M -13 4 Q -14 -11 0 -11 Q 11 -11 13 4 Z" fill="#6E513F" />
        <path d="M -10 -5 L -14 -8 M -5 -9 L -7 -13 M 1 -10 L 1 -14 M 6 -8 L 9 -12" stroke="#523A2C" strokeWidth="2.4" strokeLinecap="round" />
        {/* Cream Snout Face */}
        <ellipse cx="9" cy="1.5" rx="7.5" ry="5.5" fill="#E8D2B5" />
        <circle cx="15.8" cy="1" r="1.9" fill="#2A1D18" />
        <circle cx="10.2" cy="-0.5" r="1.5" fill="#231915" />
        <circle cx="9.8" cy="-1" r="0.5" fill="#FFFFFF" />
        <circle cx="4.5" cy="-3" r="2.2" fill="#D4B594" />
        {/* Little Alternating Trotting Feet */}
        <ellipse cx={(-5 + Math.sin(st * 10.5) * (wildlife.hedgehogBobY > 0.1 ? 1.8 : 0)).toFixed(1)} cy="6.5" rx="2.8" ry="1.8" fill="#523A2C" />
        <ellipse cx={(5 - Math.sin(st * 10.5) * (wildlife.hedgehogBobY > 0.1 ? 1.8 : 0)).toFixed(1)} cy="6.5" rx="2.8" ry="1.8" fill="#523A2C" />
      </g>

      {/* Playful Floating Kuro Gliding Above the Clay Clearing — Already Alive on Moon Zoom-Out (Zero Fade-In!) */}
      {(() => {
        const fk = computeForestKuroState(t);
        const tailOffsetX = -Math.cos((t - 56.5) * 1.45) * 56;
        return (
          <g>
            <KuroMotionTrail
              headX={fk.kx}
              headY={fk.ky + 4}
              tailX={fk.kx + tailOffsetX}
              tailY={fk.ky + 14}
              ctrlX={fk.kx + tailOffsetX * 0.48}
              ctrlY={fk.ky - 8}
              t={t}
              maxHalfWidth={6.8}
              renderStyle="clay"
              sparkleDensity={0.78}
              intensity={0.8}
            />
            {!hideKuroActor && (
              <ShowcaseKuroActor
                x={fk.kx}
                y={fk.ky}
                scale={0.78}
                t={t}
                action="idle_hover"
                yawDeg={fk.yawDeg}
                pitchDeg={fk.pitchDeg}
                rotation={fk.rollDeg}
                expression="happy"
                renderStyle="clay"
              />
            )}
          </g>
        );
      })()}

      {/* Tactile Sculpted Clay Pill Badge + Extended 6-Style / 6-Cast Live Cycle Strip (54.8–60.0s+) */}
      {badgePop > 0.02 && (
        <g
          opacity={badgePop}
          transform={`translate(180 ${(82 + (1 - badgePop) * -18).toFixed(1)}) scale(${(0.75 + badgePop * 0.25).toFixed(3)})`}
          filter={`url(#clay-sculpt-sm-clay-for-${uid})`}
        >
          <rect
            x="-114"
            y="-20"
            width="228"
            height="38"
            rx="19"
            fill="#F5E9D3"
            stroke="#D94B2B"
            strokeWidth="2.5"
          />
          <circle cx="-94" cy="-1" r="5.6" fill={SHOWCASE_PALETTE.coral} />
          <circle cx="94" cy="-1" r="5.6" fill={SHOWCASE_PALETTE.gold} />
          <text
            x="0"
            y="3"
            fill="#231D1A"
            fontSize="10.5"
            fontWeight="900"
            letterSpacing="0.5"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
          >
            6 ART STYLES · 6 CASTS
          </text>

          {/* Compact Sculpted Live-Cycling Style & Cast Sub-Pill Showcasing All 6 Combinations (generous 11px vertical gap!) */}
          <g transform="translate(0 41)">
            <rect
              x="-106"
              y="-11"
              width="212"
              height="22"
              rx="11"
              fill="#19342D"
              stroke={activeStyleCycle.accent}
              strokeWidth="1.6"
              opacity="0.94"
            />
            <circle cx="-91" cy="0" r="3.6" fill={activeStyleCycle.accent} />
            <text
              x="-18"
              y="3.3"
              fill="#FAF5E8"
              fontSize="8.2"
              fontWeight="800"
              letterSpacing="0.5"
              textAnchor="middle"
              fontFamily="system-ui, sans-serif"
            >
              {`${activeStyleCycle.style.toUpperCase()} · ${activeStyleCycle.cast.toUpperCase()}`}
            </text>
            {/* 6 Miniature Progress Dots (cleanly separated on right) */}
            {CLAY_STYLE_CAST_CYCLES.map((item, idx) => (
              <circle
                key={item.style}
                cx={58 + idx * 7.2}
                cy="0"
                r={idx === activeStyleIdx ? 2.6 : 1.7}
                fill={idx === activeStyleIdx ? item.accent : "#7DA896"}
                opacity={idx === activeStyleIdx ? "1" : "0.52"}
              />
            ))}
          </g>
        </g>
      )}
    </g>
  );
};
