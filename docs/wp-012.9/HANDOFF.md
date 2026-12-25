# WP-012.9 | Meet Kuro (Live Preview Mode + Gemini 3.8 TTS + Zero-Overlap RMS Lip-Sync)

JR · 25 December 2026 · `feat/wp-012-9-showcase-preview` · [PR #27](https://github.com/jendrickcon/kuro/pull/27)

## Owner review

Open **Episodes → Meet Kuro** (`Sample Preview` card, `2:09` — cohesive **Maya & Leo studio desk thumbnail with centered Plush Kuro**). Playback runs in **LIVE interactive `<ShowcaseStage>` preview mode** driven by `/showcase/meet-kuro-audio.m4a` (`1.99 MiB`, `129.07s`, `48 kHz` AAC `128 kbps`) and `/showcase/meet-kuro-timeline.json` (`54,194` B, `21` beats including split `c2c`, `29` spoken lines, **`0` overlapping voice intervals**, isolated `20ms` RMS envelopes for `maya`, `leo`, `sam`).

No MP4 bake yet; `Download Video` remains honestly disabled with tooltip `"MP4 render coming in final pass"`. Neither `meet-kuro-audio.m4a` nor `meet-kuro.mp4` is precached in `public/sw.js`.

## Commit 4 polish & fixes

1. **Zero-twitch Studio lean & smooth conversational lip-sync** ([master-timeline.ts](../../src/lib/showcase/master-timeline.ts), [studio.tsx](../../src/components/kuro/showcase/scenes/studio.tsx), [ArticulatedCharacter.tsx](../../src/components/kuro/showcase/ArticulatedCharacter.tsx), [ShowcaseStage.tsx](../../src/components/kuro/showcase/ShowcaseStage.tsx)):
   - Added `getSmoothedSpeakerVoiceEnergy()` (`5`-frame `100ms` triangular window `[0.12, 0.22, 0.32, 0.22, 0.12]`, snapping cleanly to `0` when center peak `< 0.06`) and `getSpeakerTurnWeight()` (C1-smooth `0.32s` in / `0.42s` out from `timeline.captions`).
   - Drove Studio body lean (`±2.2px` calm sway), rotation, head bob, gestures, and eyebrows strictly from `turnWeight`; drove mouth/visemes strictly from smoothed RMS quantized at calm `4.2 Hz` syllable ticks (`< 0.09` closed). Synced `>= 0.09` threshold across all 8 showcase scenes.
2. **Natural monotonic athletic chase running legs** ([character-rig.ts](../../src/lib/showcase/character-rig.ts), [chase-camera.ts](../../src/lib/showcase/chase-camera.ts), [aisle.tsx](../../src/components/kuro/showcase/scenes/aisle.tsx)):
   - Eliminated `t * f(t)` phase spin during chase acceleration/deceleration by adding strictly monotonic `worldDistancePx` (`mayaWorldDistancePx` / `leoWorldDistancePx` without sine surge wobble) and a constant steady cadence fallback.
   - Tuned sprint proportions (`stride = 30.5`, `lift = 12.8`, `RUN_STANCE_RATIO = 0.42`, gentle `runDipFrac`, `~10.6°` forward athletic lean, bent-elbow counter-swing).
3. **Crisp `0.90s` post-Sam Classroom pause + full `1.0x` ceiling opener** ([bake-meet-kuro-master.mjs](../../scripts/bake-meet-kuro-master.mjs), [meet-kuro-showcase.ts](../../src/lib/showcase/meet-kuro-showcase.ts)):
   - Split `c2b` (`orig 44.0–47.0`, Maya + Sam dialogue + `tailBreath: 0.90s`) and `c2c` (`orig 47.0–48.0`, no dialogue, fixed `1.05s` real-time duration). Programmatically asserted `postSamPause = 0.90s` (`>= 0.85s`) and `c2cDur = 1.05s`.
4. **Rich, audible Kuro chimes, sparkle trails, flying whooshes & phone-jump SFX** ([bake-meet-kuro-master.mjs](../../scripts/bake-meet-kuro-master.mjs)):
   - Added `synthKuroChirp`, `synthKuroTrailShimmer` (clamped pentatonic index with `NaN`/`Inf` mix guard), and `synthKuroJumpOut`.
   - Placed synced cues across all scenes: Studio jump/chirp, big Phone Jump + trail launch, Aisle chase shimmers + double-chirp, Neighborhood walker-hop chimes, Classroom curious double-chirp during post-Sam pause + ceiling-crack thump & turbo blast, Space planet-aim chime, Forest clay boing + sparkle, Sketchbook flyover twinkle, Noir zip-in + 3 CRT bonks + tape click + unlock chime, and Return/Lockup swoop + brand chime.
   - Soft-saturated `sfxBus` (`Math.tanh(x * 1.45) / Math.tanh(1.45)`) before peak normalization to `-5.5 dBFS`, lifting active SFX RMS from `-25.1` → **`-20.1 dBFS`**.

## Audio mix stats (reused cached Gemini TTS WAVs — 0 re-calls)

- **Voices (`29/29`, `failed: 0`):** `Zephyr` (Maya), `Puck` (Leo), `Charon` (Sam); `4` `gemini-3.8-flash-tts` + `25` `gemini-3.8-flash-lite-tts`.
- **Music:** `musicSource: "procedural-48khz-score"` (`lyriaBeds: []`; Lyria 3/3.5/Pro returned `limit: 0` on Free Tier during Commit 3 probe). Dropping Lyria MP3s into `.cache/meet-kuro-lyria/` and running `--mix-only` swaps them straight in.
- **Duration / Overlaps:** `129.069s` (`2:09`), `overlapCount: 0`, `postSamPause: 0.90s`, `c2cDur: 1.05s`.
- **Active RMS / Peaks:** Dialogue `-17.4` (`-1.5` peak), Music ducked `-19.7`, Ambience `-25.5`, SFX **`-20.1`** (`-5.5` peak), Master `-16.8` (`-0.8` peak).
- **Outputs:** `public/showcase/meet-kuro-audio.m4a` (`2,091,375` B / `1.99 MiB`), `public/showcase/meet-kuro-timeline.json` (`54,194` B).

## Verification recorded

- `npm run typecheck`: `0` errors.
- `npm run lint`: `ESLint: No issues found`.
- `npm run test:wp-012-9`: passed (`21` beats, `29` Gemini lines, `129.1s`, `0` overlaps, `postSamPause=0.90s`, `c2cDur=1.05s`, monotonic `worldDistancePx`, `1.99 MB` M4A, `10/9` deps).
- `npm run test:wp-013c` (`29/29`), `npm run test:wp-012-8:episodes` (`23/23`), `npm run test:experience` (`24/24`): all passed.
- `npm run build`: compiled in `8.3s`, TypeScript in `11.1s`, `0` errors / `0` warnings.
- **Built-production Chromium QA (`127.0.0.1:3086`):** `5/5` assertions passed, `0` console errors, `0` page errors. Visually inspected **13 rapid frames**:
  - **Studio (`0.05s`, `0.64s`, `0.79s`, `0.94s`, `1.09s`):** rock-steady hosts (zero sideways twitch), calm viseme progression (`closed → open-ah → round-oo → wide-ee → closed-m`), Leo calm/closed.
  - **Chase (`36.34s`..`36.90s`, `+0.14s`):** smooth forward athletic running legs & bent-elbow counter-swing, zero spin/snapping.
  - **Classroom (`samEnd`, `samEnd+0.45s`, `c2c+0.50s`):** ceiling strictly closed through Sam's line + smiling pause (`c2b`), opening briskly at `1.0x` inside `c2c`.
- **Minor non-blocking note:** The active `CC` chip's translucent background reads slightly pale over bright white ceiling frames (easy optional contrast polish before final MP4).

## Commits on `feat/wp-012-9-showcase-preview`

- `d7ce6dc` (Commit 1): Synced `origin/main` (`46135be`), ported `zip-8`, aligned 6 cast/art styles + Act 1 studio.
- `e7924db` (Commit 2): Initial Deepgram `93s` MP4 + ESLint cleanup.
- `fb044bd` (Commit 3): Expressive Gemini 3.8 TTS, zero-overlap timeline, RMS lip-sync, live `<ShowcaseStage>` preview, and Maya+Leo+Kuro studio thumbnail.
- Commit 4 (this commit): Studio zero-twitch lip-sync, monotonic chase running legs, `0.90s` post-Sam Classroom pause + `1.05s` `1.0x` ceiling opener, and soft-limited Kuro chimes/shimmers/jump SFX.
