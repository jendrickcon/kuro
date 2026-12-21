"use client";

import { useRef, type RefObject } from "react";
import { Download } from "lucide-react";
import {
  shouldHideMobileAppHeader,
  shouldShowMobileBottomNav,
  type KuroNavDestination,
  type KuroScreen,
} from "@/lib/experience/navigation";

export interface AppNavigationProps {
  currentScreen: KuroScreen;
  sessionCount: number;
  hasActivePreparation: boolean;
  showInstallButton?: boolean;
  onOpenInstall?: () => void;
  onNavigate: (target: KuroNavDestination) => void;
  /** Optional hidden 5-click Kuro logo callback launching isolated preview mode. */
  onLogoEasterEgg?: () => void;
  /** Mobile-only `#home` portal target anchored under the top sticky bar. */
  mobileIslandSlotRef?: RefObject<HTMLDivElement | null>;
  /** `studio` renders the nav on the dark broadcast surface (Home/Episodes). */
  tone?: "default" | "studio";
}

const NAV_ITEMS: ReadonlyArray<{ id: KuroNavDestination; label: string }> = [
  { id: "home", label: "Home" },
  { id: "create", label: "Create" },
  { id: "episodes", label: "Episodes" },
];

export function AppNavigation({
  currentScreen,
  sessionCount,
  hasActivePreparation,
  showInstallButton = false,
  onOpenInstall,
  onNavigate,
  onLogoEasterEgg,
  mobileIslandSlotRef,
  tone = "default",
}: AppNavigationProps) {
  const logoTapTimesRef = useRef<number[]>([]);
  const showMobileNav = shouldShowMobileBottomNav(currentScreen);
  const hideMobileHeader = shouldHideMobileAppHeader(currentScreen);
  const isStudio = tone === "studio";

  function handleLogoClick() {
    const now = Date.now();
    const recent = logoTapTimesRef.current.filter((ts) => now - ts <= 2400);
    recent.push(now);
    if (recent.length >= 5 && onLogoEasterEgg) {
      logoTapTimesRef.current = [];
      onLogoEasterEgg();
      return;
    }
    logoTapTimesRef.current = recent;
    onNavigate("home");
  }

  return (
    <>
      <header
        data-kuro-sticky-header="true"
        className={`${
          hideMobileHeader ? "hidden md:block" : "block"
        } sticky top-0 z-40 w-full border-b border-[#FAF7F2]/10 bg-[#141210]/90 backdrop-blur-md`}
      >
        <div
          data-kuro-nav-bar="full-width"
          className="relative mx-auto flex h-14 w-full max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleLogoClick}
              data-kuro-nav-logo="true"
              aria-label="Kuro — go to Home"
              className={`kuro-interactive inline-flex min-h-10 items-center gap-2 rounded-full px-2 py-1 text-left ${
                isStudio
                  ? "hover:bg-[#FAF7F2]/8"
                  : "hover:bg-[var(--kuro-surface-muted)]"
              }`}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect width="28" height="28" rx="8" fill="var(--kuro-studio-bg)" />
                <circle cx="11" cy="14" r="4.2" fill="var(--kuro-accent)" />
                <circle cx="18.5" cy="14" r="3.2" fill="var(--kuro-studio-ink)" />
              </svg>
              <span
                className={`font-display text-lg font-extrabold tracking-tight ${
                  isStudio ? "text-[var(--kuro-studio-ink)]" : "text-[var(--kuro-ink)]"
                }`}
              >
                Kuro
              </span>
            </button>
            <span
              className={`hidden text-xs font-medium sm:inline ${
                isStudio ? "text-[var(--kuro-studio-muted)]" : "text-[var(--kuro-ink-muted)]"
              }`}
            >
              More voices. Clearer ideas.
            </span>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <nav aria-label="Primary navigation" className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isCurrent =
                  currentScreen === item.id ||
                  (item.id === "create" && currentScreen === "prepare");
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => onNavigate(item.id)}
                    className={`kuro-interactive kuro-hw-press inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                      isCurrent
                        ? isStudio
                          ? "bg-[#2C2520] text-[#FAF7F2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          : "bg-[var(--kuro-studio-bg)] text-[var(--kuro-studio-ink)]"
                        : isStudio
                          ? "text-[#A89A8B] hover:bg-[#FAF7F2]/6 hover:text-[#FAF7F2]"
                          : "text-[var(--kuro-ink)] hover:bg-[var(--kuro-surface-muted)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === "episodes" ? (
                      <span
                        className={`font-mono-kuro inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                          isCurrent
                            ? "bg-[var(--kuro-accent)] text-white"
                            : isStudio
                              ? "border border-[#FAF7F2]/14 bg-[#141210] text-[#FAF7F2]"
                              : "border border-[var(--kuro-border)] bg-[var(--kuro-surface-muted)] text-[var(--kuro-ink)]"
                        }`}
                      >
                        {sessionCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {showInstallButton && onOpenInstall ? (
              <button
                type="button"
                data-kuro-install-trigger="desktop"
                onClick={onOpenInstall}
                className="kuro-interactive inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-[#E6DBD0] transition-colors hover:border-[#FFAA78]/50 hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
              >
                <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#FFAA78]" />
                <span>Install app</span>
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            {showInstallButton && onOpenInstall ? (
              <button
                type="button"
                data-kuro-install-trigger="mobile"
                onClick={onOpenInstall}
                aria-label="Install app"
                className="kuro-interactive inline-flex h-9 items-center gap-1 rounded-full border border-[#FAF7F2]/14 bg-[#1E1A17] px-2.5 text-[11px] font-semibold whitespace-nowrap text-[#E6DBD0] hover:border-[#FFAA78]/50 hover:text-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94B2B]"
              >
                <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#FFAA78]" />
                <span>Install</span>
              </button>
            ) : null}

            {hasActivePreparation ? (
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  isStudio
                    ? "border-[#FAF7F2]/14 bg-[#241F1B] text-[#FAF7F2]"
                    : "border-[var(--kuro-border)] bg-[var(--kuro-surface-muted)] text-[var(--kuro-ink)]"
                }`}
              >
                Preparing
              </span>
            ) : (
              <span
                className={`font-mono-kuro rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  isStudio
                    ? "border-[#FAF7F2]/12 bg-[#141210] text-[#A89A8B]"
                    : "border-[var(--kuro-border)] bg-[var(--kuro-surface-muted)] text-[var(--kuro-ink-muted)]"
                }`}
              >
                {sessionCount} saved
              </span>
            )}
          </div>

          {currentScreen === "home" && mobileIslandSlotRef ? (
            <div
              ref={mobileIslandSlotRef}
              data-kuro-mobile-island-slot="true"
              className="pointer-events-none absolute inset-x-0 top-[calc(100%-2px)] z-10 flex flex-col items-center md:hidden"
            />
          ) : null}
        </div>
      </header>

      {showMobileNav ? (
        <nav
          aria-label="Mobile navigation"
          data-kuro-nav-island="mobile"
          className="kuro-hw-surface fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 w-[calc(100%-24px)] max-w-[360px] -translate-x-1/2 rounded-full border border-[#FAF7F2]/12 bg-[#181411]/88 p-1.5 backdrop-blur-xl md:hidden"
        >
          <div className="grid grid-cols-3 gap-1">
            {NAV_ITEMS.map((item) => {
              const isCurrent = currentScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => onNavigate(item.id)}
                  className={`kuro-interactive kuro-hw-press flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-bold transition-colors ${
                    isCurrent
                      ? "bg-[#2C2520] text-[#FAF7F2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : isStudio
                        ? "text-[#A89A8B] hover:text-[#FAF7F2]"
                        : "text-[var(--kuro-ink)] hover:bg-[var(--kuro-surface-muted)]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === "episodes" && sessionCount > 0 ? (
                    <span
                      className={`font-mono-kuro rounded-full px-1.5 py-0.5 text-[10px] ${
                        isCurrent
                          ? "bg-[var(--kuro-accent)] text-white"
                          : "bg-[#141210] text-[#FAF7F2]"
                      }`}
                    >
                      {sessionCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      ) : null}
    </>
  );
}
