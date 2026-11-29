# Test architecture and release gates

| Gate | Required evidence |
| --- | --- |
| Every Phase 1 PR | Locked install, typecheck, lint, schema, generation, TTS, WAV, audio queue, experience checks and build. Static prototype source review and local file interaction. |
| Before runtime merge | Mock route and provider matrix, fake-clock retry and queue tests, bounded bytes and time, no-secret response and client bundle checks, desktop/mobile recovery checks. |
| Before release | Owner-approved Preview and Production deployment mapping, presence-only config check, minimal live Quick/Detailed smoke test, rollback owner and target recorded. |

## Detailed checks

- Contracts: valid 2/3-host fixtures, empty/9/10/2500/2501-character inputs, invalid JSON or host count, duplicate IDs, unknown speakers and malformed visual cues.
- APIs: mock 429 with short/long/missing retry headers, 503, timeout, missing/invalid keys, malformed provider payload, no retry on rejected input, and no-store and correlation headers. Capture provider call counts.
- WAV and player: approved PCM, mismatched identity and format, invalid base64/chunks, truncation, invalid duration and disabled incomplete WAV. Assert precise boundary stop and resume. Test cancellation, offline, replay without refetch and stale events.
- Browser: 320, 360 and desktop widths, Tab/Enter, focus visibility, live regions, reduced motion, blocked autoplay, downloads, 404/500 and empty session. Use the built-in sample for repeatable zero-key checks and mock audio when testing recovery.
- Deployment: check configured environment names without reading values, deployment SHA and domain; correlate error categories with request IDs. Confirm real elapsed deadlines before adjusting defaults.
- Memory: measure 5 retained episodes, sixth-entry eviction, deletion and reload. Assert exact-once URL release and no retained audio after discard.
