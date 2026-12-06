"use client";

import { useId } from "react";
import { RISO_PALETTE, StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import {
  STUDIO_BACKDROP_LANDMARKS,
  STUDIO_ROOM_DESK_Y,
  STUDIO_ROOM_HEIGHT,
  STUDIO_ROOM_HORIZON_Y,
  STUDIO_ROOM_WIDTH,
  type StudioRoomCrop,
} from "@/lib/experience/studio-room";
import type { StudioArtStyle, StudioBackdrop, StudioCastStyle } from "@/lib/experience/studio-style";
import {
  STUDIO_BACKDROP_PALETTES,
  STUDIO_CLASSIC_SLAT_XS,
} from "@/lib/experience/visual-presentation";

export interface StudioPanoramicRoomProps {
  backdrop: StudioBackdrop;
  artStyle: StudioArtStyle;
  castStyle?: StudioCastStyle;
  crop: StudioRoomCrop;
  animateWarmup?: boolean;
  defsUid?: string;
  reducedMotion?: boolean;
  embedded?: boolean;
  embeddedBox?: { x: number; y: number; width: number; height: number };
  className?: string;
}

const PIXEL_INK = "#111014";

/**
 * Shared 600x180 procedural studio room SVG per backdrop upgraded for all 5 Art Styles.
 * Preserves one continuous same-room geometry (`STUDIO_ROOM_HORIZON_Y`, `STUDIO_ROOM_DESK_Y`),
 * canonical palette registry (`STUDIO_BACKDROP_PALETTES`), center landmarks, and all
 * `animateWarmup` preparation animations (`kuro-prep-*`).
 */
export function StudioPanoramicRoom({
  backdrop,
  artStyle,
  castStyle = "classic",
  crop,
  animateWarmup = false,
  defsUid,
  reducedMotion = false,
  embedded = false,
  embeddedBox,
  className = "",
}: StudioPanoramicRoomProps) {
  const localRawId = useId();
  const localUid = localRawId.replace(/:/g, "");
  const effectiveDefsUid = defsUid ?? localUid;

  const palette = STUDIO_BACKDROP_PALETTES[backdrop];
  const landmarkMeta = STUDIO_BACKDROP_LANDMARKS[backdrop];
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const isNoirCast = castStyle === "noir";
  const isNoirPixelContrast = isPixel && (isNoirCast || backdrop === "noir-lounge");

  const keyLightCx =
    crop.keyLightSide === "left" ? 130 : crop.keyLightSide === "right" ? 470 : 300;
  const slatXs = STUDIO_CLASSIC_SLAT_XS;

  const surfaceFilter = reducedMotion
    ? undefined
    : isPaper
      ? `url(#paper-md-${effectiveDefsUid})`
      : isClay
        ? `url(#clay-sculpt-${effectiveDefsUid})`
        : undefined;
  const paperLine = isPaper ? "rgba(255,248,236,0.34)" : isPixel ? PIXEL_INK : "none";
  const paperStrokeW = isPaper ? 0.9 : isPixel ? 1.5 : 0;

  const wallTop =
    backdrop === "noir-lounge" && isNoirPixelContrast
      ? "#3B4254"
      : isNoirCast && isPixel
        ? "#353B4D"
        : palette.wallTop;
  const wallBot =
    backdrop === "noir-lounge" && isNoirPixelContrast
      ? "#4A5268"
      : isNoirCast && isPixel
        ? "#454D63"
        : palette.wallBottom;

  const renderPaperFold = (x: number, y1: number, y2: number, opacity = 0.42) =>
    isPaper ? (
      <g pointerEvents="none" opacity={opacity}>
        <line x1={x - 0.5} y1={y1} x2={x - 0.5} y2={y2} stroke="#FFFFFF" strokeWidth="0.9" />
        <line x1={x + 0.5} y1={y1} x2={x + 0.5} y2={y2} stroke="#140D07" strokeWidth="0.9" />
      </g>
    ) : null;

  const sceneContent = (
    <>
      <defs>
        <linearGradient id={`wall-${localUid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={wallTop} />
          <stop offset="100%" stopColor={wallBot} />
        </linearGradient>
        <radialGradient id={`center-glow-${localUid}`} cx="0.5" cy="0.34" r="0.48">
          <stop offset="0%" stopColor={palette.keyWash} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <radialGradient id={`seat-key-${localUid}`} cx={keyLightCx / STUDIO_ROOM_WIDTH} cy="0.22" r="0.38">
          <stop offset="0%" stopColor={palette.keyWash} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
      </defs>

      {/* Base wall */}
      {isPixel ? (
        <>
          <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HORIZON_Y} fill={wallTop} />
          <rect
            x="0"
            y={STUDIO_ROOM_HORIZON_Y}
            width={STUDIO_ROOM_WIDTH}
            height={STUDIO_ROOM_HEIGHT - STUDIO_ROOM_HORIZON_Y}
            fill={wallBot}
          />
        </>
      ) : (
        <>
          <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#wall-${localUid})`} />
          <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#center-glow-${localUid})`} />
          <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#seat-key-${localUid})`} />
        </>
      )}

      {/* Dark-room Risograph 45deg dot washes (controlled opacity — no white bleaching) */}
      {isRisograph && (
        <rect
          x="0"
          y="0"
          width={STUDIO_ROOM_WIDTH}
          height={STUDIO_ROOM_HORIZON_Y}
          fill={`url(#riso-dots-coarse-${effectiveDefsUid})`}
          opacity="0.46"
        />
      )}

      {/* Continuous shared wall wainscot / horizon rule */}
      <line
        x1="0"
        y1={STUDIO_ROOM_HORIZON_Y}
        x2={STUDIO_ROOM_WIDTH}
        y2={STUDIO_ROOM_HORIZON_Y}
        stroke={isPixel ? PIXEL_INK : palette.trim}
        strokeWidth={isPixel ? 1.8 : 1.2}
      />
      <rect
        x="0"
        y={STUDIO_ROOM_HORIZON_Y}
        width={STUDIO_ROOM_WIDTH}
        height={STUDIO_ROOM_DESK_Y - STUDIO_ROOM_HORIZON_Y}
        fill={isNoirPixelContrast ? "rgba(18, 22, 34, 0.36)" : "rgba(0,0,0,0.22)"}
      />

      {/* Backdrop-specific continuous zones */}
      <g filter={surfaceFilter}>
        {backdrop === "classic-studio" ? (
          <>
            {slatXs.map((sx) => (
              <rect
                key={sx}
                x={sx}
                y="24"
                width="8"
                height="86"
                rx={isPixel ? 0 : isClay ? 4 : 2}
                fill={isRisograph ? RISO_PALETTE.cobaltDeep : "#29211D"}
                stroke={isPixel ? PIXEL_INK : "rgba(255,255,255,0.08)"}
                strokeWidth={isPixel ? 1.2 : 0.7}
              />
            ))}
            {/* Studio wall clock + warm practical sconce */}
            <circle cx="152" cy="50" r="15" fill="#211A16" stroke={isPixel ? PIXEL_INK : "rgba(255,224,185,0.34)"} strokeWidth={isPixel ? 2 : 1.5} />
            <path d="M152 41V50L158 53" stroke={palette.accent} strokeWidth="1.7" strokeLinecap="round" />
            <line
              x1="152"
              y1="50"
              x2="152"
              y2="39"
              stroke="rgba(255,224,185,0.75)"
              strokeWidth="1.1"
              strokeLinecap="round"
              className="kuro-prep-clock-hand"
            />
            <rect x="108" y="92" width="24" height="30" rx={isPixel ? 0 : isClay ? 7 : 4} fill="#28201B" stroke={paperLine} strokeWidth={paperStrokeW} />
            <circle cx="120" cy="84" r="6" fill="rgba(255,198,138,0.38)" className="kuro-prep-lamp-glow" />

            {/* Center landmark: Broadcast glass window, ON AIR badge, pendant & acoustic ribs */}
            <path d="M214 122 V48 Q300 18 386 48 V122 Z" fill="rgba(255,255,255,0.03)" stroke={isPaper ? "rgba(255,248,236,0.18)" : "none"} strokeWidth="0.8" />
            <rect
              x="222"
              y="26"
              width="156"
              height="74"
              rx={isPixel ? 0 : isClay ? 10 : 6}
              fill={isNoirPixelContrast ? "#25304A" : "#121722"}
              stroke={isPixel ? PIXEL_INK : "rgba(255,255,255,0.2)"}
              strokeWidth={isPixel ? 2 : 1.5}
            />
            <line x1="300" y1="26" x2="300" y2="100" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
            {renderPaperFold(300, 26, 100, 0.35)}
            <rect x="272" y="72" width="56" height="22" rx={isPixel ? 0 : 3} fill="rgba(56,232,255,0.18)" stroke="rgba(56,232,255,0.42)" />
            <rect x="276" y="34" width="48" height="14" rx={isPixel ? 0 : 4} fill="#1B1325" stroke="#FF7A4D" strokeWidth="1" />
            <rect x="284" y="39" width="32" height="4" rx={isPixel ? 0 : 2} fill="#FF7A4D" />
            {animateWarmup ? (
              <g>
                <rect x="224" y="28" width="74" height="70" rx="4" fill="#1C1613" opacity="0.72" className="kuro-prep-blinds-left" />
                <rect x="302" y="28" width="74" height="70" rx="4" fill="#1C1613" opacity="0.72" className="kuro-prep-blinds-right" />
              </g>
            ) : null}
            <line x1="300" y1="0" x2="300" y2="20" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
            <path d="M286 20H314L308 28H292L286 20Z" fill="#FF7A4D" stroke={paperLine} strokeWidth={paperStrokeW} />

            {/* Right zone: bookshelf + plant + acoustic diffuser */}
            <rect x="406" y="42" width="64" height="5" rx={isPixel ? 0 : 2} fill="#3B2E26" stroke={paperLine} strokeWidth={paperStrokeW} />
            <rect x="412" y="24" width="12" height="18" rx={isPixel ? 0 : 1.5} fill="#2B3D5B" stroke={paperLine} strokeWidth={paperStrokeW} />
            <rect x="427" y="27" width="14" height="15" rx={isPixel ? 0 : 1.5} fill="#B45309" stroke={paperLine} strokeWidth={paperStrokeW} />
            <rect x="444" y="25" width="16" height="17" rx={isPixel ? 0 : 1.5} fill="#0F766E" stroke={paperLine} strokeWidth={paperStrokeW} />
            <rect x="498" y="96" width="18" height="26" rx={isPixel ? 0 : isClay ? 6 : 3} fill="#46352C" stroke={paperLine} strokeWidth={paperStrokeW} />
            <path
              d="M507 96C502 82 494 76 490 68C500 70 506 78 507 90C510 76 516 68 525 64C522 76 515 86 507 96Z"
              fill={isRisograph ? RISO_PALETTE.marigold : "#2D6A4F"}
              stroke={paperLine}
              strokeWidth={paperStrokeW}
              className="kuro-prep-plant-sway"
            />
          </>
        ) : backdrop === "classroom" ? (
          <>
            {/* Pennant banner + pinboard */}
            <path d="M90 12 Q300 32 510 12" fill="none" stroke="rgba(187,247,208,0.28)" strokeWidth="1.2" />
            {[120, 152, 448, 480].map((px, i) => (
              <polygon
                key={px}
                points={`${px - 7},16 ${px + 7},16 ${px},28`}
                fill={i % 2 === 0 ? "#F59E0B" : "#38BDF8"}
                opacity="0.72"
              />
            ))}
            <rect x="24" y="28" width="96" height="62" rx={isPixel ? 0 : 4} fill="#24332C" stroke={isPixel ? PIXEL_INK : "rgba(187,247,208,0.22)"} />
            <rect x="34" y="38" width="24" height="18" rx={isPixel ? 0 : 2} fill="#FDE68A" opacity="0.64" />
            <rect x="64" y="40" width="28" height="14" rx={isPixel ? 0 : 2} fill="#93C5FD" opacity="0.54" />
            <rect x="36" y="62" width="32" height="18" rx={isPixel ? 0 : 2} fill="#FCA5A5" opacity="0.48" />
            <rect x="128" y="68" width="28" height="54" rx={isPixel ? 0 : 3} fill="#24352E" stroke="rgba(255,255,255,0.08)" />

            {/* Center chalkboard */}
            <rect
              x="166"
              y="22"
              width="268"
              height="86"
              rx={isPixel ? 0 : isClay ? 10 : 4}
              fill="#17342A"
              stroke={isPixel ? PIXEL_INK : "#5C4433"}
              strokeWidth={isPixel ? 3 : 4}
            />
            {renderPaperFold(300, 22, 108, 0.38)}
            <path
              d="M186 72 C222 38, 258 88, 300 54 C342 26, 378 82, 414 48"
              fill="none"
              stroke="rgba(236, 253, 245, 0.45)"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="kuro-prep-chalk-draw"
            />
            <line x1="184" y1="90" x2="416" y2="90" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
            {animateWarmup ? (
              <rect x="184" y="84" width="26" height="6" rx="1.5" fill="#A78B71" stroke="#FDE68A" strokeWidth="0.6" className="kuro-prep-chalk-eraser" />
            ) : null}
            <rect x="274" y="8" width="52" height="4" rx={isPixel ? 0 : 2} fill="rgba(220,252,231,0.45)" />

            {/* Right study window + globe */}
            <rect x="454" y="24" width="92" height="72" rx={isPixel ? 0 : 4} fill="#182C32" stroke={isPixel ? PIXEL_INK : "rgba(255,255,255,0.2)"} strokeWidth={isPixel ? 2 : 1.5} />
            {animateWarmup ? (
              <polygon points="460,28 540,28 520,92 456,92" fill="rgba(220,252,231,0.12)" className="kuro-prep-sunbeam" />
            ) : null}
            <line x1="500" y1="24" x2="500" y2="96" stroke="rgba(255,255,255,0.14)" strokeWidth="1.4" />
            <line x1="454" y1="60" x2="546" y2="60" stroke="rgba(255,255,255,0.14)" strokeWidth="1.4" />
            <circle cx="468" cy="112" r="11" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1" />
            <path d="M456 124H480" stroke="#785A42" strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : backdrop === "forest" ? (
          <>
            <path
              d="M0 118 L75 74 L152 106 L232 62 L300 92 L374 58 L462 104 L540 70 L600 108 L600 148 L0 148 Z"
              fill="#112A24"
              stroke={paperLine}
              strokeWidth={paperStrokeW}
            />
            {isClay ? (
              <>
                <circle cx="48" cy="96" r="24" fill="#183D33" />
                <circle cx="94" cy="108" r="22" fill="#215245" />
                <circle cx="432" cy="114" r="18" fill="#1D4B3F" />
                <circle cx="574" cy="104" r="22" fill="#183D33" />
              </>
            ) : (
              <>
                <path d="M22 146 L48 48 L74 146 Z" fill="#183D33" stroke={paperLine} strokeWidth={paperStrokeW} className="kuro-prep-pine-sway" />
                <path d="M68 146 L94 64 L120 146 Z" fill="#215245" stroke={paperLine} strokeWidth={paperStrokeW} className="kuro-prep-pine-sway" style={{ animationDelay: "380ms" }} />
                <path d="M126 146 L144 82 L162 146 Z" fill="#183D33" className="kuro-prep-pine-sway" style={{ animationDelay: "740ms" }} />
              </>
            )}
            <ellipse cx="76" cy="145" rx="34" ry="12" fill="#1D322E" />
            {/* Forest moon/clearing + hanging trail lantern */}
            <circle cx="300" cy="48" r="22" fill={isRisograph ? RISO_PALETTE.coral : "#FDE68A"} opacity={isRisograph ? "0.42" : "0.22"} />
            <ellipse cx="300" cy="84" rx="68" ry="52" fill="rgba(253, 224, 142, 0.14)" className="kuro-prep-lamp-glow" />
            <line x1="300" y1="0" x2="300" y2="34" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            <rect x="291" y="34" width="18" height="22" rx={isPixel ? 0 : 4} fill="rgba(253, 224, 142, 0.78)" stroke="#92400E" strokeWidth="1.4" />
            {animateWarmup ? (
              <g>
                <circle cx="215" cy="72" r="1.8" fill="#FDE68A" className="kuro-prep-firefly" />
                <circle cx="268" cy="54" r="1.5" fill="#7CE3B0" className="kuro-prep-firefly" style={{ animationDelay: "420ms" }} />
                <circle cx="348" cy="64" r="1.8" fill="#FDE68A" className="kuro-prep-firefly" style={{ animationDelay: "860ms" }} />
                <circle cx="395" cy="88" r="1.4" fill="#99F6E4" className="kuro-prep-firefly" style={{ animationDelay: "1200ms" }} />
              </g>
            ) : null}
            <path d="M412 146 L432 76 L452 146 Z" fill="#1D4B3F" className="kuro-prep-pine-sway" style={{ animationDelay: "260ms" }} />
            <path d="M466 146 L526 52 L590 64 L590 146 Z" fill="#231F1D" stroke="rgba(253,224,142,0.16)" />
            <rect x="514" y="88" width="28" height="24" rx={isPixel ? 0 : 2} fill="rgba(251, 191, 36, 0.55)" />
            <path d="M550 146 L574 58 L598 146 Z" fill="#183D33" className="kuro-prep-pine-sway" style={{ animationDelay: "620ms" }} />
          </>
        ) : backdrop === "noir-lounge" ? (
          <>
            <g opacity={isNoirPixelContrast ? "0.45" : "0.28"} className="kuro-prep-noir-blinds">
              <polygon points="18,16 148,16 178,136 48,136" fill={isNoirPixelContrast ? "rgba(226, 232, 240, 0.32)" : "rgba(253, 224, 178, 0.18)"} />
              <line x1="20" y1="30" x2="152" y2="30" stroke="#090B10" strokeWidth="5" />
              <line x1="26" y1="48" x2="158" y2="48" stroke="#090B10" strokeWidth="5" />
              <line x1="32" y1="66" x2="164" y2="66" stroke="#090B10" strokeWidth="5" />
              <line x1="38" y1="84" x2="170" y2="84" stroke="#090B10" strokeWidth="5" />
            </g>
            <rect x="176" y="42" width="38" height="48" rx={isPixel ? 0 : 2} fill="#1B1E29" stroke="rgba(245,190,88,0.28)" />
            <path
              d="M248 148 V74 A52 52 0 0 1 352 74 V148 Z"
              fill={isNoirPixelContrast ? "#5A647E" : "#191D2A"}
              stroke="rgba(245, 190, 88, 0.34)"
              strokeWidth="1.5"
            />
            <path d="M268 148 C268 62, 300 44, 300 44" fill="none" stroke="#F5BE58" strokeWidth="1.8" opacity="0.74" />
            <ellipse cx="300" cy="48" rx="14" ry="5" fill="#F5BE58" opacity="0.78" className="kuro-prep-lamp-glow" />
            <rect x="424" y="26" width="132" height="78" rx={isPixel ? 0 : 4} fill="#0B101C" stroke="rgba(255,255,255,0.18)" strokeWidth="1.4" />
            <rect x="444" y="62" width="16" height="42" fill="#1E293B" />
            <rect x="466" y="48" width="22" height="56" fill="#273248" />
            <rect x="494" y="56" width="18" height="48" fill="#1E293B" />
            <rect x="518" y="42" width="20" height="62" fill="#273248" />
            <rect x="452" y="72" width="3" height="3" fill="#F5BE58" className="kuro-prep-city-twinkle" />
            <rect x="472" y="64" width="3" height="3" fill="#F5BE58" className="kuro-prep-city-twinkle" style={{ animationDelay: "550ms" }} />
            <rect x="524" y="54" width="3" height="3" fill="#38E8FF" className="kuro-prep-city-twinkle" style={{ animationDelay: "980ms" }} />
          </>
        ) : (
          <>
            {/* "observatory" night dome & celestial starfield */}
            <circle cx="54" cy="30" r="1.4" fill="#E0F2FE" className="kuro-prep-star-twinkle" />
            <circle cx="118" cy="22" r="1.1" fill="#BAE6FD" className="kuro-prep-star-twinkle" style={{ animationDelay: "300ms" }} />
            <circle cx="178" cy="42" r="1.5" fill="#FDE68A" className="kuro-prep-star-twinkle" style={{ animationDelay: "600ms" }} />
            <circle cx="426" cy="26" r="1.4" fill="#BAE6FD" className="kuro-prep-star-twinkle" style={{ animationDelay: "900ms" }} />
            <circle cx="496" cy="44" r="1.6" fill="#FDE68A" className="kuro-prep-star-twinkle" style={{ animationDelay: "1200ms" }} />
            <circle cx="556" cy="24" r="1.2" fill="#E0F2FE" className="kuro-prep-star-twinkle" style={{ animationDelay: "450ms" }} />
            <path d="M18 146 C34 52 96 14 190 8" fill="none" stroke="rgba(186,230,253,0.18)" strokeWidth="1.6" />
            <rect x="78" y="48" width="84" height="54" rx={isPixel ? 0 : 4} fill="#101B33" stroke="rgba(56,232,255,0.3)" />
            <path d="M90 82 L110 66 L132 76 L150 60" fill="none" stroke="#38E8FF" strokeWidth="1.2" opacity="0.65" />
            <circle cx="300" cy="78" r="64" fill="#091022" stroke="rgba(125,211,252,0.3)" strokeWidth="2" />
            <g className="kuro-prep-planet-drift">
              <circle cx="300" cy="68" r="15" fill={isRisograph ? RISO_PALETTE.coral : "#38BDF8"} opacity={isRisograph ? "0.65" : "0.38"} />
              <ellipse cx="300" cy="68" rx="28" ry="7" transform="rotate(-14 300 68)" fill="none" stroke="rgba(253,230,138,0.62)" strokeWidth="1.8" />
            </g>
            <path d="M218 52 C264 26, 336 26, 382 52" fill="none" stroke="rgba(224,242,254,0.34)" strokeWidth="1.1" strokeDasharray="3 4" />
            {animateWarmup ? (
              <g>
                <rect x="236" y="14" width="64" height="128" rx="2" fill="#0D1528" opacity="0.72" className="kuro-prep-dome-shutter-left" />
                <rect x="300" y="14" width="64" height="128" rx="2" fill="#0D1528" opacity="0.72" className="kuro-prep-dome-shutter-right" />
              </g>
            ) : null}
            <path d="M472 146 L496 92 L512 146" fill="none" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M454 74 L538 96 L532 108 L448 86 Z" fill="#1E293B" stroke="rgba(125,211,252,0.32)" strokeWidth="1.2" />
            <circle cx="436" cy="112" r="12" fill="#0F172A" stroke="rgba(253,230,138,0.45)" strokeWidth="1.2" />
          </>
        )}
      </g>

      {/* Noir + Pixel Art backlit fog-silver contrast rim behind hosts */}
      {isNoirPixelContrast && (
        <g pointerEvents="none">
          <rect x="0" y="84" width={STUDIO_ROOM_WIDTH} height="48" fill="#94A3B8" opacity="0.34" />
          <rect x="0" y="96" width={STUDIO_ROOM_WIDTH} height="22" fill="#CBD5E1" opacity="0.38" />
          <rect x="0" y="102" width={STUDIO_ROOM_WIDTH} height="4" fill="#E2E8F0" opacity="0.48" />
        </g>
      )}

      {/* Art-style material textures without geometric tile overlays */}
      {isRisograph && (
        <>
          <line x1="0" y1={STUDIO_ROOM_HORIZON_Y + 1.5} x2={STUDIO_ROOM_WIDTH} y2={STUDIO_ROOM_HORIZON_Y + 1.5} stroke={palette.accent} strokeWidth="0.9" opacity="0.36" />
          <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#riso-paper-${effectiveDefsUid})`} opacity="0.85" />
        </>
      )}

      {isPaper && (
        <g pointerEvents="none">
          {!reducedMotion && (
            <rect
              x="0"
              y="0"
              width={STUDIO_ROOM_WIDTH}
              height={STUDIO_ROOM_HEIGHT}
              fill="#FFFFFF"
              filter={`url(#paper-organic-crinkle-${effectiveDefsUid})`}
              style={{ mixBlendMode: "overlay" }}
            />
          )}
          <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#paper-grain-${effectiveDefsUid})`} />
        </g>
      )}

      {isClay && (
        <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#clay-grain-${effectiveDefsUid})`} opacity="0.85" />
      )}

      {/* Continuous desk floor & rail */}
      <rect
        x="0"
        y={STUDIO_ROOM_DESK_Y}
        width={STUDIO_ROOM_WIDTH}
        height={STUDIO_ROOM_HEIGHT - STUDIO_ROOM_DESK_Y}
        fill={isNoirPixelContrast ? "#2D3240" : palette.deskFill}
      />
      <rect x="0" y={STUDIO_ROOM_DESK_Y} width={STUDIO_ROOM_WIDTH} height="3" fill={palette.deskRail} />
    </>
  );

  if (embedded) {
    return (
      <svg
        x={embeddedBox?.x ?? 0}
        y={embeddedBox?.y ?? 0}
        width={embeddedBox?.width ?? STUDIO_ROOM_WIDTH}
        height={embeddedBox?.height ?? STUDIO_ROOM_HEIGHT}
        viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`}
        preserveAspectRatio="xMidYMid slice"
        shapeRendering={isPixel ? "crispEdges" : undefined}
        aria-hidden="true"
      >
        {sceneContent}
      </svg>
    );
  }

  return (
    <>
      {!defsUid ? (
        <StageArtStyleDefsRoot
          uid={effectiveDefsUid}
          artStyle={artStyle}
          isNoir={isNoirCast}
          reducedMotion={reducedMotion}
        />
      ) : null}
      <svg
        aria-hidden="true"
        data-room-backdrop={backdrop}
        data-room-width={STUDIO_ROOM_WIDTH}
        data-room-height={STUDIO_ROOM_HEIGHT}
        data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
        data-room-landmark={landmarkMeta.centerLandmark}
        data-animate-warmup={animateWarmup ? "true" : "false"}
        data-art-style={artStyle}
        viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`}
        preserveAspectRatio="xMidYMid slice"
        shapeRendering={isPixel ? "crispEdges" : undefined}
        className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      >
        {sceneContent}
      </svg>
    </>
  );
}
