import React from "react";
import { computeSketchVisualProgress } from "@/lib/showcase/space-forest-sketch";
import {
  ArtStyleDefs,
  SKETCHBOOK_PALETTE,
} from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { computeSketchbookKuroState } from "@/lib/showcase/kuro-showcase-director";
import type { ShowcaseSceneProps } from "./types";

/**
 * Rough-Sketched Dot-Grid Spiral Sketchbook Plate (c5: 60–65s).
 * - Everything is genuinely hand-drawn & rough-sketched: warm dot-grid notebook paper with
 *   masking tape corners, sticky tab, persistent graphite forest backdrop (bold at 60–61.3s,
 *   softening to a visible light-pencil drawing as visuals draw in!), and rough-ink characters + Kuro!
 * - Rich live-drawn visualizations: 3-step concept flowchart with looped hand-drawn arrows,
 *   cross-hatched 4-bar retention chart with upward trend arrow, hand-drawn drafting ruler,
 *   sketched audio waveform curve with curly brace, highlighter marker washes, and margin doodles!
 */
export const SketchbookScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
}) => {
  const vis = computeSketchVisualProgress(t);
  const ink = SKETCHBOOK_PALETTE.ink;
  const inkSoft = "#4B4457";
  const wobble = `url(#sketch-wobble-sk-${uid})`;
  const hatch = `url(#sketch-hatch-sk-${uid})`;
  const crossHatch = `url(#sketch-crosshatch-sk-${uid})`;

  // Helper for hand-sketched graphite pine tree in the background landscape
  const renderSketchPine = (
    key: string,
    cx: number,
    topY: number,
    w: number,
    h: number
  ) => (
    <g key={key}>
      {/* Loose zig-zag bough silhouette + diagonal pencil shading */}
      <path
        d={`M ${cx} ${topY} L ${cx - w * 0.56} ${topY + h * 0.36} L ${cx - w * 0.28} ${topY + h * 0.34} L ${cx - w * 0.82} ${topY + h * 0.68} L ${cx - w * 0.44} ${topY + h * 0.66} L ${cx - w} ${topY + h} L ${cx + w} ${topY + h} L ${cx + w * 0.44} ${topY + h * 0.66} L ${cx + w * 0.82} ${topY + h * 0.68} L ${cx + w * 0.28} ${topY + h * 0.34} L ${cx + w * 0.56} ${topY + h * 0.36} Z`}
        fill={hatch}
        stroke={ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Double-drawn loose sketch trunk */}
      <path
        d={`M ${cx - 3.5} ${topY + h} L ${cx - 4.5} ${topY + h + 26} M ${cx + 3.5} ${topY + h} L ${cx + 4.2} ${topY + h + 26}`}
        stroke={ink}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {/* Shadow cross-hatching on right half of pine */}
      <path
        d={`M ${cx + 2} ${topY + h * 0.25} L ${cx + w * 0.38} ${topY + h * 0.34} M ${cx + 4} ${topY + h * 0.52} L ${cx + w * 0.62} ${topY + h * 0.62} M ${cx + 5} ${topY + h * 0.8} L ${cx + w * 0.78} ${topY + h * 0.9}`}
        stroke={inkSoft}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </g>
  );

  // Shared smooth Kuro conducting hover state (0.00px locked to 3D Kuro!)
  const skKuro = computeSketchbookKuroState(t);
  const kx = skKuro.kx;
  const ky = skKuro.ky;

  return (
    <g>
      <defs>
        <radialGradient id={`paper-vignette-sk-${uid}`} cx="50%" cy="46%" r="65%">
          <stop offset="68%" stopColor="#FAF5E8" stopOpacity="0" />
          <stop offset="100%" stopColor="#D6C6A5" stopOpacity="0.45" />
        </radialGradient>
        <pattern
          id={`sketch-crosshatch-sk-${uid}`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 0 6 L 6 0 M -1 1 L 1 -1 M 5 7 L 7 5"
            stroke={inkSoft}
            strokeWidth="0.95"
            opacity="0.52"
          />
          <path
            d="M 0 0 L 6 6"
            stroke={inkSoft}
            strokeWidth="0.55"
            opacity="0.28"
          />
        </pattern>
      </defs>

      <ArtStyleDefs uid={`sk-${uid}`} artStyle="sketchbook" />

      {/* Full Overscan Warm Dot-Grid Sketchbook Paper + Subtle Paper Edge Vignette */}
      <rect x="-50" y="-40" width="460" height="720" fill={SKETCHBOOK_PALETTE.paper} />
      <rect x="-50" y="-40" width="460" height="720" fill={`url(#sketch-dot-grid-sk-${uid})`} />
      <rect x="-50" y="-40" width="460" height="720" fill={`url(#paper-vignette-sk-${uid})`} />

      {/* Horizontal Notebook Ruled Lines */}
      {Array.from({ length: 28 }, (_, idx) => (
        <line
          key={`rule-${idx}`}
          x1="-30"
          y1={24 + idx * 24}
          x2="400"
          y2={24 + idx * 24}
          stroke={SKETCHBOOK_PALETTE.ruleLine}
          strokeWidth="0.9"
          opacity="0.5"
        />
      ))}

      {/* Coral-Pink Vertical Margin Rule */}
      <line
        x1="36"
        y1="-40"
        x2="36"
        y2="680"
        stroke={SKETCHBOOK_PALETTE.marginLine}
        strokeWidth="1.6"
        opacity="0.7"
      />

      {/* Left Double-Wire Metal Spiral Binding Rings */}
      {Array.from({ length: 18 }, (_, idx) => {
        const ry = -8 + idx * 38;
        return (
          <g key={`ring-${idx}`}>
            <circle cx="18" cy={ry} r="4.2" fill="#3A3542" opacity="0.24" />
            <path
              d={`M -16 ${ry - 4} Q 5 ${ry - 10} 18 ${ry - 1}`}
              fill="none"
              stroke="#4D4657"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={`M -16 ${ry + 1} Q 5 ${ry - 5} 18 ${ry + 2}`}
              fill="none"
              stroke="#6B6378"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* Translucent Beige Masking Tape Corner Strip & Right Margin Sticky Tab */}
      <g opacity="0.72">
        <rect
          x="306"
          y="8"
          width="54"
          height="16"
          rx="1.5"
          fill="#EBDAB6"
          stroke="#CBB68A"
          strokeWidth="0.9"
          transform="rotate(24 333 16)"
        />
        {vis.headerDraw > 0.02 && (
          <g opacity={vis.headerDraw.toFixed(2)}>
            <rect
              x="320"
              y="362"
              width="34"
              height="54"
              rx="3"
              fill={SKETCHBOOK_PALETTE.hlYellow}
              stroke={inkSoft}
              strokeWidth="1"
              opacity="0.72"
            />
            <text
              x="337"
              y="391"
              fill={ink}
              fontSize="7.4"
              fontWeight="800"
              textAnchor="middle"
              fontFamily="monospace"
              transform="rotate(90 337 391)"
            >
              NOTES
            </text>
          </g>
        )}
      </g>

      {/* PERSISTENT HAND-SKETCHED GRAPHITE FOREST LANDSCAPE BACKGROUND */}
      {/* Revealed first during 57.0–58.4s top-to-bottom pencil transition ("this whole forest is a drawing?"), then softens! */}
      <g
        opacity={vis.forestInkOpacity.toFixed(2)}
        filter={wobble}
        fill="none"
        stroke={ink}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Hand-Sketched Crescent Moon Aligned at (274, 132) Matching Clay Forest's Golden Moon! */}
        <g transform="translate(274 132)">
          <path
            d="M 10 -18 A 20 20 0 1 0 10 18 A 14 16 0 1 1 10 -18 Z"
            fill={SKETCHBOOK_PALETTE.hlYellow}
            fillOpacity="0.45"
            stroke={ink}
            strokeWidth="1.8"
          />
          <path
            d="M -26 -6 L -34 -9 M -22 14 L -30 19 M 18 -20 L 24 -26 M 22 4 L 30 6"
            stroke={inkSoft}
            strokeWidth="1.2"
          />
        </g>

        {/* Sketchy Drifting Pencil Clouds */}
        <path
          d="M 56 106 Q 68 92 88 98 Q 104 88 122 100 Q 132 104 126 112 L 54 112 Z"
          stroke={inkSoft}
          strokeWidth="1.4"
        />
        <path
          d="M 190 144 Q 204 134 220 138 Q 232 132 246 142"
          stroke={inkSoft}
          strokeWidth="1.3"
        />

        {/* Rolling Cross-Hatched Graphite Forest Hills */}
        <path
          d="M 38 414 Q 112 372 188 394 Q 266 368 352 406"
          stroke={inkSoft}
          strokeWidth="1.7"
        />
        <path
          d="M 38 456 Q 134 422 222 442 Q 294 424 352 448"
          stroke={ink}
          strokeWidth="1.8"
        />
        {/* Hand-sketched hill shading strokes */}
        <path
          d="M 62 402 L 74 414 M 86 392 L 100 406 M 114 388 L 128 402 M 242 384 L 256 398 M 274 382 L 288 396 M 304 390 L 318 404"
          stroke={inkSoft}
          strokeWidth="1"
          opacity="0.65"
        />

        {/* 5 Layered Hand-Sketched Graphite Pine Trees */}
        {renderSketchPine("sk-pine-1", 68, 252, 26, 134)}
        {renderSketchPine("sk-pine-2", 122, 208, 34, 174)}
        {renderSketchPine("sk-pine-3", 192, 188, 40, 192)}
        {renderSketchPine("sk-pine-4", 264, 212, 34, 168)}
        {renderSketchPine("sk-pine-5", 322, 256, 26, 130)}

        {/* Sketchy Echo of the Lantern Post & Tiny Sitting Fox Silhouette */}
        <path
          d="M 46 468 L 48 342 L 66 338 M 64 338 L 64 350 M 59 350 L 69 350 L 68 364 L 60 364 Z"
          stroke={inkSoft}
          strokeWidth="1.3"
        />
        {/* Sketchy Horizon Grass Tufts */}
        {[60, 96, 152, 218, 286, 326].map((gx, i) => (
          <path
            key={`gt-${i}`}
            d={`M ${gx} 454 L ${gx - 4} 444 M ${gx} 454 L ${gx + 1} 442 M ${gx} 454 L ${gx + 6} 445`}
            stroke={inkSoft}
            strokeWidth="1.2"
          />
        ))}
      </g>

      {/* EDITORIAL SKETCHBOOK HEADER + LIGHTBULB MARGIN DOODLE (Draws in right after the top-to-bottom pencil reveal!) */}
      {vis.headerDraw > 0.02 && (
        <g filter={wobble} opacity={vis.headerDraw.toFixed(2)}>
          <path
            d={`M 48 48 Q 130 44 ${48 + 166 * Math.max(0.32, vis.highlightSweep)} 49`}
            fill="none"
            stroke={SKETCHBOOK_PALETTE.hlYellow}
            strokeWidth="14"
            strokeLinecap="round"
            opacity="0.66"
          />
        <text
          x="52"
          y="52"
          fill={ink}
          fontSize="10.2"
          fontWeight="900"
          letterSpacing="0.8"
          fontFamily="ui-rounded, 'Comic Sans MS', system-ui, sans-serif"
        >
          SKETCHBOOK · LIVE VISUALS
        </text>
        {/* Double hand-drawn squiggle underline */}
        <path
          d="M 50 58 Q 92 55 134 59 Q 176 55 218 58"
          fill="none"
          stroke={ink}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <text
          x="334"
          y="52"
          fill={inkSoft}
          fontSize="9"
          fontWeight="800"
          textAnchor="end"
          fontFamily="monospace"
        >
          p. 04
        </text>
        {/* Tiny Sketched Lightbulb Margin Doodle */}
        {vis.marginDoodles > 0.1 && (
          <g transform="translate(244 46)" opacity={vis.marginDoodles.toFixed(2)} stroke={ink} fill="none" strokeWidth="1.4" strokeLinecap="round">
            <path d="M -5 0 A 5.5 5.5 0 1 1 5 0 C 5 3 3 4 3 6 L -3 6 C -3 4 -5 3 -5 0 Z" fill={SKETCHBOOK_PALETTE.hlYellow} fillOpacity="0.65" />
            <line x1="-2.5" y1="8.2" x2="2.5" y2="8.2" />
            <path d="M 0 -9 L 0 -12 M 7 -6 L 10 -8 M -7 -6 L -10 -8" />
          </g>
        )}
      </g>
      )}

      {/* ========================================================================
          HAND-SKETCHED PODCAST DATA VISUALS (64.5–73.0s):
          1. Comparison Bar Chart ("RETENTION": AUDIO vs VISUAL +2.2x)
          2. Hand-Drawn Venn Comparison Diagram ("VOICE" ∩ "VISUALS" -> "CLEARER IDEAS")
          3. Live-Drawn Podcast Audio Waveform + Drafted Wooden Ruler
         ======================================================================== */}
      <g>
        {/* Visual 1: Hand-Sketched Comparison Bar Chart (Upper-Left: x=46..196, y=80..216) */}
        {vis.flow1 > 0.02 && (
          <g opacity={vis.flow1.toFixed(2)}>
            <g filter={wobble}>
              <rect
                x="46"
                y="80"
                width="148"
                height="136"
                rx="4"
                fill={SKETCHBOOK_PALETTE.paper}
                fillOpacity="0.88"
                stroke={inkSoft}
                strokeWidth="1.1"
                strokeDasharray="6 4"
              />
              <path
                d={`M 56 94 Q 100 91 ${56 + 96 * vis.flow1} 95`}
                fill="none"
                stroke={SKETCHBOOK_PALETTE.hlYellow}
                strokeWidth="9"
                strokeLinecap="round"
                opacity="0.65"
              />

              {[124, 152, 180].map((gy) => (
                <line
                  key={gy}
                  x1="64"
                  y1={gy}
                  x2="184"
                  y2={gy}
                  stroke={inkSoft}
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                  opacity="0.45"
                />
              ))}

              <path
                d="M 64 192 L 64 110 M 60 116 L 64 109 L 68 116 M 62 192 L 184 191 M 178 188 L 185 191 L 178 195"
                fill="none"
                stroke={ink}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {(() => {
                const bar1H = 38 * vis.flow1;
                const bar1Y = 192 - bar1H;
                return (
                  <g>
                    <rect
                      x="78"
                      y={bar1Y.toFixed(1)}
                      width="34"
                      height={bar1H.toFixed(1)}
                      fill={SKETCHBOOK_PALETTE.hlCyan}
                      fillOpacity="0.4"
                    />
                    <rect
                      x="78"
                      y={bar1Y.toFixed(1)}
                      width="34"
                      height={bar1H.toFixed(1)}
                      fill={hatch}
                      stroke={ink}
                      strokeWidth="1.9"
                    />
                  </g>
                );
              })()}

              {(() => {
                const bar2H = 74 * vis.flow1;
                const bar2Y = 192 - bar2H;
                return (
                  <g>
                    <rect
                      x="130"
                      y={bar2Y.toFixed(1)}
                      width="36"
                      height={bar2H.toFixed(1)}
                      fill={SKETCHBOOK_PALETTE.hlCoral}
                      fillOpacity="0.62"
                    />
                    <rect
                      x="130"
                      y={bar2Y.toFixed(1)}
                      width="36"
                      height={bar2H.toFixed(1)}
                      fill={crossHatch}
                      stroke={ink}
                      strokeWidth="2.1"
                    />
                  </g>
                );
              })()}

              <path
                d="M 96 146 Q 112 126 138 110"
                fill="none"
                stroke="#D94B2B"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="70"
                strokeDashoffset={(70 * (1 - vis.flow1)).toFixed(1)}
              />
              <path
                d="M 131 110 L 139 109 L 136 117"
                fill="none"
                stroke="#D94B2B"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <ellipse
                cx="166"
                cy="102"
                rx="22"
                ry="12"
                fill={SKETCHBOOK_PALETTE.hlYellow}
                fillOpacity="0.72"
                stroke="#D94B2B"
                strokeWidth="1.7"
                transform="rotate(-6 166 102)"
              />
            </g>

            <text
              x="58"
              y="97"
              fill={ink}
              fontSize="8.8"
              fontWeight="900"
              letterSpacing="0.6"
              fontFamily="ui-rounded, 'Comic Sans MS', system-ui, sans-serif"
            >
              RETENTION
            </text>
            <text
              x="95"
              y="206"
              fill={inkSoft}
              fontSize="7.4"
              fontWeight="800"
              textAnchor="middle"
              fontFamily="monospace"
            >
              AUDIO
            </text>
            <text
              x="148"
              y="206"
              fill={ink}
              fontSize="7.6"
              fontWeight="900"
              textAnchor="middle"
              fontFamily="monospace"
            >
              VISUAL
            </text>
            <text
              x="166"
              y="105.5"
              fill={ink}
              fontSize="8.8"
              fontWeight="900"
              textAnchor="middle"
              fontFamily="monospace"
            >
              +2.2×
            </text>
          </g>
        )}

        {/* Visual 2: Hand-Sketched Venn Comparison Diagram (Upper-Right: x=204..344, y=80..216) */}
        {vis.flow2 > 0.02 && (
          <g opacity={vis.flow2.toFixed(2)}>
            <g filter={wobble}>
              <rect
                x="204"
                y="80"
                width="140"
                height="136"
                rx="4"
                fill={SKETCHBOOK_PALETTE.paper}
                fillOpacity="0.88"
                stroke={inkSoft}
                strokeWidth="1.1"
                strokeDasharray="6 4"
              />

              <circle
                cx="252"
                cy="138"
                r="32"
                fill={SKETCHBOOK_PALETTE.hlCyan}
                fillOpacity="0.48"
                stroke={ink}
                strokeWidth="2"
                strokeDasharray="210"
                strokeDashoffset={(210 * (1 - vis.flow2)).toFixed(1)}
              />
              <circle
                cx="253"
                cy="139"
                r="31"
                fill="none"
                stroke={inkSoft}
                strokeWidth="0.9"
                opacity="0.55"
              />

              <circle
                cx="294"
                cy="138"
                r="32"
                fill={SKETCHBOOK_PALETTE.hlYellow}
                fillOpacity="0.55"
                stroke={ink}
                strokeWidth="2"
                strokeDasharray="210"
                strokeDashoffset={(210 * (1 - vis.flow2)).toFixed(1)}
              />
              <circle
                cx="293"
                cy="137"
                r="31"
                fill="none"
                stroke={inkSoft}
                strokeWidth="0.9"
                opacity="0.55"
              />

              <path
                d="M 273 114 A 31 31 0 0 1 273 162 A 31 31 0 0 1 273 114 Z"
                fill={crossHatch}
                stroke="#D94B2B"
                strokeWidth="1.4"
                opacity="0.85"
              />

              <path
                d="M 273 163 Q 272 178 274 188"
                fill="none"
                stroke="#D94B2B"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M 269 183 L 274 190 L 279 183"
                fill="none"
                stroke="#D94B2B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 224 202 Q 274 199 324 203"
                fill="none"
                stroke={SKETCHBOOK_PALETTE.hlCoral}
                strokeWidth="11"
                strokeLinecap="round"
                opacity="0.55"
              />
            </g>

            <text
              x="274"
              y="96"
              fill={ink}
              fontSize="8.6"
              fontWeight="900"
              letterSpacing="0.5"
              textAnchor="middle"
              fontFamily="ui-rounded, 'Comic Sans MS', system-ui, sans-serif"
            >
              HOW IT CLICKS
            </text>
            <text
              x="239"
              y="141"
              fill={ink}
              fontSize="7.5"
              fontWeight="900"
              textAnchor="middle"
              fontFamily="monospace"
            >
              VOICE
            </text>
            <text
              x="308"
              y="141"
              fill={ink}
              fontSize="7.1"
              fontWeight="900"
              textAnchor="middle"
              fontFamily="monospace"
            >
              VISUALS
            </text>
            <text
              x="274"
              y="205"
              fill={ink}
              fontSize="8.8"
              fontWeight="900"
              letterSpacing="0.5"
              textAnchor="middle"
              fontFamily="ui-rounded, system-ui, sans-serif"
            >
              CLEARER IDEAS
            </text>
          </g>
        )}

        {/* Visual 3: Live-Drawn Podcast Audio Waveform + Drafted Wooden Ruler (Mid-Center: y=226..300) */}
        {vis.flow3 > 0.02 && (
          <g filter={wobble} opacity={vis.flow3.toFixed(2)}>
            {/* Subtle Backing Strip Behind Live Waveform */}
            <rect
              x="48"
              y="226"
              width="294"
              height="44"
              rx="4"
              fill={SKETCHBOOK_PALETTE.paper}
              fillOpacity="0.82"
            />
            {/* Soft Cyan Marker Wash Behind Waveform Axis */}
            <path
              d={`M 60 248 Q 195 245 ${60 + 266 * vis.flow3} 249`}
              fill="none"
              stroke={SKETCHBOOK_PALETTE.hlCyan}
              strokeWidth="10"
              strokeLinecap="round"
              opacity="0.42"
            />
            {/* Live-Drawn Sketched Podcast Audio Waveform Curve */}
            <path
              d="M 58 248 L 76 248 L 84 236 L 92 259 L 101 232 L 111 262 L 122 241 L 132 253 L 146 248 L 160 248 L 169 230 L 179 265 L 190 233 L 201 260 L 211 239 L 222 254 L 236 248 L 252 248 L 261 235 L 272 260 L 284 238 L 296 255 L 310 248 L 328 248"
              fill="none"
              stroke={ink}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="480"
              strokeDashoffset={(480 * (1 - vis.flow3)).toFixed(1)}
            />
            {/* Tiny Sketched Curly Brace + "LIVE CUES" Label */}
            <path
              d="M 156 266 Q 156 271 168 271 L 184 271 Q 192 271 194 275 Q 196 271 204 271 L 220 271 Q 232 271 232 266"
              fill="none"
              stroke={inkSoft}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <text
              x="328"
              y="237"
              fill="#D94B2B"
              fontSize="7.4"
              fontWeight="900"
              textAnchor="end"
              fontFamily="monospace"
            >
              LIVE CUES
            </text>

            {/* Hand-Sketched Wooden Drafting Ruler (Slightly Tilted Below Waveform!) */}
            <g transform="translate(194 290) rotate(-1.6)">
              <rect
                x="-126"
                y="-10"
                width="252"
                height="20"
                rx="2"
                fill="#F2E2B8"
                fillOpacity="0.92"
                stroke={ink}
                strokeWidth="1.9"
              />
              <line x1="-124" y1="6.5" x2="124" y2="6.5" stroke="#D3BE8A" strokeWidth="2.4" />
              {/* Hand-Drawn Centimeter & Half-Centimeter Tick Marks */}
              {Array.from({ length: 21 }, (_, ti) => {
                const tx = -112 + ti * 11.2;
                const isMajor = ti % 4 === 0;
                const isMid = ti % 2 === 0 && !isMajor;
                return (
                  <g key={`rt-${ti}`}>
                    <line
                      x1={tx.toFixed(1)}
                      y1="-10"
                      x2={tx.toFixed(1)}
                      y2={isMajor ? "-1" : isMid ? "-4" : "-6"}
                      stroke={ink}
                      strokeWidth={isMajor ? "1.6" : "1.1"}
                      strokeLinecap="round"
                    />
                    {isMajor && (
                      <text
                        x={tx.toFixed(1)}
                        y="7"
                        fill={inkSoft}
                        fontSize="6.4"
                        fontWeight="800"
                        textAnchor="middle"
                        fontFamily="monospace"
                      >
                        {ti / 4}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        )}
      </g>

      {/* CLEAN POINTER ARROWS FROM MAYA & LEO UP TO THE SKETCHED CHARTS */}
      {vis.marginDoodles > 0.1 && (
        <g opacity={(vis.marginDoodles * 0.78).toFixed(2)} filter={wobble} fill="none" stroke={ink} strokeLinecap="round">
          <path
            d="M 102 378 Q 84 342 96 312"
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
          <path d="M 91 318 L 96 310 L 101 319" strokeWidth="1.6" />
          <path d="M 256 378 Q 274 344 264 312" strokeWidth="1.6" strokeDasharray="4 4" />
          <path d="M 259 319 L 264 310 L 269 318" strokeWidth="1.6" />
          {/* Hand-sketched starburst emphasis marks */}
          <path d="M 294 398 L 302 392 M 297 406 L 306 404" stroke="#D94B2B" strokeWidth="1.8" />
        </g>
      )}

      {/* LOOSE HAND-SKETCHED GRAPHITE BASELINE, CROSS-HATCHED FLOOR SHADOW & RESTING #2 PENCIL */}
      <g filter={wobble}>
        <path
          d="M 40 530 Q 180 525 346 531"
          fill="none"
          stroke={ink}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 44 533 Q 180 529 342 534"
          fill="none"
          stroke={inkSoft}
          strokeWidth="1.1"
          opacity="0.6"
        />
        <rect
          x="48"
          y="531"
          width="292"
          height="16"
          fill={hatch}
          opacity="0.48"
        />

        {/* Hand-Sketched Resting Wooden #2 Pencil on Bottom-Right Margin */}
        <g transform="translate(292 545) rotate(-6)">
          <rect x="-32" y="-3.5" width="52" height="7" rx="1" fill="#F4C95D" stroke={ink} strokeWidth="1.5" />
          <line x1="-32" y1="0" x2="20" y2="0" stroke={inkSoft} strokeWidth="0.9" opacity="0.6" />
          {/* Metal Ferrule & Pink Eraser */}
          <rect x="20" y="-3.5" width="7" height="7" fill="#D4D2D9" stroke={ink} strokeWidth="1.4" />
          <rect x="27" y="-3.5" width="9" height="7" rx="2" fill="#F29EA3" stroke={ink} strokeWidth="1.4" />
          {/* Sharpened Wood Cone & Graphite Tip */}
          <polygon points="-32,-3.5 -43,0 -32,3.5" fill="#EFE0C2" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="-39,-1.3 -43,0 -39,1.3" fill={ink} />
        </g>
      </g>

      {/* FULL-BODY ROUGH-SKETCHED MAYA (Holding Pencil) & LEO (Holding Highlighter) */}
      <ArticulatedCharacter
        actorKey="maya"
        x={102}
        y={528}
        scale={1.34}
        t={t}
        action="sketch_draw"
        phase={0.2}
        styleMode="sketch"
        cast="classic"
        facing={1}
        sketchTool="pencil"
        isSpeaking={activeSpeaker === "Maya" || (voiceEnergies ? voiceEnergies.maya >= 0.08 : false)}
        voiceEnergy={voiceEnergies?.maya}
        filterId={`sketch-wobble-sk-${uid}`}
      />
      <ArticulatedCharacter
        actorKey="leo"
        x={256}
        y={528}
        scale={1.34}
        t={t}
        action="sketch_draw"
        phase={1.8}
        styleMode="sketch"
        cast="classic"
        facing={-1}
        sketchTool="marker"
        isSpeaking={activeSpeaker === "Leo" || (voiceEnergies ? voiceEnergies.leo >= 0.08 : false)}
        voiceEnergy={voiceEnergies?.leo}
        filterId={`sketch-wobble-sk-${uid}`}
      />

      {/* ROUGH-SKETCHED KURO CONDUCTING IN THE CENTER POCKET -> FLIES OFF RIGHT BEFORE NOIR */}
      <g>
        {kx < 426 && (
          <KuroMotionTrail
            headX={kx - 6}
            headY={ky + 2}
            tailX={kx - 58}
            tailY={ky + 14}
            ctrlX={kx - 30}
            ctrlY={ky - 10}
            t={t}
            maxHalfWidth={5.8}
            renderStyle="sketch"
            sparkleDensity={0.78}
            intensity={0.76 * (1 - skKuro.exitRightP * 0.65)}
          />
        )}
        {!hideKuroActor && (
          <ShowcaseKuroActor
            x={kx}
            y={ky}
            scale={0.68}
            t={t}
            action="conduct_music"
            yawDeg={skKuro.yawDeg}
            pitchDeg={skKuro.pitchDeg}
            rotation={skKuro.rollDeg}
            expression={vis.flow2 > 0.4 ? "starry" : "happy"}
            renderStyle="sketch"
          />
        )}
      </g>
    </g>
  );
};
