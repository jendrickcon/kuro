"use client";

import { KuroMascotIdent } from "@/components/kuro/kuro-mascot-ident";

export interface FloatingKuroIslandProps {
  visible?: boolean;
  onCreateEpisode: () => void;
}

/**
 * Floating Kuro quick-create island shown cleanly bottom-right on idle `#episodes`.
 * Hosts Kuro's existing non-speaking studio mascot badge (`KuroMascotIdent`) ready for future
 * WP-013C plush swap without coupling to generation-status or home splash views.
 */
export function FloatingKuroIsland({
  visible = true,
  onCreateEpisode,
}: FloatingKuroIslandProps) {
  if (!visible) {
    return null;
  }

  return (
    <div
      data-kuro-floating-island="true"
      className="pointer-events-none fixed right-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-30 flex items-center justify-end md:right-6 md:bottom-6"
    >
      <button
        type="button"
        onClick={onCreateEpisode}
        aria-label="Create a new episode with Kuro"
        data-kuro-floating-create="true"
        className="kuro-interactive kuro-floating-island-btn pointer-events-auto inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full border border-[var(--kuro-studio-border-strong)] bg-[var(--kuro-studio-surface-hi)] p-1.5 text-xs font-bold text-[var(--kuro-studio-ink)] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.88)] hover:border-[var(--kuro-studio-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--kuro-studio-accent)] sm:pr-4 sm:pl-2 sm:py-1.5 sm:text-sm"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] p-0.5"
        >
          <KuroMascotIdent mode="static" className="h-8 w-8" />
        </span>
        <span className="hidden whitespace-nowrap sm:inline">Create episode</span>
      </button>
    </div>
  );
}
