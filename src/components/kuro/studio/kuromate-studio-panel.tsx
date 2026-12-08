"use client";

import type { RefObject } from "react";
import {
  ArtStyleSwatchArt,
  BackdropSwatchArt,
  CastStyleSwatchArt,
  StyleSwatchButton,
} from "@/components/kuro/studio/style-button-swatches";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  CANONICAL_KUROMATE_DEFAULTS,
  KUROMATE_NAME_MAX_LENGTH,
  resolveCanonicalKuromateKey,
  STUDIO_ART_STYLE_OPTIONS,
  STUDIO_BACKDROP_OPTIONS,
  STUDIO_CAST_STYLE_OPTIONS,
  validateKuromateDisplayNames,
  type CanonicalKuromateKey,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export interface KuromateStudioPanelProps {
  hostCount: 2 | 3;
  studioStyle: StudioStyleConfig;
  disabled?: boolean;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  onStyleChange: (next: StudioStyleConfig) => void;
}

/**
 * In-place Kuromate Studio workspace rendered inside Create's swappable panel (`Slice 2 / 2.5B`).
 * All selections are presentation-only, immediate, and strictly `type="button"` (never submits).
 */
export function KuromateStudioPanel({
  hostCount,
  studioStyle,
  disabled = false,
  headingRef,
  onStyleChange,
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

      {/* 1. Cast Style (5 character archetypes) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Cast Style
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STUDIO_CAST_STYLE_OPTIONS.map((option) => {
            const isSelected = studioStyle.castStyle === option.value;
            return (
              <StyleSwatchButton
                key={option.value}
                label={option.label}
                selected={isSelected}
                disabled={disabled}
                accentTone="gold"
                onClick={() => onStyleChange({ ...studioStyle, castStyle: option.value })}
                artwork={<CastStyleSwatchArt castStyle={option.value} />}
                dataAttr={{
                  "data-selected": String(isSelected),
                  "data-cast-swatch": option.value,
                }}
              />
            );
          })}
        </div>
      </fieldset>

      {/* 2. Art Style (6 production styles in a 3x2 grid) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Art Style
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STUDIO_ART_STYLE_OPTIONS.map((option) => {
            const isSelected = studioStyle.artStyle === option.value;
            return (
              <StyleSwatchButton
                key={option.value}
                label={option.label}
                selected={isSelected}
                disabled={disabled}
                accentTone="white"
                onClick={() => onStyleChange({ ...studioStyle, artStyle: option.value })}
                artwork={<ArtStyleSwatchArt artStyle={option.value} />}
                dataAttr={{
                  "data-selected": String(isSelected),
                  "data-art-swatch": option.value,
                }}
              />
            );
          })}
        </div>
      </fieldset>

      {/* 3. Studio Backdrop (4 panoramic rooms in a 2x2 grid) */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Studio Backdrop
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {STUDIO_BACKDROP_OPTIONS.map((option) => {
            const isSelected = studioStyle.backdrop === option.value;
            return (
              <StyleSwatchButton
                key={option.value}
                label={option.label}
                selected={isSelected}
                disabled={disabled}
                accentTone="coral"
                onClick={() => onStyleChange({ ...studioStyle, backdrop: option.value })}
                artwork={<BackdropSwatchArt backdrop={option.value} />}
                dataAttr={{
                  "data-selected": String(isSelected),
                  "data-backdrop-swatch": option.value,
                }}
              />
            );
          })}
        </div>
      </fieldset>

      {/* 4. Optional Presentation-Only Kuromate Names */}
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-xs font-bold tracking-wide text-[var(--kuro-studio-ink)]">
          Kuromate Names <span className="font-normal text-[var(--kuro-studio-muted)]">(optional)</span>
        </legend>
        <div className={`grid gap-2.5 sm:grid-cols-2 ${hosts.length === 3 ? "lg:grid-cols-3" : ""}`}>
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
                  <label htmlFor={inputId} className="inline-flex items-center gap-1.5 font-semibold text-[var(--kuro-studio-ink)]">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: host.accentColor }}
                    />
                    <span>{fallbackName}</span>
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
                  className={`kuro-console-input min-h-11 w-full rounded-xl border bg-[#141210] px-3 py-2 text-sm text-[var(--kuro-studio-ink)] placeholder:text-[var(--kuro-studio-muted)]/65 disabled:opacity-60 ${
                    errMsg
                      ? "border-[var(--kuro-studio-danger-border)]"
                      : "border-[#FAF7F2]/12 focus:border-[#D94B2B]"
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
    </div>
  );
}
