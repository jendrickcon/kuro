# WP-014.5 • JR • 14 December 2026

## Create to Episodes

Upload or drop a PDF or DOCX in Create. The server extracts text in memory, returns an ordered excerpt preview and never stores the file. Removing it restores the previous draft. Up to 1,500 words keeps the length selector available. Up to 2,500 words above that locks one Deep Dive. From 2,501 to 5,000 words the plan has two Deep Dives. Longer documents get three. Over 15,000 words requires splitting the source.

Part 1 uses normal preparation and playback controls. Further scripts run in order while the tab stays open. Each request carries the previous closing line and the next source excerpts inside the existing untrusted-data boundary. Playback stays on the active entry. Retry resumes at the failed script. Stop series cancels remaining script requests. Already-created entries retain normal audio controls and offline behavior.

## Extraction and privacy

- SPEC section 4 requires both readers on the server. The route accepts binary requests only, checks signatures and size while reading, limits each client to six analyses per minute, and returns no-store. No extra model call or key is needed. The analysis deadline is 45 seconds within the 60-second route, checked between parsing steps. Synchronous parser work cannot be preempted by this signal.
- unpdf 3.1.0 (MIT, about 2.54 MB unpacked) and mammoth 1.13.1 (BSD-2-Clause, about 1.67 MB unpacked) are exact runtime pins. The figures describe the individual packages, excluding transitive dependencies.
- 4 MiB file cap, 30 PDF pages, DOCX reported pages and explicit breaks, 16 MiB expanded ZIP cap, 512 entries and 200,000 extracted characters. DOCX pagination can vary by renderer. No OCR. Scanned, encrypted, unusual or overly complex files may need conversion to text.
- This is an extractive plan. It samples across long sections within the existing prompt budget. Headings are previews of the source. It cannot guarantee full coverage. The normal generation service receives excerpts only on Create. Generated content and short topic labels remain in the normal local episode history.

## Verification

Node 24 production build, lint, typecheck, 18 local regression suites and `node scripts/test-wp-014-5.mjs`. The new checks cover real generated PDF and DOCX files, page and word boundaries, invalid files, request size, cancellation, rate limiting, prompt isolation, noninterrupting playback and active-entry protection during eviction.

Mobile-width Chrome (390 × 844) with the production app in mock generation mode processed a 5,330-word DOCX. A simulated 503 paused Part 2. Retry completed scripts in order 1, 2, 2, 3 with three linked IndexedDB entries and no horizontal overflow. TTS was disabled in this test. Live voice, real course-material coverage and device-specific playback need owner review.

## Integration

Based on main 7bacada. Merge WP-016.6 first for the new Deep Dive duration. PR #22 at 73376b5 changes the Create UI and dependency checks. Preserve its layout and shared dependency helper, wrap its topic controls with ModuleUpload, keep the length lock, add both readers to its allowlist alongside lucide-react and regenerate the lockfile. Do not remove the background session handling or the new generation bounds.
