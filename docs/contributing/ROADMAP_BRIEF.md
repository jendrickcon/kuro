# Kuro Project Roadmap Brief (Compressed 4-Day Self-Serve Board)

**Production Deployment:** [https://kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app) · **Verified `main` SHA:** `5eff41c` (`WP-012.8` / PR #14 merged)

**Team Aliases:** **Lucky = Angel** · **JR = John Rae** · **Project Owner = Jendrick** *(two contributors + owner lead; no fourth contributor)*

**Self-Serve Freedom Rule:** Teammates do **not** need to wait for Project Owner assignment to start an open package. Pick any `OPEN TO CLAIM` package below, claim it (in the shared Google Doc Control Center or via an early Draft PR), build freely on your own branch from latest `main`, verify locally, and open a PR leaving merging to Jendrick.

**4-Day Consolidation Note:** To finish cleanly before **Dec 7, 2026 (Manila)** without unnecessary PR overhead, old **`WP-018`** is absorbed into **`WP-012.9`**, and old **`WP-017`**, **`WP-019`**, and **`WP-020`** are absorbed into **`WP-015`**.

## Completed Foundation & Directed Studio (`WP-001`–`WP-012.8` — `Complete [Verified]`)
- **WP-001–WP-008.6 (`Complete [Verified]`):** Product pitch, locked MVP scope ([SPEC.md](../../SPEC.md)), UI/UX specs (`docs/wp-002/`), Zod contracts (`contracts/episode.schema.ts`), Next.js skeleton, creation flow, shared-desk player, onboarding docs, and Kuromate terminology.
- **WP-009–WP-012 (`Complete [Verified]`):** Gemini `gemini-3.8-flash` (+ `gemini-3.5-flash-lite`) script engine, Deepgram Aura-2 primary TTS + Gemini Flash-Lite fallback, Layer-1 Kuromate identities (`Maya=thalia`, `Leo=hermes`, `Sam=orion`), hybrid batch compilation (`NO AUDIO, NO ADVANCE`), `24 kHz` mono WAV stitching, scrubber, downloads, and zero-key `Sample Preview`.
- **WP-012.5–WP-012.7 (`Complete [Verified]`):** 5-screen product workflow, 5 editorial shots, 1–2 line synchronized subtitles, procedural SVG Splash ident, dark studio Home, compiled playback manifest, and procedural Three.js Home mascot (`KuroMascot3D`) with permanent SVG fallback (`PR #10`, `#11`, `#13`).
- **WP-012.8 (`Complete [Verified]`):** Full dark-studio UI/UX foundations across all 5 screens (`PR #14` merged `5eff41c`): **Your Kuro Episodes** library, **Create & Kuromate Studio** (`3` art styles, `5` panoramic `600×180` backdrops, `5` cast styles, optional session names, fullscreen `9:16` preview modal, auto-directed preview), 3D ↔ SVG mascot fit/soundwave-smile parity + zero-scroll Home with cursor-dwell soundwave ripples, animated **Studio Warm-Up** (`#prepare` with off-screen host arrival), directed multi-cam **Portrait Player** (`solo` / `stacked-wide` / `split-vertical`) with semi-transparent frosted HUD visuals, WAV PCM audio-reactive motion (`audio-envelope.ts`), flush desktop transcript rail, custom scrollbars, and server-locked Maya/Leo/Sam voice mapping.

## Open Self-Serve Hackathon Packages (Final 5 Tracks)

| WP | Final Consolidated Scope | Suggested Branch | Status |
| --- | --- | --- | --- |
| **WP-012.9** | **Flagship Showcase + Outage Backup (absorbs old `WP-018`):** One polished, pre-generated **Student Commute -> Meet Kuro** showcase episode serving as both an instant judge demo and zero-API outage backup with semi-transparent visuals and expressive movement (clearly labeled as Featured Sample). | `feat/wp-012-9-showcase-preview` | **`OPEN TO CLAIM`** |
| **WP-013** | **Final Kuromates & Contextual Visual Polish:** Upgrade geometric silhouettes (`Maya`, `Leo`, `Sam`) into expressive illustrated characters across all 5 cast styles and 3 art styles wired into `--kuro-audio-energy`, plus richer semi-transparent contextual visual charts. | `design/wp-013-kuromate-visual-redesign` | **`OPEN TO CLAIM`** *(ideal for Lucky / Angel)* |
| **WP-014** | **Script Quality, Playful Tone, Custom Spoken Names & Source Grounding:** Add `"playful"` tone in Zod schema/UI/prompts, flow custom display names into generated dialogue, strengthen source grounding, turn balance, repetition prevention, role consistency, `visualCue` validation, and weak-output repair/rejection. | `feat/wp-014-script-quality-tone-names` | **`OPEN TO CLAIM`** |
| **WP-016** | **Technical Reliability, Playback Clock, Security & Recovery:** Rebase Draft PR #12 onto `5eff41c`+; isolate playback clock (`compiled-playback.ts`), add API rate limiting, route deadlines, security headers (`next.config.ts`), `404`/`500`/global error pages, provider recovery, observability, and `NO AUDIO, NO ADVANCE` verification. | `feat/wp-016-reliability-hardening` | **`Draft` Phase 1 (`PR #12` — JR / John Rae)** |
| **WP-015** | **Release & Submission Package (absorbs old `WP-017`, `WP-019`, `WP-020`):** Accessibility & responsive audit, Privacy & Responsible-AI messaging, feature-freeze regression QA, signed-out production smoke testing, demo video, screenshots, README & Devpost copy, and submission checklist. | `release/wp-015-qa-submission` | **`OPEN TO CLAIM`** *(team — Day 3–4)* |

## Streamlined 4-Day Execution Order (Dec 3 – Dec 7)
1. **Day 1:** `WP-012.8` merged (`5eff41c` — done) · Angel starts `WP-013` · JR continues `WP-016`.
2. **Day 2:** Implement `WP-012.9` showcase/backup · Implement highest-value `WP-014` items (`playful` tone, custom spoken names, output validation).
3. **Day 3:** Merge verified `WP-013`, `WP-014`, and `WP-016` · Start `WP-015` release QA · Freeze feature additions by end of Day 3.
4. **Day 4:** Signed-out production smoke tests · Demo video & screenshots · README & Devpost copy · Submission review (emergency fixes only).

```text
WP-012.8 (MERGED) ──┬── WP-013 (Kuromates & Visuals)
                    ├── WP-016 (Reliability & Clock)
                    └── WP-012.9 (Showcase + Backup)
                            ↓
                         WP-014 (Script Quality, Playful & Names)
                            ↓
                         WP-015 (Release QA, Responsible-AI & Submission)
```

## Post-Hackathon Stretch Ideas (`Proposed` — Out of MVP Scope)
3D Three.js interactive diorama studio, user accounts/cloud save, PDF upload, MP4 video export, live web/news retrieval, citations, comprehension quizzes, offline LLMs, and Taglish pronunciation tuning.

---

> **Which open work package from this compressed roadmap would you like to claim and explore?**
