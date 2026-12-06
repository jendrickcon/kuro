# WP-013A Handoff — Kuromate Character Foundation, Five True Art Styles, Panoramic Backdrops, Real-Audio Expressions & Tier 1 MP4 Parity

- **Branch:** `feat/wp-013a-kuromate-art-styles`
- **Base:** `origin/main` (`511c4b3007ce251e4a5e042f2ee92c962d8bf2d4`)
- **Status:** Complete & verified locally and in headless Chrome (`:3085`)

---

## 1. Delivered Scope & File Inventory

### Pure Domain & Style Logic
- **`src/lib/experience/studio-style.ts`**:
  - Expanded active Art Styles from 3 to 5 (`editorial-vector`, `risograph`, `paper-cutout`, `pixel-art`, `claymation`; default `"editorial-vector"`).
  - Centralized normalization inside `cloneStudioStyleConfig()` so legacy 3-style or unknown stored values normalize cleanly without touching `offline-episode-db.ts` or `session-episode-store.ts`.
  - Added `KuromateVisualIdentityKey` (`maya | leo | sam | guest`) and `resolveKuromateVisualIdentityKey()`.
- **`src/lib/experience/art-style-motion.ts`** *(new)*:
  - Pure DOM/React/timer-free module exporting `BAYER_4X4`, `ART_STYLE_SPEECH_HZ` (`12 / 10 / 10 / 9 / 8` Hz), `quantizeArtStyleTime`, `computeClaymationJitter`, `resolveHostRoomZone`, `computeThreeRowZoneViewBox`, `computeWideBroadcastTransform`, `computePanoramicCameraViewBox`, `computePixelArtBufferSize`, and `snapCrispCelPixelBuffer`.
- **`src/lib/experience/speech-visemes.ts`** *(new)*:
  - Pure DOM/React/timer-free module exporting `VISEME_SHAPES` (`rest | closed-m | open-ah | wide-ee | round-oo | grin-laugh`), `extractCaptionVisemes`, `resolveLookDirection`, `computeRealAudioSpeechSample`, and `buildQuantizedSpeechSampleKey`.
- **`src/lib/experience/studio-camera.ts`**:
  - Added `pixel-art` (`180ms`, `steps(3, end)`) and `claymation` (`250ms`, `steps(4, end)`) camera transitions while zeroing transition duration when reduced motion is active.
- **`src/lib/experience/visual-presentation.ts`**:
  - Exported `resolveStudioBackdropPalette` helper over the single canonical `STUDIO_BACKDROP_PALETTES` registry.

### Stage Rendering, SVG Character System & UI
- **`src/components/kuro/studio/art-style-defs.tsx`** *(new)*:
  - Exports `RISO_PALETTE`, scoped `ArtStyleDefs`, and single-stage-root `StageArtStyleDefsRoot` with reduced-motion SVG filter gating.
- **`src/components/kuro/player/kuromate-character-svg.tsx`** *(new)*:
  - Composed SVG character system with `useId()`-scoped clip/filter IDs, 4 visual identities (`Maya`, `Leo`, `Sam`, `Guest`), all 5 Cast Styles (`classic`, `cat`, `dog`, `noir`, `scholar`), all 5 Art Styles, 6 true phoneme visemes, eye blinking, eyebrows, look direction, reactive arms/hands, and `embedded`/`embeddedBox` composite mode.
- **`src/components/kuro/studio/studio-panoramic-room.tsx`**:
  - Upgraded all 5 continuous `600×180` studio rooms across all 5 Art Styles, including the **Noir + Pixel Art** mid-slate backlit silver-fog contrast guard (`#3B4254`, `#4A5268`, `#94A3B8`/`#CBD5E1`/`#E2E8F0` rim), Risograph dark-room dot washes, Paper Cutout shadows, and `animateWarmup` preparation animations.
- **`src/components/kuro/studio/pixel-art-canvas.tsx`** *(new)*:
  - Single stage-level offscreen `<canvas data-kuro-pixel-stage="true">` rasterizing the composed stage SVG via `XMLSerializer` + `Blob` URL (`revokeObjectURL` cleanup), `ResizeObserver`, `imageSmoothingEnabled = false`, `snapCrispCelPixelBuffer`, and zero renders while paused.
- **Stage & Studio UI Wiring**:
  - `src/components/kuro/studio/kuromate-studio-panel.tsx`: Responsive 5-option Art Style grid.
  - `src/components/kuro/player/kuromate-host.tsx`: Wired `KuromateCharacterSvg` while keeping `.kuromate-mic`, `.kuromate-floating-label`, and `data-*` attributes intact.
  - `src/components/kuro/player/podcast-stage.tsx`: Single `StageArtStyleDefsRoot`, single Pixel Art offscreen composite + `PixelArtCanvas` when `artStyle === "pixel-art"`.
  - `src/components/kuro/player/episode-player.tsx`: Added parent-owned quantized speech-state scheduler (`ART_STYLE_SPEECH_HZ`, skipping unchanged buckets via `buildQuantizedSpeechSampleKey`) alongside the 60 FPS `--kuro-audio-energy` rAF DOM loop.
  - `src/components/kuro/studio/studio-portrait-stage.tsx` & `src/components/kuro/kuromate-preview.tsx`: Upgraded Create previews to `KuromateCharacterSvg`, `StageArtStyleDefsRoot`, and `PixelArtCanvas`.
  - `src/app/globals.css`: Added `.kuro-visual-hud--pixel-art`, `.kuro-visual-hud--claymation`, `.kuromate-svg-figure`, and `.kuromate-svg-figure--pixel-hidden`.

### Tier 1 MP4 Export Parity
- **`src/lib/experience/video-canvas-renderer.ts`** & **`src/lib/experience/video-exporter.ts`**:
  - Added full 5-Art-Style Canvas 2D rendering, 5 Cast Styles, Maya/Leo/Sam/Guest silhouettes, 6 true phoneme visemes, look direction, blinking, eyebrows, Noir + Pixel Art mid-slate contrast boost, and single-pass offscreen `135×168` `VideoPixelStageBuffer` cached per quantized stage key with crisp `540×960` high-res nameplates, diagram HUD, captions, and footer overlaid cleanly after `4×` nearest-neighbor blit (`finally` cleanup sets `canvas.width = 0; canvas.height = 0`).

### Verification & Regression Tests
- **`scripts/test-wp-013a.mjs`** *(new)* & **`package.json`** (`test:wp-013a`):
  - Verifies pure modules, UI wiring contracts, Noir+Pixel guard, and full `5 × 5 × 5 × 2 = 250`-combination matrix (zero errors, zero role/brand leaks, bright caption safe zone).
- **Updated regression scripts**: `scripts/test-wp-012-8-create-studio.mjs`, `scripts/test-wp-012-8-player-prepare.mjs`, `scripts/test-wp-016-5-video.mjs`.

---

## 2. Verification Results

All automated checks passed on final commit state with exit code `0` and zero new dependencies (`dependencies: 7`, `devDependencies: 9`; `package-lock.json` unchanged):

- `npm run lint` — `0` errors, `0` warnings
- `npm run typecheck` — `0` TypeScript errors
- `npm run test:wp-013a` — `9 passed, 0 failed` (including 250-combination matrix)
- `npm run test:wp-012-8:create-studio` — `29 passed, 0 failed`
- `npm run test:wp-012-8:slice3` — `24 passed, 0 failed`
- `npm run test:wp-016-5:video` — `7/7 passed`
- `npm run test:experience` — `24/24 passed`
- `npm run test:schema` (`15/15`), `test:wav` (`21/21`), `test:audio-queue` (`71/71`), `test:compiled-playback`, `test:wp-012-6`, `test:mascot-home`, `test:hero-interaction`, `test:wp-012-7`, `test:wp-012-8`, `test:wp-012-8:mascot-parity` (`50/50`), `test:wp-014` (`24/24`), `test:wp-016` (`8/8`), `test:wp-016-5:offline` (`6/6`), `npm run build` (`Compiled successfully`)

### Headless Chrome Production QA (`http://localhost:3085`, `next start`)
- **Visual Matrix (#create + Fullscreen Modal + #player):** Inspected PNG captures across 2-host & 3-host, desktop (`1280×800`) and mobile (`390×844`), confirming Noir + Pixel Art contrast, Risograph halftone dots, Paper Cutout layering, Claymation matte look, Editorial Vector gloss, and calm reduced motion.
- **Live Player & Paused Freeze:** Zero `/api/episodes` or `/api/tts` calls, zero console/page errors, strictly `1` visible `PixelArtCanvas` when Pixel Art is selected, and `0` additional pixel renders across `1.1s` while paused (`pausedPixelRendersFrozen: true`).
- **IndexedDB Compatibility (`kuro_offline_episodes_v1`, v1):** Seeded 4 offline records (`editorial-vector`, `pixel-art`, `claymation`, unknown `"legacy-nonexistent"`), reloaded `#episodes` with zero data loss, and verified unknown `artStyle` normalized to `editorial-vector`.
- **MP4 Export Benchmarks (identical `3.2s` 24 kHz PCM WAV fixture, real `Download Video` flow):**
  - `editorial-vector`: `1049 ms` (`267,102 bytes`, `540×960`, `ftyp/moov/mdat`, `moof: 0`, `moov < mdat`, sought to `2.56s`)
  - `pixel-art`: `1056 ms` (`1.01×` Editorial Vector — within `<= 2×`, `260,473 bytes`, `540×960`, `ftyp/moov/mdat`, `moof: 0`, `moov < mdat`, sought to `2.56s`)
  - `claymation`: `1041 ms` (`0.99×` Editorial Vector — within `<= 2×`, `332,796 bytes`, `540×960`, `ftyp/moov/mdat`, `moof: 0`, `moov < mdat`, sought to `2.56s`)


---

## 3. Visual-Parity Polish Commit (`PR #21`)

### Changes Delivered
1. **Rich AI Studio Panoramic Backdrops (`src/components/kuro/studio/studio-panoramic-room.tsx`):**
   - Ported the rich `1440×1440` 3-zone panoramic artwork (`StudioBackdropStage.tsx`) for `classic-studio` (glowing `ON AIR` sign, arched alcove, clock, warm lamps, colorful bookshelf & plant), `classroom` (pennants, slate chalkboard & formula wave, sticky notes, planet poster, globe), `forest` (full moon, ridges, pines, fireflies, cabin & lantern), and `observatory` (starfield, astrolabe chart, ringed Saturn dome, telescope), preserving all `STUDIO_ROOM_HORIZON_Y`, `STUDIO_ROOM_DESK_Y`, and `animateWarmup` (`data-animate-warmup`, `kuro-prep-*`) animation markers.
2. **Removed `Noir Lounge` Backdrop & Monochrome Noir Cinema Mode:**
   - Removed `"noir-lounge"` from `STUDIO_BACKDROP_OPTIONS`, `STUDIO_BACKDROP_IDS`, `STUDIO_BACKDROP_LANDMARKS`, and `STUDIO_BACKDROP_PALETTES` (`4` active backdrops), preserving `"noir-lounge" → "classic-studio"` fallback in `cloneStudioStyleConfig()`.
   - When `castStyle === "noir"`, ALL 4 backdrops and ALL 6 art styles transform into monochrome Noir cinema (with lifted silver-fog background tones behind black fedoras in `noir + pixel-art`).
3. **6th Art Style (`Sketchbook`), Boosted Risograph Dots & Horizon Pixel Dither:**
   - Added `"sketchbook"` (`Sketchbook`) to give an even `3×2` grid (`editorial-vector`, `risograph`, `paper-cutout`, `pixel-art`, `claymation`, `sketchbook`), featuring dot-grid notebook paper, `#1B1B24` ink contour outlines, hatch shading, and marker highlights across SVG stages (`art-style-defs.tsx`, `kuromate-character-svg.tsx`, `studio-panoramic-room.tsx`, `studio-desk-overlay.tsx`, `globals.css`) and Canvas 2D (`video-canvas-renderer.ts`).
   - Boosted Risograph 45° halftone dot-screen visibility (`riso-screen-papertooth` / `riso-screen-open`) and added `pixel-art` checkerboard sky dither on backdrop horizons only (faces stay flat 2-tone cel-pixels).
4. **Uniform Full-Frame Host Scaling & Grounded Studio Desk (`studio-desk-overlay.tsx`, `studio-portrait-stage.tsx`, `kuromate-preview.tsx`, `kuromate-host.tsx`, `globals.css`):**
   - Replaced small pixel-fixed portrait boxes and boosted `.kuromate-svg-figure` (`136×168`) + calibrated `--figure-scale` so all 6 Art Styles match Pixel Art's bold full-frame size 1:1.
   - Added shared `<StudioDeskOverlay />` (wooden studio desk lip + apron, outer boom mics with speaking LEDs, coffee mugs, and optional Wide laptop) and removed redundant overlapping `.kuromate-mic` from `kuromate-host.tsx`.
5. **Independent Clipped 2-Host `Split` Shot & Full-Height Seam (`podcast-stage.tsx`, `video-canvas-renderer.ts`):**
   - `Split` mode renders independent clipped left (`split-left`) and right (`split-right`) viewports with a crisp **100% full-height vertical seam** cutting cleanly top-to-bottom through BOTH backdrop AND desk (`z-[25]`, sitting cleanly behind the `z-30` Visual HUD) with zero center laptop straddling the seam.
6. **Reordered Cast Style Buttons:**
   - Reordered `STUDIO_CAST_STYLE_OPTIONS` and `STUDIO_CAST_STYLE_IDS` strictly to `classic`, `scholar`, `noir`, `cat`, `dog` (`Classic · Scholar · Noir · Cat · Dog`).
7. **Tier 1 MP4 Export & Test Matrix (`video-canvas-renderer.ts`, test scripts):**
   - Updated Canvas 2D renderer and updated `scripts/test-wp-012-8-create-studio.mjs`, `scripts/test-wp-013a.mjs` (`6 × 4 × 5 × 2 = 240`-combo matrix), and `scripts/test-wp-016-5-video.mjs`.

### Verification Evidence (Post Final Edit)
- `npm run lint` — exit code `0`
- `npm run typecheck` — exit code `0`
- `npm run test:wp-013a` — `9 passed, 0 failed` (`240`-combination MP4 parity matrix)
- `npm run test:wp-012-8:create-studio` — `29 passed, 0 failed`
- `npm run test:wp-012-8:slice3` — `24 passed, 0 failed`
- `npm run test:wp-016-5:video` — `7/7 passed` (`dependencies: 7`, `devDependencies: 9`)
- `npm run build` (`next build`) — exit code `0`
- `git diff --check` — exit code `0`
- Note: Full Batch 2 suite (`test:schema`, `test:wav`, `test:audio-queue`, `test:experience`, `test:wp-012-6`, `test:compiled-playback`, `test:mascot-home`, `test:hero-interaction`, `test:wp-012-7`, `test:wp-012-8`, `test:wp-012-8:mascot-parity`, `test:wp-016`, `test:wp-014`, `test:wp-016-5:offline`) passed prior to the 1-line Split seam `z-[25]` CSS tweak; `test:wp-013a`, `test:wp-012-8:create-studio`, `test:wp-012-8:slice3`, `test:wp-016-5:video`, `lint`, `typecheck`, and `next build` all ran after the final edit.
- **Headless Chromium `:3085` QA:**
  - Verified 6 Art Styles (`3×2`), 4 Backdrops (zero `Noir Lounge`), Cast order `["Classic", "Scholar", "Noir", "Cat", "Dog"]`, identical host bounds (`159×196` / `158×195`) across all 6 styles, crisp `498px/498px` full-height Split seam on `#player` sitting cleanly behind Visual HUD, and `0` console/page/HTTP errors.
  - Verified real Chromium `Download Video` (`540×960` FastStart MP4, `3.6s` seeded PCM episode, `ftyp` at `0`, `moov` at `28` < `mdat` at `2453`):
    - `editorial-vector`: `2112 ms` (`669,127 bytes`)
    - `pixel-art`: `1159 ms` (`643,356 bytes`)
    - `claymation`: `1813 ms` (`673,406 bytes`)
    - `sketchbook`: `1762 ms` (`755,797 bytes`)
