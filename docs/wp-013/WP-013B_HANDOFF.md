# WP-013B Handoff — Visual Monitor, 36-Symbol Library, Workflow UI Parity & Player Refinement

**Branch:** `feat/wp-013b-visual-monitor-workflow-ui` (follow-up commits on existing OPEN PR #22 from `origin/main` at `7bacada159e9a828c2da3a60481494936dec5d01`)  
**Status:** Complete — Ready for Owner PR Review (`WP-013C` plush Kuro & loading studio NOT started; `generation-status.tsx`, Home 3D Kuro, and `splash-screen.tsx` untouched)

## 1. Summary of Changes

### Baseline Foundation (Committed in `e5630ac`)
1. **36-Symbol Vector Library & Determinism (`src/lib/experience/visual-icons.ts`)**
   - Exact `36`-symbol `24x24` vector library (`earth` -> `globe` alias, specificity-ordered keyword resolver) and progressive `turnProgress` helpers (`src/lib/experience/visual-presentation.ts`) driving all 4 Visual Monitor templates and 240-combo MP4 Canvas parity (`src/lib/experience/video-canvas-renderer.ts`).

### Revision 2 — Part A: Render Layer, Lip-Sync, Wide Camera & Sketchbook Ink (`2e080b5`, `b1c1190`)
1. **Approved UI Icon Package (`package.json`, `package-lock.json`, `scripts/lib/approved-dependencies.mjs`)**
   - Added `lucide-react@1.88.0` to approved runtime dependencies with AST/regex guardrail restricting `lucide-react` exclusively to named imports under `src/components/**`.
2. **Live Create Preview Motion & Panoramic Wide Camera (`kuromate-preview.tsx`, `studio-portrait-stage.tsx`, `podcast-stage.tsx`, `art-style-motion.ts`)**
   - Bounded `rAF` live speech clock (`PREVIEW_SPEECH_HZ`) pausing on `reducedMotion`, `document.hidden`, and offscreen `IntersectionObserver` + `createAdaptivePerfGuard`.
   - `680ms` panoramic Wide horizontal camera glides (`computeWideBroadcastTransform`, `resolveWideTransformTransition`); preview names and metadata moved outside the 9:16 stage; inside host chest pills hidden on Wide/Solo/Split.
3. **Real-Audio PCM WAV Lip-Sync (`audio-envelope.ts`, `speech-visemes.ts`, `episode-player.tsx`, `kuromate-character-svg.tsx`)**
   - 20ms PCM WAV RMS extraction with 95th-percentile speech loudness normalization, asymmetric attack/release smoothing (`0.58` / `0.36`), mouth open/close hysteresis (`0.14` / `0.09` / `0.06`), full `currentSegment.text` viseme extraction, and `scaleY(0.78 + clampedEnergy * 0.42)` mouth modulation.
4. **Sketchbook Rough-Pencil Filters & Flush Desk Seating (`art-style-defs.tsx`, `kuromate-character-svg.tsx`, `studio-panoramic-room.tsx`, `studio-desk-overlay.tsx`, `video-canvas-renderer.ts`)**
   - Ported `#sketch-ink-${uid}` (`feTurbulence` + `feDisplacementMap` + `feMorphology(dilate)` + ghost pencil offset pass) and `#sketch-wobble-${uid}` (gated behind `reducedMotion || disableTurbulence`), behind-head pastel highlighter swipe, `#F28B82` notebook margin line, and responsive desk tuck (`pb-[10.5%]` Wide/Solo, `pb-[18.5%]` Split-2, `z-[25]` desk ledge).

### Revision 2 — Part B: Create Capsule, Conic-Gradient Studio Orb, Idea Grid & Swatches (`ffe36f1`)
1. **Morphing Capsule Bar & Magnetic Studio Orb (`creation-form.tsx`, `globals.css`)**
   - Rounded-full dark capsule track (`rounded-full border border-[#FAF7F2]/10 bg-[#141210] p-1.5`) housing coral/locked `Create episode` + circular 48x48 Kuro Studio button ringed by `.kuro-studio-ring-pulse` and `.kuro-studio-orbit-glow` (orange/gold/cyan conic-gradient orbit disabled under `prefers-reduced-motion`).
   - Bright warm-white active `Kuro Studio` pill (`bg-[#FAF7F2] text-[#141210]`) with coral twin-star in Studio mode.
2. **Streamlined Create Controls (`creation-form.tsx`, `option-selector.tsx`, `suggested-topics.tsx`, `kuro-app-shell.tsx`)**
   - Moved `0 / 2,500` counter inside the bottom-right corner of the textarea frame; removed `Use study example`, standalone `Clear`, and Create's `Play sample` footer.
   - Replaced scrollable idea pills with equal-width full-row CSS grid (`grid-cols-2 sm:grid-cols-3`) + Lucide `RotateCw` refresh button; styled active `Tone` / `Kuromates` / `Length` pills solid white (`#FAF7F2` / `#141210`).
3. **Kuro Studio Reordering (`kuromate-studio-panel.tsx`, `style-button-swatches.tsx`)**
   - Ordered Studio cleanly: **Cast Style (5 cols)** -> **Art Style (3x2)** -> **Studio Backdrop (2x2)** -> **Kuromate Names (optional)** with accent-toned swatch glows and guaranteed contrast scrims.

### Revision 2 — Part C: Episodes Split Hero, Sample Poster Card, Player 390px Rail & +/-10s Seek (`a7eb12b`)
1. **Episodes Library Shelf (`session-episodes-screen.tsx`, `episode-mini-thumbnail.tsx`, `studio-style.ts`)**
   - Shared pure `formatStudioStyleSummary()`; upgraded populated hero to a horizontal split `Continue Watching` / `Recently Created` card (`sm:grid-cols-[300px_minmax(0,1fr)] md:grid-cols-[340px_minmax(0,1fr)]`); placed built-in Sample Preview cleanly inside `More Episodes` with a `Sample Preview` gold badge; removed `Explore Kuro` completely; replaced legacy SVG glyphs with named `lucide-react` icons while preserving IndexedDB offline states, 3D artwork framing, and `FloatingKuroIsland`.
2. **Unified AI Studio Player Split Frame & Seek Transport (`episode-player.tsx`, `playback-controls.tsx`)**
   - Unified Player frame (`lg:grid-cols-[minmax(0,1fr)_390px]`) pairing centered 9:16 stage with a flush `390px` desktop right rail: `<- Episodes` header, `•••` overflow menu, scrollable synchronized transcript (`kuro-studio-scroll`), and flush 2-button footer (`Save offline` + coral `Download Video`).
   - Upgraded transport bar to centered circular `-10s` (`RotateCcw` + `10`), coral Play/Pause/Replay, and `+10s` (`RotateCw` + `10`) wired to real `queue.seekToMs` (with `ArrowLeft`/`ArrowRight` ±10s shortcuts and turn fallback in Sample Preview).
3. **Non-Truncating Visual Monitor Cards (`src/components/kuro/visuals/{comparison,fact-card,process,timeline}-visual.tsx`)**
   - Replaced `truncate` with `whitespace-normal break-words leading-snug` across all Visual Monitor titles, headings, tokens, steps, and milestone labels while preserving zero internal scroll.

### Final Polish Pass (Before Owner PR Merge)
1. **Episodes Full-Bleed Poster Shelf, Natural Subtext & Offline Cap `15` (`offline-episode-db.ts`, `studio-style.ts`, `episodes-library.ts`, `episode-mini-thumbnail.tsx`, `session-episodes-screen.tsx`)**
   - Raised `MAX_OFFLINE_EPISODES = 15` (preserving `OFFLINE_DB_VERSION = 1`).
   - Added pure `formatEpisodeCardSubtext({ length, hostNames })` (`A quick / balanced / deep dive podcast with Maya & Leo`), replaced technical metadata lines across Episodes hero and `More Episodes` cards, switched `grid` thumbnails to edge-to-edge full bleed (`p-0`), and removed `"Play sample"` so Sample Preview and episode cards click directly.
2. **Create Length Labels, Sleek `Custom Names` & Single Coral Focus (`creation-form.tsx`, `kuromate-studio-panel.tsx`, `globals.css`)**
   - Updated length labels to `Quick (~1 min)`, `Balanced (~3 min)` (`"detailed"` enum), `Deep Dive (~5 min)`.
   - Renamed section to `Custom Names` (`Optional`), moved colored dots (`Maya #3B82F6`, `Leo #F59E0B`, `Sam #10B981`) inside dark input pills (`[data-kuro-input-shell="true"]`), simplified placeholders (`Maya`/`Leo`/`Sam`), and suppressed the legacy inner cyan outline so Topic textarea & Custom Names show one crisp coral focus ring.
3. **Error Card Alignment & Dismiss `X`, Mobile Leo Seating & Noir Pin Colors (`form-error.tsx`, `kuro-app-shell.tsx`, `kuromate-preview.tsx`, `kuromate-character-svg.tsx`, `video-canvas-renderer.ts`)**
   - Aligned `RecoverableErrorCard` flush with Create (`max-w-[1040px]`), refined glass-crimson border, added `onDismiss` `X` button (`data-kuro-error-dismiss="true"`), and stacked mobile actions cleanly (`flex-col sm:flex-row`).
   - Removed middle-host `-translate-y-1.5` (and `baseY - 12` thumbnail lift) so Maya, Leo, and Sam sit flush on the desk across mobile & card previews.
   - Mapped Noir signature fedora feather & pin colors deterministically (`Maya #3B82F6`, `Leo #F59E0B`, `Sam #10B981`, `Guest #C084FC`) across all 6 Art Styles (including Sketchbook) and MP4 Canvas exports.
4. **Player Viewport Fit, Playing Crispness, Menu Cleanup & Floating Island Nav (`episode-player.tsx`, `podcast-stage.tsx`, `studio-portrait-stage.tsx`, `kuromate-host.tsx`, `pixel-art-canvas.tsx`, `art-style-motion.ts`, `app-navigation.tsx`, `floating-kuro-island.tsx`, `globals.css`)**
   - Overrode `.kuro-portrait-frame` cleanly inside `[data-kuro-player-split="true"]` at `lg` (`100%` height, `aspect-[9/16]`) so circular `-10s / Play / +10s` and rail footer buttons never clip at `1280x720` or `1280x800`.
   - Fixed playback vs. paused blur by adding `computeWideSvgViewBox` (native SVG `viewBox` Wide zoom without CSS `scale()` over `<PixelArtCanvas>`), omitting blurred `.kuromate-stage-light`/`.kuromate-desk-shadow` in Pixel Art mode, sizing cell-mode SVGs natively without CSS `scale3d`, and replacing fractional speaking `scale()` with integer translation.
   - Styled `AppNavigation` as floating glass pill islands (`data-kuro-nav-island="desktop"` / `"mobile"`) with `FloatingKuroIsland` cleared cleanly above mobile dock.

### Commit 1 — Stage Motion, Focus Overscan, Full-Bleed Player Scrim & Episodes Header/Hover Play
1. **Focus Shot Overscan (`studio-portrait-stage.tsx`, `podcast-stage.tsx`, `kuromate-preview.tsx`)**
   - Expanded camera-animated Focus backdrop wrappers with `-inset-[8%]` overscan bleed so `roomRotateYDeg` (`±4.5°`) and parallax never expose vertical dark gaps on left/right edges.
2. **Unhurried Lively Preview & Centered Visual Cut (`studio-room.ts`, `art-style-motion.ts`, `studio-camera.ts`, `speech-visemes.ts`, `kuromate-character-svg.tsx`, `kuromate-preview.tsx`, `studio-portrait-stage.tsx`)**
   - Extended Wide preview choreography (`8.0s` for 2 hosts, `10.8s` for 3 hosts) with smoother `820ms cubic-bezier(0.22, 1, 0.36, 1)` (`720ms` stepped for Pixel Art/Claymation) zoom-focus-to-pan transitions (`0.16 -> 0.40`).
   - Added pure `computePreviewSpeechCadence()`, phrase-level eye glances (`phraseGlance`), wider head sway (`±4.4°`), dynamic eyebrow states, and higher desk-hand gesture lift (`-activeGesture * 13` + opposing hand counter-gesture).
   - Centered `preview === "visual"` framing (`panXPercent: 0, zoom: 1, roomRotateYDeg: 0`), suppressed Wide transform on Visual shots, and keyed shot containers to eliminate Focus→Visual horizontal jumps/twitches.
3. **Full-Bleed 9:16 Player Scrim (`episode-player.tsx`, `podcast-stage.tsx`, `playback-controls.tsx`, `globals.css`)**
   - Made `<PodcastStage>` full-bleed inside `.kuro-portrait-frame`, anchored Wide/Solo/Split desks at `bottom-[16%]` with a matching continuous desk apron (`[data-player-desk-apron="true"]`) beneath the bottom dark gradient scrim (`.kuro-player-bottom-dock` `absolute inset-x-0 bottom-0 z-30`), keeping Pixel Art full `540×960` height and all `-10s / Play / +10s` controls unclipped across `1280×800`, `1280×720`, and `390×844`.
4. **Episodes Header & Hover Layered Play SVG (`session-episodes-screen.tsx`, `episode-mini-thumbnail.tsx`)**
   - Removed the subtitle paragraph, storage disclosure sentence, and `?` tooltip button/panel below `Your Kuro Episodes`.
   - Added a centered translucent layered Play SVG overlay (`[data-kuro-thumb-hover-play="true"]`) revealing smoothly on card hover/focus (`group-hover` / `group-focus-visible`) for playable thumbnails without nested buttons.

### Commit 2 — Talking Mouth Cadence, Seamless Wide Zoom-Pan & Warm Dark Broadcast Hardware UI Polish
1. **Real Talking Mouth Cadence (`speech-visemes.ts`, `art-style-motion.ts`, `kuromate-preview.tsx`)**
   - Updated `computePreviewSpeechCadence()` so syllable valleys and periodic breath pauses dip below `MOUTH_CLOSE_THRESHOLD` (`0.09`) instead of clamping at `0.10`, opening and closing mouths continuously during speech.
   - Combined conversational syllable rate (`5.4` / `6.0 Hz`) with `captionProgress` inside `computeRealAudioSpeechSample()`, preserved consonant `"closed-m"` beats without overwriting back to `"open-ah"`, raised `PREVIEW_SPEECH_HZ` to `15 Hz` for continuous styles, and memoized `hosts` in `KuromatePreview` so the `rAF` clock advances without per-frame restarts.
2. **Seamless Wide → Zoom-In & Pan Choreography (`art-style-motion.ts`, `studio-room.ts`, `kuromate-preview.tsx`, `studio-portrait-stage.tsx`, `podcast-stage.tsx`)**
   - Upgraded `computeWideBroadcastTransform()` to hold establishing Wide (`turnProgress < 0.14`) and smoothly cubic-ease (`0.14..0.42`, `850ms cubic-bezier`) into speaker-tracking zoom & edge-safe pan (`1.30×` 2-host / `1.38×` 3-host outer / `1.22×` center Leo), feeding continuous `turnProgress` instead of binary steps so co-hosts remain partially visible while cameras glide smoothly between speakers.
   - Extended Wide preview sequences (`11s` 2-host / `13.5s` 3-host) with seamless multi-host panning.
3. **Warm Dark Broadcast Hardware UI Polish (`globals.css`, `kuro-app-shell.tsx`, `app-navigation.tsx`, `creation-form.tsx`, `option-selector.tsx`, `style-button-swatches.tsx`, `session-episodes-screen.tsx`, `episode-player.tsx`)**
   - Added recessed hardware wells (`kuro-hw-well`), `1px` top specular surface rims (`kuro-hw-surface`), coral CTA rim polish (`kuro-hw-cta`), tactile `0.985` tap compression (`kuro-hw-press`), `2.5%` subtle analog studio grain (`kuro-studio-grain`), staggered `More Episodes` reveal (`kuro-shelf-card-enter`), desktop-only `(hover: hover) and (pointer: fine)` poster hover lift (`kuro-poster-card-hover`), direct-DOM mouse spotlight (`kuro-spotlight-card`), clamped `±3.5px` magnetic gold Studio orb (`kuro-magnetic-orb`), and sleek mobile Transcript bottom sheet grab handle + specular top border (`.kuro-drawer-sheet`), all gated under `prefers-reduced-motion: reduce`.

### Commit 3 — Decoupled Natural Host Motion, Deep Neck Anchoring, Textured Desk & Unified Wide/Body-Centered Focus/Overlay Camera
1. **Decoupled Calm Conversational Motion (`speech-visemes.ts`, `kuromate-character-svg.tsx`)**
   - Slowed mouth cadence to a calm `~3.8–4.4 Hz` tempo without double-adding `syllableStep + progressStep`, while preserving consonant/pause `"closed-m"` closures and subtle `0.88 + energy * 0.22` vowel stretch.
   - Completely decoupled `headBobY` (`-2.0px..+0.9px` slow nod), `headTiltDeg` (`±2.4°` gentle sway), `eyebrowState` (`Math.sin(safeElapsed * 0.65)` slow phrase shifts), `gestureAmount` (slow ~`0.48 Hz` single-hand phrase arcs, max `-8px` lift / `±6°` rotation), and calm `earBounceDeg` (`±2.1°`) from fast syllable energy.
2. **Deep Neck Anchoring Behind Head (`kuromate-character-svg.tsx`, `video-canvas-renderer.ts`)**
   - Extended neck rect to `y="160" height="52" rx="8"` with pivot `${headCx} ${headCy + 46}` (mirrored in MP4 Canvas via `torsoTopY - neckH * 0.92`) so head bobs/tilts never expose the top edge of the neck across any Cast Style or Art Style.
3. **Textured Broadcast Desk & Unified 2-Mode Camera Architecture (`art-style-motion.ts`, `studio-room.ts`, `studio-desk-overlay.tsx`, `kuromate-preview.tsx`, `studio-portrait-stage.tsx`, `podcast-stage.tsx`)**
   - Held Wide calm at `zoom: 1, pan: 0, panY: 0` (supporting Side-by-Side Wide and 2-col / 3-row Split Wide).
   - Mounted ONE continuous panoramic tree across Side-by-Side Wide & Body-Centered Host Focus (`computeHostFocusTransform`: `1.34× / ±11.8% / -5.5%` for 2-host; `1.42× / ±13.8% / -5.8%` outer and `1.28× / 0% / -5.2%` center Leo for 3-host; `900ms cubic-bezier(0.22, 1, 0.36, 1)` around `50% 82%`) with extended aprons (`-bottom-[15%]` / `-bottom-[14%]`) and Art-Style-matched desk fascia textures (wood slats, pixel bevel vents, cardstock fold, riso halftone shadow, clay recess, sketchbook hatch).
   - Rendered Visualizations purely as upper-zone overlays (`showVisualOverlay`) on top of active Wide or Host Focus framing without camera jumps or resizes.

## 2. Verification Performed

All TypeScript, ESLint, 19 deterministic Node test suites, and production build passed cleanly (`0` failures):
- `npm run typecheck` — **PASS** (`0` errors)
- `npm run lint` — **PASS** (`0` errors, `0` warnings)
- `npm run build` — **PASS**
- `npm run test:schema` — **PASS** (`15` checks)
- `npm run test:wav` — **PASS** (`21` checks)
- `npm run test:audio-queue` — **PASS**
- `npm run test:experience` — **PASS** (`24` checks)
- `npm run test:wp-012-6` — **PASS** (`50` checks)
- `npm run test:compiled-playback` — **PASS**
- `npm run test:mascot-home` — **PASS**
- `npm run test:hero-interaction` — **PASS**
- `npm run test:wp-012-7` — **PASS** (`19` checks)
- `npm run test:wp-012-8` — **PASS** (`23` checks)
- `npm run test:wp-012-8:create-studio` — **PASS** (`29` checks)
- `npm run test:wp-012-8:mascot-parity` — **PASS** (`50` checks)
- `npm run test:wp-012-8:slice3` — **PASS** (`24` checks)
- `npm run test:wp-016` — **PASS** (`8` checks)
- `npm run test:wp-014` — **PASS**
- `npm run test:wp-016-5:offline` — **PASS** (`6` checks, updated cap `15` & `Balanced ~3/~5 min`)
- `npm run test:wp-016-5:video` — **PASS** (`7` checks)
- `npm run test:wp-013a` — **PASS** (`9` checks)
- `npm run test:wp-013b` — **PASS** (`18` checks, adding Check 18 for Commit 3 decoupled motion, neck anchor, textured desk & unified 2-mode camera)

**Built-Production Headless Chromium QA (`next start -p 3086`, screenshots in `commit3-motion-camera/` outside repo):**
- **Create (`1280×800`):** Verified Wide static (`zoom: 1, pan: 0, panY: 0`), calm decoupled mouth articulation (`["rest","round-oo","closed-m","wide-ee"]`), Body-Centered Host Focus Maya (`1.34× / +11.8% / -5.5%`), Leo (`1.34× / -11.8% / -5.5%`) with Visual Monitor overlaid cleanly without camera jump, Cat + Sketchbook close-up neck check (zero exposed neck top edge), 3-host Maya (`1.42×`) / Leo (`1.28×` + Visual) / Sam, and 2-col & 3-row Split Wide.
- **Player (`1280×800` & `390×844`):** Verified seamless Wide (`zoom: 1`) -> Body-Centered Host Focus Maya (`zoom: 1.34, pan: 11.8, panY: -4.2`) -> Visual Monitor Overlay over continuous stage, textured wood-slat desk fascia behind bottom scrim, `0` console/page errors, and `0` horizontal overflow.

### Micro-Fix Polish Pass (PR #22 Final Polish Before Merge)
- **Fullscreen Modal 100% Parity (`studio-preview-modal.tsx`, `kuromate-preview.tsx`):** Added `wideVariant?: "side-by-side" | "split"` and `showVisualOverlay?: boolean` to `StudioPreviewModalProps`, forwarding both from `KuromatePreview` directly into `StudioPreviewModal`'s `<StudioPortraitStage>` so Wide, Focus, Split, and Visual Monitor overlays mirror inline preview in lockstep.
- **Full-Size 2-Column Split Hosts & Constant Speaking/Listening Size (`studio-portrait-stage.tsx`, `podcast-stage.tsx`, `globals.css`):** Added `scaleClass="split"` (`w-[98%] aspect-[260/320]`) in Create `split-2`, added responsive full-width `[data-player-cam-split="true"] .kuromate-seat[data-cell-variant="split-2"]` styling in Player, aligned Pixel Art split scales (`0.96` Create / `0.88` Player), removed speaking width inflation (`54%`/`43%` → uniform `w-[52%]`/`w-[40%]`), locked `--speaking-boost: 1`, and removed cell-mode speaking `translateY(-2px)`.
- **Silky Smooth CSS SVG Transitions & Calmer Pacing (`kuromate-character-svg.tsx`, `speech-visemes.ts`, `studio-room.ts`, `art-style-motion.ts`):** Added `240ms cubic-bezier(0.22, 1, 0.36, 1)` CSS `transform` transitions (with `transformBox: "view-box"`) on head, desk hands, eyebrows, and dog ears for non-stepped styles (`!reducedMotion && !isPixel && !isClay`), refined `buildQuantizedSpeechSampleKey()` buckets (`headBobY * 4`, `headTiltDeg * 3`, `gestureAmount * 12`), calmed syllable cadence to `3.2–3.6 Hz` (`headBobY` `[-1.6, 0.7]`, `headTiltDeg` `±2.0°`), extended Create preview beats to `4600–5000ms`, and softened camera zoom-pan transition to `1050ms`.
- **Verification:** `npm run typecheck` (0 errors), `npm run lint` (0 errors, 0 warnings), `test:wp-013b` (`19` passed), `test:wp-013a` (`9` passed), `test:wp-012-8:create-studio` (`29` passed), `test:wp-012-8:slice3` (`24` passed), `test:experience` (`24` passed), `test:wp-016-5:video` (`7` checks), `npm run build` (compiled cleanly), `git diff --check` (exit 0).
- **Chromium QA (`next start -p 3086`, screenshots in `microfix/` outside repo):** Verified `0` console/page errors, inline Wide speaking vs listening host widths identical (`148.06px` vs `148.06px`, `diff: 0`), Player Wide speaking vs listening host widths identical (`165.91px` vs `165.91px`, `diff: 0`), fullscreen modal mirroring Focus + Visual Monitor overlay (`modalHasOverlay: true`, `modalZoom: "1.34"`) and 2-host Split (`modalHasSplit: true`, hosts filling `93.4%` / `92.3%` of each split column cleanly without clipping).

### Split Proportions & Bigger Laptop Micro-Fix (PR #22)
- **Consistent Split Backdrop Proportions (`studio-panoramic-room.tsx`, `art-style-motion.ts`):** Updated `split-left` / `split-right` panoramic `viewBox` crops from `280 80 315 675` / `845 80 315 675` to `365 -125 290 1030` / `785 -125 290 1030` (~`1.24×` relative to Wide `360 -253 720 1280`, synced in `computePanoramicCameraViewBox`) so lamps, shelves, and room landmarks stay proportionally matched to each host.
- **Bigger, Closer 2-Column Split Hosts (`studio-portrait-stage.tsx`, `podcast-stage.tsx`, `globals.css`):** Scaled 2-column Split hosts to `w-[128%] shrink-0` (Create) and `width: 128%; flex-shrink: 0` (Player `split-2`), plus `colW * 1.24` with per-column `<clipPath>` seam clipping in Pixel Art Split (Create & Player) so hosts appear ~`1.24×` closer than Wide with zero seam bleed or speaking size pop.
- **Bigger Wide Center Laptop (`studio-desk-overlay.tsx`, `video-canvas-renderer.ts`):** Enlarged Wide-only center laptop from `86×46` (`x=227, y=100`) to `116×60` (`x=212, y=86`; `y=84, height=62` for Claymation; emblem `cy=116, r=8.5/9.5`) and mirrored proportionally in MP4 Canvas (`56×30` + lid highlight strip).
- **Verification & Chromium QA (`next start -p 3086`, screenshots in `split-laptop/` outside repo):** `npm run typecheck`, `npm run lint`, `test:wp-013b` (`19` passed), `test:wp-013a` (`9` passed), `test:wp-012-8:create-studio` (`29` passed), `test:wp-012-8:slice3` (`24` passed), `test:experience` (`24` passed), `test:wp-016-5:video` (`7` checks), `npm run build`, and `git diff --check` all passed. Chromium verified `0` errors, Create Split host width (`177.11px`) > Wide host width (`148.06px`) across Editorial Vector, Pixel Art, and Sketchbook with proportional backdrops, clean Pixel Art seam clipping, unclipped faces, and visibly larger Wide center laptop across Create & Player.
