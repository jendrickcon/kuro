# WP-016.5 Handoff — Offline Local Episodes, 3 Minute-Based Lengths & On-Demand 9:16 Broadcast Video Export

**Branch:** `feat/wp-016-5-offline-video-export` (branched from `origin/main` at `c61f0f5`)
**Status:** Slice 1 + Slice 2 + Desktop Companion Rail Addendum complete (Draft PR #18 open for owner final review & merge; `main` unchanged)
**New npm Dependencies:** None (`dependencies: 6`, `devDependencies: 9`)

## 1. Slice 1 Scope Delivered

### A. Three Minute-Based Podcast Lengths (`Quick`, `Detailed`, `Deep Dive`)
- **`SPEC.md`**: Updated Section 3, Section 5, and Section 6 (`< 180` lines) to document `quick` (`~1 min`, 8–10 turns), `detailed` (`~2–3 min`, 12–15 turns), and `deep` (`~3–4 min`, 16–20 turns, up to 4 non-consecutive visuals), plus added the narrow `WP-016.5` IndexedDB + Media Export exception in Section 4.
- **`contracts/episode.schema.ts`**: Extended `EpisodeLengthSchema` to `["quick", "detailed", "deep"]`, raised `segments` max to `20`, and enforced per-length segment bounds (`quick` 8–10, `detailed` 12–15, `deep` 16–20) and meaningful visual limits (`3` for `quick`/`detailed`, `4` for `deep`).
- **`src/lib/episode/gemini-prompt.ts` & `src/lib/episode/mock-service.ts`**: Updated Gemini prompts and mock generator (`alignMockSegmentsToLength`) for `deep` (`16–20` turns, up to 4 non-consecutive visuals).
- **`src/lib/tts/episode-batch-compiler.ts` & `src/lib/episode/unified-loading-state.ts`**: Handled `"deep"` cleanly with hybrid rolling 4-turn Batch 1 compilation alongside `"detailed"`.
- **`src/components/kuro/option-selector.tsx` & `src/components/kuro/creation-form.tsx`**: Broadened `OptionSelector` for crisp 3-column mobile fit (`grid-cols-3`) and updated Length choices to **Quick (`~1 min`)**, **Detailed (`~2–3 min`)**, and **Deep Dive (`~3–4 min`)** with zero `"turns"` text in Create Length hints.
- **Companion 1-line updates:** Extended `validateCreateDraftReadiness` in `src/lib/experience/studio-style.ts` to accept `"deep"`, and updated `formatEpisodeLengthLabel` + `QUIET_SESSION_DISCLOSURE` in `src/lib/experience/episodes-library.ts`.

### B. IndexedDB Offline Episode Library & Greyed-Out Offline UX
- **`src/lib/experience/offline-episode-db.ts`**: Implemented dependency-free IndexedDB persistence (`kuro_offline_episodes_v1`, object store `episodes`, `MAX_OFFLINE_EPISODES = 10` evicting oldest unsaved metadata first) plus `createInMemoryOfflineEpisodeDb` for SSR/Node testing, never persisting Sample Preview (`source === "sample"`), and degrading safely on private-browsing / `QuotaExceededError`.
- **`src/lib/tts/episode-batch-compiler.ts`**: Added `offlinePayload` support and `createOfflineCompiledPlaybackController` to mount cached IndexedDB `wavBlob` + `timeline` directly into a playable controller (`compilationState: "complete"`, `canPlay: true`, `canScrub: true`, `canDownloadAudio: true`, `0` `/api/tts` calls).
- **`src/lib/experience/session-episode-store.ts` & `src/hooks/use-session-episodes.ts`**: Wired metadata auto-saving, client mount hydration (`hydrateFromOfflineDb()`), `saveEpisodeOffline`, `removeOfflineCopy`, and `openEpisodeAsync` (instant local WAV hydration when `savedOffline: true`, blocked offline when unsaved, online `#prepare` compile when reconnected).
- **`src/components/kuro/kuro-app-shell.tsx`, `src/components/kuro/session-episodes-screen.tsx`, `src/components/kuro/player/episode-player.tsx`, & `src/app/globals.css`**:
  - Added hydration-safe `navigator.onLine` / `online` / `offline` tracking.
  - Added `"Save offline"` / `"Saved offline ✓"` controls in `EpisodePlayer` and `Your Kuro Episodes` (card footer + overflow menu).
  - Rendered an offline banner when `!isOnline`, keeping `savedOffline: true` episodes vivid and playable offline while dimming unsaved metadata-only episodes (`data-offline-unavailable="true"`, `.kuro-episode-offline-unavailable`, disabled Play, `"Not downloaded · Connect to Wi-Fi"`, Delete preserved).

## 2. Verification & QA Evidence

### Automated Deterministic Checks (live-quota `test:generation` & `test:tts` skipped)
- `npm run typecheck` — PASS
- `npm run lint` — PASS (0 errors, 0 warnings)
- `npm run test:wp-016-5:offline` — PASS (6/6 checks)
- `npm run test:wp-016` — PASS (8/8 checks)
- `npm run test:schema` — PASS (15/15 checks, updated with `"deep"` assertions)
- `npm run test:wav` — PASS (21/21)
- `npm run test:audio-queue` — PASS (narrowly scoped storage check for `offline-episode-db.ts` + added `"deep"` rolling batch checks)
- `npm run test:compiled-playback` — PASS (23/23)
- `npm run test:experience` — PASS (24/24, narrowly allowed `offline-episode-db.ts` exception)
- `npm run test:wp-012-6` — PASS (50/50)
- `npm run test:wp-012-7` — PASS
- `npm run test:wp-012-8` — PASS (updated disclosure & tooltip label assertions)
- `npm run test:wp-012-8:create-studio` — PASS (extended Check #05 for `"deep"`)
- `npm run test:wp-012-8:mascot-parity` & `npm run test:wp-012-8:slice3` — PASS
- `npm run test:mascot-home` (27/27) & `npm run test:hero-interaction` (29/29) — PASS
- `npm run build` (`next build`) — PASS
- `git diff --check` — PASS

### Local Production Chrome Offline QA (`next start -p 3082`, synthetic 24 kHz WAV)
- `#create` (`360×800` & `1280×800`): 3 minute-based Length options (`Quick ~1 min`, `Detailed ~2–3 min`, `Deep Dive ~3–4 min`) fit in 3 columns with zero `"turns"` text and zero horizontal overflow.
- Mixed offline `#episodes` after page reload + Chrome CDP `Network.emulateNetworkConditions({ offline: true })`:
  - Offline banner visible; both Saved (`data-saved-offline="true"`, `"Saved offline ✓"`, Play enabled) and Unsaved (`data-offline-unavailable="true"`, greyed out, `"Not downloaded · Connect to Wi-Fi"`, Play disabled) appeared reliably.
- Offline `#player`: Saved Episode A opened from IndexedDB and played `blob:` WAV audio (`Pause` active, synced captions, multi-cam Classroom backdrop, `"Saved offline ✓"`, `.wav`/`.txt` exports enabled) with **0 API/network requests** (excluding browser favicon `/icon.svg`) and **0 console/page errors**.

---

## 3. Slice 2 & Addendum Scope Delivered (`9:16` On-Demand Broadcast Video Export)

### A. Offscreen `540×960` (`9:16`) Broadcast Canvas Renderer & Silent Web Audio Muxing
- **`src/lib/experience/video-canvas-renderer.ts`**: Pure `540×960` (`30` FPS) Canvas 2D frame renderer (`renderEpisodeVideoFrame`, `VIDEO_WIDTH = 540`, `VIDEO_HEIGHT = 960`, `VIDEO_FPS = 30`) supporting all 5 `StudioBackdrop`s, 3 `StudioArtStyle`s, 5 `StudioCastStyle`s, custom Kuromate `displayNames`, multi-cam layouts (`stacked-wide` for 2–3 hosts, `split-vertical` 2-host reaction framing, `solo` focus framing with studio-seat cropping from `studio-room.ts`), voice-reactive halo/lift modulation via `audioEnergy`, all 4 frosted `visualCue` card variants (`comparison`, `timeline`, `process`, `fact-card`), synchronized 1–2 line subtitles, and zero internal role label leakage (`explainer`/`learner`/`skeptic` never rendered). Added `CanvasPattern` compatibility on `Canvas2DContextLike`.
- **`src/lib/experience/video-exporter.ts` & `src/lib/experience/downloads.ts`**:
  - Implemented `negotiateVideoCodec` + `detectVideoExportSupport` preferring MP4 (`video/mp4;codecs=avc1.42E01E,mp4a.40.2`, `video/mp4`) with honest WebM fallback (`video/webm;codecs=vp9,opus`, `video/webm;codecs=vp8,opus`, `video/webm`), ensuring `extensionForMimeType` NEVER emits `.mp4` on WebM bytes.
  - Built `exportEpisodeVideo` using offscreen `document.createElement("canvas")` + `canvas.captureStream(30)` muxed silently via `AudioContext` + `AudioBufferSourceNode -> createMediaStreamDestination()` (never routed to `audioCtx.destination`), real-time `0..100%` progress reporting, `AbortSignal` mid-export cancellation, and full stream/context/timer teardown.
  - Added `downloadBlobFile` and `downloadEpisodeVideoFile` in `src/lib/experience/downloads.ts`.

### B. `#player` Desktop Companion Rail Addendum & `#episodes` Menu Triggers
- **`src/components/kuro/player/episode-player.tsx`**:
  - Replaced `<TranscriptDownload />` in the desktop companion rail 2-column export row with **`Download Video`** (`data-kuro-download-video="true"`, `min-h-11` dark-studio styling matched cleanly beside **`Download Audio (.wav)`**), with a zero-reflow `2.4s` `"Saved ✓"` flash and a compact `"Exporting 9:16 video… XX%"` + `Cancel` bar shown strictly during active exports so idle left/right panel bottoms align flush.
  - Preserved **`Download transcript (.txt)`** cleanly in the `⋯` Episode actions menu (alongside `Download Video` and `Download Audio (.wav)`), kept `TranscriptDrawer` + `src/components/kuro/player/transcript-download.tsx` intact, and disabled `Download Video` on Sample Preview.
- **`src/components/kuro/session-episodes-screen.tsx`**:
  - Added `"Download video"` (`role="menuitem"`, `data-kuro-episodes-download-video="true"`) to episode overflow menus, gated cleanly until audio is in-memory ready (`"Open episode to export video"` hint when saved offline without active memory audio; `"Ready when audio finishes"` otherwise), plus a top progress/cancel banner and unmount abort cleanup.
- **`SPEC.md` & `scripts/test-wp-016-5-video.mjs`**: Updated `SPEC.md` line 49 parenthetical to `(WP-016.5)` (`< 180` lines), registered `"test:wp-016-5:video"` in `package.json` (`0` new deps), and added comprehensive 5-check verification in `scripts/test-wp-016-5-video.mjs`.

## 4. Slice 2 Verification & Chrome CDP E2E Evidence

### Automated Deterministic Suite (live-quota `test:generation` & `test:tts` skipped)
- `npm run typecheck` — PASS
- `npm run lint` — PASS (0 errors, 0 warnings)
- `npm run test:wp-016-5:video` — PASS (5/5 checks)
- `npm run test:wp-016-5:offline` — PASS (6/6 checks)
- `npm run test:wp-016` — PASS (8/8 checks)
- `npm run test:schema`, `npm run test:wav`, `npm run test:audio-queue`, `npm run test:compiled-playback` (23/23), `npm run test:experience` (24/24) — PASS
- `npm run test:wp-012-6` (50/50), `npm run test:wp-012-7`, `npm run test:wp-012-8`, `npm run test:wp-012-8:create-studio`, `npm run test:wp-012-8:mascot-parity`, `npm run test:wp-012-8:slice3`, `npm run test:mascot-home` (27/27), `npm run test:hero-interaction` (29/29) — PASS
- `npm run build` (`next build`) & `git diff --check` — PASS

### Local Production Headless Chrome CDP E2E QA (`next start -p 3083`, synthetic 24 kHz 440 Hz PCM WAVs)
- **Sample Preview Guard:** `Download Video` disabled cleanly (`samplePreviewDisabled: true`).
- **Desktop Companion Rail Addendum (`1280×800`):** Export grid rendered strictly `["Download Audio (.wav)", "Download Video"]` (zero desktop rail transcript button), `Download transcript (.txt)` verified inside `⋯` Episode actions menu, and bottom alignment measured completely flush (`leftBottom: 765px`, `rightBottom: 765px`, `bottomDiffPx: 0`), `overflowDesktop: false`.
- **Real On-Demand `9:16` Video Export & Decode:**
  - Exported filename: `opportunity-cost-on-a-commute-kuro-video.mp4`
  - Recorded MIME: `video/mp4;codecs=avc1.420020,mp4a.40.2` (honest container match)
  - Encoded size: `445,699` bytes
  - Decoded `<video>` dimensions & duration: `540×960`, `6.37s`
- **Mid-Export Cancel & `#episodes` Menu:** Cancel immediately aborted encoding and restored idle UI (`cancelledCleanly: true`); mobile `360×800` `#player` and `#episodes` had zero horizontal overflow; `#episodes` overflow menu exposed enabled `"Download video"`.
- **Runtime Hygiene:** `0` console errors, `0` page errors, and `0` video-export / `#player` / `#episodes` CSP violations (only the pre-existing WP-016 Zod v4 `Function("")` JIT probe caught safely on `#create`).


---

## Slice 2B: Seekable Finalized MP4 Export, Live-Player Visual Parity, Static SVG-First Visuals, and Reusable Vector Symbols

### Root Cause Forensics (Previous MediaRecorder `.mp4`)
- Inspected baseline export `baseline-old-export.mp4` (`445,346` bytes, `video/mp4;codecs=avc1.420020,mp4a.40.2`):
  - Top-level boxes: `ftyp (0, 36B) -> moov (36, 1211B) -> moof (1247, 2228B) -> mdat (3475, 233277B) -> moof (236752, 1844B) -> mdat (238596, 206750B)`
  - Box counts: `ftyp: 1, moov: 1, moof: 2, mdat: 2, mvex: 1, mvhd: 1, tkhd: 2, mdhd: 2, stss: 0, trun: 4`
  - **Root cause:** Chrome `MediaRecorder` produced a live-fragmented fMP4 (`mvex`, 2 `moof` fragments, `0` `stss` sync-sample table) with `mvhd.duration = 0` (`durationSec: 0`) and unfinalized initial fragment track durations (`tkhd: 3465 / 3349`, `mdhd: 0.116s / 0.07s`), causing scrubbars, duration readouts, and native MP4 players to fail seeking cleanly.

### Architecture & Key Changes
1. **Finalized Progressive MP4 Pipeline (`src/lib/experience/video-exporter.ts`, `mediabunny@1.66.5`):**
   - Audited `mediabunny@1.66.5`: `MPL-2.0`, zero install scripts, transitive deps restricted to type-only packages (`@types/dom-webcodecs`, `@types/dom-mediacapture-transform`); runtime dependencies updated from `6` to `7` (`devDependencies` kept at `9`).
   - Primary export uses WebCodecs `VideoEncoder` (H.264 profiles `avc1.42001f` → `4d001f` → `64001f` → `42E01E`, `2_000_000` bps, `KEYFRAME_INTERVAL_FRAMES = 45` plus shot-cut keyframes) + `AudioEncoder` (AAC-LC `mp4a.40.2`, `128_000` bps, probing 24 kHz then resampling 24 kHz → 48 kHz via `OfflineAudioContext`) muxed with `mediabunny` (`Output`, `Mp4OutputFormat({ fastStart: "in-memory" })`, `BufferTarget`, `EncodedVideoPacketSource("avc")`, `EncodedAudioPacketSource("aac")`, `EncodedPacket.fromEncodedChunk`).
   - Strict memory/queue hygiene (`VideoFrame.close()`, `AudioData.close()`, encoder `.close()`, bounded encode queue backpressure) and instant abort responsiveness.
   - Kept `MediaRecorder` solely as an honest compatibility fallback (`Exporting compatibility MP4 video…` / `Exporting WebM compatibility video…`) and added filename stem sanitization (`sanitizeEpisodeFilenameStem`, `buildEpisodeVideoFilename`) preventing double extensions (`.mp4.mp4`).
2. **21-Symbol Reusable Vector Library & Shared Presentation Contract (`src/lib/experience/visual-icons.ts`, `src/lib/experience/visual-presentation.ts`):**
   - Added `visual-icons.ts` with 21 domain-neutral geometric `24×24` SVG/`Path2D` symbols, `resolveVisualSymbol`, and `renderVisualSymbolToCanvas` so live SVG visuals and offscreen Canvas export share identical vector geometry.
   - Added `visual-presentation.ts` centralizing `STUDIO_BACKDROP_PALETTES`, `STUDIO_CLASSIC_SLAT_XS`, `condensePhrase`, and `normalizeVisualCue` with strict card budgets (`process` ≤ 4 steps, `timeline` ≤ 3 milestones, `comparison` ≤ 3 compact bullets per column, concise `fact-card`), wired into `studio-panoramic-room.tsx` and all visual components.
3. **Static SVG-First Live Visuals & Non-Scrolling HUD (`src/app/globals.css`, `src/components/kuro/player/contextual-monitor.tsx`, `src/components/kuro/visuals/*.tsx`):**
   - Removed `.kuro-visual-scroll` from `globals.css`; `contextual-monitor.tsx` renders static bounded diagrams (`data-visual-static="true"`, `data-kuro-visual-surface="static"`, `overflow-hidden`).
   - Rebuilt `process-visual.tsx`, `comparison-visual.tsx`, `timeline-visual.tsx`, and `fact-card-visual.tsx` as static bounded SVG-first diagrams with vector symbols and ellipsis clamping.
4. **Live-Player Visual Parity Canvas Renderer (`src/lib/experience/video-canvas-renderer.ts`):**
   - Renders full same-room backdrop landmarks across all 5 studio themes (`classic`, `classroom`, `forest`, `noir`, `observatory`), glossy shaded Kuromate bodies with collars, chest badges, articulated arms/hands, mic LEDs, speaking halos, bright name-only pills, vector-symbol diagram HUDs, dedicated `CAPTION_SAFE_ZONE` (`topMin: 730`, `top: 744`, `maxBottom: 836`, `controlReserveTop: 840`) with `#FAF7F2` `20px` 1–2 line captions, and restrained footer (`FOOTER_REGION` at `y = 840`).

### Slice 2B Verification Evidence
- **Static & Unit / Regression Suite (all exit code `0`):**
  - `npm run typecheck`, `npm run lint`, `npm run build` (`next build`), `git diff --check`
  - `npm run test:wp-016-5:video` (`7/7`), `npm run test:wp-016-5:offline` (`6/6`), `npm run test:wp-016` (`8/8`), `npm run test:schema`, `npm run test:wav`, `npm run test:audio-queue`, `npm run test:compiled-playback` (`23/23`), `npm run test:experience` (`24/24`)
  - `npm run test:wp-012-6` (`50/50`), `npm run test:wp-012-7`, `npm run test:wp-012-8` (`23/23`), `npm run test:wp-012-8:create-studio` (`29/29`), `npm run test:wp-012-8:mascot-parity` (`50/50`), `npm run test:wp-012-8:slice3`, `npm run test:mascot-home` (`27/27`), `npm run test:hero-interaction` (`29/29`)
- **Headless Chrome + Binary MP4 + Seeking + Parity Audit (`localhost:3083` production server):**
  - Short `6.549s` `.mp4` (`opportunity-cost-on-a-commute-kuro-video.mp4`, `video/mp4`, `605,872` bytes): exported in `3,620 ms` (`1.81×` realtime); top-level boxes `ftyp (0, 28) -> moov (28, 3388) -> mdat (3416, 602456)` (`moof: 0`, `mvex: 0`, `trun: 0`, `stss: 1` with `9` sync keyframes, `moovBeforeMdat: true`, `mvhd: 6.549s`, audio `mdhd: 6.549s` @ `48000 Hz`).
  - Browser `<video>` seek & URL reopen check (`540×960`, `pass1Duration === pass2Duration === 6.549333s`): seeks at `0s`, `1.637s`, `3.275s`, `4.912s`, `6.049s`, and backward `1.31s` all returned `errorSec: 0`, `nonBlank: true`, `hasMediaError: false`.
  - Long `32.619s` Deep-Dive `.mp4` (`opportunity-cost-studying-transit-and-work-kuro-video.mp4`, `6,006,513` bytes): exported in `13,451 ms` (`2.43×` realtime).
  - Cancel latency: `103 ms`; `0` console errors, `0` page errors, `0` export CSP violations; sample preview kept `Download Video` disabled (`sampleDisabled: true`).
  - Static live visual non-scroll (`process`, `comparison`, `timeline`, `fact-card`): `scrollHeight === clientHeight` (`noVerticalScroll: true`, `overflowY: "hidden"`, `headingNotClipped: true`, `svgVisible: true`, `symbolVisible: true`, `pageOverflow: false`) across both `1280×800` and `390×844`; desktop stage/rail aligned flush (`bottomDiffPx: 0`).
  - **Remaining visual differences:** Software H.264 chroma subsampling at non-mod-8 `540px` width leaves a faint 1px dark-green edge at `x=539` during `<video>` frame decode; live Player displays interactive transport controls/drawers while exported `.mp4` displays a subtle bottom timeline bar and `Kuro` watermark footer (`y=840`).

### Owner Manual Playback QA Checklist (Pending External Devices)
- [ ] Export a compiled episode `.mp4` and scrub forward/backward in **Windows Media Player / Movies & TV / VLC** (verify instant seek, non-zero duration, A/V sync).
- [ ] Verify exported `.mp4` plays and scrubs cleanly in **macOS QuickTime Player / Finder Preview** and **iOS Safari / Files** + **Android Chrome / Files**.
- [ ] Confirm audio stays synchronized with speaker halos and captions through end-of-episode across both 2-host (`Quick`) and 3-host (`Deep Dive`) episodes.
