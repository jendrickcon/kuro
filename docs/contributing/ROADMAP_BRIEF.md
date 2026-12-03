# Kuro Project Roadmap Brief (Open Self-Serve Board)

**Production Deployment:** [https://kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app) · **Verified `main` SHA:** `5eff41c` (`WP-012.8` / PR #14 merged)

**Team Aliases:** **Lucky = Angel** · **JR = John Rae** · **Project Owner = Jendrick** *(two contributors + owner lead; no fourth contributor)*

**Self-Serve Freedom Rule:** Teammates do **not** need to wait for Project Owner assignment to start an open package. Pick any `OPEN TO CLAIM` package below, claim it (in the shared Google Doc Control Center or via an early Draft PR), build freely on your own branch from latest `main`, verify locally, and open a PR leaving merging to Jendrick.

Status legend: **Complete (`Verified`)** · **OPEN TO CLAIM** · **Draft (Phase 1)** · **Proposed (`Post-Hackathon`)**

## Completed Foundation & Directed Studio (`WP-001`–`WP-012.8` — `Complete [Verified]`)
- **WP-001–WP-008.6 (`Complete [Verified]`):** Product pitch, locked MVP scope ([SPEC.md](../../SPEC.md)), UI/UX specs (`docs/wp-002/`), Zod contracts (`contracts/episode.schema.ts`), Next.js skeleton, creation flow, shared-desk player, onboarding docs, and Kuromate terminology.
- **WP-009–WP-012 (`Complete [Verified]`):** Gemini `gemini-3.8-flash` (+ `gemini-3.5-flash-lite`) script engine, Deepgram Aura-2 primary TTS + Gemini Flash-Lite fallback, Layer-1 Kuromate identities (`Maya=thalia`, `Leo=hermes`, `Sam=orion`), hybrid batch compilation (`NO AUDIO, NO ADVANCE`), `24 kHz` mono WAV stitching, scrubber, downloads, and zero-key `Sample Preview`.
- **WP-012.5 (`Complete [Verified]`):** 5-screen product workflow (`Home -> Create -> Preparation -> 9:16 Portrait Player -> Episodes`), 5 editorial shots with stable seats, 1–2 line synchronized subtitles, and procedural SVG Splash ident (`PR #10` merged `22098be`).
- **WP-012.6 (`Complete [Verified]`):** Mascot-led dark studio Home, dedicated dark Create console, `3+3+3` SVG mascot refinement (`KuroMascotIdent`), whole-hero pointer tracking, pure compiled-playback manifest module, and dark session media library (`PR #11` merged `532d77e`).
- **WP-012.7 (`Complete [Verified]`):** Asset-free procedural Three.js Home mascot (`KuroMascot3D`), reusable `webgl/` guardrails, permanent `KuroMascotIdent` SVG fallback, `3+3+3` outer-frame vents, Home bugfixes, and narrow `SPEC.md` exception (`PR #13` merged `6ecb8fb`).
- **WP-012.8 (`Complete [Verified]`):** Full dark-studio UI/UX foundations across all 5 screens (`PR #14` merged `5eff41c`): **Your Kuro Episodes** library, **Create & Kuromate Studio** (`3` art styles, `5` panoramic `600×180` backdrops, `5` cast styles, optional session names, fullscreen `9:16` preview modal, auto-directed preview), 3D ↔ SVG mascot fit/soundwave-smile parity + zero-scroll Home with cursor-dwell soundwave ripples, animated **Studio Warm-Up** (`#prepare` with off-screen host arrival), directed multi-cam **Portrait Player** (`solo` / `stacked-wide` / `split-vertical`) with semi-transparent frosted HUD visuals, WAV PCM audio-reactive motion (`audio-envelope.ts`), flush desktop transcript rail, custom scrollbars, and server-locked Maya/Leo/Sam voice mapping.

## Open Self-Serve Hackathon Packages (`WP-012.9`–`WP-020`)

| WP | Focus & Creative Suggestions | Suggested Branch | Status |
| --- | --- | --- | --- |
| **WP-012.9** | **Flagship Showcase Preview (Student Commute -> Meet Kuro):** Upgrade Sample Preview into a polished, customized showcase episode about commuting students, why short podcasts fit commute study, and introducing Kuro in the final turns — instant zero-wait judge demo with semi-transparent visuals and expressive movement (clearly labeled as Featured Sample). | `feat/wp-012-9-showcase-preview` | **`OPEN TO CLAIM`** |
| **WP-013** | **Kuromate Character Art, Outfits & Semi-Transparent Visuals:** Upgrade geometric Kuromate silhouettes (`Maya`, `Leo`, `Sam`) into expressive illustrated characters across all 5 cast styles (`Classic`, `Cat`, `Dog`, `Noir`, `Scholar`) and 3 art styles, wired cleanly into `--kuro-audio-energy`, plus richer semi-transparent contextual visual charts. | `design/wp-013-kuromate-visual-redesign` | **`OPEN TO CLAIM`** *(ideal for Lucky / Angel)* |
| **WP-014** | **Smarter Scripts, Playful Tone & Custom Host Names:** Add `"playful"` tone across `SPEC.md`, `EpisodeSchema`, Gemini prompts, and Create UI; flow validated custom Kuromate display names into spoken scripts while keeping voice IDs stable; improve `visualCue` density and pasted-notes clarity. | `feat/wp-014-script-tone-custom-names` | **`OPEN TO CLAIM`** |
| **WP-015** | **Final Polish, Demo Video & SLAY HACKS Submission (`WP-015` / `WP-019` / `WP-020`):** End-to-end QA, desktop & mobile production screenshots, 2–3 minute demo walkthrough recording, Devpost pitch/AI-use explanation, and final README polish before Dec 7, 2026 (Manila). | `docs/wp-015-submission-assets` | **`OPEN TO CLAIM`** *(team)* |
| **WP-016** | **Reliability Hardening, Playback Clock & Recovery UX:** Rebase Draft PR #12 onto latest `main` (`5eff41c`+); isolate `compiled-playback.ts` playback clock, add production security headers (`next.config.ts`), polish `404`/`500` error pages, and harden retry/boundary recovery UX. | `feat/wp-016-reliability-hardening` | **`Draft` Phase 1 (`PR #12` — JR / John Rae)** |
| **WP-017** | **Responsible AI Safeguards (Optional):** Informational-use notices, privacy guidance, and uncertainty/safe-generation guardrails without slowing down the creation flow. | `feat/wp-017-ai-safeguards` | **`OPEN TO CLAIM`** |

## Post-Hackathon Stretch Ideas (`Proposed` — Out of MVP Scope)
3D Three.js interactive diorama studio, user accounts/cloud save, PDF upload, MP4 video export, live web/news retrieval, citations, comprehension quizzes, offline LLMs, and Taglish pronunciation tuning.

---

> **Which open work package from this roadmap would you like to claim and explore?**
