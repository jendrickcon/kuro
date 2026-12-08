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

### Revision 2 — Part C: Episodes Split Hero, Sample Poster Card, Player 390px Rail & +/-10s Seek
1. **Episodes Library Shelf (`session-episodes-screen.tsx`, `episode-mini-thumbnail.tsx`, `studio-style.ts`)**
   - Shared pure `formatStudioStyleSummary()`; upgraded populated hero to a horizontal split `Continue Watching` / `Recently Created` card (`sm:grid-cols-[300px_minmax(0,1fr)] md:grid-cols-[340px_minmax(0,1fr)]`); placed built-in Sample Preview cleanly inside `More Episodes` with a `Sample Preview` gold badge; removed `Explore Kuro` completely; replaced legacy SVG glyphs with named `lucide-react` icons while preserving IndexedDB offline states, 3D artwork framing, and `FloatingKuroIsland`.
2. **Unified AI Studio Player Split Frame & Seek Transport (`episode-player.tsx`, `playback-controls.tsx`)**
   - Unified Player frame (`lg:grid-cols-[minmax(0,1fr)_390px]`) pairing centered 9:16 stage with a flush `390px` desktop right rail: `<- Episodes` header, `•••` overflow menu (`Download Audio (.wav)`, `Download transcript (.txt)`, `Create another episode`), scrollable synchronized transcript (`kuro-studio-scroll`), and flush 2-button footer (`Save offline` + coral `Download Video`).
   - Upgraded transport bar to centered circular `-10s` (`RotateCcw` + `10`), coral Play/Pause/Replay, and `+10s` (`RotateCw` + `10`) wired to real `queue.seekToMs` (with `ArrowLeft`/`ArrowRight` ±10s shortcuts and turn fallback in Sample Preview).
3. **Non-Truncating Visual Monitor Cards (`src/components/kuro/visuals/{comparison,fact-card,process,timeline}-visual.tsx`)**
   - Replaced `truncate` with `whitespace-normal break-words leading-snug` across all Visual Monitor titles, headings, tokens, steps, and milestone labels while preserving zero internal scroll.

## 2. Verification Performed

All TypeScript, ESLint, 19 deterministic Node test suites, and production build passed cleanly (`0` failures):
- `npm run typecheck` — **PASS**
- `npm run lint` — **PASS** (`0` errors, `0` warnings — including Part A/A2/B/C files)
- `npm run build` — **PASS** (`.next/static/chunks/*.js`: `13` files, `2,024,383` bytes vs `1,997,419` bytes baseline, `+26.33 KB`)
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
- `npm run test:wp-012-8:mascot-parity` — **PASS**
- `npm run test:wp-012-8:slice3` — **PASS** (`24` checks)
- `npm run test:wp-016` — **PASS**
- `npm run test:wp-014` — **PASS**
- `npm run test:wp-016-5:offline` — **PASS** (`6` checks)
- `npm run test:wp-016-5:video` — **PASS** (`7` checks)
- `npm run test:wp-013a` — **PASS** (`9` checks)
- `npm run test:wp-013b` — **PASS** (`14` checks, including Part A/B/C parity & 240-combo MP4 Canvas matrix)

**Built-Production Headless Chromium QA (`next start -p 3086`, mocked `/api/episodes` & `/api/tts` PCM WAV):**
- Tested desktop `1280x800`, mobile `390x844`, and `320x667`: `0` console errors, `0` page errors, `0` horizontal overflows (`scrollWidth <= innerWidth`).
- Verified Create capsule bar, `kuroStudioRingPulse` & `kuroStudioOrbitSpin` animations (disabled cleanly under `prefers-reduced-motion: reduce`), internal textarea counter, equal-width 3-col / 2-col idea grid, solid-white active pills, zero legacy `Use study example`/`Clear`/`Play sample`, and Studio Cast -> Art -> Backdrop -> Names ordering.
- Verified Episodes empty & populated views: `Explore Kuro` removed, `Sample Preview` poster card rendered in `More Episodes`, and horizontal split hero active once generated.
- Verified unified Player `390px` right rail, `•••` menu items, 2 bottom buttons (`Save offline` + coral `Download Video`), and real circular `+10s`/`-10s` seeking (`0s -> 10s -> 0s`).
