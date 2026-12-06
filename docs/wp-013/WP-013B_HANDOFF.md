# WP-013B Handoff — Visual Monitor, 36-Symbol Library, Workflow UI Polish & Episodes Shelf

**Branch:** `feat/wp-013b-visual-monitor-workflow-ui` (created from `origin/main` at `7bacada159e9a828c2da3a60481494936dec5d01`)  
**Status:** Complete — Ready for Owner PR Review (`WP-013C` plush Kuro & loading studio NOT started)

## 1. Summary of Changes

1. **36-Symbol Vector Library & Determinism (`src/lib/experience/visual-icons.ts`)**
   - Preserved all 21 canonical vector symbols (`person`, `people`, `car`, `train`, `plane`, `heart`, `medical`, `dollar`, `chart`, `cat`, `dog`, `paw`, `leaf`, `location`, `globe`, `server`, `shield`, `clock`, `bolt`, `bulb`, `check`) and added 15 canonical keys (`brain`, `speech`, `dna`, `atom`, `scale`, `rocket`, `planet`, `building`, `cloud`, `lock`, `gear`, `book`, `moon`, `mic`, `spark`) for an exact `36`-symbol set on `24x24` `Path2D`/SVG geometry.
   - Added `"earth" -> "globe"` normalization alias (`VISUAL_SYMBOL_ALIASES`, `normalizeVisualSymbolName`, `resolveVisualSymbolDefinition`) and ordered keyword rules by specificity (`medical` before `dna`, `server` before `cloud`, `shield` before `lock`, `rocket` before `planet`/`plane`).

2. **Real `turnProgress` Visual Monitor & MP4 Canvas Parity (`contextual-monitor.tsx`, `process-visual.tsx`, `comparison-visual.tsx`, `timeline-visual.tsx`, `fact-card-visual.tsx`, `podcast-stage.tsx`, `visual-presentation.ts`, `video-canvas-renderer.ts`)**
   - Added pure deterministic helpers in `visual-presentation.ts`: `clampTurnProgress`, `computeTurnProgress`, `computeSequentialStepReveal`, `computeProgressiveBarRatio`, `formatProgressiveHeroValue` (leaving calendar years un-interpolated), and `deriveVisualCueScrubberMarkers`.
   - Wired live `turnProgress` from real compiled segment timing through `EpisodePlayer` -> `PodcastStage` -> `ContextualMonitor` -> all 4 non-scrolling HUD templates (advances smoothly while playing, freezes when paused, recomputes on seek, renders completed steady state under `prefers-reduced-motion`).
   - Brought `video-canvas-renderer.ts` to 100% frame parity across all 6 Art Styles (`sketchbook` warm cream-paper card fills & dark ink vs frosted dark Studio HUDs, Scholar uniforms, and progressive HUD draw calls).

3. **Three Targeted Visual Corrections (`art-style-motion.ts`, `kuromate-character-svg.tsx`, `studio-panoramic-room.tsx`, `studio-portrait-stage.tsx`, `video-canvas-renderer.ts`)**
   - **3-Row Panoramic Crops:** Updated `computeThreeRowZoneViewBox` to `{ x: 40/310/580, y: 132, width: 820, height: 310 }` and wired `"stacked-3"` camera mode across `StudioPanoramicRoom`, `StudioPortraitStage`, and `PodcastStage`.
   - **Rougher Cream-Paper Sketchbook:** Softened saturated marker fills into restrained cream-paper pastel washes paired with heavier `#1E1B24` graphite ink cross-hatching across Kuromates, panoramic rooms, Visual Monitor HUD, and MP4 Canvas frames.
   - **Canonical Scholar Uniforms:** Fixed swapped/missing uniforms across SVG & Canvas (`Maya` `#1E3A6E` navy, `Leo` `#8A243B` burgundy, `Sam` `#1B5E4B` forest emerald, `Guest` `#374151` neutral slate).

4. **Create & Kuro Studio UI (`creation-form.tsx`, `kuromate-studio-panel.tsx`, `style-button-swatches.tsx`, `suggested-topics.tsx`)**
   - Placed `Tone` (`Casual`, `Serious`, `Playful`) on a full-width grid row eliminating mobile & desktop truncation.
   - Upgraded the morphing Studio trigger to centered `TwinSparklesGlyph` with subtle `.kuro-studio-sparkle-orb` halo (`Open Kuro Studio` -> `Kuro Studio` pill), preserving `Create episode` (`data-kuro-create-submit="true"`) as the single submit action.
   - Built `useId()`-scoped full-bleed SVG swatches in `style-button-swatches.tsx` (`grid-cols-2 sm:grid-cols-5` Cast, `3x2` Art, `2x2` Backdrop, `>=4.5:1` scrim contrast, zero `Noir Lounge` or `Kurzgesagt`, zero manual camera switcher).
   - Configured responsive starter topics (`2` chips narrow / `3` wide, zero file-upload stubs).

5. **Episodes Shelf, Pure SVG Live Thumbnails & Floating Island (`session-episodes-screen.tsx`, `episode-mini-thumbnail.tsx`, `floating-kuro-island.tsx`)**
   - Implemented hero priority (`Continue Watching` if any episode is in progress, else `Recently Created`, else empty-library Sample guidance), strictly deduplicated `More Episodes` poster grid, and removed `"What should your next episode explore?"` band while preserving `Explore Kuro` and all IndexedDB offline states.
   - Created `React.memo` `<EpisodeMiniThumbnail>` rendering deterministic inline SVG studio thumbnails (`hosts[]` + `studioStyle`, zero timers, zero HTML `<canvas>` nodes).
   - Added bottom-right `<FloatingKuroIsland>` using existing `KuroMascotIdent` (compact circular mascot orb on mobile `<640px`, full pill on `>=640px`, cleared via bottom section padding).

6. **Player Visual-Cue Scrubber Markers & CSS (`episode-player.tsx`, `playback-controls.tsx`, `globals.css`)**
   - Derived `[data-kuro-scrubber-markers="true"]` from real compiled segment boundaries via `deriveVisualCueScrubberMarkers` and rendered `pointer-events: none` markers cleanly on the timeline bar without altering scrubber height or touch targets.

## 2. Verification Performed

All Node tests and production build ran cleanly after the final edit:
- `npm run lint` — **PASS**
- `npm run typecheck` — **PASS**
- `npm run build` — **PASS**
- `npm run test:schema` — **PASS** (`15` passed)
- `npm run test:experience` — **PASS** (`24` passed)
- `npm run test:hero-interaction` — **PASS**
- `npm run test:compiled-playback` — **PASS**
- `npm run test:wp-012-6` — **PASS**
- `npm run test:wp-012-7` — **PASS**
- `npm run test:wp-012-8` — **PASS** (`23` passed)
- `npm run test:wp-012-8:create-studio` — **PASS** (`29` passed)
- `npm run test:wp-012-8:slice3` — **PASS** (`24` passed; only Check 08 and two Check 20 poster-layer lines updated with Owner approval)
- `npm run test:wp-012-8:mascot-parity` — **PASS**
- `npm run test:wp-014` — **PASS**
- `npm run test:wp-016` — **PASS**
- `npm run test:wp-016-5:offline` — **PASS**
- `npm run test:wp-016-5:video` — **PASS** (`7` passed)
- `npm run test:wp-013a` — **PASS** (`9` passed)
- `npm run test:wp-013b` — **PASS** (`7` passed, including 240-combo structural matrix)

**Built-Production Headless Chromium QA (`next start -p 3086`, mocked API/TTS routes):**
- Verified `320x667`, `390x844`, `1280x800`, and `150%` zoom (`overflow: false`, zero Tone label truncation).
- Verified `Kuro Studio` (`5` Cast / `6` Art / `4` Backdrop, zero `Noir Lounge` or `Kurzgesagt`), `Sketchbook + Scholar + Observatory + 3 Kuromates` preview & stage rendering.
- Verified `#player` Visual Monitor (`turnProgress` advancing live, freezing on Pause, updating on Seek, zero internal HUD scroll, `reducedMotion` holding `1.00`, `3` `pointer-events: none` scrubber cue markers).
- Verified compiled FastStart MP4 export (`ftyp@0:28`, `moov@28:11504`, `mdat@11532:7879715`, `moof === 0`).
- Verified `#episodes` (`Continue Watching` hero, deduplicated `More Episodes`, `<EpisodeMiniThumbnail>` with `0` canvas elements, removed exploration band, `Explore Kuro`, Floating Island clearance, and offline IndexedDB replay with `0` `/api/episodes` or `/api/tts` calls).
