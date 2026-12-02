"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import { StudioPortraitStage } from "@/components/kuro/studio/studio-portrait-stage";
import {
  resolveKuromateDisplayName,
  STUDIO_ART_STYLE_OPTIONS,
  STUDIO_BACKDROP_OPTIONS,
  STUDIO_CAMERA_PREVIEW_OPTIONS,
  type StudioCameraPreview,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";

export interface StudioPreviewModalProps {
  isOpen: boolean;
  hostCount: 2 | 3;
  styleConfig: StudioStyleConfig;
  cameraPreview: StudioCameraPreview;
  activeHostIndex: number;
  reducedMotion?: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onCameraPreviewChange?: (next: StudioCameraPreview) => void;
  onActiveHostIndexChange?: (idx: number) => void;
  onClose: () => void;
}

function CloseGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
    </svg>
  );
}

/**
 * Portal-mounted fullscreen 9:16 Live Studio Preview dialog (`WP-012.8 Slice 2.5`).
 * Manages body scroll lock, background `inert` / `aria-hidden` isolation on app siblings,
 * strict Tab focus trap, Escape/backdrop dismissal, and focus restoration to trigger.
 */
export function StudioPreviewModal({
  isOpen,
  hostCount,
  styleConfig,
  cameraPreview,
  activeHostIndex,
  reducedMotion = false,
  triggerRef,
  onCameraPreviewChange,
  onActiveHostIndexChange,
  onClose,
}: StudioPreviewModalProps) {
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Body scroll lock & non-portal sibling `inert` + `aria-hidden` isolation
  useEffect(() => {
    if (!isOpen || !mounted) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const modifiedSiblings: Array<{
      el: HTMLElement;
      prevAriaHidden: string | null;
      prevInert: boolean;
    }> = [];

    for (const child of Array.from(document.body.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (
        child.hasAttribute("data-kuro-portal-root") ||
        child.tagName === "SCRIPT" ||
        child.tagName === "STYLE"
      ) {
        continue;
      }
      modifiedSiblings.push({
        el: child,
        prevAriaHidden: child.getAttribute("aria-hidden"),
        prevInert: child.inert,
      });
      child.setAttribute("aria-hidden", "true");
      child.inert = true;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      for (const item of modifiedSiblings) {
        if (item.prevAriaHidden === null) item.el.removeAttribute("aria-hidden");
        else item.el.setAttribute("aria-hidden", item.prevAriaHidden);
        item.el.inert = item.prevInert;
      }
    };
  }, [isOpen, mounted]);

  // Initial focus placement & focus restoration cleanly matching `TranscriptDrawer`
  useEffect(() => {
    if (isOpen && mounted) {
      wasOpenRef.current = true;
      const rafId = window.requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const rafId = window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [isOpen, mounted, triggerRef]);

  // Escape & strict Tab/Shift+Tab focus trap
  useEffect(() => {
    if (!isOpen || !mounted) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, mounted, onClose]);

  if (!mounted || !isOpen) {
    return null;
  }

  const { hosts } = getFixtureByHostCount(hostCount);
  const artLabel =
    STUDIO_ART_STYLE_OPTIONS.find((o) => o.value === styleConfig.artStyle)?.label ??
    "Editorial Vector";
  const backdropLabel =
    STUDIO_BACKDROP_OPTIONS.find((o) => o.value === styleConfig.backdrop)?.label ??
    "Classic Studio";

  const verticalChromeAllowancePx = cameraPreview === "focus" ? 236 : 186;

  return createPortal(
    <div
      data-kuro-portal-root="true"
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="kuro-studio-modal-backdrop fixed inset-0 bg-black/82 backdrop-blur-xs"
      />

      {/* Dialog container */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kuro-studio-modal-title"
        className="kuro-studio-modal-panel relative z-10 flex max-h-[96dvh] w-full max-w-[460px] flex-col items-center gap-2.5 rounded-2xl border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-bg)] p-3 text-[var(--kuro-studio-ink)] shadow-2xl sm:p-4"
      >
        {/* Top bar */}
        <div className="flex w-full items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="kuro-studio-modal-title"
              className="font-display truncate text-sm font-bold text-[var(--kuro-studio-ink)] sm:text-base"
            >
              Live Studio Preview
            </h2>
            <p className="truncate text-[11px] font-medium text-[var(--kuro-studio-muted)]">
              {artLabel} · {backdropLabel}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close full studio preview"
            className="kuro-interactive inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-ink)] hover:border-[var(--kuro-studio-accent)] hover:bg-[var(--kuro-studio-surface-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]"
          >
            <CloseGlyph />
          </button>
        </div>

        {/* Centered 9:16 Portrait Broadcast Stage */}
        <div className="flex w-full items-center justify-center">
          <div
            style={{
              width: `min(100%, calc((100dvh - ${verticalChromeAllowancePx}px) * 9 / 16))`,
            }}
          >
            <StudioPortraitStage
              hostCount={hostCount}
              styleConfig={styleConfig}
              cameraPreview={cameraPreview}
              activeHostIndex={activeHostIndex}
              reducedMotion={reducedMotion}
            />
          </div>
        </div>

        {/* Bottom Camera & Speaker Focus Strip */}
        <div className="w-full space-y-2 border-t border-[var(--kuro-studio-border)] pt-2">
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Camera framing">
            {STUDIO_CAMERA_PREVIEW_OPTIONS.map((option) => {
              const active = cameraPreview === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCameraPreviewChange?.(option.value)}
                  className={`kuro-interactive min-h-10 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                    active
                      ? "border-[var(--kuro-studio-accent)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                      : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-muted)] hover:text-[var(--kuro-studio-ink)]"
                  } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {cameraPreview === "focus" ? (
            <div
              className="flex flex-wrap items-center justify-center gap-1.5"
              role="group"
              aria-label="Focus Kuromate"
            >
              {hosts.map((host, idx) => {
                const name = resolveKuromateDisplayName(host, styleConfig.displayNames, idx);
                const selected = idx === Math.min(activeHostIndex, hosts.length - 1);
                return (
                  <button
                    key={host.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onActiveHostIndexChange?.(idx)}
                    className={`kuro-interactive min-h-10 rounded-full border px-3 py-1 text-xs font-semibold ${
                      selected
                        ? "border-[var(--kuro-studio-cyan)] bg-[var(--kuro-studio-surface-hi)] text-[var(--kuro-studio-ink)]"
                        : "border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] text-[var(--kuro-studio-muted)] hover:text-[var(--kuro-studio-ink)]"
                    } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)]`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
