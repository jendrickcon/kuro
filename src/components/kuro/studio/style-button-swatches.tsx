"use client";

import { useId, type ReactNode } from "react";
import {
  normalizeStudioCastStyle,
  type StudioArtStyle,
  type StudioBackdrop,
  type StudioCastStyle,
} from "@/lib/experience/studio-style";

/**
 * Centered 4-pointed twin sparkle star SVG for the Kuro Studio circular/pill toggle
 * (one primary 4-pointed star optically paired with a top-right secondary star).
 */
export function TwinSparklesGlyph({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      data-kuro-studio-glyph="twin-sparkles"
    >
      <path d="M10.0 4.4 C10.9 10.7 12.7 12.5 19.0 13.4 C12.7 14.3 10.9 16.1 10.0 22.4 C9.1 16.1 7.3 14.3 1.0 13.4 C7.3 12.5 9.1 10.7 10.0 4.4 Z" />
      <path d="M18.6 1.2 C19.05 4.3 19.9 5.15 23.0 5.6 C19.9 6.05 19.05 6.9 18.6 10.0 C18.15 6.9 17.3 6.05 14.2 5.6 C17.3 5.15 18.15 4.3 18.6 1.2 Z" />
    </svg>
  );
}

/**
 * Full-bleed illustrated mini vignette filling edge-to-edge inside each Cast Style button.
 */
export function CastStyleSwatchArt({ castStyle }: { castStyle: StudioCastStyle }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const normalizedCast = normalizeStudioCastStyle(castStyle);

  if (normalizedCast === "classic") {
    const gradId = `cb-classic-bg-${uid}`;
    return (
      <svg
        viewBox="0 0 140 76"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D2658" />
            <stop offset="55%" stopColor="#2A3474" />
            <stop offset="100%" stopColor="#1A1636" />
          </linearGradient>
        </defs>
        <rect width="140" height="76" fill={`url(#${gradId})`} />
        <circle cx="96" cy="36" r="34" fill="#3B82F6" opacity="0.28" />
        <circle cx="38" cy="18" r="24" fill="#F59E0B" opacity="0.22" />
        <path d="M62 76 C64 52 78 44 96 44 C114 44 128 52 130 76 Z" fill="#2563EB" />
        <path d="M96 44 C114 44 128 52 130 76 L96 76 Z" fill="#1D4ED8" />
        <circle cx="96" cy="28" r="16" fill="#F8C8A8" />
        <path d="M80 26 C81 13 111 13 112 26 C106 20 86 20 80 26 Z" fill="#1E294B" />
        <path
          d="M78 29 A18 18 0 0 1 114 29"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <rect x="74" y="25" width="6" height="12" rx="3" fill="#F59E0B" />
        <rect x="112" y="25" width="6" height="12" rx="3" fill="#F59E0B" />
        <rect x="89" y="26" width="3.2" height="5" rx="1.6" fill="#1C192E" />
        <rect x="100" y="26" width="3.2" height="5" rx="1.6" fill="#1C192E" />
      </svg>
    );
  }

  if (normalizedCast === "scholar") {
    return (
      <svg
        viewBox="0 0 140 76"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="140" height="76" fill="#1D3A34" />
        <rect
          x="6"
          y="6"
          width="128"
          height="64"
          rx="4"
          fill="#20473C"
          stroke="#C48B54"
          strokeWidth="2.5"
          opacity="0.85"
        />
        <circle cx="34" cy="24" r="11" fill="none" stroke="#FDE68A" strokeWidth="1.5" opacity="0.45" />
        <line x1="16" y1="54" x2="52" y2="54" stroke="#FAF7F2" strokeWidth="1.5" opacity="0.32" />
        <path d="M68 76 C70 54 84 48 100 48 C116 48 130 54 132 76 Z" fill="#1E3A6E" />
        <polygon points="94,48 100,64 106,48" fill="#FAF3E3" />
        <polygon points="98,53 102,53 101,66 99,66" fill="#8A243B" />
        <circle cx="100" cy="30" r="15" fill="#F4C5A3" />
        <polygon points="100,8 122,15 100,21 78,15" fill="#1E2538" />
        <circle
          cx="93.5"
          cy="31"
          r="5.5"
          fill="#FFFFFF"
          fillOpacity="0.22"
          stroke="#F5C35C"
          strokeWidth="2.2"
        />
        <circle
          cx="106.5"
          cy="31"
          r="5.5"
          fill="#FFFFFF"
          fillOpacity="0.22"
          stroke="#F5C35C"
          strokeWidth="2.2"
        />
        <line x1="99" y1="31" x2="101" y2="31" stroke="#F5C35C" strokeWidth="2.2" />
      </svg>
    );
  }

  if (normalizedCast === "noir") {
    return (
      <svg
        viewBox="0 0 140 76"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="140" height="76" fill="#181A20" />
        <g fill="#E4E4E7" opacity="0.22">
          <polygon points="0,12 140,-10 140,2 0,24" />
          <polygon points="0,30 140,8 140,20 0,42" />
          <polygon points="0,48 140,26 140,38 0,60" />
        </g>
        <circle cx="98" cy="34" r="28" fill="#94A3B8" opacity="0.26" />
        <path d="M66 76 C70 54 84 48 98 48 C112 48 126 54 130 76 Z" fill="#272932" />
        <polygon points="84,48 98,64 112,48 106,44 98,54 90,44" fill="#525563" />
        <circle cx="98" cy="34" r="13.5" fill="#D4D4D8" />
        <g transform="rotate(-7 98 22)">
          <path d="M81 24 L86 10 Q98 14 110 10 L115 24 Z" fill="#0F1015" />
          <rect x="83" y="20" width="30" height="3.5" fill="#EF4444" />
          <ellipse cx="98" cy="25" rx="23" ry="4.5" fill="#0F1015" />
        </g>
      </svg>
    );
  }

  if (normalizedCast === "pets") {
    return (
      <svg
        viewBox="0 0 140 76"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="140" height="76" fill="#231D30" />
        <circle cx="96" cy="34" r="38" fill="#F59E0B" opacity="0.2" />
        <circle cx="48" cy="24" r="24" fill="#10B981" opacity="0.18" />

        {/* Back-left Dog (Maya) peek */}
        <g transform="translate(50, 26)">
          <ellipse cx="-12" cy="8" rx="4.5" ry="9.5" transform="rotate(14 -12 8)" fill="#B45309" />
          <ellipse cx="12" cy="8" rx="4.5" ry="9.5" transform="rotate(-14 12 8)" fill="#B45309" />
          <ellipse cx="0" cy="6" rx="11" ry="10" fill="#F5B971" />
          <ellipse cx="0" cy="10" rx="6" ry="4" fill="#FFF3DF" />
          <ellipse cx="0" cy="8.5" rx="2.6" ry="1.8" fill="#231917" />
          <circle cx="-4" cy="4" r="1.4" fill="#231917" />
          <circle cx="4" cy="4" r="1.4" fill="#231917" />
        </g>

        {/* Back-right Bunny (Sam) peek */}
        <g transform="translate(116, 28)">
          <ellipse cx="-5" cy="-12" rx="4" ry="13" transform="rotate(-8 -5 -12)" fill="#F3EADF" />
          <ellipse cx="-5" cy="-12" rx="2" ry="9" transform="rotate(-8 -5 -12)" fill="#F9A8B8" />
          <ellipse cx="6" cy="-10" rx="4" ry="13" transform="rotate(18 6 -10)" fill="#E6DACB" />
          <ellipse cx="6" cy="-10" rx="2" ry="9" transform="rotate(18 6 -10)" fill="#F9A8B8" />
          <ellipse cx="0" cy="6" rx="11" ry="10" fill="#F6EFE5" />
          <circle cx="-4" cy="4" r="1.4" fill="#1C192E" />
          <circle cx="4" cy="4" r="1.4" fill="#1C192E" />
          <polygon points="-2,8 2,8 0,10.5" fill="#F472B6" />
        </g>

        {/* Center-front Cat (Leo) */}
        <path d="M62 76 C65 56 76 50 88 50 C100 50 111 56 114 76 Z" fill="#D97706" />
        <polygon points="72,34 75,16 84,27" fill="#E67E45" />
        <polygon points="104,34 101,16 92,27" fill="#E67E45" />
        <polygon points="75,31 77,20 82,27" fill="#FCA5A5" />
        <polygon points="101,31 99,20 94,27" fill="#FCA5A5" />
        <ellipse cx="88" cy="39" rx="15" ry="12.5" fill="#F28B30" />
        <path d="M77 41 C77 50 99 50 99 41 C94 38.5 82 38.5 77 41 Z" fill="#FFF7EB" />
        <polygon points="86,39 90,39 88,42" fill="#F472B6" />
        <rect x="81" y="34" width="2.8" height="4.4" rx="1.4" fill="#1C192E" />
        <rect x="92" y="34" width="2.8" height="4.4" rx="1.4" fill="#1C192E" />
      </svg>
    );
  }

  if (normalizedCast === "robot") {
    const botGradId = `cb-robot-bg-${uid}`;
    return (
      <svg
        viewBox="0 0 140 76"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={botGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#121C2E" />
            <stop offset="100%" stopColor="#1B2A42" />
          </linearGradient>
        </defs>
        <rect width="140" height="76" fill={`url(#${botGradId})`} />
        <circle cx="98" cy="34" r="34" fill="#38E8FF" opacity="0.2" />
        {/* Antenna */}
        <line x1="98" y1="8" x2="98" y2="18" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="98" cy="7" r="3.6" fill="#38E8FF" />
        {/* Chassis torso */}
        <path d="M68 76 C70 57 82 52 98 52 C114 52 126 57 128 76 Z" fill="#334155" />
        <rect x="86" y="60" width="24" height="8" rx="4" fill="#0F172A" />
        <rect x="90" y="62.5" width="3" height="3.5" rx="1" fill="#38E8FF" />
        <rect x="96.5" y="61.5" width="3" height="5" rx="1" fill="#38E8FF" />
        <rect x="103" y="62.5" width="3" height="3.5" rx="1" fill="#F59E0B" />
        {/* Side ear dials */}
        <rect x="74" y="28" width="6" height="14" rx="3" fill="#3B82F6" />
        <rect x="116" y="28" width="6" height="14" rx="3" fill="#3B82F6" />
        {/* Rounded chassis head */}
        <rect x="79" y="17" width="38" height="32" rx="11" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
        {/* Recessed dark visor */}
        <rect x="84" y="23" width="28" height="20" rx="7" fill="#0B1324" />
        <ellipse cx="92" cy="31.5" rx="3" ry="4" fill="#38E8FF" />
        <ellipse cx="104" cy="31.5" rx="3" ry="4" fill="#38E8FF" />
        <path d="M92 38.5 Q98 41.5 104 38.5" fill="none" stroke="#38E8FF" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // astro — floating space helmet + stars
  const astroBgId = `cb-astro-bg-${uid}`;
  return (
    <svg
      viewBox="0 0 140 76"
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={astroBgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0C122B" />
          <stop offset="60%" stopColor="#172452" />
          <stop offset="100%" stopColor="#0E1530" />
        </linearGradient>
      </defs>
      <rect width="140" height="76" fill={`url(#${astroBgId})`} />
      <g fill="#FEF3C7" opacity="0.85">
        <circle cx="24" cy="18" r="1.4" />
        <circle cx="46" cy="12" r="1.1" />
        <circle cx="62" cy="30" r="1.5" />
        <circle cx="126" cy="16" r="1.3" />
        <circle cx="34" cy="48" r="1.2" />
      </g>
      <circle cx="96" cy="34" r="30" fill="#38BDF8" opacity="0.2" />
      {/* Spacesuit shoulders + collar ring */}
      <path d="M68 76 C70 57 82 52 98 52 C114 52 126 57 128 76 Z" fill="#F1F5F9" />
      <rect x="82" y="48" width="32" height="7" rx="3.5" fill="#94A3B8" />
      <circle cx="110" cy="64" r="4" fill="#F59E0B" />
      {/* Face inside helmet */}
      <circle cx="98" cy="32" r="13" fill="#F4C29F" />
      <path d="M85 30 C86 19 110 19 111 30 C106 25 90 25 85 30 Z" fill="#252E52" />
      <rect x="92" y="30" width="2.8" height="4.4" rx="1.4" fill="#191B2E" />
      <rect x="101.5" y="30" width="2.8" height="4.4" rx="1.4" fill="#191B2E" />
      {/* Curved space helmet glass dome */}
      <circle
        cx="98"
        cy="31"
        r="20.5"
        fill="rgba(147, 217, 255, 0.16)"
        stroke="#E2E8F0"
        strokeWidth="2.8"
      />
      <path
        d="M84 22 A16 16 0 0 1 99 14"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.82"
      />
    </svg>
  );
}

/**
 * Full-bleed illustrated mini scene background filling edge-to-edge inside each Art Style button.
 */
export function ArtStyleSwatchArt({ artStyle }: { artStyle: StudioArtStyle }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  if (artStyle === "editorial-vector") {
    return (
      <svg
        viewBox="0 0 200 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="200" height="72" fill="#1E183B" />
        <path d="M108 72 L108 26 A34 34 0 0 1 176 26 L176 72 Z" fill="#31245E" />
        <circle cx="142" cy="28" r="14" fill="#F59E0B" />
        <path d="M142 14 A14 14 0 0 1 142 42 Z" fill="#D97706" />
        <circle cx="164" cy="46" r="18" fill="#3B82F6" />
        <path d="M164 28 A18 18 0 0 1 164 64 Z" fill="#1D4ED8" />
        <circle cx="118" cy="54" r="14" fill="#10B981" />
        <rect x="0" y="58" width="200" height="14" fill="#B8603F" />
        <rect x="0" y="62" width="200" height="10" fill="#4B2230" />
      </svg>
    );
  }

  if (artStyle === "risograph") {
    const risoDotsId = `fb-riso-dots-${uid}`;
    return (
      <svg
        viewBox="0 0 200 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={risoDotsId}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <circle cx="4" cy="4" r="1.7" fill="#EFE6D4" opacity="0.34" />
          </pattern>
        </defs>
        <rect width="200" height="72" fill="#18276B" />
        <rect width="200" height="72" fill={`url(#${risoDotsId})`} />
        <circle cx="136" cy="36" r="22" fill="#F4B942" opacity="0.9" />
        <circle cx="144" cy="32" r="22" fill="#FF5A36" opacity="0.88" />
        <circle cx="176" cy="52" r="15" fill="#EFE6D4" opacity="0.72" />
        <rect x="0" y="57" width="200" height="15" fill="#FF5A36" opacity="0.78" />
      </svg>
    );
  }

  if (artStyle === "paper-cutout") {
    return (
      <svg
        viewBox="0 0 200 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="200" height="72" fill="#262036" />
        <circle cx="152" cy="20" r="13" fill="#0B0912" opacity="0.38" transform="translate(2, 3)" />
        <circle cx="152" cy="20" r="13" fill="#F5C35C" />
        <path
          d="M-4 40 Q56 14 114 34 T204 28 L204 72 L-4 72 Z"
          fill="#0B0912"
          opacity="0.42"
          transform="translate(0, 4)"
        />
        <path d="M-4 40 Q56 14 114 34 T204 28 L204 72 L-4 72 Z" fill="#C9734B" />
        <path
          d="M-4 54 Q70 34 134 50 T204 42 L204 72 L-4 72 Z"
          fill="#0B0912"
          opacity="0.42"
          transform="translate(0, 4)"
        />
        <path d="M-4 54 Q70 34 134 50 T204 42 L204 72 L-4 72 Z" fill="#EADCC6" />
      </svg>
    );
  }

  if (artStyle === "pixel-art") {
    return (
      <svg
        viewBox="0 0 200 72"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="200" height="72" fill="#172042" />
        <g fill="#2B3D78">
          <rect x="0" y="34" width="200" height="38" />
          {[0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 132, 144, 156, 168, 180, 192].map((x) => (
            <rect key={x} x={x} y="28" width="6" height="6" />
          ))}
          {[6, 18, 30, 42, 54, 66, 78, 90, 102, 114, 126, 138, 150, 162, 174, 186].map((x) => (
            <rect key={x} x={x} y="34" width="6" height="6" fill="#172042" />
          ))}
        </g>
        <rect x="118" y="10" width="18" height="18" fill="#111014" />
        <rect x="122" y="14" width="10" height="10" fill="#FFD166" />
        <rect x="148" y="20" width="32" height="36" fill="#111014" />
        <rect x="152" y="24" width="24" height="28" fill="#3B82F6" />
        <rect x="164" y="24" width="12" height="28" fill="#2563EB" />
        <rect x="156" y="32" width="4" height="6" fill="#111014" />
        <rect x="168" y="32" width="4" height="6" fill="#111014" />
        <rect x="0" y="56" width="200" height="4" fill="#111014" />
        <rect x="0" y="60" width="200" height="12" fill="#B8603F" />
      </svg>
    );
  }

  if (artStyle === "claymation") {
    const clayBlue = `fb-clay-blue-${uid}`;
    const clayAmber = `fb-clay-amber-${uid}`;
    const clayGreen = `fb-clay-green-${uid}`;
    return (
      <svg
        viewBox="0 0 200 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={clayBlue} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#A6DCFF" />
            <stop offset="60%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#1A3C84" />
          </radialGradient>
          <radialGradient id={clayAmber} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#FFD29D" />
            <stop offset="60%" stopColor="#E67A3E" />
            <stop offset="100%" stopColor="#8F3614" />
          </radialGradient>
          <radialGradient id={clayGreen} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#86EFAC" />
            <stop offset="62%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#065F46" />
          </radialGradient>
        </defs>
        <rect width="200" height="72" fill="#2D2332" />
        <ellipse cx="122" cy="48" rx="22" ry="20" fill={`url(#${clayGreen})`} />
        <ellipse cx="115" cy="40" rx="5" ry="3" fill="#FFFFFF" opacity="0.48" />
        <ellipse cx="152" cy="36" rx="24" ry="22" fill={`url(#${clayBlue})`} />
        <ellipse cx="144" cy="27" rx="6" ry="3.4" fill="#FFFFFF" opacity="0.54" />
        <ellipse cx="182" cy="48" rx="18" ry="17" fill={`url(#${clayAmber})`} />
        <ellipse cx="176" cy="41" rx="4.5" ry="2.6" fill="#FFFFFF" opacity="0.52" />
      </svg>
    );
  }

  // sketchbook — cream paper & graphite pencil ink with restrained pastel washes
  const sketchDots = `fb-sketch-dots-${uid}`;
  return (
    <svg
      viewBox="0 0 200 72"
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <pattern id={sketchDots} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="1.05" fill="#B8AC96" />
        </pattern>
      </defs>
      <rect width="200" height="72" fill="#FAF6EB" />
      <rect width="200" height="72" fill={`url(#${sketchDots})`} />
      <line x1="22" y1="0" x2="22" y2="72" stroke="#D98B83" strokeWidth="1.5" opacity="0.48" />
      <rect x="96" y="12" width="84" height="15" rx="3" fill="#F9E28B" opacity="0.46" transform="rotate(-3 138 19)" />
      <rect x="114" y="34" width="76" height="14" rx="3" fill="#A5E8F7" opacity="0.4" transform="rotate(2 152 41)" />
      <rect x="86" y="52" width="92" height="12" rx="3" fill="#F7B5A3" opacity="0.34" transform="rotate(-1.5 132 58)" />
      <circle cx="152" cy="36" r="18" fill="none" stroke="#1E1B24" strokeWidth="2.8" />
      <path d="M144 38 Q152 46 160 38" fill="none" stroke="#1E1B24" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="146" cy="31" r="2.1" fill="#1E1B24" />
      <circle cx="158" cy="31" r="2.1" fill="#1E1B24" />
    </svg>
  );
}

/**
 * Full-bleed mini panoramic room thumbnail filling edge-to-edge inside each Backdrop button.
 */
export function BackdropSwatchArt({ backdrop }: { backdrop: StudioBackdrop }) {
  if (backdrop === "classic-studio") {
    return (
      <svg
        viewBox="0 0 220 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="220" height="72" fill="#1A142C" />
        <g fill="#2C2246">
          <rect x="14" y="0" width="7" height="58" />
          <rect x="27" y="0" width="7" height="58" />
          <rect x="184" y="0" width="7" height="58" />
          <rect x="197" y="0" width="7" height="58" />
        </g>
        <path d="M74 62 L74 32 A36 36 0 0 1 146 32 L146 62 Z" fill="#2A1F44" />
        <rect x="88" y="13" width="44" height="14" rx="4" fill="#1D1633" stroke="#38E8FF" strokeWidth="1.5" />
        <rect x="96" y="18.5" width="28" height="3.2" rx="1.6" fill="#FF6B57" />
        <polygon points="48,14 64,14 68,22 44,22" fill="#F59E0B" />
        <polygon points="44,22 68,22 76,58 36,58" fill="#F59E0B" opacity="0.14" />
        <circle cx="164" cy="24" r="9" fill="#FAF7F2" opacity="0.82" stroke="#38E8FF" strokeWidth="1.5" />
        <rect x="0" y="56" width="220" height="6" fill="#B8603F" />
        <rect x="0" y="62" width="220" height="10" fill="#4B2230" />
      </svg>
    );
  }

  if (backdrop === "classroom") {
    return (
      <svg
        viewBox="0 0 220 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="220" height="72" fill="#2C3445" />
        <rect x="14" y="10" width="32" height="38" rx="3" fill="#93C5FD" opacity="0.45" stroke="#E2D5BE" strokeWidth="2" />
        <rect x="64" y="10" width="96" height="42" rx="3" fill="#1E4B3B" stroke="#C58B53" strokeWidth="3" />
        <path d="M76 36 Q96 18 116 34 T148 26" fill="none" stroke="#F5EFE0" strokeWidth="2" opacity="0.72" />
        <circle cx="136" cy="24" r="6" fill="none" stroke="#FDE68A" strokeWidth="1.6" opacity="0.8" />
        <rect x="174" y="20" width="34" height="6" rx="1.5" fill="#B57B48" />
        <rect x="178" y="8" width="6" height="12" fill="#E85A3C" />
        <rect x="186" y="10" width="6" height="10" fill="#3B82F6" />
        <rect x="194" y="7" width="6" height="13" fill="#F59E0B" />
        <rect x="0" y="57" width="220" height="15" fill="#8C5332" />
      </svg>
    );
  }

  if (backdrop === "forest") {
    return (
      <svg
        viewBox="0 0 220 72"
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <rect width="220" height="72" fill="#10292B" />
        <circle cx="138" cy="24" r="15" fill="#FDE68A" opacity="0.9" />
        <circle cx="138" cy="24" r="24" fill="#FDE68A" opacity="0.16" />
        <polygon points="18,64 36,14 54,64" fill="#16403A" />
        <polygon points="44,64 62,22 80,64" fill="#1D5248" />
        <polygon points="154,64 174,16 194,64" fill="#16403A" />
        <polygon points="178,64 198,26 218,64" fill="#1D5248" />
        <circle cx="88" cy="46" r="5" fill="#F59E0B" />
        <circle cx="88" cy="46" r="13" fill="#F59E0B" opacity="0.24" />
        <rect x="0" y="58" width="220" height="14" fill="#0C211F" />
      </svg>
    );
  }

  // observatory
  return (
    <svg
      viewBox="0 0 220 72"
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <rect width="220" height="72" fill="#0E1533" />
      <path d="M58 64 A52 52 0 0 1 162 64 Z" fill="#172454" stroke="#D9A043" strokeWidth="2.5" />
      <g fill="#FAF7F2" opacity="0.85">
        <circle cx="88" cy="28" r="1.4" />
        <circle cx="106" cy="20" r="1.2" />
        <circle cx="144" cy="28" r="1.5" />
        <circle cx="78" cy="42" r="1.1" />
      </g>
      <circle cx="122" cy="34" r="9" fill="#F59E0B" />
      <ellipse cx="122" cy="34" rx="17" ry="4.5" fill="none" stroke="#FDE68A" strokeWidth="2" transform="rotate(-18 122 34)" />
      <line x1="176" y1="32" x2="202" y2="18" stroke="#D9A043" strokeWidth="6" strokeLinecap="round" />
      <line x1="188" y1="26" x2="180" y2="60" stroke="#94A3B8" strokeWidth="2.2" />
      <line x1="188" y1="26" x2="198" y2="60" stroke="#94A3B8" strokeWidth="2.2" />
      <rect x="0" y="59" width="220" height="13" fill="#1B2242" />
    </svg>
  );
}

/**
 * Full-bleed illustrated button container with guaranteed >=4.5:1 gradient text scrim.
 */
export function StyleSwatchButton({
  label,
  selected,
  disabled = false,
  accentTone = "coral",
  onClick,
  artwork,
  dataAttr,
  className = "",
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  accentTone?: "gold" | "white" | "coral";
  onClick: () => void;
  artwork: ReactNode;
  dataAttr?: Record<string, string>;
  className?: string;
}) {
  const selectedBorderClass =
    accentTone === "gold"
      ? "border-[#F5BE58] shadow-[inset_0_1px_0_rgba(250,247,242,0.18),0_0_0_1px_rgba(217,75,43,0.75),0_8px_20px_rgba(217,75,43,0.3)]"
      : accentTone === "white"
        ? "border-[#FAF7F2] shadow-[inset_0_1px_0_rgba(250,247,242,0.18),0_0_0_1px_rgba(245,190,88,0.65),0_8px_22px_rgba(0,0,0,0.42)]"
        : "border-[#D94B2B] shadow-[inset_0_1px_0_rgba(250,247,242,0.18),0_0_0_1px_rgba(245,190,88,0.5),0_8px_20px_rgba(217,75,43,0.28)]";

  const selectedDotClass =
    accentTone === "gold"
      ? "bg-[#F5BE58] shadow-[0_0_8px_rgba(245,190,88,0.85)]"
      : accentTone === "white"
        ? "bg-[#FAF7F2] shadow-[0_0_8px_rgba(250,247,242,0.85)]"
        : "bg-[#D94B2B] shadow-[0_0_8px_rgba(217,75,43,0.85)]";

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      {...dataAttr}
      className={`group kuro-hw-press relative flex min-h-[54px] w-full items-end overflow-hidden rounded-[var(--kuro-radius-md)] border text-left transition-[border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B2B] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
        selected ? selectedBorderClass : "border-[#FAF7F2]/12 hover:border-[#FAF7F2]/35"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
          selected ? "opacity-85" : "opacity-50 group-hover:opacity-80"
        }`}
      >
        {artwork}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(95deg, rgba(11,9,14,0.92) 0%, rgba(11,9,14,0.7) 56%, rgba(11,9,14,0.2) 100%)",
        }}
      />
      <span className="relative z-10 flex w-full items-center justify-between gap-1.5 px-2.5 py-2">
        <span className="text-xs font-bold leading-tight text-[#FAF7F2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {label}
        </span>
        {selected ? (
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${selectedDotClass}`}
          />
        ) : null}
      </span>
    </button>
  );
}
