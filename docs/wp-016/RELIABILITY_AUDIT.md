# WP-016 Phase 1 reliability audit

Baseline: `22098be` (WP-012.5 merged). Findings below come from source review. See the handoff for executed checks.

| Priority | Finding | Evidence and impact |
| --- | --- | --- |
| High | Provider attempts can outlive the TTS route budget | [TTS route](../../src/app/api/tts/route.ts) declares 30 seconds. [Deepgram](../../src/lib/tts/deepgram-tts-client.ts) and [Gemini TTS](../../src/lib/tts/gemini-tts-client.ts) default to 15 and 30 seconds per call. Sequential failover may be terminated before Kuro can return a structured recovery response. Confirm on Preview using safe synthetic inputs. |
| High | Script generation has per-attempt timeouts but no visible route-level deadline | [Script route](../../src/app/api/episodes/route.ts) invokes the service without forwarding request cancellation. [Gemini service](../../src/lib/episode/gemini-service.ts) caps attempts at three and [client](../../src/lib/episode/gemini-client.ts) defaults to 45 seconds per call. Verify hosted deadline behavior before setting a total budget. |
| High | Public generation needs a quota budget across sessions | Both POST routes delegate directly after validation. Browser pacing and per-request ceilings bound individual flows. Hosting-level quotas and cross-session safeguards are unverified. |
| Medium | Request-size controls differ across routes | The script route parses JSON before schema validation. The TTS route checks declared and observed bytes, with the latter checked after reading the body. Plan a bounded read and consistent JSON error handling. |
| Medium | Diagnostics differ across routes | TTS returns a request ID and explicit no-store. Script responses lack equivalent explicit headers at the handler. Correlate both routes using server-generated IDs. |
| Medium | Session cap bounds count but memory still needs measurement | [Session store](../../src/lib/experience/session-episode-store.ts) limits retention to five entries. Simulate eviction, deletion, and repeated replay on mobile and verify URL release. |
| Medium | Recovery coverage is incomplete | Existing form, preparation and player-boundary recovery slots provide integration seams. Offline, stale session, download failure and branded 404/500 need dedicated checks and recovery actions. |

## Baseline behavior to preserve

- Quick requires all valid clips before Play. Detailed requires four opening turns and stops at any incomplete batch boundary. The built-in captions-only Sample Preview stays explicit and separate.
- [Batch compiler](../../src/lib/tts/episode-batch-compiler.ts) starts with up to four concurrent primary requests, shifts to one in fallback, and retains valid turns during failed-turn retry.
- [WAV stitching](../../src/lib/tts/wav-stitcher.ts) and [audio inspection](../../src/lib/tts/audio-inspect.ts) separate media validation from user-facing state. Extend tests for wrong PCM parameters, reordered/duplicate parts, odd padding, truncation, identity mismatch and URL release.
- Transcript export can remain available when audio is incomplete if the episode is retained.

## Call and bandwidth budget

For 8/15 turns, first-pass healthy traffic is 1 script + 8/15 TTS requests. Script permits up to 3 provider attempts, and each TTS request permits up to 3. With an initial request plus one automatic retry per turn, a conservative upper bound is 48/90 TTS provider attempts before UI-triggered retries, plus up to 3 script attempts. Actual routing and terminal quota failures can lower that bound. Manual retry rounds require a separate budget. Uncompressed 24 kHz mono 16-bit audio costs about 48 kB/s before headers and retained copies. Measure script time, first playable batch, and complete WAV time independently on Preview. Keep Quick as the demo default and use Sample Preview if provider capacity is unavailable.
