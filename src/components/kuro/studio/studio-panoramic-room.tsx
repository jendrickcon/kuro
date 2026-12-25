"use client";

import { useId } from "react";
import { computeThreeRowZoneViewBox } from "@/lib/experience/art-style-motion";
import {
  RISO_PALETTE,
  SKETCHBOOK_PALETTE,
  StageArtStyleDefsRoot,
} from "@/components/kuro/studio/art-style-defs";
import {
  STUDIO_BACKDROP_LANDMARKS,
  STUDIO_ROOM_DESK_Y,
  STUDIO_ROOM_HORIZON_Y,
  type StudioRoomCrop,
} from "@/lib/experience/studio-room";
import type { StudioArtStyle, StudioBackdrop, StudioCastStyle } from "@/lib/experience/studio-style";
import { STUDIO_BACKDROP_PALETTES } from "@/lib/experience/visual-presentation";

export type PanoramicCameraMode = "wide" | "wide-3" | "split-left" | "split-right" | "focus" | "stacked" | "stacked-3" | "warmup";

export interface StudioPanoramicRoomProps {
  backdrop: StudioBackdrop;
  artStyle: StudioArtStyle;
  castStyle?: StudioCastStyle;
  crop: StudioRoomCrop;
  cameraMode?: PanoramicCameraMode;
  panoramicLandscape?: boolean;
  animateWarmup?: boolean;
  defsUid?: string;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
  embedded?: boolean;
  embeddedBox?: { x: number; y: number; width: number; height: number };
  className?: string;
}

const PIXEL_INK = "#111014";
const SKETCH_INK = "#231F2B";

function resolvePanoramicViewBoxFromCrop(
  crop: StudioRoomCrop,
  animateWarmup: boolean,
  cameraMode?: PanoramicCameraMode,
  panoramicLandscape = false,
): string {
  if (panoramicLandscape) return "220 90 1000 562.5";
  if (cameraMode === "split-left") return "365 -125 290 1030";
  if (cameraMode === "split-right") return "785 -125 290 1030";
  if (cameraMode === "wide-3") return "220 -340 1000 1520";
  if (cameraMode === "wide") return "360 -253 720 1280";
  if (cameraMode === "warmup" || animateWarmup || crop.width >= 500) {
    return "240 120 960 635";
  }
  if (cameraMode === "focus" || crop.width <= 255) {
    if (crop.keyLightSide === "left") return "235 80 415 675";
    if (crop.keyLightSide === "right") return "790 80 415 675";
    return "512 80 415 675";
  }
  if (cameraMode === "stacked-3") {
    const threeRow = computeThreeRowZoneViewBox(
      crop.keyLightSide === "left"
        ? "left"
        : crop.keyLightSide === "right"
          ? "right"
          : "center",
    );
    return `${threeRow.x} ${threeRow.y} ${threeRow.width} ${threeRow.height}`;
  }
  // Stacked rows (2-row)
  if (crop.keyLightSide === "left") return "245 140 460 390";
  if (crop.keyLightSide === "right") return "735 140 460 390";
  return "490 140 460 390";
}

/**
 * Rich continuous `1440×1440` panoramic studio artwork ported from AI Studio across
 * 4 active backdrops (`classic-studio`, `classroom`, `forest`, `observatory`),
 * 6 true Art Styles (including Sketchbook dot-grid + ink/marker and Pixel Art sky dither),
 * and full Monochrome Noir cinema transformation whenever `castStyle === "noir"`.
 */
export function StudioPanoramicRoom({
  backdrop,
  artStyle,
  castStyle = "classic",
  crop,
  cameraMode,
  panoramicLandscape = false,
  animateWarmup = false,
  defsUid,
  reducedMotion = false,
  disableTurbulence = false,
  embedded = false,
  embeddedBox,
  className = "",
}: StudioPanoramicRoomProps) {
  const localUid = useId().replace(/:/g, "");
  const effectiveDefsUid = defsUid ?? localUid;

  const safeBackdrop: StudioBackdrop =
    backdrop in STUDIO_BACKDROP_LANDMARKS ? backdrop : "classic-studio";
  const palette = STUDIO_BACKDROP_PALETTES[safeBackdrop];

  const isNoirCast = castStyle === "noir";
  const isRiso = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const isSketch = artStyle === "sketchbook";
  const isEditorial = artStyle === "editorial-vector";
  const isNoirPixelContrast = isPixel && isNoirCast;

  const mono = (color: string, noirColor: string, noirPixelColor?: string) =>
    isNoirCast ? (isPixel && noirPixelColor ? noirPixelColor : noirColor) : color;

  const viewBox = resolvePanoramicViewBoxFromCrop(
    crop,
    animateWarmup,
    cameraMode,
    panoramicLandscape,
  );

  const useWobble = isSketch && !reducedMotion && !disableTurbulence;
  const surfaceMd = reducedMotion
    ? undefined
    : isPaper
      ? `url(#paper-md-${effectiveDefsUid})`
      : isClay
        ? `url(#clay-sculpt-${effectiveDefsUid})`
        : useWobble
          ? `url(#sketch-wobble-${effectiveDefsUid})`
          : undefined;
  const surfaceSm = reducedMotion
    ? undefined
    : isPaper
      ? `url(#paper-sm-${effectiveDefsUid})`
      : isClay
        ? `url(#clay-sculpt-sm-${effectiveDefsUid})`
        : useWobble
          ? `url(#sketch-wobble-${effectiveDefsUid})`
          : undefined;
  const deckleFilter = reducedMotion
    ? undefined
    : isPaper
      ? `url(#paper-deckle-${effectiveDefsUid})`
      : isClay
        ? `url(#clay-sculpt-${effectiveDefsUid})`
        : useWobble
          ? `url(#sketch-wobble-${effectiveDefsUid})`
          : undefined;

  const strokeColor = isPixel
    ? PIXEL_INK
    : isSketch
      ? SKETCH_INK
      : isPaper
        ? "rgba(255,250,240,0.4)"
        : "none";
  const strokeW = isPixel ? 4.2 : isSketch ? 2.6 : isPaper ? 1.3 : 0;

  const renderFoldCrease = (x: number, y1: number, y2: number, opacity = 0.42) =>
    isPaper ? (
      <g pointerEvents="none" opacity={opacity}>
        <line x1={x - 0.9} y1={y1} x2={x - 0.9} y2={y2} stroke="#FFFFFF" strokeWidth="1.6" />
        <line x1={x + 0.9} y1={y1} x2={x + 0.9} y2={y2} stroke="#140E08" strokeWidth="1.6" />
      </g>
    ) : null;

  const renderScene = () => {
    switch (safeBackdrop) {
      case "classic-studio": {
        const wallTop = isSketch
          ? mono(SKETCHBOOK_PALETTE.paper, "#ECECE8")
          : isRiso
            ? mono(RISO_PALETTE.cobaltDeep, RISO_PALETTE.charcoalDeep)
            : mono(isPixel ? "#24224A" : isPaper ? "#2A233D" : isClay ? "#262357" : "#151238", "#121215", "#3E4354");
        const wallBot = isSketch
          ? mono(SKETCHBOOK_PALETTE.paperShade, "#E1E1DC")
          : isRiso
            ? mono(RISO_PALETTE.cobaltMid, "#252836")
            : mono(isPixel ? "#2F2B5E" : isPaper ? "#1F1930" : isClay ? "#352F72" : "#1D194D", "#0A0A0D", "#50576C");
        const archColor = isSketch
          ? mono("#EFE8D8", "#DFDFDA")
          : isRiso
            ? mono("#223685", "#1F222E")
            : mono(isPixel ? "#393372" : isClay ? "#3D3485" : "#292163", "#1E1E24", "#646D85");
        const shelfWood = isSketch
          ? mono("#EFE8D8", "#E4E4E0")
          : isRiso
            ? mono(RISO_PALETTE.indigo, "#18181B")
            : mono(isPixel ? "#8A4652" : "#6B3646", "#27272A", "#484E61");
        const plantGreen = isSketch
          ? mono("#EFE8D8", "#E4E4E0")
          : isRiso
            ? mono(RISO_PALETTE.marigold, "#A1A1AA")
            : mono("#38B287", "#52525B", "#7A839B");
        const potColor = isSketch
          ? mono("#E5DCC9", "#D8D8D2")
          : isRiso
            ? mono(RISO_PALETTE.coral, "#52525B")
            : mono("#C45D44", "#3F3F46", "#5E657A");
        const neonBorder = isSketch
          ? SKETCH_INK
          : isRiso
            ? RISO_PALETTE.paperLight
            : mono(isPixel ? "#67E8F9" : "#7DD3FC", "#D4D4D8");
        const neonText = isSketch
          ? SKETCH_INK
          : isRiso
            ? mono(RISO_PALETTE.coral, "#EF4444")
            : mono("#FF5C8A", "#EF4444");

        return (
          <g>
            {!isPixel && (
              <defs>
                <linearGradient id={`wall-grad-${effectiveDefsUid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={wallTop} />
                  <stop offset="100%" stopColor={wallBot} />
                </linearGradient>
              </defs>
            )}

            {isPixel ? (
              <>
                <rect x="0" y="-320" width="1440" height="720" fill={wallTop} />
                <rect x="0" y="376" width="1440" height="24" fill={`url(#pixel-sky-dither-${effectiveDefsUid})`} />
                <rect x="0" y="400" width="1440" height="360" fill={wallBot} />
                <rect x="0" y="396" width="1440" height="6" fill={PIXEL_INK} />
              </>
            ) : (
              <rect x="0" y="-320" width="1440" height="1440" fill={`url(#wall-grad-${effectiveDefsUid})`} />
            )}

            {isSketch && (
              <g pointerEvents="none">
                <rect x="0" y="-320" width="1440" height="1440" fill={`url(#sketch-dot-grid-${effectiveDefsUid})`} />
                <line
                  x1="312"
                  y1="-320"
                  x2="312"
                  y2="760"
                  stroke={mono(SKETCHBOOK_PALETTE.marginLine, "#A1A1AA")}
                  strokeWidth="1.8"
                  opacity="0.45"
                />
                <line
                  x1="1128"
                  y1="-320"
                  x2="1128"
                  y2="760"
                  stroke={mono(SKETCHBOOK_PALETTE.marginLine, "#A1A1AA")}
                  strokeWidth="1.8"
                  opacity="0.45"
                />
                <path d="M626 172 L814 166 L810 228 L622 232 Z" fill={mono(SKETCHBOOK_PALETTE.hlYellow, "#D4D4D8")} opacity="0.4" />
                <path d="M930 288 L1106 282 L1102 338 L926 342 Z" fill={mono(SKETCHBOOK_PALETTE.hlCyan, "#E4E4E7")} opacity="0.32" />
              </g>
            )}

            {isPaper && (
              <g filter={deckleFilter}>
                <path
                  d="M0 -320 L535 -320 L515 760 L0 760 Z"
                  fill={mono("#342C4C", "#202026")}
                  stroke="rgba(255,248,236,0.28)"
                  strokeWidth="1.5"
                />
                <path
                  d="M925 -320 L1440 -320 L1440 760 L905 760 Z"
                  fill={mono("#221C36", "#16161B")}
                  stroke="rgba(255,248,236,0.28)"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {isRiso && (
              <>
                <rect x="0" y="-320" width="1440" height="1080" fill={`url(#riso-screen-papertooth-${effectiveDefsUid})`} />
                <rect x="0" y="-320" width="1440" height="580" fill={`url(#riso-dots-heavy-${effectiveDefsUid})`} opacity="0.44" />
              </>
            )}

            {/* Studio key light cones snapped flush to lamp shade rims + warmup curtain animation */}
            <g opacity={isPixel ? "0.24" : isRiso ? "0.4" : isSketch ? "0.22" : "0.3"}>
              <polygon
                points="366,218 470,218 580,760 260,760"
                fill={isSketch ? `url(#sketch-hatch-${effectiveDefsUid})` : isRiso ? `url(#riso-screen-open-${effectiveDefsUid})` : mono("#6354B8", "#52525B")}
                className={animateWarmup ? "kuro-prep-blinds-left" : undefined}
              />
              <polygon
                points="976,218 1068,218 1180,760 860,760"
                fill={isSketch ? `url(#sketch-hatch-${effectiveDefsUid})` : isRiso ? `url(#riso-screen-open-${effectiveDefsUid})` : mono("#6354B8", "#52525B")}
                className={animateWarmup ? "kuro-prep-blinds-right" : undefined}
              />
            </g>

            {/* Center Zone Arch + ON AIR sign */}
            <g filter={deckleFilter}>
              {isRiso && (
                <path
                  d="M540 760 L540 520 Q720 400 900 520 L900 760 Z"
                  transform="translate(3, -2)"
                  fill={isNoirCast ? "#52525B" : RISO_PALETTE.coral}
                  opacity="0.52"
                />
              )}
              <path
                d="M540 760 L540 520 Q720 400 900 520 L900 760 Z"
                fill={archColor}
                stroke={strokeColor}
                strokeWidth={strokeW}
              />
              {isPaper && (
                <>
                  <path d="M540 760 L540 520 Q630 460 720 460 L720 760 Z" fill="#FFFFFF" opacity="0.08" />
                  <path d="M720 460 Q810 460 900 520 L900 760 L720 760 Z" fill="#0D0804" opacity="0.16" />
                  {renderFoldCrease(720, 460, 760, 0.52)}
                </>
              )}
              {isRiso && (
                <path
                  d="M540 760 L540 520 Q720 400 900 520 L900 760 Z"
                  fill={`url(#riso-screen-papertooth-${effectiveDefsUid})`}
                />
              )}
              {isSketch && (
                <path
                  d="M540 760 L540 520 Q720 400 900 520 L900 760 Z"
                  fill={`url(#sketch-crosshatch-${effectiveDefsUid})`}
                  opacity="0.55"
                />
              )}
            </g>

            <g filter={surfaceMd}>
              <line x1="678" y1="-320" x2="678" y2="174" stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.indigo : mono("#433878", "#3F3F46")} strokeWidth={isPixel ? 5 : isSketch ? 2.6 : 4} />
              <line x1="762" y1="-320" x2="762" y2="174" stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.indigo : mono("#433878", "#3F3F46")} strokeWidth={isPixel ? 5 : isSketch ? 2.6 : 4} />
              {isRiso && <rect x="646" y="177" width="154" height="54" rx="10" fill={isNoirCast ? "#52525B" : RISO_PALETTE.coral} opacity="0.72" />}
              <rect
                x="643"
                y="174"
                width="154"
                height="54"
                rx={isPixel ? 0 : isClay ? 18 : isPaper || isSketch ? 5 : 10}
                fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.indigo : mono("#1C1744", "#111114")}
                stroke={isPixel ? PIXEL_INK : neonBorder}
                strokeWidth={isPixel ? 5 : isSketch ? 2.8 : 3.2}
                filter={isEditorial && !reducedMotion ? `url(#ed-neon-glow-${effectiveDefsUid})` : undefined}
              />
              {isPixel && <rect x="649" y="180" width="142" height="42" fill="none" stroke={neonBorder} strokeWidth="3.5" />}
              {isPaper && renderFoldCrease(720, 174, 228, 0.32)}
              <text
                x="720"
                y="209"
                textAnchor="middle"
                fill={neonText}
                fontSize="22"
                fontWeight="800"
                letterSpacing="4"
                fontFamily="Plus Jakarta Sans, sans-serif"
                className={animateWarmup ? "kuro-prep-lamp-glow" : undefined}
              >
                ON AIR
              </text>
            </g>

            {/* Left Zone (x ≈ 415): Pendant Lamp + Wall Clock + Geometric Tile + Grounded Shelf */}
            <g filter={surfaceMd}>
              <line x1="418" y1="-320" x2="418" y2="178" stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : mono("#4E4585", "#3F3F46")} strokeWidth={isPixel ? 5 : isSketch ? 2.6 : 4} />
              <path d="M366 218 L394 176 L442 176 L470 218 Z" fill={isSketch ? "#F3ECDC" : isRiso ? mono(RISO_PALETTE.coral, "#52525B") : mono("#F59E0B", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
              {isSketch && <path d="M418 176 L442 176 L470 218 L418 218 Z" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.78" />}
              {isPaper && (
                <>
                  <path d="M418 176 L442 176 L470 218 L418 218 Z" fill="#120B05" opacity="0.2" />
                  {renderFoldCrease(418, 176, 218, 0.48)}
                </>
              )}
              <ellipse cx="418" cy="219" rx="24" ry="7" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.marigold : mono("#FEF08A", "#E4E4E7")} stroke={isPixel || isSketch ? SKETCH_INK : "none"} strokeWidth={isPixel ? 3 : isSketch ? 2 : 0} className={animateWarmup ? "kuro-prep-lamp-glow" : undefined} />

              <g transform="translate(362, 310)">
                {isRiso && <circle cx="3" cy="-2" r="36" fill={isNoirCast ? "#52525B" : RISO_PALETTE.coral} opacity="0.65" />}
                <circle cx="0" cy="0" r="35" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.paperLight : mono("#FAF5EB", "#E4E4E7")} stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.indigo : mono("#4F46E5", "#27272A")} strokeWidth={isPixel ? 5 : isSketch ? 3 : 6} />
                <path d="M0 -30 A30 30 0 0 1 0 30 L0 0 Z" fill={isSketch ? `url(#sketch-hatch-${effectiveDefsUid})` : "#000000"} opacity={isSketch ? "0.7" : isPaper ? "0.1" : "0.08"} />
                <line x1="0" y1="0" x2="0" y2="-18" stroke={PIXEL_INK} strokeWidth={isSketch ? "3" : "4.5"} strokeLinecap="round" />
                <line x1="0" y1="0" x2="15" y2="-8" stroke={isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.coral : mono("#EF4444", "#52525B")} strokeWidth={isSketch ? "2.6" : "4"} strokeLinecap="round" />
                <circle cx="0" cy="0" r="4.5" fill={PIXEL_INK} />
              </g>

              <g transform="translate(446, 286)">
                <rect width="58" height="58" rx={isPixel ? 0 : isClay ? 14 : 5} fill={isSketch ? "#F5EFE0" : isRiso ? mono(RISO_PALETTE.marigold, "#52525B") : mono("#F97316", "#27272A")} stroke={strokeColor} strokeWidth={strokeW} />
                <polygon points="0,0 58,0 29,29" fill={isSketch ? `url(#sketch-hatch-${effectiveDefsUid})` : isRiso ? mono(RISO_PALETTE.coral, "#71717A") : mono("#EC4899", "#3F3F46")} stroke={isSketch ? SKETCH_INK : "none"} strokeWidth={isSketch ? 1.8 : 0} />
                <polygon points="0,58 58,58 29,29" fill={isSketch ? `url(#sketch-crosshatch-${effectiveDefsUid})` : isRiso ? mono(RISO_PALETTE.cobaltDeep, "#27272A") : mono("#FB923C", "#18181B")} stroke={isSketch ? SKETCH_INK : "none"} strokeWidth={isSketch ? 1.8 : 0} />
                {isPaper && renderFoldCrease(29, 0, 58, 0.5)}
              </g>

              {/* Left shelf underside shadow + angled wall support brackets */}
              <rect x="336" y={isClay ? 426 : 423} width="148" height="7" fill="#0B0705" opacity={isSketch ? "0.1" : "0.28"} />
              <polygon points="354,423 370,423 354,447" fill={shelfWood} stroke={strokeColor} strokeWidth={strokeW} />
              <polygon points="466,423 450,423 466,447" fill={shelfWood} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="332" y="410" width="156" height={isClay ? 16 : 13} rx={isPixel ? 0 : isClay ? 8 : 4} fill={shelfWood} stroke={strokeColor} strokeWidth={strokeW} />
              <polygon points="354,380 384,380 379,410 359,410" fill={potColor} stroke={strokeColor} strokeWidth={strokeW} />
              <path d="M369 380 C354 366 350 352 362 346 C369 354 369 368 369 380 Z M369 380 C382 364 390 352 380 344 C373 352 370 368 369 380 Z" fill={plantGreen} stroke={strokeColor} strokeWidth={isPixel ? 3.2 : isSketch ? 2.4 : 0} />
              <rect x="412" y="366" width="16" height="44" rx={isPixel ? 0 : isClay ? 6 : 2} fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.paperLight : mono("#38BDF8", "#71717A")} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="432" y="374" width="16" height="36" rx={isPixel ? 0 : isClay ? 6 : 2} fill={isSketch ? "#EAE1CE" : isRiso ? mono(RISO_PALETTE.coral, "#52525B") : mono("#EC4899", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
            </g>

            {/* Right Zone (x ≈ 1025): Sconce + Bookshelf + Monstera + Acoustic Tiles */}
            <g filter={surfaceMd}>
              <line x1="1022" y1="-320" x2="1022" y2="178" stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : mono("#4E4585", "#3F3F46")} strokeWidth={isPixel ? 5 : isSketch ? 2.6 : 4} />
              <path d="M976 218 L1000 176 L1044 176 L1068 218 Z" fill={isSketch ? "#F3ECDC" : isRiso ? mono(RISO_PALETTE.marigold, "#52525B") : mono("#38BDF8", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
              {isSketch && <path d="M1022 176 L1044 176 L1068 218 L1022 218 Z" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.78" />}
              {isPaper && renderFoldCrease(1022, 176, 218, 0.48)}
              <ellipse cx="1022" cy="219" rx="22" ry="7" fill={isSketch ? SKETCHBOOK_PALETTE.paper : mono("#FEF08A", "#E4E4E7")} stroke={isPixel || isSketch ? SKETCH_INK : "none"} strokeWidth={isPixel ? 3 : isSketch ? 2 : 0} />

              {/* Right shelf underside shadow + angled wall support brackets */}
              <rect x="938" y={isClay ? 360 : 357} width="166" height="7" fill="#0B0705" opacity={isSketch ? "0.1" : "0.28"} />
              <polygon points="956,357 972,357 956,381" fill={shelfWood} stroke={strokeColor} strokeWidth={strokeW} />
              <polygon points="1086,357 1070,357 1086,381" fill={shelfWood} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="934" y="344" width="174" height={isClay ? 16 : 13} rx={isPixel ? 0 : isClay ? 8 : 4} fill={shelfWood} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="948" y="286" width="18" height="58" rx={isPixel ? 0 : isClay ? 7 : 3} fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.paperLight : mono("#3B82F6", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="970" y="294" width="18" height="50" rx={isPixel ? 0 : isClay ? 7 : 3} fill={isSketch ? "#EAE1CE" : isRiso ? mono(RISO_PALETTE.coral, "#71717A") : mono("#F97316", "#71717A")} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="992" y="284" width="18" height="60" rx={isPixel ? 0 : isClay ? 7 : 3} fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.marigold, "#3F3F46") : mono("#10B981", "#3F3F46")} stroke={strokeColor} strokeWidth={strokeW} />
              {/* Leaning pink book pivoted on its lower-left shelf corner (1021, 344) so it rests cleanly on top of y=344 */}
              <rect x="1021" y="290" width="17" height="54" rx={isPixel ? 0 : isClay ? 7 : 3} transform="rotate(-11 1021 344)" fill={isSketch ? "#E5DAC5" : isRiso ? mono(RISO_PALETTE.cobaltSoft, "#A1A1AA") : mono("#EC4899", "#A1A1AA")} stroke={strokeColor} strokeWidth={strokeW} />

              <polygon points="1050,308 1094,308 1088,344 1056,344" fill={potColor} stroke={strokeColor} strokeWidth={strokeW} />
              <path d="M1072 308 C1054 290 1048 266 1064 252 C1072 268 1072 288 1072 308 Z M1072 308 C1088 288 1098 268 1084 252 C1076 268 1073 288 1072 308 Z M1072 308 C1066 278 1067 244 1072 232 C1077 244 1078 278 1072 308 Z" fill={plantGreen} stroke={strokeColor} strokeWidth={isPixel ? 3.2 : isSketch ? 2.4 : 0} />

              <g transform="translate(954, 384)">
                <rect width="64" height="56" rx={isPixel ? 0 : isClay ? 14 : 5} fill={isSketch ? "#F5EFE0" : isRiso ? mono(RISO_PALETTE.coral, "#52525B") : mono("#F43F5E", "#27272A")} stroke={strokeColor} strokeWidth={strokeW} />
                <polygon points="0,0 64,56 0,56" fill={isSketch ? `url(#sketch-hatch-${effectiveDefsUid})` : isRiso ? mono(RISO_PALETTE.marigold, "#71717A") : mono("#F59E0B", "#3F3F46")} stroke={isSketch ? SKETCH_INK : "none"} strokeWidth={isSketch ? 1.8 : 0} />
                {isPaper && renderFoldCrease(32, 0, 56, 0.45)}
              </g>
              <g transform="translate(1030, 384)">
                <rect width="64" height="56" rx={isPixel ? 0 : isClay ? 14 : 5} fill={isSketch ? "#EFE7D6" : isRiso ? mono(RISO_PALETTE.cobaltDeep, "#27272A") : mono("#3B2B78", "#222227")} stroke={strokeColor} strokeWidth={strokeW} />
                {[12, 26, 40, 52].map((lx) => (
                  <rect key={lx} x={lx} y="6" width="6" height="44" fill={isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.paperLight : mono("#6D56C2", "#52525B")} opacity={isSketch ? "0.45" : "1"} />
                ))}
              </g>
            </g>

            <rect x="0" y="756" width="1440" height="364" fill={isSketch ? "#E4DBC7" : isRiso ? mono(RISO_PALETTE.indigo, "#111114") : mono("#1E1226", "#111114")} />
          </g>
        );
      }

      case "classroom": {
        const wallColor = isSketch
          ? mono(SKETCHBOOK_PALETTE.paper, "#ECECE8")
          : isRiso
            ? mono("#29417A", "#232530")
            : mono(isPaper ? "#ECE1CC" : isPixel ? "#323A52" : "#252B3B", "#1A1A1F", "#474E63");
        const wainscot = isSketch
          ? mono(SKETCHBOOK_PALETTE.paperShade, "#DEDED8")
          : isRiso
            ? mono("#1B2D59", "#171820")
            : mono(isPaper ? "#D8C8AB" : isPixel ? "#242A3E" : "#1C2130", "#131317", "#3A4052");
        const boardFrame = isSketch
          ? mono("#EBE2CE", "#D8D8D2")
          : isRiso
            ? mono(RISO_PALETTE.coral, "#52525B")
            : mono("#C77B4A", "#3F3F46", "#6B7285");
        const boardGreen = isSketch
          ? mono("#F4EEE0", "#ECECE8")
          : isRiso
            ? mono(RISO_PALETTE.tealDeep, "#181A22")
            : mono("#184A42", "#141418", "#373E50");
        const chalk = isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.paperLight : mono("#FAF7F2", "#E4E4E7", "#F1F5F9");

        return (
          <g>
            <rect x="0" y="-320" width="1440" height="1440" fill={wallColor} />
            <rect x="0" y="545" width="1440" height="220" fill={wainscot} stroke={isPixel || isSketch ? strokeColor : "none"} strokeWidth={isPixel ? 4 : isSketch ? 2.2 : 0} />
            {isSketch && <rect x="0" y="545" width="1440" height="220" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.45" />}
            {isPixel && <rect x="0" y="537" width="1440" height="16" fill={`url(#pixel-sky-dither-${effectiveDefsUid})`} />}

            {isSketch && (
              <g pointerEvents="none">
                <rect x="0" y="-320" width="1440" height="1440" fill={`url(#sketch-dot-grid-${effectiveDefsUid})`} />
                <line
                  x1="312"
                  y1="-320"
                  x2="312"
                  y2="760"
                  stroke={mono(SKETCHBOOK_PALETTE.marginLine, "#A1A1AA")}
                  strokeWidth="1.8"
                  opacity="0.45"
                />
                <path d="M562 204 L852 198 L848 242 L558 246 Z" fill={mono(SKETCHBOOK_PALETTE.hlYellow, "#D4D4D8")} opacity="0.4" />
                <path d="M332 216 L496 208 L492 260 L328 266 Z" fill={mono(SKETCHBOOK_PALETTE.hlCyan, "#E4E4E7")} opacity="0.3" />
              </g>
            )}

            {isRiso && (
              <>
                <rect x="0" y="-320" width="1440" height="1080" fill={`url(#riso-screen-papertooth-${effectiveDefsUid})`} />
                <rect x="0" y="545" width="1440" height="220" fill={`url(#riso-dots-heavy-${effectiveDefsUid})`} opacity="0.45" />
              </>
            )}

            {/* Bunting flags snapped mathematically onto quadratic Bezier M290 120 Q720 176 1150 120 */}
            <g filter={surfaceSm}>
              <path d="M290 120 Q720 176 1150 120" fill="none" stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : mono("#94A3B8", "#52525B")} strokeWidth={isPixel ? 4 : 2.5} />
              {[0.07, 0.165, 0.26, 0.74, 0.835, 0.93].map((t, i) => {
                const bx = Number((290 + 860 * t).toFixed(1));
                const by = Number((120 + 112 * t * (1 - t)).toFixed(1));
                const angle = Number(((Math.atan2(112 * (1 - 2 * t), 860) * 180) / Math.PI).toFixed(1));
                return (
                  <g key={t} transform={`translate(${bx}, ${by}) rotate(${angle})`}>
                    <polygon
                      points="-22,0 22,0 0,38"
                      fill={
                        isSketch
                          ? i % 2 === 0 ? SKETCHBOOK_PALETTE.paper : "#EAE1CE"
                          : i % 3 === 0
                            ? isRiso ? mono(RISO_PALETTE.coral, "#52525B") : mono("#EF4444", "#52525B")
                            : i % 3 === 1
                              ? isRiso ? mono(RISO_PALETTE.marigold, "#71717A") : mono("#F59E0B", "#71717A")
                              : isRiso ? mono(RISO_PALETTE.cobaltSoft, "#3F3F46") : mono("#3B82F6", "#3F3F46")
                      }
                      stroke={strokeColor}
                      strokeWidth={strokeW}
                    />
                    {isPaper && (
                      <>
                        <polygon points="0,0 22,0 0,38" fill="#0B0704" opacity="0.2" />
                        {renderFoldCrease(0, 0, 38, 0.45)}
                      </>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Left Zone: Window + Projecting Wooden Sill + Grounded Side Credenza & Flush Desk Globe */}
            <g filter={surfaceMd}>
              <rect
                x="338"
                y="196"
                width="154"
                height="258"
                rx={isPixel ? 0 : isClay ? 18 : 6}
                fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.cobaltMid, "#3F3F46") : mono("#60A5FA", "#3F3F46")}
                stroke={isPixel || isSketch ? strokeColor : boardFrame}
                strokeWidth={isPixel ? 5 : isSketch ? 3.2 : 10}
              />
              {isSketch && <rect x="338" y="196" width="154" height="258" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.34" />}
              <line x1="415" y1="196" x2="415" y2="454" stroke={isPixel || isSketch ? strokeColor : boardFrame} strokeWidth={isPixel ? 5 : isSketch ? 2.8 : 8} />
              <line x1="338" y1="322" x2="492" y2="322" stroke={isPixel || isSketch ? strokeColor : boardFrame} strokeWidth={isPixel ? 5 : isSketch ? 2.8 : 8} />
              {/* Projecting wooden window sill */}
              <rect x="324" y="454" width="182" height="12" rx={isPixel ? 0 : 4} fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              {/* Grounded classroom credenza cabinet anchored flush to floor (y=514..756) supporting the globe */}
              <rect x="342" y="528" width="154" height="228" fill={wainscot} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="356" y="544" width="58" height="104" rx={isPixel ? 0 : 4} fill={wallColor} opacity="0.45" stroke={strokeColor} strokeWidth={isSketch ? 2 : 0} />
              <rect x="424" y="544" width="58" height="104" rx={isPixel ? 0 : 4} fill={wallColor} opacity="0.45" stroke={strokeColor} strokeWidth={isSketch ? 2 : 0} />
              <rect x="332" y="514" width="174" height="14" rx={isPixel ? 0 : 4} fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="336" y="528" width="166" height="6" fill="#0B0705" opacity={isSketch ? "0.1" : "0.26"} />
              {/* Desk Globe seated flush on credenza top y=514 */}
              <circle cx="464" cy="480" r="24" fill={isSketch ? "#F4EEE0" : isRiso ? mono(RISO_PALETTE.cobaltSoft, "#52525B") : mono("#2563EB", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
              <path d="M452 470 Q466 466 474 480 Q462 490 452 482 Z" fill={isSketch ? `url(#sketch-hatch-${effectiveDefsUid})` : isRiso ? mono(RISO_PALETTE.marigold, "#A1A1AA") : mono("#34D399", "#A1A1AA")} />
              <rect x="448" y="504" width="32" height="10" rx={isPixel ? 0 : 4} fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
            </g>

            {/* Center Zone: Chalkboard + Protruding Wooden Chalk Tray + Grounded Eraser & Chalk */}
            <g filter={deckleFilter}>
              {isRiso && <rect x="536" y="182" width="374" height="284" rx="10" fill={isNoirCast ? "#52525B" : RISO_PALETTE.marigold} opacity="0.72" />}
              <rect x="532" y="178" width="376" height="286" rx={isPixel ? 0 : isClay ? 22 : isPaper ? 3 : 12} fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="548" y="194" width="344" height="254" rx={isPixel ? 0 : isClay ? 14 : 4} fill={boardGreen} stroke={isPixel || isSketch ? strokeColor : "none"} strokeWidth={isPixel ? 4 : isSketch ? 2.2 : 0} />
              {isSketch && <rect x="548" y="194" width="344" height="254" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.24" />}
              {isPaper && (
                <>
                  <rect x="720" y="194" width="172" height="254" fill="#0A0603" opacity="0.14" />
                  {renderFoldCrease(720, 194, 448, 0.52)}
                </>
              )}
              {isRiso && <rect x="548" y="194" width="344" height="254" fill={`url(#riso-screen-papertooth-${effectiveDefsUid})`} />}
              <g stroke={chalk} fill="none" strokeLinecap="round" opacity="0.9">
                <path d="M578 292 Q610 236 642 292 T706 292 T770 252 T834 292 T866 270" strokeWidth={isPixel ? 4.5 : 3.4} />
                <circle cx="622" cy="374" r="22" strokeWidth={isPixel ? 4 : 2.6} />
                <line x1="650" y1="374" x2="704" y2="374" strokeWidth={isPixel ? 4 : 2.6} />
                <rect x="716" y="352" width="66" height="44" rx={isPixel ? 0 : 8} strokeWidth={isPixel ? 4 : 2.6} />
              </g>
              {/* Protruding wooden chalk tray ledge flush under chalkboard */}
              <rect x="526" y="474" width="388" height="6" fill="#0B0705" opacity={isSketch ? "0.1" : "0.26"} />
              <rect x="524" y="462" width="392" height="12" rx={isPixel ? 0 : 4} fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              {/* Chalk piece + grounded chalk eraser seated squarely on tray y=462 */}
              <rect x="646" y="457" width="18" height="5" rx={isPixel ? 0 : 2} fill={chalk} stroke={isSketch ? SKETCH_INK : "none"} strokeWidth={isSketch ? 1.4 : 0} />
              <rect x="608" y="453" width="28" height="9" rx={isPixel ? 0 : 3} fill={isSketch ? "#E4DBC7" : "#D97706"} stroke={isSketch ? SKETCH_INK : "none"} strokeWidth={isSketch ? 1.8 : 0} className={animateWarmup ? "kuro-prep-chalk-eraser" : undefined} />
              <text x="578" y="232" fill={isRiso ? mono(RISO_PALETTE.marigold, "#E4E4E7") : chalk} fontSize="15" fontWeight="800" letterSpacing="2" fontFamily="JetBrains Mono, monospace">
                STUDY HALL · NOTES
              </text>
            </g>

            {/* Right Zone: Clock + Planet Poster + Grounded Bookshelf */}
            <g filter={surfaceMd}>
              <g transform="translate(1025, 224)">
                <circle cx="0" cy="0" r="32" fill={isSketch ? SKETCHBOOK_PALETTE.paper : RISO_PALETTE.paperLight} stroke={isPixel || isSketch ? strokeColor : mono("#334155", "#27272A")} strokeWidth={isPixel ? 5 : isSketch ? 3 : 6} />
                <line x1="0" y1="0" x2="0" y2="-16" stroke={PIXEL_INK} strokeWidth={isSketch ? "3" : "4"} strokeLinecap="round" />
                <line x1="0" y1="0" x2="14" y2="6" stroke={isSketch ? SKETCH_INK : isNoirCast ? "#52525B" : RISO_PALETTE.coral} strokeWidth={isSketch ? "2.4" : "3.5"} strokeLinecap="round" />
              </g>
              <rect x="952" y="286" width="146" height="114" rx={isPixel ? 0 : 4} fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.paperLight : mono("#FAF5EB", "#E4E4E7")} stroke={strokeColor} strokeWidth={strokeW} />
              {isPaper && renderFoldCrease(1025, 286, 400, 0.4)}
              <circle cx="1025" cy="342" r="24" fill={isSketch ? "#EAE1CE" : isRiso ? mono(RISO_PALETTE.cobaltMid, "#3F3F46") : mono("#6366F1", "#3F3F46")} stroke={isPixel || isSketch ? strokeColor : "none"} strokeWidth={isPixel ? 3.5 : isSketch ? 2.2 : 0} />
              <ellipse cx="1025" cy="342" rx="44" ry="10" transform="rotate(-14 1025 342)" fill="none" stroke={isSketch ? SKETCH_INK : isRiso ? mono(RISO_PALETTE.coral, "#71717A") : mono("#F59E0B", "#71717A")} strokeWidth={isSketch ? "2.6" : "4"} />
              {/* Right bookshelf underside shadow + angled brackets */}
              <rect x="948" y="482" width="154" height="7" fill="#0B0705" opacity={isSketch ? "0.1" : "0.26"} />
              <polygon points="966,482 982,482 966,506" fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              <polygon points="1084,482 1068,482 1084,506" fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="944" y="468" width="162" height="14" rx={isPixel ? 0 : 4} fill={boardFrame} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="960" y="424" width="16" height="44" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.coral, "#52525B") : mono("#EF4444", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="980" y="430" width="16" height="38" fill={isSketch ? "#EAE1CE" : isRiso ? mono(RISO_PALETTE.marigold, "#71717A") : mono("#F59E0B", "#71717A")} stroke={strokeColor} strokeWidth={strokeW} />
              <rect x="1000" y="420" width="16" height="48" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.cobaltMid, "#3F3F46") : mono("#10B981", "#3F3F46")} stroke={strokeColor} strokeWidth={strokeW} />
              <polygon points="1056,428 1072,428 1082,468 1046,468" fill={isSketch ? "#EFE7D6" : isRiso ? mono(RISO_PALETTE.cobaltSoft, "#A1A1AA") : mono("#38BDF8", "#A1A1AA")} stroke={strokeColor} strokeWidth={strokeW} />
            </g>

            <rect x="0" y="756" width="1440" height="364" fill={isSketch ? "#E4DBC7" : isRiso ? mono(RISO_PALETTE.indigo, "#111114") : mono("#1C1714", "#111114")} />
          </g>
        );
      }

      case "forest": {
        const skyTop = isSketch
          ? mono(SKETCHBOOK_PALETTE.paper, "#ECECE8")
          : isRiso
            ? mono(RISO_PALETTE.tealDeep, "#14161F")
            : mono(isPixel ? "#173742" : "#122B35", "#141418", "#3B4052");
        const skyBot = isSketch
          ? mono("#F2EBDC", "#E4E4DF")
          : isRiso
            ? mono(RISO_PALETTE.tealMid, "#252936")
            : mono(isPixel ? "#245C58" : "#1E4D4A", "#232329", "#525A70");
        const sunColor = isSketch
          ? mono(SKETCHBOOK_PALETTE.paper, "#F4F4F2")
          : isRiso
            ? mono(RISO_PALETTE.coral, "#E4E4E7")
            : mono("#FBBF24", "#E4E4E7", "#E2E8F0");
        const farHill = isSketch
          ? mono("#EFE7D6", "#DFDFDA")
          : isRiso
            ? mono("#164A52", "#2C2E38")
            : mono("#1D5B52", "#2C2C33", "#495064");
        const midPine = isSketch
          ? mono("#EBE2CE", "#D8D8D2")
          : isRiso
            ? mono(RISO_PALETTE.indigo, "#1E1E24")
            : mono("#133D39", "#1E1E24", "#33394A");
        const nearFern = isSketch
          ? mono("#E2D8C2", "#CFCFC8")
          : isRiso
            ? mono("#0C2636", "#15161D")
            : mono("#0D2B2A", "#151519", "#2D3242");

        const renderPine = (cx: number, topY: number, scale = 1, delayMs = 0) => (
          <g
            transform={`translate(${cx}, ${topY}) scale(${scale})`}
            className={animateWarmup ? "kuro-prep-pine-sway" : undefined}
            style={animateWarmup && delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
          >
            {isRiso && <path d="M-96 560 L0 0 L96 560 Z" transform="translate(3, -2)" fill={isNoirCast ? "#52525B" : RISO_PALETTE.coral} opacity="0.55" />}
            {isClay ? (
              <g fill={midPine}>
                <circle cx="0" cy="70" r="44" />
                <circle cx="0" cy="168" r="62" />
                <circle cx="0" cy="292" r="80" />
                <circle cx="0" cy="436" r="96" />
              </g>
            ) : (
              <>
                <path
                  d="M-112 560 L-60 300 L-84 300 L-30 152 L-56 152 L0 0 L56 152 L30 152 L84 300 L60 300 L112 560 Z"
                  fill={midPine}
                  stroke={strokeColor}
                  strokeWidth={strokeW}
                />
                {isSketch && (
                  <path
                    d="M0 0 L56 152 L30 152 L84 300 L60 300 L112 560 L0 560 Z"
                    fill={`url(#sketch-crosshatch-${effectiveDefsUid})`}
                    opacity="0.72"
                  />
                )}
                {(isPaper || isPixel) && (
                  <path
                    d="M0 0 L56 152 L30 152 L84 300 L60 300 L112 560 L0 560 Z"
                    fill="#090F0E"
                    opacity={isPixel ? "0.34" : "0.24"}
                  />
                )}
                {isPaper && renderFoldCrease(0, 0, 560, 0.58)}
              </>
            )}
          </g>
        );

        return (
          <g>
            {!isPixel && (
              <defs>
                <linearGradient id={`forest-sky-${effectiveDefsUid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={skyTop} />
                  <stop offset="100%" stopColor={skyBot} />
                </linearGradient>
              </defs>
            )}

            {isPixel ? (
              <>
                <rect x="0" y="-320" width="1440" height="620" fill={skyTop} />
                <rect x="0" y="280" width="1440" height="24" fill={`url(#pixel-sky-dither-${effectiveDefsUid})`} />
                <rect x="0" y="300" width="1440" height="460" fill={skyBot} />
              </>
            ) : (
              <rect x="0" y="-320" width="1440" height="1440" fill={`url(#forest-sky-${effectiveDefsUid})`} />
            )}

            {isSketch && (
              <g pointerEvents="none">
                <rect x="0" y="-320" width="1440" height="1440" fill={`url(#sketch-dot-grid-${effectiveDefsUid})`} />
                <path d="M626 168 L820 162 L816 254 L622 258 Z" fill={mono(SKETCHBOOK_PALETTE.hlYellow, "#D4D4D8")} opacity="0.38" />
                <path d="M960 416 L1080 410 L1076 476 L956 482 Z" fill={mono(SKETCHBOOK_PALETTE.hlCoral, "#E4E4E7")} opacity="0.28" />
              </g>
            )}

            {isRiso && (
              <>
                <rect x="0" y="-320" width="1440" height="1080" fill={`url(#riso-screen-papertooth-${effectiveDefsUid})`} />
                <rect x="0" y="-320" width="1440" height="540" fill={`url(#riso-dots-heavy-${effectiveDefsUid})`} opacity="0.45" />
              </>
            )}

            {isClay && (
              <g filter={surfaceMd} opacity="0.82">
                {/* Cohesive sculpted left cloud bank */}
                <path
                  d="M276 204 Q282 172 318 172 Q338 144 382 150 Q422 140 448 168 Q484 166 498 192 Q514 206 496 212 L286 212 Q272 212 276 204 Z"
                  fill={mono("#E2ECE9", "#D4D4D8")}
                />
                {/* Cohesive sculpted right cloud bank */}
                <path
                  d="M918 194 Q928 166 962 166 Q986 138 1032 146 Q1068 138 1096 164 Q1132 162 1146 188 Q1158 202 1140 206 L930 206 Q914 204 918 194 Z"
                  fill={mono("#E2ECE9", "#D4D4D8")}
                />
              </g>
            )}

            {/* Center Full Moon */}
            <g filter={surfaceSm}>
              {isRiso && <circle cx="723" cy="212" r="82" fill={isNoirCast ? "#71717A" : RISO_PALETTE.marigold} opacity="0.82" />}
              <circle cx="720" cy="215" r="82" fill={sunColor} stroke={strokeColor} strokeWidth={strokeW} className={animateWarmup ? "kuro-prep-lamp-glow" : undefined} />
              {isSketch && <path d="M720 133 A82 82 0 0 1 720 297 Z" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.48" />}
              {isPaper && (
                <>
                  <path d="M720 133 A82 82 0 0 1 720 297 Z" fill="#140D05" opacity="0.14" />
                  {renderFoldCrease(720, 133, 297, 0.45)}
                </>
              )}
              {isRiso && <circle cx="720" cy="215" r="82" fill={`url(#riso-screen-open-${effectiveDefsUid})`} opacity="0.45" />}
            </g>

            {/* Continuous Mountain Ridges */}
            <g filter={deckleFilter}>
              <path d="M0 448 Q220 356 440 420 T880 398 T1440 432 L1440 760 L0 760 Z" fill={farHill} stroke={strokeColor} strokeWidth={strokeW} />
              {isSketch && (
                <path d="M0 448 Q220 356 440 420 T880 398 T1440 432 L1440 760 L0 760 Z" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.56" />
              )}
              {isPaper && (
                <>
                  <path d="M0 448 Q220 356 440 420 L440 760 L0 760 Z" fill="#FFFFFF" opacity="0.08" />
                  <path d="M880 398 L1440 432 L1440 760 L880 760 Z" fill="#0B0804" opacity="0.12" />
                  {renderFoldCrease(440, 420, 760, 0.42)}
                  {renderFoldCrease(880, 398, 760, 0.42)}
                </>
              )}
              {isRiso && <path d="M0 448 Q220 356 440 420 T880 398 T1440 432 L1440 760 L0 760 Z" fill={`url(#riso-dots-coarse-${effectiveDefsUid})`} opacity="0.56" />}
            </g>

            {/* Left Zone Pines + Grounded Timber Shepherd's Hook & Camp Lantern */}
            <g filter={deckleFilter}>
              {renderPine(360, 194, 1.02, 0)}
              {renderPine(488, 280, 0.85, 380)}
              {/* Grounded timber lantern post & cross-arm rooted into forest floor y=760 */}
              <g>
                <rect
                  x="398"
                  y="296"
                  width="13"
                  height="464"
                  rx={isPixel ? 0 : 3}
                  fill={isSketch ? "#E5DCC9" : isRiso ? mono(RISO_PALETTE.indigo, "#27272A") : mono("#6B4226", "#27272A")}
                  stroke={strokeColor}
                  strokeWidth={strokeW}
                />
                <rect
                  x="396"
                  y="302"
                  width="62"
                  height="11"
                  rx={isPixel ? 0 : 3}
                  fill={isSketch ? "#E5DCC9" : isRiso ? mono(RISO_PALETTE.indigo, "#27272A") : mono("#7C4D2D", "#3F3F46")}
                  stroke={strokeColor}
                  strokeWidth={strokeW}
                />
                <polygon
                  points="411,313 434,313 411,340"
                  fill={isSketch ? "#EFE7D6" : isRiso ? mono(RISO_PALETTE.indigo, "#27272A") : mono("#5B361E", "#27272A")}
                  stroke={strokeColor}
                  strokeWidth={strokeW}
                />
              </g>
              <g transform="translate(446, 356)">
                <line x1="0" y1="-44" x2="0" y2="0" stroke={isSketch ? SKETCH_INK : PIXEL_INK} strokeWidth={isSketch ? "2.6" : "4"} />
                <rect x="-14" y="0" width="28" height="36" rx={isPixel ? 0 : 8} fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.marigold, "#E4E4E7") : mono("#FDE047", "#E4E4E7")} stroke={strokeColor} strokeWidth={strokeW} />
                <rect x="-18" y="-5" width="36" height="8" rx={isPixel ? 0 : 3} fill={isSketch ? "#E4DBC7" : mono("#27272A", "#18181B")} stroke={strokeColor} strokeWidth={strokeW} />
                <rect x="-18" y="34" width="36" height="8" rx={isPixel ? 0 : 3} fill={isSketch ? "#E4DBC7" : mono("#27272A", "#18181B")} stroke={strokeColor} strokeWidth={strokeW} />
              </g>
            </g>

            {/* Right Zone Pines + Grounded Trail Signpost (planted to y=760 behind foreground ferns) */}
            <g filter={deckleFilter}>
              {renderPine(1078, 188, 1.05, 260)}
              {renderPine(956, 286, 0.82, 620)}
              <g transform="translate(1002, 412)">
                <rect x="-6" y="0" width="12" height="348" fill={isSketch ? "#E5DCC9" : isRiso ? mono(RISO_PALETTE.indigo, "#27272A") : mono("#6B4226", "#27272A")} stroke={strokeColor} strokeWidth={strokeW} />
                <polygon points="-46,16 42,16 58,34 42,52 -46,52" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.coral, "#52525B") : mono("#A16236", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
                <polygon points="48,66 -36,66 -52,84 -36,102 48,102" fill={isSketch ? "#EFE7D6" : isRiso ? mono(RISO_PALETTE.marigold, "#3F3F46") : mono("#854D27", "#3F3F46")} stroke={strokeColor} strokeWidth={strokeW} />
              </g>
            </g>

            {/* Ferns + Fireflies */}
            <g filter={surfaceMd}>
              <path d="M220 656 Q340 594 460 664 L460 760 L220 760 Z" fill={nearFern} stroke={strokeColor} strokeWidth={strokeW} />
              <path d="M980 656 Q1100 594 1220 664 L1220 760 L980 760 Z" fill={nearFern} stroke={strokeColor} strokeWidth={strokeW} />
              {[
                [410, 290, 5.5, 0],
                [600, 310, 4.5, 420],
                [834, 280, 5, 860],
                [988, 326, 5.5, 1200],
              ].map(([cx, cy, r, delay], i) => (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={isSketch ? SKETCH_INK : isRiso ? mono(RISO_PALETTE.marigold, "#F4F4F5") : mono("#FDE68A", "#F4F4F5")}
                  opacity={isSketch ? "0.4" : "1"}
                  className={animateWarmup ? "kuro-prep-firefly" : undefined}
                  style={animateWarmup && delay ? { animationDelay: `${delay}ms` } : undefined}
                />
              ))}
            </g>

            <rect x="0" y="756" width="1440" height="364" fill={isSketch ? "#E4DBC7" : isRiso ? mono(RISO_PALETTE.indigo, "#111114") : mono("#1A1310", "#111114")} />
          </g>
        );
      }

      case "observatory": {
        const nightTop = isSketch
          ? mono("#F3ECDC", "#E4E4E2")
          : isRiso
            ? mono(RISO_PALETTE.cobaltDeep, "#14161F")
            : mono(isPixel ? "#111A3D" : "#0A1026", "#0B0B0F", "#3B4254");
        const nightBot = isSketch
          ? mono(SKETCHBOOK_PALETTE.paper, "#ECECE8")
          : isRiso
            ? mono(RISO_PALETTE.cobaltSoft, "#252936")
            : mono(isPixel ? "#213670" : "#192954", "#1A1A22", "#525A72");
        const domeWall = isSketch
          ? mono("#EFE7D6", "#DFDFDA")
          : isRiso
            ? mono("#152054", "#1A1C26")
            : mono(isPixel ? "#2A3459" : "#222B45", "#222229", "#474E64");
        const brass = isSketch
          ? mono("#EBE2CE", "#D4D4D8")
          : isRiso
            ? mono(RISO_PALETTE.coral, "#A1A1AA")
            : mono("#F59E0B", "#A1A1AA", "#CBD5E1");

        return (
          <g>
            {!isPixel && (
              <defs>
                <linearGradient id={`obs-sky-${effectiveDefsUid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={nightTop} />
                  <stop offset="100%" stopColor={nightBot} />
                </linearGradient>
              </defs>
            )}

            {isPixel ? (
              <>
                <rect x="0" y="-320" width="1440" height="620" fill={nightTop} />
                <rect x="0" y="280" width="1440" height="24" fill={`url(#pixel-sky-dither-${effectiveDefsUid})`} />
                <rect x="0" y="300" width="1440" height="460" fill={nightBot} />
              </>
            ) : (
              <rect x="0" y="-320" width="1440" height="1440" fill={`url(#obs-sky-${effectiveDefsUid})`} />
            )}

            {isSketch && (
              <g pointerEvents="none">
                <rect x="0" y="-320" width="1440" height="1440" fill={`url(#sketch-dot-grid-${effectiveDefsUid})`} />
                <path d="M582 156 L868 150 L862 230 L576 234 Z" fill={mono(SKETCHBOOK_PALETTE.hlCyan, "#D4D4D8")} opacity="0.34" />
                <path d="M926 286 L1088 278 L1084 360 L922 368 Z" fill={mono(SKETCHBOOK_PALETTE.hlYellow, "#E4E4E7")} opacity="0.28" />
              </g>
            )}

            {isRiso && (
              <>
                <rect x="0" y="-320" width="1440" height="1080" fill={`url(#riso-screen-papertooth-${effectiveDefsUid})`} />
                <rect x="0" y="-320" width="1440" height="580" fill={`url(#riso-dots-heavy-${effectiveDefsUid})`} opacity="0.4" />
                <rect x="0" y="360" width="1440" height="360" fill={`url(#riso-screen-open-${effectiveDefsUid})`} opacity="0.34" />
              </>
            )}

            {isPaper && (
              <g filter={deckleFilter}>
                <path d="M540 530 Q660 474 780 516 T940 492 L940 760 L540 760 Z" fill={mono("#18254A", "#27272F")} stroke="rgba(255,250,240,0.34)" strokeWidth="1.4" />
                <path d="M540 606 Q690 554 900 598 L900 760 L540 760 Z" fill={mono("#121B38", "#18181F")} stroke="rgba(255,250,240,0.32)" strokeWidth="1.4" />
              </g>
            )}

            <g stroke={isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.paperLight : mono("#93C5FD", "#D4D4D8")} strokeWidth={isPixel ? 3 : 1.6} opacity="0.62">
              <polyline points="602,190 662,232 728,196 792,250 842,202" fill="none" strokeDasharray={isPixel ? undefined : "5 5"} />
            </g>
            {[
              [602, 190, 5, 0],
              [662, 232, 4, 300],
              [728, 196, 5.5, 600],
              [792, 250, 4, 900],
              [842, 202, 4.5, 1200],
              [634, 304, 4, 450],
              [704, 282, 5, 750],
              [768, 320, 4, 1050],
            ].map(([cx, cy, r, delay], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={r}
                fill={isSketch ? SKETCH_INK : isRiso ? RISO_PALETTE.paperLight : mono("#FEF3C7", "#F4F4F5")}
                opacity={isSketch ? "0.52" : "1"}
                className={animateWarmup ? "kuro-prep-star-twinkle" : undefined}
                style={animateWarmup && delay ? { animationDelay: `${delay}ms` } : undefined}
              />
            ))}

            {/* Ringed Planet nudged cleanly inside dome skylight arch */}
            <g filter={surfaceSm} className={animateWarmup ? "kuro-prep-planet-drift" : undefined}>
              {isRiso && <circle cx="774" cy="192" r="32" fill="none" stroke={RISO_PALETTE.paperLight} strokeWidth="3.5" />}
              <circle cx="774" cy="192" r="26" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.cobaltDeep, "#27272F") : brass} stroke={strokeColor} strokeWidth={strokeW} />
              {isSketch && <path d="M774 166 A26 26 0 0 1 774 218 Z" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.65" />}
              {isPaper && (
                <>
                  <path d="M774 166 A26 26 0 0 1 774 218 Z" fill="#100A04" opacity="0.22" />
                  {renderFoldCrease(774, 166, 218, 0.48)}
                </>
              )}
              <ellipse cx="774" cy="192" rx="46" ry="10.5" transform="rotate(-16 774 192)" fill="none" stroke={isSketch ? SKETCH_INK : mono("#FDE68A", "#F4F4F5")} strokeWidth={isPixel ? 5 : isSketch ? 2.4 : 4} />
            </g>

            {/* Warm-up Observatory Dome Shutters */}
            {animateWarmup && (
              <g>
                <rect x="556" y="114" width="164" height="290" fill={mono("#0D1528", "#18181F")} opacity="0.72" className="kuro-prep-dome-shutter-left" />
                <rect x="720" y="114" width="164" height="290" fill={mono("#0D1528", "#18181F")} opacity="0.72" className="kuro-prep-dome-shutter-right" />
              </g>
            )}

            {/* Panoramic Observatory Dome Walls */}
            <g filter={deckleFilter}>
              <path
                d="M0 -320 L1440 -320 L1440 760 L884 760 L884 268 Q884 114 720 114 Q556 114 556 268 L556 760 L0 760 Z"
                fill={domeWall}
                stroke={strokeColor}
                strokeWidth={strokeW}
              />
              {isSketch && (
                <path
                  d="M0 -320 L1440 -320 L1440 760 L884 760 L884 268 Q884 114 720 114 Q556 114 556 268 L556 760 L0 760 Z"
                  fill={`url(#sketch-hatch-${effectiveDefsUid})`}
                  opacity="0.34"
                />
              )}
              {isRiso && (
                <path
                  d="M0 -320 L1440 -320 L1440 760 L884 760 L884 268 Q884 114 720 114 Q556 114 556 268 L556 760 L0 760 Z"
                  fill={`url(#riso-dots-heavy-${effectiveDefsUid})`}
                  opacity="0.52"
                />
              )}
              <path d="M556 760 L556 268 Q556 114 720 114 Q884 114 884 268 L884 760" fill="none" stroke={isSketch ? SKETCH_INK : isRiso ? mono(RISO_PALETTE.marigold, "#E4E4E7") : brass} strokeWidth={isPixel ? 8 : isSketch ? 3.2 : 6.5} />
            </g>

            {/* Architectural Observatory Mezzanine Balcony Deck & Balusters (grounds tripod & anchors walls) */}
            <g filter={surfaceSm}>
              {/* Left gallery deck & balusters */}
              <rect x="220" y="534" width="336" height="222" fill={isSketch ? "#E4DBC7" : "#0E1528"} opacity={isSketch ? "0.42" : "0.46"} />
              {[256, 304, 352, 400, 448, 496, 540].map((bx) => (
                <rect key={`obs-lb-${bx}`} x={bx} y="534" width="7" height="222" fill={isSketch ? "#D8CEBA" : brass} opacity={isSketch ? "0.7" : "0.42"} />
              ))}
              <rect x="220" y="518" width="336" height="16" rx={isPixel ? 0 : 4} fill={brass} stroke={strokeColor} strokeWidth={strokeW} />
              {/* Right gallery deck & balusters supporting the brass tripod telescope */}
              <rect x="884" y="534" width="336" height="222" fill={isSketch ? "#E4DBC7" : "#0E1528"} opacity={isSketch ? "0.42" : "0.46"} />
              {[900, 948, 996, 1044, 1092, 1140, 1188].map((bx) => (
                <rect key={`obs-rb-${bx}`} x={bx} y="534" width="7" height="222" fill={isSketch ? "#D8CEBA" : brass} opacity={isSketch ? "0.7" : "0.42"} />
              ))}
              <rect x="884" y="518" width="336" height="16" rx={isPixel ? 0 : 4} fill={brass} stroke={strokeColor} strokeWidth={strokeW} />
            </g>

            {/* Left Zone: Ceiling-Suspended Brass Astrolabe + Wall-Mounted Brass Sconce */}
            <g filter={surfaceMd}>
              {/* Ceiling brass rod + collar ring suspending the astrolabe */}
              <line x1="418" y1="-320" x2="418" y2="236" stroke={isPixel || isSketch ? strokeColor : brass} strokeWidth={isPixel ? 5 : isSketch ? 2.6 : 4.5} />
              <circle cx="418" cy="236" r="7" fill={brass} stroke={strokeColor} strokeWidth={strokeW} />
              <g transform="translate(418, 290)">
                <circle cx="0" cy="0" r="54" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.cobaltDeep, "#222229") : mono("#162140", "#18181B")} stroke={isPixel || isSketch ? strokeColor : brass} strokeWidth={isPixel ? 5 : isSketch ? 3 : 6} />
                {isSketch && <circle cx="0" cy="0" r="54" fill={`url(#sketch-hatch-${effectiveDefsUid})`} opacity="0.45" />}
                <circle cx="0" cy="0" r="36" fill="none" stroke={isSketch ? SKETCH_INK : brass} strokeWidth={isSketch ? "2.2" : "3.5"} />
                <line x1="-50" y1="0" x2="50" y2="0" stroke={isSketch ? SKETCH_INK : brass} strokeWidth={isSketch ? "2" : "3"} />
                <line x1="0" y1="-50" x2="0" y2="50" stroke={isSketch ? SKETCH_INK : brass} strokeWidth={isSketch ? "2" : "3"} />
                <circle cx="0" cy="0" r="10" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? mono(RISO_PALETTE.marigold, "#E4E4E7") : mono("#FDE047", "#E4E4E7")} stroke={isSketch ? SKETCH_INK : "none"} strokeWidth={isSketch ? 2.2 : 0} />
              </g>
              {/* Mounted brass wall sconce with backplate, curved bracket arm & warm light halo */}
              {!isSketch && (
                <circle cx="354" cy="376" r="32" fill={mono("#FEF08A", "#E4E4E7")} opacity="0.22" />
              )}
              <rect x="322" y="388" width="14" height="58" rx={isPixel ? 0 : 5} fill={isSketch ? "#E4DBC7" : mono("#B45309", "#52525B")} stroke={strokeColor} strokeWidth={strokeW} />
              <path d="M336 420 Q354 422 354 402" fill="none" stroke={isPixel || isSketch ? strokeColor : brass} strokeWidth={isPixel ? 6 : 5} strokeLinecap="round" />
              <rect x="342" y="388" width="24" height="16" rx={isPixel ? 0 : 6} fill={brass} stroke={strokeColor} strokeWidth={strokeW} />
              <circle cx="354" cy="376" r="16" fill={isSketch ? SKETCHBOOK_PALETTE.paper : mono("#FEF08A", "#E4E4E7")} stroke={strokeColor} strokeWidth={strokeW} />
            </g>

            {/* Right Zone: Brass Tripod Telescope Standing Solidly on Observatory Gallery Deck (y=518) */}
            <g filter={surfaceMd}>
              {isRiso && <path d="M926 392 L1068 286 L1088 314 L946 420 Z" transform="translate(3, -2)" fill={isNoirCast ? "#71717A" : RISO_PALETTE.marigold} opacity="0.72" />}
              <line x1="1014" y1="364" x2="966" y2="518" stroke={isPixel || isSketch ? strokeColor : mono("#475569", "#3F3F46")} strokeWidth={isPixel ? 8 : isSketch ? 3.2 : 7} strokeLinecap="round" />
              <line x1="1014" y1="364" x2="1014" y2="518" stroke={isPixel || isSketch ? strokeColor : mono("#334155", "#27272A")} strokeWidth={isPixel ? 6 : isSketch ? 2.6 : 5.5} strokeLinecap="round" />
              <line x1="1014" y1="364" x2="1064" y2="518" stroke={isPixel || isSketch ? strokeColor : mono("#475569", "#3F3F46")} strokeWidth={isPixel ? 8 : isSketch ? 3.2 : 7} strokeLinecap="round" />
              <rect x="958" y="512" width="16" height="7" rx={isPixel ? 0 : 2} fill={brass} stroke={strokeColor} strokeWidth={isSketch ? 1.8 : 0} />
              <rect x="1006" y="512" width="16" height="7" rx={isPixel ? 0 : 2} fill={brass} stroke={strokeColor} strokeWidth={isSketch ? 1.8 : 0} />
              <rect x="1056" y="512" width="16" height="7" rx={isPixel ? 0 : 2} fill={brass} stroke={strokeColor} strokeWidth={isSketch ? 1.8 : 0} />
              <path d="M924 394 L1066 288 L1086 316 L944 422 Z" fill={brass} stroke={strokeColor} strokeWidth={strokeW} />
              {isSketch && <path d="M924 394 L1066 288 L1086 316 L944 422 Z" fill={`url(#sketch-crosshatch-${effectiveDefsUid})`} opacity="0.52" />}
              <circle cx="932" cy="408" r="18" fill={isSketch ? SKETCHBOOK_PALETTE.paper : isRiso ? RISO_PALETTE.paperLight : mono("#60A5FA", "#D4D4D8")} stroke={strokeColor} strokeWidth={strokeW} />
            </g>

            <rect x="0" y="756" width="1440" height="364" fill={isSketch ? "#E4DBC7" : isRiso ? mono(RISO_PALETTE.indigo, "#111114") : mono("#0F172A", "#111114")} />
          </g>
        );
      }
    }
  };

  const innerScene = (
    <g shapeRendering={isPixel ? "crispEdges" : undefined}>
      {renderScene()}

      {/* Monochrome Noir cinema venetian light slashes (animated when preparing) */}
      {isNoirCast && (
        <g
          opacity={isNoirPixelContrast ? "0.42" : isSketch ? "0.24" : "0.18"}
          pointerEvents="none"
          className={animateWarmup ? "kuro-prep-noir-blinds" : undefined}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <polygon
              key={i}
              points={`220,${180 + i * 96} 1220,${20 + i * 96} 1220,${66 + i * 96} 220,${226 + i * 96}`}
              fill={isNoirPixelContrast ? "#CBD5E1" : isSketch ? "#9CA3AF" : "#E4E4EA"}
            />
          ))}
        </g>
      )}

      {/* Noir + Pixel Art: mid-silver backlit fog bands so black fedoras & outlines POP cleanly */}
      {isNoirPixelContrast && (
        <g pointerEvents="none">
          <rect x="0" y="420" width="1440" height="236" fill="#94A3B8" opacity="0.28" />
          <rect x="0" y="468" width="1440" height="104" fill="#CBD5E1" opacity="0.34" />
          <rect x="0" y="448" width="1440" height="10" fill="#E2E8F0" opacity="0.48" />
          <rect x="0" y="486" width="1440" height="14" fill="#E2E8F0" opacity="0.42" />
          <rect x="0" y="530" width="1440" height="10" fill="#CBD5E1" opacity="0.38" />
          <rect x="0" y="218" width="1440" height="122" fill="#CBD5E1" opacity="0.22" />
          <rect x="0" y="244" width="1440" height="10" fill="#E2E8F0" opacity="0.34" />
        </g>
      )}

      {/* Risograph paper texture overlay */}
      {isRiso && (
        <rect x="0" y="-320" width="1440" height="1440" fill={`url(#riso-paper-${effectiveDefsUid})`} pointerEvents="none" />
      )}

      {/* Paper Cutout organic crinkled cardstock + subtle kraft pulp */}
      {isPaper && (
        <g pointerEvents="none">
          {!reducedMotion && (
            <rect
              x="0"
              y="-320"
              width="1440"
              height="1440"
              fill="#FFFFFF"
              filter={`url(#paper-organic-crinkle-${effectiveDefsUid})`}
              style={{ mixBlendMode: "overlay" }}
            />
          )}
          <rect x="0" y="-320" width="1440" height="1440" fill={`url(#paper-grain-${effectiveDefsUid})`} />
        </g>
      )}

      {/* Claymation matte plasticine thumbprint micro-texture */}
      {isClay && (
        <rect x="0" y="-320" width="1440" height="1440" fill={`url(#clay-grain-${effectiveDefsUid})`} pointerEvents="none" />
      )}

      {isSketch && (
        <g pointerEvents="none" opacity="0.45">
          <line x1="0" y1="126" x2="1440" y2="126" stroke={SKETCHBOOK_PALETTE.ruleLine} strokeWidth="2" />
          <line x1="0" y1="744" x2="1440" y2="744" stroke={SKETCH_INK} strokeWidth="2.5" />
        </g>
      )}

      {/* Continuous room horizon & desk rail markers mapped onto canonical proportions */}
      <line
        aria-hidden="true"
        data-room-horizon-y={STUDIO_ROOM_HORIZON_Y}
        data-room-desk-y={STUDIO_ROOM_DESK_Y}
        x1="0"
        y1="756"
        x2="1440"
        y2="756"
        stroke={isPixel ? PIXEL_INK : isSketch ? SKETCH_INK : palette.trim}
        strokeWidth={isPixel || isSketch ? 4 : 2}
      />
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
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid slice"
          shapeRendering={isPixel ? "crispEdges" : undefined}
          aria-hidden="true"
        >
          {innerScene}
        </svg>
      );
    }
    return innerScene;
  }

  return (
    <svg
      aria-hidden="true"
      data-kuro-backdrop-room={safeBackdrop}
      data-art-style={artStyle}
      data-cast-style={castStyle}
      data-animate-warmup={animateWarmup ? "true" : "false"}
      viewBox={viewBox}
      preserveAspectRatio={panoramicLandscape ? "xMidYMax slice" : "xMidYMid slice"}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    >
      {!defsUid ? (
        <StageArtStyleDefsRoot
          uid={effectiveDefsUid}
          artStyle={artStyle}
          isNoir={isNoirCast}
          reducedMotion={reducedMotion}
          disableTurbulence={disableTurbulence}
        />
      ) : null}
      {innerScene}
    </svg>
  );
}
