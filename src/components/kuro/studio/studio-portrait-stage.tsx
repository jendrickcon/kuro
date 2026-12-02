"use client";

import type { CSSProperties } from "react";
import type { Host } from "@contracts/episode.schema";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import { resolveStudioSeat } from "@/lib/experience/editorial-shot-selector";
import {
  resolvePreviewCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioArtStyle,
  type StudioBackdrop,
  type StudioCameraPreview,
  type StudioCastStyle,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";

const IDENTITY_TINT: Readonly<Record<KuromateIdentityProfileId, { body: string; accent: string }>> = {
  kuromate_maya_v1: { body: "#1E4ED8", accent: "#38E8FF" },
  kuromate_leo_v1: { body: "#D97706", accent: "#F5BE58" },
  kuromate_sam_v1: { body: "#059669", accent: "#7CE3B0" },
  kuromate_guest_01_v1: { body: "#7C3AED", accent: "#C4B5FD" },
  kuromate_guest_02_v1: { body: "#BE123C", accent: "#FDA4AF" },
  kuromate_guest_03_v1: { body: "#0E7490", accent: "#67E8F9" },
};

function resolveHostTint(host: Host, index: number) {
  if ((KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(host.voiceId)) {
    return IDENTITY_TINT[host.voiceId as KuromateIdentityProfileId];
  }
  const fallback = KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length];
  return IDENTITY_TINT[fallback];
}

const PORTRAIT_BACKDROP_GRADIENTS: Readonly<Record<StudioBackdrop, string>> = {
  "classic-studio":
    "radial-gradient(72% 68% at 50% 18%, oklch(0.42 0.065 50 / 0.4), oklch(0.15 0.015 48 / 0.96) 78%)",
  classroom:
    "radial-gradient(74% 70% at 50% 20%, oklch(0.36 0.055 155 / 0.38), oklch(0.16 0.02 155 / 0.96) 78%)",
  forest:
    "radial-gradient(72% 72% at 50% 16%, oklch(0.38 0.075 162 / 0.42), oklch(0.13 0.022 162 / 0.96) 78%)",
  "noir-lounge":
    "radial-gradient(68% 66% at 50% 22%, oklch(0.34 0.03 255 / 0.34), oklch(0.10 0.008 255 / 0.98) 76%)",
  observatory:
    "radial-gradient(72% 72% at 50% 18%, oklch(0.36 0.085 258 / 0.44), oklch(0.11 0.024 260 / 0.97) 78%)",
};

function ContinuousRoomLayer({
  backdrop,
  cropOffsetX = 0,
  cropOffsetY = 0,
}: {
  backdrop: StudioBackdrop;
  cropOffsetX?: number;
  cropOffsetY?: number;
}) {
  const shiftStyle: CSSProperties = {
    transform: `translate3d(${cropOffsetX}%, ${cropOffsetY}%, 0)`,
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ background: PORTRAIT_BACKDROP_GRADIENTS[backdrop] }}
    >
      <div className="absolute inset-0" style={shiftStyle}>
        {backdrop === "classroom" ? (
          <div className="mx-auto mt-3 h-[58%] w-[82%] rounded-lg border border-emerald-200/18 bg-emerald-950/38 p-2.5">
            <div className="h-1.5 w-16 rounded-full bg-white/18" />
            <div className="mt-2 h-1.5 w-28 rounded-full bg-white/12" />
            <div className="mt-2 h-1.5 w-20 rounded-full bg-white/10" />
          </div>
        ) : backdrop === "forest" ? (
          <svg
            viewBox="0 0 280 140"
            className="h-full w-full opacity-40"
            preserveAspectRatio="none"
            fill="none"
          >
            <path d="M8 135L32 48L56 135H8Z" fill="#1F4D3F" />
            <path d="M44 135L68 58L92 135H44Z" fill="#2A6351" />
            <path d="M188 135L214 44L240 135H188Z" fill="#1F4D3F" />
            <path d="M226 135L248 60L270 135H226Z" fill="#2A6351" />
          </svg>
        ) : backdrop === "noir-lounge" ? (
          <div
            className="absolute inset-0 opacity-24"
            style={{
              backgroundImage:
                "repeating-linear-gradient(12deg, transparent 0 12px, rgba(255, 224, 178, 0.16) 12px 14px)",
            }}
          />
        ) : backdrop === "observatory" ? (
          <svg viewBox="0 0 280 160" className="h-full w-full opacity-60" fill="none">
            <circle cx="44" cy="28" r="1.6" fill="#E0F2FE" />
            <circle cx="96" cy="20" r="1.2" fill="#BAE6FD" />
            <circle cx="152" cy="18" r="1.8" fill="#FDE68A" />
            <circle cx="210" cy="30" r="1.4" fill="#E0F2FE" />
            <circle cx="246" cy="52" r="1.2" fill="#BAE6FD" />
            <path
              d="M36 154C36 72 84 22 140 22C196 22 244 72 244 154"
              stroke="rgba(186, 230, 253, 0.18)"
              strokeWidth="1.5"
            />
          </svg>
        ) : (
          <>
            {/* Classic Studio continuous acoustic slat bays + warm lamp pool */}
            <div className="mx-auto mt-3 flex h-[62%] w-[86%] items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2">
              <div className="h-full w-1/3 rounded border border-white/[0.05] bg-black/20" />
              <div className="h-full w-1/3 rounded border border-white/[0.05] bg-black/20" />
              <div className="h-full w-1/3 rounded border border-white/[0.05] bg-black/20" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CastAccessoryOverlay({
  castStyle,
  accent,
}: {
  castStyle: StudioCastStyle;
  accent: string;
}) {
  if (castStyle === "cat") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 inset-x-1.5 flex justify-between"
      >
        <span className="h-2.5 w-2.5 rotate-45 rounded-tl-xs border-t border-l border-white/30 bg-inherit" />
        <span className="h-2.5 w-2.5 rotate-45 rounded-tl-xs border-t border-l border-white/30 bg-inherit" />
      </span>
    );
  }
  if (castStyle === "dog") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 -inset-x-1.5 flex justify-between"
      >
        <span className="h-4.5 w-2 rounded-full border border-white/25 bg-black/35" />
        <span className="h-4.5 w-2 rounded-full border border-white/25 bg-black/35" />
      </span>
    );
  }
  if (castStyle === "noir") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2"
      >
        <span className="mx-auto block h-1.5 w-7 rounded-t-sm border-x border-t border-white/30 bg-neutral-900" />
        <span className="block h-1 w-11 rounded-full border border-white/35 bg-neutral-950" />
      </span>
    );
  }
  if (castStyle === "scholar") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1.5"
      >
        <span className="h-3.5 w-3.5 rounded-full border" style={{ borderColor: accent }} />
        <span className="h-3.5 w-3.5 rounded-full border" style={{ borderColor: accent }} />
      </span>
    );
  }
  return null;
}

function PortraitKuromateFigure({
  host,
  index,
  castStyle,
  artStyle,
  scaleClass = "default",
}: {
  host: Host;
  index: number;
  castStyle: StudioCastStyle;
  artStyle: StudioArtStyle;
  scaleClass?: "row" | "solo" | "default";
}) {
  const tint = resolveHostTint(host, index);
  const headClass =
    scaleClass === "solo"
      ? "h-20 w-24 sm:h-24 sm:w-28"
      : scaleClass === "row"
        ? "h-12 w-14 sm:h-13 sm:w-16"
        : "h-10 w-12";
  const torsoClass =
    scaleClass === "solo"
      ? "h-16 w-22 sm:h-20 sm:w-26"
      : scaleClass === "row"
        ? "h-9 w-13 sm:h-10 sm:w-14"
        : "h-8 w-11";
  const eyeClass = scaleClass === "solo" ? "h-3 w-3" : "h-2 w-2";

  return (
    <div className="flex flex-col items-center">
      <div
        className={`kuro-studio-host-head relative flex items-center justify-center rounded-[42%] border-2 border-white/25 ${headClass} ${
          artStyle === "paper-cutout"
            ? "shadow-[0_6px_0_rgba(0,0,0,0.34),inset_0_-3px_6px_rgba(0,0,0,0.35)]"
            : "shadow-[inset_0_-3px_6px_rgba(0,0,0,0.35)]"
        }`}
        style={{ backgroundColor: tint.body }}
      >
        <CastAccessoryOverlay castStyle={castStyle} accent={tint.accent} />
        <div className={scaleClass === "solo" ? "flex gap-3.5" : "flex gap-2"}>
          <span
            className={`${eyeClass} rounded-full`}
            style={{ backgroundColor: tint.accent, boxShadow: `0 0 6px ${tint.accent}` }}
          />
          <span
            className={`${eyeClass} rounded-full`}
            style={{ backgroundColor: tint.accent, boxShadow: `0 0 6px ${tint.accent}` }}
          />
        </div>
      </div>

      <div
        className={`-mt-px rounded-t-xl border-x-2 border-t-2 border-white/20 ${torsoClass} ${
          artStyle === "paper-cutout" ? "shadow-[0_4px_0_rgba(0,0,0,0.3)]" : ""
        }`}
        style={{ backgroundColor: tint.body }}
      />
    </div>
  );
}

function VisualStudyChartPanel({ artStyle }: { artStyle: StudioArtStyle }) {
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";

  return (
    <div
      data-portrait-visual-display="true"
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl border p-3 ${
        isRisograph
          ? "border-[#38E8FF]/35 bg-[#121622] shadow-[2px_-2px_0_rgba(56,232,255,0.35),-2px_2px_0_rgba(255,122,77,0.35)]"
          : isPaper
            ? "border-white/20 bg-[var(--kuro-studio-surface)] shadow-[0_8px_0_rgba(0,0,0,0.36)]"
            : "border-white/15 bg-[var(--kuro-studio-surface)]/90"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-wider text-[var(--kuro-studio-cyan)] uppercase">
          Key Tradeoff Model
        </span>
        <span className="font-mono-kuro rounded-full border border-white/15 bg-black/35 px-2 py-0.5 text-[10px] text-[var(--kuro-studio-muted)]">
          Visual cue
        </span>
      </div>

      {/* Illustrative study comparison diagram styled per artStyle */}
      <div className="my-2 grid grid-cols-3 items-end gap-2 px-1">
        <div className="flex flex-col items-center gap-1">
          <div
            className={`w-full rounded-t-md ${
              isRisograph
                ? "h-12 bg-[#38E8FF]/85 shadow-[2px_2px_0_rgba(255,122,77,0.6)]"
                : isPaper
                  ? "h-12 border border-white/25 bg-[#2563EB] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                  : "h-12 bg-[#38E8FF]/80"
            }`}
          />
          <span className="text-[10px] font-medium text-[var(--kuro-studio-muted)]">Study</span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <div
            className={`w-full rounded-t-md ${
              isRisograph
                ? "h-16 bg-[#F5BE58]/90 shadow-[2px_2px_0_rgba(56,232,255,0.5)]"
                : isPaper
                  ? "h-16 border border-white/25 bg-[#D97706] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                  : "h-16 bg-[var(--kuro-studio-accent)]"
            }`}
          />
          <span className="text-[10px] font-medium text-[var(--kuro-studio-ink)]">Shift</span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <div
            className={`w-full rounded-t-md ${
              isRisograph
                ? "h-9 bg-[#7CE3B0]/85 shadow-[2px_2px_0_rgba(255,122,77,0.5)]"
                : isPaper
                  ? "h-9 border border-white/25 bg-[#059669] shadow-[0_4px_0_rgba(0,0,0,0.35)]"
                  : "h-9 bg-[#7CE3B0]/80"
            }`}
          />
          <span className="text-[10px] font-medium text-[var(--kuro-studio-muted)]">Rest</span>
        </div>
      </div>

      <p className="text-[11px] leading-snug text-[var(--kuro-studio-muted)]">
        Contextual diagram docks cleanly above the seated Kuromates.
      </p>
    </div>
  );
}

export interface StudioPortraitStageProps {
  hostCount: 2 | 3;
  styleConfig?: StudioStyleConfig;
  cameraPreview?: StudioCameraPreview;
  activeHostIndex?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Shared pure CSS/SVG 9:16 portrait broadcast stage used by Desktop Inline Preview and the
 * Fullscreen Studio Preview Modal (`WP-012.8 Slice 2.5`).
 */
export function StudioPortraitStage({
  hostCount,
  styleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
  cameraPreview = "wide",
  activeHostIndex = 0,
  reducedMotion = false,
  className = "",
}: StudioPortraitStageProps) {
  const fixtureEpisode = getFixtureByHostCount(hostCount);
  const { hosts } = fixtureEpisode;
  const safeHostIdx = Math.min(Math.max(0, activeHostIndex), Math.max(0, hosts.length - 1));
  const activeHost = hosts[safeHostIdx] ?? hosts[0];
  const displayNames = hosts.map((host, idx) =>
    resolveKuromateDisplayName(host, styleConfig.displayNames, idx),
  );

  const focusSeat = activeHost ? resolveStudioSeat(fixtureEpisode, activeHost.id) : "left";

  const cameraInstruction = resolvePreviewCameraInstruction({
    preview: cameraPreview,
    hostCount,
    artStyle: styleConfig.artStyle,
    focusHostId: activeHost?.id ?? null,
    focusSeat,
  });
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion) as CSSProperties;

  return (
    <div
      data-kuro-portrait-stage="true"
      data-camera-mode={cameraPreview}
      data-art-style={styleConfig.artStyle}
      data-studio-backdrop={styleConfig.backdrop}
      data-cast-style={styleConfig.castStyle}
      data-host-count={hosts.length}
      style={cameraVars}
      className={`kuro-portrait-stage kuro-art-${styleConfig.artStyle} relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] ${className}`}
    >
      {/* Shared Risograph subtle ink grain */}
      {styleConfig.artStyle === "risograph" ? (
        <div
          aria-hidden="true"
          className="kuro-art-risograph-grain pointer-events-none absolute inset-0 z-30"
        />
      ) : null}

      {/* 1. WIDE: Stacked Same-Room Multi-Camera Broadcast (2 rows for 2 hosts, 3 rows for 3 hosts) */}
      {cameraPreview === "wide" ? (
        <div
          data-portrait-wide-grid="true"
          className={`grid h-full w-full ${hosts.length === 3 ? "grid-rows-3" : "grid-rows-2"}`}
        >
          {hosts.map((host, idx) => {
            const name = displayNames[idx];
            const angleShift =
              hosts.length === 2
                ? idx === 0
                  ? -4
                  : 4
                : idx === 0
                  ? -6
                  : idx === 1
                    ? 0
                    : 6;
            const seatOffset =
              hosts.length === 2
                ? idx === 0
                  ? "-translate-x-2"
                  : "translate-x-2"
                : idx === 0
                  ? "-translate-x-2.5"
                  : idx === 2
                    ? "translate-x-2.5"
                    : "translate-x-0";

            return (
              <div
                key={host.id}
                data-portrait-cam-row={idx}
                className={`relative flex flex-col justify-end overflow-hidden ${
                  idx > 0 ? "kuro-portrait-cam-divider" : ""
                }`}
              >
                <ContinuousRoomLayer
                  backdrop={styleConfig.backdrop}
                  cropOffsetX={angleShift}
                  cropOffsetY={(idx - 1) * 8}
                />

                {/* Angled key spotlight unifying left/center/right same-room seats */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      idx % 2 === 0
                        ? "linear-gradient(108deg, rgba(255,214,170,0.08) 0%, transparent 55%)"
                        : "linear-gradient(252deg, rgba(56,232,255,0.06) 0%, transparent 55%)",
                  }}
                />

                <div className={`relative z-10 flex flex-col items-center ${seatOffset}`}>
                  <PortraitKuromateFigure
                    host={host}
                    index={idx}
                    castStyle={styleConfig.castStyle}
                    artStyle={styleConfig.artStyle}
                    scaleClass="row"
                  />
                </div>

                {/* Continuous desk line */}
                <div className="relative z-10 h-2.5 w-full border-t border-white/15 bg-[var(--kuro-studio-surface-hi)]" />

                {/* Restrained lower-edge speaker caption */}
                <div className="pointer-events-none absolute bottom-3 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/68 px-2 py-0.5 text-[11px] font-semibold text-white">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: resolveHostTint(host, idx).accent }}
                  />
                  <span>{name}</span>
                  <span className="text-[10px] font-normal text-white/70">{host.role}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* 2. FOCUS: Full-Frame Solo Speaker Shot (no empty stacked rows) */}
      {cameraPreview === "focus" && activeHost ? (
        <div
          data-portrait-focus-solo="true"
          className="relative flex h-full w-full flex-col justify-end overflow-hidden"
        >
          <div className="kuro-studio-camera-bg pointer-events-none absolute inset-0">
            <ContinuousRoomLayer backdrop={styleConfig.backdrop} cropOffsetX={0} cropOffsetY={0} />
          </div>

          <div
            className="kuro-studio-camera-rig relative z-10 flex flex-1 flex-col items-center justify-center pb-12"
            style={{ transformOrigin: "50% 58%" }}
          >
            <div className="kuro-studio-camera-fg flex flex-col items-center">
              <PortraitKuromateFigure
                host={activeHost}
                index={safeHostIdx}
                castStyle={styleConfig.castStyle}
                artStyle={styleConfig.artStyle}
                scaleClass="solo"
              />
            </div>
          </div>

          <div className="relative z-20 h-14 w-full shrink-0 border-t-2 border-white/15 bg-[var(--kuro-studio-surface-hi)]" />

          {/* Lower-third solo speaker caption */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-30 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/72 px-3 py-2 backdrop-blur-xs">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: resolveHostTint(activeHost, safeHostIdx).accent }}
              />
              <span className="truncate font-display text-sm font-bold text-white">
                {displayNames[safeHostIdx]}
              </span>
            </span>
            <span className="shrink-0 text-xs font-medium text-white/75 capitalize">
              {activeHost.role}
            </span>
          </div>
        </div>
      ) : null}

      {/* 3. VISUAL: Editorial Visual-Explanation Split (Upper ~58% Visual + Lower ~42% Cast) */}
      {cameraPreview === "visual" ? (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden">
          <ContinuousRoomLayer backdrop={styleConfig.backdrop} cropOffsetX={0} cropOffsetY={0} />

          <div className="relative z-10 flex h-[58%] flex-col justify-center p-3">
            <VisualStudyChartPanel artStyle={styleConfig.artStyle} />
          </div>

          <div
            data-portrait-visual-cast="true"
            className="relative z-10 flex h-[42%] flex-col justify-end"
          >
            <div className="flex items-end justify-center gap-3 px-3 pb-0">
              {hosts.map((host, idx) => (
                <div key={host.id} className="flex flex-col items-center gap-1">
                  <PortraitKuromateFigure
                    host={host}
                    index={idx}
                    castStyle={styleConfig.castStyle}
                    artStyle={styleConfig.artStyle}
                    scaleClass="default"
                  />
                </div>
              ))}
            </div>
            <div className="relative flex h-8 items-center justify-center gap-2 border-t-2 border-white/15 bg-[var(--kuro-studio-surface-hi)] px-2.5">
              <p className="truncate text-[11px] font-semibold text-[var(--kuro-studio-ink)]">
                {displayNames.join(" · ")}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
