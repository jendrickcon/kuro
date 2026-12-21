"use client";

import { useId } from "react";

export interface KuroLogoMarkProps {
  className?: string;
  size?: number;
}

/**
 * Reusable Kuro Fluffy Face vector emblem matching `src/app/icon.svg`, `public/icon.svg`,
 * and generated `kuro-192.png` / `kuro-512.png` PWA icons.
 */
export function KuroLogoMark({ className = "h-7 w-7 shrink-0", size }: KuroLogoMarkProps) {
  const uid = useId().replace(/:/g, "");
  const headGradId = `kuro-logo-head-${uid}`;
  const glowGradId = `kuro-logo-glow-${uid}`;
  const earcupGradId = `kuro-logo-cup-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={glowGradId} cx="50%" cy="46%" r="46%">
          <stop offset="0%" stopColor="#59B5FF" stopOpacity="0.22" />
          <stop offset="68%" stopColor="#F5C056" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#1B1613" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={headGradId} x1="32" y1="18" x2="32" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8F3EA" />
          <stop offset="72%" stopColor="#EFE7D8" />
          <stop offset="100%" stopColor="#D7CBB6" />
        </linearGradient>
        <linearGradient id={earcupGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#85CCFF" />
          <stop offset="52%" stopColor="#59B5FF" />
          <stop offset="100%" stopColor="#2B7AD4" />
        </linearGradient>
      </defs>

      {/* Warm dark rounded-squircle badge */}
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="15"
        fill="#1B1613"
        stroke="#FAF7F2"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />
      <rect x="2" y="2" width="60" height="60" rx="14.5" fill={`url(#${glowGradId})`} />

      {/* Subtle gold floating bottom ring cue */}
      <ellipse
        cx="32"
        cy="54.2"
        rx="11.5"
        ry="2.6"
        stroke="#F5C056"
        strokeWidth="2.3"
        strokeOpacity="0.95"
      />

      {/* Sculpted navy cat-ear headphones */}
      <path
        d="M17.5 22 L15 11.2 C14.6 9.3 16.5 7.9 18.2 8.9 L26.5 13.7 Z"
        fill="#1F3568"
      />
      <path d="M18.6 18.6 L17.3 12.1 L23.2 15.3 Z" fill="#0F1B3B" />
      <path
        d="M46.5 22 L49 11.2 C49.4 9.3 47.5 7.9 45.8 8.9 L37.5 13.7 Z"
        fill="#1F3568"
      />
      <path d="M45.4 18.6 L46.7 12.1 L40.8 15.3 Z" fill="#0F1B3B" />

      {/* Headphone arch band */}
      <path
        d="M13 33 C13 18.5 21 12.2 32 12.2 C43 12.2 51 18.5 51 33"
        stroke="#1F3568"
        strokeWidth="6.2"
        strokeLinecap="round"
      />
      <path
        d="M16.5 25.5 C19.5 17.5 25.2 13.8 32 13.8 C38.8 13.8 44.5 17.5 47.5 25.5"
        stroke="#4B79D9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />

      {/* Metallic ear-stem cradles */}
      <rect x="13" y="34" width="5" height="9" rx="2.5" fill="#2A4482" />
      <rect x="46" y="34" width="5" height="9" rx="2.5" fill="#2A4482" />

      {/* Side sky-blue earcups */}
      <rect x="6.5" y="26.5" width="9" height="16.5" rx="4.5" fill={`url(#${earcupGradId})`} />
      <rect x="8.6" y="29" width="2.2" height="8" rx="1.1" fill="#D4EEFF" fillOpacity="0.72" />
      <rect x="48.5" y="26.5" width="9" height="16.5" rx="4.5" fill={`url(#${earcupGradId})`} />
      <rect x="53.2" y="29" width="2.2" height="8" rx="1.1" fill="#D4EEFF" fillOpacity="0.72" />

      {/* Warm cream rounded plush head */}
      <rect x="15" y="18.2" width="34" height="30.2" rx="13.5" fill={`url(#${headGradId})`} />
      <path
        d="M23.2 20.1 Q32 18.8 40.8 20.1"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeOpacity="0.58"
      />

      {/* Signature 3 tiny top vents */}
      <rect x="27" y="21.1" width="2" height="3.1" rx="1" fill="#1F3568" fillOpacity="0.82" />
      <rect x="31" y="20.7" width="2" height="3.5" rx="1" fill="#1F3568" fillOpacity="0.82" />
      <rect x="35" y="21.1" width="2" height="3.1" rx="1" fill="#1F3568" fillOpacity="0.82" />

      {/* Dark rounded screen visor */}
      <rect
        x="19.5"
        y="25.8"
        width="25"
        height="16.6"
        rx="6.6"
        fill="#171D28"
        stroke="#0D121A"
        strokeWidth="1.2"
      />

      {/* Subtle coral studio cheek pips */}
      <circle cx="22.8" cy="36.2" r="1.1" fill="#FF7849" fillOpacity="0.78" />
      <circle cx="41.2" cy="36.2" r="1.1" fill="#FF7849" fillOpacity="0.78" />

      {/* Glowing cyan eyes */}
      <rect x="24.2" y="29.4" width="5.2" height="5.4" rx="2.6" fill="#5CEEFF" />
      <circle cx="25.9" cy="31" r="1.1" fill="#E8FDFF" />
      <rect x="34.6" y="29.4" width="5.2" height="5.4" rx="2.6" fill="#5CEEFF" />
      <circle cx="36.3" cy="31" r="1.1" fill="#E8FDFF" />

      {/* Signature wavy cyan smile */}
      <path
        d="M25.6 37.3 Q28.8 40.3 32 37.5 Q35.2 40.3 38.4 37.3"
        stroke="#5CEEFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tiny warm chin collar dot */}
      <rect x="29.6" y="45.1" width="4.8" height="1.9" rx="0.95" fill="#90A4BE" />
    </svg>
  );
}
