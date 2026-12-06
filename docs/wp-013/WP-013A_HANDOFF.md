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
