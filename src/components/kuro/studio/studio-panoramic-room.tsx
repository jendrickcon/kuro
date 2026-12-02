"use client";

import { useId } from "react";
import {
  STUDIO_BACKDROP_LANDMARKS,
  STUDIO_ROOM_DESK_Y,
  STUDIO_ROOM_HEIGHT,
  STUDIO_ROOM_HORIZON_Y,
  STUDIO_ROOM_WIDTH,
  type StudioRoomCrop,
} from "@/lib/experience/studio-room";
import type { StudioArtStyle, StudioBackdrop } from "@/lib/experience/studio-style";

interface RoomPalette {
  wallTop: string;
  wallBottom: string;
  trim: string;
  deskFill: string;
  deskRail: string;
  keyWash: string;
  accent: string;
}

const BACKDROP_PALETTES: Readonly<Record<StudioBackdrop, RoomPalette>> = {
  "classic-studio": {
    wallTop: "#1E1917",
    wallBottom: "#14100E",
    trim: "rgba(255, 224, 185, 0.14)",
    deskFill: "#1F1916",
    deskRail: "#3A2D26",
    keyWash: "rgba(255, 198, 138, 0.16)",
    accent: "#FF7A4D",
  },
  classroom: {
    wallTop: "#13231D",
    wallBottom: "#0E1814",
    trim: "rgba(187, 247, 208, 0.14)",
    deskFill: "#1A221E",
    deskRail: "#33473C",
    keyWash: "rgba(220, 252, 231, 0.12)",
    accent: "#7CE3B0",
  },
  forest: {
    wallTop: "#0F221E",
    wallBottom: "#0A1714",
    trim: "rgba(153, 246, 228, 0.14)",
    deskFill: "#12211D",
    deskRail: "#25443B",
    keyWash: "rgba(253, 224, 142, 0.16)",
    accent: "#F5BE58",
  },
  "noir-lounge": {
    wallTop: "#11131B",
    wallBottom: "#090B10",
    trim: "rgba(245, 190, 88, 0.15)",
    deskFill: "#151720",
    deskRail: "#2E3142",
    keyWash: "rgba(245, 190, 88, 0.15)",
    accent: "#F5BE58",
  },
  observatory: {
    wallTop: "#0D1528",
    wallBottom: "#080D1B",
    trim: "rgba(125, 211, 252, 0.16)",
    deskFill: "#121B2E",
    deskRail: "#263A5E",
    keyWash: "rgba(56, 232, 255, 0.14)",
    accent: "#38E8FF",
  },
};

export interface StudioPanoramicRoomProps {
  backdrop: StudioBackdrop;
  artStyle: StudioArtStyle;
  crop: StudioRoomCrop;
  animateWarmup?: boolean;
  className?: string;
}

/**
 * Shared 600x180 procedural studio room SVG per backdrop (`WP-012.8 Slice 2.5B + Slice 4`).
 * Stacked camera feeds pass distinct `viewBox` crops into this same room so seats share
 * lighting temperature, architectural horizon, desk rail, and a recognizable center landmark.
 * During Studio Warm-Up (`animateWarmup`), adds subtle backdrop-specific SVG preparation motion.
 */
export function StudioPanoramicRoom({
  backdrop,
  artStyle,
  crop,
  animateWarmup = false,
  className = "",
}: StudioPanoramicRoomProps) {
  const uid = useId().replace(/:/g, "");
  const palette = BACKDROP_PALETTES[backdrop];
  const landmarkMeta = STUDIO_BACKDROP_LANDMARKS[backdrop];
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";

  const keyLightCx =
    crop.keyLightSide === "left" ? 130 : crop.keyLightSide === "right" ? 470 : 300;
  const slatXs = [26, 46, 66, 86, 106, 488, 508, 528, 548, 568];

  return (
    <svg
      aria-hidden="true"
      data-room-backdrop={backdrop}
      data-room-width={STUDIO_ROOM_WIDTH}
      data-room-height={STUDIO_ROOM_HEIGHT}
      data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
      data-room-landmark={landmarkMeta.centerLandmark}
      data-animate-warmup={animateWarmup ? "true" : "false"}
      viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`}
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    >
      <defs>
        <linearGradient id={`wall-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.wallTop} />
          <stop offset="100%" stopColor={palette.wallBottom} />
        </linearGradient>
        <radialGradient id={`center-glow-${uid}`} cx="0.5" cy="0.34" r="0.48">
          <stop offset="0%" stopColor={palette.keyWash} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <radialGradient
          id={`seat-key-${uid}`}
          cx={keyLightCx / STUDIO_ROOM_WIDTH}
          cy="0.22"
          r="0.38"
        >
          <stop offset="0%" stopColor={palette.keyWash} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        {isPaper ? (
          <filter id={`paper-${uid}`} x="-4%" y="-4%" width="108%" height="112%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="1.4" floodColor="rgba(0,0,0,0.45)" />
          </filter>
        ) : null}
      </defs>

      {/* Base room wall spanning complete 600x180 coordinate plane */}
      <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#wall-${uid})`} />
      <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#center-glow-${uid})`} />
      <rect x="0" y="0" width={STUDIO_ROOM_WIDTH} height={STUDIO_ROOM_HEIGHT} fill={`url(#seat-key-${uid})`} />

      {/* Continuous shared wall wainscot / horizon rule across full room */}
      <line
        x1="0"
        y1={STUDIO_ROOM_HORIZON_Y}
        x2={STUDIO_ROOM_WIDTH}
        y2={STUDIO_ROOM_HORIZON_Y}
        stroke={palette.trim}
        strokeWidth="1.2"
      />
      <rect
        x="0"
        y={STUDIO_ROOM_HORIZON_Y}
        width={STUDIO_ROOM_WIDTH}
        height={STUDIO_ROOM_DESK_Y - STUDIO_ROOM_HORIZON_Y}
        fill="rgba(0,0,0,0.22)"
      />

      {/* Backdrop-specific continuous left / center-landmark / right zones */}
      <g filter={isPaper ? `url(#paper-${uid})` : undefined}>
        {backdrop === "classic-studio" ? (
          <>
            {/* Left & Right matching acoustic slats */}
            {slatXs.map((sx) => (
              <rect
                key={sx}
                x={sx}
                y="24"
                width="8"
                height="86"
                rx="2"
                fill="#29211D"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="0.7"
              />
            ))}
            {/* Left zone: studio wall clock + warm practical lamp */}
            <circle cx="152" cy="50" r="15" fill="#211A16" stroke="rgba(255,224,185,0.28)" strokeWidth="1.5" />
            <path d="M152 41V50L158 53" stroke="#FF7A4D" strokeWidth="1.5" strokeLinecap="round" />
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
            <rect x="108" y="92" width="24" height="30" rx="4" fill="#28201B" stroke="rgba(255,255,255,0.08)" />
            <circle cx="120" cy="84" r="6" fill="rgba(255,198,138,0.34)" className="kuro-prep-lamp-glow" />

            {/* Center landmark: Wide broadcast studio glass window + suspended pendant + monitor glow */}
            <rect
              x="222"
              y="26"
              width="156"
              height="74"
              rx="6"
              fill="#121722"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1.5"
            />
            <line x1="300" y1="26" x2="300" y2="100" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
            <rect x="272" y="72" width="56" height="22" rx="3" fill="rgba(56,232,255,0.18)" stroke="rgba(56,232,255,0.38)" />
            {animateWarmup ? (
              <g>
                <rect
                  x="224"
                  y="28"
                  width="74"
                  height="70"
                  rx="4"
                  fill="#1C1613"
                  opacity="0.72"
                  className="kuro-prep-blinds-left"
                />
                <rect
                  x="302"
                  y="28"
                  width="74"
                  height="70"
                  rx="4"
                  fill="#1C1613"
                  opacity="0.72"
                  className="kuro-prep-blinds-right"
                />
              </g>
            ) : null}
            <line x1="300" y1="0" x2="300" y2="20" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
            <path d="M286 20H314L308 28H292L286 20Z" fill="#FF7A4D" />

            {/* Right zone: record/study shelf + plant */}
            <rect x="406" y="42" width="64" height="5" rx="2" fill="#3B2E26" />
            <rect x="412" y="24" width="12" height="18" rx="1.5" fill="#2B3D5B" />
            <rect x="427" y="27" width="14" height="15" rx="1.5" fill="#B45309" />
            <rect x="444" y="25" width="16" height="17" rx="1.5" fill="#0F766E" />
            <rect x="498" y="96" width="18" height="26" rx="3" fill="#46352C" />
            <path
              d="M507 96C502 82 494 76 490 68C500 70 506 78 507 90C510 76 516 68 525 64C522 76 515 86 507 96Z"
              fill="#2D6A4F"
              className="kuro-prep-plant-sway"
            />
          </>
        ) : backdrop === "classroom" ? (
          <>
            {/* Left zone: bookshelf & pinboard */}
            <rect x="24" y="28" width="96" height="62" rx="4" fill="#24332C" stroke="rgba(187,247,208,0.2)" />
            <rect x="34" y="38" width="24" height="18" rx="2" fill="#FDE68A" opacity="0.6" />
            <rect x="64" y="40" width="28" height="14" rx="2" fill="#93C5FD" opacity="0.5" />
            <rect x="36" y="62" width="32" height="18" rx="2" fill="#FCA5A5" opacity="0.45" />
            <rect x="128" y="68" width="28" height="54" rx="3" fill="#24352E" stroke="rgba(255,255,255,0.08)" />

            {/* Center landmark: ONE continuous slate chalkboard + continuous chalk wave */}
            <rect
              x="166"
              y="22"
              width="268"
              height="86"
              rx="4"
              fill="#17342A"
              stroke="#5C4433"
              strokeWidth="4"
            />
            <path
              d="M186 72 C222 38, 258 88, 300 54 C342 26, 378 82, 414 48"
              fill="none"
              stroke="rgba(236, 253, 245, 0.42)"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="kuro-prep-chalk-draw"
            />
            <line x1="184" y1="90" x2="416" y2="90" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
            {animateWarmup ? (
              <rect
                x="184"
                y="84"
                width="26"
                height="6"
                rx="1.5"
                fill="#A78B71"
                stroke="#FDE68A"
                strokeWidth="0.6"
                className="kuro-prep-chalk-eraser"
              />
            ) : null}
            <rect x="274" y="8" width="52" height="4" rx="2" fill="rgba(220,252,231,0.45)" />

            {/* Right zone: study window + globe */}
            <rect x="454" y="24" width="92" height="72" rx="4" fill="#182C32" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
            {animateWarmup ? (
              <polygon
                points="460,28 540,28 520,92 456,92"
                fill="rgba(220,252,231,0.12)"
                className="kuro-prep-sunbeam"
              />
            ) : null}
            <line x1="500" y1="24" x2="500" y2="96" stroke="rgba(255,255,255,0.14)" strokeWidth="1.4" />
            <line x1="454" y1="60" x2="546" y2="60" stroke="rgba(255,255,255,0.14)" strokeWidth="1.4" />
            <circle cx="468" cy="112" r="11" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1" />
            <path d="M456 124H480" stroke="#785A42" strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : backdrop === "forest" ? (
          <>
            {/* Continuous distant mountain ridge spanning entire room */}
            <path
              d="M0 118 L75 74 L152 106 L232 62 L300 92 L374 58 L462 104 L540 70 L600 108 L600 148 L0 148 Z"
              fill="#112A24"
            />
            {/* Left pines + rocks */}
            <path d="M22 146 L48 48 L74 146 Z" fill="#183D33" className="kuro-prep-pine-sway" />
            <path
              d="M68 146 L94 64 L120 146 Z"
              fill="#215245"
              className="kuro-prep-pine-sway"
              style={{ animationDelay: "380ms" }}
            />
            <path
              d="M126 146 L144 82 L162 146 Z"
              fill="#183D33"
              className="kuro-prep-pine-sway"
              style={{ animationDelay: "740ms" }}
            />
            <ellipse cx="76" cy="145" rx="34" ry="12" fill="#1D322E" />

            {/* Center landmark: sunlit forest clearing + hanging lantern */}
            <ellipse cx="300" cy="84" rx="68" ry="52" fill="rgba(253, 224, 142, 0.14)" className="kuro-prep-lamp-glow" />
            <line x1="300" y1="0" x2="300" y2="34" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            <rect x="291" y="34" width="18" height="22" rx="4" fill="rgba(253, 224, 142, 0.78)" stroke="#92400E" strokeWidth="1.4" />
            {animateWarmup ? (
              <g>
                <circle cx="215" cy="72" r="1.8" fill="#FDE68A" className="kuro-prep-firefly" />
                <circle cx="268" cy="54" r="1.5" fill="#7CE3B0" className="kuro-prep-firefly" style={{ animationDelay: "420ms" }} />
                <circle cx="348" cy="64" r="1.8" fill="#FDE68A" className="kuro-prep-firefly" style={{ animationDelay: "860ms" }} />
                <circle cx="395" cy="88" r="1.4" fill="#99F6E4" className="kuro-prep-firefly" style={{ animationDelay: "1200ms" }} />
              </g>
            ) : null}

            {/* Right zone: cabin-edge silhouette + pines */}
            <path d="M412 146 L432 76 L452 146 Z" fill="#1D4B3F" className="kuro-prep-pine-sway" style={{ animationDelay: "260ms" }} />
            <path d="M466 146 L526 52 L590 64 L590 146 Z" fill="#231F1D" stroke="rgba(253,224,142,0.16)" />
            <rect x="514" y="88" width="28" height="24" rx="2" fill="rgba(251, 191, 36, 0.55)" />
            <path d="M550 146 L574 58 L598 146 Z" fill="#183D33" className="kuro-prep-pine-sway" style={{ animationDelay: "620ms" }} />
          </>
        ) : backdrop === "noir-lounge" ? (
          <>
            {/* Left zone: Venetian-blind warm shafts + framed detail */}
            <g opacity="0.28" className="kuro-prep-noir-blinds">
              <polygon points="18,16 148,16 178,136 48,136" fill="rgba(253, 224, 178, 0.18)" />
              <line x1="20" y1="30" x2="152" y2="30" stroke="#090B10" strokeWidth="5" />
              <line x1="26" y1="48" x2="158" y2="48" stroke="#090B10" strokeWidth="5" />
              <line x1="32" y1="66" x2="164" y2="66" stroke="#090B10" strokeWidth="5" />
              <line x1="38" y1="84" x2="170" y2="84" stroke="#090B10" strokeWidth="5" />
            </g>
            <rect x="176" y="42" width="38" height="48" rx="2" fill="#1B1E29" stroke="rgba(245,190,88,0.22)" />

            {/* Center landmark: glowing arched lounge alcove + brass arch lamp */}
            <path
              d="M248 148 V74 A52 52 0 0 1 352 74 V148 Z"
              fill="#191D2A"
              stroke="rgba(245, 190, 88, 0.28)"
              strokeWidth="1.5"
            />
            <path d="M268 148 C268 62, 300 44, 300 44" fill="none" stroke="#F5BE58" strokeWidth="1.8" opacity="0.7" />
            <ellipse cx="300" cy="48" rx="14" ry="5" fill="#F5BE58" opacity="0.75" className="kuro-prep-lamp-glow" />

            {/* Right zone: evening city window + shelf */}
            <rect x="424" y="26" width="132" height="78" rx="4" fill="#0B101C" stroke="rgba(255,255,255,0.16)" strokeWidth="1.4" />
            <rect x="444" y="62" width="16" height="42" fill="#1E293B" />
            <rect x="466" y="48" width="22" height="56" fill="#273248" />
            <rect x="494" y="56" width="18" height="48" fill="#1E293B" />
            <rect x="518" y="42" width="20" height="62" fill="#273248" />
            <rect x="452" y="72" width="3" height="3" fill="#F5BE58" className="kuro-prep-city-twinkle" />
            <rect x="472" y="64" width="3" height="3" fill="#F5BE58" className="kuro-prep-city-twinkle" style={{ animationDelay: "550ms" }} />
            <rect x="524" y="54" width="3" height="3" fill="#38E8FF" className="kuro-prep-city-twinkle" style={{ animationDelay: "980ms" }} />
          </>
        ) : (
          /* OBSERVATORY */
          <>
            {/* Night stars spanning entire 600px vault */}
            <circle cx="54" cy="30" r="1.4" fill="#E0F2FE" className="kuro-prep-star-twinkle" />
            <circle cx="118" cy="22" r="1.1" fill="#BAE6FD" className="kuro-prep-star-twinkle" style={{ animationDelay: "300ms" }} />
            <circle cx="178" cy="42" r="1.5" fill="#FDE68A" className="kuro-prep-star-twinkle" style={{ animationDelay: "600ms" }} />
            <circle cx="426" cy="26" r="1.4" fill="#BAE6FD" className="kuro-prep-star-twinkle" style={{ animationDelay: "900ms" }} />
            <circle cx="496" cy="44" r="1.6" fill="#FDE68A" className="kuro-prep-star-twinkle" style={{ animationDelay: "1200ms" }} />
            <circle cx="556" cy="24" r="1.2" fill="#E0F2FE" className="kuro-prep-star-twinkle" style={{ animationDelay: "450ms" }} />

            {/* Left zone: dome ribs + star-chart board */}
            <path d="M18 146 C34 52 96 14 190 8" fill="none" stroke="rgba(186,230,253,0.16)" strokeWidth="1.6" />
            <rect x="78" y="48" width="84" height="54" rx="4" fill="#101B33" stroke="rgba(56,232,255,0.28)" />
            <path d="M90 82 L110 66 L132 76 L150 60" fill="none" stroke="#38E8FF" strokeWidth="1.2" opacity="0.65" />

            {/* Center landmark: large circular dome window + ringed planet + constellation arc */}
            <circle cx="300" cy="78" r="64" fill="#091022" stroke="rgba(125,211,252,0.28)" strokeWidth="2" />
            <g className="kuro-prep-planet-drift">
              <circle cx="300" cy="68" r="15" fill="#38BDF8" opacity="0.34" />
              <ellipse
                cx="300"
                cy="68"
                rx="28"
                ry="7"
                transform="rotate(-14 300 68)"
                fill="none"
                stroke="rgba(253,230,138,0.58)"
                strokeWidth="1.8"
              />
            </g>
            <path
              d="M218 52 C264 26, 336 26, 382 52"
              fill="none"
              stroke="rgba(224,242,254,0.34)"
              strokeWidth="1.1"
              strokeDasharray="3 4"
            />
            {animateWarmup ? (
              <g>
                <rect
                  x="236"
                  y="14"
                  width="64"
                  height="128"
                  rx="2"
                  fill="#0D1528"
                  opacity="0.72"
                  className="kuro-prep-dome-shutter-left"
                />
                <rect
                  x="300"
                  y="14"
                  width="64"
                  height="128"
                  rx="2"
                  fill="#0D1528"
                  opacity="0.72"
                  className="kuro-prep-dome-shutter-right"
                />
              </g>
            ) : null}

            {/* Right zone: telescope silhouette + star globe */}
            <path d="M472 146 L496 92 L512 146" fill="none" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M454 74 L538 96 L532 108 L448 86 Z" fill="#1E293B" stroke="rgba(125,211,252,0.32)" strokeWidth="1.2" />
            <circle cx="436" cy="112" r="12" fill="#0F172A" stroke="rgba(253,230,138,0.45)" strokeWidth="1.2" />
          </>
        )}
      </g>

      {/* Risograph unified registration accent line across horizon */}
      {isRisograph ? (
        <line
          x1="0"
          y1={STUDIO_ROOM_HORIZON_Y + 1.5}
          x2={STUDIO_ROOM_WIDTH}
          y2={STUDIO_ROOM_HORIZON_Y + 1.5}
          stroke={palette.accent}
          strokeWidth="0.9"
          opacity="0.32"
        />
      ) : null}

      {/* Continuous shared desk plane & ledge spanning entire 600px room */}
      <rect
        x="0"
        y={STUDIO_ROOM_DESK_Y}
        width={STUDIO_ROOM_WIDTH}
        height={STUDIO_ROOM_HEIGHT - STUDIO_ROOM_DESK_Y}
        fill={palette.deskFill}
      />
      <rect x="0" y={STUDIO_ROOM_DESK_Y} width={STUDIO_ROOM_WIDTH} height="3" fill={palette.deskRail} />
    </svg>
  );
}
