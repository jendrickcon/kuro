# Failure matrix and proposed error codes

These proposed codes describe recovery policy for the review. Existing API contracts stay in place until owner approval. A dash in HTTP means browser-only. Structured logs use the first component of the code as the category.

| Code | HTTP | Retry or fallback | Data kept and user action | Verification and rollback |
| --- | --- | --- | --- | --- |
| INPUT_INVALID | 400 | No calls or fallback | Draft and choices. Fix highlighted fields. | Table test JSON, lengths, tone, count and unrecognized fields. Keep current validation copy on rollback. |
| INPUT_TOO_LARGE | 413 | No calls or fallback | Draft. Shorten pasted notes. | Mock request body byte limits with/without declared length. Roll back route-specific messaging separately from the stream limit. |
| SCRIPT_RATE_LIMIT | 429 | Honor safe cooldown. Fallback only where already supported. | Draft. Wait or open Sample Preview. | Mock short, missing, and long retry headers. Disable automatic retries on regression. |
| SCRIPT_UNAVAILABLE | 503 | One deliberate retry after provider availability. Existing bounded fallback only. | Draft. Retry or edit notes. | Mock 503/provider refusal. Revert retry UI while retaining original draft. |
| SCRIPT_TIMEOUT | 504 | Retry once per explicit action. | Draft. Retry or return to form. | Mock request deadline, cancellation and late result. Roll back timeout copy only. |
| SCRIPT_INVALID_OUTPUT | 502 | Bounded repair where eligible. | Draft. Try again with unchanged notes. | Mock empty output, bad JSON, wrong hosts, unknown speakers, duplicate IDs, invalid cues, and safety denial. No client auto-loop. |
| CONFIG_UNAVAILABLE | 503 | No retry loop, no provider call with missing config. | Draft or valid partial episode. Sample Preview or return. | Test missing keys and invalid config. Keep hosted Play locked. |
| TTS_RATE_LIMIT | 429 | Short cooldown or stop on daily quota. Existing fallback only. | Script and valid audio. Retry failed turns when allowed. | Fake clock and bounded provider mocks. Roll back to manual retry if necessary. |
| TTS_PARTIAL_FAILURE | 502 / 503 / 504 | Retry failed turns, preserve verified audio. | Script, clips and elapsed position. Retry or download transcript. | Simulate timeout, capacity, invalid PCM and late callbacks before start and at boundary. Keep strict audio gate. |
| AUDIO_STITCH_FAILED | — | No automatic provider call for local stitch failure. | Script and validated clips. Retry local assembly or export transcript. | Bad RIFF, bad metadata and mismatched audio fixtures. Keep WAV disabled. |
| AUDIO_AUTOPLAY_BLOCKED | — | Manual Play, no provider calls. | Episode and audio. Tap Play. | Browser rejects play promise, then accepts gesture. Keep Play reachable. |
| AUDIO_DOWNLOAD_FAILED | — | Retry download locally. | Episode and files in memory. Retry or open transcript. | Simulate object URL failure and revocation. Revert export UI as needed. |
| NETWORK_OFFLINE | — | Retry after reconnect, avoid loops. | Draft and existing episode state. Reconnect or view the built-in sample. | Go offline before submit and between batches. Keep captions-only Sample separate. |
| NETWORK_CANCELLED | — | Deliberate restart only. | Draft and previously saved episodes. Return to edit. | Cancel during generation/compile and reject stale state updates. |
| INTERNAL_UNEXPECTED | 500 | Safe return; reload warns about session loss. | In-memory state only if still mounted. Copy a safe support ID if available. | Controlled boundary fault. Fall back to a home link. |
| INTERNAL_NOT_FOUND | 404 | No provider call. | Existing in-tab data where available. Return home. | Check unknown path and direct navigation. |
| INTERNAL_SESSION_GONE | — | No provider call until explicit regeneration. | Draft if still present. Open session list or recreate. | Verify refresh, eviction, and stale link handling. |

## Detection and disclosure

Handle validated error codes, HTTP status, abort state, playback errors, and safe retry headers explicitly. A provider call may have occurred for provider-class errors, and diagnostics should distinguish zero, one, or multiple attempts. Client-only failures should reuse existing assets before considering another generation request. Reveal opaque support IDs and friendly messages only.
