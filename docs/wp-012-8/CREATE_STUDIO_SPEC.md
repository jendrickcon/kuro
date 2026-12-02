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
