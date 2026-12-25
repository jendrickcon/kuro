# WP-012.9 | Meet Kuro (Pre-rendered 9:16 MP4 + Full Style Parity)

JR · 25 December 2026 · `feat/wp-012-9-showcase-preview` · [PR #27](https://github.com/jendrickcon/kuro/pull/27)

## Owner review

Open **Episodes → Meet Kuro** (`Sample Preview` card, `1:33`). Play directly through the native 9:16 Player: `<video>` streams `public/showcase/meet-kuro.mp4` (`9,473,116` B / `9.03 MiB`, `540×960`, `30 fps`, H.264 + AAC `48 kHz`, `fastStart`) with **29/29 live Deepgram-voiced lines**, train/rain ambience, chimes, and SFX. Verify toggleable `CC` captions, `Mute`/`Unmute`, `1x`/`1.25x`/`1.5x` speed, transcript line seeking, `-10s/+10s`, instant direct MP4 download, and the outage fallback entry.

`public/sw.js` does **not** precache the `9.03 MiB` MP4. If `<video>` emits an error, `MeetKuroStage` falls back cleanly to the ported live `<ShowcaseStage showCaptionOverlay={false} />` renderer using a silent JS clock.

## Commits on `feat/wp-012-9-showcase-preview`

- **Commit 1 (`d7ce6dc`):** Merged `origin/main` (`46135be`, including PR #26 `WP-013C` and PR #29 mobile Home hotfix), ported `zip-8` showcase sources into `src/lib/showcase/` and `src/components/kuro/showcase/` (reusing production `plush-geometry`, `studio-style`, `art-style-defs`, `kuromate-character-svg`, `studio-panoramic-room`, and `studio-desk-overlay`), and applied all 6 cast/art-style parity fixes + Act 1 Addendum:
  - **Pets:** Unified production `resolveKuromatePalette(..., "pets", ...)` across Maya (Dog), Leo (Cat), and Sam (Bunny), removing the stiff lanyard and rounding shoulders/torsos.
  - **Sketchbook:** Fixed `SKETCHBOOK_PALETTE` ink token and dot-grid ID, added `stroke="none"` on facial features (no bloated button eyes), and applied pastel highlighter washes.
  - **Astro:** Pulled spacesuits, trims, and patches from `resolveKuromatePalette` and fixed pixel sky dither ID.
  - **Noir:** Wired pins strictly to `resolveNoirSignaturePin` (`#3B82F6` Maya, `#F59E0B` Leo, `#10B981` Sam; zero `#EF4444` pins) and updated `c6` caption to `"Storm outside… and the signal's dropping."`.
  - **Claymation cycle:** Mapped `{ style: "Editorial Vector", cast: "Noir" }`.
  - **Act 1 Studio:** Rewrote `StudioBroadcastBase` on production `StageArtStyleDefsRoot`, `StudioPanoramicRoom`, `KuromateCharacterSvg`, and `StudioDeskOverlay`; nudged bar labels clear of the cyan spline.
- **Commit 2 (this commit):** Baked `29/29` Deepgram TTS lines + mixed `48 kHz` master (`peak=0.627` / `-4.0 dBFS`), pre-rendered `public/showcase/meet-kuro.mp4` (`2,790` frames via headless Chromium + `mediabunny` WebCodecs) and `public/showcase/meet-kuro-poster.jpg` (`52,533` B), wired `<video>` as authoritative Player clock with graceful fallback, updated `EpisodeMiniThumbnail` to frame the `9:16` poster cleanly inside `16:9` cards with a seamless blurred studio backdrop, removed all 15 ESLint issues in showcase/episodes code, updated `scripts/test-experience.mjs` `allowedThreeScopeRe` for `src/components/kuro/showcase/` and `scripts/test-wp-012-9.mjs`, and removed the temporary `/showcase-render` route.

## Key files changed (Commit 2)

| File | Purpose |
| --- | --- |
| `public/showcase/meet-kuro.mp4` | Pre-rendered `93.0s` `540×960` `30 fps` H.264 (`680 kbps`) + AAC (`96 kbps` `48 kHz`) MP4 (`9,473,116` B, `ftyp`, `fastStart`). |
| `public/showcase/meet-kuro-poster.jpg` | `52,533` B lockup frame (`t = 90.8s`) used by the video poster and Episodes Sample Preview card. |
| `src/lib/experience/meet-kuro-showcase.ts` | Aligns `EpisodeSchema`-valid 26 turns (3 adjacent same-speaker merges) to the `93.0s` master, exposes `MEET_KURO_MP4_URL`, `MEET_KURO_POSTER_URL`, and `getShowcaseCaptionAtMs`, and sets `space` beat cast to `"astro"`. |
| `src/components/kuro/showcase/use-showcase-playback.ts` | Drives playback from `<video>` with `play`/`pause`/`seekToMs`/`replay`/`±10s`/`toggleMute`/`cyclePlaybackRate` and JS-clock fallback on error. |
| `src/components/kuro/showcase/meet-kuro-stage.tsx` | Full-bleed `<video>` element (`data-kuro-showcase-video="true"`, `playsInline`, `preload="metadata"`) with `<ShowcaseStage showCaptionOverlay={false} />` fallback. |
| `src/components/kuro/player/episode-player.tsx` | `Mute`, `CC`, `1x/1.25x/1.5x` chips, synced `[data-testid="showcase-player-caption"]`, and direct `/showcase/meet-kuro.mp4` download enabled for Meet Kuro. |
| `src/components/kuro/episodes/episode-mini-thumbnail.tsx` & `session-episodes-screen.tsx` | Displays `durationLabel="1:33"` and `posterSrc="/showcase/meet-kuro-poster.jpg"` with full-bleed blurred ambient fill and soft horizontal edge mask. |
| `src/components/kuro/showcase/KuroShowcase3D.tsx`, `scenes/{aisle,classroom,studio}.tsx`, `src/lib/showcase/{character-rig,classroom-projection}.ts` | Cleared React Compiler ref/effect/immutability rules, unused imports, and stale comment. |
| `next.config.ts` | Includes `"meet-kuro.mp4"` and `"meet-kuro-poster.jpg"` in `NEXT_PUBLIC_SHOWCASE_FILES`. |
| `scripts/test-experience.mjs` & `scripts/test-wp-012-9.mjs` | Allows `src/components/kuro/showcase/` in `allowedThreeScopeRe`; verifies MP4 `ftyp`/bounds, `sw.js` exclusion, 6 parity fixes, `<video>` wiring, and `10/9` dependencies. |

## Verification recorded

- `npm run test:schema`: 15 passed.
- `npm run test:experience`: 24 passed (`ALL 24 EXPERIENCE ARCHITECTURE TESTS PASSED`).
- `npm run test:wp-013a`: 9 passed.
- `npm run test:wp-013b`: 19 passed.
- `npm run test:wp-013c`: 29 passed.
- `npm run test:wp-012-8:episodes`: 23 passed.
- `npm run test:wp-012-8:create-studio`: 29 passed.
- `npm run test:wp-012-8:mascot-parity`: 50 passed.
- `npm run test:wp-014`: 32 passed.
- `npm run test:wp-016-5:offline` & `npm run test:wp-016-5:video`: passed (exit 0).
- `npm run test:wp-012-9`: passed (`26 turns, 93s timeline, MP4 9.03 MB, poster OK, all 6 parity fixes, <video> + fallback wiring, and 10/9 deps`).
- `npm run typecheck`: 0 errors.
- `npm run lint`: `ESLint: No issues found`.
- `npm run build`: Next.js 16.4.6 compiled cleanly, 0 errors, 0 warnings, `/showcase-render` removed.
- **Built-production Chromium QA (`127.0.0.1:3086`):** 14/14 assertions passed (`readyState: 4`, `duration: 93.013333s`, `540×960`), play/pause advance verified, `t = 52.7s / 60.2s / 68.5s / 76.5s` captions & visuals verified, `CC` / `Mute` / `1x→1.25x→1.5x→1x` / transcript click (`59.70s`) / enabled `Download Video` verified, desktop & mobile `390×844` `overflowX = 0`, 0 console errors, 0 page errors. (Normal HTTP byte-range `net::ERR_ABORTED` cancellations occurred on seeks.)
- **Hygiene:** `dependencies = 10`, `devDependencies = 9`, zero `remotion`/`motion`/`framer-motion` imports, zero `public/assets/aistudio` or `src/remotion` directories, zero banned brand strings, `git diff --check` clean, `README.md` 57 lines / `SPEC.md` 132 lines / `AGENTS.md` 66 lines.

## Remaining owner review

Preview **Episodes → Meet Kuro** on a physical phone (audio balance, seeking, and direct MP4 download), then merge PR #27 when satisfied. No deploy, merge, or force-push was performed.
