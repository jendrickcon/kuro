# WP-012.9 | Meet Kuro (Locked 129s MP4 + Mobile Player Scroll Lock + Phone Portrait Lock)

JR · 25 December 2026 · `feat/wp-012-9-showcase-preview` · [PR #27](https://github.com/jendrickcon/kuro/pull/27)

## Owner review

Open **Episodes → Meet Kuro** (`Sample Preview` card, `2:09` — cohesive **Maya & Leo studio desk thumbnail with centered Plush Kuro**). Playback now runs the **locked pre-rendered H.264 + AAC `/showcase/meet-kuro.mp4`** (`11.38 MiB`, `11,929,261` B, `129.09s`, `540×960`, `30 fps`, `3,872` frames, `620 kbps` H.264 `avc` + `96 kbps` AAC `48 kHz` mono, `fastStart: "in-memory"`) inside Kuro's native `9:16` Player with live toggleable `CC` captions and clickable Transcript turn sync from `/showcase/meet-kuro-timeline.json` (`54,194` B, `21` beats, `29` spoken lines, `0` overlapping voice intervals).

If `<video>` ever fails to load, `MeetKuroShowcaseStage` falls back cleanly to the live `<ShowcaseStage />` renderer synced to the timeline JSON. Redundant `public/showcase/meet-kuro-audio.m4a` and the temporary `/showcase-render` route were deleted after render verification. Neither `meet-kuro.mp4` nor `meet-kuro-audio.m4a` is precached in `public/sw.js`.

## Commit 5 changes

1. **Locked MP4 render & native `<video>` wiring** ([meet-kuro-showcase.ts](../../src/lib/experience/meet-kuro-showcase.ts), [meet-kuro-stage.tsx](../../src/components/kuro/showcase/meet-kuro-stage.tsx), [use-showcase-playback.ts](../../src/components/kuro/showcase/use-showcase-playback.ts), [next.config.ts](../../next.config.ts)):
   - Rendered all `3,872` frames (`0.00s → 129.07s` @ `30 fps`, `540×960`) from the live `<ShowcaseStage showCaptionOverlay={false} use3DFluffyHero={true} />` across 3 parallel headless Chromium workers (`174.2s`, `22.3 fps`), then binary-muxed JPEG frames + the exact locked Commit 4 `meet-kuro-audio.m4a` (`48 kHz` mono AAC `96 kbps`) via `mediabunny` (`totalSec=225.8s`).
   - Restored `MEET_KURO_MP4_URL = "/showcase/meet-kuro.mp4"` and `NEXT_PUBLIC_SHOWCASE_FILES` to advertise `meet-kuro.mp4`, `meet-kuro-timeline.json`, and `meet-kuro-poster.jpg`.
   - Switched `useShowcasePlayback` and `MeetKuroShowcaseStage` from `<audio>` to `<video data-kuro-showcase-video="true">` with graceful `<ShowcaseStage />` fallback on `onError`.
   - Removed unused `SHOWCASE_DURATION_SEC` import in `meet-kuro-showcase.ts` (`0` ESLint warnings).
2. **Direct MP4 download, high-contrast `CC` chip & turn-boundary cache fix** ([episode-player.tsx](../../src/components/kuro/player/episode-player.tsx), [compiled-playback.ts](../../src/lib/experience/compiled-playback.ts)):
   - Re-enabled direct instant `Download Video` (`meet-kuro.mp4`) and removed the `"MP4 render coming in final pass"` disabled state/tooltip.
   - Darkened the active `CC` chip (`border-[#FAF7F2]/40 bg-[#141210]/85 text-[#FAF7F2] shadow-sm`) so it reads crisply over bright Classroom ceiling frames.
   - Fixed a stale cache collision in `compiledManifestCache` caught during visual QA: both fallback `DEFAULT_BOUNDARIES` and the loaded `129.07s` master timeline ended at `129_069`, so `cacheKey` returned stale `93s` turn numbers (`09/26`, `22/26`, `26/26`). Added a rolling signature over all segment `startMs`/`endMs` values to `cacheKey`.
3. **Mobile full-screen Player scroll lock & phone portrait lock** ([episode-player.tsx](../../src/components/kuro/player/episode-player.tsx), [kuro-app-shell.tsx](../../src/components/kuro/kuro-app-shell.tsx), [globals.css](../../src/app/globals.css), [manifest.ts](../../src/app/manifest.ts)):
   - Locked the `< 1024px` Player to `fixed inset-0 h-dvh max-h-dvh overflow-hidden overscroll-none`, hid the outer sticky `<AppNavigation>` on `< lg` while in Player, locked `html`/`body` inline scroll + `overscrollBehavior` (restored cleanly on exit/resize), and scoped `[data-kuro-player-split="true"] .kuro-portrait-frame` to full-bleed `100% × 100dvh` below `1024px` (desktop `lg:` split stage untouched).
   - Added `orientation: "portrait-primary"` to `src/app/manifest.ts`, progressive `screen.orientation.lock("portrait-primary")` on touch devices, and the CSS landscape guard (`@media (orientation: landscape) and (max-height: 500px) and (pointer: coarse)`) showing `Smartphone` + `"Rotate your phone upright to use Kuro"`.
4. **Tests updated** ([test-wp-012-9.mjs](../../scripts/test-wp-012-9.mjs)):
   - Updated Commit 5 assertions for `meet-kuro.mp4` (`ftyp`, `1–16 MiB`), removal of `meet-kuro-audio.m4a` and `src/app/showcase-render`, `manifest.ts` portrait lock, scroll lock + landscape guard rules, `CC` chip contrast, direct download, `135_000 -> 129_069` clamp check, and `10` runtime / `9` dev dependencies.

## Verification recorded

- `npm run build`: compiled in `1.8s` (clean second build after `compiled-playback.ts` fix; initial build `14.4s`), TypeScript `5.4s`, `0` errors / `0` warnings; `/showcase-render` absent from the route table.
- `npm run typecheck`: `0` errors.
- `npm run lint`: `0` errors, `0` warnings.
- `npm run test:wp-012-9`: passed (`11.38 MiB` MP4, `129.1s`, `0` overlaps, `21` beats, mobile scroll lock + portrait guard, `10/9` deps).
- `npm run test:compiled-playback`: `23/23` passed.
- `npm run test:wp-013c`: `29/29` passed.
- `npm run test:wp-012-8:episodes`: `23/23` passed.
- `npm run test:experience`: `24/24` passed.
- **Built-production Chromium QA (`127.0.0.1:3086`):** `8/8` assertions passed, `0` console errors, `0` page errors:
  - Desktop `1280×800`: `#episodes` Maya+Leo+Kuro `2:09` card, `<video src="/showcase/meet-kuro.mp4">` `readyState: 4`, `duration: 129.088s`, `540×960`, `Download Video` enabled (`"Download Meet Kuro video (MP4)"`), high-contrast `CC` chip, landscape guard `display: none`.
  - Seeks visually inspected at `3.0s` (`01/26`), `35.0s`/`36.5s`/`39.0s` (`07/26`, Turn 07 highlighted in rail), `73.3s` (`14/26`, bright Classroom ceiling), `88.0s` (`18/26`, Forest Claymation), `107.0s` (`22/26`, Noir), and `126.0s` (`26/26`, Plush 3D Kuro finale).
  - Mobile `390×844` (`hasTouch: true`): `innerHeight === scrollHeight === frameHeight === frameBottom === 844`, `frameWidth === innerWidth === 390`, `scrollY === 0` after `scrollTo(0, 400)`, `html`/`body` overflow `"hidden"`, Back restores inline overflow to `""`, landscape guard `display: none`.
  - Phone landscape `800×390` (`hasTouch: true`): `[data-kuro-phone-landscape-guard="true"]` visible (`display: flex`, `coarseMatch: true`, `orientMatch: true`).
  - MP4 error fallback (aborted route): cleanly mounts `data-showcase-renderer="svg-fallback"` with `[data-testid="showcase-stage"]`.
- **Minor non-blocking note:** During the fastest horizontal train pan (`35.0–39.0s`, Aisle chase), `620 kbps` H.264 shows mild macroblock softness alongside the scene's intentional pan blur, while Studio, Classroom, Forest, Noir, and Finale frames look razor sharp. Can optionally bump to `~850–950 kbps` in a future re-render if desired (still under `16 MiB`).

## Commits on `feat/wp-012-9-showcase-preview`

- `d7ce6dc` (Commit 1): Synced `origin/main` (`46135be`), ported `zip-8`, aligned 6 cast/art styles + Act 1 studio.
- `e7924db` (Commit 2): Initial Deepgram `93s` MP4 + ESLint cleanup.
- `fb044bd` (Commit 3): Expressive Gemini 3.8 TTS, zero-overlap timeline, RMS lip-sync, live `<ShowcaseStage>` preview, and Maya+Leo+Kuro studio thumbnail.
- `e58360f` (Commit 4): Studio zero-twitch lip-sync, monotonic chase running legs, `0.90s` post-Sam Classroom pause + `1.05s` `1.0x` ceiling opener, and soft-limited Kuro chimes/shimmers/jump SFX.
- Commit 5 (this commit): Final locked `129.09s` `meet-kuro.mp4` (`11.38 MiB`), native `<video>` + SVG fallback, direct `Download Video`, high-contrast `CC` chip, compiled-manifest cache-key fix, mobile full-screen scroll lock, and phone portrait lock.

## Owner follow-up

- **Reminder:** [PR #27](https://github.com/jendrickcon/kuro/pull/27) still targets `baseRefName: feat/wp-013c-plush-mascot-loading` (already merged into `main` at `aedefb0`). Retarget PR #27's base branch to `main` on GitHub before merging.
