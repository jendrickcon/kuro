"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { Lock, Plus } from "lucide-react";
import { KuroLogoMark } from "@/components/kuro/kuro-logo-mark";
import { DAILY_EPISODE_LIMIT } from "@/lib/experience/daily-generation-limit";
import {
  INPUT_MAX_CHARS,
  INPUT_MIN_CHARS,
  type EpisodeLength,
  type Tone,
} from "@contracts/episode.schema";
import { ModuleUpload } from "./module-upload";
import type { ModulePlan } from "@/lib/modules/plan";
import { FieldError } from "@/components/kuro/form-error";
import { KuromatePreview } from "@/components/kuro/kuromate-preview";
import { OptionSelector } from "@/components/kuro/option-selector";
import { SuggestedTopics } from "@/components/kuro/create/suggested-topics";
import { KuromateStudioPanel } from "@/components/kuro/studio/kuromate-studio-panel";
import { TwinSparklesGlyph } from "@/components/kuro/studio/style-button-swatches";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  validateCreateDraftReadiness,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import { useProximityField } from "@/lib/experience/use-proximity-field";

const QUIET_WARNING_CHARS = 2250;

export type CreateWorkspaceMode = "create" | "studio";

function LockGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Lock aria-hidden="true" className={className} strokeWidth={1.9} />;
}

function PlusGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return <Plus aria-hidden="true" className={className} strokeWidth={2.1} />;
}

export interface CreationFormProps {
  plan?: ModulePlan | null;
  onPlan?: (plan: ModulePlan | null) => void;
  input: string;
  tone: Tone;
  length: EpisodeLength;
  hostCount: 2 | 3;
  studioStyle?: StudioStyleConfig;
  workspaceModeRequest?: { mode: CreateWorkspaceMode; seq: number } | null;
  dailyRemaining?: number;
  dailyLimitReached?: boolean;
  isSubmitting: boolean;
  fieldError: string | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange: (value: string) => void;
  onToneChange: (tone: Tone) => void;
  onLengthChange: (length: EpisodeLength) => void;
  onHostCountChange: (hostCount: 2 | 3) => void;
  onStudioStyleChange?: (next: StudioStyleConfig) => void;
  onOpenEpisodes?: () => void;
  onSubmit: () => void;
}

export function CreationForm({
  plan = null,
  onPlan,
  input,
  tone,
  length,
  hostCount,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  workspaceModeRequest = null,
  dailyRemaining = DAILY_EPISODE_LIMIT,
  dailyLimitReached = false,
  isSubmitting: submitting,
  fieldError,
  textareaRef,
  onInputChange,
  onToneChange,
  onLengthChange,
  onHostCountChange,
  onStudioStyleChange,
  onOpenEpisodes,
  onSubmit,
}: CreationFormProps) {
  const [reading, setReading] = useState(false);
  const isSubmitting = submitting || reading;
  const [workspaceMode, setWorkspaceMode] = useState<CreateWorkspaceMode>(
    workspaceModeRequest?.mode ?? "create",
  );
  const [hasSwitchedMode, setHasSwitchedMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [topicAlert, setTopicAlert] = useState<{
    message: string;
    fading: boolean;
    seq: number;
  } | null>(null);
  const lastWorkspaceReqSeqRef = useRef<number>(workspaceModeRequest?.seq ?? 0);
  const alertFadeTimerRef = useRef<number | null>(null);
  const alertClearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!workspaceModeRequest || workspaceModeRequest.seq === lastWorkspaceReqSeqRef.current) {
      return;
    }
    lastWorkspaceReqSeqRef.current = workspaceModeRequest.seq;
    const rafId = window.requestAnimationFrame(() => {
      setHasSwitchedMode(true);
      setWorkspaceMode(workspaceModeRequest.mode);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [workspaceModeRequest]);

  const containerRef = useRef<HTMLElement | null>(null);
  const studioOrbRef = useRef<HTMLDivElement | null>(null);
  const createHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const studioHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const focusTimerRef = useRef<number | null>(null);

  useProximityField(containerRef, { reducedMotion });

  const resetStudioOrbOffset = () => {
    const el = studioOrbRef.current;
    if (!el) return;
    el.style.setProperty("--kuro-mag-x", "0px");
    el.style.setProperty("--kuro-mag-y", "0px");
  };

  useEffect(() => {
    if (workspaceMode !== "create") {
      resetStudioOrbOffset();
    }
  }, [workspaceMode]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    const rafId = window.requestAnimationFrame(sync);
    mq.addEventListener("change", sync);
    return () => {
      window.cancelAnimationFrame(rafId);
      mq.removeEventListener("change", sync);
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current);
      }
      if (alertFadeTimerRef.current !== null) {
        window.clearTimeout(alertFadeTimerRef.current);
      }
      if (alertClearTimerRef.current !== null) {
        window.clearTimeout(alertClearTimerRef.current);
      }
    };
  }, []);

  const clearTopicAlert = () => {
    if (alertFadeTimerRef.current !== null) {
      window.clearTimeout(alertFadeTimerRef.current);
      alertFadeTimerRef.current = null;
    }
    if (alertClearTimerRef.current !== null) {
      window.clearTimeout(alertClearTimerRef.current);
      alertClearTimerRef.current = null;
    }
    setTopicAlert(null);
  };

  const triggerTopicAlert = (message: string) => {
    if (alertFadeTimerRef.current !== null) {
      window.clearTimeout(alertFadeTimerRef.current);
    }
    if (alertClearTimerRef.current !== null) {
      window.clearTimeout(alertClearTimerRef.current);
    }
    setTopicAlert((prev) => ({ message, fading: false, seq: (prev?.seq ?? 0) + 1 }));
    alertFadeTimerRef.current = window.setTimeout(() => {
      setTopicAlert((prev) => (prev ? { ...prev, fading: true } : null));
    }, 2300);
    alertClearTimerRef.current = window.setTimeout(() => {
      setTopicAlert(null);
      alertFadeTimerRef.current = null;
      alertClearTimerRef.current = null;
    }, 3000);
  };

  const readiness = validateCreateDraftReadiness({
    input,
    tone,
    hostCount,
    length,
    displayNames: studioStyle.displayNames,
    fieldError,
  });

  const trimmedLen = input.trim().length;
  const isOverLimit = trimmedLen > INPUT_MAX_CHARS;
  const isApproachingLimit = !isOverLimit && trimmedLen >= QUIET_WARNING_CHARS;
  const describedBy = fieldError
    ? "kuro-topic-help kuro-char-count kuro-topic-error"
    : "kuro-topic-help kuro-char-count";

  const switchWorkspaceMode = (nextMode: CreateWorkspaceMode) => {
    if (nextMode === workspaceMode) return;
    if (nextMode === "studio") {
      resetStudioOrbOffset();
    }
    setHasSwitchedMode(true);
    setWorkspaceMode(nextMode);
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
    }
    const moveFocus = () => {
      const target = nextMode === "studio" ? studioHeadingRef.current : createHeadingRef.current;
      target?.focus({ preventScroll: true });
    };
    if (reducedMotion) {
      window.requestAnimationFrame(moveFocus);
    } else {
      focusTimerRef.current = window.setTimeout(moveFocus, 240);
    }
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (workspaceMode !== "create" || isSubmitting) return;
    if (!readiness.canSubmit) {
      const nextMessage =
        trimmedLen === 0
          ? "Add a study topic or question to continue."
          : trimmedLen < INPUT_MIN_CHARS
            ? "Enter at least 10 characters or upload a PDF/DOCX."
            : readiness.reason ?? "Add a study topic or question to continue.";
      triggerTopicAlert(nextMessage);
      textareaRef.current?.focus();
      return;
    }
    clearTopicAlert();
    onSubmit();
  }

  const isCreateMode = workspaceMode === "create";

  return (
    <section
      ref={containerRef}
      aria-label="Podcast generator"
      className="mx-auto w-full max-w-[1040px] space-y-4"
    >
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--kuro-studio-ink)] sm:text-3xl">
          Create a new episode
        </h1>
        <p className="text-pretty-kuro text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
          Enter your study topic, tune Tone, Kuromates, and Length, or open Kuro Studio.
        </p>
      </div>

      {/* Responsive layout: compact mobile preview above / sticky 9:16 portrait preview left at >= 1024px */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,368px)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="min-w-0 lg:sticky lg:top-[76px] lg:self-start">
          <KuromatePreview
            hostCount={hostCount}
            tone={tone}
            styleConfig={studioStyle}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Unified Swappable Panel */}
        <form
          onSubmit={handleSubmit}
          data-kuro-spotlight="true"
          noValidate
          className="kuro-card kuro-console kuro-hw-surface kuro-spotlight-card relative min-w-0 space-y-4 overflow-visible rounded-2xl border border-[#FAF7F2]/10 bg-[#1E1A17] p-4 sm:p-5"
        >
          {/* Liquid Flex Morphing Dark Capsule Track inside top of swappable panel */}
          <div className="space-y-1.5">
            <div
              data-kuro-workspace-bar="true"
              data-workspace-mode={workspaceMode}
              className={`kuro-workspace-bar kuro-hw-well flex items-center gap-2 rounded-full border border-[#FAF7F2]/10 bg-[#141210] p-1.5 ${
                isCreateMode ? "kuro-workspace-bar--create" : "kuro-workspace-bar--studio"
              }`}
            >
              {/* Left Persistent Liquid Slot: Create episode <-> circular + Return button */}
              <button
                type={isCreateMode ? "submit" : "button"}
                disabled={isSubmitting || (isCreateMode && dailyLimitReached)}
                aria-disabled={
                  isCreateMode
                    ? !readiness.canSubmit || isSubmitting || dailyLimitReached
                    : isSubmitting
                }
                aria-label={isCreateMode ? undefined : "Return to episode creation"}
                onClick={
                  isCreateMode
                    ? undefined
                    : (event) => {
                        event.preventDefault();
                        switchWorkspaceMode("create");
                      }
                }
                data-kuro-create-submit={isCreateMode ? "true" : undefined}
                data-kuro-workspace-return={!isCreateMode ? "true" : undefined}
                className={`kuro-interactive kuro-hw-press kuro-workspace-slot kuro-workspace-slot--left kuro-workspace-slot-btn inline-flex h-12 min-h-12 min-w-12 items-center justify-center overflow-hidden rounded-full font-display text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                  isCreateMode
                    ? readiness.canSubmit && !isSubmitting && !dailyLimitReached
                      ? "kuro-hw-cta bg-[#D94B2B] px-5 text-[#FAF7F2] hover:bg-[#E25A3B] focus-visible:outline-[#FAF7F2]"
                      : "cursor-pointer border border-[#FAF7F2]/12 bg-[#1E1A17] px-5 text-[#A89A8B] hover:border-[#FAF7F2]/24 hover:text-[#FAF7F2] focus-visible:outline-[#FAF7F2]"
                    : "cursor-pointer border border-[#FAF7F2]/14 bg-[#1E1A17] px-0 text-[#D6C7B6] hover:border-[#D94B2B]/60 hover:bg-[#29231F] hover:text-[#FAF7F2] focus-visible:outline-[#D94B2B]"
                }`}
              >
                {isCreateMode && (!readiness.canSubmit || dailyLimitReached) && !isSubmitting ? (
                  <LockGlyph className="h-4 w-4 shrink-0" />
                ) : (
                  <PlusGlyph className="h-4 w-4 shrink-0" />
                )}
                <span
                  aria-hidden={!isCreateMode}
                  className={`kuro-workspace-label-track ${
                    isCreateMode
                      ? "kuro-workspace-label-track--open"
                      : "kuro-workspace-label-track--closed"
                  }`}
                >
                  <span className="kuro-workspace-label min-w-0 truncate whitespace-nowrap">
                    {isSubmitting
                      ? "Preparing broadcast..."
                      : dailyLimitReached
                        ? "Daily limit reached"
                        : "Create episode"}
                  </span>
                </span>
              </button>

              {/* Right Persistent Liquid Slot: Circular glowing Kuro Studio trigger <-> Expanded warm-white Kuro Studio pill */}
              <div
                ref={studioOrbRef}
                data-kuro-magnetic-orb={isCreateMode ? "true" : undefined}
                data-kuro-studio-orb="true"
                className="kuro-magnetic-orb kuro-workspace-slot kuro-workspace-slot--right relative flex h-12 min-w-12 items-center justify-center"
              >
                {isCreateMode ? (
                  !reducedMotion ? (
                    <>
                      <span
                        aria-hidden="true"
                        data-kuro-studio-pulse-ring="true"
                        className="kuro-studio-ring-pulse pointer-events-none absolute -inset-[4px] rounded-full border border-[#F5BE58]/70 shadow-[0_0_16px_rgba(217,75,43,0.55)]"
                      />
                      <span
                        aria-hidden="true"
                        data-kuro-studio-orbit-glow="true"
                        className="kuro-studio-orbit-glow pointer-events-none absolute -inset-[1.5px] rounded-full opacity-90"
                      />
                    </>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[1.5px] rounded-full border border-[#F5BE58]/55"
                    />
                  )
                ) : null}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    if (isCreateMode) {
                      resetStudioOrbOffset();
                      switchWorkspaceMode("studio");
                    }
                  }}
                  aria-label="Open Kuro Studio"
                  aria-pressed={!isCreateMode}
                  data-kuro-workspace-studio-trigger="true"
                  data-kuro-workspace-studio-pill={!isCreateMode ? "true" : undefined}
                  className={`kuro-interactive kuro-workspace-slot-btn kuro-workspace-studio-btn relative z-10 inline-flex overflow-hidden font-display text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5BE58] disabled:opacity-60 ${
                    isCreateMode
                      ? "h-12 w-12 min-h-12 min-w-12 items-center justify-center rounded-full bg-[#1C1714] px-0 text-[#F5BE58] hover:bg-[#27201B] hover:text-[#FFE28A]"
                      : "h-12 w-full min-h-12 min-w-0 cursor-default items-center justify-center rounded-full bg-[#FAF7F2] px-5 font-display text-sm font-bold text-[#141210] shadow-[0_6px_18px_rgba(0,0,0,0.28)]"
                  }`}
                >
                  <TwinSparklesGlyph
                    className={`shrink-0 transition-colors duration-300 ${
                      isCreateMode
                        ? "h-[23px] w-[23px] text-[#F5BE58]"
                        : "h-5 w-5 text-[#D94B2B]"
                    }`}
                  />
                  <span
                    aria-hidden={isCreateMode}
                    className={`kuro-workspace-label-track ${
                      !isCreateMode
                        ? "kuro-workspace-label-track--open"
                        : "kuro-workspace-label-track--closed"
                    }`}
                  >
                    <span className="kuro-workspace-label min-w-0 truncate whitespace-nowrap">
                      Kuro Studio
                    </span>
                  </span>
                </button>
              </div>
            </div>

            {isCreateMode && dailyLimitReached ? (
              <div
                role="status"
                aria-live="polite"
                data-kuro-daily-limit-notice="true"
                className="rounded-2xl border border-[#F5BE58]/28 bg-[#161310] p-4 text-[#FAF7F2] shadow-inner"
              >
                <div className="flex items-start gap-3">
                  <KuroLogoMark className="h-10 w-10 shrink-0" />
                  <div className="min-w-0 space-y-1.5">
                    <h2 className="font-display text-sm font-bold text-[#FAF7F2]">
                      Hi there! You&apos;ve hit today&apos;s 3-episode limit
                    </h2>
                    <p className="text-xs leading-relaxed text-[#C8B9A8]">
                      For this early Kuro preview, we&apos;re limiting generation to 3 episodes per
                      day so everyone can try it smoothly. You can still replay your saved episodes,
                      explore Kuro Studio, and export videos anytime — or follow our progress and
                      reach out to the developers on GitHub!
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1.5">
                      {onOpenEpisodes ? (
                        <button
                          type="button"
                          onClick={onOpenEpisodes}
                          className="kuro-interactive inline-flex min-h-9 items-center justify-center rounded-full bg-[#D94B2B] px-4 text-xs font-semibold text-[#FAF7F2] hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2]"
                        >
                          Open Episodes
                        </button>
                      ) : null}
                      <a
                        href="https://github.com/jendrickcon/kuro"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="kuro-interactive inline-flex min-h-9 items-center justify-center rounded-full border border-[#FAF7F2]/16 bg-[#1E1A17] px-4 text-xs font-semibold text-[#E6DBD0] hover:border-[#FFAA78]/55 hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5BE58]"
                      >
                        Contact developers / Follow progress
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Directional Panel Transition (`Create` <-> `Kuromate Studio`) */}
          <div data-kuro-workspace-panels="true" className="relative overflow-x-clip">
            {/* Create Panel */}
            <div
              id="kuro-workspace-create-panel"
              aria-hidden={!isCreateMode}
              inert={!isCreateMode}
              className={`kuro-workspace-panel space-y-4 ${
                isCreateMode
                  ? hasSwitchedMode
                    ? "kuro-workspace-panel--enter-left"
                    : ""
                  : "kuro-workspace-panel--exit-left pointer-events-none invisible absolute inset-x-0 top-0 max-h-0 overflow-hidden"
              }`}
            >
              <h2
                ref={createHeadingRef}
                tabIndex={-1}
                className="sr-only outline-none"
              >
                Episode creation controls
              </h2>

              <ModuleUpload
                plan={plan}
                onPlan={(next) => {
                  if (next) clearTopicAlert();
                  onPlan?.(next);
                }}
                busy={reading}
                setBusy={setReading}
                disabled={submitting}
              >
                {({ dragging, toolbar, dropOverlay, errorBanner }) => (
                  <>
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="kuro-topic-input"
                        className="block text-sm font-bold text-[var(--kuro-studio-ink)]"
                      >
                        Topic or pasted study material
                      </label>
                      {!dailyLimitReached ? (
                        <span
                          data-kuro-daily-remaining="true"
                          className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[#9A8C7E]"
                        >
                          {dailyRemaining} of {DAILY_EPISODE_LIMIT} left today
                        </span>
                      ) : null}
                    </div>
                    <p id="kuro-topic-help" className="mt-1 text-xs text-[var(--kuro-studio-muted)]">
                      Enter {INPUT_MIN_CHARS} to {INPUT_MAX_CHARS.toLocaleString()} characters — paste
                      lecture notes, a reading excerpt, or drop a PDF/DOCX.
                    </p>

                    <div
                      data-kuro-input-shell="true"
                      data-kuro-upload-dragging={dragging ? "true" : undefined}
                      data-kuro-topic-alert-active={topicAlert && !topicAlert.fading ? "true" : undefined}
                      className={`relative mt-2 flex flex-col rounded-xl border transition-colors focus-within:border-[#D94B2B] focus-within:ring-2 focus-within:ring-[#D94B2B]/25 ${
                        dragging
                          ? "border-dashed border-[#FFAA78] bg-[#D94B2B]/10"
                          : topicAlert && !topicAlert.fading
                            ? `border-[#FF7B6B]/80 bg-[#141210] ring-2 ring-[#FF7B6B]/20 ${
                                reducedMotion ? "" : "kuro-input-shake"
                              }`
                            : fieldError
                              ? "border-[var(--kuro-studio-danger-border)] bg-[#141210]"
                              : "border-[#FAF7F2]/14 bg-[#141210]"
                      }`}
                    >
                      <textarea
                        ref={textareaRef}
                        id="kuro-topic-input"
                        rows={4}
                        value={input}
                        disabled={isSubmitting}
                        onChange={(e) => {
                          if (e.target.value.trim().length >= INPUT_MIN_CHARS) {
                            clearTopicAlert();
                          }
                          onInputChange(e.target.value);
                        }}
                        placeholder="Paste lecture notes or enter a study topic..."
                        aria-invalid={Boolean(fieldError || topicAlert)}
                        aria-describedby={describedBy}
                        className="kuro-console-input block w-full resize-none rounded-t-xl bg-transparent px-3.5 pt-3 pb-2 text-base text-[#FAF7F2] placeholder:text-[#7E7266] focus:outline-none disabled:opacity-60"
                      />
                      {topicAlert ? (
                        <p
                          role="status"
                          aria-live="polite"
                          data-kuro-topic-alert="true"
                          data-fading={topicAlert.fading ? "true" : "false"}
                          className={`px-3.5 pb-1 text-xs font-semibold text-[#FF7B6B] transition-opacity duration-700 ease-out ${
                            topicAlert.fading ? "opacity-0" : "opacity-100"
                          }`}
                        >
                          {topicAlert.message}
                        </p>
                      ) : null}
                      <div className="relative flex flex-wrap items-center justify-between gap-x-2 gap-y-2 px-3 pt-1 pb-2.5">
                        {toolbar}
                        <span
                          id="kuro-char-count"
                          data-kuro-internal-counter="true"
                          className={`pointer-events-none ml-auto shrink-0 kuro-tabular font-mono-kuro text-[11.5px] font-semibold ${
                            isOverLimit
                              ? "text-[var(--kuro-studio-danger-ink)]"
                              : isApproachingLimit
                                ? "text-[var(--kuro-studio-warn-ink)]"
                                : "text-[#8D7E70]"
                          }`}
                        >
                          {trimmedLen.toLocaleString()} / {INPUT_MAX_CHARS.toLocaleString()}
                          {isApproachingLimit ? " (near limit)" : ""}
                        </span>
                      </div>
                      {dropOverlay}
                    </div>
                    {errorBanner}

                    <div className="mt-3">
                      <SuggestedTopics
                        currentInput={input}
                        disabled={isSubmitting}
                        onApply={(val) => {
                          clearTopicAlert();
                          onPlan?.(null);
                          onInputChange(val);
                        }}
                      />
                    </div>
                  </>
                )}
              </ModuleUpload>
              <FieldError id="kuro-topic-error" message={fieldError} />

              <div className="grid grid-cols-1 gap-3.5">
                <OptionSelector
                  legend="Tone"
                  options={[
                    { value: "casual", label: "Casual" },
                    { value: "serious", label: "Serious" },
                    { value: "playful", label: "Playful" },
                  ]}
                  selected={tone}
                  disabled={isSubmitting}
                  onSelect={onToneChange}
                />
                <OptionSelector
                  legend="Kuromates"
                  options={[
                    { value: 2, label: "2 Kuromates" },
                    { value: 3, label: "3 Kuromates" },
                  ]}
                  selected={hostCount}
                  disabled={isSubmitting}
                  onSelect={onHostCountChange}
                />
                <OptionSelector
                  legend="Length"
                  options={[
                    { value: "quick", label: "Quick", hint: "~1 min" },
                    { value: "detailed", label: "Balanced", hint: "~3 min" },
                    { value: "deep", label: "Deep Dive", hint: "~5 min" },
                  ]}
                  selected={length}
                  disabled={isSubmitting || !!plan?.locked}
                  onSelect={onLengthChange}
                />
              </div>
            </div>

            {/* Studio Panel */}
            <div
              id="kuro-workspace-studio-panel"
              aria-hidden={isCreateMode}
              inert={isCreateMode}
              className={`kuro-workspace-panel ${
                !isCreateMode
                  ? "kuro-workspace-panel--enter-right"
                  : "kuro-workspace-panel--exit-right pointer-events-none invisible absolute inset-x-0 top-0 max-h-0 overflow-hidden"
              }`}
            >
              <KuromateStudioPanel
                hostCount={hostCount}
                studioStyle={studioStyle}
                disabled={isSubmitting}
                headingRef={studioHeadingRef}
                onStyleChange={(next) => onStudioStyleChange?.(next)}
              />
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
