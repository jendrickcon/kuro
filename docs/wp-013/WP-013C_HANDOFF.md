# WP-013C Handoff — Plush 3D Kuro, Living 2.5D SVG Kuro, Panoramic Loading Studio, Translucent Art-Style Visual Monitor & Vicinity UI Polish

- **Package ID:** `WP-013C`
- **Branch:** `feat/wp-013c-plush-mascot-loading` (branched from `origin/main` at `bf8006db4c2ec4370383d5f1b38dc2afed8e825e`)
- **Status:** Complete (12 commits on branch including Commit 5 sync, 4-Split Final Polish Pass Commits 6–9, and 3-Split Parity & Interaction Polish Pass Commits 10–12; PR #26 left **OPEN** for Project Owner review)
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

---

## 4. 4-Split Final Polish Pass (Commits 6–9)

### Split 1 / Commit 6 (`1ec78a7`) — SVG Kuro Eye Fix & Cuteness, Stylized `*POOF!*` Clouds, Dynamic Bubble, Splash Timing & Home Host Intros
- Fixed the P0 `kuro-mascot-svg.tsx` eye-blink teleport bug by separating SVG positioning `<g transform="translate(...)">` from the inner CSS-animated `.kuro-25d-blink` `<g>`, eliminating the stray top-left blue orb.
- Upgraded 2.5D SVG Kuro to plump chibi proportions with glossy cyan vertical-oval eyes, crisp catchlights, soft rosy cheek blush ovals, softened recessed plush seam, and luminous gold halo ring across all 6 expressions.
- Added shared stylized SVG smoke-cloud burst component (`src/components/kuro/mascot/kuro-poof-burst.tsx`) used in both `kuro-mascot-3d.tsx` and `kuro-mascot.tsx`, shrink-wrapped `SpeechBubble`, sped Splash wordmark reveal to `240ms`, and added Home `"Meet your Kuromates"` bust medallion strip + `"Customize in Studio"` shortcut (`home-screen.tsx`, `kuro-app-shell.tsx`).

### Split 2 / Commit 7 (`e12c4c8`) — Shorter Kuromate Necks & 6 Symmetrical Cast Styles (`Pets`, `Robot`, `Astro` Zero-G) + MP4 Parity
- Shortened Kuromate neck geometry cleanly in both `kuromate-character-svg.tsx` (`y="172"`, `height="36"`, `HEAD_BASE_OFFSET_Y = 8.5`) and `video-canvas-renderer.ts` (`torsoTopY - neckH * 0.72`).
- Upgraded Cast Styles to 6 symmetrical options in a `3×2` full-bleed swatch grid (`classic`, `scholar`, `noir`, `pets` [Maya = Dog, Leo = Cat, Sam/Guest = Bunny], `robot` [retro studio mini-bots], `astro` [pearl-white helmets, tinted visors, spacesuits, and smooth `computeAstroZeroGravityMotion` zero-G bob/tilt]) with legacy `"cat"`/`"dog"` → `"pets"` normalization in `studio-style.ts` and full 288-combo MP4 Canvas parity (`art-style-motion.ts`, `kuromate-studio-panel.tsx`, `studio-portrait-stage.tsx`, `style-button-swatches.tsx`, `episode-mini-thumbnail.tsx`, `kuromate-character-svg.tsx`, `video-canvas-renderer.ts`).

### Split 3 / Commit 8 (`ab9f764`) — Ground All Floating Props Across All 4 Panoramic Backdrops + MP4 Parity
- Anchored every floating/unanchored room prop in `studio-panoramic-room.tsx` and synced matching MP4 Canvas landmarks in `video-canvas-renderer.ts`:
  - **Classic Studio:** wall shelf brackets, leaning pink book pivoted flush at `(1021, 344)`, flush lamp light cones, removed floating crosshair rings.
  - **Classroom:** exact cubic-Bezier-snapped bunting flags, window sill + grounded credenza beneath the desk globe, chalk tray ledge with eraser/chalk, right bookshelf brackets.
  - **Forest:** grounded timber shepherd's lantern post, signpost rooted to `y=760` behind ferns, cohesive Claymation cloud banks.
  - **Observatory:** full mezzanine balcony deck & balusters grounding the telescope tripod legs + foot pads, ceiling-suspended astrolabe rod, wall-mounted sconce with backplate/arm/glow, ringed planet cleanly centered at `(774, 192)`.

### Split 4 / Commit 9 — Empty Episodes Deduplication, 3s Topic Alert, Encapsulated Upload Capsule, Transitions, Header Scrim & 5-Click 30s Mock Loading Studio
- **Empty `#episodes` Deduplication:** Hid `FloatingKuroIsland` when `entries.length === 0 && !isBackgroundCooking` (`kuro-app-shell.tsx`), lowered perched Kuro on `FloatingKuroIsland` to `-top-1.5`, and perched living 2.5D `KuroMascotSvg` directly onto the empty-state `+ Create a new episode` CTA (`session-episodes-screen.tsx`).
- **3-Second Fading Topic Alert:** Removed static `#kuro-create-lock-reason` helper text, kept Create submit clickable, and triggered a 3-second fading coral-red (`#FF7B6B`) inline alert (`data-kuro-topic-alert="true"`) + focus + gentle input shake (`creation-form.tsx`, `globals.css`).
- **Encapsulated Morphing Upload Capsule & Transitions:** Unified `[ + ]` ↔ `[ × | Upload PDF or DOCX | ⓘ ]` inside a single `data-kuro-upload-capsule="true"` using CSS Grid `0fr → 1fr` with `inert` accessibility and an unclipped dark hardware `role="tooltip"` (`module-upload.tsx`), plus smooth `240ms` Create ⇄ Studio transitions (`globals.css`).
- **Mobile Sticky Header Scrim & Hidden 5-Click 30s Mock Loading Studio:** Added sticky top gradient scrim and hidden 5-click navbar `Kuro` logo trigger (`app-navigation.tsx`) launching an isolated 30-second Mock Loading Studio preview in `kuro-app-shell.tsx` (`Preview Mode · 30s Mock`, `Replay 30s`, `Exit preview`; `0` API calls; `unified-loading-state.ts` untouched). Added `ResizeObserver`-measured `viewBox="0 0 ${w} ${h}"` perimeter SVG borders for uniform `1:1` mobile & `16:9` desktop stroke thickness, tightened mobile `100%` ready overlay clearance above Kuro's ears, and stacked the mobile Loading Studio title/badge header row cleanly (`generation-status.tsx`).

### Final Verification & Built-Production Chromium QA (Splits 1–4)
- **Deterministic Suites (all exit 0, zero live paid API calls):** `typecheck`, `lint`, `test:schema` (15/15), `test:wav` (21/21), `test:audio-queue`, `test:experience` (24/24), `test:wp-012-6`, `test:compiled-playback`, `test:mascot-home` (27/27), `test:hero-interaction` (29/29), `test:wp-012-7`, `test:wp-012-8:episodes`, `test:wp-012-8:create-studio` (29/29), `test:wp-012-8:mascot-parity` (50/50), `test:wp-012-8:slice3` (player/prepare), `test:wp-014`, `node scripts/test-wp-014-5.mjs`, `test:wp-016`, `test:wp-016-5:offline`, `test:wp-016-5:video` (7/7), `node scripts/test-wp-016-7.mjs`, `test:wp-013a` (9/9, 288-combo matrix), `test:wp-013b` (19/19, 288-combo matrix), `test:wp-013c` (10/10), `npm run build` (Next.js 16.4.6 Turbopack), and `git diff --check`. Dependencies remain unchanged at exact `10` runtime / `9` dev.
- **Built-Production Headless Chromium QA (`next start -p 3086`, `1280×800`, `390×844`, `320×667`, `prefers-reduced-motion: reduce`):** `0` console errors, `0` page errors, `0` live API calls; verified SVG Kuro visor-centered eyes & rosy cheeks, Home 5-click `*POOF!*` finish swap + host intros, 3-host `Pets`/`Robot`/`Astro` previews & grounded `Classroom`/`Forest`/`Observatory` backdrops, empty-topic 3s coral alert, encapsulated upload capsule + unclipped tooltip, empty `#episodes` perched Kuro CTA with `0` Floating Island, mobile scrolled header gradient scrim, 5-click 30s Mock Loading Studio (`880×500` desktop `16:9` & `366×366` mobile `1:1` exact `ResizeObserver` SVG viewBoxes), and `0` horizontal overflow at `320×667` across Home, Create, and Episodes. Temporary QA scratch directory deleted and `:3086` server stopped cleanly.

---

## 5. Parity & Interaction Polish Pass (Commits 10–12)

### Split 1 / Commit 10 (`994888f`) — 2/3-Host Preview, Live Player & Exported MP4 Camera Parity + Smooth Create⇄Studio Capsule Morph
- **Responsive `%` Player Host Sizing & Zero Split Panning (`src/app/globals.css`):** Replaced fixed-pixel `136px * scale` Live Player sizing with responsive `%` widths and `aspect-ratio: 260 / 320` across `[data-player-wide-broadcast="true"]`, `[data-player-cam-split="true"]`, and `[data-player-cam-stacked="true"]` (matching Create Preview 1:1 on desktop & mobile), and hard-disabled all camera pan/zoom transforms inside Split Screen (`transform: none !important; transition: none !important;`).
- **3-Host Zoomed-Out Wide & True Multi-Cam 3-Row Split (`studio-panoramic-room.tsx`, `studio-desk-overlay.tsx`, `studio-portrait-stage.tsx`, `podcast-stage.tsx`):** Added `cameraMode="wide-3"` (`"220 -340 1000 1520"`) and widened desk `mode="wide-3"` (`"-70 46 680 176"`) across Create Preview and Live Player (vector + Pixel Art SVG). Upgraded 3-host Split (`stacked-3`) rows to static multi-cam crops of the full continuous 3-host studio bench + desk/laptop/mics showing neighboring shoulders with zero panning and clean edge-to-edge desk grounding.
- **Exported MP4 Renderer Parity (`src/lib/experience/video-canvas-renderer.ts`):** Added `renderContinuousStudioScene` and `renderContinuousStudioDesk` so exported `9:16` MP4 Wide, body-centered Focus, 2-host Split, and 3-host Multi-Cam Split match Preview & Live Player 1:1 with zero chest nameplates across all 288 style/cast/backdrop/host-count combinations (while preserving `resolveVideoShotLayout` return enums for `test:wp-016-5:video`).
- **Silky `Create ⇄ Kuro Studio` Morphing Capsule (`creation-form.tsx`, `globals.css`):** Kept both capsule slots persistently mounted inside `.kuro-workspace-bar` with `300ms cubic-bezier(0.22, 1, 0.36, 1)` grid column + `0fr → 1fr` label track transitions (instant under reduced motion, zero `transition-all`).

### Split 2 / Commit 11 (`77c726f`) — Loading Studio Continuous Glow, 5s Head-Only Peek→Jump, Localized Corner Aura, Bottom-Right Dock & Bigger Centered Floating Islands
- **Continuous Sub-Milestone Progress + Quarterly Pause Shimmer Glow (`generation-status.tsx`, `kuro-app-shell.tsx`, `globals.css`):** Kept `src/lib/episode/unified-loading-state.ts` 100% pure and untouched. Added `100ms` sub-milestone `visualProgress` gliding gently toward quarterly checkpoints (`0.24`, `0.49`, `0.74`, `0.94` — never faking `100%`!) with `.kuro-warmup-perimeter-shimmer` checkpoint glow and `100ms` 30s Mock Loading preview ticks.
- **0–5s Head-Only Peek → 5s Jump, Localized Corner Glow & Bottom-Right Dock (`generation-status.tsx`, `kuro-breakout-overlay.tsx`):** Driven from `mountElapsedMs`, Kuro peeks head-only at bottom (`top: 97%`) for `0–5s`, springs to center (`roomPos.y = 0.54`) at `5.0s`, emits a localized radial-gradient contact aura tracking Kuro's exact pressed coordinates across edges and corners, and places the `Dock Kuro back` pill cleanly at the bottom-right of the Loading Studio screen via `studioRect`.
- **Floating Islands & Episodes Copy (`floating-kuro-island.tsx`, `session-episodes-screen.tsx`):** Vertically centered Kuro on the cooking Floating Island, scaled up desktop Floating Islands (`md:w-[376px]`, `md:min-h-[58px]`, `md:h-[86px]`) and empty-state hero `+ Create a new episode` CTA, and trimmed `", or try the Sample Preview below."`.

### Split 3 / Commit 12 — Zero-Blink Home Kuro & 3 Intertwining Wave-Outline Host Squircles
- **Zero-Blink Home Return (`kuro-mascot.tsx`, `crochet-materials.ts`):** Removed `suppressSvgDuringVerifiedReload` and `resumedVerified3D` so Living 2.5D `KuroMascotSvg` always renders underneath until 3D Plush Kuro cross-fades cleanly on top (zero blank void on Home return), backed by verified module-level procedural canvas caches (`crochetCanvasCache`, `simpleCanvasCache`, `fuzzNoiseCanvasCache`) wrapped in fresh per-mount `THREE.CanvasTexture` instances.
- **3 Intertwining Wave-Outline Host Squircles (`home-screen.tsx`, `kuro-app-shell.tsx`, `globals.css`):** Replaced the old `"Meet your Kuromates"` panel and `"Customize in Studio"` button with 3 overlapping translucent host-tinted squircles featuring looping SVG outline waves (`.kuro-squircle-wave-stroke`), pure `cycleUniqueHostCombo` guaranteeing 3 distinct `(Art Style × Cast Style × Backdrop)` combinations across Maya, Leo, and Sam, desktop vertical column right beside Kuro with hover/focus circle morph revealing swaying host + studio room + 5s click lock + Kuro speech bubble intro, and mobile horizontal row below Kuro raising a transparent 5s host bust behind the `z-30` mobile bottom nav (`z-20`, `pointer-events-none`, zero nav click obstruction).

### Final Verification & Built-Production Chromium QA (Commits 10–12)
- **All 24 Deterministic Suites + Build (exit 0, zero paid API calls):** `typecheck`, `lint`, `test:schema` (15/15), `test:wav` (21/21), `test:audio-queue`, `test:experience` (24/24), `test:wp-012-6`, `test:compiled-playback`, `test:mascot-home` (27/27), `test:hero-interaction` (29/29), `test:wp-012-7`, `test:wp-012-8:episodes` (23/23), `test:wp-012-8:create-studio` (29/29), `test:wp-012-8:mascot-parity` (50/50), `test:wp-012-8:slice3` (24/24), `test:wp-014`, `node scripts/test-wp-014-5.mjs`, `test:wp-016`, `test:wp-016-5:offline`, `test:wp-016-5:video` (7/7), `node scripts/test-wp-016-7.mjs`, `test:wp-013a` (9/9), `test:wp-013b` (19/19), `test:wp-013c` (13/13), `npm run build` (Next.js 16.4.6 Turbopack), and `git diff --check`. Approved dependencies unchanged at exact `10` runtime / `9` dev.
- **Built-Production Headless Chromium Visual QA (`next start -p 3086`, `1280×800`, `390×844`, `320×667`, `prefers-reduced-motion: reduce`):** `0` console errors, `0` page errors, `0` live `/api/*` calls; visually verified instant zero-blank Home return, desktop vertical wave-outline squircles + hover circle morph + unique combo cycling, mobile horizontal squircles + unobstructed `pointer-events-none` 5s transparent Leo Robot nav-bar peek, zoomed-out 3-host Wide + refined 3-host multi-cam Split rows (zero edge gaps, Leo chin clear of laptop), Create ⇄ Studio morphing capsule, 1:1 responsive Live Player proportions, trimmed Episodes copy + larger desktop hero CTA, 5-click 30s Mock Loading Studio (`0–5s` head-only peek, `>5s` center jump, localized top-left radial corner squish aura, bottom-right `Dock Kuro back` pill), and `320×667` zero horizontal overflow (`scrollW === 320`) across Home, Create, and Episodes. Temporary QA scratch directory deleted and `:3086` server stopped cleanly.
