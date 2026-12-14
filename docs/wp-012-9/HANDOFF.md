# WP-012.9 · Meet Kuro

JR (zap1104) · December 15, 2026 · Base `origin/main` at `63b55b0`

## Judge walkthrough

Choose **Play Meet Kuro** on Home. Leo has a quiz after his bus ride. Maya uses breakfast versus ten minutes of review to explain opportunity cost. At 19 seconds the first comparison is on screen. At 31 seconds the conversation names the next best option. The last comparison reverses the choice.

The 55-second recording has ten measured turns, two synthetic voices, three visual cues and a transcript. The Episodes poster and the error recovery actions open the same recording. Playback uses the media clock for seeking, pause and replay. The recording keeps Maya and Leo's names while respecting the selected art and backdrop. It stays outside personal episode storage and the WAV and video export paths.

## Recording and outage behavior

- Original dialogue in `fixtures/episode.meet-kuro.json`. The static MP3 was rendered locally for this sample with Kokoro-82M v1.0 Q8 (af_heart and am_puck), 24 kHz mono, speed 1.04, 100 ms between turns, then normalized and encoded at 56 kbps. No model, synthesis code or package was added to the app. These voices differ from live Deepgram and Gemini output.
- `public/meet-kuro-v1.mp3` is 385,629 bytes. SHA-256 `02b15b8090a1a1e8b0c1cff66c3d5c650cb585afdf0efa60d157c747bc86a0a3`. Replace the versioned path in the fixture helper and service worker together if the recording changes. Remeasure every turn.
- A fresh visit needs the site to load. Once the service worker has cached the public shell and recording, offline requests can seek within the MP3. A failed download leaves the shell available. If the recording cannot play, the player offers captions and transcript access without calling a provider.

## Verification

- Node 24.22.3 on Windows. Fresh online `npm ci --prefer-online --no-audit --no-fund --fetch-retries=1`, `npm run typecheck`, `npm run lint`, `npm run build` and `git diff --check`.
- Ran every `scripts/test-*.mjs` except the two live scripts for Gemini generation and TTS. 19 of 21 passed. This includes all 56 Home and playback assertions in `test-wp-012-6.mjs` and offline byte-range checks in `test-wp-016-7.mjs`. WP-013C is on a separate branch.
- Two failures also reproduced on a separate clean checkout of `63b55b0`. `test-audio-queue.mjs` check 45 rejects permanent storage. `test-experience.mjs` checks 23–27 combine the legacy storage and rendering restrictions. These tests remain unchanged. Reconcile them with the approved offline library and visual features during release QA.
- A read-only merge rehearsal against `feat/wp-013c-plush-mascot-loading` at `6ece454` found an overlapping Episodes import. Keeping the existing poster duration export resolved it. Repeating `git merge-tree --write-tree` against that branch and main completed without conflicts.

- Local production Chrome with reduced motion at 320×700, 390×844 and 1280×800. Keyboard activation, pause, resume, end, replay and back passed. The 320px run reloaded offline before playing and received a cached 206 media response. The desktop transcript jumped to Maya's second turn. Blocking the MP3 at 390px showed the fallback and allowed caption navigation. No API requests, uncaught page errors or horizontal overflow were observed in these runs.
- The first desktop axe scan flagged seven low-contrast turn numbers. After adjusting colors, the Home and player scans had zero axe violations under the WCAG 2.0/2.1 A and AA tags at the three tested sizes. The second speaker was checked separately on desktop. These checks cover the showcase flow only.

## Release checks still needed

Repeat on the final deployment after owner review. Verify a real phone after a full browser shutdown in airplane mode, and measure a live Deep Dive and a real document series separately. This demo does not establish live provider performance or physical phone reliability.
