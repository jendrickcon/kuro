"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Download, PlusSquare, Share, Smartphone, X } from "lucide-react";

export interface InstallAppModalProps {
  isOpen: boolean;
  canPromptInstall: boolean;
  isInstalling: boolean;
  onPromptInstall: () => void;
  onClose: () => void;
}

function detectIsIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/**
 * Accessible Kuro-styled PWA Install panel triggered from the top header's `Install app` control.
 * Uses native `beforeinstallprompt` when available (Chrome/Edge/Android) and platform-aware
 * 2-step guidance everywhere else (iOS Safari, Firefox, desktop Safari).
 */
export function InstallAppModal({
  isOpen,
  canPromptInstall,
  isInstalling,
  onPromptInstall,
  onClose,
}: InstallAppModalProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const isIos = useMemo(() => (isOpen ? detectIsIos() : false), [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-kuro-install-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/72 backdrop-blur-xs"
      />

      <div className="kuro-hw-surface relative z-10 w-full max-w-[400px] rounded-3xl border border-[#FAF7F2]/14 bg-[#1A1613] p-5 text-[#FAF7F2] shadow-[0_28px_72px_rgba(0,0,0,0.78)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#FAF7F2]/12 bg-[#141210] text-[#FFAA78]">
              <Smartphone aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2 id={titleId} className="font-display text-lg font-extrabold tracking-tight">
                Install Kuro
              </h2>
              <p className="text-xs text-[#A89A8B]">App shortcut &amp; offline replay</p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close install panel"
            className="kuro-interactive inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FAF7F2]/12 bg-[#141210] text-[#C8B9A8] hover:border-[#FAF7F2]/26 hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#D8CBBF]">
          Launch Kuro from your home screen and replay saved episodes offline.
        </p>

        {canPromptInstall ? (
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={isInstalling}
              onClick={onPromptInstall}
              data-kuro-install-confirm="true"
              className="kuro-interactive kuro-hw-cta inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#D94B2B] px-5 py-2.5 text-sm font-bold text-[#FAF7F2] transition-colors hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{isInstalling ? "Opening prompt…" : "Install Kuro"}</span>
            </button>
          </div>
        ) : (
          <ol className="mt-4 space-y-2.5 rounded-2xl border border-[#FAF7F2]/10 bg-[#141210] p-3.5 text-xs text-[#E6DBD0]">
            {isIos ? (
              <>
                <li className="flex items-start gap-2.5">
                  <Share aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">1.</strong> Tap{" "}
                    <strong className="text-[#FAF7F2]">Share</strong> in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">2.</strong> Choose{" "}
                    <strong className="text-[#FAF7F2]">Add to Home Screen</strong>.
                  </span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-start gap-2.5">
                  <Download aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">1.</strong> Click the{" "}
                    <strong className="text-[#FAF7F2]">Install</strong> icon in your browser&apos;s
                    address bar (or open the browser menu).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Smartphone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">2.</strong> Confirm{" "}
                    <strong className="text-[#FAF7F2]">Install Kuro</strong> to add it to your
                    device.
                  </span>
                </li>
              </>
            )}
          </ol>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="kuro-interactive inline-flex min-h-10 items-center justify-center rounded-full border border-[#FAF7F2]/14 bg-[#141210] px-4 text-xs font-semibold text-[#D8CBBF] hover:border-[#FAF7F2]/28 hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
