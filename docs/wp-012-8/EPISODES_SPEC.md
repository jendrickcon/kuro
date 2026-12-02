# WP-012.8 — Slice 1: Your Kuro Episodes Media Library Specification

> **Package:** `WP-012.8` — UI/UX Foundations, Structure, and Dark-Studio Skin *(Owner-Led: Jendrick)*
> **Slice Scope:** Slice 1 covers the **Episodes** screen (`SessionEpisodesScreen`, `episodes-library.ts`, `.kuro-topic-*` tokens) only. Remaining `WP-012.8` screens (Home, Create, Preparation, Player, Splash parity) stay outside this slice.

---

## 1. Information Hierarchy & Dark-Studio Page Identity

1. **Page Header & Disclosure (`<= 145px` mobile top footprint):**
   - `<h1>`: `Your Kuro Episodes`
   - Supporting line: `Your latest conversations, ready to continue or replay.`
   - Inline disclosure (`QUIET_SESSION_DISCLOSURE`): `Episodes stay available until this tab closes.`
   - Accessible `?` trigger (`<button type="button">`, `min-h-11 min-w-11` (`>= 44×44px`), `aria-expanded`, `aria-controls`, `aria-describedby` when open) anchoring a floating `role="tooltip"` panel out of document flow (`0px` layout shift):
     - **Mouse hover:** `onPointerEnter` / `onPointerLeave` gated strictly on `event.pointerType === "mouse"` with a short cancelable close timeout across trigger + tooltip panel.
     - **Touch/pen:** tap toggles open/closed via `onClick`, never firing synthetic hover double-toggles; outside `pointerdown` and second tap close.
     - **Keyboard:** focus opens; `Escape` closes and returns focus to the `?` trigger; zero interactive elements inside the panel.
     - **Widths:** `w-full max-w-full` (`left: 0; right: 0`) on narrow mobile viewports (`320px`, `360px`), capped at `sm:w-[360px]` on wider screens.
     - **Eviction reporting:** appends the real `evictedCount > 0` sentence only when sessions exceed `MAX_SESSION_EPISODES = 5`.
2. **Featured Selection Priority (`selectFeaturedEpisode`):**
   - `1.` Most recently played generated episode (`lastPlayedAtMs` descending).
   - `2.` Otherwise newest created generated episode (`createdAtMs` descending).
   - `3.` Otherwise built-in Sample Preview (`1:48`, zero live `/api/tts` calls).
3. **Unified Featured Podcast Preview (`data-kuro-slot="episode-poster"`):**
   - Rendered as ONE semantic `<button type="button">` (`Play "${title}"`, `Continue "${title}"`, or `Replay "${title}"`, `active:scale-[0.98]`) containing the shared prototype `EpisodePoster` scene:
     - Dynamic `hosts[]` silhouettes tinted with canonical placeholder colors matching [kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx), warm overhead spotlight, subtle waveform backdrop monitor silhouette, and studio desk line (`0` external/generated images, `0` Canvas/Three.js).
     - Dark top gradient scrim (`>= 4.5:1` contrast) behind top-left 2-line clamped title (`kuro-clamp-2`) and top-right quiet `Sample Preview` badge (Sample Preview only).
     - Centered decorative `56×56px` Play/Replay icon (`aria-hidden="true"`).
     - Bottom-right `tabular-nums` duration stamp and bottom-edge `3px` terracotta progress line when real progress `> 0` (clamped `0–100%`).
   - Slim single-row metadata footer directly underneath: `HostDots` on left, `Quick`/`Detailed` + optional `%` + sibling `EpisodeOverflowMenu` (`>= 44×44px`, `Download WAV`, `Download transcript`, visually distinct `Remove from session`) on right — zero external Play buttons.
4. **Create-Next-Episode Band & Randomized 3-Tag Topic Row:**
   - Empty prompt: `What should your first episode explore?` · Populated prompt: `What should your next episode explore?`
   - Single dominant Create CTA (`data-kuro-episodes-primary-create="true"`): `Create a new episode`.
   - Curated college-study pool (`14` unique entries in `EPISODE_STARTER_TOPICS`), labeled `Need an idea?` (never `Genres`, `Filters`, or `Categories`).
   - Hydration safety: SSR and initial client render use deterministic `getInitialStarterTopicBatch()` (`0` `Math.random()` during render); a mount `useEffect` schedules non-repeating randomization via `requestAnimationFrame` (`0` hydration warnings).
   - Two-sibling row: `.kuro-topic-strip` (single-row horizontal scroll only when chips overflow narrow viewports, subtle `3px` thumb scrollbar, `overscroll-behavior-inline: contain`, truncated chips with full accessible labels routing to `#create` without auto-submit) + pinned circular `>= 44×44px` refresh `<button type="button" aria-label="Show different topic ideas">` using inline `currentColor` SVG with cumulative `+360deg` rotation, instant swap under `prefers-reduced-motion: reduce`, and manual-click-only `aria-live="polite"` announcement (`"New topic ideas shown."`).
5. **Recent Episodes & Empty / Populated Placement:**
   - Sorted newest-first (`createdAtMs` descending), excluding featured generated entry; `1` column compact horizontal rows `< 640px`, `2` columns at `sm:`, `3` columns at `lg:`.
   - Empty (`0` generated): Sample featured at top, `Your generated episodes will appear here.` under Recent, zero `Explore Kuro` duplicate.
   - Populated (`1–5` generated): featured at top, remaining entries (or `Your other generated episodes will appear here.` at `1` total) under Recent, and quiet `Explore Kuro` Sample Preview shelf near the bottom.

---

## 2. Measured `360×800` Mobile Fold Geometry

Measured live in Chromium at `360×800` (empty session, initial `#episodes` load):

| Band / Anchor | Measured Y / Bounds |
| --- | --- |
| Page `<header>` bottom Y | `140px` |
| Featured preview (`[data-kuro-episodes-featured]`) | `152px` – `387px` |
| Create + topic band (`[data-kuro-episodes-create-band]`) | `399px` – `585px` |
| Topic row bottom Y | `566px` |
| Pinned refresh button bounds | `left: 300px, right: 344px, 44×44px` |
| `Recent episodes` `<h2>` top Y | **`597px`** |
| Mobile bottom `<nav>` top Y | **`742px`** |

`Recent episodes` sits **`145px` above** the mobile bottom navigation bar with zero page-level horizontal overflow.
