# WP-016.6 • JR • 14 December 2026

## Contract and compatibility

New Deep Dives target 640–720 words in 22–26 turns with hard limits of 580–820 words. At 150 words per minute the target is about 4:16–4:48 before pauses. The saved episode reader still accepts 16–20 turns. Generation applies stricter checks. Quick and Detailed retain their existing limits. The Create label, prompt, mock, tests and SPEC reflect this change.

## Reproducible checks

- Node 24 lint, typecheck, production build and 18 local suites passed, including schema (15 checks) and WP-014 (26 checks after adding compatibility and sizing cases).
- Run `node scripts/test-wp-014.mjs` for the synthetic WAV benchmark. A 24-turn, 24 kHz mono 16-bit sample with 11 seconds of PCM per turn and normal pauses produced 269.75 seconds and 12,948,044 bytes. Stitching took 25 ms in one local run. This measures assembly only.
- At the configured 2 Mbps video and 128 kbps audio rates, 269.75 seconds would be approximately 72 MB before container overhead. The 600-second export limit accommodates the target. Actual output varies by browser and content.

## Browser measurement

A separate headless Chrome run bundled the repository's actual WAV stitcher, scene manifest and video exporter against a synthetic 24-turn mock episode. IndexedDB wrote and read back a 12,948,044-byte WAV. The primary MP4 path took 77.01 seconds to encode. Chrome decoded metadata for a 540 × 960 video lasting 269.77 seconds with 37,334,253 bytes. The silent audio and software environment do not predict live provider latency or other devices' performance.

## Integration

The unmerged UI in PR #22 at 73376b5 updates the same Create length options and offline test. Keep the new turn validation and preserve the owner's selected UI labels when reconciling those files.

## Owner verification

Keep the existing batch and route deadlines. Measure live Gemini and Deepgram timing and repeat MP4 export on the demo device before promising a duration or throughput. No paid calls were made. Browser storage is quota-dependent. Validate Save offline with a real long episode. Review alongside the pending Create UI changes and merge before WP-014.5 to enable longer module parts.
