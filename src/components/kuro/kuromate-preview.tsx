"use client";

import { useRef, useState, type CSSProperties } from "react";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  resolvePreviewCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioBackdrop,
  type StudioCameraPreview,
  type StudioCastStyle,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";
import { StudioPortraitStage } from "@/components/kuro/studio/studio-portrait-stage";
import { StudioPreviewModal } from "@/components/kuro/studio/studio-preview-modal";

/** Canonical Kuromate identity -> placeholder display palette. */
const IDENTITY_TINT: Readonly<Record<KuromateIdentityProfileId, { body: string; accent: string }>> = {
  kuromate_maya_v1: { body: "#1E4ED8", accent: "#38E8FF" },
  kuromate_leo_v1: { body: "#D97706", accent: "#F5BE58" },
  kuromate_sam_v1: { body: "#059669", accent: "#7CE3B0" },
  kuromate_guest_01_v1: { body: "#7C3AED", accent: "#C4B5FD" },
  kuromate_guest_02_v1: { body: "#BE123C", accent: "#FDA4AF" },
  kuromate_guest_03_v1: { body: "#0E7490", accent: "#67E8F9" },
};

function resolveTint(voiceId: string, index: number) {
  if ((KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(voiceId)) {
    return IDENTITY_TINT[hostVoiceFallback(voiceId)];
  }
  const fallback = KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length];
  return IDENTITY_TINT[fallback];
}

function hostVoiceFallback(voiceId: string): KuromateIdentityProfileId {
  return voiceId as KuromateIdentityProfileId;
}

const BACKDROP_GRADIENTS: Readonly<Record<StudioBackdrop, string>> = {
  "classic-studio":
    "radial-gradient(65% 70% at 50% 16%, oklch(0.42 0.06 50 / 0.34), oklch(0.16 0.015 48 / 0.94) 76%)",
  classroom:
    "radial-gradient(68% 72% at 50% 18%, oklch(0.36 0.05 155 / 0.34), oklch(0.17 0.02 155 / 0.94) 78%)",
  forest:
    "radial-gradient(66% 74% at 50% 14%, oklch(0.38 0.075 162 / 0.36), oklch(0.14 0.022 162 / 0.95) 78%)",
  "noir-lounge":
    "radial-gradient(64% 68% at 50% 20%, oklch(0.34 0.03 255 / 0.3), oklch(0.11 0.008 255 / 0.97) 75%)",
  observatory:
    "radial-gradient(68% 74% at 50% 16%, oklch(0.36 0.08 258 / 0.38), oklch(0.12 0.024 260 / 0.96) 78%)",
};

function ExpandGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11.25 3.25h3.5v3.5M14.75 3.25l-4.25 4.25M6.75 14.75h-3.5v-3.5M3.25 14.75l4.25-4.25" />
    </svg>
  );
}

function BackdropMotif({ backdrop }: { backdrop: StudioBackdrop }) {
  if (backdrop === "classroom") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-3 h-14 rounded-lg border border-emerald-200/15 bg-emerald-950/35"
      >
        <div className="mx-3 mt-2.5 h-1.5 w-16 rounded-full bg-white/15" />
        <div className="mx-3 mt-1.5 h-1.5 w-24 rounded-full bg-white/10" />
      </div>
    );
  }
  if (backdrop === "forest") {
    return (
      <svg
        viewBox="0 0 280 90"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-2 h-24 w-full opacity-35"
        fill="none"
      >
        <path d="M22 86L38 36L54 86H22Z" fill="#1F4D3F" />
        <path d="M52 86L66 44L80 86H52Z" fill="#2A6351" />
        <path d="M204 86L220 34L236 86H204Z" fill="#1F4D3F" />
        <path d="M234 86L248 46L262 86H234Z" fill="#2A6351" />
      </svg>
    );
  }
  if (backdrop === "noir-lounge") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-22"
        style={{
          backgroundImage:
            "repeating-linear-gradient(12deg, transparent 0 12px, rgba(255, 224, 178, 0.14) 12px 14px)",
        }}
      />
    );
  }
  if (backdrop === "observatory") {
    return (
      <svg
        viewBox="0 0 280 100"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        fill="none"
      >
        <circle cx="48" cy="24" r="1.4" fill="#E0F2FE" />
        <circle cx="96" cy="18" r="1.1" fill="#BAE6FD" />
        <circle cx="152" cy="14" r="1.6" fill="#FDE68A" />
        <circle cx="212" cy="26" r="1.2" fill="#E0F2FE" />
        <circle cx="244" cy="40" r="1" fill="#BAE6FD" />
        <path
          d="M52 96C52 46 92 14 140 14C188 14 228 46 228 96"
          stroke="rgba(186, 230, 253, 0.14)"
          strokeWidth="1.5"
        />
      </svg>
    );
  }
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-[22%] top-3.5 h-11 rounded-lg border border-white/[0.07] bg-white/[0.02]"
    />
  );
}

function CastHeadAccessory({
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
        className="pointer-events-none absolute -top-2 inset-x-1 flex justify-between"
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
        <span className="h-4 w-2 rounded-full border border-white/25 bg-black/35" />
        <span className="h-4 w-2 rounded-full border border-white/25 bg-black/35" />
      </span>
    );
  }
  if (castStyle === "noir") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2"
      >
        <span className="mx-auto block h-1.5 w-6 rounded-t-sm border-x border-t border-white/30 bg-neutral-900" />
        <span className="block h-1 w-10 rounded-full border border-white/35 bg-neutral-950" />
      </span>
    );
  }
  if (castStyle === "scholar") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1"
      >
        <span className="h-3 w-3 rounded-full border" style={{ borderColor: accent }} />
        <span className="h-3 w-3 rounded-full border" style={{ borderColor: accent }} />
      </span>
    );
  }
  return null;
}

export interface KuromatePreviewProps {
  hostCount: 2 | 3;
  styleConfig?: StudioStyleConfig;
  cameraPreview?: StudioCameraPreview;
  activeHostIndex?: number;
  reducedMotion?: boolean;
  onCameraPreviewChange?: (next: StudioCameraPreview) => void;
  onActiveHostIndexChange?: (idx: number) => void;
  className?: string;
}

/**
 * Shared Live Studio Preview (`WP-012.8 Slice 2.5`).
 * - Desktop (`>= 1024px`): renders real 9:16 portrait broadcast stage (`StudioPortraitStage`) inline
 *   beside Create / Studio panels, plus a 44x44 expand button for fullscreen inspection.
 * - Mobile / Tablet (`< 1024px`): preserves the compact horizontal preview above Create / Studio
 *   wrapped in one semantic button (`Open full 9:16 studio preview`) with a subtle corner hint.
 * Preserves `test:wp-012-6` Checks 6a/6b/6c invariants on `kuromate-preview.tsx`.
 */
export function KuromatePreview({
  hostCount,
  styleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
  cameraPreview = "wide",
  activeHostIndex = 0,
  reducedMotion = false,
  onCameraPreviewChange,
  onActiveHostIndexChange,
  className = "",
}: KuromatePreviewProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const desktopExpandRef = useRef<HTMLButtonElement | null>(null);
  const mobileExpandRef = useRef<HTMLButtonElement | null>(null);
  const activeTriggerRef = useRef<HTMLButtonElement | null>(null);

  const { hosts } = getFixtureByHostCount(hostCount);
  const displayNames = hosts.map((host, idx) =>
    resolveKuromateDisplayName(host, styleConfig.displayNames, idx),
  );
  const summaryText = hosts
    .map((host, idx) => `${displayNames[idx]} (${host.role})`)
    .join(" · ");

  const firstHost = hosts[0];
  const cameraInstruction = resolvePreviewCameraInstruction({
    preview: cameraPreview,
    hostCount,
    artStyle: styleConfig.artStyle,
    focusHostId: firstHost?.id ?? null,
    focusSeat: "left",
  });
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion) as CSSProperties;

  const openFromDesktop = () => {
    activeTriggerRef.current = desktopExpandRef.current;
    setIsModalOpen(true);
  };

  const openFromMobile = () => {
    activeTriggerRef.current = mobileExpandRef.current;
    setIsModalOpen(true);
  };

  return (
    <section
      aria-label="Live studio preview"
      data-kuro-slot="studio-preview"
      data-cast-count={hosts.length}
      data-art-style={styleConfig.artStyle}
      data-studio-backdrop={styleConfig.backdrop}
      data-cast-style={styleConfig.castStyle}
      data-camera-preview={cameraPreview}
      className={`rounded-[var(--kuro-radius-xl)] border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-3.5 pt-3.5 pb-3 text-[var(--kuro-studio-ink)] sm:px-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold text-[var(--kuro-studio-ink)]">
            Live Studio Preview
          </h2>
          <p className="text-xs text-[var(--kuro-studio-ink-muted)]">
            Changes update your Kuromate stage immediately.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono-kuro rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--kuro-studio-ink)]">
            {hosts.length} Kuromates
          </span>

          <button
            ref={desktopExpandRef}
            type="button"
            onClick={openFromDesktop}
            aria-label="Open full studio preview"
            data-kuro-preview-expand-desktop="true"
            className="kuro-interactive hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] lg:inline-flex"
          >
            <ExpandGlyph />
          </button>
        </div>
      </div>

      {/* Desktop (`>= 1024px`) inline 9:16 portrait stage sized safely inside viewport height */}
      <div className="mt-3 hidden justify-center lg:flex">
        <div style={{ width: "min(100%, calc((100dvh - 276px) * 9 / 16))" }}>
          <StudioPortraitStage
            hostCount={hostCount}
            styleConfig={styleConfig}
            cameraPreview={cameraPreview}
            activeHostIndex={activeHostIndex}
            reducedMotion={reducedMotion}
          />
        </div>
      </div>

      {/* Mobile & Tablet (`< 1024px`) compact tappable stage opening fullscreen 9:16 modal */}
      <button
        ref={mobileExpandRef}
        type="button"
        onClick={openFromMobile}
        aria-label="Open full 9:16 studio preview"
        data-kuro-preview-expand-mobile="true"
        className="kuro-interactive group mt-3 block w-full rounded-[var(--kuro-radius-md)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] lg:hidden"
      >
        <div
          aria-hidden="true"
          style={cameraVars}
          className={`kuro-studio-stage kuro-art-${styleConfig.artStyle} relative overflow-hidden rounded-[var(--kuro-radius-md)] border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] transition-colors group-hover:border-[var(--kuro-studio-border-strong)]`}
        >
          <div
            className="kuro-studio-camera-bg pointer-events-none absolute inset-0"
            style={{ background: BACKDROP_GRADIENTS[styleConfig.backdrop] }}
          >
            <BackdropMotif backdrop={styleConfig.backdrop} />
          </div>

          {styleConfig.artStyle === "risograph" ? (
            <div
              aria-hidden="true"
              className="kuro-art-risograph-grain pointer-events-none absolute inset-0"
            />
          ) : null}

          <div className="kuro-studio-camera-rig relative">
            {cameraPreview === "visual" ? (
              <div className="pointer-events-none absolute top-3 right-3 z-10 flex h-16 w-[38%] flex-col justify-between rounded-lg border border-dashed border-[var(--kuro-studio-cyan)]/45 bg-black/35 p-2">
                <span className="block h-1.5 w-10 rounded-full bg-[var(--kuro-studio-cyan)]/60" />
                <div className="flex items-end gap-1">
                  <span className="h-3 w-2 rounded-t-xs bg-[var(--kuro-studio-cyan)]/40" />
                  <span className="h-5 w-2 rounded-t-xs bg-[var(--kuro-studio-cyan)]/65" />
                  <span className="h-4 w-2 rounded-t-xs bg-[var(--kuro-studio-cyan)]/50" />
                </div>
              </div>
            ) : null}

            <div className="kuro-studio-camera-fg relative flex items-end justify-center gap-6 px-4 pt-9 pb-0 sm:gap-10">
              {hosts.map((host, idx) => {
                const tint = resolveTint(host.voiceId, idx);
                const elevated = hosts.length === 3 && idx === 1;
                return (
                  <div
                    key={host.id}
                    className={`flex flex-col items-center ${elevated ? "-translate-y-1.5" : ""}`}
                    title={`${displayNames[idx]} — ${host.role}`}
                  >
                    {/* Head (`h-9 w-11` invariant preserved for WP-012.6 Check 6b) */}
                    <div
                      className={`kuro-studio-host-head relative flex h-9 w-11 items-center justify-center rounded-[42%] border-2 border-white/25 sm:h-11 sm:w-14 ${
                        styleConfig.artStyle === "paper-cutout"
                          ? "shadow-[0_6px_0_rgba(0,0,0,0.32),inset_0_-3px_6px_rgba(0,0,0,0.35)]"
                          : "shadow-[inset_0_-3px_6px_rgba(0,0,0,0.35)]"
                      }`}
                      style={{ backgroundColor: tint.body }}
                    >
                      <CastHeadAccessory castStyle={styleConfig.castStyle} accent={tint.accent} />
                      <div className="flex gap-2">
                        <span
                          className="h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2"
                          style={{
                            backgroundColor: tint.accent,
                            boxShadow: `0 0 6px ${tint.accent}`,
                          }}
                        />
                        <span
                          className="h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2"
                          style={{
                            backgroundColor: tint.accent,
                            boxShadow: `0 0 6px ${tint.accent}`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Torso */}
                    <div
                      className="-mt-px h-8 w-10 rounded-t-lg border-x-2 border-t-2 border-white/20 sm:h-10 sm:w-13"
                      style={{ backgroundColor: tint.body }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Desk surface */}
            <div className="relative h-3 w-full border-t-2 border-white/15 bg-[var(--kuro-studio-surface-hi)]" />
          </div>

          {/* Quiet high-contrast corner hint pill inside compact frame */}
          <span className="pointer-events-none absolute right-2 bottom-2.5 z-20 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-xs">
            <span aria-hidden="true">⤢</span> Full preview
          </span>
        </div>
      </button>

      <p className="mt-2 truncate text-center text-xs font-medium text-[var(--kuro-studio-ink)]">
        {summaryText}
      </p>

      <StudioPreviewModal
        isOpen={isModalOpen}
        hostCount={hostCount}
        styleConfig={styleConfig}
        cameraPreview={cameraPreview}
        activeHostIndex={activeHostIndex}
        reducedMotion={reducedMotion}
        triggerRef={activeTriggerRef}
        onCameraPreviewChange={onCameraPreviewChange}
        onActiveHostIndexChange={onActiveHostIndexChange}
        onClose={() => setIsModalOpen(false)}
      />
    </section>
  );
}
