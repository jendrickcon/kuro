"use client";

import type { StudioArtStyle } from "@/lib/experience/studio-style";

export const RISO_PALETTE = Object.freeze({
  paper: "#ECE2CF",
  paperLight: "#F3EBDC",
  cobaltDeep: "#1B2A6B",
  cobaltMid: "#2B439E",
  cobaltSoft: "#4D66BF",
  tealDeep: "#113B42",
  tealMid: "#1E5F63",
  charcoalDeep: "#181B26",
  coral: "#FF5238",
  red: "#FF3B5C",
  marigold: "#FFBE3B",
  indigo: "#121738",
});

/** Warm editorial notebook Sketchbook ink & highlighter palette */
export const SKETCHBOOK_PALETTE = Object.freeze({
  paper: "#FAF6EC",
  paperShade: "#EFE7D6",
  ink: "#231F2B",
  inkCharcoal: "#1E1B24",
  dot: "#BFB5A1",
  marginLine: "#F28B82",
  ruleLine: "#D7CEBC",
  hlYellow: "#F9E28B",
  hlCoral: "#F7B5A3",
  hlCyan: "#A5E8F7",
});

export interface ArtStyleDefsProps {
  uid: string;
  artStyle: StudioArtStyle;
  inkColor?: string;
  accentColor?: string;
  isNoir?: boolean;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
}

/**
 * Generates collision-safe SVG <defs> shared once at the stage root across all Art Styles.
 * Heavy turbulence/lighting filters are disabled automatically when `reducedMotion` or `disableTurbulence` is true.
 */
export function ArtStyleDefs({
  uid,
  artStyle,
  inkColor = "#121738",
  accentColor = "#2B439E",
  isNoir = false,
  reducedMotion = false,
  disableTurbulence = false,
}: ArtStyleDefsProps) {
  const risoDark = isNoir ? "#0E0F14" : RISO_PALETTE.indigo;
  const risoCobalt = isNoir ? "#363842" : RISO_PALETTE.cobaltMid;
  const risoCoral = RISO_PALETTE.coral;
  const risoGold = isNoir ? "#A1A1AA" : RISO_PALETTE.marigold;

  return (
    <defs>
      {artStyle === "editorial-vector" && !reducedMotion && (
        <>
          <filter
            id={`ed-soft-shadow-${uid}`}
            x="-18%"
            y="-18%"
            width="136%"
            height="136%"
          >
            <feDropShadow
              dx="0"
              dy="6"
              stdDeviation="6"
              floodColor="#070510"
              floodOpacity="0.32"
            />
          </filter>
          <filter
            id={`ed-neon-glow-${uid}`}
            x="-24%"
            y="-24%"
            width="148%"
            height="148%"
          >
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </>
      )}

      {artStyle === "risograph" && (
        <>
          <pattern
            id={`riso-screen-papertooth-${uid}`}
            width="5.2"
            height="5.2"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.6" cy="2.6" r="1.35" fill={RISO_PALETTE.paperLight} opacity="0.34" />
          </pattern>

          <pattern
            id={`riso-screen-open-${uid}`}
            width="5.2"
            height="5.2"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.6" cy="2.6" r="1.9" fill={RISO_PALETTE.paperLight} opacity="0.52" />
          </pattern>

          <pattern
            id={`riso-dots-${uid}`}
            width="5.4"
            height="5.4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.7" cy="2.7" r="1.85" fill={risoDark} opacity="0.52" />
          </pattern>

          <pattern
            id={`riso-dots-heavy-${uid}`}
            width="5.0"
            height="5.0"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.5" cy="2.5" r="2.05" fill={risoDark} opacity="0.62" />
          </pattern>

          <pattern
            id={`riso-dots-coarse-${uid}`}
            width="6.4"
            height="6.4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="3.2" cy="3.2" r="2.0" fill={risoDark} opacity="0.44" />
          </pattern>

          <pattern
            id={`riso-dots-coral-${uid}`}
            width="5.6"
            height="5.6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.8" cy="2.8" r="1.8" fill={risoCoral} opacity="0.62" />
          </pattern>

          <pattern
            id={`riso-dots-blue-${uid}`}
            width="5.6"
            height="5.6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.8" cy="2.8" r="1.9" fill={risoCobalt} opacity="0.64" />
          </pattern>

          <pattern
            id={`riso-dots-gold-${uid}`}
            width="5.8"
            height="5.8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="2.9" cy="2.9" r="1.85" fill={risoGold} opacity="0.54" />
          </pattern>

          <pattern
            id={`riso-dots-accent-${uid}`}
            width="5.8"
            height="5.8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle
              cx="2.9"
              cy="2.9"
              r="1.85"
              fill={isNoir ? "#52525B" : accentColor}
              opacity="0.52"
            />
          </pattern>

          <pattern
            id={`riso-paper-${uid}`}
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
          >
            <rect width="44" height="44" fill="transparent" />
            <circle cx="6" cy="8" r="0.9" fill={RISO_PALETTE.paperLight} opacity="0.16" />
            <circle cx="21" cy="5" r="0.75" fill={inkColor} opacity="0.16" />
            <circle cx="35" cy="14" r="0.85" fill={risoCoral} opacity="0.14" />
            <circle cx="12" cy="25" r="0.9" fill={RISO_PALETTE.paperLight} opacity="0.14" />
            <circle cx="29" cy="29" r="0.8" fill={inkColor} opacity="0.14" />
            <circle cx="39" cy="37" r="0.95" fill={RISO_PALETTE.paperLight} opacity="0.15" />
            <circle cx="8" cy="38" r="0.85" fill={risoCobalt} opacity="0.14" />
            <path
              d="M3 16 L8 15 M24 20 L28 21 M14 34 L19 33 M32 7 L36 8"
              stroke={RISO_PALETTE.paperLight}
              strokeWidth="0.55"
              opacity="0.13"
            />
          </pattern>
        </>
      )}

      {artStyle === "paper-cutout" && (
        <>
          {!reducedMotion && (
            <>
              <filter id={`paper-sm-${uid}`} x="-18%" y="-18%" width="140%" height="140%">
                <feDropShadow dx="1.8" dy="2.6" stdDeviation="0.9" floodColor="#0B0805" floodOpacity="0.44" />
              </filter>

              <filter id={`paper-md-${uid}`} x="-20%" y="-20%" width="144%" height="144%">
                <feDropShadow dx="3.4" dy="4.8" stdDeviation="1.4" floodColor="#0B0805" floodOpacity="0.48" />
              </filter>

              <filter id={`paper-lg-${uid}`} x="-22%" y="-22%" width="148%" height="148%">
                <feDropShadow dx="5.2" dy="7.2" stdDeviation="2.2" floodColor="#070503" floodOpacity="0.52" />
              </filter>

              <filter id={`paper-deckle-${uid}`} x="-6%" y="-6%" width="112%" height="114%">
                <feTurbulence type="fractalNoise" baseFrequency="0.085" numOctaves="2" seed="19" result="tearNoise" />
                <feDisplacementMap in="SourceGraphic" in2="tearNoise" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="torn" />
                <feDropShadow in="torn" dx="4" dy="5.8" stdDeviation="1.8" floodColor="#070503" floodOpacity="0.48" />
              </filter>

              <filter
                id={`paper-organic-crinkle-${uid}`}
                x="0%"
                y="0%"
                width="100%"
                height="100%"
                colorInterpolationFilters="sRGB"
              >
                <feTurbulence type="fractalNoise" baseFrequency="0.011 0.015" numOctaves="3" seed="23" result="crinkleNoise" />
                <feDiffuseLighting in="crinkleNoise" surfaceScale="2.2" diffuseConstant="0.96" lightingColor="#FFFDF8" result="crinkleLit">
                  <feDistantLight azimuth="218" elevation="56" />
                </feDiffuseLighting>
                <feComponentTransfer in="crinkleLit">
                  <feFuncA type="linear" slope="0.26" />
                </feComponentTransfer>
              </filter>
            </>
          )}

          {/* Non-repeating prime-stepped organic fiber speckles & creases */}
          <pattern id={`paper-crinkle-${uid}`} width="173" height="191" patternUnits="userSpaceOnUse">
            <rect width="173" height="191" fill="transparent" />
            <path
              d="M11 23 Q34 19 48 27 M96 14 Q118 22 141 16 M27 89 Q58 84 82 95 M112 108 Q137 101 161 114 M19 156 Q46 164 74 152 M94 172 Q124 166 153 177"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.6"
              opacity="0.11"
            />
            <path
              d="M14 25 Q37 21 51 29 M99 16 Q121 24 144 18 M30 91 Q61 86 85 97 M115 110 Q140 103 164 116"
              fill="none"
              stroke="#140E08"
              strokeWidth="0.55"
              opacity="0.1"
            />
          </pattern>

          <pattern id={`paper-grain-${uid}`} width="127" height="139" patternUnits="userSpaceOnUse">
            <rect width="127" height="139" fill="transparent" />
            <path
              d="M9 17 L16 15 M72 12 L81 14 M38 49 L45 47 M102 61 L111 59 M18 98 L26 96 M84 117 L93 115 M52 129 L59 131"
              stroke="#FFFFFF"
              strokeWidth="0.65"
              opacity="0.12"
            />
            <path
              d="M24 31 L31 33 M91 27 L97 29 M14 68 L22 70 M64 81 L72 79 M107 102 L115 100 M36 119 L44 121"
              stroke="#1A140E"
              strokeWidth="0.6"
              opacity="0.1"
            />
          </pattern>
        </>
      )}

      {artStyle === "claymation" && (
        <>
          <radialGradient id={`clay-hi-${uid}`} cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFF7EA" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FFF7EA" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`clay-bounce-${uid}`} cx="50%" cy="80%" r="60%">
            <stop offset="0%" stopColor="#FFE1B8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFE1B8" stopOpacity="0" />
          </radialGradient>

          {!reducedMotion && (
            <>
              <filter
                id={`clay-sculpt-${uid}`}
                x="-18%"
                y="-18%"
                width="140%"
                height="140%"
                colorInterpolationFilters="sRGB"
              >
                <feGaussianBlur in="SourceAlpha" stdDeviation="3.4" result="alphaBlur" />
                <feSpecularLighting
                  in="alphaBlur"
                  surfaceScale="4.6"
                  specularConstant="0.24"
                  specularExponent="6.5"
                  lightingColor="#FFF6E8"
                  result="matteLight"
                >
                  <feDistantLight azimuth="225" elevation="52" />
                </feSpecularLighting>
                <feComposite in="matteLight" in2="SourceAlpha" operator="in" result="matteLightClipped" />
                <feOffset in="SourceAlpha" dx="-3.6" dy="-4.4" result="aoShift" />
                <feGaussianBlur in="aoShift" stdDeviation="3.8" result="aoBlur" />
                <feComposite in="SourceAlpha" in2="aoBlur" operator="out" result="aoRim" />
                <feFlood floodColor="#1B100A" floodOpacity="0.3" result="aoTint" />
                <feComposite in="aoTint" in2="aoRim" operator="in" result="aoShadow" />
                <feMerge result="litClay">
                  <feMergeNode in="SourceGraphic" />
                  <feMergeNode in="aoShadow" />
                  <feMergeNode in="matteLightClipped" />
                </feMerge>
                <feDropShadow in="litClay" dx="3" dy="5.5" stdDeviation="3.4" floodColor="#0E0806" floodOpacity="0.34" />
              </filter>

              <filter
                id={`clay-sculpt-sm-${uid}`}
                x="-20%"
                y="-20%"
                width="144%"
                height="144%"
                colorInterpolationFilters="sRGB"
              >
                <feDropShadow dx="1.5" dy="2.4" stdDeviation="1.4" floodColor="#0E0806" floodOpacity="0.32" />
              </filter>
            </>
          )}

          <pattern id={`clay-grain-${uid}`} width="52" height="52" patternUnits="userSpaceOnUse">
            <rect width="52" height="52" fill="transparent" />
            <g fill="none" stroke="#FFFFFF" strokeWidth="0.65" opacity="0.09">
              <path d="M12 18 Q18 12 24 18" />
              <path d="M10 21 Q18 13 26 21" />
              <path d="M32 36 Q38 30 44 36" />
              <path d="M30 39 Q38 31 46 39" />
            </g>
            <g fill="none" stroke="#1C120B" strokeWidth="0.6" opacity="0.085">
              <path d="M13 19 Q19 13 25 19" />
              <path d="M33 37 Q39 31 45 37" />
            </g>
            <circle cx="8" cy="10" r="0.8" fill="#1C120B" opacity="0.075" />
            <circle cx="29" cy="14" r="0.7" fill="#FFFFFF" opacity="0.09" />
            <circle cx="42" cy="24" r="0.85" fill="#1C120B" opacity="0.07" />
          </pattern>
        </>
      )}

      {artStyle === "pixel-art" && (
        <>
          <pattern id={`pixel-sky-dither-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="4" height="4" fill={isNoir ? "#E2E8F0" : "#FAF7F2"} opacity="0.16" />
            <rect x="4" y="4" width="4" height="4" fill={isNoir ? "#E2E8F0" : "#FAF7F2"} opacity="0.16" />
          </pattern>

          {!reducedMotion && (
            <filter
              id={`px-cel-outline-${uid}`}
              x="-12%"
              y="-12%"
              width="124%"
              height="124%"
              colorInterpolationFilters="sRGB"
            >
              <feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="dilated" />
              <feComponentTransfer in="dilated" result="hardAlpha">
                <feFuncA type="discrete" tableValues="0 1" />
              </feComponentTransfer>
              <feFlood floodColor="#111014" result="ink" />
              <feComposite in="ink" in2="hardAlpha" operator="in" result="outline" />
              <feMerge>
                <feMergeNode in="outline" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </>
      )}

      {artStyle === "sketchbook" && (
        <>
          <pattern id={`sketch-dot-grid-${uid}`} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle
              cx="11"
              cy="11"
              r="1.15"
              fill={isNoir ? "#9CA3AF" : SKETCHBOOK_PALETTE.dot}
              opacity="0.62"
            />
          </pattern>

          <pattern
            id={`sketch-hatch-${uid}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(34)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke={isNoir ? "#18181B" : SKETCHBOOK_PALETTE.ink}
              strokeWidth="1.25"
              opacity="0.38"
            />
          </pattern>

          <pattern
            id={`sketch-crosshatch-${uid}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(28)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke={isNoir ? "#18181B" : SKETCHBOOK_PALETTE.ink}
              strokeWidth="1.2"
              opacity="0.38"
            />
            <line
              x1="0"
              y1="4"
              x2="8"
              y2="4"
              stroke={isNoir ? "#18181B" : SKETCHBOOK_PALETTE.ink}
              strokeWidth="0.95"
              opacity="0.26"
            />
          </pattern>

          {!reducedMotion &&
            (disableTurbulence ? (
              <>
                <filter id={`sketch-ink-${uid}`} x="0%" y="0%" width="100%" height="100%">
                  <feMerge>
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id={`sketch-wobble-${uid}`} x="0%" y="0%" width="100%" height="100%">
                  <feMerge>
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </>
            ) : (
              <>
                {/* Rough hand-drawn pen & graphite contour outline with subtle double-stroke sketch wobble */}
                <filter
                  id={`sketch-ink-${uid}`}
                  x="-14%"
                  y="-14%"
                  width="128%"
                  height="128%"
                >
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.042"
                    numOctaves="2"
                    seed="13"
                    result="penNoise"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="penNoise"
                    scale="2.1"
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="wobbled"
                  />
                  <feMorphology
                    in="wobbled"
                    operator="dilate"
                    radius="1.95"
                    result="expanded"
                  />
                  <feFlood
                    floodColor={isNoir ? "#18181B" : SKETCHBOOK_PALETTE.ink}
                    floodOpacity="0.95"
                    result="inkColor"
                  />
                  <feComposite
                    in="inkColor"
                    in2="expanded"
                    operator="in"
                    result="inkContour"
                  />
                  {/* Faint offset second pencil pass for loose hand-sketched overdraw */}
                  <feOffset in="inkContour" dx="1.15" dy="-0.85" result="ghostPass" />
                  <feComponentTransfer in="ghostPass" result="ghostFaint">
                    <feFuncA type="linear" slope="0.32" />
                  </feComponentTransfer>
                  <feMerge>
                    <feMergeNode in="ghostFaint" />
                    <feMergeNode in="inkContour" />
                    <feMergeNode in="wobbled" />
                  </feMerge>
                </filter>

                {/* Loose hand-drawn graphite wobble for props & architectural lines */}
                <filter
                  id={`sketch-wobble-${uid}`}
                  x="-10%"
                  y="-10%"
                  width="120%"
                  height="120%"
                >
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.036"
                    numOctaves="2"
                    seed="9"
                    result="lineNoise"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="lineNoise"
                    scale="1.9"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>
              </>
            ))}
        </>
      )}
    </defs>
  );
}

/**
 * Single stage-root zero-layout SVG defs provider so backdrops and Kuromates
 * share one `<defs>` instance with zero duplicated SVG filters per host.
 */
export function StageArtStyleDefsRoot({
  uid,
  artStyle,
  isNoir = false,
  reducedMotion = false,
  disableTurbulence = false,
}: {
  uid: string;
  artStyle: StudioArtStyle;
  isNoir?: boolean;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      data-kuro-art-defs="stage-root"
      data-defs-uid={uid}
      data-art-style={artStyle}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-turbulence-disabled={disableTurbulence ? "true" : "false"}
      width="0"
      height="0"
      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
    >
      <ArtStyleDefs
        uid={uid}
        artStyle={artStyle}
        inkColor={RISO_PALETTE.indigo}
        accentColor={RISO_PALETTE.coral}
        isNoir={isNoir}
        reducedMotion={reducedMotion}
        disableTurbulence={disableTurbulence}
      />
    </svg>
  );
}
