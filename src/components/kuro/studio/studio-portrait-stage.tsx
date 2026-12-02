"use client";

import type { CSSProperties } from "react";
import type { Host } from "@contracts/episode.schema";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import { resolveStudioSeat, type StudioSeat } from "@/lib/experience/editorial-shot-selector";
import {
  resolvePreviewCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  getFocusSeatCrop,
  getVisualRoomCrop,
  getWideSeatCrop,
  resolveSeatForHostIndex,
} from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioArtStyle,
  type StudioCameraPreview,
  type StudioCastStyle,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";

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

function CastAccessoryOverlay({
  castStyle,
  accent,
  size = "md",
}: {
  castStyle: StudioCastStyle;
  accent: string;
  size?: "sm" | "md" | "lg";
}) {
  if (castStyle === "cat") {
    const earSize = size === "lg" ? "h-3.5 w-3.5" : size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 inset-x-2 flex justify-between"
      >
        <span className={`${earSize} rotate-45 rounded-tl-xs border-t border-l border-white/30 bg-inherit`} />
        <span className={`${earSize} rotate-45 rounded-tl-xs border-t border-l border-white/30 bg-inherit`} />
      </span>
    );
  }
  if (castStyle === "dog") {
    const earSize = size === "lg" ? "h-7 w-2.5" : size === "sm" ? "h-4.5 w-2" : "h-5.5 w-2";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 -inset-x-2 flex justify-between"
      >
        <span className={`${earSize} rounded-full border border-white/25 bg-black/40`} />
        <span className={`${earSize} rounded-full border border-white/25 bg-black/40`} />
      </span>
    );
  }
  if (castStyle === "noir") {
    const crown = size === "lg" ? "h-2.5 w-11" : "h-1.5 w-7";
    const brim = size === "lg" ? "h-1.5 w-16" : "h-1 w-12";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2"
      >
        <span className={`mx-auto block rounded-t-sm border-x border-t border-white/30 bg-neutral-900 ${crown}`} />
        <span className={`block rounded-full border border-white/35 bg-neutral-950 ${brim}`} />
      </span>
    );
  }
  if (castStyle === "scholar") {
    const lens = size === "lg" ? "h-5.5 w-5.5" : size === "sm" ? "h-3.5 w-3.5" : "h-4.5 w-4.5";
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2"
      >
        <span className={`${lens} rounded-full border-2`} style={{ borderColor: accent }} />
        <span className={`${lens} rounded-full border-2`} style={{ borderColor: accent }} />
      </span>
    );
  }
  return null;
}

function StudioMicBoom({ side }: { side: StudioSeat }) {
  if (side === "center") {
    return (
      <div
        aria-hidden="true"
        data-studio-mic-boom="center"
        className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center"
      >
        <div className="h-3.5 w-2 rounded-full border border-white/20 bg-neutral-900" />
        <div className="h-2.5 w-0.5 bg-neutral-500/80" />
      </div>
    );
  }

  return (
    <svg
      aria-hidden="true"
      data-studio-mic-boom={side}
      viewBox="0 0 60 44"
      className={`pointer-events-none absolute bottom-2 z-20 h-11 w-14 opacity-90 ${
        side === "left" ? "left-2" : "right-2 -scale-x-100"
      }`}
      fill="none"
    >
      <path d="M6 42 L20 20 L34 14" stroke="#64748B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="33" y="8" width="12" height="7" rx="3.5" transform="rotate(14 33 8)" fill="#0F172A" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
    </svg>
  );
}

type PortraitScaleClass = "row2" | "row3" | "solo" | "visual";

function PortraitKuromateFigure({
  host,
  index,
  castStyle,
  artStyle,
  scaleClass = "visual",
  facingBias = "center",
}: {
  host: Host;
  index: number;
  castStyle: StudioCastStyle;
  artStyle: StudioArtStyle;
  scaleClass?: PortraitScaleClass;
  facingBias?: "right" | "center" | "left";
}) {
  const tint = resolveHostTint(host, index);
  const headClass =
    scaleClass === "solo"
      ? "h-[116px] w-[140px] sm:h-[126px] sm:w-[152px]"
      : scaleClass === "row2"
        ? "h-[76px] w-[92px] sm:h-[82px] sm:w-[98px]"
        : scaleClass === "row3"
          ? "h-[56px] w-[68px] sm:h-[60px] sm:w-[74px]"
          : "h-[50px] w-[60px]";
  const torsoClass =
    scaleClass === "solo"
      ? "h-[92px] w-[132px] sm:h-[100px] sm:w-[144px]"
      : scaleClass === "row2"
        ? "h-[56px] w-[84px] sm:h-[62px] sm:w-[90px]"
        : scaleClass === "row3"
          ? "h-[40px] w-[62px] sm:h-[44px] sm:w-[66px]"
          : "h-[38px] w-[54px]";
  const eyeClass =
    scaleClass === "solo"
      ? "h-3.5 w-3.5"
      : scaleClass === "row2"
        ? "h-2.5 w-2.5"
        : "h-2 w-2";
  const accessorySize = scaleClass === "solo" ? "lg" : scaleClass === "row2" ? "md" : "sm";
  const eyeShift =
    facingBias === "right"
      ? "translate-x-1"
      : facingBias === "left"
        ? "-translate-x-1"
        : "";

  return (
    <div className="flex flex-col items-center">
      <div
        data-kuro-portrait-head="true"
        className={`kuro-studio-host-head relative flex items-center justify-center rounded-[42%] border-2 border-white/25 ${headClass} ${
          artStyle === "paper-cutout"
            ? "shadow-[0_6px_0_rgba(0,0,0,0.34),inset_0_-3px_6px_rgba(0,0,0,0.35)]"
            : "shadow-[inset_0_-3px_6px_rgba(0,0,0,0.35)]"
        }`}
        style={{ backgroundColor: tint.body }}
      >
        <CastAccessoryOverlay castStyle={castStyle} accent={tint.accent} size={accessorySize} />
        <div
          className={`flex ${scaleClass === "solo" ? "gap-4" : scaleClass === "row2" ? "gap-3" : "gap-2"} ${eyeShift}`}
        >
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
            : "border-white/15 bg-[var(--kuro-studio-surface)]/92"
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
 * Shared pure CSS/SVG 9:16 portrait broadcast stage (`WP-012.8 Slice 2.5B`).
 * Renders stacked seat-cropped camera feeds from one 600x180 shared procedural room per backdrop,
 * enlarged readable Kuromates, studio desk & mic continuity, and display-name-only labels.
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
  const focusCrop = getFocusSeatCrop(focusSeat);
  const visualCrop = getVisualRoomCrop();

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
            const seat = resolveSeatForHostIndex(hostCount, idx);
            const crop = getWideSeatCrop(hostCount, seat);
            const seatMarginStyle: CSSProperties = {
              paddingLeft: seat === "right" ? "10%" : "0%",
              paddingRight: seat === "left" ? "10%" : "0%",
            };

            return (
              <div
                key={host.id}
                data-portrait-cam-row={idx}
                data-room-seat={seat}
                data-room-crop={`${crop.x},${crop.y},${crop.width},${crop.height}`}
                className={`relative flex flex-col justify-end overflow-hidden ${
                  idx > 0 ? "kuro-portrait-cam-divider" : ""
                }`}
              >
                <StudioPanoramicRoom
                  backdrop={styleConfig.backdrop}
                  artStyle={styleConfig.artStyle}
                  crop={crop}
                />

                {/* Angled key spotlight matching seat perspective */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      crop.keyLightSide === "left"
                        ? "linear-gradient(108deg, rgba(255,214,170,0.09) 0%, transparent 56%)"
                        : crop.keyLightSide === "right"
                          ? "linear-gradient(252deg, rgba(56,232,255,0.08) 0%, transparent 56%)"
                          : "radial-gradient(65% 65% at 50% 15%, rgba(255,235,205,0.08), transparent 70%)",
                  }}
                />

                <div
                  style={seatMarginStyle}
                  className="relative z-10 flex flex-col items-center justify-end"
                >
                  <PortraitKuromateFigure
                    host={host}
                    index={idx}
                    castStyle={styleConfig.castStyle}
                    artStyle={styleConfig.artStyle}
                    scaleClass={hosts.length === 3 ? "row3" : "row2"}
                    facingBias={crop.facingBias}
                  />
                </div>

                <StudioMicBoom side={crop.micBoomSide} />

                {/* Continuous desk ledge */}
                <div
                  data-studio-desk-ledge="true"
                  className="relative z-10 h-3.5 w-full shrink-0 border-t border-white/15 bg-[var(--kuro-studio-surface-hi)]"
                />

                {/* Name-only caption pill */}
                <div className="pointer-events-none absolute bottom-3 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/72 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: resolveHostTint(host, idx).accent }}
                  />
                  <span>{name}</span>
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
          data-room-seat={focusSeat}
          data-room-crop={`${focusCrop.x},${focusCrop.y},${focusCrop.width},${focusCrop.height}`}
          className="relative flex h-full w-full flex-col justify-end overflow-hidden"
        >
          <div className="kuro-studio-camera-bg pointer-events-none absolute inset-0">
            <StudioPanoramicRoom
              backdrop={styleConfig.backdrop}
              artStyle={styleConfig.artStyle}
              crop={focusCrop}
            />
          </div>

          <div
            className="kuro-studio-camera-rig relative z-10 flex flex-1 flex-col items-center justify-end pb-0"
            style={{ transformOrigin: "50% 68%" }}
          >
            <div className="kuro-studio-camera-fg flex flex-col items-center">
              <PortraitKuromateFigure
                host={activeHost}
                index={safeHostIdx}
                castStyle={styleConfig.castStyle}
                artStyle={styleConfig.artStyle}
                scaleClass="solo"
                facingBias={focusCrop.facingBias}
              />
            </div>
          </div>

          <StudioMicBoom side={focusCrop.micBoomSide} />

          <div
            data-studio-desk-ledge="true"
            className="relative z-20 h-14 w-full shrink-0 border-t-2 border-white/15 bg-[var(--kuro-studio-surface-hi)]"
          />

          {/* Lower-third solo speaker caption — display name only */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-30 flex items-center gap-2 rounded-xl border border-white/15 bg-black/75 px-3 py-2 backdrop-blur-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: resolveHostTint(activeHost, safeHostIdx).accent }}
            />
            <span className="truncate font-display text-sm font-bold text-white">
              {displayNames[safeHostIdx]}
            </span>
          </div>
        </div>
      ) : null}

      {/* 3. VISUAL: Editorial Visual-Explanation Split (Upper ~58% Visual + Lower ~42% Cast) */}
      {cameraPreview === "visual" ? (
        <div
          data-room-crop={`${visualCrop.x},${visualCrop.y},${visualCrop.width},${visualCrop.height}`}
          className="relative flex h-full w-full flex-col justify-between overflow-hidden"
        >
          <StudioPanoramicRoom
            backdrop={styleConfig.backdrop}
            artStyle={styleConfig.artStyle}
            crop={visualCrop}
          />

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
                    scaleClass="visual"
                  />
                </div>
              ))}
            </div>
            <div
              data-studio-desk-ledge="true"
              className="relative flex h-8 items-center justify-center gap-2 border-t-2 border-white/15 bg-[var(--kuro-studio-surface-hi)] px-2.5"
            >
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
