"use client";

import { useId } from "react";
import { ArtStyleDefs, RISO_PALETTE } from "@/components/kuro/studio/art-style-defs";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";

const PIXEL_INK = "#111014";
const SKETCH_INK = "#231F2B";

export type StudioDeskMode = "wide" | "wide-3" | "solo" | "split-left" | "split-right" | "strip";

export interface StudioDeskOverlayProps {
  artStyle: StudioArtStyle;
  castStyle: StudioCastStyle;
  mode: StudioDeskMode;
  isSpeakingLeft?: boolean;
  isSpeakingRight?: boolean;
  defsUid?: string;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
  embedded?: boolean;
  embeddedBox?: { x: number; y: number; width: number; height: number };
  className?: string;
}

/**
 * Grounded foreground studio podcast desk with angled broadcast boom microphones,
 * cozy coffee mugs, and optional center laptop (`WP-013A`), adapting uniformly
 * across all 6 Art Styles (`editorial-vector`, `risograph`, `paper-cutout`,
 * `pixel-art`, `claymation`, `sketchbook`) and Monochrome Noir cinema mode.
 */
export function StudioDeskOverlay({
  artStyle,
  castStyle,
  mode,
  isSpeakingLeft = false,
  isSpeakingRight = false,
  defsUid,
  reducedMotion = false,
  disableTurbulence = false,
  embedded = false,
  embeddedBox,
  className = "",
}: StudioDeskOverlayProps) {
  const localUid = useId().replace(/:/g, "");
  const uid = defsUid ?? localUid;

  const isNoir = castStyle === "noir";
  const isRiso = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isClay = artStyle === "claymation";
  const isPixel = artStyle === "pixel-art";
  const isSketch = artStyle === "sketchbook";

  const pxStroke = isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : "none";
  const pxStrokeW = isPixel ? 4.2 : isSketch ? 2.6 : 0;

  const deskTop = isRiso
    ? isNoir ? "#363842" : RISO_PALETTE.coral
    : isSketch
      ? isNoir ? "#E4E4DF" : "#F3ECDC"
      : isNoir
        ? "#32323B"
        : isClay
          ? "#C86B46"
          : "#B8603F";
  const deskHighlight = isRiso
    ? isNoir ? "#A1A1AA" : RISO_PALETTE.marigold
    : isSketch
      ? isNoir ? "#F4F4F2" : "#FAF6EC"
      : isNoir
        ? "#52525E"
        : isClay
          ? "#EE9972"
          : "#DF845A";
  const deskBody = isRiso
    ? isNoir ? "#141418" : RISO_PALETTE.cobaltDeep
    : isSketch
      ? isNoir ? "#CFCFC8" : "#E5DCC9"
      : isNoir
        ? "#141418"
        : isClay
          ? "#572838"
          : "#4B2230";
  const deskBodyDark = isRiso ? RISO_PALETTE.indigo : isSketch ? "#C8B89A" : isNoir ? "#0D0D11" : "#3A1925";
  const mugFill = isRiso
    ? isNoir ? "#52525B" : RISO_PALETTE.marigold
    : isSketch
      ? isNoir ? "#ECECE8" : "#FAF6EC"
      : isNoir
        ? "#3F3F48"
        : isClay
          ? "#B45063"
          : "#9C4656";
  const mugHighlight = isRiso ? RISO_PALETTE.paperLight : isSketch ? "#FAF6EC" : isNoir ? "#71717A" : "#DE7C8F";
  const laptopFill = isRiso
    ? isNoir ? "#27272F" : RISO_PALETTE.cobaltMid
    : isSketch
      ? isNoir ? "#DEDED8" : "#EAE1CE"
      : isNoir
        ? "#27272F"
        : isClay
          ? "#48457E"
          : "#3A3768";
  const micBody = isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.indigo : isPixel ? "#2C2B54" : "#232145";
  const micSleeve = isSketch ? "#E5DCC9" : isRiso ? RISO_PALETTE.cobaltMid : isNoir ? "#52525E" : "#4E4D88";
  const micLedOn = isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.coral : isNoir ? "#EF4444" : "#FF7849";

  const isSplit = mode === "split-left" || mode === "split-right";
  const isWide3 = mode === "wide-3";
  const isStrip = mode === "strip";
  const showLaptop = mode === "wide" || isWide3;
  const showLeftProps = mode !== "split-right" && !isStrip;
  const showRightProps = mode === "wide" || isWide3 || mode === "split-right";

  const propFilter =
    reducedMotion
      ? undefined
      : isClay
        ? `url(#clay-sculpt-sm-${uid})`
        : isPaper
          ? `url(#paper-sm-${uid})`
          : isSketch && !disableTurbulence
            ? `url(#sketch-wobble-${uid})`
            : undefined;

  // Map viewBox to full-width 540x160, zoomed-out wide-3 680x176, or split-left / split-right 270x145
  const vb =
    mode === "split-left"
      ? "0 55 270 145"
      : mode === "split-right"
        ? "270 55 270 145"
        : isStrip
          ? "0 132 540 52"
          : isWide3
            ? "-70 46 680 176"
            : "0 48 540 162";

  const deskX = isWide3 ? -90 : 0;
  const deskW = isWide3 ? 720 : 540;

  const content = (
    <g
      data-studio-desk-texture={artStyle}
      shapeRendering={isPixel ? "crispEdges" : undefined}
    >
      {!defsUid ? (
        <ArtStyleDefs
          uid={uid}
          artStyle={artStyle}
          inkColor={RISO_PALETTE.indigo}
          accentColor={RISO_PALETTE.coral}
          isNoir={isNoir}
          reducedMotion={reducedMotion}
        />
      ) : null}

      {/* Left Boom Mic + Left Coffee Mug */}
      {showLeftProps && (
        <g transform={isWide3 ? "translate(-52, 0)" : undefined} filter={propFilter}>
          {isRiso && (
            <path
              d="M-12 48 L46 98 L82 74"
              transform="translate(2.5, -2)"
              fill="none"
              stroke={RISO_PALETTE.coral}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.55"
            />
          )}
          {isPixel && (
            <path
              d="M-12 48 L46 98 L82 74"
              fill="none"
              stroke={PIXEL_INK}
              strokeWidth="13"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          )}
          <path
            d="M-12 48 L46 98 L82 74"
            fill="none"
            stroke={micBody}
            strokeWidth={isClay ? 9.5 : 7}
            strokeLinecap={isPixel ? "square" : "round"}
            strokeLinejoin={isPixel ? "miter" : "round"}
          />
          <g transform="translate(88, 70) rotate(-30)">
            <rect
              x="-22"
              y={isClay ? -14 : -12}
              width={isClay ? 46 : 42}
              height={isClay ? 28 : 24}
              rx={isPixel ? 3 : isClay ? 14 : 12}
              fill={micBody}
              stroke={pxStroke}
              strokeWidth={pxStrokeW}
            />
            <rect
              x="-16"
              y={isClay ? -10 : -9}
              width="22"
              height={isClay ? 20 : 18}
              rx={isPixel ? 2 : isClay ? 10 : 9}
              fill={micSleeve}
            />
            <rect
              x="4"
              y="-9"
              width="5"
              height="18"
              rx={isPixel ? 0 : 2.5}
              fill={isSpeakingLeft ? micLedOn : "#64629C"}
            />
          </g>

          {/* Left Ceramic Coffee Mug */}
          {isRiso && <rect x="28.5" y="109" width="28" height="35" rx="5" fill={RISO_PALETTE.coral} opacity="0.55" />}
          <path
            d="M27 119 C16 119 16 136 27 136"
            fill="none"
            stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : mugFill}
            strokeWidth={isPixel || isSketch ? 8 : isClay ? 6.5 : 5}
            strokeLinecap="round"
          />
          {(isPixel || isSketch) && (
            <path d="M27 119 C16 119 16 136 27 136" fill="none" stroke={mugFill} strokeWidth="3.5" strokeLinecap="round" />
          )}
          <rect
            x="26"
            y="110"
            width={isClay ? 32 : 29}
            height="34"
            rx={isPixel ? 0 : isClay ? 10 : 5}
            fill={mugFill}
            stroke={pxStroke}
            strokeWidth={pxStrokeW}
          />
          <rect x="46" y="115" width="5" height="22" rx={isPixel ? 0 : 2.5} fill={mugHighlight} opacity={isPixel ? 1 : 0.65} />
        </g>
      )}

      {/* Right Boom Mic + Right Coffee Mug */}
      {showRightProps && (
        <g transform={isWide3 ? "translate(52, 0)" : undefined} filter={propFilter}>
          {isRiso && (
            <path
              d="M552 48 L494 98 L458 74"
              transform="translate(-2.5, -2)"
              fill="none"
              stroke={RISO_PALETTE.marigold}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.52"
            />
          )}
          {isPixel && (
            <path
              d="M552 48 L494 98 L458 74"
              fill="none"
              stroke={PIXEL_INK}
              strokeWidth="13"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          )}
          <path
            d="M552 48 L494 98 L458 74"
            fill="none"
            stroke={micBody}
            strokeWidth={isClay ? 9.5 : 7}
            strokeLinecap={isPixel ? "square" : "round"}
            strokeLinejoin={isPixel ? "miter" : "round"}
          />
          <g transform="translate(452, 70) rotate(30)">
            <rect
              x="-20"
              y={isClay ? -14 : -12}
              width={isClay ? 46 : 42}
              height={isClay ? 28 : 24}
              rx={isPixel ? 3 : isClay ? 14 : 12}
              fill={micBody}
              stroke={pxStroke}
              strokeWidth={pxStrokeW}
            />
            <rect
              x="-6"
              y={isClay ? -10 : -9}
              width="22"
              height={isClay ? 20 : 18}
              rx={isPixel ? 2 : isClay ? 10 : 9}
              fill={micSleeve}
            />
            <rect
              x="-9"
              y="-9"
              width="5"
              height="18"
              rx={isPixel ? 0 : 2.5}
              fill={isSpeakingRight ? micLedOn : "#64629C"}
            />
          </g>

          {/* Right Ceramic Coffee Mug */}
          {isRiso && <rect x="483.5" y="109" width="28" height="35" rx="5" fill={RISO_PALETTE.coral} opacity="0.55" />}
          <path
            d="M513 119 C524 119 524 136 513 136"
            fill="none"
            stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : mugFill}
            strokeWidth={isPixel || isSketch ? 8 : isClay ? 6.5 : 5}
            strokeLinecap="round"
          />
          {(isPixel || isSketch) && (
            <path d="M513 119 C524 119 524 136 513 136" fill="none" stroke={mugFill} strokeWidth="3.5" strokeLinecap="round" />
          )}
          <rect
            x="485"
            y="110"
            width={isClay ? 32 : 29}
            height="34"
            rx={isPixel ? 0 : isClay ? 10 : 5}
            fill={mugFill}
            stroke={pxStroke}
            strokeWidth={pxStrokeW}
          />
          <rect x="489" y="115" width="5" height="22" rx={isPixel ? 0 : 2.5} fill={mugHighlight} opacity={isPixel ? 1 : 0.65} />
        </g>
      )}

      {/* Sleek Center Podcast Laptop — strictly omitted in Split & Solo shots */}
      {showLaptop && (
        <g filter={propFilter}>
          {isRiso && <rect x="214.5" y="84" width="116" height="62" rx="6" fill={RISO_PALETTE.coral} opacity="0.52" />}
          <rect
            x="212"
            y={isClay ? 84 : 86}
            width="116"
            height={isClay ? 62 : 60}
            rx={isPixel ? 0 : isClay ? 12 : 6}
            fill={laptopFill}
            stroke={pxStroke}
            strokeWidth={pxStrokeW}
          />
          <rect
            x="212"
            y={isClay ? 84 : 86}
            width="116"
            height="7"
            rx={isPixel ? 0 : 3.5}
            fill={isSketch ? "#D5CCB8" : isRiso ? RISO_PALETTE.marigold : isNoir ? "#71717A" : "#6461A8"}
            opacity={isPixel ? 1 : 0.78}
          />
          <circle
            cx="270"
            cy="116"
            r={isClay ? 9.5 : 8.5}
            fill={isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.paperLight : isNoir ? "#A1A1AA" : "#8B88C9"}
            opacity={isSketch ? 0.55 : 1}
          />
        </g>
      )}

      {/* Grounded Studio Broadcast Desk Lip + Apron */}
      <g
        filter={
          reducedMotion
            ? undefined
            : isPaper
              ? `url(#paper-md-${uid})`
              : isClay
                ? `url(#clay-sculpt-sm-${uid})`
                : isSketch && !disableTurbulence
                  ? `url(#sketch-wobble-${uid})`
                  : undefined
        }
      >
        {isRiso && <rect x={deskX} y="141.5" width={deskW} height="17" fill={RISO_PALETTE.marigold} opacity="0.52" />}
        <rect
          x={deskX}
          y="144"
          width={deskW}
          height="16"
          rx={isClay && !isSplit ? 6 : 0}
          fill={deskTop}
          stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : "none"}
          strokeWidth={isPixel ? 4.2 : isSketch ? 2.8 : 0}
        />
        <rect x={deskX} y="144" width={deskW} height="4.5" fill={deskHighlight} opacity={isPixel ? 1 : 0.88} />
        {/* Art-Style Broadcast Desk Fascia & Apron Texture */}
        <rect
          x={deskX}
          y="160"
          width={deskW}
          height="64"
          fill={deskBody}
          stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : "none"}
          strokeWidth={isPixel ? 4 : isSketch ? 2.4 : 0}
        />

        {/* Subtle under-lip cast shadow anchoring desktop overhang */}
        <rect
          x={deskX}
          y="160"
          width={deskW}
          height={isPixel ? 6 : 8}
          fill={deskBodyDark}
          opacity={isSketch ? 0.24 : isPixel ? 0.55 : 0.48}
        />

        {/* Editorial Vector & Monochrome Noir: recessed fascia trim + acoustic wood slats */}
        {!isRiso && !isPaper && !isPixel && !isClay && !isSketch && (
          <g pointerEvents="none">
            <rect
              x={deskX}
              y="172"
              width={deskW}
              height="3.5"
              fill={isNoir ? "#09090D" : "#341520"}
              opacity="0.72"
            />
            {[-54, 0, 54, 108, 162, 216, 270, 324, 378, 432, 486, 540, 594].map((slatX) => (
              <g key={slatX} opacity="0.46">
                <line
                  x1={slatX}
                  y1="164"
                  x2={slatX}
                  y2="224"
                  stroke={isNoir ? "#07070A" : "#2D111C"}
                  strokeWidth="1.6"
                />
                <line
                  x1={slatX + 1.6}
                  y1="164"
                  x2={slatX + 1.6}
                  y2="224"
                  stroke={deskHighlight}
                  strokeWidth="0.9"
                  opacity="0.32"
                />
              </g>
            ))}
            <rect
              x={deskX}
              y="204"
              width={deskW}
              height="2"
              fill={deskHighlight}
              opacity="0.16"
            />
          </g>
        )}

        {/* Pixel Art: crisp stepped bevel trim, 4px mortar seams & console vent bars */}
        {isPixel && (
          <g shapeRendering="crispEdges" pointerEvents="none">
            <rect x={deskX} y="166" width={deskW} height="4" fill={deskHighlight} opacity="0.28" />
            {[0, 90, 180, 270, 360, 450, 540].map((seamX) => (
              <rect
                key={seamX}
                x={seamX - 2}
                y="164"
                width="4"
                height="60"
                fill={PIXEL_INK}
                opacity="0.78"
              />
            ))}
            {[-48, 36, 132, 232, 312, 408, 496, 572].map((ventX) => (
              <g key={ventX} opacity="0.45">
                <rect x={ventX} y="182" width="16" height="4" fill={PIXEL_INK} />
                <rect x={ventX} y="190" width="16" height="4" fill={PIXEL_INK} />
              </g>
            ))}
          </g>
        )}

        {isPaper && (
          <g pointerEvents="none">
            {!isSplit && (
              <>
                <rect x="270" y="144" width={deskW / 2} height="80" fill={deskBodyDark} opacity="0.34" />
                <line x1="270" y1="144" x2="270" y2="224" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.28" />
              </>
            )}
            <line x1={deskX} y1="186" x2={deskX + deskW} y2="186" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.22" />
            <line x1={deskX} y1="187.5" x2={deskX + deskW} y2="187.5" stroke="#140D07" strokeWidth="1.4" opacity="0.32" />
            <rect x={deskX} y="144" width={deskW} height="80" fill={`url(#paper-grain-${uid})`} opacity="0.65" />
          </g>
        )}

        {isRiso && (
          <g pointerEvents="none">
            <rect x={deskX} y="160" width={deskW} height="18" fill={`url(#riso-dots-heavy-${uid})`} opacity="0.42" />
            <rect
              x={deskX}
              y="182"
              width={deskW}
              height="3"
              fill={isNoir ? "#A1A1AA" : RISO_PALETTE.coral}
              opacity="0.45"
            />
            <rect x={deskX} y="144" width={deskW} height="80" fill={`url(#riso-screen-papertooth-${uid})`} opacity="0.72" />
          </g>
        )}

        {isSketch && (
          <g pointerEvents="none">
            <line x1={deskX} y1="176" x2={deskX + deskW} y2="176" stroke={SKETCH_INK} strokeWidth="2" opacity="0.65" />
            <line x1={deskX} y1="202" x2={deskX + deskW} y2="202" stroke={SKETCH_INK} strokeWidth="1.5" opacity="0.45" />
            <rect x={deskX} y="160" width={deskW} height="64" fill={`url(#sketch-hatch-${uid})`} opacity="0.56" />
            <rect x={deskX} y="144" width={deskW} height="16" fill={isNoir ? "#CBD5E1" : "#F9E28B"} opacity="0.24" />
          </g>
        )}

        {isClay && (
          <g pointerEvents="none">
            <rect x={deskX} y="144" width={deskW} height="80" fill={`url(#clay-grain-${uid})`} opacity="0.4" />
            <rect x={deskX + 14} y="174" width={deskW - 28} height="10" rx="5" fill={deskBodyDark} opacity="0.42" />
            <rect x={deskX + 16} y="184" width={deskW - 32} height="2" rx="1" fill="#FFFFFF" opacity="0.16" />
            <ellipse cx={mode === "split-right" ? 405 : 140} cy="148" rx="95" ry="3" fill="#FFFFFF" opacity="0.26" />
          </g>
        )}
      </g>
    </g>
  );

  if (embedded) {
    if (embeddedBox) {
      return (
        <svg
          x={embeddedBox.x}
          y={embeddedBox.y}
          width={embeddedBox.width}
          height={embeddedBox.height}
          viewBox={vb}
          preserveAspectRatio="xMidYMax slice"
          shapeRendering={isPixel ? "crispEdges" : undefined}
          aria-hidden="true"
        >
          {content}
        </svg>
      );
    }
    return <g>{content}</g>;
  }

  return (
    <svg
      viewBox={vb}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    >
      {content}
    </svg>
  );
}
