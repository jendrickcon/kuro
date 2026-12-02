"use client";

import { useId } from "react";
import { KURO_MASCOT_PALETTE } from "@/lib/experience/kuro-mascot-identity";
import {
  MASCOT_GRILLE_RULES,
  MASCOT_GRILLE_VENTS,
  MASCOT_VENT_FILL,
  MASCOT_VENT_OPACITY,
} from "@/lib/experience/mascot-grille";

/** Approved Kuro brand mascot palette constants synced with `kuro-mascot-identity.ts` (non-speaking guide; not a Kuromate host). */
export const KURO_MASCOT_EYE_COLOR = "#38E8FF";
export const KURO_MASCOT_HALO_GOLD = KURO_MASCOT_PALETTE.haloGold;
export const KURO_MASCOT_HEADSET_COBALT = KURO_MASCOT_PALETTE.headsetCobalt;
export const KURO_MASCOT_BAND_NAVY = KURO_MASCOT_PALETTE.bandNavy;
export const KURO_MASCOT_CREAM_TRIM = KURO_MASCOT_PALETTE.creamTrim;
export const KURO_MASCOT_CORAL_ACCENT = KURO_MASCOT_PALETTE.coralAccent;

export interface KuroMascotIdentProps {
  mode?: "splash" | "static";
  className?: string;
}

export const KURO_MASCOT_GRILLE_RULES = MASCOT_GRILLE_RULES;

const EQ_BAR_HEIGHTS = [4.5, 8, 11.5, 12, 10.5, 7.5, 4.2] as const;

/**
 * Pure procedural inline SVG + CSS 3D bust of Kuro's studio guide mascot (`WP-012.8 Slice 2.6`):
 * matches `KuroMascot3D` across silhouette, raised metallic bezel, recessed display, luminous
 * eyes and waveform smile, clean outer-frame 3+3+3 capsule grille, cobalt/cream headset with
 * beveled cat-inspired points, 7-bar cyan equalizer + 2 coral controls, U-yoke, and lower
 * floating warm gold broadcast ring.
 */
export function KuroMascotIdent({
  mode = "static",
  className = "",
}: KuroMascotIdentProps) {
  const uid = useId().replace(/:/g, "");
  const ids = {
    ambientWarm: `${uid}-ambient-warm`,
    cyanRim: `${uid}-cyan-rim`,
    ringUnderGlow: `${uid}-ring-underglow`,
    contactShadow: `${uid}-contact-shadow`,
    haloRing: `${uid}-halo-ring`,
    micBody: `${uid}-mic-body`,
    micSheen: `${uid}-mic-sheen`,
    bezelMetal: `${uid}-bezel-metal`,
    displayChamber: `${uid}-display-chamber`,
    displayGlow: `${uid}-display-glow`,
    grilleClip: `${uid}-grille-clip`,
    sweepGrad: `${uid}-sweep-grad`,
    collarGrad: `${uid}-collar-grad`,
    yokeGrad: `${uid}-yoke-grad`,
    bandGrad: `${uid}-band-grad`,
    cupGrad: `${uid}-cup-grad`,
    cushionGrad: `${uid}-cushion-grad`,
  };

  return (
    <div
      data-kuro-slot="kuro-mascot"
      data-mascot-mode={mode}
      className={`kuro-mascot-stage relative select-none ${className}`}
    >
      <svg
        viewBox="0 0 320 290"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-auto w-full overflow-visible"
      >
        <defs>
          <radialGradient id={ids.ambientWarm} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={KURO_MASCOT_HALO_GOLD} stopOpacity="0.22" />
            <stop offset="56%" stopColor={KURO_MASCOT_HALO_GOLD} stopOpacity="0.06" />
            <stop offset="100%" stopColor={KURO_MASCOT_HALO_GOLD} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={ids.cyanRim} cx="50%" cy="44%" r="48%">
            <stop offset="0%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0.24" />
            <stop offset="64%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0.05" />
            <stop offset="100%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={ids.ringUnderGlow} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={KURO_MASCOT_HALO_GOLD} stopOpacity="0.46" />
            <stop offset="52%" stopColor={KURO_MASCOT_PALETTE.haloEmissive} stopOpacity="0.18" />
            <stop offset="100%" stopColor={KURO_MASCOT_HALO_GOLD} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={ids.contactShadow} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#050403" stopOpacity="0.72" />
            <stop offset="60%" stopColor="#050403" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#050403" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={ids.haloRing} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={KURO_MASCOT_PALETTE.haloEmissive} />
            <stop offset="28%" stopColor="#FFE4A1" />
            <stop offset="56%" stopColor={KURO_MASCOT_HALO_GOLD} />
            <stop offset="86%" stopColor="#FFE19C" />
            <stop offset="100%" stopColor={KURO_MASCOT_PALETTE.haloEmissive} />
          </linearGradient>

          <linearGradient id={ids.micBody} x1="16%" y1="6%" x2="86%" y2="94%">
            <stop offset="0%" stopColor="#F2F8FD" />
            <stop offset="28%" stopColor={KURO_MASCOT_PALETTE.silverBody} />
            <stop offset="68%" stopColor="#94ACC6" />
            <stop offset="100%" stopColor="#5C728C" />
          </linearGradient>

          <linearGradient id={ids.micSheen} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="55%" stopColor={KURO_MASCOT_PALETTE.silverBezel} stopOpacity="0.55" />
            <stop offset="100%" stopColor="#465C76" stopOpacity="0.88" />
          </linearGradient>

          <linearGradient id={ids.bezelMetal} x1="14%" y1="4%" x2="86%" y2="96%">
            <stop offset="0%" stopColor="#F4FAFF" />
            <stop offset="46%" stopColor={KURO_MASCOT_PALETTE.silverBezel} />
            <stop offset="100%" stopColor="#6D849E" />
          </linearGradient>

          <radialGradient id={ids.displayChamber} cx="50%" cy="44%" r="58%">
            <stop offset="0%" stopColor="#162338" />
            <stop offset="68%" stopColor={KURO_MASCOT_PALETTE.displayDark} />
            <stop offset="100%" stopColor="#09101C" />
          </radialGradient>

          <radialGradient id={ids.displayGlow} cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0.14" />
            <stop offset="100%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0" />
          </radialGradient>

          <clipPath id={ids.grilleClip}>
            <rect x="104" y="94" width="112" height="88" rx="30" />
          </clipPath>

          <linearGradient id={ids.sweepGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0" />
            <stop offset="50%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0.42" />
            <stop offset="100%" stopColor={KURO_MASCOT_EYE_COLOR} stopOpacity="0" />
          </linearGradient>

          <linearGradient id={ids.collarGrad} x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor={KURO_MASCOT_PALETTE.silverBezel} />
            <stop offset="50%" stopColor="#9AB2CA" />
            <stop offset="100%" stopColor="#586E87" />
          </linearGradient>

          <linearGradient id={ids.yokeGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#BACCDF" />
            <stop offset="52%" stopColor={KURO_MASCOT_PALETTE.slateMetal} />
            <stop offset="100%" stopColor="#46586E" />
          </linearGradient>

          <linearGradient id={ids.bandGrad} x1="18%" y1="0%" x2="82%" y2="100%">
            <stop offset="0%" stopColor="#263B6B" />
            <stop offset="52%" stopColor={KURO_MASCOT_BAND_NAVY} />
            <stop offset="100%" stopColor={KURO_MASCOT_PALETTE.innerEarNavy} />
          </linearGradient>

          <linearGradient id={ids.cupGrad} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#477BF8" />
            <stop offset="48%" stopColor={KURO_MASCOT_HEADSET_COBALT} />
            <stop offset="100%" stopColor="#0E2778" />
          </linearGradient>

          <linearGradient id={ids.cushionGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBF3E4" />
            <stop offset="55%" stopColor={KURO_MASCOT_CREAM_TRIM} />
            <stop offset="100%" stopColor="#CEB792" />
          </linearGradient>
        </defs>

        {/* Ambient hero backdrop halo + floating warm gold ring strictly below yoke/stem */}
        <g data-mascot-part="halo" data-mascot-ring-cy="268" className="kuro-mascot-halo">
          <circle cx="160" cy="134" r="126" fill={`url(#${ids.ambientWarm})`} />
          <circle cx="160" cy="132" r="96" fill={`url(#${ids.cyanRim})`} />
          <ellipse cx="160" cy="281" rx="84" ry="7.5" fill={`url(#${ids.contactShadow})`} />
          <ellipse cx="160" cy="269" rx="96" ry="17" fill={`url(#${ids.ringUnderGlow})`} />

          <g data-mascot-part="gold-ring">
            <ellipse
              cx="160"
              cy="269.5"
              rx="64"
              ry="12"
              stroke={KURO_MASCOT_PALETTE.haloEmissive}
              strokeOpacity="0.65"
              strokeWidth="6.5"
            />
            <ellipse
              cx="160"
              cy="268"
              rx="64"
              ry="12"
              stroke={`url(#${ids.haloRing})`}
              strokeWidth="5.2"
            />
            <ellipse
              cx="160"
              cy="267"
              rx="63.5"
              ry="11.2"
              stroke="#FFF3D4"
              strokeOpacity="0.58"
              strokeWidth="1.2"
            />
          </g>
        </g>

        {/* Metallic U-yoke, sculpted silver-blue microphone capsule, 3+3+3 outer vents, bezel, & lower collar */}
        <g data-mascot-part="mic-grille" className="kuro-mascot-mic">
          {/* U-Yoke + side bosses + lower stem */}
          <g data-mascot-part="yoke">
            <path
              d="M 83 187 V 214 C 83 237, 114 248, 160 248 C 206 248, 237 237, 237 214 V 187"
              stroke={`url(#${ids.yokeGrad})`}
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M 83 187 V 214 C 83 235, 114 246, 160 246 C 206 246, 237 235, 237 214 V 187"
              stroke="#E6F0FA"
              strokeOpacity="0.34"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <rect
              x="77"
              y="181"
              width="13"
              height="12"
              rx="4"
              fill={KURO_MASCOT_PALETTE.silverBezel}
              stroke="#4D627B"
              strokeWidth="1.3"
            />
            <rect
              x="230"
              y="181"
              width="13"
              height="12"
              rx="4"
              fill={KURO_MASCOT_PALETTE.silverBezel}
              stroke="#4D627B"
              strokeWidth="1.3"
            />
            <rect
              x="150"
              y="244"
              width="20"
              height="13.5"
              rx="4.5"
              fill={`url(#${ids.yokeGrad})`}
              stroke="#3C4E63"
              strokeWidth="1.2"
            />
          </g>

          {/* Sculpted broad silver-blue vintage microphone shell */}
          <path
            d="M 88 122 C 88 78, 116 66, 160 66 C 204 66, 232 78, 232 122 V 188 C 232 217, 206 232, 160 232 C 114 232, 88 217, 88 188 Z"
            fill={`url(#${ids.micBody})`}
            stroke={`url(#${ids.micSheen})`}
            strokeWidth="2.8"
          />

          {/* Warm bottom ring bounce glint + crown shoulder speculars (leaving crown vents clear) */}
          <path
            d="M 118 224 C 134 229, 186 229, 202 224"
            stroke={KURO_MASCOT_HALO_GOLD}
            strokeOpacity="0.32"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M 114 76 C 122 72, 132 70, 142 69.5 M 178 69.5 C 188 70, 198 72, 206 76"
            stroke="#FFFFFF"
            strokeOpacity="0.82"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Physical 3+3+3 outer-frame capsule vents (shell sibling, clear of bezel & display) */}
          <g data-mascot-part="physical-grille">
            {MASCOT_GRILLE_VENTS.map((vent) => (
              <rect
                key={vent.key}
                data-mascot-vent={vent.group}
                x={vent.x}
                y={vent.y}
                width={vent.width}
                height={vent.height}
                rx={vent.radius}
                fill={MASCOT_VENT_FILL}
                fillOpacity={MASCOT_VENT_OPACITY}
              />
            ))}
          </g>

          {/* Raised metallic face bezel framing deeply recessed dark digital display */}
          <rect
            data-mascot-part="digital-display-bezel"
            x="98.75"
            y="88.75"
            width="122.5"
            height="98.5"
            rx="35.5"
            fill={`url(#${ids.bezelMetal})`}
            stroke="#4F6580"
            strokeWidth="2"
          />
          <rect
            x="102.5"
            y="92.5"
            width="115"
            height="91"
            rx="31.5"
            fill={`url(#${ids.displayChamber})`}
            stroke="#27394F"
            strokeWidth="1.6"
          />
          <rect x="104" y="94" width="112" height="88" rx="30" fill={`url(#${ids.displayGlow})`} />

          <g clipPath={`url(#${ids.grilleClip})`}>
            {/* Diagonal cyan light sweep active during splash ident beat */}
            <rect
              className="kuro-mascot-sweep"
              x="52"
              y="72"
              width="68"
              height="140"
              transform="skewX(-22)"
              fill={`url(#${ids.sweepGrad})`}
            />
          </g>

          {/* Distinct lower collar + dark status panel + 7 cyan EQ bars + 2 bezeled coral controls */}
          <g data-mascot-part="lower-collar">
            <path
              d="M 93 190 H 227 C 226 216, 203 230, 160 230 C 117 230, 94 216, 93 190 Z"
              fill={`url(#${ids.collarGrad})`}
              stroke="#485C75"
              strokeWidth="1.8"
            />
            <rect x="92" y="186.5" width="136" height="4" rx="2" fill="#141F30" />
            <line
              x1="97"
              y1="191.5"
              x2="223"
              y2="191.5"
              stroke="#EFF7FF"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Recessed dark pill housing 7-bar cyan equalizer */}
            <rect
              data-mascot-part="status-panel"
              x="130"
              y="199"
              width="60"
              height="19"
              rx="9"
              fill={KURO_MASCOT_PALETTE.displayDark}
              stroke="#5A728F"
              strokeWidth="1.5"
            />
            <g data-mascot-part="equalizer">
              {EQ_BAR_HEIGHTS.map((barH, idx) => {
                const x = 140.5 + idx * 6;
                const y = 208.5 - barH / 2;
                return (
                  <rect
                    key={idx}
                    data-mascot-eq-bar={idx}
                    x={x}
                    y={y}
                    width="3"
                    height={barH}
                    rx="1.5"
                    fill={KURO_MASCOT_EYE_COLOR}
                    fillOpacity={0.78 + (idx === 3 ? 0.2 : 0)}
                  />
                );
              })}
            </g>

            {/* Two physical bezeled coral controls matching 3D placement */}
            <g data-mascot-part="coral-controls">
              <circle
                cx="113"
                cy="208.5"
                r="6.2"
                fill={KURO_MASCOT_PALETTE.slateMetal}
                stroke="#35465B"
                strokeWidth="1"
              />
              <circle
                data-mascot-coral-control="left"
                cx="113"
                cy="208.5"
                r="4.5"
                fill={KURO_MASCOT_CORAL_ACCENT}
                stroke={KURO_MASCOT_PALETTE.coralEmissive}
                strokeOpacity="0.55"
                strokeWidth="1"
              />
              <circle cx="111.7" cy="207.1" r="1.35" fill="#FFD6CC" fillOpacity="0.88" />

              <circle
                cx="207"
                cy="208.5"
                r="6.2"
                fill={KURO_MASCOT_PALETTE.slateMetal}
                stroke="#35465B"
                strokeWidth="1"
              />
              <circle
                data-mascot-coral-control="right"
                cx="207"
                cy="208.5"
                r="4.5"
                fill={KURO_MASCOT_CORAL_ACCENT}
                stroke={KURO_MASCOT_PALETTE.coralEmissive}
                strokeOpacity="0.55"
                strokeWidth="1"
              />
              <circle cx="205.7" cy="207.1" r="1.35" fill="#FFD6CC" fillOpacity="0.88" />
            </g>
          </g>
        </g>

        {/* Dimensional cobalt headset wrapping body with subtle beveled cat points and cream ear cushions */}
        <g data-mascot-part="headset" className="kuro-mascot-headset">
          {/* Render cat points behind the primary band stroke so base seams seat flush on top */}
          <g data-mascot-part="cat-points">
            <path
              d="M 88 68 C 86 50, 94 32, 104 31 C 113 32, 118 44, 118 56 Z"
              fill={`url(#${ids.bandGrad})`}
              stroke="#598EF3"
              strokeOpacity="0.48"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M 94 60 C 94 49, 99 39, 105 38 C 110 39, 113 47, 113 54 Z"
              fill={KURO_MASCOT_PALETTE.innerEarNavy}
            />
            <path
              d="M 232 68 C 234 50, 226 32, 216 31 C 207 32, 202 44, 202 56 Z"
              fill={`url(#${ids.bandGrad})`}
              stroke="#598EF3"
              strokeOpacity="0.48"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M 226 60 C 226 49, 221 39, 215 38 C 210 39, 207 47, 207 54 Z"
              fill={KURO_MASCOT_PALETTE.innerEarNavy}
            />
          </g>

          {/* Primary curved dark-navy band hugged closely around mic crown */}
          <path
            d="M 65 132 C 66 68, 103 50, 160 50 C 217 50, 254 68, 255 132"
            stroke={`url(#${ids.bandGrad})`}
            strokeWidth="14.5"
            strokeLinecap="round"
          />
          <path
            d="M 70 127 C 71 69, 106 53, 160 53 C 214 53, 249 69, 250 127"
            stroke="#598EF3"
            strokeOpacity="0.48"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Left cobalt earcup dome + cyan rim + warm cream inner cushion + pivot cap */}
          <g data-mascot-earcup="left">
            <rect
              x="73"
              y="111"
              width="12"
              height="60"
              rx="6"
              fill={`url(#${ids.cushionGrad})`}
              stroke="#A9926E"
              strokeOpacity="0.65"
              strokeWidth="1"
            />
            <rect
              x="47"
              y="104"
              width="31"
              height="74"
              rx="15.5"
              fill={`url(#${ids.cupGrad})`}
              stroke={KURO_MASCOT_EYE_COLOR}
              strokeOpacity="0.84"
              strokeWidth="2.4"
            />
            <path
              d="M 54 120 V 162"
              stroke="#93C5FD"
              strokeOpacity="0.58"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <rect
              x="42"
              y="130"
              width="6.5"
              height="22"
              rx="3.2"
              fill={KURO_MASCOT_PALETTE.slateMetal}
              stroke="#334357"
              strokeWidth="1"
            />
          </g>

          {/* Right cobalt earcup dome + cyan rim + warm cream inner cushion + pivot cap */}
          <g data-mascot-earcup="right">
            <rect
              x="235"
              y="111"
              width="12"
              height="60"
              rx="6"
              fill={`url(#${ids.cushionGrad})`}
              stroke="#A9926E"
              strokeOpacity="0.65"
              strokeWidth="1"
            />
            <rect
              x="242"
              y="104"
              width="31"
              height="74"
              rx="15.5"
              fill={`url(#${ids.cupGrad})`}
              stroke={KURO_MASCOT_EYE_COLOR}
              strokeOpacity="0.84"
              strokeWidth="2.4"
            />
            <path
              d="M 266 120 V 162"
              stroke="#93C5FD"
              strokeOpacity="0.52"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <rect
              x="271.5"
              y="130"
              width="6.5"
              height="22"
              rx="3.2"
              fill={KURO_MASCOT_PALETTE.slateMetal}
              stroke="#334357"
              strokeWidth="1"
            />
          </g>
        </g>

        {/* Face group rotates gently with gaze variables; display keeps clean eyes + smiling waveform */}
        <g data-mascot-part="face" className="kuro-mascot-face">
          <g data-mascot-part="digital-display">
            <g data-mascot-part="eyes" className="kuro-mascot-eyes">
              <g data-mascot-eye="left">
                <ellipse cx="134" cy="130" rx="18" ry="19" fill={KURO_MASCOT_EYE_COLOR} fillOpacity="0.24" />
                <ellipse cx="134" cy="130" rx="13" ry="14" fill={KURO_MASCOT_EYE_COLOR} fillOpacity="0.28" />
                <ellipse cx="134" cy="130" rx="11.2" ry="12.6" fill={KURO_MASCOT_PALETTE.eyeCyanRim} fillOpacity="0.6" />
                <g className="kuro-mascot-iris">
                  <ellipse cx="134" cy="130" rx="10" ry="11.5" fill={KURO_MASCOT_EYE_COLOR} />
                </g>
                <g className="kuro-mascot-pupil">
                  <circle cx="134" cy="131" r="4.4" fill="#0B2B36" fillOpacity="0.6" />
                  <circle cx="131.6" cy="126.4" r="3" fill="#ECFCFF" />
                  <circle cx="137" cy="134" r="1.2" fill="#BDF6FF" fillOpacity="0.72" />
                </g>
              </g>

              <g data-mascot-eye="right">
                <ellipse cx="186" cy="130" rx="18" ry="19" fill={KURO_MASCOT_EYE_COLOR} fillOpacity="0.24" />
                <ellipse cx="186" cy="130" rx="13" ry="14" fill={KURO_MASCOT_EYE_COLOR} fillOpacity="0.28" />
                <ellipse cx="186" cy="130" rx="11.2" ry="12.6" fill={KURO_MASCOT_PALETTE.eyeCyanRim} fillOpacity="0.6" />
                <g className="kuro-mascot-iris">
                  <ellipse cx="186" cy="130" rx="10" ry="11.5" fill={KURO_MASCOT_EYE_COLOR} />
                </g>
                <g className="kuro-mascot-pupil">
                  <circle cx="186" cy="131" r="4.4" fill="#0B2B36" fillOpacity="0.6" />
                  <circle cx="183.6" cy="126.4" r="3" fill="#ECFCFF" />
                  <circle cx="189" cy="134" r="1.2" fill="#BDF6FF" fillOpacity="0.72" />
                </g>
              </g>
            </g>

            {/* Restrained cyan under-glow + crisp symmetric audio-waveform smile */}
            <path
              d="M 132 158 C 138 164, 143 157, 148 164 C 153 171, 157 160, 160 166 C 163 160, 167 171, 172 164 C 177 157, 182 164, 188 158"
              stroke={KURO_MASCOT_EYE_COLOR}
              strokeOpacity="0.16"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              data-mascot-part="waveform-smile"
              className="kuro-mascot-mouth"
              d="M 132 157.5 C 134.5 162.5, 136 165, 138.5 164.5 C 141 164, 142 159, 144.5 159.5 C 147.5 160, 148.5 169.5, 152 169.5 C 155.5 169.5, 157 162.5, 160 162.5 C 163 162.5, 164.5 169.5, 168 169.5 C 171.5 169.5, 172.5 160, 175.5 159.5 C 178 159, 179 164, 181.5 164.5 C 184 165, 185.5 162.5, 188 157.5"
              stroke={KURO_MASCOT_EYE_COLOR}
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 132 157.5 C 134.5 162.5, 136 165, 138.5 164.5 C 141 164, 142 159, 144.5 159.5 C 147.5 160, 148.5 169.5, 152 169.5 C 155.5 169.5, 157 162.5, 160 162.5 C 163 162.5, 164.5 169.5, 168 169.5 C 171.5 169.5, 172.5 160, 175.5 159.5 C 178 159, 179 164, 181.5 164.5 C 184 165, 185.5 162.5, 188 157.5"
              stroke="#C8FAFF"
              strokeOpacity="0.72"
              strokeWidth="1.15"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
