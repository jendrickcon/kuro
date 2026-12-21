"use client";

export interface KuroLogoMarkProps {
  className?: string;
  size?: number;
}

/**
 * Reusable full-bleed fluffy 3D Kuro face emblem sourced from `public/kuro-192.png`
 * (captured directly from the live procedural Plush Three.js Kuro rig).
 */
export function KuroLogoMark({ className = "h-7 w-7 shrink-0", size }: KuroLogoMarkProps) {
  return (
    <span
      aria-hidden="true"
      style={size ? { width: size, height: size } : undefined}
      className={`inline-flex overflow-hidden rounded-[22%] bg-[#181310] ring-1 ring-[#FAF7F2]/14 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/kuro-192.png"
        alt=""
        aria-hidden="true"
        width={size ?? 28}
        height={size ?? 28}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
