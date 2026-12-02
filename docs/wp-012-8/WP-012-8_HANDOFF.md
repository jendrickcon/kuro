# WP-012.8 — Cumulative Handoff: UI/UX Foundations (Slice 1 + Slice 2 + Slice 2.5)

- **Status:** Slice 1 (Episodes) + Slice 2 (Create & Kuromate Studio) + **Slice 2.5 (9:16 Portrait Live Studio Preview & Fullscreen Modal)** Complete · **Slice 3** (Player/Preparation style integration & Home/Splash SVG parity) Not Yet Started
- **Work Package:** `WP-012.8` — UI/UX Foundations, Structure, and Dark-Studio Skin *(Owner-Led: Jendrick)*
- **Branch:** `feat/wp-012-8-ui-ux-foundations-skin` · **Draft PR:** [#14](https://github.com/jendrickcon/kuro/pull/14)
- **Base (`origin/main`):** `6ecb8fb87973f3abe18b0f0768a8e1d8c2b1ce97` (`PR #13` WP-012.7 merged)

---

## 1. Slice Summary & Boundaries

- **Slice 1 (`49e8fc2`) — Your Kuro Episodes:** Unified `EpisodePoster` (`data-kuro-slot="episode-poster"`) featured preview button, `?` temporary-session tooltip (`44×44px`, `pointerType === "mouse"` hover guard, `Escape` focus return, `evictedCount > 0` note), hydration-safe randomized 3-tag `EPISODE_STARTER_TOPICS` + pinned `44×44px` refresh (`+360deg`), newest-first Recent episodes, and `360×800` above-fold alignment (`Recent episodes` at `597px` vs. bottom nav at `742px`). See [EPISODES_SPEC.md](./EPISODES_SPEC.md).
- **Slice 2 — Create Experience & Kuromate Studio:**
  - Evolved [kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx) in-place (`data-kuro-slot="studio-preview"`) anchored above / sticky-left across mode transitions, preserving `WP-012.6` Checks 6a/6b/6c.
  - Added pure [studio-style.ts](../../src/lib/experience/studio-style.ts) (`Editorial Vector`, `Risograph`, `Paper Cutout`; `Classic Studio`, `Classroom`, `Forest`, `Noir Lounge`, `Observatory`; `Classic`, `Cat`, `Dog`, `Noir`, `Scholar`; canonical `host_maya`/`host_leo`/`host_sam` name validation) and [studio-camera.ts](../../src/lib/experience/studio-camera.ts) (`--studio-camera-*` CSS framing + post-WP-016 Three.js coordinate contract).
  - Refactored [creation-form.tsx](../../src/components/kuro/creation-form.tsx) with morphing top bar, locked Create validation + Lock icon, `KuromateStudioPanel`, `inert`/`aria-hidden` inactive-panel exclusion, and [suggested-topics.tsx](../../src/components/kuro/create/suggested-topics.tsx) sharing Slice 1's `EPISODE_STARTER_TOPICS` pool cleanly via client `requestAnimationFrame`.
  - Preserved strict `Casual` / `Serious` tones (`Playful` deferred to `WP-014`), sample preview zero-call retention, `/api/episodes` payload isolation, and in-memory lifecycle via [session-episode-store.ts](../../src/lib/experience/session-episode-store.ts) + [kuro-app-shell.tsx](../../src/components/kuro/kuro-app-shell.tsx).
  - See [CREATE_STUDIO_SPEC.md](./CREATE_STUDIO_SPEC.md).

---

## 2. Verification & QA Evidence (Zero Live Quota Spent)

- **Focused Suites:**
  - `npm run test:wp-012-8`: **`23` passed, `0` failed**
  - `npm run test:wp-012-8:create-studio`: **`15` passed, `0` failed**
  - `npm run test:wp-012-6`: **`50` passed, `0` failed** (`Checks 1–47` inclusive)
  - `npm run test:experience`: **`24` passed, `0` failed**
  - `npm run test:wp-012-7`: **`18` passed, `1` failed** (pre-existing Windows CRLF `\n` check mismatch #13 on untouched `src/components/kuro/mascot/kuro-mascot.tsx`; confirmed `git diff origin/main -- src/components/kuro/mascot/kuro-mascot.tsx` empty)
- **Full Deterministic Chain (`npm run typecheck && npm run lint && test:schema && test:wav && test:audio-queue && test:experience && test:wp-012-6 && test:compiled-playback && test:mascot-home && test:hero-interaction && test:wp-012-8 && test:wp-012-8:create-studio && npm run build && git diff --check`):** All exited **`0`**. *(Live-quota `test:generation` and `test:tts` intentionally skipped to preserve Gemini/Deepgram quota.)*
- **No-Quota Chrome QA (`qa-wp-012-8-slice2.mjs` under external `Scratch/wp-012-8-slice-2-qa/`):** Verified locked/unlocked Create (`<10`, `10`, `2501` chars), topic chip apply & refresh, 3-Kuromate swap, all Studio presets + duplicate name lock + custom `"Professor K"` preservation across Sample Preview and `/api/episodes` mock payload check (`["hostCount", "input", "length", "tone"]`), `0ms` reduced-motion framing, `360×800` fold (`barBottomY: 482` above `bottomNavTopY: 742`), and `0` horizontal overflow across `320×640`, `360×800`, `390×844`, `430×932`, `768×1024`, `1280×800`, `1440×900`, and `150%` zoom (`0` console/page/hydration errors).

---

## 3. Slice 2.5 Addendum — 9:16 Portrait Live Studio Preview & Fullscreen Modal

- **Added Components & Styles:**
  - [studio-portrait-stage.tsx](../../src/components/kuro/studio/studio-portrait-stage.tsx): Pure SVG/CSS 9:16 live stage supporting stacked `Wide` (`grid-rows-2` / `grid-rows-3` continuous room motifs), solo `Focus` (zero empty rows, lower desk + unobstructed lower-third speaker caption), `Visual` (upper diagram display + lower shared horizontal cast), 3 art styles, 5 backdrops, 5 cast presets, custom names, and reduced motion.
  - [studio-preview-modal.tsx](../../src/components/kuro/studio/studio-preview-modal.tsx): Portal-mounted fullscreen dialog (`createPortal`, `z-[100]`, `aria-modal="true"`, body scroll lock, background `inert` + `aria-hidden`, strict `Tab` trap, `Escape`/backdrop/44×44 close with focus restoration, bottom `Wide | Focus | Visual` + Focus speaker pills).
  - Updated [kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx), [creation-form.tsx](../../src/components/kuro/creation-form.tsx), and [globals.css](../../src/app/globals.css), while preserving all `test:wp-012-6` Checks 6a–6c invariants.
- **Slice 2.5 Verification & Chrome QA:**
  - `npm run test:wp-012-8:create-studio`: **`21` passed, `0` failed** (`Checks 16–21` added for Slice 2.5).
  - Full deterministic suite (`typecheck`, `lint`, `test:schema`, `test:wav`, `test:audio-queue`, `test:experience`, `test:wp-012-6`, `test:compiled-playback`, `test:mascot-home`, `test:hero-interaction`, `test:wp-012-8`, `test:wp-012-8:create-studio`, `next build`, `git diff --check`) passed exit `0` after the final code edit.
  - Headless Chrome QA (`qa-wp-012-8-slice2-5.mjs` on `next start -p 3073`) passed across `320×640`, `360×800`, `1024×768` (`cardBottom: 761`), `1280×800` (`cardBottom: 793`), and `1440×900` (`cardBottom: 863`) with exact `0.5625` 9:16 aspect, verified `Wide`/`Focus`/`Visual` switching, `Tab` trap, `Escape` focus return, `Professor K` 3-host sync, `0ms` reduced-motion modal transition, and `0` console/page/hydration/request errors.
