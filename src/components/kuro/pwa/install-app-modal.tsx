"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Download, Monitor, MoreVertical, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { KuroLogoMark } from "@/components/kuro/kuro-logo-mark";

export type InstallDevicePlatform = "desktop" | "ios" | "android";

export interface InstallAppModalProps {
  isOpen: boolean;
  canPromptInstall: boolean;
  isInstalling: boolean;
  onPromptInstall: () => void;
  onClose: () => void;
}

export function detectInstallPlatform(): InstallDevicePlatform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (/Android/i.test(ua)) {
    return "android";
  }
  return "desktop";
}

const PLATFORM_COPY: Readonly<
  Record<
    InstallDevicePlatform,
    { title: string; subtitle: string; body: string }
  >
> = Object.freeze({
  desktop: {
    title: "Install Kuro on Desktop",
    subtitle: "Standalone app window & offline replay",
    body: "Open Kuro in its own desktop window and replay saved episodes offline.",
  },
  ios: {
    title: "Add Kuro to Home Screen",
    subtitle: "Mobile app shortcut & offline replay",
    body: "Launch Kuro from your home screen and replay saved episodes offline.",
  },
  android: {
    title: "Install Kuro on Phone",
    subtitle: "Home screen app & offline replay",
    body: "Launch Kuro from your home screen and replay saved episodes offline.",
  },
});

/**
 * Device-aware Kuro PWA Install panel triggered from the top header's `Install app` control.
 * Distinct icons/copy/steps for Desktop, iOS Safari, and Android Chrome; closes via top-right ×,
 * Escape, or backdrop click (zero duplicate bottom Close button).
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
  const platform = useMemo<InstallDevicePlatform>(
    () => (isOpen ? detectInstallPlatform() : "desktop"),
    [isOpen],
  );
  const copy = PLATFORM_COPY[platform];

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
      data-kuro-install-platform={platform}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/72 backdrop-blur-xs"
      />

      <div className="kuro-hw-surface relative z-10 w-full max-w-[420px] rounded-3xl border border-[#FAF7F2]/14 bg-[#1A1613] p-5 text-[#FAF7F2] shadow-[0_28px_72px_rgba(0,0,0,0.78)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {platform === "desktop" ? (
              <KuroLogoMark className="h-11 w-11 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]" />
            ) : (
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#FAF7F2]/12 bg-[#141210] text-[#FFAA78]">
                <Smartphone aria-hidden="true" className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-lg font-extrabold tracking-tight">
                {copy.title}
              </h2>
              <p className="text-xs text-[#A89A8B]">{copy.subtitle}</p>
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

        <p className="mt-4 text-sm leading-relaxed text-[#D8CBBF]">{copy.body}</p>

        {canPromptInstall ? (
          <div className="mt-5">
            <button
              type="button"
              disabled={isInstalling}
              onClick={onPromptInstall}
              data-kuro-install-confirm="true"
              className="kuro-interactive kuro-hw-cta inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#D94B2B] px-5 py-2.5 text-sm font-bold text-[#FAF7F2] transition-colors hover:bg-[#E25A3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF7F2] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{isInstalling ? "Opening prompt…" : copy.title}</span>
            </button>
          </div>
        ) : (
          <ol className="mt-4 space-y-2.5 rounded-2xl border border-[#FAF7F2]/10 bg-[#141210] p-4 text-xs text-[#E6DBD0]">
            {platform === "ios" ? (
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
                    <strong className="text-[#FAF7F2]">2.</strong> Tap{" "}
                    <strong className="text-[#FAF7F2]">Add to Home Screen</strong>.
                  </span>
                </li>
              </>
            ) : platform === "android" ? (
              <>
                <li className="flex items-start gap-2.5">
                  <MoreVertical aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">1.</strong> Tap the browser menu{" "}
                    <strong className="text-[#FAF7F2]">(⋮)</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Download aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">2.</strong> Tap{" "}
                    <strong className="text-[#FAF7F2]">Install app</strong> or{" "}
                    <strong className="text-[#FAF7F2]">Add to Home screen</strong>.
                  </span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-start gap-2.5">
                  <Monitor aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">1.</strong> Click the{" "}
                    <strong className="text-[#FAF7F2]">Install</strong> icon in your browser&apos;s
                    address bar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Download aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#FFAA78]" />
                  <span>
                    <strong className="text-[#FAF7F2]">2.</strong> Click{" "}
                    <strong className="text-[#FAF7F2]">Install</strong> to pin Kuro to your taskbar
                    or desktop.
                  </span>
                </li>
              </>
            )}
          </ol>
        )}
      </div>
    </div>
  );
}
