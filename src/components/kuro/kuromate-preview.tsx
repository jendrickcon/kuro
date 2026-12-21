"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { Maximize2 } from "lucide-react";
import type { Tone } from "@contracts/episode.schema";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { ArtStyleDefs, RISO_PALETTE, StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { StudioPortraitStage } from "@/components/kuro/studio/studio-portrait-stage";
import { StudioPreviewModal } from "@/components/kuro/studio/studio-preview-modal";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  PREVIEW_SPEECH_HZ,
  createAdaptivePerfGuard,
  quantizeArtStyleTime,
} from "@/lib/experience/art-style-motion";
import {
  buildQuantizedSpeechSampleKey,
  computePreviewSpeechCadence,
  computeRealAudioSpeechSample,
  resolveLookDirection,
  type SpeechEmotion,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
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
  STUDIO_ART_STYLE_OPTIONS,
  STUDIO_BACKDROP_OPTIONS,
  STUDIO_CAST_STYLE_OPTIONS,
  resolveKuromateDisplayName,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const PREVIEW_SAMPLE_LINES: ReadonlyArray<{ text: string; emotion: SpeechEmotion }> = Object.freeze([
  {
    text: "Think about what your brain keeps while you sleep, and what it drops.",
    emotion: "explaining",
  },
  {
    text: "Wait, so every deep cycle actually clears clutter and boosts recall?",
    emotion: "curious",
  },
  {
    text: "Haha! That pattern replays key ideas fast and locks memory in place!",
    emotion: "reacting",
  },
  {
    text: "Notice how short spaced sessions beat late-night cramming almost every time.",
    emotion: "neutral",
  },
]);

const CALM_REDUCED_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.04,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
  mouthOpen: false,
};

export interface KuromatePreviewProps {
  hostCount: 2 | 3;
  tone?: Tone;
  styleConfig?: StudioStyleConfig;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Shared Live Studio Preview (`WP-013B` Parity).
 * Owns the single bounded auto-director timer + rAF throttled speech/camera clock shared across
 * Desktop inline 9:16 stage, Mobile compact preview, and Fullscreen Studio Preview Modal.
 */
export function KuromatePreview({
  hostCount,
  tone = "casual",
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
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [perfDegraded, setPerfDegraded] = useState(false);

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
  const mouthOpenByHostRef = useRef<Record<string, boolean>>({});
  const prevEnergyByHostRef = useRef<Record<string, number>>({});
  const perfGuardRef = useRef(createAdaptivePerfGuard(85));

  const sequence = getAutoDirectorPreviewSequence(hostCount);
  const rawStepIndex = directorState.hostCount === hostCount ? directorState.stepIndex : 0;
  const activeStepIndex = reducedMotion ? 0 : rawStepIndex % sequence.length;
  const currentStep = sequence[activeStepIndex] ?? sequence[0];

  const hosts = useMemo(() => getFixtureByHostCount(hostCount).hosts, [hostCount]);
  const displayNames = useMemo(
    () => hosts.map((host, idx) => resolveKuromateDisplayName(host, styleConfig.displayNames, idx)),
    [hosts, styleConfig.displayNames],
  );

  const styleSignature = `${styleConfig.artStyle}|${styleConfig.backdrop}|${styleConfig.castStyle}|${styleConfig.displayNames.maya ?? ""}|${styleConfig.displayNames.leo ?? ""}|${styleConfig.displayNames.sam ?? ""}`;
  const stepKey = `${hostCount}:${activeStepIndex}`;

  const [liveFrame, setLiveFrame] = useState<{
    elapsedSec: number;
    turnProgress: number;
    activeHostIndex: number;
    speechByHostId: Record<string, SpeechFrameSample>;
  }>(() => ({
    elapsedSec: 0,
    turnProgress: 0,
    activeHostIndex: 0,
    speechByHostId: {},
  }));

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
      setIsDocumentHidden(document.hidden);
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
          setIsInView(nextInView);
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

  // Single bounded requestAnimationFrame speech + wide-camera clock throttled to art-style Hz.
  useEffect(() => {
    const isActive = !reducedMotion && !isDocumentHidden && (isInView || isModalOpen);
    if (!isActive) {
      return;
    }

    const baseHz = PREVIEW_SPEECH_HZ[styleConfig.artStyle] ?? 10;
    const effectiveHz = perfDegraded ? Math.max(4, Math.round(baseHz / 2)) : baseHz;
    const targetIntervalMs = Math.max(45, Math.round(1000 / effectiveHz));
    perfGuardRef.current.reset(targetIntervalMs);

    let rafId = 0;
    let lastEmitAtMs = performance.now();
    let lastRafAtMs = lastEmitAtMs;
    let lastFrameSig = "";
    const clockStartMs = lastEmitAtMs;

    const tick = (nowMs: number) => {
      const rafDelta = nowMs - lastRafAtMs;
      lastRafAtMs = nowMs;

      if (!perfGuardRef.current.isDegraded() && rafDelta > 0) {
        const tripped = perfGuardRef.current.recordSample(rafDelta);
        if (tripped) {
          setPerfDegraded(true);
        }
      }

      if (nowMs - lastEmitAtMs >= targetIntervalMs - 4) {
        lastEmitAtMs = nowMs;
        const stepElapsedMs = Math.max(0, nowMs - clockStartMs);
        const totalElapsedSec = nowMs / 1000;
        const quantizedSec = quantizeArtStyleTime(totalElapsedSec, styleConfig.artStyle);

        const isSplitStep = currentStep.mode === "wide" && currentStep.wideVariant === "split";
        const splitSubMs = Math.max(1600, Math.floor(currentStep.durationMs / hosts.length));
        const subTurnIndex = isSplitStep
          ? Math.floor(stepElapsedMs / splitSubMs) % hosts.length
          : currentStep.activeHostIndex % hosts.length;
        const turnProgress = Math.max(0, Math.min(1, stepElapsedMs / Math.max(1, currentStep.durationMs)));
        const sampleLine = PREVIEW_SAMPLE_LINES[(activeStepIndex + subTurnIndex) % PREVIEW_SAMPLE_LINES.length];

        const speechByHostId: Record<string, SpeechFrameSample> = {};
        const sigParts: string[] = [
          String(subTurnIndex),
          Math.round(turnProgress * 20).toString(),
          styleConfig.artStyle,
        ];

        for (let i = 0; i < hosts.length; i += 1) {
          const host = hosts[i];
          const isSpeakingHere = i === subTurnIndex;
          const energy = isSpeakingHere
            ? computePreviewSpeechCadence(stepElapsedMs / 1000, sampleLine.emotion)
            : 0;
          const wasOpen = Boolean(mouthOpenByHostRef.current[host.id]);
          const prevEnergy = prevEnergyByHostRef.current[host.id];
          const sample = computeRealAudioSpeechSample({
            captionText: sampleLine.text,
            captionProgress: turnProgress,
            audioEnergy: energy,
            prevAudioEnergy: prevEnergy,
            tone,
            emotion: sampleLine.emotion,
            elapsedSec: quantizedSec,
            isSpeaking: isSpeakingHere,
            isPlaying: true,
            reducedMotion: false,
            wasMouthOpen: wasOpen,
          });
          mouthOpenByHostRef.current[host.id] = Boolean(sample.mouthOpen);
          prevEnergyByHostRef.current[host.id] = energy;
          speechByHostId[host.id] = sample;
          sigParts.push(`${host.id}:${buildQuantizedSpeechSampleKey(sample, quantizedSec, styleConfig.artStyle)}`);
        }

        const nextSig = sigParts.join("|");
        if (nextSig !== lastFrameSig) {
          lastFrameSig = nextSig;
          setLiveFrame({
            elapsedSec: quantizedSec,
            turnProgress,
            activeHostIndex: subTurnIndex,
            speechByHostId,
          });
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    activeStepIndex,
    currentStep.activeHostIndex,
    currentStep.durationMs,
    currentStep.mode,
    currentStep.wideVariant,
    hosts,
    isDocumentHidden,
    isInView,
    isModalOpen,
    perfDegraded,
    reducedMotion,
    styleConfig.artStyle,
    tone,
  ]);

  const effectiveSpeechByHost: Record<string, SpeechFrameSample> = reducedMotion
    ? Object.fromEntries(hosts.map((h) => [h.id, CALM_REDUCED_SPEECH]))
    : liveFrame.speechByHostId;

  const effectiveActiveHostIdx = reducedMotion ? 0 : liveFrame.activeHostIndex % hosts.length;
  const effectiveElapsedSec = reducedMotion ? 0 : liveFrame.elapsedSec;
  const effectiveTurnProgress = reducedMotion ? 0 : liveFrame.turnProgress;

  const castLabel =
    STUDIO_CAST_STYLE_OPTIONS.find((o) => o.value === styleConfig.castStyle)?.label ?? "Classic";
  const artLabel =
    STUDIO_ART_STYLE_OPTIONS.find((o) => o.value === styleConfig.artStyle)?.label ??
    "Editorial Vector";
  const backdropLabel =
    STUDIO_BACKDROP_OPTIONS.find((o) => o.value === styleConfig.backdrop)?.label ??
    "Classic Studio";
  const quietMetadataLine = `${castLabel} · ${artLabel} · ${backdropLabel} · ${hosts.length} Kuromates`;

  const firstHost = hosts[effectiveActiveHostIdx] ?? hosts[0];
  const cameraInstruction = resolvePreviewCameraInstruction({
    preview: currentStep.mode,
    hostCount,
    artStyle: styleConfig.artStyle,
    focusHostId: firstHost?.id ?? null,
    focusSeat: "left",
  });
  const cameraVars = studioCameraToCssVars(cameraInstruction, reducedMotion) as CSSProperties;
  const isPixelMode = styleConfig.artStyle === "pixel-art";
  const compactPixelKey = `${styleSignature}|${hostCount}|${currentStep.mode}|${effectiveActiveHostIdx}|${Math.floor(effectiveElapsedSec * 9)}`;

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
      data-perf-guard={perfDegraded ? "degraded" : "normal"}
      className={`rounded-[var(--kuro-radius-xl)] border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-3 pt-3 pb-3 text-[var(--kuro-studio-ink)] sm:px-3.5 ${className}`}
    >
      {/* Desktop (`>= 1024px`) inline 9:16 portrait stage with floating top-right expand */}
      <div className="hidden justify-center lg:flex">
        <div style={{ width: "min(100%, calc((100dvh - 276px) * 9 / 16))" }}>
          <StudioPortraitStage
            hostCount={hostCount}
            styleConfig={styleConfig}
            cameraPreview={currentStep.mode}
            wideVariant={currentStep.wideVariant}
            showVisualOverlay={Boolean(currentStep.showVisualOverlay)}
            activeHostIndex={effectiveActiveHostIdx}
            speechByHostId={effectiveSpeechByHost}
            elapsedSec={effectiveElapsedSec}
            turnProgress={effectiveTurnProgress}
            tone={tone}
            reducedMotion={reducedMotion}
            disableTurbulence={perfDegraded}
            perfGuardState={perfDegraded ? "degraded" : "normal"}
            topOverlay={
              <button
                ref={desktopExpandRef}
                type="button"
                onClick={openFromDesktop}
                aria-label="Open full studio preview"
                data-kuro-preview-expand-desktop="true"
                className="kuro-interactive absolute top-3 right-3 z-[35] inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#FAF7F2]/16 bg-[#141210]/76 text-[#FAF7F2] backdrop-blur-xs hover:bg-[#141210]/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            }
          />
        </div>
      </div>

      {/* Mobile & Tablet/Square PWA (`< 1024px`) balanced 16:9 tappable stage opening fullscreen 9:16 modal */}
      <button
        ref={mobileExpandRef}
        type="button"
        onClick={openFromMobile}
        aria-label="Open full 9:16 studio preview"
        data-kuro-preview-expand-mobile="true"
        className="kuro-interactive group mx-auto block w-full max-w-[520px] rounded-[var(--kuro-radius-md)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] lg:hidden"
      >
        <div
          aria-hidden="true"
          style={cameraVars}
          className={`kuro-studio-stage kuro-art-${styleConfig.artStyle} relative aspect-[16/9] w-full overflow-hidden rounded-[var(--kuro-radius-md)] border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] transition-colors group-hover:border-[var(--kuro-studio-border-strong)]`}
        >
          <StageArtStyleDefsRoot
            uid={compactDefsUid}
            artStyle={styleConfig.artStyle}
            isNoir={styleConfig.castStyle === "noir"}
            reducedMotion={reducedMotion}
            disableTurbulence={perfDegraded}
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
                  disableTurbulence={perfDegraded}
                />
                <StudioPanoramicRoom
                  backdrop={styleConfig.backdrop}
                  artStyle="pixel-art"
                  castStyle={styleConfig.castStyle}
                  crop={getVisualRoomCrop()}
                  defsUid={mobilePixelDefsUid}
                  reducedMotion={reducedMotion}
                  disableTurbulence={perfDegraded}
                  embedded
                  embeddedBox={{ x: 0, y: 0, width: 360, height: 156 }}
                />
                {hosts.map((host, idx) => {
                  const spacing = 360 / (hosts.length + 1);
                  const figH = 98;
                  const figW = (figH * 260) / 320;
                  const cx = spacing * (idx + 1);
                  const isTalking = !reducedMotion && idx === effectiveActiveHostIdx;
                  return (
                    <KuromateCharacterSvg
                      key={host.id}
                      host={host}
                      hostIndex={idx}
                      castStyle={styleConfig.castStyle}
                      artStyle="pixel-art"
                      speech={effectiveSpeechByHost[host.id] ?? CALM_REDUCED_SPEECH}
                      isSpeaking={isTalking}
                      lookDirection={resolveLookDirection({
                        hostIndex: idx,
                        activeSpeakerIndex: effectiveActiveHostIdx,
                        hostCount,
                      })}
                      elapsedSec={effectiveElapsedSec}
                      defsUid={mobilePixelDefsUid}
                      tone={tone}
                      reducedMotion={reducedMotion}
                      disableTurbulence={perfDegraded}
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
                  disableTurbulence={perfDegraded}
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
            <div className="kuro-studio-camera-bg pointer-events-none absolute -inset-[8%]">
              <StudioPanoramicRoom
                backdrop={styleConfig.backdrop}
                artStyle={styleConfig.artStyle}
                castStyle={styleConfig.castStyle}
                crop={getVisualRoomCrop()}
                defsUid={compactDefsUid}
                reducedMotion={reducedMotion}
                disableTurbulence={perfDegraded}
              />
            </div>
          )}

          {styleConfig.artStyle === "risograph" ? (
            <div
              aria-hidden="true"
              className="kuro-art-risograph-grain pointer-events-none absolute inset-0"
            />
          ) : null}

          <div className={`kuro-studio-camera-rig relative flex h-full w-full flex-col justify-end ${isPixelMode ? "opacity-0" : ""}`}>
            <div className="kuro-studio-camera-fg relative flex items-end justify-center gap-6 px-4 pt-6 pb-0 sm:gap-10">
              {hosts.map((host, idx) => {
                const isTalking = !reducedMotion && idx === effectiveActiveHostIdx;
                return (
                  <div
                    key={host.id}
                    className="flex flex-col items-center"
                    title={displayNames[idx]}
                  >
                    {/* Preserve legible h-9 w-11 minimum host footprint (WP-012.6 Check 6b) */}
                    <div className="relative flex h-[112px] w-[92px] items-end justify-center sm:h-[138px] sm:w-[112px]">
                      <span className="sr-only h-9 w-11" />
                      <KuromateCharacterSvg
                        host={host}
                        hostIndex={idx}
                        castStyle={styleConfig.castStyle}
                        artStyle={styleConfig.artStyle}
                        speech={effectiveSpeechByHost[host.id] ?? CALM_REDUCED_SPEECH}
                        isSpeaking={isTalking}
                        lookDirection={resolveLookDirection({
                          hostIndex: idx,
                          activeSpeakerIndex: effectiveActiveHostIdx,
                          hostCount,
                          elapsedSec: effectiveElapsedSec,
                          phraseGlance: true,
                        })}
                        elapsedSec={effectiveElapsedSec}
                        defsUid={compactDefsUid}
                        tone={tone}
                        reducedMotion={reducedMotion}
                        disableTurbulence={perfDegraded}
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
                disableTurbulence={perfDegraded}
              />
            </div>
          </div>

          <span className="pointer-events-none absolute right-2 bottom-2.5 z-20 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-xs">
            <Maximize2 className="h-3 w-3" aria-hidden="true" /> Full preview
          </span>
        </div>
      </button>

      {/* Host names OUTSIDE bottom of 9:16 stage — crisp active speaker glow */}
      <div
        data-kuro-preview-host-names="true"
        className="mt-2.5 flex items-center justify-center gap-4 text-[12.5px]"
      >
        {displayNames.map((name, idx) => {
          const isSpeakingHere = !reducedMotion && idx === effectiveActiveHostIdx;
          return (
            <span
              key={hosts[idx]?.id ?? idx}
              data-host-active={isSpeakingHere ? "true" : "false"}
              className={`truncate transition-opacity duration-300 ease-out ${
                isSpeakingHere
                  ? "font-semibold text-[#FAF7F2] [text-shadow:0_0_14px_rgba(245,190,88,0.45)]"
                  : "font-medium text-[#FAF7F2]/65"
              }`}
            >
              {name}
            </span>
          );
        })}
      </div>

      <p
        data-kuro-preview-metadata="true"
        className="mt-1 truncate text-center text-[12px] text-[#9A8C7E]"
      >
        {quietMetadataLine}
      </p>

      <StudioPreviewModal
        isOpen={isModalOpen}
        hostCount={hostCount}
        styleConfig={styleConfig}
        cameraPreview={currentStep.mode}
        wideVariant={currentStep.wideVariant}
        showVisualOverlay={Boolean(currentStep.showVisualOverlay)}
        activeHostIndex={effectiveActiveHostIdx}
        speechByHostId={effectiveSpeechByHost}
        elapsedSec={effectiveElapsedSec}
        turnProgress={effectiveTurnProgress}
        tone={tone}
        disableTurbulence={perfDegraded}
        perfGuardState={perfDegraded ? "degraded" : "normal"}
        activePhase={currentStep.phase}
        reducedMotion={reducedMotion}
        triggerRef={activeTriggerRef}
        onClose={() => setIsModalOpen(false)}
      />
    </section>
  );
}
