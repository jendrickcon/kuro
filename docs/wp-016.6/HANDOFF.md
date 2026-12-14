# WP-016.6 • JR • 14 December 2026

## Contract and compatibility

New Deep Dives target 640–720 words in 22–26 turns with hard limits of 580–820 words. At 150 words per minute the target is about 4:16–4:48 before pauses. The saved episode reader still accepts 16–20 turns. Generation applies stricter checks. Quick and Balanced retain their existing limits. The Create label, prompt, mock, tests and SPEC reflect this change.

## Reproducible checks

- Node 24 lint, typecheck, production build and 18 local suites passed, including schema (15 checks) and WP-014 (26 checks after adding compatibility and sizing cases).
- Run `node scripts/test-wp-014.mjs` for the synthetic WAV benchmark. A 24-turn, 24 kHz mono 16-bit sample with 11 seconds of PCM per turn and normal pauses produced 269.75 seconds and 12,948,044 bytes. Stitching took 25 ms in one local run. This measures assembly only.
- At the configured 2 Mbps video and 128 kbps audio rates, 269.75 seconds would be approximately 72 MB before container overhead. The 600-second export limit accommodates the target. Actual output varies by browser and content.

## Browser measurement

A separate headless Chrome run bundled the repository's actual WAV stitcher, scene manifest and video exporter against a synthetic 24-turn mock episode. IndexedDB wrote and read back a 12,948,044-byte WAV. The primary MP4 path took 77.01 seconds to encode. Chrome decoded metadata for a 540 × 960 video lasting 269.77 seconds with 37,334,253 bytes. The silent audio and software environment do not predict live provider latency or other devices' performance.

## Integration and verification on 14 December

Reconciled PR #24 at 924c136 with the GitHub main tree at bf8006d. The Create UI stays identical to main. The offline suite retains its 15-entry cap, labels and shared dependency checks alongside the new turn limits. No dependencies added (8 runtime, 9 development).

- Hard failures include new Deep Dives outside 22-26 turns or 580-820 words, three consecutive turns by one speaker, raw URLs, unsupported page or meta references, and sign-offs in either final turn. The 640-720 target and hard bounds passed mock and repair checks, so the bounds stay unchanged.
- Warnings include four identical filler stems, at least 85% identical emotions on longer scripts, three or more visuals entirely in the first half of Deep Dives, and Deep Dive conclusions under 12 words, ending in a question or missing a source term in the last three turns. Warnings request one repair and may survive it. These heuristics cannot establish factual accuracy.
- First attempt caps are 28 seconds for deep and 24 otherwise. Subsequent calls get at most 20 seconds within the same 52-second route deadline. Repair keeps 10,000 or 4,500 characters respectively.
- Node 26.13.1. Passed npm run typecheck, npm run lint, npm run test:schema (15), npm run test:wp-014 (32), npm run test:wp-016-5:offline (6), npm run test:wp-013b (19), npm run build and git diff --check. Network restrictions required existing installed packages (415 versions matched the lock) and local font CSS via NEXT_FONT_GOOGLE_MOCKED_RESPONSES. A network-backed clean install and font fetch remain unverified.

## Owner verification

Review #24 before #25. In WP-015 measure live generation, repair timing, audio preparation and export on the demo device. No paid calls were made during this pass.
