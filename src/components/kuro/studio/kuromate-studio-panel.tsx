"use client";

import type { RefObject } from "react";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  CANONICAL_KUROMATE_DEFAULTS,
  KUROMATE_NAME_MAX_LENGTH,
  resolveCanonicalKuromateKey,
  STUDIO_ART_STYLE_OPTIONS,
  STUDIO_BACKDROP_OPTIONS,
  STUDIO_CAMERA_PREVIEW_OPTIONS,
  STUDIO_CAST_STYLE_OPTIONS,
  validateKuromateDisplayNames,
  type CanonicalKuromateKey,
  type StudioCameraPreview,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export interface KuromateStudioPanelProps {
  hostCount: 2 | 3;
  studioStyle: StudioStyleConfig;
  cameraPreview: StudioCameraPreview;
  disabled?: boolean;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  onStyleChange: (next: StudioStyleConfig) => void;
  onCameraPreviewChange: (next: StudioCameraPreview) => void;
}

/**
 * In-place Kuromate Studio workspace rendered inside Create's swappable panel (`Slice 2`).
 * All selections are presentation-only, immediate, and strictly `type="button"` (never submits).
 */
export function KuromateStudioPanel({
  hostCount,
  studioStyle,
  cameraPreview,
  disabled = false,
  headingRef,
  onStyleChange,
  onCameraPreviewChange,
}: KuromateStudioPanelProps) {
  const { hosts } = getFixtureByHostCount(hostCount);
  const namesValidation = validateKuromateDisplayNames(studioStyle.displayNames, hostCount);

  const handleNameChange = (key: CanonicalKuromateKey, value: string) => {
    onStyleChange({
      ...studioStyle,
      displayNames: {
        ...studioStyle.displayNames,
        [key]: value,
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-base font-bold text-[var(--kuro-studio-ink)] outline-none"
        >
          Customize your broadcast studio
        </h2>
        <p className="text-xs text-[var(--kuro-studio-muted)]">
          Changes are applied to this episode preview.
        </p>
      </div>

      {/* 1. Art Style (3 active MVP styles: Editorial Vector, Risograph, Paper Cutout) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Art Style
        </legend>
        <div className="kuro-studio-option-strip sm:grid sm:grid-cols-3 sm:overflow-visible">
          {STUDIO_ART_STYLE_OPTIONS.map((option) => {
            const isSelected = studioStyle.artStyle === option.value;
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                data-selected={isSelected}
                onClick={() => onStyleChange({ ...studioStyle, artStyle: option.value })}
                className={`kuro-interactive min-h-11 shrink-0 rounded-xl border px-3 py-2 text-left text-xs font-semibold sm:shrink ${
                  isSelected
                    ? "border-[var(--kuro-studio-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                    : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)]"
                }`}
              >
                <span className="block whitespace-nowrap">{option.label}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 2. Studio Backdrop (5 procedural CSS/SVG rooms) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Studio Backdrop
        </legend>
        <div className="kuro-studio-option-strip sm:flex sm:flex-wrap sm:overflow-visible">
          {STUDIO_BACKDROP_OPTIONS.map((option) => {
            const isSelected = studioStyle.backdrop === option.value;
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                data-selected={isSelected}
                onClick={() => onStyleChange({ ...studioStyle, backdrop: option.value })}
                className={`kuro-interactive min-h-11 shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                  isSelected
                    ? "border-[var(--kuro-studio-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                    : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 3. Cast Style (5 procedural placeholder styles inside data-kuro-slot) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Cast Style
        </legend>
        <div className="kuro-studio-option-strip sm:flex sm:flex-wrap sm:overflow-visible">
          {STUDIO_CAST_STYLE_OPTIONS.map((option) => {
            const isSelected = studioStyle.castStyle === option.value;
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                data-selected={isSelected}
                onClick={() => onStyleChange({ ...studioStyle, castStyle: option.value })}
                className={`kuro-interactive min-h-11 shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                  isSelected
                    ? "border-[var(--kuro-studio-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                    : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 4. Optional Presentation-Only Kuromate Names */}
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Kuromate Names <span className="font-normal text-[var(--kuro-studio-muted)]">(optional)</span>
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {hosts.map((host, idx) => {
            const key = resolveCanonicalKuromateKey(host, idx);
            const fallbackName = CANONICAL_KUROMATE_DEFAULTS[key];
            const val = studioStyle.displayNames[key] ?? "";
            const errMsg = namesValidation.errors[key] ?? null;
            const inputId = `kuro-studio-name-${key}`;
            const errorId = `kuro-studio-name-${key}-error`;

            return (
              <div key={host.id} className="min-w-0">
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <label htmlFor={inputId} className="font-semibold text-[var(--kuro-studio-ink)]">
                    {fallbackName} <span className="font-normal text-[var(--kuro-studio-muted)]">({host.role})</span>
                  </label>
                  {val.trim().length > 0 ? (
                    <span className="kuro-tabular font-mono-kuro text-[11px] text-[var(--kuro-studio-muted)]">
                      {val.trim().length}/{KUROMATE_NAME_MAX_LENGTH}
                    </span>
                  ) : null}
                </div>
                <input
                  id={inputId}
                  type="text"
                  disabled={disabled}
                  value={val}
                  placeholder={`Default (${fallbackName})`}
                  aria-invalid={Boolean(errMsg)}
                  aria-describedby={errMsg ? errorId : undefined}
                  onChange={(event) => handleNameChange(key, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                    }
                  }}
                  className={`kuro-console-input min-h-11 w-full rounded-xl border bg-[var(--kuro-studio-bg)] px-3 py-2 text-sm text-[var(--kuro-studio-ink)] placeholder:text-[var(--kuro-studio-muted)]/65 disabled:opacity-60 ${
                    errMsg
                      ? "border-[var(--kuro-studio-danger-border)]"
                      : "border-[var(--kuro-studio-border-strong)]"
                  }`}
                />
                {errMsg ? (
                  <p
                    id={errorId}
                    role="alert"
                    className="mt-1 text-xs font-medium text-[var(--kuro-studio-danger-ink)]"
                  >
                    {errMsg}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </fieldset>

      {/* 5. Camera Preview Toggle (Wide / Focus / Visual) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Camera Preview
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {STUDIO_CAMERA_PREVIEW_OPTIONS.map((option) => {
            const isSelected = cameraPreview === option.value;
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                data-selected={isSelected}
                onClick={() => onCameraPreviewChange(option.value)}
                className={`kuro-interactive min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  isSelected
                    ? "border-[var(--kuro-studio-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                    : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-muted)] hover:border-[var(--kuro-studio-border-strong)] hover:text-[var(--kuro-studio-ink)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
