"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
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
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  validateCreateDraftReadiness,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

const STUDY_EXAMPLE =
  "Explain opportunity cost using a college student choosing among studying, commuting, and part-time work.";
const QUIET_WARNING_CHARS = 2250;

export type CreateWorkspaceMode = "create" | "studio";

function LockGlyph({ className = "h-4 w-4" }: { className?: string }) {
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
      <rect x="4" y="8" width="10" height="7" rx="2" />
      <path d="M6.25 8V6a2.75 2.75 0 0 1 5.5 0v2" />
    </svg>
  );
}

function PlusGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M9 3.75v10.5M3.75 9h10.5" />
    </svg>
  );
}

function StudioSlidersGlyph({ className = "h-4 w-4" }: { className?: string }) {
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
      <path d="M2.75 4.75h4M10.25 4.75h5" />
      <circle cx="8.5" cy="4.75" r="1.75" />
      <path d="M2.75 9h8M14.25 9h1" />
      <circle cx="12.5" cy="9" r="1.75" />
      <path d="M2.75 13.25h2.5M8.75 13.25h6.5" />
      <circle cx="7" cy="13.25" r="1.75" />
    </svg>
  );
}

export interface CreationFormProps {
  plan?: ModulePlan | null;
  onPlan?: (plan: ModulePlan | null) => void;
  input: string;
  tone: Tone;
  length: EpisodeLength;
  hostCount: 2 | 3;
  studioStyle?: StudioStyleConfig;
  isSubmitting: boolean;
  fieldError: string | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange: (value: string) => void;
  onToneChange: (tone: Tone) => void;
  onLengthChange: (length: EpisodeLength) => void;
  onHostCountChange: (hostCount: 2 | 3) => void;
  onStudioStyleChange?: (next: StudioStyleConfig) => void;
  onSubmit: () => void;
  onTrySample: () => void;
}

export function CreationForm({
  plan = null,
  onPlan,
  input,
  tone,
  length,
  hostCount,
  studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
  isSubmitting: submitting,
  fieldError,
  textareaRef,
  onInputChange,
  onToneChange,
  onLengthChange,
  onHostCountChange,
  onStudioStyleChange,
  onSubmit,
  onTrySample,
}: CreationFormProps) {
  const [reading, setReading] = useState(false);
  const isSubmitting = submitting || reading;
  const [workspaceMode, setWorkspaceMode] = useState<CreateWorkspaceMode>("create");
  const [hasSwitchedMode, setHasSwitchedMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const createHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const studioHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const focusTimerRef = useRef<number | null>(null);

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
    };
  }, []);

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
    if (workspaceMode !== "create" || !readiness.canSubmit || isSubmitting) return;
    onSubmit();
  }

  const isCreateMode = workspaceMode === "create";

  return (
    <section
      aria-label="Podcast generator"
      className="mx-auto w-full max-w-[1040px] space-y-4"
    >
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--kuro-studio-ink)] sm:text-3xl">
          Create a new episode
        </h1>
        <p className="text-pretty-kuro text-xs text-[var(--kuro-studio-muted)] sm:text-sm">
          Enter your study topic, tune Tone, Kuromates, and Length, or open Kuromate Studio.
        </p>
      </div>

      {/* Responsive layout: compact mobile preview above / sticky 9:16 portrait preview left at >= 1024px */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,368px)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="min-w-0 lg:sticky lg:top-[76px] lg:self-start">
          <KuromatePreview
            hostCount={hostCount}
            styleConfig={studioStyle}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Unified Swappable Panel */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="kuro-card kuro-console min-w-0 space-y-4 overflow-hidden p-4 sm:p-5"
        >
          {/* Morphing Action Bar inside top of swappable panel */}
          <div className="space-y-1.5">
            <div
              data-kuro-workspace-bar="true"
              data-workspace-mode={workspaceMode}
              className={`kuro-workspace-bar grid items-center gap-2 ${
                isCreateMode ? "kuro-workspace-bar--create" : "kuro-workspace-bar--studio"
              }`}
            >
              {isCreateMode ? (
                <button
                  key="workspace-create-submit"
                  type="submit"
                  disabled={!readiness.canSubmit || isSubmitting}
                  data-kuro-create-submit="true"
                  className={`kuro-interactive inline-flex h-12 min-h-12 min-w-0 items-center justify-center gap-2 overflow-hidden rounded-xl px-4 text-sm font-bold ${
                    readiness.canSubmit && !isSubmitting
                      ? "bg-[var(--kuro-studio-accent)] text-[#1A0F0A] hover:bg-[var(--kuro-studio-accent-hover)]"
                      : "cursor-not-allowed border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-muted)]"
                  } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-ink)]`}
                >
                  {!readiness.canSubmit && !isSubmitting ? (
                    <LockGlyph className="h-4 w-4 shrink-0" />
                  ) : null}
                  <span className="kuro-workspace-label truncate">
                    {isSubmitting ? "Preparing broadcast..." : "Create episode"}
                  </span>
                </button>
              ) : (
                <button
                  key="workspace-return-create"
                  type="button"
                  disabled={isSubmitting}
                  onClick={(event) => {
                    event.preventDefault();
                    switchWorkspaceMode("create");
                  }}
                  aria-label="Return to episode creation"
                  data-kuro-workspace-return="true"
                  className="kuro-interactive inline-flex h-12 w-12 min-h-12 min-w-12 items-center justify-center rounded-full border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
                >
                  <PlusGlyph className="h-4 w-4" />
                </button>
              )}

              {isCreateMode ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => switchWorkspaceMode("studio")}
                  aria-label="Open Kuromate Studio"
                  data-kuro-workspace-studio-trigger="true"
                  className="kuro-interactive inline-flex h-12 w-12 min-h-12 min-w-12 items-center justify-center rounded-full border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-cyan)] hover:border-[var(--kuro-studio-cyan)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] disabled:opacity-60"
                >
                  <StudioSlidersGlyph className="h-4 w-4" />
                </button>
              ) : (
                <div
                  data-kuro-workspace-studio-pill="true"
                  className="inline-flex h-12 min-h-12 min-w-0 items-center justify-center gap-2 overflow-hidden rounded-xl border border-[var(--kuro-studio-cyan)]/45 bg-[var(--kuro-studio-surface-hi)] px-4 text-sm font-bold text-[var(--kuro-studio-ink)]"
                >
                  <StudioSlidersGlyph className="h-4 w-4 shrink-0 text-[var(--kuro-studio-cyan)]" />
                  <span className="kuro-workspace-label kuro-workspace-label--in truncate">
                    Kuromate Studio
                  </span>
                </div>
              )}
            </div>

            {isCreateMode && !readiness.canSubmit && !isSubmitting && readiness.reason ? (
              <p
                id="kuro-create-lock-reason"
                className="text-xs font-medium text-[var(--kuro-studio-muted)]"
              >
                {readiness.reason}
              </p>
            ) : null}
          </div>

          {/* Directional Panel Transition (`Create` <-> `Kuromate Studio`) */}
          <div data-kuro-workspace-panels="true" className="relative">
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

              <ModuleUpload plan={plan} onPlan={(next) => onPlan?.(next)} busy={reading} setBusy={setReading}>
                <label
                  htmlFor="kuro-topic-input"
                  className="block text-sm font-bold text-[var(--kuro-studio-ink)]"
                >
                  Topic or pasted study material
                </label>
                <p id="kuro-topic-help" className="mt-1 text-xs text-[var(--kuro-studio-muted)]">
                  Enter {INPUT_MIN_CHARS} to {INPUT_MAX_CHARS.toLocaleString()} characters — paste
                  lecture notes, a reading excerpt, or a difficult study question.
                </p>

                <textarea
                  ref={textareaRef}
                  id="kuro-topic-input"
                  rows={4}
                  value={input}
                  disabled={isSubmitting}
                  onChange={(e) => onInputChange(e.target.value)}
                  placeholder="Paste lecture notes or enter a study topic..."
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={describedBy}
                  className={`kuro-console-input mt-2 w-full rounded-xl border bg-[var(--kuro-studio-bg)] px-3 py-2.5 text-base text-[var(--kuro-studio-ink)] placeholder:text-[var(--kuro-studio-muted)]/70 disabled:bg-[var(--kuro-studio-surface)] ${
                    fieldError
                      ? "border-[var(--kuro-studio-danger-border)]"
                      : "border-[var(--kuro-studio-border-strong)]"
                  }`}
                />

                <div className="mt-3">
                  <SuggestedTopics
                    currentInput={input}
                    disabled={isSubmitting}
                    onApply={onInputChange}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onInputChange(STUDY_EXAMPLE)}
                      className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3 py-2 text-left text-xs font-semibold text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-border-strong)] disabled:opacity-60"
                    >
                      Use study example: Opportunity cost
                    </button>
                    {input.length > 0 ? (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onInputChange("")}
                        className="kuro-interactive min-h-11 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3 py-2 text-xs font-semibold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface)] disabled:opacity-60"
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>

                  <span
                    id="kuro-char-count"
                    className={`kuro-tabular font-mono-kuro text-xs font-semibold ${
                      isOverLimit
                        ? "text-[var(--kuro-studio-danger-ink)]"
                        : isApproachingLimit
                          ? "text-[var(--kuro-studio-warn-ink)]"
                          : "text-[var(--kuro-studio-muted)]"
                    }`}
                  >
                    {trimmedLen.toLocaleString()} / {INPUT_MAX_CHARS.toLocaleString()}
                    {isApproachingLimit ? " (near limit)" : ""}
                  </span>
                </div>

              </ModuleUpload>
              <FieldError id="kuro-topic-error" message={fieldError} />

              <div className="grid gap-3.5 sm:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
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
                <div className="sm:col-span-2">
                  <OptionSelector
                    legend="Length"
                    options={[
                      { value: "quick", label: "Quick", hint: "~1 min" },
                      { value: "detailed", label: "Detailed", hint: "~2–3 min" },
                      { value: "deep", label: "Deep Dive", hint: "~3–4 min" },
                    ]}
                    selected={length}
                    disabled={isSubmitting || !!plan?.locked}
                    onSelect={onLengthChange}
                  />
                </div>
              </div>

              {/* Owner decision 4: Sample Preview stays tertiary in Create mode only. */}
              <div className="flex flex-col gap-1.5 border-t border-[var(--kuro-studio-border)] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-pretty-kuro text-xs text-[var(--kuro-studio-muted)]">
                  Not ready to generate? Try a sample episode.
                </p>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onTrySample}
                  className="kuro-interactive min-h-11 shrink-0 rounded-xl border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-3.5 py-2 text-xs font-bold text-[var(--kuro-studio-ink)] hover:bg-[var(--kuro-studio-surface-hi)] disabled:opacity-60"
                >
                  Play sample
                </button>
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
