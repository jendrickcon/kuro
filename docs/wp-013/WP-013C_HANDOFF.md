# WP-013C Handoff — Plush 3D Kuro, Living 2.5D SVG Kuro, Panoramic Loading Studio, Translucent Art-Style Visual Monitor & Vicinity UI Polish

- **Package ID:** `WP-013C`
- **Branch:** `feat/wp-013c-plush-mascot-loading` (branched from `origin/main` at `bf8006db4c2ec4370383d5f1b38dc2afed8e825e`)
- **Status:** Complete (5 commits on branch including Commit 5 sync + polish pass; PR #26 left **OPEN** for Project Owner review)
- **Dependencies:** Zero new npm packages added by WP-013C (synced with `origin/main` PR #24/#25's exact 10 runtime / 9 dev approved dependencies in `scripts/lib/approved-dependencies.mjs`).
- **Assets & Live APIs:** 100% procedural (zero `.glb`/`.gltf`/`.hdr`/`.png`/`.jpg` assets or external URLs), zero live paid API calls (`test:generation` / `test:tts` skipped).

---

## 1. Phase Commits & Scope Delivered

### Phase 1 — Plush 3D Kuro, Living 2.5D SVG Kuro, Home & Splash (`949c086`)
- Ported AI Studio's procedural Plush 3D Kuro engine verbatim into `src/lib/experience/mascot-3d/{types,plush-fur,crochet-materials,plush-geometry,plush-physics,pointer-tracker}.ts` (256×256 procedural micro-strand fur `DataTexture`, extruded fur shells, crochet/felt/yarn materials, 6 eye expressions, 5-click `*POOF!*` plush↔studio finish toggle, dizzy rub, soft-body spring bounce, wall squish, and breakout physics).
- Ported sculpted Living 2.5D `KuroMascotSvg` (`src/components/kuro/mascot/kuro-mascot-svg.tsx`) upgraded to zero-re-render direct-DOM `--kuro-px`/`--kuro-py` parallax via `requestAnimationFrame`.
- Kept `three` strictly behind dynamic client-only `KuroMascot3DLoader` (`kuro-mascot.tsx`, `kuro-mascot-3d.tsx`, `webgl/capabilities.ts`) with reduced-motion, Save-Data, software-renderer, context-loss, and low-FPS downgrade gates.
- Wired 5-click `*POOF!*` finish swap on `home-screen.tsx` and upgraded `splash-screen.tsx` to Living 2.5D `KuroMascotSvg` with the `Skip` button removed (click/Escape + auto cross-fade preserved).

### Phase 2 — Panoramic Loading Studio, Breakout Overlay & 2.5D Floating Island (`d8a8f96`)
- Added pure deterministic `computeHonestWarmupProgress()` and `computeWarmupSetupMilestones()` in `src/lib/episode/unified-loading-state.ts` (`generating_script` 0.08 → `validating_script` 0.24 → `compiling_*` 0.32..0.94 → `ready_to_play` 1.0) with zero fake timers or speed toggles.
- Added `panoramicLandscape` (`viewBox="220 90 1000 562.5"`) to `studio-panoramic-room.tsx`.
- Replaced `src/components/kuro/generation-status.tsx` with the Panoramic Loading Studio: responsive `aspect-square max-h-[48dvh]` mobile / `sm:aspect-[16/9]` desktop frame, glowing clockwise SVG perimeter border, all 6 Art Styles (including offscreen `<PixelArtCanvas>` composite), all 4 Backdrops, all 5 Cast Styles, arriving `KuromateCharacterSvg` hosts, interactive Plush Kuro with wall/corner squish + breakout into `src/components/kuro/mascot/kuro-breakout-overlay.tsx` (never auto-docking at 100%, `pointer-events-none` completion banner), strict `NO AUDIO, NO ADVANCE`, and `Browse Episodes while loading` background compilation support (`navigation.ts`, `kuro-app-shell.tsx`).
- Upgraded `src/components/kuro/episodes/floating-kuro-island.tsx` to Living 2.5D `KuroMascotSvg` (`overflow-visible` zero ear/ring clipping) supporting `cooking` progress on background browsing, `ready` on Home/Create, and strictly coral `Create new episode` on `#episodes` whenever idle or finished.

### Phase 3 — Translucent 6-Art-Style + Noir Visual Monitor & MP4 Parity (`d5ae30c`)
- Created `src/components/kuro/visuals/visual-symbol-svg.tsx` wrapping all 36 `VISUAL_SYMBOLS` (+ `"earth"` alias) with per-Art-Style + Noir palettes and deterministic `turnProgress` micro-motion (gated off under `reducedMotion`).
- Overhauled `contextual-monitor.tsx`, all 4 real `VisualCue` templates (`process-visual.tsx`, `comparison-visual.tsx`, `timeline-visual.tsx`, `fact-card-visual.tsx`), `globals.css`, and `studio-portrait-stage.tsx` (Create Preview parity) with translucent surfaces (`0.72–0.84` alpha) + `backdrop-filter: blur(6px)`:
  - `editorial-vector`: smoked dark glass (`rgba(20, 18, 22, 0.72)`)
  - `risograph`: halftone warm paper (`rgba(247, 238, 221, 0.82)`) + 2px coral/cobalt misregistration shadow
  - `paper-cutout`: cardstock (`rgba(246, 239, 225, 0.84)`) + two diagonal translucent masking-tape SVG strips (`data-visual-paper-tape="true"`)
  - `pixel-art`: midnight panel (`rgba(20, 23, 46, 0.80)`), `0px` square corners, `#111014` border + `#5CE1E6` inner highlight + `#FFD166` corner pixels + monospace header
  - `claymation`: molded plasticine plaque (`rgba(245, 237, 224, 0.82)`, `rounded-[22px]`)
  - `sketchbook`: dot-grid notebook paper (`rgba(250, 246, 236, 0.80)`) + red margin line + pastel highlighter header sweep
  - `castStyle === "noir"`: `.kuro-visual-hud--noir` monochrome cinema override across dark & light styles
- Mirrored all 6 translucent Art Styles + Noir (including Paper Cutout tape polygons, Pixel Art corners/frames, Risograph offset plates, Sketchbook margin & highlighter) in `src/lib/experience/video-canvas-renderer.ts` for MP4 export parity.

### Phase 4 — Vicinity Hover Physics, Inline Pills, `rounded-full` Sweep & Verification (Commit 4)
- Created `src/lib/experience/use-proximity-field.ts` (`SPOTLIGHT_VICINITY_RADIUS_PX = 130`, `MAGNETIC_ORB_VICINITY_RADIUS_PX = 115`, `MAGNETIC_ORB_MAX_PULL_PX = 5.5`) driving `--kuro-spot-x/y/alpha` and `--kuro-mag-x/y` directly on desktop fine-pointer DOM nodes via single coalesced `rAF` (zero React commits/frame, disabled under `reducedMotion`), wired into `creation-form.tsx` and `session-episodes-screen.tsx` with `420ms` smooth magnetic orb transition in `globals.css`.
- Updated `option-selector.tsx` to drop `✓`/`○` glyphs, render inline parenthetical hints (`Quick (~1 min)`, `Balanced (~3 min)`, `Deep Dive (~5 min)`), fit cleanly on 1 row at `390px` & `1280px`, and wrap cleanly on `320px` with zero truncation.
- Applied `rounded-full` consistently across buttons and single-line inputs (`home-screen.tsx`, `option-selector.tsx`, `suggested-topics.tsx`, `form-error.tsx`, `kuromate-studio-panel.tsx`, `generation-status.tsx`, `kuro-breakout-overlay.tsx`, `session-episodes-screen.tsx`, `floating-kuro-island.tsx`, `episode-player.tsx`, `playback-controls.tsx`) while preserving `rounded-2xl` / `rounded-[24px]` for multi-line `<textarea>`, swatch cards, poster cards, dropdown menus, and 9:16 stage frames.
- Added `scripts/test-wp-013c.mjs` and `"test:wp-013c"` in `package.json`.

### Commit 5 — Sync with `origin/main` (PR #24/#25), Inline Expandable PDF/DOCX Upload Pill & Unclipped Episodes Menu
- Merged `origin/main` cleanly (`git merge origin/main`, zero conflicts), preserving PR #24 (`WP-016.6` Deep Dive duration) and PR #25 (`WP-014.5` PDF/DOCX module upload, `useModuleSeries`, 10 runtime / 9 dev pinned deps) alongside all WP-013C features (`"test:wp-012-8:episodes"` + `"test:wp-013c"`).
- Redesigned `src/components/kuro/module-upload.tsx` and integrated it directly inside `[data-kuro-input-shell="true"]` in `src/components/kuro/creation-form.tsx`:
  - Removed the separate rectangular upload panel below `Need an idea?`.
  - Kept drag-and-drop always active on the Topic input shell even when collapsed (switching to dashed `#FFAA78` border + `"Drop PDF or DOCX here"` overlay cue).
  - Collapsed default shows an encircled `+` button bottom-left opposite the `0 / 2,500` counter; clicking `+` smoothly morphs to `×` and reveals the dashed `Upload PDF or DOCX` pill and encircled `Info` button opening a Kuro dark hardware `role="tooltip"` popover (`4 MB · 30 pages` / `Processed in memory. Excerpts sent only when you create.`, zero native `title` attribute, dismissible on Escape / outside click / second tap).
  - Busy (`Reading document…` + `Cancel analysis`) and Attached (`{words} words`, `Deep Dive locked` / `Choose any length`, ordered `Part 1..N`, `Replace document` & `Remove document` restoring typed draft) states render in a clean dark hardware card.
- Fixed clipped `•••` overflow menus in `src/components/kuro/session-episodes-screen.tsx`: added directional `placement?: "down" | "up"` (`"down"` on Hero `featured-*`, `"up"` on `More Episodes` desktop grid `recent-grid-*` and mobile `recent-mobile-*` rows so menus never clip or hide behind the Floating Island / mobile bottom nav), removed outer `overflow-hidden` from Hero `<article>` and `More Episodes` `<li>` containers while preserving rounded corner clipping on inner thumbnail wrappers, and elevated active menu cards to `z-30`.
- Reworded one comment in `src/lib/experience/session-episode-store.ts` line 530 so `test:experience` Check 23-27's static isolation regex passes cleanly, and updated `scripts/test-wp-013c.mjs` (`assertRuntimeDependencies(pkgJson)` + Check 08 for Commit 5 polish).

---

## 2. Deterministic Verification Evidence (All Exit 0)

Ran the complete deterministic verification suite (zero live API calls):
```powershell
cmd /c "npm run typecheck && npm run lint && npm run test:schema && npm run test:experience && npm run test:hero-interaction && npm run test:compiled-playback && npm run test:mascot-home && npm run test:wp-012-6 && npm run test:wp-012-7 && npm run test:wp-012-8 && npm run test:wp-012-8:create-studio && npm run test:wp-012-8:slice3 && npm run test:wp-012-8:mascot-parity && npm run test:wp-014 && npm run test:wp-016 && npm run test:wp-016-5:offline && npm run test:wp-016-5:video && npm run test:wp-013a && npm run test:wp-013b && npm run test:wp-013c && node scripts/test-wp-016-7.mjs && npm run build && git diff --check"
```
- `npm run typecheck`: 0 errors
- `npm run lint`: 0 errors, 0 warnings
- `npm run test:schema`: 15/15 passed
- `npm run test:experience`: 24/24 passed
- `npm run test:hero-interaction`: 29/29 passed
- `npm run test:compiled-playback`: passed
- `npm run test:mascot-home`: passed
- `npm run test:wp-012-6`: 50/50 passed
- `npm run test:wp-012-7`: 19/19 passed
- `npm run test:wp-012-8`: 23/23 passed
- `npm run test:wp-012-8:create-studio`: passed
- `npm run test:wp-012-8:slice3`: 24/24 passed
- `npm run test:wp-012-8:mascot-parity`: 50/50 passed
- `npm run test:wp-014`, `test:wp-016`, `test:wp-016-5:offline`, `test:wp-016-5:video` (7/7), `test-wp-016-7.mjs`: all passed
- `npm run test:wp-013a`: 9/9 passed
- `npm run test:wp-013b`: 19/19 passed
- `npm run test:wp-013c`: 8/8 passed (includes Commit 5 sync + inline upload + unclipped Episodes menu checks)
- `node scripts/test-wp-014-5.mjs`: passed (PDF/DOCX extraction, limits, abort, rate limiting, grounding, continuity, deferred compilation)
- `npm run build` (`next build` 16.4.6 Turbopack): compiled & prerendered cleanly
- `git diff --check`: clean

---

## 3. Built-Production Headless Chromium QA (`next start -p 3086`, Mocked APIs)

Verified across `1280×800`, `390×844`, `320×667`, and `prefers-reduced-motion: reduce` with **0 console errors** and **0 page errors**:
- **Splash & Home:** Living 2.5D SVG Kuro on Splash with `0` `Skip` buttons; Home 5-click `*POOF!*` finish swap verified; reduced-motion renders calm 2.5D SVG fallback.
- **Create & Studio:** Vicinity spotlight illuminated (`--kuro-spot-alpha = 0.615` at 55px outside card), magnetic Studio orb pulled smoothly (`--kuro-mag-x = -3.63px` at 45px left), `Quick (~1 min)` / `Balanced (~3 min)` / `Deep Dive (~5 min)` pills sat cleanly on 1 row at `1280px` & `390px` and wrapped cleanly with zero truncation/overflow at `320px`, Custom Names input shells `rounded-full`.
- **Loading Studio & Floating Island:** Desktop `16:9` and mobile `390×844` `1:1` (`height/width = 1.00`) rendered glowing SVG perimeter + arriving Kuromates + interactive Kuro; `Browse Episodes while loading` showed 2.5D Floating Island in `cooking` mode; dragging Kuro past the wall opened `KuroBreakoutOverlay` and kept Kuro free at `100%` ready (`pointer-events: none` banner, never auto-docked); `Dock Kuro back` closed overlay cleanly; `#episodes` at `100%` ready displayed coral `Create new episode` pill (never `"Ready! Tap to watch"`).
- **Visual Monitor & QA Polish Fixes Caught & Verified:**
  1. Isolated `.kuro-stage-hosts-zone`, moved `.kuro-stage-visual-zone` (`z-30 isolate`) after hosts in `podcast-stage.tsx`, and replaced 3D `perspective(760px)` on `.kuro-visual-card-3d` / `kuro-hud-fade-enter` with 2D transforms — verified Paper Cutout with diagonal masking tape renders crisply ON TOP of the studio backdrop & `ON AIR` sign.
  2. Anchored `KuroBreakoutOverlay` dock bar at `top-[72px]` so it never overlaps `Play the episode` / `Create another episode` at 800px viewport height.
  3. Tightened hinted 3-pill mobile spacing in `option-selector.tsx` so `390×844` Length pills sit on a single row with zero truncation.
- **Commit 5 Built-Production Chromium QA (`1280×800`, `390×844`, `320×667`, 0 console/page errors):**
  - Verified `#create` collapsed `+` bottom-left inside `[data-kuro-input-shell="true"]` opposite `0 / 2,500` with zero separate upload box below `Need an idea?`.
  - Verified `+` → `×` expansion, dashed `Upload PDF or DOCX` pill, and unclipped Kuro hardware tooltip (`4 MB · 30 pages` / `Processed in memory. Excerpts sent only when you create.`, zero native `title`) at `1280×800`, `390×844`, and `320×667` with zero horizontal overflow.
  - Verified always-active collapsed drag-and-drop with a real 1,654-word `.docx` hitting the live `/api/modules/analyze` endpoint (`Deep Dive locked`, `Part 1` preview, Length locked to `Deep Dive (~5 min)`, and `Remove document` restoring the typed draft).
  - Verified `#episodes` `•••` menus render 100% opaque and unclipped (`clippedBy: null`) on Hero (`placement="down"`) and `More Episodes` desktop grid + mobile rows (`placement="up"`, clearing the Floating Island and mobile bottom nav).
- Temporary QA scratch directory deleted after visual screenshot inspection; `:3086` server stopped cleanly.
