# WP-014.5 • JR • 14 December 2026

## Create to Episodes

Upload or drop a PDF or DOCX in Create. The server extracts text in memory, returns an ordered excerpt preview and never stores the file. Removing it restores the previous draft. Up to 1,500 words keeps the length selector available. Up to 2,500 words above that locks one Deep Dive. From 2,501 to 5,000 words the plan has two Deep Dives. Longer documents get three. Over 15,000 words requires splitting the source.

Part 1 uses normal preparation and playback controls. Further scripts run in order while the tab stays open. Each request carries the previous title (65 characters maximum), a recap of both closing turns (at most 179 characters) and the next source excerpts inside the existing untrusted-data boundary. Only Part 1 starts compilation. Later entries persist as scripts and compile on first open. The active entry is protected in memory and in browser storage during background insertion. Retry resumes at the failed script. Stop series cancels remaining script requests. Already-created entries retain normal audio controls and offline behavior.

## Extraction and privacy

- SPEC section 4 requires both readers on the server. The route accepts binary requests only, checks signatures and size while reading, limits each client to six analyses per minute, and returns no-store. No extra model call or key is needed. The analysis deadline is 45 seconds within the 60-second route, checked between parsing steps. Synchronous parser work cannot be preempted by this signal.
- unpdf 3.1.0 (MIT, about 2.54 MB unpacked) and mammoth 1.13.1 (BSD-2-Clause, about 1.67 MB unpacked) are exact runtime pins. The figures describe the individual packages, excluding transitive dependencies.
- 4 MiB file cap, 30 PDF pages, DOCX reported pages and explicit breaks, 16 MiB expanded ZIP cap, 512 entries and 200,000 extracted characters. DOCX pagination can vary by renderer. No OCR. Scanned, encrypted, unusual or overly complex files may need conversion to text.
- This is an extractive plan. It samples across long sections within the existing prompt budget. Headings are previews of the source. It cannot guarantee full coverage. The normal generation service receives excerpts only on Create. Generated content and short topic labels remain in the normal local episode history.

## Grounding and limits

Document claims must come from current excerpts. The previous title and recap give context only. Missing passages remain unknown. Intermediate parts summarize and bridge without predicting unseen content. Final parts reconnect and synthesize. Fewer than four distinct source terms, unsupported numeric percentages and weak endings request the single repair. A warning may remain after repair. The hard failures from WP-016.6 still apply. These checks cannot prove accuracy.

## Verification on 14 December

- Reconciled PR #25 (5130422) with main (bf8006d) and WP-016.6. Kept the shared allowlist, 15 records and database version 1. Only mammoth and unpdf were added to the eight runtime packages. lucide-react remains at 1.88.0. Nine development packages remain.
- Node 26.13.1. Ran npm install --package-lock-only --offline, npm ci --dry-run --offline --ignore-scripts, npm run typecheck, npm run lint, npm run build and git diff --check. All passed. Used existing packages (439 versions matched the lock) and local font CSS via NEXT_FONT_GOOGLE_MOCKED_RESPONSES. Network access prevented a fresh online install and Google font fetch.
- Passed npm run test:schema (15), test:wp-014 (32), test:wp-012-8:create-studio (29), test:wp-012-8:episodes (23), test:wp-012-8:slice3 (24), test:wp-012-8:mascot-parity (50), test:wp-016 (8), test:wp-016-5:offline (6), test:wp-016-5:video (7), test:wp-013a (9) and test:wp-013b (19).
- Passed node scripts/test-wp-014-5.mjs and node scripts/test-wp-016-7.mjs. The document suite covers synthetic PDF and DOCX extraction, malformed archives, grounded continuity, cancellation, rate limits, metadata eviction and deferred compilation across synchronous and asynchronous opens.
- Headless Edge used the production HTML and bundles in a local viewport harness with the built mock routes. Both 390 x 844 and 1280 x 800 passed drag and drop, file selection, draft restoration, ordered preview, Deep Dive lock and overflow checks. A generated 5,760-word DOCX produced three 24-turn IndexedDB entries. Part 1 stayed active, with only its four opening audio requests intercepted per run. Zero paid calls. No live playback tested.

## Owner verification

Review after #24. For WP-015, check representative real course files, spoken continuity, Part 1 latency, on-demand Part 2 audio and saved replay on the demo device. Test an online clean install and production fonts with Node 24.
