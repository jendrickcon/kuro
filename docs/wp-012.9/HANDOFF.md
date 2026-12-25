# WP-012.9 | Meet Kuro (Live Preview Mode + Gemini 3.8 TTS + Zero-Overlap RMS Lip-Sync)

JR · 25 December 2026 · `feat/wp-012-9-showcase-preview` · [PR #27](https://github.com/jendrickcon/kuro/pull/27)

## Owner review

Open **Episodes → Meet Kuro** (`Sample Preview` card, `2:08` — cohesive **Maya & Leo studio desk thumbnail with centered Plush Kuro**). Playback runs in **LIVE interactive `<ShowcaseStage>` preview mode** driven by `/showcase/meet-kuro-audio.m4a` (`1.97 MiB`, `127.62s`, `48 kHz` AAC `128 kbps`) and `/showcase/meet-kuro-timeline.json` (`53,541` B, `20` beats, `29` spoken lines, **`0` overlapping voice intervals**, isolated `20ms` RMS envelopes for `maya`, `leo`, `sam`).

The stale `public/showcase/meet-kuro.mp4` (`9.03 MiB`) was removed so voices, emotions, pacing, and music can be tuned quickly before rendering the final MP4. `Download Video` is honestly disabled in live preview mode with tooltip `"MP4 render coming in final pass"`. Neither `meet-kuro-audio.m4a` nor `meet-kuro.mp4` is precached in `public/sw.js`.

## Commit 3 audio & voice-bake report

- **Expressive Gemini 3.8 voices (`29/29`, `failed: 0`):**
  - **Maya:** `Zephyr` (young American female)
  - **Leo:** `Puck` (upbeat young-adult male)
  - **Sam:** `Charon` (warm, composed young-adult male)
  - **Models used (Free Tier quota reality):** `4` lines baked via flagship `gemini-3.8-flash-tts` (`a1-0`, `a1-1`, `a2-0`, `a3-0`) before hitting Free Tier `limit: 10 requests per day`; remaining `25` lines baked cleanly via `gemini-3.8-flash-lite-tts` in 6 multi-speaker batches (weighted silence-gap splitting) using the **same `Zephyr`/`Puck`/`Charon` voices**, per-turn `speech_metadata.style` acting directions, and inline `<gasp>` / `<chuckle>` / `<laugh>` / `<short pause>` tags.
- **Google Lyria quota finding (honest report):** `lyria-3-clip-preview`, `lyria-3.5`, and `lyria-3-pro-preview` all returned HTTP `429` **`limit: 0` on Free Tier** (`lyriaBeds: []`). `scripts/bake-meet-kuro-master.mjs` therefore generated **6 bespoke `48 kHz` multi-instrument procedural beds** (`musicSource: "procedural-48khz-score"`): lo-fi Rhodes studio intro (abruptly glitch-cut on `a4`), acoustic guitar + marimba adventure groove, retro 8-bit chiptune cosmos, stop-motion pizzicato + celesta forest/sketchbook, rainy 1950s noir jazz, and uplifting finale synth pad + golden harp. Dropping Lyria MP3s into `.cache/meet-kuro-lyria/` and running `node scripts/bake-meet-kuro-master.mjs --mix-only` swaps them straight into the mix in seconds.
- **Master mix stats (`48 kHz`, `127.619s`, `29` lines, `0` overlaps):**
  - Dialogue: `-17.4 dBFS` active RMS / `-1.5 dBFS` peak
  - Music (sidechain-ducked `-8 dB` under speech over `180ms`): `-19.7 dBFS` active RMS
  - Ambience (subway rail clacks, breeze, cosmic hum, crickets, Noir rain/vinyl, ducked `-3 dB` under speech): `-25.5 dBFS` active RMS
  - SFX (glitches, pops, pneumatic subway doors + chime, brass school bell, chalk/graphite scratches, clay boing, 3 hollow CRT bonks, tape click, finale harp arpeggio): `-25.1 dBFS` active RMS / `-7.0 dBFS` peak
  - Master: `-17.2 dBFS` RMS / `-0.8 dBFS` peak (`envelopePeaks: { maya: 100, leo: 100, sam: 100 }`)
- **Zero-overlap audio-first timeline:** Every spoken line was silence-trimmed (`-45 dBFS`, `40ms` edge fade), resampled linearly (`24 kHz → 48 kHz`), and sequenced with guaranteed `>= 0.14s` gaps (`0` overlaps, every line strictly inside its own beat). `mapMasterTimeToChoreoTime()` piecewise-linearly maps master `t` onto the canonical `0..93s` choreography clock so all camera cuts, transitions, and SFX stay frame-locked.
- **Local remix cache:** Raw cached TTS WAVs remain locally in gitignored `.cache/meet-kuro-tts/` for instant `--mix-only` iteration (never committed).

## Commits on `feat/wp-012-9-showcase-preview`

- **Commit 1 (`d7ce6dc`):** Synced `origin/main` (`46135be`), ported `zip-8` showcase, aligned all 6 cast/art styles + Act 1 studio.
- **Commit 2 (`e7924db`):** Pre-rendered initial Deepgram `93s` MP4 + cleared all ESLint issues.
- **Commit 3 (this commit):** Replaced stale MP4 with Gemini 3.8 expressive TTS + `48 kHz` cinema mix (`meet-kuro-audio.m4a`), zero-overlap audio-first timeline + `20ms` per-speaker RMS lip-sync (`meet-kuro-timeline.json`), live interactive `<ShowcaseStage>` preview mode, and cohesive **Maya + Leo + center Kuro** Episodes studio thumbnail (`2:08`).

## Verification recorded

- `npm run test:wp-012-9`: passed (`29 Gemini lines (127.6s, 0 overlaps), M4A 1.97 MB, RMS envelopes, live stage + studio thumbnail, and 10/9 deps`).
- `npm run test:wp-013c`: passed (`29/29`).
- `npm run test:wp-012-8:episodes`: passed (`23/23`).
- `npm run test:experience`: passed (`24/24`).
- `npm run typecheck`: `0` errors.
- `npm run lint`: `0` errors, `0` warnings.
- `npm run build`: Next.js 16.4.6 compiled in `10.6s`, TypeScript in `10.9s`, `0` errors / `0` warnings.
- **Live built-production Chromium QA (`127.0.0.1:3086`):** `13/13` passed, `0` console errors, `0` page errors. Confirmed Episodes card shows Maya + Leo + centered Plush Kuro (`2:08`, no old poster), `<audio>` loads (`readyState: 4`, `127.637s`), live `<ShowcaseStage>` renders (`live-stage-audio`), **Maya silent at `t = 0.05s` (`env = 0`) renders mouth CLOSED** vs **Maya peak at `t = 0.64s` (`env = 100`) renders mouth OPEN while Leo stays CLOSED**, Noir caption sync (`t = 106.83s`), `CC` / `Mute` / `1x→1.25x→1.5x→1x`, Transcript click exact seek (`89.45s`), disabled `Download Video` tooltip, and desktop + mobile `390×844` `overflowX = 0`.
- **Dependencies:** `10` runtime / `9` dev (unchanged). Zero `remotion`/`motion`/`framer-motion` imports.

## Remaining owner actions

1. **Retarget PR #27 base branch** on GitHub from `feat/wp-013c-plush-mascot-loading` to `main`.
2. **Listen & tune in preview:** Play **Episodes → Meet Kuro** to audition the Gemini 3.8 acting voices, pacing, music beds, and SFX; edit levels/lines in `scripts/bake-meet-kuro-master.mjs` and re-run `--mix-only` (6s) until locked, or upgrade tier / drop Lyria MP3s into `.cache/meet-kuro-lyria/`.
3. **Final MP4 bake** (separate pass once voice & mix are locked).
