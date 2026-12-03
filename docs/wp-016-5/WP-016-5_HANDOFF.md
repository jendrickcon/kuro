# WP-016.5 Slice 1 Handoff — Offline Local Episodes & 3 Minute-Based Lengths

**Branch:** `feat/wp-016-5-offline-video-export` (branched from `origin/main` at `c61f0f5`)
**Status:** Slice 1 complete (Draft PR open for review; Slice 2 `9:16` video export not started)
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
