import React from "react";
import {
  SHOWCASE_PALETTE,
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
  type ShowcaseTransitionId,
} from "@/lib/showcase/meet-kuro-showcase";

import { computePencilSketchWipeState } from "@/lib/showcase/space-forest-sketch";
import { CeilingOpenerTransitionLayer } from "./CeilingOpener3DLayer";

export interface ShowcaseTransitionRenderArgs {
  id: ShowcaseTransitionId;
  progress: number;
  prevLayer: React.ReactNode;
  nextLayer: React.ReactNode;
  t: number;
  reducedMotion: boolean;
  uid: string;
}

const CHANNEL_TAG_BY_TRANSITION: Partial<Record<ShowcaseTransitionId, string>> = {
  phoneBurst: "CH 02",
  doorSlide: "CH 03",
  bellWipe: "CH 04",
  claySquish: "CH 06",
  inkToRain: "CH 08",
  haloShrink: "CH 01",
};

/**
 * Shared Channel-Change visual language: a brief, crisp 0.14–0.24s tune-glitch micro-pulse
 * + corner OSD channel indicator layered lightly at the start of every scene transition,
 * reinforcing that Kuro is flipping channels inside the phone without cluttering the cut.
 */
function renderChannelFlipPulse(
  id: ShowcaseTransitionId,
  p: number,
  t: number
): React.ReactNode {
  const chTag = CHANNEL_TAG_BY_TRANSITION[id];
  if (!chTag || p > 0.34) return null;

  const pulse = Math.sin(clamp(p / 0.34, 0, 1) * Math.PI);
  const scanY1 = (seededRand(Math.floor(t * 40) + 1) * 520 + 60).toFixed(1);
  const scanY2 = (seededRand(Math.floor(t * 40) + 9) * 520 + 60).toFixed(1);

  return (
    <g pointerEvents="none">
      {/* Two crisp thin horizontal channel-tune sync bars */}
      <rect
        x="0"
        y={scanY1}
        width="360"
        height="2.2"
        fill={SHOWCASE_PALETTE.cyan}
        opacity={(pulse * 0.52).toFixed(2)}
      />
      <rect
        x="0"
        y={scanY2}
        width="360"
        height="1.6"
        fill="#FAF7F2"
        opacity={(pulse * 0.42).toFixed(2)}
      />
      {/* Crisp Minimal Corner Channel OSD Indicator */}
      <g opacity={(pulse * 0.88).toFixed(2)} transform="translate(292 24)">
        <rect x="0" y="0" width="52" height="18" rx="4" fill="#0B0D12" fillOpacity="0.72" stroke={SHOWCASE_PALETTE.cyan} strokeOpacity="0.65" strokeWidth="1" />
        <text
          x="26"
          y="12"
          fill={SHOWCASE_PALETTE.cyan}
          fontSize="8.5"
          fontWeight="800"
          letterSpacing="0.8"
          textAnchor="middle"
          fontFamily="monospace"
        >
          {chTag}
        </text>
      </g>
    </g>
  );
}

/**
 * Renders all 10 cinematic deterministic transitions for Meet Kuro,
 * including CRT Switching On (`inkToRain` at 62s), CRT Switching Off -> Golden Ring
 * (`haloShrink` at 68s), and the shared Channel-Change micro-pulse.
 * Falls back cleanly to opacity cross-fade when `prefers-reduced-motion` is enabled.
 */
export function renderShowcaseTransition({
  id,
  progress,
  prevLayer,
  nextLayer,
  t,
  reducedMotion,
  uid,
}: ShowcaseTransitionRenderArgs): React.ReactNode {
  const p = clamp(progress, 0, 1);

  if (reducedMotion) {
    return (
      <g>
        {prevLayer}
        <g opacity={p}>{nextLayer}</g>
      </g>
    );
  }

  let body: React.ReactNode;

  switch (id) {
    case "glitch": {
      // Studio's progressive glitch bars, RGB tears, and final fade-out black (16.55–17.0s)
      // render in StudioForegroundGlitchOverlay at z-15 IN FRONT OF 3D Kuro so Kuro sits
      // genuinely behind the glitch layer while getting sucked back into the crack!
      body = <g>{nextLayer}</g>;
      break;
    }

    case "flicker": {
      // Smooth fade-in from Studio's fade-out black into the calm commuter train (ZERO dead black still frames!)
      const fadeBlackOpacity = 1 - smoothstep(rangeProgress(p, 0.0, 0.68));
      const tuneShimmer = Math.sin(clamp(p / 0.55, 0, 1) * Math.PI) * 0.28;
      body = (
        <g>
          {nextLayer}
          {fadeBlackOpacity > 0.005 && (
            <rect
              width="360"
              height="640"
              fill="#07070A"
              opacity={fadeBlackOpacity.toFixed(3)}
            />
          )}
          {tuneShimmer > 0.01 && (
            <rect
              x="0"
              y={(180 + p * 260).toFixed(1)}
              width="360"
              height="2.2"
              fill={SHOWCASE_PALETTE.cyan}
              opacity={tuneShimmer.toFixed(2)}
            />
          )}
        </g>
      );
      break;
    }

    case "phoneBurst": {
      const clipId = `tr-phone-${uid}`;
      const r = smoothstep(p) * 520;
      body = (
        <g>
          {prevLayer}
          <defs>
            <clipPath id={clipId}>
              <circle cx="216" cy="340" r={r} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>{nextLayer}</g>
          <circle
            cx="216"
            cy="340"
            r={r}
            fill="none"
            stroke={SHOWCASE_PALETTE.cyan}
            strokeWidth={Math.max(1, 9 * (1 - p))}
            opacity={1 - p * 0.85}
          />
          <circle
            cx="216"
            cy="340"
            r={Math.max(0, r - 12)}
            fill="none"
            stroke={SHOWCASE_PALETTE.gold}
            strokeWidth={Math.max(1, 4 * (1 - p))}
            opacity={1 - p}
          />
        </g>
      );
      break;
    }

    case "doorSlide": {
      // Brushed-steel commuter train doors (consistent with TrainInteriorParts / aisle.tsx)
      // slide smoothly open to reveal the twilight neighborhood street — ZERO yellow rectangle overlay!
      const s = smoothstep(p);
      const pushScale = lerp(1.0, 1.36, smoothstep(rangeProgress(p, 0.28, 1.0)));
      const nextScale = lerp(0.93, 1.0, s);
      const leftX = -188 * s;
      const rightX = 180 + 188 * s;
      const frameOpacity = clamp(1 - rangeProgress(p, 0.76, 1.0), 0, 1);
      const steelGradId = `tr-ds-steel-${uid}`;
      const glassGradId = `tr-ds-glass-${uid}`;
      const railGradId = `tr-ds-rail-${uid}`;
      const floorGradId = `tr-ds-floor-${uid}`;

      body = (
        <g>
          <defs>
            <linearGradient id={steelGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C4CCD8" />
              <stop offset="50%" stopColor="#B2BAC7" />
              <stop offset="100%" stopColor="#97A1B1" />
            </linearGradient>
            <linearGradient id={glassGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2E3654" />
              <stop offset="55%" stopColor="#434C6B" />
              <stop offset="100%" stopColor="#262C42" />
            </linearGradient>
            <linearGradient id={railGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF4B8" />
              <stop offset="30%" stopColor="#FFE068" />
              <stop offset="65%" stopColor="#EAA91E" />
              <stop offset="100%" stopColor="#996708" />
            </linearGradient>
            <linearGradient id={floorGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C8696" />
              <stop offset="100%" stopColor="#566070" />
            </linearGradient>
          </defs>

          <g transform={`translate(180 320) scale(${nextScale.toFixed(3)}) translate(-180 -320)`}>
            {nextLayer}
          </g>

          <g
            opacity={frameOpacity}
            transform={`translate(180 320) scale(${pushScale.toFixed(3)}) translate(-180 -320)`}
          >
            {/* Left Brushed-Steel Sliding Door Leaf */}
            <g>
              <rect x={leftX} y="88" width="180" height="486" fill={`url(#${steelGradId})`} />
              {/* Subtle vertical brushed-steel sheen & recessed lower kickplate */}
              <rect x={leftX + 12} y="88" width="14" height="486" fill="#DCE3EE" opacity="0.22" />
              <rect x={leftX + 10} y="486" width="156" height="82" rx="2" fill="#8C96A6" opacity="0.45" />
              {/* Rounded Door Window with Rubber Gasket & Twilight Glass Glint */}
              <rect x={leftX + 26} y="148" width="124" height="202" rx="18" fill="#2F3542" />
              <rect x={leftX + 32} y="154" width="112" height="190" rx="14" fill={`url(#${glassGradId})`} />
              <polygon
                points={`${(leftX + 38).toFixed(1)},158 ${(leftX + 74).toFixed(1)},158 ${(leftX + 38).toFixed(1)},268`}
                fill="#FFFFFF"
                opacity="0.11"
              />
              {/* Recessed Brushed Oval Door Handle */}
              <rect x={leftX + 144} y="370" width="15" height="46" rx="7.5" fill="#7D8798" stroke="#D3DBE6" strokeWidth="1.4" />
              <rect x={leftX + 148} y="376" width="7" height="34" rx="3.5" fill="#636D7D" />
              {/* Center Rubber Bumper Gasket */}
              <rect x={leftX + 172} y="88" width="8" height="486" fill="#2C323E" />
              <line x1={leftX + 172} y1="88" x2={leftX + 172} y2="574" stroke="#6E7889" strokeWidth="1" />
            </g>

            {/* Right Brushed-Steel Sliding Door Leaf */}
            <g>
              <rect x={rightX} y="88" width="180" height="486" fill={`url(#${steelGradId})`} />
              <rect x={rightX + 154} y="88" width="14" height="486" fill="#DCE3EE" opacity="0.22" />
              <rect x={rightX + 14} y="486" width="156" height="82" rx="2" fill="#8C96A6" opacity="0.45" />
              {/* Rounded Door Window with Rubber Gasket & Twilight Glass Glint */}
              <rect x={rightX + 30} y="148" width="124" height="202" rx="18" fill="#2F3542" />
              <rect x={rightX + 36} y="154" width="112" height="190" rx="14" fill={`url(#${glassGradId})`} />
              <polygon
                points={`${(rightX + 42).toFixed(1)},158 ${(rightX + 78).toFixed(1)},158 ${(rightX + 42).toFixed(1)},268`}
                fill="#FFFFFF"
                opacity="0.11"
              />
              {/* Recessed Brushed Oval Door Handle */}
              <rect x={rightX + 21} y="370" width="15" height="46" rx="7.5" fill="#7D8798" stroke="#D3DBE6" strokeWidth="1.4" />
              <rect x={rightX + 25} y="376" width="7" height="34" rx="3.5" fill="#636D7D" />
              {/* Center Rubber Bumper Gasket */}
              <rect x={rightX} y="88" width="8" height="486" fill="#2C323E" />
              <line x1={rightX + 8} y1="88" x2={rightX + 8} y2="574" stroke="#6E7889" strokeWidth="1" />
            </g>

            {/* Consistent Commuter Car Header Wall + Orange-Dot LED Route Sign + Cylindrical Gold Handrail */}
            <rect x="-40" y="-24" width="440" height="114" fill="#D2DAE4" />
            <rect x="-40" y="86" width="440" height="5" fill="#8D97A8" />
            {/* Matching TrainDoorRouteSign Style */}
            <rect x="78" y="26" width="204" height="34" rx="6" fill="#AEB6C4" />
            <rect x="82" y="30" width="196" height="26" rx="4.2" fill="#2B303B" />
            <line x1="98" y1="45" x2="246" y2="45" stroke="#E89E4A" strokeWidth="2.2" />
            {[108, 138, 168, 198, 228].map((dx, di) => (
              <g key={dx}>
                <rect x={dx - 6} y="35" width="12" height="2.2" rx="1" fill="#7D8699" opacity="0.72" />
                <circle
                  cx={dx}
                  cy="45"
                  r={di === 4 ? "4.0" : "3.0"}
                  fill={di === 4 ? "#FF9C42" : "#F5B862"}
                />
              </g>
            ))}
            <path d="M 254 39 L 261 45 L 254 51" fill="none" stroke="#F08F42" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="268" cy="45" r="1.6" fill="#F5B25C" />
            {/* Overhead 3D Cylindrical Golden Handrail Bar */}
            <rect x="-40" y="75" width="440" height="8" rx="4" fill={`url(#${railGradId})`} />
            <rect x="-40" y="76.4" width="440" height="1.8" fill="#FFFCE0" opacity="0.85" />

            {/* Consistent Metro Door Threshold & Brushed Steel Track Groove */}
            <rect x="-40" y="572" width="440" height="98" fill={`url(#${floorGradId})`} />
            <rect x="-40" y="572" width="440" height="7" fill="#9AA4B4" />
            <line x1="-40" y1="576" x2="400" y2="576" stroke="#323845" strokeWidth="2" />
            <rect x="30" y="584" width="300" height="6" rx="2" fill="#E8B838" opacity="0.72" />
          </g>
        </g>
      );
      break;
    }

    case "bellWipe": {
      const clipId = `tr-bell-door-${uid}`;
      const s = smoothstep(p);
      const dollyScale = lerp(0.58, 2.35, s);
      const openingW = lerp(132, 390, s);
      const openingH = lerp(246, 680, s);
      const openingX = 180 - openingW * 0.5;
      const openingY = 330 - openingH * 0.5;
      const frameOpacity = clamp(1 - rangeProgress(p, 0.78, 1.0), 0, 1);

      body = (
        <g>
          <g transform={`translate(180 320) scale(${lerp(1, 1.18, s).toFixed(3)}) translate(-180 -320)`}>
            {prevLayer}
          </g>
          <defs>
            <clipPath id={clipId}>
              <rect
                x={openingX.toFixed(1)}
                y={openingY.toFixed(1)}
                width={openingW.toFixed(1)}
                height={openingH.toFixed(1)}
                rx={Math.max(2, (1 - s) * 8).toFixed(1)}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <g transform={`translate(180 320) scale(${lerp(0.88, 1.0, s).toFixed(3)}) translate(-180 -320)`}>
              {nextLayer}
            </g>
          </g>
          <g opacity={frameOpacity}>
            <rect
              x={(openingX - 14).toFixed(1)}
              y={(openingY - 14).toFixed(1)}
              width={(openingW + 28).toFixed(1)}
              height={(openingH + 28).toFixed(1)}
              rx="8"
              fill="none"
              stroke="#7A482B"
              strokeWidth={lerp(12, 24, s).toFixed(1)}
            />
            <rect
              x={(openingX - 4).toFixed(1)}
              y={(openingY - 4).toFixed(1)}
              width={(openingW + 8).toFixed(1)}
              height={(openingH + 8).toFixed(1)}
              rx="5"
              fill="none"
              stroke="#C98A54"
              strokeWidth="3"
            />
            <g transform={`translate(180 ${(openingY - 26).toFixed(1)}) scale(${clamp(dollyScale * 0.85, 0.6, 1.6).toFixed(2)})`}>
              {[0, 1, 2].map((ri) => {
                const rp = clamp((p * 1.35 - ri * 0.22) % 1, 0, 1);
                return (
                  <circle
                    key={ri}
                    cx="0"
                    cy="0"
                    r={(14 + rp * 115).toFixed(1)}
                    fill="none"
                    stroke={ri % 2 === 0 ? SHOWCASE_PALETTE.gold : "#FAF7F2"}
                    strokeWidth={(3.5 * (1 - rp)).toFixed(2)}
                    opacity={((1 - rp) * 0.82).toFixed(2)}
                  />
                );
              })}
              <g transform={`rotate(${(Math.sin(t * 48) * 9 * (1 - p)).toFixed(1)})`}>
                <circle cx="0" cy="0" r="12" fill="#D9942A" stroke="#7A482B" strokeWidth="2.2" />
                <circle cx="0" cy="0" r="6" fill="#FCE098" />
                <rect x="-2.5" y="10" width="5" height="6" rx="2" fill="#5E371F" />
              </g>
            </g>
          </g>
        </g>
      );
      break;
    }

    case "windowZoom": {
      // TRUE 3D PERSPECTIVE CEILING OPENER (45.0–46.6s, continuous with Classroom 44.0–45.0s):
      // ONE continuous pinhole camera rising through 0.25m-thick sliding ceiling tiles,
      // 4-layer parallax sky (blue -> dusk -> navy -> black), foreshortened rising hosts popping
      // into astronaut suits at ~45.6s, and 3-step nearest-neighbor pixelation across 46.2–46.6s!
      body = (
        <CeilingOpenerTransitionLayer
          t={t}
          progress={p}
          prevLayer={prevLayer}
          nextLayer={nextLayer}
          uid={uid}
        />
      );
      break;
    }

    case "claySquish": {
      // PLANET -> CLAY MOON MATCH CUT (51.0–52.0s) — ZERO whole-frame squishing/flattening!
      // Both Space's golden ringed planet and Forest's yellow clay moon sit at exact (274, 132).
      // 1. Push into (274, 132) until golden planet disc fills the frame (0.0..0.38)
      // 2. Cross-dissolve pixel planet disc into smooth golden-yellow clay moon surface (0.24..0.56)
      // 3. Pull back cleanly from (274, 132) revealing the full sculpted claymation forest (0.42..1.0)!
      const MATCH_X = 274;
      const MATCH_Y = 132;
      const zoomInP = smoothstep(rangeProgress(p, 0.0, 0.42));
      const discPeak =
        smoothstep(rangeProgress(p, 0.16, 0.36)) *
        (1 - smoothstep(rangeProgress(p, 0.46, 0.68)));
      const pullOutP = smoothstep(rangeProgress(p, 0.4, 1.0));
      const prevZoom = lerp(1.0, 5.4, zoomInP);
      const nextZoom = lerp(9.2, 1.0, pullOutP);
      const clayGradId = `tr-planet-moon-${uid}`;

      body = (
        <g>
          <defs>
            <radialGradient id={clayGradId} cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#FFF3C4" />
              <stop offset="52%" stopColor="#F5D67B" />
              <stop offset="100%" stopColor="#DFB654" />
            </radialGradient>
          </defs>

          {p < 0.48 ? (
            <g
              transform={`translate(${MATCH_X} ${MATCH_Y}) scale(${prevZoom.toFixed(4)}) translate(${-MATCH_X} ${-MATCH_Y})`}
            >
              {prevLayer}
            </g>
          ) : (
            <g
              transform={`translate(${MATCH_X} ${MATCH_Y}) scale(${nextZoom.toFixed(4)}) translate(${-MATCH_X} ${-MATCH_Y})`}
            >
              {nextLayer}
            </g>
          )}

          {/* Seamless Golden Planet -> Yellow Clay Moon Full-Frame Disc Cross-Dissolve */}
          {discPeak > 0.01 && (
            <g opacity={discPeak.toFixed(3)}>
              <rect width="360" height="640" fill={`url(#${clayGradId})`} />
              {/* Subtle Sculpted Clay Dimples Fading In During Midpoint */}
              <g opacity={smoothstep(rangeProgress(p, 0.28, 0.52)).toFixed(2)}>
                <circle cx="118" cy="210" r="34" fill="#FFF7DA" opacity="0.45" />
                <circle cx="256" cy="396" r="42" fill="#DCAC4A" opacity="0.32" />
                <circle cx="136" cy="468" r="24" fill="#DCAC4A" opacity="0.28" />
              </g>
            </g>
          )}
        </g>
      );
      break;
    }

    case "pagePullback": {
      // TOP-TO-BOTTOM HAND-DRAWN PENCIL SKETCH WIPE (57.0–58.4s):
      // Sweeps organically down the frame like an illustrator rapidly sketching Clay Forest
      // into warm dot-grid paper, graphite forest pines, and hand-drawn hosts from top to bottom!
      const clipId = `tr-pencil-sketch-${uid}`;
      const dryBrushGradId = `tr-pencil-drybrush-${uid}`;
      const wipe = computePencilSketchWipeState(p);

      body = (
        <g>
          <defs>
            <clipPath id={clipId}>
              <path d={wipe.clipPathD} />
            </clipPath>
            <linearGradient id={dryBrushGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FAF5E8" stopOpacity="0.92" />
              <stop offset="38%" stopColor="#F5EFE0" stopOpacity="0.58" />
              <stop offset="72%" stopColor="#EFE6D2" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FAF5E8" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Underlying Clay Forest World Waiting to Be Sketched Over */}
          {prevLayer}

          {/* Soft Feathered Paper-Tooth Dry-Brush Wash Just Ahead of the Pencil Frontier */}
          {wipe.pencilOpacity > 0.02 && (
            <rect
              x="-24"
              y={(wipe.sweepY - 18).toFixed(1)}
              width="408"
              height="62"
              fill={`url(#${dryBrushGradId})`}
              opacity={(wipe.pencilOpacity * 0.92).toFixed(2)}
            />
          )}

          {/* Top-to-Bottom Revealed Sketchbook Page (Paper + Graphite Forest + Rough-Sketched Hosts!) */}
          <g clipPath={`url(#${clipId})`}>{nextLayer}</g>

          {/* Hand-Sketched Graphite Frontier & Rapid Diagonal Shading Strokes */}
          {wipe.pencilOpacity > 0.02 && (
            <g pointerEvents="none">
              {/* Loose broken charcoal sketch contour (organic pencil-stroke texture, never a hard tear line) */}
              <path
                d={wipe.frontierPathD}
                fill="none"
                stroke="#2E2A36"
                strokeWidth="1.55"
                strokeDasharray="16 6 9 4"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={(wipe.pencilOpacity * 0.56).toFixed(2)}
              />
              {/* Secondary faint dry-graphite over-sketch pass */}
              <path
                d={wipe.frontierPathD}
                transform="translate(-1.5 3.5)"
                fill="none"
                stroke="#645D70"
                strokeWidth="1.05"
                strokeDasharray="10 7 5 4"
                strokeLinecap="round"
                opacity={(wipe.pencilOpacity * 0.44).toFixed(2)}
              />

              {/* Diagonal Cross-Hatch Pencil Shading Strokes Sweeping Across the Active Reveal Edge */}
              {wipe.hatchStrokes.map((stStroke, idx) => (
                <line
                  key={`ph-${idx}`}
                  x1={stStroke.x1.toFixed(1)}
                  y1={stStroke.y1.toFixed(1)}
                  x2={stStroke.x2.toFixed(1)}
                  y2={stStroke.y2.toFixed(1)}
                  stroke={idx % 3 === 0 ? "#201D26" : idx % 3 === 1 ? "#4B4656" : "#6E677A"}
                  strokeWidth={stStroke.width.toFixed(1)}
                  strokeLinecap="round"
                  opacity={stStroke.opacity.toFixed(2)}
                />
              ))}

              {/* Subtle Graphite Dust Flecks Puffing Near the Sketching Pencil Tip */}
              {[0, 1, 2, 3, 4].map((di) => {
                const ang = di * 1.3 + p * 22;
                const rad = 7 + (di % 3) * 6;
                return (
                  <circle
                    key={`pd-${di}`}
                    cx={(wipe.pencilTipX + Math.cos(ang) * rad).toFixed(1)}
                    cy={(wipe.pencilTipY + Math.sin(ang) * rad * 0.55).toFixed(1)}
                    r={di % 2 === 0 ? "1.6" : "1.1"}
                    fill="#2A2633"
                    opacity={(wipe.pencilOpacity * 0.55).toFixed(2)}
                  />
                );
              })}

              {/* Actively Sketching Wooden #2 Graphite Pencil Sweeping Left-to-Right Along the Frontier! */}
              <g
                transform={`translate(${wipe.pencilTipX.toFixed(1)} ${wipe.pencilTipY.toFixed(1)}) rotate(${wipe.pencilRotDeg.toFixed(1)})`}
                opacity={wipe.pencilOpacity.toFixed(2)}
              >
                {/* Soft contact shadow on sketchbook paper beneath pencil */}
                <ellipse cx="26" cy="11" rx="34" ry="5" fill="#1E1B24" opacity="0.16" />
                {/* Sharpened graphite lead tip right at (0, 0) */}
                <polygon points="0,0 7.5,-2.6 7.5,2.6" fill="#1E1B24" />
                {/* Sharpened natural cedar wood cone */}
                <polygon
                  points="7.5,-2.6 22,-6.5 22,6.5 7.5,2.6"
                  fill="#F1DFBE"
                  stroke="#1E1B24"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Classic Golden-Yellow Hexagonal #2 Pencil Barrel */}
                <rect
                  x="22"
                  y="-6.5"
                  width="68"
                  height="13"
                  rx="1"
                  fill="#F5C84B"
                  stroke="#1E1B24"
                  strokeWidth="1.8"
                />
                {/* Facet highlight & shadow ribs along hexagonal barrel */}
                <line x1="22" y1="-2.2" x2="90" y2="-2.2" stroke="#FFE694" strokeWidth="2.2" />
                <line x1="22" y1="2.4" x2="90" y2="2.4" stroke="#D19C26" strokeWidth="1.8" />
                {/* Crimped Silver Metal Ferrule */}
                <rect
                  x="90"
                  y="-6.5"
                  width="12"
                  height="13"
                  fill="#D6D3DC"
                  stroke="#1E1B24"
                  strokeWidth="1.6"
                />
                <line x1="94" y1="-6" x2="94" y2="6" stroke="#8C8798" strokeWidth="1.2" />
                <line x1="98" y1="-6" x2="98" y2="6" stroke="#8C8798" strokeWidth="1.2" />
                {/* Rounded Coral-Pink Eraser */}
                <rect
                  x="102"
                  y="-6.2"
                  width="13"
                  height="12.4"
                  rx="3.5"
                  fill="#F2949C"
                  stroke="#1E1B24"
                  strokeWidth="1.7"
                />
              </g>
            </g>
          )}
        </g>
      );
      break;
    }

    case "inkToRain": {
      // 1950s CRT SWITCHING ON (62s): black glass -> white phosphor center dot -> horizontal scanline -> full Noir studio!
      const clipId = `tr-crt-on-${uid}`;
      const fadeOutPrev = clamp(1 - rangeProgress(p, 0.0, 0.16), 0, 1);
      const lineW =
        p < 0.16
          ? 0
          : p < 0.44
            ? lerp(8, 360, smoothstep(rangeProgress(p, 0.16, 0.44)))
            : 360;
      const lineH =
        p < 0.16
          ? 0
          : p < 0.44
            ? lerp(8, 4, smoothstep(rangeProgress(p, 0.16, 0.44)))
            : lerp(4, 640, smoothstep(rangeProgress(p, 0.44, 0.92)));
      const flareOpacity =
        p < 0.16
          ? 0
          : p < 0.52
            ? 0.95
            : clamp(1 - rangeProgress(p, 0.52, 0.96), 0, 1);

      body = (
        <g>
          <rect width="360" height="640" fill="#07080B" />
          {fadeOutPrev > 0.01 && <g opacity={fadeOutPrev}>{prevLayer}</g>}

          {lineH > 2 && (
            <>
              <defs>
                <clipPath id={clipId}>
                  <rect
                    x={(180 - lineW * 0.5).toFixed(1)}
                    y={(320 - lineH * 0.5).toFixed(1)}
                    width={lineW.toFixed(1)}
                    height={lineH.toFixed(1)}
                    rx={p < 0.44 ? "4" : "0"}
                  />
                </clipPath>
              </defs>
              <g clipPath={`url(#${clipId})`}>{nextLayer}</g>
            </>
          )}

          {/* Glowing CRT Phosphor Dot / Expanding Scanline Core */}
          {flareOpacity > 0.02 && (
            <g opacity={flareOpacity.toFixed(2)}>
              <rect
                x={(180 - lineW * 0.5).toFixed(1)}
                y={(320 - Math.min(10, lineH * 0.5 + 2)).toFixed(1)}
                width={lineW.toFixed(1)}
                height={Math.min(20, lineH + 4).toFixed(1)}
                rx="6"
                fill="#FFFFFF"
                opacity={p < 0.48 ? "0.95" : "0.35"}
              />
              {p >= 0.16 && p < 0.55 && (
                <circle cx="180" cy="320" r={lerp(18, 8, rangeProgress(p, 0.16, 0.55)).toFixed(1)} fill="#FFFFFF" opacity="0.92" />
              )}
            </g>
          )}
        </g>
      );
      break;
    }

    case "haloShrink": {
      // 1950s CRT SWITCHING OFF (68s): Noir studio collapses vertically into a glowing horizontal
      // scanline -> snaps into a phosphor dot -> morphs into the golden ring revealing Student's phone screen!
      const clipPrevId = `tr-crt-off-prev-${uid}`;
      const clipNextId = `tr-crt-off-next-${uid}`;

      if (p < 0.66) {
        // Phase 1 (0..0.42): Vertical collapse into bright horizontal line; Phase 2 (0.42..0.66): Horizontal collapse to glowing dot
        const collapseV = smoothstep(rangeProgress(p, 0.0, 0.42));
        const collapseH = smoothstep(rangeProgress(p, 0.42, 0.66));
        const boxW = lerp(360, 14, collapseH);
        const boxH = lerp(640, 4, collapseV);
        const centerY = lerp(320, 340, collapseV);

        body = (
          <g>
            <rect width="360" height="640" fill="#07080B" />
            <defs>
              <clipPath id={clipPrevId}>
                <rect
                  x={(180 - boxW * 0.5).toFixed(1)}
                  y={(centerY - boxH * 0.5).toFixed(1)}
                  width={boxW.toFixed(1)}
                  height={boxH.toFixed(1)}
                  rx="2"
                />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipPrevId})`}>{prevLayer}</g>

            {/* Bright White-Gold CRT Phosphor Beam During Collapse */}
            <rect
              x={(180 - boxW * 0.5).toFixed(1)}
              y={(centerY - 3).toFixed(1)}
              width={boxW.toFixed(1)}
              height="6"
              rx="3"
              fill="#FFF8DF"
              opacity={clamp(collapseV * 1.25, 0, 1).toFixed(2)}
            />
            {collapseH > 0.15 && (
              <circle
                cx="180"
                cy={centerY.toFixed(1)}
                r={lerp(18, 9, collapseH).toFixed(1)}
                fill="#FFFFFF"
                stroke={SHOWCASE_PALETTE.gold}
                strokeWidth="3"
              />
            )}
          </g>
        );
      } else {
        // Phase 3 (0.66..1.0): Phosphor dot morphs into the golden ring expanding to reveal the phone screen (`d1`)!
        const ringP = smoothstep(rangeProgress(p, 0.66, 1.0));
        const r = lerp(12, 490, ringP);
        body = (
          <g>
            <rect width="360" height="640" fill="#07080B" />
            <defs>
              <clipPath id={clipNextId}>
                <circle cx="180" cy="340" r={r.toFixed(1)} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipNextId})`}>{nextLayer}</g>
            <circle
              cx="180"
              cy="340"
              r={(r + 4).toFixed(1)}
              fill="none"
              stroke={SHOWCASE_PALETTE.cyan}
              strokeWidth={Math.max(1, 7 * (1 - ringP)).toFixed(1)}
              opacity={(0.45 * (1 - ringP * 0.6)).toFixed(2)}
            />
            <circle
              cx="180"
              cy="340"
              r={r.toFixed(1)}
              fill="none"
              stroke={SHOWCASE_PALETTE.gold}
              strokeWidth={Math.max(1.5, 5.5 * (1 - ringP * 0.5)).toFixed(1)}
              opacity={(1 - ringP * 0.7).toFixed(2)}
            />
          </g>
        );
      }
      break;
    }
  }

  return (
    <g>
      {body}
      {renderChannelFlipPulse(id, p, t)}
    </g>
  );
}
