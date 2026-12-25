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
  computeSpaceAstronautFlow,
  computeSpaceCameraPanY,
  computeSpaceShipState,
} from "@/lib/showcase/space-forest-sketch";
import { ArtStyleDefs } from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { computeSpaceKuroState } from "@/lib/showcase/kuro-showcase-director";
import type { ShowcaseSceneProps } from "./types";

/**
 * Shared screen-space disc anchor for the Space Planet -> Forest Clay Moon match cut!
 * Both Space's golden ringed planet and Forest's sculpted yellow clay moon live at (274, 132).
 */
export const PLANET_MATCH_X = 274;
export const PLANET_MATCH_Y = 132;

/**
 * Detailed 16-bit Retro Pixel Cruiser sweeping smoothly across the cosmos at 60fps.
 * Crisp stepped pixel-art fuselage, glowing cyan cockpit dome, twin coral/gold wings,
 * dorsal comms fin, pulsing ion thrusters, and fading pixel exhaust trail.
 */
const PixelSpaceship: React.FC<{
  x: number;
  y: number;
  rotDeg: number;
  scale: number;
  thrusterPhase: number;
}> = ({ x, y, rotDeg, scale, thrusterPhase }) => {
  const pulseA = 0.5 + 0.5 * Math.sin(thrusterPhase);
  const pulseB = 0.5 + 0.5 * Math.cos(thrusterPhase * 1.45);
  const flameLen = 14 + pulseA * 10;

  return (
    <g
      transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotDeg.toFixed(2)}) scale(${scale.toFixed(3)})`}
      shapeRendering="crispEdges"
    >
      {/* Trailing Ion Wake & Fading Pixel Exhaust Cubes */}
      {[0, 1, 2, 3, 4, 5].map((pi) => {
        const dist = 34 + pi * 11 + ((thrusterPhase * 3 + pi * 5) % 8);
        const py = Math.sin(thrusterPhase * 0.6 + pi * 1.7) * (2 + pi * 0.6);
        const op = Math.max(0.08, 0.72 - pi * 0.11);
        const sz = pi < 2 ? 4 : pi < 4 ? 3 : 2;
        return (
          <g key={`puff-${pi}`} opacity={op.toFixed(2)}>
            <rect
              x={(-dist).toFixed(1)}
              y={(py - 5).toFixed(1)}
              width={sz}
              height={sz}
              fill={pi % 2 === 0 ? SHOWCASE_PALETTE.cyan : "#A8F7FF"}
            />
            <rect
              x={(-dist - 4).toFixed(1)}
              y={(-py + 3).toFixed(1)}
              width={sz}
              height={sz}
              fill={pi % 2 === 0 ? SHOWCASE_PALETTE.gold : SHOWCASE_PALETTE.cyan}
            />
          </g>
        );
      })}

      {/* Pulsing Twin Ion Thruster Flames (Top & Bottom Pods) */}
      <rect x={(-26 - flameLen).toFixed(1)} y="-8" width={flameLen.toFixed(1)} height="4" fill="#3B82F6" opacity="0.82" />
      <rect x={(-26 - flameLen * 0.74).toFixed(1)} y="-7" width={(flameLen * 0.74).toFixed(1)} height="2" fill={SHOWCASE_PALETTE.cyan} />
      <rect x={(-26 - flameLen * 0.42).toFixed(1)} y="-7" width={(flameLen * 0.42).toFixed(1)} height="2" fill="#FFFFFF" />

      <rect x={(-26 - (flameLen * (0.85 + pulseB * 0.25))).toFixed(1)} y="4" width={(flameLen * (0.85 + pulseB * 0.25)).toFixed(1)} height="4" fill="#3B82F6" opacity="0.82" />
      <rect x={(-26 - flameLen * 0.7).toFixed(1)} y="5" width={(flameLen * 0.7).toFixed(1)} height="2" fill={SHOWCASE_PALETTE.cyan} />
      <rect x={(-26 - flameLen * 0.38).toFixed(1)} y="5" width={(flameLen * 0.38).toFixed(1)} height="2" fill="#FFFFFF" />

      {/* Upper & Lower Swept Retro Wings (Stepped Pixel Silhouettes) */}
      {/* Top Wing */}
      <rect x="-24" y="-20" width="16" height="4" fill="#D94B2B" />
      <rect x="-20" y="-16" width="24" height="4" fill="#FF6B4A" />
      <rect x="-14" y="-12" width="24" height="4" fill="#CBD5E1" />
      <rect x="-20" y="-20" width="6" height="4" fill={SHOWCASE_PALETTE.gold} />
      {/* Bottom Wing */}
      <rect x="-24" y="16" width="16" height="4" fill="#992E1C" />
      <rect x="-20" y="12" width="24" height="4" fill="#D94B2B" />
      <rect x="-14" y="8" width="24" height="4" fill="#94A3B8" />
      <rect x="-20" y="16" width="6" height="4" fill="#D99B2B" />

      {/* Twin Rear Engine Nacelles */}
      <rect x="-28" y="-10" width="10" height="6" fill="#475569" />
      <rect x="-26" y="-10" width="6" height="2" fill="#94A3B8" />
      <rect x="-28" y="4" width="10" height="6" fill="#334155" />
      <rect x="-26" y="4" width="6" height="2" fill="#64748B" />

      {/* Main Stepped 16-bit Cruiser Hull */}
      <rect x="-22" y="-8" width="44" height="16" fill="#E2E8F0" />
      <rect x="-22" y="-8" width="40" height="4" fill="#FFFFFF" />
      <rect x="-22" y="4" width="44" height="4" fill="#94A3B8" />
      <rect x="-18" y="8" width="32" height="2" fill="#475569" />

      {/* Nose Cone Taper (Stepped Pixel Point) */}
      <rect x="22" y="-6" width="8" height="12" fill="#E2E8F0" />
      <rect x="22" y="-6" width="6" height="4" fill="#FFFFFF" />
      <rect x="30" y="-4" width="6" height="8" fill={SHOWCASE_PALETTE.coral} />
      <rect x="36" y="-2" width="4" height="4" fill={SHOWCASE_PALETTE.gold} />

      {/* Hull Racing Stripe & Panel Seams */}
      <rect x="-16" y="0" width="34" height="2" fill={SHOWCASE_PALETTE.coral} />
      <rect x="-10" y="-4" width="2" height="8" fill="#94A3B8" />
      <rect x="16" y="-4" width="2" height="8" fill="#94A3B8" />

      {/* Glowing Cyan Pixel Cockpit Canopy */}
      <rect x="0" y="-6" width="14" height="10" fill="#0F172A" />
      <rect x="2" y="-4" width="10" height="6" fill="#22D3EE" />
      <rect x="4" y="-4" width="6" height="2" fill="#ECFEFF" />
      <rect x="2" y="0" width="8" height="2" fill="#0284C7" />

      {/* Blinking Wingtip Navigation Lights */}
      <rect
        x="-10"
        y="-22"
        width="3"
        height="3"
        fill={pulseA > 0.45 ? "#4ADE80" : "#166534"}
      />
      <rect
        x="-10"
        y="19"
        width="3"
        height="3"
        fill={pulseB > 0.45 ? "#FF6B4A" : "#7F1D1D"}
      />
    </g>
  );
};

/**
 * Smooth 60fps 16-bit Pixel Art Deep Cosmos (c3: 45–51s).
 * - ZERO low-FPS quantization: full continuous 60fps motion with crisp pixel-art sprites
 * - Hero passing 16-bit pixel spaceship sweeping across the cosmic midground
 * - Multi-plane parallax starfield, constellation lines, dithered nebula clouds, & pixel satellite
 * - Smoothly turning golden ringed planet at exact (274, 132) for Space -> Forest match cut
 * - Intentional orbital zero-G choreography for Maya, Leo, Sam & Kuro
 */
export const SpaceScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
  omitSpaceHosts = false,
}) => {
  // Continuous scene timing (stage-level PixelArtCanvas quantizes cleanly to 9fps!)
  const localT = clamp(t - 49.5, 0, 6.0);
  const syncedBadge = smoothstep(rangeProgress(t, 52.8, 53.45));
  const panY = computeSpaceCameraPanY(t);

  // Shared Kuro cosmic flight & planet-aim state (0.00px locked to 3D Kuro!)
  const spKuro = computeSpaceKuroState(t);
  const kuroAimPlanetP = spKuro.kuroAimPlanetP;
  const planetPushP = spKuro.planetPushP;
  const camScale = spKuro.camScale;

  // Curved astronaut zero-G trajectories (well separated, reacting gently to ship wake!)
  const astroHosts: Array<{
    key: "maya" | "leo" | "sam";
    name: "Maya" | "Leo" | "Sam";
    phase: number;
    flow: ReturnType<typeof computeSpaceAstronautFlow>;
  }> = [
    { key: "maya", name: "Maya", phase: 0.2, flow: computeSpaceAstronautFlow("maya", t) },
    { key: "leo", name: "Leo", phase: 1.9, flow: computeSpaceAstronautFlow("leo", t) },
    { key: "sam", name: "Sam", phase: 3.6, flow: computeSpaceAstronautFlow("sam", t) },
  ];

  // Passing 16-bit Pixel Spaceship state (50.6–54.3s)
  const ship = computeSpaceShipState(t);

  // Distant upper-cosmos drifting pixel satellite for extra parallax depth
  const satX = lerp(378, -28, rangeProgress(t, 49.5, 55.5));
  const satY = 126 + Math.sin(localT * 1.1) * 6;

  const kuroX = spKuro.kuroX;
  const kuroY = spKuro.kuroY;
  const kuroVelX = spKuro.kuroVelX;

  // Smooth continuous planet axial surface rotation
  const planetRotOffset = (localT * 11.5) % 52;

  // Shooting pixel comet across upper cosmos
  const comet1P = ((Math.max(0, t - 49.5)) * 0.44 + 0.15) % 1;
  const comet1X = 412 - comet1P * 486;
  const comet1Y = 58 + comet1P * 165;

  // Readable zero-G drifting props (placed in clean open pockets so they never overlap astronaut hands or faces!)
  const notebookP = rangeProgress(t, 49.8, 55.3);
  const notebookX = lerp(-22, 382, notebookP);
  const notebookY = lerp(572, 488, notebookP) + Math.sin(localT * 1.5) * 9;
  const notebookRot = -20 + localT * 26;

  const mugP = rangeProgress(t, 50.0, 55.3);
  const mugX = lerp(124, -24, mugP);
  const mugY = lerp(188, 224, mugP) + Math.cos(localT * 1.45) * 7;
  const mugRot = 16 - localT * 24;

  const starLayers = [
    { count: 44, speed: 7, size: 2, opacityBase: 0.55, seedOff: 1 },
    { count: 32, speed: 18, size: 3, opacityBase: 0.82, seedOff: 41 },
    { count: 20, speed: 36, size: 4, opacityBase: 1.0, seedOff: 83 },
  ];

  const celOutlineFilter = `url(#px-cel-outline-${uid})`;

  return (
    <g>
      <defs>
        {/* Crisp 16-bit Cel-Pixel Dark Ink Outline Filter for Characters & Hero Props */}
        <filter
          id={`px-cel-outline-${uid}`}
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feMorphology
            in="SourceAlpha"
            operator="dilate"
            radius="1.4"
            result="dilated"
          />
          <feFlood floodColor="#111014" floodOpacity="1" result="ink" />
          <feComposite in="ink" in2="dilated" operator="in" result="outline" />
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* Clipped Pixel Disc (r = 26) for Turning Golden Planet Aligned at (274, 132) */}
        <clipPath id={`space-planet-${uid}`}>
          <path d="M -16,-26 H 16 V -22 H 22 V -16 H 26 V 16 H 22 V 22 H 16 V 26 H -16 V 22 H -22 V 16 H -26 V -16 H -22 V -22 H -16 Z" />
        </clipPath>
        <radialGradient id={`space-nebula-glow-a-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.34" />
          <stop offset="60%" stopColor="#4C1D95" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#0A0D22" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`space-nebula-glow-b-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.28" />
          <stop offset="62%" stopColor="#1E3A8A" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#0A0D22" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ArtStyleDefs uid={`space-${uid}`} artStyle="pixel-art" />

      {/* Camera wrapper: zooms smoothly toward (PLANET_MATCH_X, PLANET_MATCH_Y) during 54.55–55.5s,
          and pans smoothly up from empty deep lower sky (panY = 500 -> 0 over 49.7–51.35s) */}
      <g
        transform={
          planetPushP > 0.001
            ? `translate(${PLANET_MATCH_X} ${PLANET_MATCH_Y}) scale(${camScale.toFixed(4)}) translate(${-PLANET_MATCH_X} ${-PLANET_MATCH_Y})`
            : undefined
        }
      >
        <g transform={panY > 0.01 ? `translate(0 ${(-panY).toFixed(2)})` : undefined}>
          {/* Full Overscan Layered 16-bit Deep Cosmos Sky Bands (Extending Deep Below y=640..1340 for Opening Pan-Up!) */}
          <g shapeRendering="crispEdges">
            <rect x="-80" y="-80" width="520" height="1440" fill="#080B1D" />
            <rect x="-80" y="128" width="520" height="176" fill="#101534" />
            <rect x="-80" y="128" width="520" height="24" fill={`url(#pixel-sky-dither-space-${uid})`} />
            <rect x="-80" y="280" width="520" height="24" fill={`url(#pixel-sky-dither-space-${uid})`} opacity="0.18" />
            <rect x="-80" y="304" width="520" height="184" fill="#171C45" />
            <rect x="-80" y="464" width="520" height="24" fill={`url(#pixel-sky-dither-space-${uid})`} />
            <rect x="-80" y="488" width="520" height="212" fill="#0D112B" />
            {/* Deep Lower Cosmos Horizon Bands Revealed During Opening Pan-Up (49.7–51.35s) */}
            <rect x="-80" y="700" width="520" height="24" fill={`url(#pixel-sky-dither-space-${uid})`} />
            <rect x="-80" y="724" width="520" height="196" fill="#12183A" />
            <rect x="-80" y="896" width="520" height="24" fill={`url(#pixel-sky-dither-space-${uid})`} opacity="0.16" />
            <rect x="-80" y="920" width="520" height="440" fill="#070A1B" />
          </g>

          {/* Soft Cosmic Nebula Radiance Behind Pixel Cloud Terraces (Upper + Deep Lower Sky) */}
          <ellipse cx={(92 - localT * 3).toFixed(1)} cy="204" rx="135" ry="68" fill={`url(#space-nebula-glow-a-${uid})`} />
          <ellipse cx={(278 - localT * 5).toFixed(1)} cy="378" rx="145" ry="74" fill={`url(#space-nebula-glow-b-${uid})`} />
          <ellipse cx={(140 - localT * 2.5).toFixed(1)} cy="860" rx="165" ry="86" fill={`url(#space-nebula-glow-a-${uid})`} />
          <ellipse cx={(250 - localT * 3.5).toFixed(1)} cy="1080" rx="150" ry="72" fill={`url(#space-nebula-glow-b-${uid})`} />

          {/* Distant Drifting Pixel Nebula Clouds & Star-Cluster Dust */}
          <g shapeRendering="crispEdges" opacity="0.46" transform={`translate(${(-localT * 5.5).toFixed(2)} 0)`}>
            <rect x="6" y="186" width="144" height="20" fill="#4C2F85" />
            <rect x="26" y="172" width="96" height="14" fill="#6D44B8" />
            <rect x="44" y="164" width="54" height="8" fill="#8B5CF6" opacity="0.65" />

            <rect x="196" y="352" width="160" height="24" fill="#1E4E75" />
            <rect x="224" y="338" width="104" height="14" fill="#2A75A1" />
            <rect x="248" y="330" width="52" height="8" fill="#38BDF8" opacity="0.55" />

            <rect x="20" y="486" width="120" height="18" fill="#3B2470" />
            <rect x="40" y="476" width="76" height="10" fill="#5B36A6" />

            {/* Lower-Sky Pixel Nebula Banks Visible in Empty Opening Sky */}
            <rect x="148" y="812" width="168" height="22" fill="#3F2678" />
            <rect x="176" y="798" width="108" height="14" fill="#633BB0" />
            <rect x="24" y="1012" width="154" height="20" fill="#1A456B" />
            <rect x="52" y="998" width="96" height="12" fill="#2A6D9B" />
          </g>

          {/* Subtle Pixel Constellation Lines Connecting Bright Deep Stars (Upper + Lower Cosmos) */}
          <g stroke={SHOWCASE_PALETTE.cyan} strokeWidth="0.9" strokeDasharray="3 4" opacity="0.24">
            <polyline points="42,74 96,52 146,84 188,62" fill="none" />
            <polyline points="24,334 62,306 108,322" fill="none" />
            <polyline points="64,792 132,760 198,802 266,768" fill="none" />
            <polyline points="86,1022 148,988 214,1006" fill="none" />
          </g>

          {/* 3-Layer Parallax Starfield Covering Full Upper + Deep Lower Cosmos (-16..1294) */}
          <g shapeRendering="crispEdges">
            {starLayers.map((layer, li) =>
              Array.from({ length: layer.count }, (_, i) => {
                const seed = layer.seedOff + i;
                const baseX = seededRand(seed * 11 + 3) * 440;
                const sx = (((baseX - localT * layer.speed) % 440) + 440) % 440 - 40;
                const sy = -16 + seededRand(seed * 17 + 7) * 1310;
                const twinkleWave = 0.5 + 0.5 * Math.sin(t * (2.8 + li * 0.9) + i * 2.1);
                const op = layer.opacityBase * (0.38 + twinkleWave * 0.62);
                const isSparkle = li === 2 && i % 3 === 0;
                const col =
                  i % 5 === 0
                    ? SHOWCASE_PALETTE.cyan
                    : i % 4 === 0
                      ? SHOWCASE_PALETTE.gold
                      : "#FAF7F2";
              return (
                <g key={`star-${li}-${i}`} opacity={op.toFixed(2)}>
                  <rect x={sx.toFixed(1)} y={sy.toFixed(1)} width={layer.size} height={layer.size} fill={col} />
                  {isSparkle && twinkleWave > 0.55 && (
                    <>
                      <rect x={(sx - 3).toFixed(1)} y={(sy + 1).toFixed(1)} width="3" height="2" fill={col} opacity="0.65" />
                      <rect x={(sx + 4).toFixed(1)} y={(sy + 1).toFixed(1)} width="3" height="2" fill={col} opacity="0.65" />
                      <rect x={(sx + 1).toFixed(1)} y={(sy - 3).toFixed(1)} width="2" height="3" fill={col} opacity="0.65" />
                      <rect x={(sx + 1).toFixed(1)} y={(sy + 4).toFixed(1)} width="2" height="3" fill={col} opacity="0.65" />
                    </>
                  )}
                </g>
              );
            })
          )}
        </g>

        {/* Distant Drifting 16-bit Orbital Satellite */}
        <g
          transform={`translate(${satX.toFixed(2)} ${satY.toFixed(2)}) rotate(${(-8 + Math.sin(localT * 1.4) * 5).toFixed(1)})`}
          shapeRendering="crispEdges"
          opacity="0.78"
        >
          {/* Solar Wing Panels */}
          <rect x="-22" y="-3" width="14" height="6" fill="#1D4ED8" stroke="#60A5FA" strokeWidth="1" />
          <rect x="8" y="-3" width="14" height="6" fill="#1D4ED8" stroke="#60A5FA" strokeWidth="1" />
          {/* Core Bus & Dish */}
          <rect x="-5" y="-5" width="10" height="10" fill="#CBD5E1" />
          <rect x="-3" y="-3" width="6" height="4" fill="#F8FAFC" />
          <rect x="-1" y="5" width="2" height="4" fill="#94A3B8" />
          <rect x="-4" y="9" width="8" height="2" fill={SHOWCASE_PALETTE.gold} />
          <rect x="-1" y="-8" width="2" height="3" fill={SHOWCASE_PALETTE.coral} opacity={(0.4 + 0.6 * Math.abs(Math.sin(t * 5))).toFixed(2)} />
        </g>

        {/* Sculpted 16-bit Pixel Crescent Moon (Top Left — Clean Stepped Crescent Curve!) */}
        <g transform="translate(64 118)" shapeRendering="crispEdges">
          <rect x="-6" y="-20" width="12" height="4" fill="#D4F7FF" />
          <rect x="-14" y="-16" width="16" height="4" fill="#B8F3FF" />
          <rect x="-18" y="-12" width="14" height="4" fill="#B8F3FF" />
          <rect x="-20" y="-8" width="12" height="16" fill="#9EEBF9" />
          <rect x="-18" y="8" width="14" height="4" fill="#8BE1F5" />
          <rect x="-14" y="12" width="16" height="4" fill="#7CD4EB" />
          <rect x="-6" y="16" width="14" height="4" fill="#6BC5DE" />
          {/* Tiny Pixel Craters & Highlight */}
          <rect x="-16" y="-6" width="4" height="4" fill="#E8FCFF" />
          <rect x="-14" y="4" width="4" height="4" fill="#5CB2CC" />
        </g>

        {/* MATCH-CUT GOLDEN RINGED PLANET AT EXACT (274, 132) MATCHING FOREST'S CLAY MOON! */}
        <g transform={`translate(${PLANET_MATCH_X} ${PLANET_MATCH_Y})`} shapeRendering="crispEdges">
          {/* Stepped Octagonal Warm Pixel Halo (No Ugly Flat Gray Square!) */}
          <path
            d="M -20,-34 H 20 V -30 H 28 V -22 H 34 V 22 H 28 V 30 H 20 V 34 H -20 V 30 H -28 V 22 H -34 V -22 H -28 V -30 H -20 Z"
            fill="#F5D67B"
            opacity="0.12"
          />
          <path
            d="M -18,-30 H 18 V -26 H 24 V -18 H 30 V 18 H 24 V 26 H 18 V 30 H -18 V 26 H -24 V 18 H -30 V -18 H -24 V -26 H -18 Z"
            fill="#FFF0B8"
            opacity="0.15"
          />

          {/* Back Ring Segment (Fades Slightly as Match-Cut Zoom Begins) */}
          <g opacity={(1 - planetPushP * 0.65).toFixed(2)}>
            <rect x="-46" y="-8" width="92" height="8" fill="#B8883C" />
            <rect x="-38" y="-12" width="76" height="4" fill="#8C6429" />
          </g>

          {/* Clipped Golden-Yellow Planet Disc (#F5D67B Core Matching Forest Clay Moon!) */}
          <g clipPath={`url(#space-planet-${uid})`}>
            <rect x="-26" y="-26" width="52" height="52" fill="#F5D67B" />
            <rect x="-26" y="-26" width="52" height="10" fill="#FCE6A4" />
            <rect x="-26" y="-6" width="52" height="8" fill="#E8BD5A" />
            <rect x="-26" y="10" width="52" height="8" fill="#DBA94A" />
            <rect x="-26" y="18" width="52" height="8" fill="#C7923A" />

            {/* Smooth Continuous Scrolling Atmospheric Bands & Storm Spot */}
            <g transform={`translate(${planetRotOffset.toFixed(2)} 0)`}>
              {[-52, 0, 52].map((ox) => (
                <g key={ox} transform={`translate(${ox} 0)`}>
                  <rect x="-18" y="-16" width="16" height="4" fill="#FFF5D4" />
                  <rect x="4" y="-12" width="12" height="4" fill="#FCE6A4" />
                  <rect x="-10" y="-4" width="12" height="8" fill="#E39D42" />
                  <rect x="-6" y="-4" width="4" height="4" fill="#FFF0B8" />
                  <rect x="10" y="6" width="14" height="4" fill="#F5D67B" />
                  <rect x="-20" y="14" width="16" height="4" fill="#B88332" />
                </g>
              ))}
            </g>
            {/* Subtle Right Limb Shadow (Softens Out on Push-In) */}
            <rect
              x="18"
              y="-26"
              width="8"
              height="52"
              fill="#18122B"
              opacity={(0.26 * (1 - planetPushP * 0.8)).toFixed(2)}
            />
          </g>

          {/* Front Golden Ring Crossing in Front of Planet */}
          <g opacity={(1 - planetPushP * 0.72).toFixed(2)}>
            <rect x="-50" y="0" width="100" height="8" fill="#F7C948" />
            <rect x="-42" y="8" width="84" height="4" fill="#FFF0B3" />
          </g>
        </g>

        {/* Smooth 60fps Shooting Pixel Comet */}
        <g shapeRendering="crispEdges">
          <rect x={comet1X.toFixed(1)} y={comet1Y.toFixed(1)} width="6" height="6" fill="#FFFFFF" />
          <rect x={(comet1X + 6).toFixed(1)} y={(comet1Y - 3).toFixed(1)} width="8" height="4" fill={SHOWCASE_PALETTE.cyan} />
          <rect x={(comet1X + 14).toFixed(1)} y={(comet1Y - 6).toFixed(1)} width="12" height="3" fill={SHOWCASE_PALETTE.cyan} opacity="0.6" />
          <rect x={(comet1X + 26).toFixed(1)} y={(comet1Y - 9).toFixed(1)} width="14" height="2" fill="#7C3AED" opacity="0.45" />
        </g>

        {/* HERO PASSING 16-BIT PIXEL SPACESHIP (Sweeping Smoothly Behind Astronauts!) */}
        {ship.visible && (
          <g filter={celOutlineFilter}>
            <PixelSpaceship
              x={ship.x}
              y={ship.y}
              rotDeg={ship.rotDeg}
              scale={ship.scale}
              thrusterPhase={ship.thrusterPhase}
            />
          </g>
        )}

        {/* Midground Drifting Coffee Mug */}
        <g
          filter={celOutlineFilter}
          transform={`translate(${mugX.toFixed(2)} ${mugY.toFixed(2)}) rotate(${mugRot.toFixed(1)}) scale(1.06)`}
          shapeRendering="crispEdges"
        >
          <rect x="-10" y="-12" width="20" height="24" fill="#FAF7F2" stroke="#1E1B24" strokeWidth="2" />
          <rect x="10" y="-6" width="6" height="12" fill="none" stroke="#FAF7F2" strokeWidth="3" />
          <rect x="-6" y="-4" width="12" height="6" fill={SHOWCASE_PALETTE.gold} />
          {/* Floating zero-G coffee droplets drifting gently out of mug */}
          <rect x="-4" y={(-21 + Math.sin(t * 4) * 2).toFixed(1)} width="4" height="4" fill="#6B3F24" />
          <rect x="4" y={(-27 + Math.cos(t * 3.5) * 2.5).toFixed(1)} width="4" height="4" fill="#8C5330" />
        </g>

        {/* Smooth Curved Zero-G Light-Tether Ribbons & Animated Jetpack Exhaust Plumes */}
        {astroHosts.map((h) => {
          const { x, y, facing, thrusterPower } = h.flow;
          const midX = (x + kuroX) * 0.5 + Math.sin(t * 1.9 + h.phase) * 18;
          const midY = (y - 62 + kuroY + 14) * 0.5 + Math.cos(t * 1.7 + h.phase) * 14;
          const jetX = x - facing * 22;
          const jetY = y - 50;
          const flameH = 8 + thrusterPower * 10;
          return (
            <g key={`tether-${h.key}`}>
              {/* Graceful curved zero-G tether arc with subtle animated dash drift */}
              <path
                d={`M ${x.toFixed(1)} ${(y - 62).toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${kuroX.toFixed(1)} ${(kuroY + 14).toFixed(1)}`}
                fill="none"
                stroke={SHOWCASE_PALETTE.cyan}
                strokeWidth="1.6"
                strokeDasharray="4 6"
                strokeDashoffset={(-t * 18).toFixed(1)}
                opacity="0.34"
              />
              {/* Smooth pulsing pixel thruster flame beneath astronaut pack */}
              <g shapeRendering="crispEdges">
                <rect
                  x={(jetX - 4).toFixed(1)}
                  y={jetY.toFixed(1)}
                  width="8"
                  height={flameH.toFixed(1)}
                  fill={SHOWCASE_PALETTE.cyan}
                  opacity={(0.45 + thrusterPower * 0.4).toFixed(2)}
                />
                <rect
                  x={(jetX - 2).toFixed(1)}
                  y={(jetY + 2).toFixed(1)}
                  width="4"
                  height={(flameH * 0.58).toFixed(1)}
                  fill="#FFFFFF"
                  opacity={(0.5 + thrusterPower * 0.4).toFixed(2)}
                />
              </g>
            </g>
          );
        })}

        {/* FULL-BODY Articulated Pixel-Art Astro Hosts (omitted here when ShowcaseStage renders ONLY hosts via PixelArtCanvas) */}
        {!omitSpaceHosts &&
          astroHosts.map((h) => (
            <g
              key={h.key}
              filter={celOutlineFilter}
              transform={`rotate(${h.flow.rollDeg.toFixed(2)} ${h.flow.x.toFixed(2)} ${(h.flow.y - 52).toFixed(2)})`}
            >
              <ArticulatedCharacter
                actorKey={h.key}
                x={h.flow.x}
                y={h.flow.y}
                scale={h.flow.scale}
                t={t}
                action="zero_g_float"
                phase={h.phase}
                styleMode="pixel"
                cast="astro"
                facing={h.flow.facing}
                isSpeaking={
                  activeSpeaker === h.name ||
                  (voiceEnergies ? voiceEnergies[h.key] >= 0.08 : false)
                }
                voiceEnergy={voiceEnergies?.[h.key]}
                smoothMotion={true}
              />
            </g>
          ))}

        {/* Kuro Aiming Sparkle Beam Toward Golden Planet (53.85–55.5s) */}
        {kuroAimPlanetP > 0.15 && (
          <g opacity={(kuroAimPlanetP * (1 - planetPushP * 0.4)).toFixed(2)}>
            <line
              x1={(kuroX + 16).toFixed(1)}
              y1={(kuroY - 6).toFixed(1)}
              x2={(PLANET_MATCH_X - 28).toFixed(1)}
              y2={(PLANET_MATCH_Y + 6).toFixed(1)}
              stroke="#FFF0B8"
              strokeWidth="2.8"
              strokeDasharray="4 4"
            />
            <rect x={PLANET_MATCH_X - 38} y={PLANET_MATCH_Y - 12} width="4" height="4" fill={SHOWCASE_PALETTE.gold} />
            <rect x={PLANET_MATCH_X - 34} y={PLANET_MATCH_Y + 18} width="4" height="4" fill={SHOWCASE_PALETTE.cyan} />
          </g>
        )}

        {/* World-Space Orbiting -> Planet-Pointing Kuro With Smooth Comet Trail (Never Exits Early!) */}
        {kuroY - panY > -40 && (
          <KuroMotionTrail
            headX={kuroX}
            headY={kuroY + 4}
            tailX={kuroX - clamp(kuroVelX / 68, -1, 1) * 74}
            tailY={kuroY + 24}
            ctrlX={kuroX - clamp(kuroVelX / 68, -1, 1) * 36}
            ctrlY={kuroY + 18}
            t={t}
            maxHalfWidth={7.5}
            renderStyle="pixel"
            sparkleDensity={0.9}
            intensity={0.88}
          />
        )}
        {!hideKuroActor && (
          <ShowcaseKuroActor
            x={kuroX}
            y={kuroY}
            scale={0.82}
            t={t}
            action={spKuro.action}
            localP={kuroAimPlanetP}
            yawDeg={spKuro.yawDeg}
            pitchDeg={spKuro.pitchDeg}
            rotation={spKuro.rollDeg}
            expression={spKuro.expression}
            renderStyle="pixel"
          />
        )}

        {/* Foreground Drifting Spiral Notebook */}
        <g
          filter={celOutlineFilter}
          transform={`translate(${notebookX.toFixed(2)} ${notebookY.toFixed(2)}) rotate(${notebookRot.toFixed(1)}) scale(1.1)`}
          shapeRendering="crispEdges"
        >
          <rect x="-12" y="-16" width="24" height="32" fill="#FAF7F2" stroke="#1E1B24" strokeWidth="2" />
          <rect x="-12" y="-16" width="6" height="32" fill={SHOWCASE_PALETTE.coral} />
          <rect x="-15" y="-12" width="4" height="3" fill="#94A3B8" />
          <rect x="-15" y="-4" width="4" height="3" fill="#94A3B8" />
          <rect x="-15" y="4" width="4" height="3" fill="#94A3B8" />
          <rect x="-15" y="12" width="4" height="3" fill="#94A3B8" />
          <rect x="-2" y="-8" width="10" height="4" fill="#3B6FD8" />
          <rect x="-2" y="0" width="10" height="4" fill="#94A3B8" />
          <rect x="-2" y="8" width="8" height="4" fill="#94A3B8" />
        </g>
        </g>
      </g>

      {/* Crisp 16-bit Pixel HUD Banner on Maya's "Synced captions, though!" (48.3–50.6s) */}
      {syncedBadge > 0.02 && planetPushP < 0.75 && (
        <g
          opacity={(syncedBadge * (1 - planetPushP)).toFixed(2)}
          transform={`translate(180 ${(84 - (1 - syncedBadge) * 10).toFixed(1)})`}
          shapeRendering="crispEdges"
        >
          <rect
            x="-86"
            y="-18"
            width="172"
            height="36"
            fill="#0F1430"
            stroke={SHOWCASE_PALETTE.cyan}
            strokeWidth="3"
          />
          <rect
            x="-82"
            y="-14"
            width="164"
            height="28"
            fill="none"
            stroke="#FAF7F2"
            strokeOpacity="0.2"
            strokeWidth="1"
          />
          {[0, 1, 2, 3].map((bi) => {
            const bh = 6 + Math.abs(Math.sin(t * 7.5 + bi * 1.4)) * 12;
            return (
              <rect
                key={bi}
                x={-72 + bi * 7}
                y={(8 - bh).toFixed(1)}
                width="4"
                height={bh.toFixed(1)}
                fill={bi % 2 === 0 ? SHOWCASE_PALETTE.cyan : SHOWCASE_PALETTE.gold}
              />
            );
          })}
          <text
            x="16"
            y="4"
            fill="#FAF7F2"
            fontSize="9.5"
            fontWeight="900"
            letterSpacing="0.8"
            textAnchor="middle"
            fontFamily="monospace"
          >
            SYNCED CAPTIONS
          </text>
        </g>
      )}
    </g>
  );
};

/**
 * Isolated Space Astronaut Hosts layer for transparent PixelArtCanvas compositing.
 * Renders the 3 astronaut hosts in world Space coordinates (including opening panY),
 * while ShowcaseStage applies the exact 60fps planet push-in & claySquish zoom/fade
 * via GPU CSS transform so hosts stay 0.00px locked to the moon zoom with zero sticking!
 */
export const SpaceHostsPixelLayer: React.FC<{
  t: number;
  activeSpeaker: ShowcaseSceneProps["activeSpeaker"];
  voiceEnergies?: ShowcaseSceneProps["voiceEnergies"];
  uid: string;
}> = ({ t, activeSpeaker, voiceEnergies, uid }) => {
  const panY = computeSpaceCameraPanY(t);

  const astroHosts: Array<{
    key: "maya" | "leo" | "sam";
    name: "Maya" | "Leo" | "Sam";
    phase: number;
    flow: ReturnType<typeof computeSpaceAstronautFlow>;
  }> = [
    { key: "maya", name: "Maya", phase: 0.2, flow: computeSpaceAstronautFlow("maya", t) },
    { key: "leo", name: "Leo", phase: 1.9, flow: computeSpaceAstronautFlow("leo", t) },
    { key: "sam", name: "Sam", phase: 3.6, flow: computeSpaceAstronautFlow("sam", t) },
  ];

  const celOutlineFilter = `url(#px-hosts-outline-${uid})`;

  return (
    <g>
      <defs>
        <filter
          id={`px-hosts-outline-${uid}`}
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feMorphology
            in="SourceAlpha"
            operator="dilate"
            radius="1.5"
            result="dilated"
          />
          <feFlood floodColor="#111014" floodOpacity="1" result="ink" />
          <feComposite in="ink" in2="dilated" operator="in" result="outline" />
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g transform={panY > 0.01 ? `translate(0 ${(-panY).toFixed(2)})` : undefined}>
        {astroHosts.map((h) => (
          <g
            key={h.key}
            filter={celOutlineFilter}
            transform={`rotate(${h.flow.rollDeg.toFixed(2)} ${h.flow.x.toFixed(2)} ${(h.flow.y - 52).toFixed(2)})`}
          >
            <ArticulatedCharacter
              actorKey={h.key}
              x={h.flow.x}
              y={h.flow.y}
              scale={h.flow.scale}
              t={t}
              action="zero_g_float"
              phase={h.phase}
              styleMode="pixel"
              cast="astro"
              facing={h.flow.facing}
              isSpeaking={
                activeSpeaker === h.name ||
                (voiceEnergies ? voiceEnergies[h.key] >= 0.08 : false)
              }
              voiceEnergy={voiceEnergies?.[h.key]}
              smoothMotion={true}
            />
          </g>
        ))}
      </g>
    </g>
  );
};
