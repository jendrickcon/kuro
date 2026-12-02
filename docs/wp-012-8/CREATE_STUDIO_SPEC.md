# WP-012.8 — Slice 2: Create Experience & Kuromate Studio Specification

> **Package:** `WP-012.8` — UI/UX Foundations, Structure, and Dark-Studio Skin *(Owner-Led: Jendrick)*
> **Slice Scope:** Slice 2 covers the **Create screen**, **Shared Live Studio Preview (`KuromatePreview`)**, **in-place Kuromate Studio customizer**, **`StudioStyleConfig` presentation lifecycle**, and **pure `studio-camera.ts`** framing model. Portrait Player & Preparation styling + Home/Splash SVG parity belong to **Slice 3**.

---

## 1. Workspace Architecture & Morphing Action Bar

1. **In-Place Swappable Workspace (Zero Modal, Zero 6th Screen):**
   - `CreationForm` hosts `<KuromatePreview>` above the form card on mobile (`< 1024px`) and pinned in the sticky left column on desktop (`>= 1024px`). The preview never remounts when toggling modes (`CreateWorkspaceMode = "create" | "studio"`).
   - Redundant `Back to Home` button removed (`Home` navigation lives cleanly in top/bottom `AppNavigation`).
2. **Morphing Action Bar (`data-kuro-workspace-bar="true"`):**
   - **Create mode (`minmax(0, 1fr) 48px`):** Primary `Create episode` submit button (`type="submit"`, locked with `LockGlyph` + accessible helper reason when invalid; unlocked terracotta CTA when ready) + `48×48px` circular `Open Kuromate Studio` (`type="button"`).
   - **Studio mode (`48px minmax(0, 1fr)`):** `48×48px` circular `Return to episode creation` button (`type="button"`, ONLY returns to Create — never submits, clears draft, or resets `studioStyle`) + expanded `Kuromate Studio` indicator pill.
   - Smooth `270ms cubic-bezier(0.2, 0, 0, 1)` grid transition and `230ms` directional horizontal panel slide (`Create <-> Studio`); instant swap under `@media (prefers-reduced-motion: reduce)`.
   - Inactive panel applies both `inert` and `aria-hidden="true"` and collapses out of document flow (`0` focusable elements inside hidden panel); focus moves cleanly to the newly active panel heading after transition (`preventScroll: true`).

---

## 2. Studio Presentation Presets & Naming Validation (`studio-style.ts`)

- **3 Active Art Styles (zero `"Kurzgesagt"`, zero interactive 3D Diorama):** `Editorial Vector` (`editorial-vector`), `Risograph` (`risograph` — radial halftone grain + `2px` ink-plate offset + stepped settle), `Paper Cutout` (`paper-cutout` — cardstock edge shadow + stop-motion-inspired settle).
- **5 Procedural Backdrops (CSS/SVG only):** `Classic Studio`, `Classroom`, `Forest`, `Noir Lounge`, `Observatory`.
- **5 Procedural Placeholder Cast Styles (`data-kuro-slot="studio-preview"`):** `Classic`, `Cat`, `Dog`, `Noir`, `Scholar` — subtle ear/accessory accents over [kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx) tinted silhouettes (`h-9 w-11`, preserving `WP-012.6` Checks 6a/6b/6c; final artwork reserved for `WP-013`).
- **Tone Policy:** Strictly `Casual` and `Serious` (`Playful` excluded — reserved for `WP-014`).
- **Optional Presentation-Only Display Names:**
  - `resolveCanonicalKuromateKey` normalizes `host_maya` / `host_leo` / `host_sam` to `maya` / `leo` / `sam`.
  - Empty after trim reverts to canonical `Maya`, `Leo`, `Sam`. Valid custom names require `1–20` chars (`/^[\p{L}\p{N} '\u2019-]+$/u`, never silently truncated) and no case-insensitive duplicates across active hosts.
  - Stored strictly in memory on React draft + `SessionEpisodeRecord.studioStyle` (`removeSessionEpisode` / 5-item eviction / `disposeAll` release cleanly; **never** sent to `/api/episodes` or `/api/tts`).

---

## 3. Pure Camera Model & Future Three.js Mapping (`studio-camera.ts`)

`studio-camera.ts` converts either Studio preview selections (`"wide" | "focus" | "visual"`) or live playback `EditorialShotDecision` objects from [editorial-shot-selector.ts](../../src/lib/experience/editorial-shot-selector.ts) into deterministic `StudioCameraInstruction` coordinates:

- **CSS / SVG Integration (Slice 2 + Slice 3):** Emits `--studio-camera-x`, `--studio-camera-y`, `--studio-camera-zoom`, `--studio-camera-room-rotate-y`, `--studio-camera-fg-parallax`, `--studio-camera-bg-parallax`, `--studio-camera-duration`, `--studio-camera-easing` (`0ms` under reduced motion, `0` per-frame `requestAnimationFrame` loops).
- **Post-WP-016 Three.js Integration Mapping:**
  - `camera.position.x` ⇐ `-panXPercent * 0.08`
  - `camera.position.y` ⇐ `panYPercent * 0.06`
  - `camera.position.z` / `fov` ⇐ scaled inversely by `zoom`
  - `studioGroup.rotation.y` ⇐ `roomRotateYDeg * (Math.PI / 180)`

---

## 4. 9:16 Portrait Live Studio Preview & Fullscreen Modal (Slice 2.5)

- **Shared 9:16 Portrait Broadcast Stage ([studio-portrait-stage.tsx](../../src/components/kuro/studio/studio-portrait-stage.tsx)):**
  - Pure React/SVG/CSS 9:16 (`aspect-[9/16]`) live stage mirroring Kuro's portrait podcast stage (`Wide`, `Focus`, `Visual`), reacting live to all 3 Art Styles (`Editorial Vector`, `Risograph`, `Paper Cutout`), 5 Backdrops (`Classic Studio`, `Classroom`, `Forest`, `Noir Lounge`, `Observatory`), 5 Cast Styles (`Classic`, `Cat`, `Dog`, `Noir`, `Scholar`), and optional custom display names.
  - **`Wide`:** Continuous stacked same-room multi-camera feed (`grid-rows-2` for 2 Kuromates, `grid-rows-3` for 3 Kuromates) with thin `kuro-portrait-cam-divider` splits, seamless vertical/horizontal background alignment across stacked panes, angled spotlights, studio desk horizon, and restrained lower-edge `Name · role` caption.
  - **`Focus`:** Unsplit full-frame solo speaker shot (`data-portrait-focus-solo="true"`, zero empty stacked rows) with depth parallax and a dedicated lower studio desk & unobstructed `Name · Role` lower-third bar cleanly below the solo Kuromate.
  - **`Visual`:** Upper `KEY TRADEOFF MODEL` diagram display (`data-portrait-visual-display="true"`) styled to match the active art style + lower horizontal cast sharing the continuous studio desk (`data-portrait-visual-cast="true"`).
- **Responsive Create Placement ([kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx), [creation-form.tsx](../../src/components/kuro/creation-form.tsx)):**
  - **Desktop (`>= 1024px`):** Sticky left preview column (`lg:sticky lg:top-[76px]`) renders `StudioPortraitStage` bounded cleanly above the fold via `min(100%, calc((100dvh - 276px) * 9 / 16))` alongside a `44×44px` `Expand full studio preview` button (`data-kuro-preview-expand-desktop="true"`).
  - **Mobile / Tablet (`< 1024px`):** Preserves the compact above-fold preview rendered as one accessible `<button>` (`data-kuro-preview-expand-mobile="true"`, zero nested buttons) with a subtle `Full preview` corner hint pill; tapping opens the fullscreen 9:16 Studio Preview Modal.
- **Fullscreen Portal Modal ([studio-preview-modal.tsx](../../src/components/kuro/studio/studio-preview-modal.tsx)):**
  - Mounts via `createPortal(..., document.body)` at `z-[100]` (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), locks `document.body.style.overflow = "hidden"`, marks non-portal `document.body` direct children `inert` + `aria-hidden="true"`, traps `Tab`/`Shift+Tab`, supports `Escape`, backdrop click, and `44×44px` close button with guaranteed focus restoration to the opener button, plus passive auto-director status.

---

## 5. Panoramic Same-Room Multi-Camera Stage & Auto-Directed Preview (Slice 2.5B)

- **Shared `600×180` Procedural Room Model ([studio-room.ts](../../src/lib/experience/studio-room.ts), [studio-panoramic-room.tsx](../../src/components/kuro/studio/studio-panoramic-room.tsx)):**
  - Every backdrop (`Classic Studio`, `Classroom`, `Forest`, `Noir Lounge`, `Observatory`) renders inside one shared `600×180` (`x = 300` central landmark, horizon `y = 122`, desk top `y = 148..180`) procedural SVG room rather than repeating per-feed centered rooms.
  - Same-room continuity comes from shared horizon/desk elevation, lighting temperature, wall/floor palette, directional key light per seat (`left`/`center`/`right`), center-spanning architectural landmarks, and unified art-style treatment. Horizontal dividers represent broadcast cuts rather than literal seamless tiling.
- **Seat-Specific Room Crops (`STUDIO_ROOM_WIDTH = 600`, `STUDIO_ROOM_HEIGHT = 180`):**
  - **Two-Host Wide:** Left seat `x: 0, width: 320` / Right seat `x: 280, width: 320` (`40`-unit overlap around center `x = 300`).
  - **Three-Host Wide:** Left `x: 0, width: 220` / Center `x: 190, width: 220` / Right `x: 380, width: 220`.
  - **Focus:** `left` (`x: 40, width: 230`), `center` (`x: 185, width: 230`), `right` (`x: 330, width: 230`).
  - **Visual:** Shared wide crop (`x: 40, width: 520`).
- **Enlarged Host Scale, Mic/Desk Continuity & Role-Label Removal ([studio-portrait-stage.tsx](../../src/components/kuro/studio/studio-portrait-stage.tsx)):**
  - Enlarged Kuromates in Wide (`row2` head `76×92px` / `82×98px`; `row3` head `56×68px` / `60×74px`; `solo` Focus head `116×140px` / `126×152px`), seated cleanly on the dark studio desk ledge with inward facing bias and restrained per-seat mic boom silhouettes below eye level.
  - Visible `explainer`, `learner`, and `skeptic` role labels removed from Create caption, Portrait stage (`Wide`, `Focus`, `Visual`), and Studio name labels; internal `hosts[].role` contracts remain intact.
- **Auto-Director Sequence & Single-Timer Lifecycle ([kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx), [studio-preview-modal.tsx](../../src/components/kuro/studio/studio-preview-modal.tsx)):**
  - Manual `Camera Preview` (`Wide`, `Focus`, `Visual`) and modal focus-host buttons completely removed (`KuromateStudioPanel` + `StudioPreviewModal`).
  - Pure `getAutoDirectorPreviewSequence` cycles deterministically: 2-host (`Wide 4000ms -> Focus 0 3000ms -> Focus 1 3000ms -> Visual 4000ms`), 3-host (`Wide 4000ms -> Focus 0 2800ms -> Focus 1 2800ms -> Focus 2 2800ms -> Visual 4000ms`).
  - **Single Timer Owner:** Owned strictly by `KuromatePreview` and shared across Desktop inline, Mobile preview, and Fullscreen Modal (opening/closing modal preserves active step without restarting). Pauses for `2500ms` on customization edits while preserving the current step, resets to `Wide` on `2 <-> 3` host count change, pauses without accumulating steps when tab is hidden (`visibilitychange`) or preview is offscreen (`IntersectionObserver` unless modal open), and holds on `Wide` with zero timers under `prefers-reduced-motion: reduce`.
  - **Passive Status:** Modal footer displays noninteractive `Auto-directed during playback` + `Wide · Host Focus · Visual` phase indicators (`0` buttons, `0` radio semantics, no per-step `aria-live` announcements).
  - **Known Boundary / Slice 3:** Preview auto-director simulates camera movement on Create/Studio only; real Portrait Player (`VideoPodcastStage`) and Broadcast Preparation `StudioStyleConfig` integration remain reserved for **Slice 3**.
