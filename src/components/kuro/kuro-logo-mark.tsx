"use client";

export interface KuroLogoMarkProps {
  className?: string;
  size?: number;
}

/**
 * Reusable full-bleed stylized Kuro-face square app emblem sourced from `public/kuro-192.png`
 * (matching `src/app/icon.svg`, `public/icon.svg`, and `public/kuro-512.png`).
 */
export function KuroLogoMark({ className = "h-7 w-7 shrink-0", size }: KuroLogoMarkProps) {
  return (
    <span
      aria-hidden="true"
      style={size ? { width: size, height: size } : undefined}
      className={`inline-flex overflow-hidden rounded-[24%] bg-[#EFE8DA] ring-1 ring-[#FAF7F2]/16 ${className}`}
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
