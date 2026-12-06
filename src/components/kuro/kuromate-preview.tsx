"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { ArtStyleDefs, RISO_PALETTE, StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { StudioPortraitStage } from "@/components/kuro/studio/studio-portrait-stage";
import { StudioPreviewModal } from "@/components/kuro/studio/studio-preview-modal";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import type { SpeechFrameSample } from "@/lib/experience/speech-visemes";
import {
  resolvePreviewCameraInstruction,
  studioCameraToCssVars,
} from "@/lib/experience/studio-camera";
import {
  AUTO_DIRECTOR_CUSTOMIZATION_PAUSE_MS,
  getAutoDirectorPreviewSequence,
  getVisualRoomCrop,
} from "@/lib/experience/studio-room";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const COMPACT_IDLE_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.08,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
};

const COMPACT_SPEAKING_SPEECH: SpeechFrameSample = {
  viseme: "open-ah",
  energy: 0.55,
  headBobY: -1.5,
  headTiltDeg: 1.5,
  gestureAmount: 0.42,
  earBounceDeg: 3.0,
  eyebrowState: "raised",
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

export interface KuromatePreviewProps {
  hostCount: 2 | 3;
  styleConfig?: StudioStyleConfig;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Shared Live Studio Preview (`WP-013A`).
 * Owns the single auto-director preview timer shared between Desktop 9:16 inline stage,
 * Mobile compact stage, and Fullscreen Studio Preview Modal, rendering composed SVG Kuromates
 * and a stage-level `PixelArtCanvas` composite when `pixel-art` is active.
 */
export function KuromatePreview({
  hostCount,
  styleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
  reducedMotion = false,
  className = "",
}: KuromatePreviewProps) {
  const compactDefsUid = useId().replace(/:/g, "");
  const mobilePixelSvgRef = useRef<SVGSVGElement | null>(null);
  const mobilePixelDefsUid = `${compactDefsUid}mpx`;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [directorState, setDirectorState] = useState<{ hostCount: 2 | 3; stepIndex: number }>({
    hostCount,
    stepIndex: 0,
  });

  const sectionRef = useRef<HTMLElement | null>(null);
  const desktopExpandRef = useRef<HTMLButtonElement | null>(null);
  const mobileExpandRef = useRef<HTMLButtonElement | null>(null);
  const activeTriggerRef = useRef<HTMLButtonElement | null>(null);

  const timerRef = useRef<number | null>(null);
  const stepStartedAtRef = useRef<number>(0);
  const scheduledDurationRef = useRef<number>(0);
  const remainingMsRef = useRef<number | null>(null);
  const isInViewRef = useRef<boolean>(true);
  const isModalOpenRef = useRef<boolean>(isModalOpen);
  const prevStepKeyRef = useRef<string>("");
  const prevStyleSigRef = useRef<string>("");

  const sequence = getAutoDirectorPreviewSequence(hostCount);
  const rawStepIndex = directorState.hostCount === hostCount ? directorState.stepIndex : 0;
  const activeStepIndex = reducedMotion ? 0 : rawStepIndex % sequence.length;
  const currentStep = sequence[activeStepIndex] ?? sequence[0];

  const styleSignature = `${styleConfig.artStyle}|${styleConfig.backdrop}|${styleConfig.castStyle}|${styleConfig.displayNames.maya ?? ""}|${styleConfig.displayNames.leo ?? ""}|${styleConfig.displayNames.sam ?? ""}`;
  const stepKey = `${hostCount}:${activeStepIndex}`;

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;

    const clearActiveTimer = (captureRemaining: boolean) => {
      if (timerRef.current === null) return;
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      if (captureRemaining && scheduledDurationRef.current > 0) {
        const elapsed = Date.now() - stepStartedAtRef.current;
        remainingMsRef.current = Math.max(250, scheduledDurationRef.current - elapsed);
      }
    };

    const canAdvance = () =>
      !reducedMotion && !document.hidden && (isInViewRef.current || isModalOpenRef.current);

    const scheduleStep = (delayMs: number) => {
      clearActiveTimer(false);
      if (!canAdvance()) return;
      stepStartedAtRef.current = Date.now();
      scheduledDurationRef.current = delayMs;
      remainingMsRef.current = null;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        remainingMsRef.current = null;
        setDirectorState((prev) => {
          const prevIdx = prev.hostCount === hostCount ? prev.stepIndex : 0;
          return {
            hostCount,
            stepIndex: (prevIdx + 1) % sequence.length,
          };
        });
      }, delayMs);
    };

    if (reducedMotion) {
      clearActiveTimer(false);
      remainingMsRef.current = null;
      prevStepKeyRef.current = stepKey;
      prevStyleSigRef.current = styleSignature;
      if (rawStepIndex !== 0) {
        const rafId = window.requestAnimationFrame(() => {
          setDirectorState({ hostCount, stepIndex: 0 });
        });
        return () => {
          window.cancelAnimationFrame(rafId);
          clearActiveTimer(false);
        };
      }
      return () => clearActiveTimer(false);
    }

    const stepChanged = prevStepKeyRef.current !== stepKey;
    const styleChanged =
      prevStyleSigRef.current !== "" && prevStyleSigRef.current !== styleSignature;
    prevStepKeyRef.current = stepKey;
    prevStyleSigRef.current = styleSignature;

    if (styleChanged) {
      if (canAdvance()) {
        scheduleStep(AUTO_DIRECTOR_CUSTOMIZATION_PAUSE_MS);
      } else {
        clearActiveTimer(false);
        remainingMsRef.current = AUTO_DIRECTOR_CUSTOMIZATION_PAUSE_MS;
      }
    } else if (stepChanged) {
      remainingMsRef.current = currentStep.durationMs;
      if (canAdvance()) {
        scheduleStep(currentStep.durationMs);
      } else {
        clearActiveTimer(false);
      }
    } else if (canAdvance()) {
      if (timerRef.current === null) {
        scheduleStep(remainingMsRef.current ?? currentStep.durationMs);
      }
    } else {
      clearActiveTimer(true);
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearActiveTimer(true);
      } else if (canAdvance() && timerRef.current === null) {
        scheduleStep(remainingMsRef.current ?? currentStep.durationMs);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && sectionRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          const nextInView = Boolean(entry?.isIntersecting);
          if (nextInView === isInViewRef.current) return;
          isInViewRef.current = nextInView;
          if (!canAdvance()) {
            clearActiveTimer(true);
          } else if (timerRef.current === null) {
            scheduleStep(remainingMsRef.current ?? currentStep.durationMs);
          }
        },
        { threshold: 0.15 },
      );
      observer.observe(sectionRef.current);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      observer?.disconnect();
    };
  }, [
    activeStepIndex,
    currentStep.durationMs,
    hostCount,
    isModalOpen,
    rawStepIndex,
    reducedMotion,
    sequence.length,
    stepKey,
    styleSignature,
  ]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const { hosts } = getFixtureByHostCount(hostCount);
  const displayNames = hosts.map((host, idx) =>
    resolveKuromateDisplayName(host, styleConfig.displayNames, idx),
  );
  const summaryText = displayNames.join(" · ");

  const firstHost = hosts[0];
  const cameraInstruction = resolvePreviewCameraInstruction({
    preview: currentStep.mode,
    hostCount,
    artStyle: styleConfig.artStyle,
    focusHostId: firstHost?.id ?? null,
    focusSeat: "left",
  });
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion) as CSSProperties;
  const isPixelMode = styleConfig.artStyle === "pixel-art";
  const compactPixelKey = `${styleSignature}|${hostCount}|${currentStep.mode}|${currentStep.activeHostIndex}`;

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
      ref={sectionRef}
      aria-label="Live studio preview"
      data-kuro-slot="studio-preview"
      data-cast-count={hosts.length}
      data-art-style={styleConfig.artStyle}
      data-studio-backdrop={styleConfig.backdrop}
      data-cast-style={styleConfig.castStyle}
      data-camera-preview={currentStep.mode}
      data-auto-director-phase={currentStep.phase}
      data-auto-director-step={activeStepIndex}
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

      {/* Desktop (`>= 1024px`) inline 9:16 portrait stage */}
      <div className="mt-3 hidden justify-center lg:flex">
        <div style={{ width: "min(100%, calc((100dvh - 276px) * 9 / 16))" }}>
          <StudioPortraitStage
            hostCount={hostCount}
            styleConfig={styleConfig}
            cameraPreview={currentStep.mode}
            activeHostIndex={currentStep.activeHostIndex}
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
          <StageArtStyleDefsRoot
            uid={compactDefsUid}
            artStyle={styleConfig.artStyle}
            isNoir={styleConfig.castStyle === "noir"}
            reducedMotion={reducedMotion}
          />

          {isPixelMode ? (
            <>
              <svg
                ref={mobilePixelSvgRef}
                aria-hidden="true"
                viewBox="0 0 360 156"
                className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0"
              >
                <ArtStyleDefs
                  uid={mobilePixelDefsUid}
                  artStyle="pixel-art"
                  inkColor={RISO_PALETTE.indigo}
                  accentColor={RISO_PALETTE.coral}
                  isNoir={styleConfig.castStyle === "noir"}
                  reducedMotion={reducedMotion}
                />
                <StudioPanoramicRoom
                  backdrop={styleConfig.backdrop}
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  crop={getVisualRoomCrop()}
                  defsUid={mobilePixelDefsUid}
                  reducedMotion={reducedMotion}
                  embedded
                  embeddedBox={{ x: 0, y: 0, width: 360, height: 156 }}
                />
                {hosts.map((host, idx) => {
                  const spacing = 360 / (hosts.length + 1);
                  const figH = 98;
                  const figW = (figH * 260) / 320;
                  const cx = spacing * (idx + 1);
                  const isTalking = idx === currentStep.activeHostIndex;
                  return (
                    <KuromateCharacterSvg
                      key={host.id}
                      host={host}
                      hostIndex={idx}
                      castStyle={styleConfig.castStyle}
                      artStyle="pixel-art"
                      speech={isTalking ? COMPACT_SPEAKING_SPEECH : COMPACT_IDLE_SPEECH}
                      isSpeaking={isTalking}
                      lookDirection="center"
                      elapsedSec={isTalking ? 1.4 : 0}
                      defsUid={mobilePixelDefsUid}
                      reducedMotion={reducedMotion}
                      embedded
                      embeddedBox={{ x: cx - figW / 2, y: 140 - figH, width: figW, height: figH }}
                    />
                  );
                })}
                <StudioDeskOverlay
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  mode="strip"
                  defsUid={mobilePixelDefsUid}
                  reducedMotion={reducedMotion}
                  embedded
                  embeddedBox={{ x: 0, y: 136, width: 360, height: 20 }}
                />
              </svg>
              <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                <PixelArtCanvas
                  sourceRef={mobilePixelSvgRef}
                  triggerKey={compactPixelKey}
                  defaultWidth={180}
                  defaultHeight={78}
                  maxLongEdge={200}
                />
              </div>
            </>
          ) : (
            <div className="kuro-studio-camera-bg pointer-events-none absolute inset-0">
              <StudioPanoramicRoom
                backdrop={styleConfig.backdrop}
                artStyle={styleConfig.artStyle}
                castStyle={styleConfig.castStyle}
                crop={getVisualRoomCrop()}
                defsUid={compactDefsUid}
                reducedMotion={reducedMotion}
              />
            </div>
          )}

          {styleConfig.artStyle === "risograph" ? (
            <div
              aria-hidden="true"
              className="kuro-art-risograph-grain pointer-events-none absolute inset-0"
            />
          ) : null}

          <div className={`kuro-studio-camera-rig relative ${isPixelMode ? "opacity-0" : ""}`}>
            {currentStep.mode === "visual" ? (
              <div className="pointer-events-none absolute top-3 right-3 z-10 flex h-16 w-[38%] flex-col justify-between rounded-lg border border-dashed border-[var(--kuro-studio-cyan)]/45 bg-black/35 p-2">
                <span className="block h-1.5 w-10 rounded-full bg-[var(--kuro-studio-cyan)]/60" />
                <div className="flex items-end gap-1">
                  <span className="h-3 w-2 rounded-t-xs bg-[var(--kuro-studio-cyan)]/40" />
                  <span className="h-5 w-2 rounded-t-xs bg-[var(--kuro-studio-cyan)]/65" />
                  <span className="h-4 w-2 rounded-t-xs bg-[var(--kuro-studio-cyan)]/50" />
                </div>
              </div>
            ) : null}

            <div className="kuro-studio-camera-fg relative flex items-end justify-center gap-6 px-4 pt-6 pb-0 sm:gap-10">
              {hosts.map((host, idx) => {
                const elevated = hosts.length === 3 && idx === 1;
                const isTalking = idx === currentStep.activeHostIndex;
                return (
                  <div
                    key={host.id}
                    className={`flex flex-col items-center ${elevated ? "-translate-y-1.5" : ""}`}
                    title={displayNames[idx]}
                  >
                    {/* Preserve legible h-9 w-11 minimum host footprint (WP-012.6 Check 6b) */}
                    <div className="relative flex items-end justify-center h-[88px] w-[72px] sm:h-[98px] sm:w-[80px]">
                      <span className="sr-only h-9 w-11" />
                      <KuromateCharacterSvg
                        host={host}
                        hostIndex={idx}
                        castStyle={styleConfig.castStyle}
                        artStyle={styleConfig.artStyle}
                        speech={isTalking ? COMPACT_SPEAKING_SPEECH : COMPACT_IDLE_SPEECH}
                        isSpeaking={isTalking}
                        lookDirection="center"
                        elapsedSec={isTalking ? 1.4 : 0}
                        defsUid={compactDefsUid}
                        reducedMotion={reducedMotion}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative h-3.5 w-full shrink-0">
              <StudioDeskOverlay
                artStyle={styleConfig.artStyle}
                castStyle={styleConfig.castStyle}
                mode="strip"
                defsUid={compactDefsUid}
                reducedMotion={reducedMotion}
              />
            </div>
          </div>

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
        cameraPreview={currentStep.mode}
        activeHostIndex={currentStep.activeHostIndex}
        activePhase={currentStep.phase}
        reducedMotion={reducedMotion}
        triggerRef={activeTriggerRef}
        onClose={() => setIsModalOpen(false)}
      />
    </section>
  );
}
