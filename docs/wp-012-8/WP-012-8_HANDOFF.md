# WP-012.8 — Cumulative Handoff: UI/UX Foundations (Slices 1, 2, 2.5, 2.5B, 2.6, 2.6B, 2.6C & 3 Complete)

- **Status:** **WP-012.8 Complete** — Slice 1 (Episodes) + Slice 2 (Create & Kuromate Studio) + Slice 2.5 (9:16 Portrait Stage & Modal) + Slice 2.5B (Same-Room Panoramic Stage & Auto-Directed Preview) + Slice 2.6 (Kuro Mascot SVG Parity & Home CTA Polish) + Slice 2.6B (Mascot Fit, Soundwave Smile, Zero-Scroll Home & Dwell Waves) + Slice 2.6C (Zero SVG Flash, 3D=SVG Smile & Studio Sliders Button) + **Slice 3 (Studio Warm-Up Preparation, Directed Audio-Reactive Player & App-Wide Studio Polish)** Ready for Owner Review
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

---

## 4. Slice 2.5B Addendum — Panoramic Same-Room Multi-Camera Stage & Auto-Directed Preview

- **Added Modules & Updated Components:**
  - [studio-room.ts](../../src/lib/experience/studio-room.ts): Shared `600×180` room coordinate model (`STUDIO_ROOM_CENTER_X = 300`, `STUDIO_ROOM_HORIZON_Y = 122`, `STUDIO_ROOM_DESK_Y = 148`), overlapping 2-host & 3-host `Wide` crops, `Focus` & `Visual` crops, 5 backdrop center-spanning landmark metadata entries, and pure `getAutoDirectorPreviewSequence`.
  - [studio-panoramic-room.tsx](../../src/components/kuro/studio/studio-panoramic-room.tsx): Shared procedural SVG room sliced via per-seat `viewBox` crops for all 5 backdrops (`Classic Studio`, `Classroom`, `Forest`, `Noir Lounge`, `Observatory`) and unified art-style treatments.
  - Updated [studio-portrait-stage.tsx](../../src/components/kuro/studio/studio-portrait-stage.tsx), [kuromate-preview.tsx](../../src/components/kuro/kuromate-preview.tsx), [studio-preview-modal.tsx](../../src/components/kuro/studio/studio-preview-modal.tsx), [kuromate-studio-panel.tsx](../../src/components/kuro/studio/kuromate-studio-panel.tsx), [creation-form.tsx](../../src/components/kuro/creation-form.tsx), [studio-style.ts](../../src/lib/experience/studio-style.ts), and [globals.css](../../src/app/globals.css) to enlarge Wide/Focus hosts cleanly onto the desk ledge, remove manual camera controls & visible `explainer`/`learner`/`skeptic` role suffixes, enforce single-owner auto-director timing (`2500ms` customization hold, hidden-tab & offscreen pause, reduced-motion `Wide` hold, shared inline/modal state), and show passive noninteractive modal status.
- **Slice 2.5B Verification & Chrome QA:**
  - `npm run test:wp-012-8:create-studio`: **`27` passed, `0` failed** (`Checks 22–27` added for Slice 2.5B).
  - Full deterministic suite (`typecheck`, `lint`, `test:schema` 11/11, `test:wav` 21/21, `test:audio-queue` 69/69, `test:experience` 24/24, `test:wp-012-6` 50/50, `test:compiled-playback` 23/23, `test:mascot-home` 27/27, `test:hero-interaction` 29/29, `test:wp-012-8` 23/23, `test:wp-012-8:create-studio` 27/27, `next build`, `git diff --check`) passed exit `0` after the final code edit. (`test:generation` and `test:tts` intentionally skipped to preserve live provider quota; untouched `test:wp-012-7` Check #13 CRLF mismatch pre-existing on `kuro-mascot.tsx`).
  - Headless Chrome CDP QA (`qa-wp-012-8-slice25b.mjs` on `next start -p 3074`) passed `ok: true` with `0` console/hydration/page/request errors across `320×640`, `360×800`, `390×844`, `430×932`, `768×1024`, `1024×768`, `1280×800`, `1440×900`, and `150%` zoom, verifying 2-host & 3-host sequences, all 5 backdrops, Risograph & Paper Cutout, customization/hidden/offscreen/modal-sync/reduced-motion lifecycle, zero visible role words or manual camera buttons, passive modal status (`statusHasButtons: 0`), and visual inspection of 14 captured PNGs.
- **Known Limitations & Slice 3 Boundary:** Auto-director timing in Slice 2.5B is preview-only inside Create/Modal; real Portrait Player (`VideoPodcastStage`), Broadcast Preparation integration, and Mascot SVG parity remain **Slice 3**.

---

## 5. Slice 2.6 Addendum — Kuro Mascot SVG Parity & Home CTA Polish

- **Shared Identity & SVG Upgrade ([kuro-mascot-ident.tsx](../../src/components/kuro/kuro-mascot-ident.tsx)):**
  - Aligned `KuroMascotIdent` (`viewBox="0 0 320 290"`, exact shared [kuro-mascot-identity.ts](../../src/lib/experience/kuro-mascot-identity.ts) palette + [mascot-grille.ts](../../src/lib/experience/mascot-grille.ts) `3+3+3` outer-frame vents) with `KuroMascot3D`:
  - Raised brushed silver bezel framing the deep recessed dark digital chamber (`#101928`), cyan eyes with outer `#00B4DF` rim + `#38E8FF` iris + `#0B2B36`/`#ECFCFF` catchlight, restrained single glowing smiling waveform mouth, cobalt earcup shells with bright cyan rim accents + warm cream padded inner cushions + slate pivot caps, beveled rounded cat-inspired headband points with `#0A1228` inner recess, metallic U-yoke + bosses + cylindrical stem, dark lower status panel housing **7** static cyan equalizer bars (`EQ_BAR_HEIGHTS`) + **2** bezeled coral controls (`#F06449`), and tilted floating warm gold ring (`cy = 268`) cleanly positioned below the yoke/stem with warm under-glow & grounding contact shadow (zero crossing of mic body or earcups).
- **Desktop Home CTA Polish ([home-screen.tsx](../../src/components/kuro/home-screen.tsx)):**
  - Adjusted desktop hero grid proportions (`lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.95fr)]`) and CTA strip (`sm:flex-wrap xl:flex-nowrap`, `whitespace-nowrap`) so `"Create a new episode →"` and `"Episodes from this session 0"` remain on one crisp row at `1024×768`, `1280×800`, `1440×900`, and `853×533@1.5` (`150%` zoom) while keeping mobile column stacking, `min-h-12` (`>= 44px`) touch targets, and `0` horizontal overflow.
- **Slice 2.6 Verification & Chrome QA:**
  - Focused parity suite ([test-wp-012-8-mascot-parity.mjs](../../scripts/test-wp-012-8-mascot-parity.mjs) / `npm run test:wp-012-8:mascot-parity`): **`50` passed, `0` failed**.
  - Full deterministic suite (`typecheck`, `lint`, `test:schema` 11/11, `test:wav` 21/21, `test:audio-queue` 69/69, `test:experience` 24/24, `test:wp-012-6` 50/50, `test:compiled-playback` 23/23, `test:mascot-home` 27/27, `test:hero-interaction` 29/29, `test:wp-012-8` 23/23, `test:wp-012-8:create-studio` 27/27, `test:wp-012-8:mascot-parity` 50/50, `next build`, `git diff --check`) passed exit `0` after the final code edit. (`test:generation` & `test:tts` skipped to preserve live quota; untouched `test:wp-012-7` Check #13 CRLF mismatch pre-existing on `kuro-mascot.tsx`.)
  - Headless Chrome CDP QA (`qa-wp-012-8-slice26.mjs` on `next start -p 3075`) exited `0` (`ok: true`, `0` console/hydration/page/request errors) across all 9 viewports (`320×640` through `1440×900` + `150%` zoom): Splash `360×800` & `1280×800` SVG ring clear below bezel/yoke, Home SVG `reduced-motion` (`492×446`) vs Three.js (`492×446`) exact bounding-box parity, `64×58px` readability, and single-row Home CTA non-wrapping at `1024×768`/`1280×800`/`1440×900`.
- **Slice 3 Boundary:** Portrait Player (`VideoPodcastStage`) and Broadcast Preparation `StudioStyleConfig` style integration remain **Slice 3**.

---

## 6. Slice 2.6B Addendum — Mascot Fit & Soundwave Smile (3D + SVG) + Zero-Scroll Home & Soundwave Dwell

- **Mascot Fit & Zero Cat-Ear Phasing:**
  - **3D ([geometry.ts](../../src/lib/experience/mascot-3d/geometry.ts)):** Tightened headband ellipse (`bandRadiusX = 0.885`, `bandRadiusY = 0.845`, `bandCenterY = 0.13`, `bandTubeRadius = 0.072`) to hug the silver mic crown (`~0.038` clearance); reshaped `createCatPointShape` with curved upward corner bases and anchored `min.y` at `0` along the ellipse outward normal (`outerSeat = 0.012`), eliminating all cat-ear protrusion beneath the headband underside across center and tilted gaze angles.
  - **SVG ([kuro-mascot-ident.tsx](../../src/components/kuro/kuro-mascot-ident.tsx)):** Moved `data-mascot-part="cat-points"` cleanly behind the `14.5px` primary headband stroke (`M 65 132 C 66 68, 103 50, 160 50 ...`), lowering the arch over the crown while keeping top vents (`y = 75, 80, 85`) unobstructed and seating both ears strictly on the upper outer rim.
- **Symmetric Soundwave-Smile (3D + SVG):**
  - Updated `buildSmileCurvePoints` (33 symmetric points via `cos(t * Math.PI * 3.0)`) and smoothed `smileTubeGeo` (`40, 0.0165, 8`) in [geometry.ts](../../src/lib/experience/mascot-3d/geometry.ts).
  - Upgraded `data-mascot-part="waveform-smile"` and its `#C8FAFF` highlight in [kuro-mascot-ident.tsx](../../src/components/kuro/kuro-mascot-ident.tsx) to a mirror-symmetric soundwave-smile inside `MASCOT_WAVEFORM_BOUNDS`, retaining the soft cyan underlay bloom (`strokeOpacity="0.16"`) so `test:wp-012-6` Check #42 remains green.
- **Zero-Scroll `#home`, Dark Overscroll, Copy & Cursor Dwell Waves:**
  - Updated `html, body` base background/ink to `var(--kuro-studio-bg)` / `var(--kuro-studio-ink)` and added GPU-only (`transform`/`opacity`) `.kuro-dwell-pulse` / `.kuro-dwell-ring` animations (disabled under `prefers-reduced-motion: reduce`) in [globals.css](../../src/app/globals.css).
  - Removed extra `pb-24` under `#home` (`min-h-dvh`, `screen === "episodes"` mobile bottom padding only) in [kuro-app-shell.tsx](../../src/components/kuro/kuro-app-shell.tsx).
  - Added optional 300ms desktop `onPointerDwell` / `dwellMs` detection to `attachHeroInteraction` in [mascot-interaction.ts](../../src/lib/experience/mascot-interaction.ts) (zero React state updates per move; cleared on leave, hidden tab, and dispose).
  - Tuned `#home` hero sizing (`calc(100dvh - 3.625rem)`), mascot height scaling, DOM `dwellLayerRef` ripple emitter (`<= 3` concurrent pulses), and sharper hero copy (`"Hear any topic click."`) in [home-screen.tsx](../../src/components/kuro/home-screen.tsx).
  - Normalized `\r\n -> \n` in `read()` in [test-wp-012-7.mjs](../../scripts/test-wp-012-7.mjs) so Check #13 passes cleanly (`19/19`) on Windows.
- **Slice 2.6B Verification & Chrome QA:**
  - `npm run test:wp-012-7`: **`19` passed, `0` failed** (`test:wp-012-6`: `50/50`, `test:wp-012-8:mascot-parity`: `50/50`, `test:hero-interaction`: `29/29`, `test:mascot-home`: `27/27`, `test:experience`: `24/24`, `test:wp-012-8`: `23/23`, `test:wp-012-8:create-studio`: `27/27`, `typecheck`, `lint`, `next build`, `git diff --check`). *(`test:generation` and `test:tts` skipped to preserve live provider quota.)*
  - Production Chrome CDP QA (`next start -p 3076`): verified WebGL `data-mascot-renderer="three"` center + tilted gaze, reduced-motion SVG fallback close-up, cursor dwell `1` pulse (`3` concentric rings after 420ms -> auto-cleanup `0` -> `0` under reduced motion), exact copy + single-row desktop CTAs + dark `html/body` surface + zero scroll (`scrollHeight === innerHeight`, `scrollWidth === innerWidth`) at `360×800`, `390×844`, `1024×768`, `1280×720`, `1280×800`, and `1440×900`, with `0` console/runtime errors.
- **Slice 3 Boundary:** Portrait Player (`VideoPodcastStage`) and Broadcast Preparation `StudioStyleConfig` style integration remain **Slice 3**.

---

## 7. Slice 2.6C Addendum — Zero SVG Return Flash, 3D=SVG Soundwave Smile & Studio Sliders Button

- **Zero Split-Second SVG Flash on Return to `#home` ([kuro-mascot.tsx](../../src/components/kuro/mascot/kuro-mascot.tsx)):**
  - Added module-scope in-memory `session3DCache` (zero persistent storage APIs). Once Three.js initializes via `handle3DReady`, subsequent client mounts returning to `#home` (`enable3D && isHomeRoute && !permanentlyDowngraded`, reduced-motion & Save-Data off) hold the exact `aspect-[320/290]` stage space cleanly without flashing `<KuroMascotIdent>` while `KuroMascot3DLoader` initializes, while preserving immediate SVG rendering for SSR, initial first-load hydration, reduced-motion, Save-Data, low-power hardware, WebGL unavailable, software renderer, context loss, low FPS, error boundary, and static contexts.
- **3D = SVG 1:1 Soundwave Smile ([geometry.ts](../../src/lib/experience/mascot-3d/geometry.ts)):**
  - Replaced `buildSmileCurvePoints` to sample the exact 8 symmetric cubic Bezier segments of the approved SVG soundwave-smile (`49` points + `TubeGeometry(smileCurve, 56, 0.0158, 8, false)`), preserving `amplitudeScale` and `smileLift` behavior well within `<= 12,000` triangles.
- **Studio Sliders Trigger ([creation-form.tsx](../../src/components/kuro/creation-form.tsx), [globals.css](../../src/app/globals.css), [test-wp-012-8-create-studio.mjs](../../scripts/test-wp-012-8-create-studio.mjs)):**
  - Replaced `StudioMicGlyph` with stroke-only horizontal 3-track `StudioSlidersGlyph` and added an explicit `whitespace-nowrap` `Studio` label on `.kuro-workspace-bar--create` (`minmax(0, 1fr) 100px`), preserving `aria-label="Open Kuromate Studio"`, smooth morphing into `Kuromate Studio`, and zero horizontal overflow down to `320px`. Added Check #28 to `test:wp-012-8:create-studio`.
- **Slice 2.6C Verification & Chrome QA:**
  - Full deterministic chain (`typecheck`, `lint`, `test:wp-012-7` `19/19`, `test:mascot-home` `27/27`, `test:hero-interaction` `29/29`, `test:wp-012-6` `50/50`, `test:experience` `24/24`, `test:wp-012-8` `23/23`, `test:wp-012-8:create-studio` `28/28`, `test:wp-012-8:mascot-parity` `50/50`, `next build`, `git diff --check`) passed exit `0` *(live-quota `test:generation` and `test:tts` skipped)*.
  - Local production Chrome CDP QA (`next start -p 3077`): `MutationObserver` confirmed **`0` SVG mounts** during `#home -> #create -> #home` (`svgFlashCount: 0`), `mascot-3d-smile.png` matched the approved SVG smile 1:1, and `#create` `[sliders] Studio` rendered cleanly without overflow at `1280×800`, `360×800`, and `320×640` before morphing smoothly into `Kuromate Studio` (`0` console/runtime errors).
- **Slice 3 Boundary:** Portrait Player (`VideoPodcastStage`) and Broadcast Preparation `StudioStyleConfig` style integration completed in Section 8 below.

---

## 8. Slice 3 Addendum — Studio Warm-Up Preparation, Directed Audio-Reactive Player & App-Wide Polish

- **Studio Warm-Up Preparation (`#prepare` — [generation-status.tsx](../../src/components/kuro/generation-status.tsx)):**
  - Replaced the stacked 4-box debug checklist and duplicated `"Compiling voices"` counters with a cinematic **Studio Warm-Up ("Hosts Arriving")** stage rendering `StudioPanoramicRoom`, selected `artStyle` & `castStyle` accessories, custom names (`resolveKuromateDisplayName`), progressive desk illumination, live per-host mic-check meter bars, ONE slim progress rail (`data-kuro-voice-counter="true"`, `"X of Y voice turns ready"`), preserved `Skip intro`, `ON AIR STANDBY` / primary `"Start podcast"` lighting, and all recovery/NO AUDIO NO ADVANCE gates.
- **Directed Studio & Audio-Reactive Player (`#player` — [audio-envelope.ts](../../src/lib/experience/audio-envelope.ts), [episode-player.tsx](../../src/components/kuro/player/episode-player.tsx), [podcast-stage.tsx](../../src/components/kuro/player/podcast-stage.tsx), [kuromate-host.tsx](../../src/components/kuro/player/kuromate-host.tsx), [contextual-monitor.tsx](../../src/components/kuro/player/contextual-monitor.tsx), [studio-portrait-stage.tsx](../../src/components/kuro/studio/studio-portrait-stage.tsx)):**
  - Added pure 16-bit PCM WAV RMS amplitude envelope extraction (`computeWavAmplitudeEnvelope`, `sampleAudioEnvelopeAtMs`, `computeSampleCadenceEnergy`) driving CSS `--kuro-audio-energy` via `requestAnimationFrame` with zero React commits per frame and calm static overrides under reduced motion.
  - Wired `StudioStyleConfig` from [kuro-app-shell.tsx](../../src/components/kuro/kuro-app-shell.tsx) into `#prepare` and `#player`: dynamic `StudioPanoramicRoom` shot crops, `resolveEditorialCameraInstruction` camera framing (`Editorial Vector`, `Risograph`, `Paper Cutout`), matching `castStyle` accessories (`cat`, `dog`, `noir`, `scholar`), names-only display names in stage badges/captions/transcripts, and **semi-transparent frosted broadcast HUD visuals** (`.kuro-visual-hud`).
- **App-Wide Studio Polish ([kuro-app-shell.tsx](../../src/components/kuro/kuro-app-shell.tsx), [creation-form.tsx](../../src/components/kuro/creation-form.tsx), [suggested-topics.tsx](../../src/components/kuro/create/suggested-topics.tsx), [globals.css](../../src/app/globals.css)):**
  - Mounted subtle shared ambient warm brown studio wash + translucent acoustic slats across `Create`, `Episodes`, and `Prepare` while keeping `#player` pure deep theater dark.
  - Reverted Create's collapsed Studio button to a clean `48×48` circular icon-only `StudioSlidersGlyph` (`aria-label="Open Kuromate Studio"`).
  - Updated `applySuggestedTopic` to cleanly replace input rather than spam-appending.
- **Slice 3 Verification & Chrome QA:**
  - New suite [test-wp-012-8-player-prepare.mjs](../../scripts/test-wp-012-8-player-prepare.mjs) (`npm run test:wp-012-8:slice3`): **`14` passed, `0` failed**; updated `test:wp-012-8:create-studio` (`29/29`), `typecheck`, `lint`, `test:wp-012-8:mascot-parity` (`50/50`), `test:wp-012-8` (`23/23`), `test:wp-012-7` (`19/19`), `test:wp-012-6` (`50/50`), `test:experience` (`24/24`), `test:compiled-playback` (`23/23`), `test:mascot-home` (`27/27`), `test:hero-interaction` (`29/29`), `test:schema` (`11/11`), `test:wav`, `test:audio-queue` (`69/69`), `next build`, and `git diff --check` all exited `0`. *(`test:generation` and `test:tts` skipped to preserve live provider quota.)*
  - Local production Chrome CDP QA (`next start -p 3078`): verified `48×48` circular sliders trigger, clean starter-tag replacement, shared ambient backdrop on `Create`/`Episodes`/`Prepare` (absent on `Player`), live Styled Player (`Risograph` + `Observatory` + `Scholar` + `Professor Ada` + frosted HUD + live `--kuro-audio-energy > 0` while playing and `0` when paused/reduced-motion), Studio Warm-Up panoramic `#prepare` stage (`counters: 1`, `checklistBoxes: 0`), `0` overflow across `360×800`–`1440×900`, and `0` runtime/console errors.

### Slice 3B Patch + Warm Glow Layering Addendum
- **Canonical Voice-Identity Lock:**
  - `src/lib/episode/gemini-prompt.ts`: explicitly instructs Gemini to cast canonical Kuro names/IDs/roles (`Maya` / `host_maya` / `explainer`, `Leo` / `host_leo` / `learner`, and for 3 hosts `Sam` / `host_sam`).
  - `src/lib/episode/gemini-service.ts`: `assembleEpisodeCandidate` deterministically locks `kuromate_maya_v1`, `kuromate_leo_v1`, and `kuromate_sam_v1` via explicit canonical identity -> role -> seat-order assignment without collisions or guest/whisper voices (`kuromate_guest_*`) on standard 2–3 host episodes (`kuromate-identity-ids.ts` untouched).
  - `src/lib/experience/studio-style.ts`: `resolveCanonicalKuromateKey` checks `host.voiceId` first (`kuromate_maya_v1` / `kuromate_leo_v1` / `kuromate_sam_v1`) before `id`, `name`, or index; `resolveKuromateDisplayName` preserves `host.name` when no custom display name override is set.
- **Smooth Non-Twitchy Player Transitions & Non-Resizing Visual Overlays:**
  - `src/components/kuro/player/episode-player.tsx`: applies exponential moving average smoothing (`smoothed += (target - smoothed) * 0.22`) to `--kuro-audio-energy` in the zero-re-render rAF loop.
  - `src/components/kuro/player/podcast-stage.tsx`, `kuromate-host.tsx`, `contextual-monitor.tsx`, `globals.css`: keeps `.kuro-stage-visual-zone` always `position: absolute` (`z-30`) above `.kuro-stage-hosts-zone` (zero vertical reflow), renders all `episode.hosts` persistently in stable seats with smooth GPU fade/recede on `data-off-camera="true"` (zero unmount/remount pops), uses continuous `getVisualRoomCrop()` panning with GPU transforms, neutralizes camera zoom/pan and eliminates `"docked"` shrink on `visual-explanation`, removes conflicting `kuromate-talk-lean` infinite CSS animation, and adds `.kuro-visual-hud-enter` entrance transition.
  - `src/components/kuro/studio/studio-portrait-stage.tsx`: keeps the stacked `Wide` panoramic stage and full-size Kuromates intact during `cameraPreview === "visual"`, rendering `VisualStudyChartPanel` cleanly as a floating frosted HUD overlay (`data-portrait-visual-overlay="true"`, zero `h-[42%]` bottom shrink).
- **Warm Glow Layering Fix:**
  - `src/components/kuro/kuro-app-shell.tsx`: isolates the root shell (`relative isolate`) so `[data-kuro-ambient-backdrop="true"]` stays fixed at `z-0` strictly behind `<AppNavigation>` and `<main>` (`relative z-10`), remaining disabled on `#player`.
  - `src/components/kuro/session-episodes-screen.tsx`: sets `.kuro-episodes` background to `bg-transparent`, upgrades Featured/Recent/Explore cards and starter chips to opaque `bg-[var(--kuro-studio-surface)]`, and places `EpisodePoster`'s softened (`<= 0.22`) radial studio light at `z-0` strictly behind `z-10`/`z-20` artwork/controls.
  - `src/components/kuro/player/podcast-stage.tsx` & `src/app/globals.css`: renders `.kuro-stage-keylight` at `z-0` (`<= 0.11` alpha) strictly **before** `<StudioPanoramicRoom />` (`z-10`), and increases `.kuro-ambient-studio-grid` contrast (`rgba(244, 231, 206, 0.022)`) on the open page background.
- **Verification & Chrome Visual QA (`3B`):**
  - Full deterministic suite passed (exit 0): `typecheck`, `lint`, `test:wp-012-8:slice3` (20/20), `test:wp-012-8:create-studio` (29/29), `test:wp-012-8:mascot-parity` (50/50), `test:wp-012-8` (23/23), `test:wp-012-7` (19/19), `test:wp-012-6` (50/50), `test:experience`, `test:compiled-playback`, `test:mascot-home`, `test:hero-interaction`, `test:schema`, `test:wav`, `test:audio-queue` (69/69), `build`, and `git diff --check`. (`test:generation` and `test:tts` skipped to preserve live API quota.)
  - Local production Chrome CDP QA (`next start -p 3079`, 7/7 assertions passed, 0 console/page errors): verified `#episodes` backdrop `z-0` behind `z-10` content + opaque Featured card (`alpha=1`) + `EpisodePoster` radial glow `z-0` behind `z-10` artwork (`1440×900` & `390×844`), `#create` `Wide` -> `Visual` identical Kuromate bust height (`295.875px` delta `0px`), and `#player` pure dark background + keylight `z-0` behind `StudioPanoramicRoom` `z-10` + `0px` `.kuro-stage-hosts-zone` top shift across turns + persistent 2-seat DOM + non-docked full-size Kuromates under frosted HUD (`1440×900` & `390×844`).
