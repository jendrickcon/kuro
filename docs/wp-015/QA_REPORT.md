# WP-015 — Release QA & Regression Verification Report

- **Product:** Kuro — *"More voices. Clearer ideas."*
- **Branch / Base:** `release/wp-015-final-qa` (branched cleanly from `origin/main` @ `1cbbc57`, Commit 1 @ `8839eab`)
- **Date:** December 25, 2026 (GMT+8)
- **Live AI & Security Evaluation:** See [EVALUATION.md](./EVALUATION.md)

---

## 1. Full Regression Suite, Static Analysis & Production Build (`30 / 30 PASS`)

All commands executed locally on Node.js `v24.21.0` after Commit 1 (`8839eab`) and adding `scripts/test-wp-015.mjs`.

| Step / Command | Exit Code | Duration | Recorded Output Summary |
| --- | --- | --- | --- |
| `npm run typecheck` | `0` | `7.27 s` | `tsc --noEmit` — 0 errors |
| `npm run lint` | `0` | `45.56 s` | `eslint` — 0 errors / 0 warnings |
| `npm run test:schema` | `0` | `0.78 s` | `Schema checks passed: 15` |
| `npm run test:generation` | `0` | `1.22 s` | `Generation checks passed: 33` (includes WP-014 alignment + Groq client-leak guard) |
| `npm run test:tts` | `0` | `1.19 s` | `ALL 68 TTS TESTS PASSED.` |
| `npm run test:wav` | `0` | `0.88 s` | `ALL 21 WAV STITCHER TESTS PASSED.` |
| `npm run test:audio-queue` | `0` | `1.19 s` | `ALL 71 AUDIO QUEUE TESTS PASSED.` |
| `npm run test:experience` | `0` | `1.09 s` | `ALL 24 EXPERIENCE ARCHITECTURE TESTS PASSED.` |
| `npm run test:wp-012-6` | `0` | `0.87 s` | `ALL 50 WP-012.6 TESTS PASSED (50 passed, 0 failed).` |
| `npm run test:compiled-playback` | `0` | `0.90 s` | `23 passed, 0 failed` |
| `npm run test:mascot-home` | `0` | `0.65 s` | `27 passed, 0 failed` |
| `npm run test:hero-interaction` | `0` | `0.65 s` | `29 passed, 0 failed` |
| `npm run test:wp-012-7` | `0` | `0.83 s` | `ALL 19 WP-012.7 TESTS PASSED (19 passed, 0 failed).` |
| `npm run test:wp-012-8:episodes` / `test:wp-012-8` | `0` | `0.87 s` | `WP-012.8 Episodes tests complete: 23 passed, 0 failed.` |
| `npm run test:wp-012-8:create-studio` | `0` | `0.98 s` | `WP-012.8 Slice 2, 2.5 & 2.5B Create & Studio tests complete: 29 passed, 0 failed.` |
| `npm run test:wp-012-8:mascot-parity` | `0` | `0.62 s` | `WP-012.8 Slice 2.6 Mascot Parity & Home CTA tests complete: 50 passed, 0 failed.` |
| `npm run test:wp-012-8:slice3` | `0` | `0.99 s` | `WP-012.8 Final Slice 3 tests complete: 24 passed, 0 failed.` |
| `npm run test:wp-016` | `0` | `1.14 s` | `WP-016 verification suite passed (8 checks).` |
| `npm run test:wp-014` | `0` | `1.58 s` | `WP-014 deterministic checks: 32 passed` |
| `npm run test:wp-016-5:offline` | `0` | `0.95 s` | Passed (offline DB, quota handling, dependency allowlist) |
| `npm run test:wp-016-5:video` | `0` | `1.12 s` | Passed (WebCodecs / mediabunny 9:16 MP4 export verification) |
| `npm run test:wp-013a` | `0` | `1.02 s` | `WP-013A tests complete: 9 passed, 0 failed.` |
| `npm run test:wp-013b` | `0` | `1.08 s` | `WP-013B verification tests complete: 19 passed, 0 failed.` |
| `npm run test:wp-012-9` | `0` | `0.85 s` | `Meet Kuro WP-012.9 Commit 5 passed: locked MP4 11.38 MiB (129.1s, 0 overlaps, 21 beats), mobile scroll lock + portrait guard, and 10/9 deps.` |
| `npm run test:wp-013c` | `0` | `0.99 s` | `WP-013C verification tests complete: 29 passed, 0 failed.` (Checks 10 & 25 verify removal of temporary 5-click QA mock triggers) |
| `npm run test:wp-015` | `0` | `1.21 s` | `WP-015 verification suite passed (23 checks).` |
| `node scripts/test-wp-014-5.mjs` | `0` | `0.80 s` | Passed (PDF/DOCX limits, boundaries, abort, rate limiting, grounding, continuity) |
| `node scripts/test-wp-016-7.mjs` | `0` | `0.15 s` | Passed (PWA cold launch, cache isolation, `/api/*` network-only) |
| `npm run build` | `0` | `10.54 s` | Next.js 16 production build clean — `0` errors |

---

## 2. Headless Chromium Production QA (`14 / 14 PASS`)

Executed against the production Next.js server (`npm run start -- -p 3088`) using headless Chromium over Chrome DevTools Protocol from an external temp directory (server stopped and temp script deleted immediately after verification).

| # | Check | Viewport / Mode | Observed Evidence | Result |
| --- | --- | --- | --- | --- |
| 1 | Splash MP4 playback | Desktop `1280×800` | `<video src="/kuro-splash-3d.mp4">` mounted (`readyState=1`), HTTP `200` `video/mp4` | **PASS** |
| 2 | Service Worker registration | Desktop `1280×800` | `navigator.serviceWorker.getRegistrations()` active with `/sw.js` (`count=1`) | **PASS** |
| 3 | Home 3D Kuro + Pixar `"K"` + layout | Desktop `1280×800` | WebGL `<canvas>` active (`finishMode="plush"`), Pixar `"K"` present, `0px` horizontal overflow | **PASS** |
| 4 | Real Home 5-click `*POOF!*` Easter egg | Desktop `1280×800` | 5 spaced clicks (`230 ms`) toggled `data-finish-mode` from `"plush"` → `"studio"` | **PASS** |
| 5 | Real Home Pixar `"K"` Venn Easter egg | Desktop `1280×800` | Click revealed `[data-kuro-venn-cluster="true"]` ("Meet the Kuromates") | **PASS** |
| 6 | Temporary 5× Header Logo trigger removed | Desktop `1280×800` | 5 rapid clicks stayed on `#home`; `hasPreviewBadge=false`, `hasPrepareStage=false` | **PASS** |
| 7 | `#create` screen layout | Desktop `1280×800` | Textarea & Create controls rendered with `0px` horizontal overflow | **PASS** |
| 8 | Temporary 5× Episodes Heading trigger removed | Desktop `1280×800` | 5 rapid clicks on `"Your Kuro Episodes"` stayed clean (`hasMockExit=false`, no mock shelf titles) | **PASS** |
| 9 | `Meet Kuro` (`2:09` MP4) native Player | Desktop `1280×800` | `/showcase/meet-kuro.mp4` (`readyState=4`, `duration=129.09s`), `CC` toggled (`Hide captions` ↔ `Show captions`), clickable Transcript turn sought video `0s` → `34.41s`, `Download Video` enabled | **PASS** |
| 10 | Mobile Player scroll lock | Mobile `390×844` | `documentElement.style.overflow="hidden"`, `body.style.overflow="hidden"`, `window.scrollY===0` after programmatic `scrollTo(0, 500)`, `0px` overflow | **PASS** |
| 11 | Mobile `390×844` full navigation sweep | Mobile `390×844` | `0px` horizontal overflow across `#home`, `#create`, `#episodes`, `#player` | **PASS** |
| 12 | Compact mobile `320×667` full navigation sweep | Mobile `320×667` | `0px` horizontal overflow across `#home`, `#create`, `#episodes`, `#player` + Player scroll lock | **PASS** |
| 13 | Reduced-motion compliance | Desktop `1280×800` (`reduce`) | `prefers-reduced-motion: reduce` respected; Home cleanly fell back to SVG (`hasCanvas=false`, `hasSvgFallback=true`) | **PASS** |
| 14 | Runtime error hygiene | All viewports & screens | `0` uncaught `pageerror` exceptions and `0` `console.error` messages | **PASS** |

---

## 3. Release Hygiene & Guardrail Audit

- **Temporary QA triggers stripped:** Zero occurrences of `onLogoEasterEgg`, `buildMockLoadingPreviewView`, `episodesMockPreview`, `buildMockEpisodesPreviewEntries`, `isPreviewMode`, or `warmup-preview-mode-badge` remain in `src/`.
- **Real user-facing Easter eggs preserved:** Home 3D Kuro 5-click `*POOF!*` plush-to-studio toggle, Home Pixar `"K"` → *"Meet the Kuromates"* Venn circles, and built-in `Meet Kuro` (`2:09` MP4) Sample Preview all verified live.
- **Dependencies & Docs:** `package.json` locked at `10` runtime / `9` dev dependencies (`assertRuntimeDependencies` passing); `README.md < 80` lines, `SPEC.md = 134` lines (`< 180`), `AGENTS.md = 66` lines (`< 120`).
- **Pre-WP-014 test alignment note:** `scripts/test-gemini-generation.mjs` was brought up to date with WP-014's quality validator, locked `hostNames` roster, `24s`/`20s` timeout caps, and `INVALID_OUTPUT` 502 error code (plus Groq secret/model leak scanning in client bundles), restoring `npm run test:generation` to `33/33 PASS`.

---

## 4. Physical-Phone Final Smoke Checklist (Project Owner)

Before final Devpost submission (after merging `WP-015` and confirming Vercel production deploy with optional `GROQ_API_KEY` set in Vercel Environment Variables):

1. **Cold Airplane-Mode PWA Launch:** Open [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app) on your phone, install via *Add to Home Screen*, save one generated episode offline, fully close the app, enable **Airplane Mode**, and launch Kuro from the Home Screen to verify cold shell boot + zero-Wi-Fi episode replay.
2. **Live Production Create + Deepgram Play:** Reconnect Wi-Fi and generate one live `Quick` study episode (or PDF upload) on `kuro-two-sigma.vercel.app`; confirm script warm-up completes, Deepgram Aura-2 voices play sequentially with lip-sync, captions, and Visual Monitor cues.
3. **MP4, WAV & Transcript Downloads:** Trigger `Download Video` (`9:16` MP4), `.wav`, and `.txt` export on mobile; open the downloaded `.mp4` in your phone's Photos/Files app to confirm smooth playback and seeking.
4. **Portrait Lock & Mobile Player Scroll Lock:** Open `#player` on your phone, try swiping vertically (confirm page stays locked at `scrollY = 0`), then rotate the phone to landscape (confirm the upright rotate guard appears cleanly).
5. **Incognito Judge Smoke Test (`Meet Kuro` + Clean Release):** Open a fresh Incognito tab, launch **`Meet Kuro`** (`2:09`), test `CC` toggle + Transcript tap-to-seek + `Download Video`, and confirm 5× taps on the header Kuro logo or `"Your Kuro Episodes"` heading trigger no QA mock previews.
