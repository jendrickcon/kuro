import { getFixtureByHostCount } from "@/lib/episode/fixtures";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";

/** Canonical Kuromate identity → display palette. Names come from the fixture host list. */
const IDENTITY_TINT: Readonly<Record<KuromateIdentityProfileId, { body: string; accent: string }>> = {
  kuromate_maya_v1: { body: "#1E4ED8", accent: "#38E8FF" },
  kuromate_leo_v1: { body: "#D97706", accent: "#F5BE58" },
  kuromate_sam_v1: { body: "#059669", accent: "#7CE3B0" },
  kuromate_guest_01_v1: { body: "#7C3AED", accent: "#C4B5FD" },
  kuromate_guest_02_v1: { body: "#BE123C", accent: "#FDA4AF" },
  kuromate_guest_03_v1: { body: "#0E7490", accent: "#67E8F9" },
};

/**
 * Deterministic tint for a host, derived from its voiceId when it is a canonical identity and
 * otherwise from the episode cast order. Keeps the preview stable across renders.
 */
function resolveTint(voiceId: string, index: number) {
  if ((KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(voiceId)) {
    return IDENTITY_TINT[voiceId as KuromateIdentityProfileId];
  }
  const fallback = KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length];
  return IDENTITY_TINT[fallback];
}

/**
 * Studio cast vignette rendered from fixture hosts[].
 *
 * WP-012.6 R9 fix: the previous version drew 28x36 px figures inside a 920 px stage, so each
 * Kuromate occupied ~3% of the available width and read as an unidentified blob. Figures are now
 * a fixed, legible size (56x72 px at sm+, 44x56 px on mobile) and the stage height is capped so it
 * no longer leaves a large empty band. Widths stay within the card at 320 px because the row uses
 * `gap` + `justify-center` with a max 3-item cast and no horizontal scroll.
 *
 * Exposes `data-kuro-slot="cast-preview"` so WP-013 can swap bespoke artwork without touching
 * generator state or layout slots.
 */
export function KuromatePreview({ hostCount }: { hostCount: 2 | 3 }) {
  const { hosts } = getFixtureByHostCount(hostCount);
  const summaryText = hosts.map((host) => `${host.name} (${host.role})`).join(" · ");

  return (
    <section
      aria-label="Host preview"
      data-kuro-slot="cast-preview"
      data-cast-count={hosts.length}
      className="rounded-[var(--kuro-radius-xl)] border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-bg)] px-3.5 pt-3.5 pb-3 text-[var(--kuro-studio-ink)] sm:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold text-[var(--kuro-studio-ink)]">
            Selected Kuromate cast
          </h2>
          <p className="text-xs text-[var(--kuro-studio-ink-muted)]">
            Distinct roles collaborating around one study desk.
          </p>
        </div>
        <span className="font-mono-kuro shrink-0 rounded-full border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--kuro-studio-ink)]">
          {hosts.length} Kuromates
        </span>
      </div>

      {/* Stage: capped height so the figures fill it instead of floating in a wide void. */}
      <div
        aria-hidden="true"
        className="relative mt-3 overflow-hidden rounded-[var(--kuro-radius-md)] border border-[var(--kuro-studio-border)] bg-[var(--kuro-studio-surface)]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_18%,oklch(0.42_0.06_225/0.28),transparent_72%)]" />

        <div className="relative flex items-end justify-center gap-6 px-4 pt-10 pb-0 sm:gap-10">
          {hosts.map((host, idx) => {
            const tint = resolveTint(host.voiceId, idx);
            const elevated = hosts.length === 3 && idx === 1;
            return (
              <div
                key={host.id}
                className={`flex flex-col items-center ${elevated ? "-translate-y-1.5" : ""}`}
                title={`${host.name} — ${host.role}`}
              >
                {/* Head */}
                <div
                  className="relative flex h-9 w-11 items-center justify-center rounded-[42%] border-2 border-white/25 shadow-[inset_0_-3px_6px_rgba(0,0,0,0.35)] sm:h-11 sm:w-14"
                  style={{ backgroundColor: tint.body }}
                >
                  <div className="flex gap-2">
                    <span
                      className="h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2"
                      style={{ backgroundColor: tint.accent, boxShadow: `0 0 6px ${tint.accent}` }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2"
                      style={{ backgroundColor: tint.accent, boxShadow: `0 0 6px ${tint.accent}` }}
                    />
                  </div>
                </div>
                {/* Torso */}
                <div
                  className="-mt-px h-8 w-10 rounded-t-lg border-x-2 border-t-2 border-white/20 sm:h-10 sm:w-13"
                  style={{ backgroundColor: tint.body }}
                />
              </div>
            );
          })}
        </div>

        {/* Desk surface: full card width, so it reads as furniture rather than an overflowing bar. */}
        <div className="relative h-3 w-full border-t-2 border-white/15 bg-[var(--kuro-studio-surface-hi)]" />
      </div>

      <p className="mt-2 truncate text-center text-xs font-medium text-[var(--kuro-studio-ink)]">
        {summaryText}
      </p>
    </section>
  );
}
