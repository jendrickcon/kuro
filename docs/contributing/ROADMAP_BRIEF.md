# Kuro Project Roadmap Brief

**Production Deployment:** [https://kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app) · **Main SHA:** `6ecb8fb` (`WP-012.7` merged)

**Team Aliases:** **Lucky = Angel** · **JR = John Rae** · **Project Owner = Jendrick** *(two contributors + owner lead; no fourth contributor)*

Status legend: **Complete (`Verified`)** · **In Progress** · **Queued** · **Draft (Phase 1)** · **Owner confirmation required** · **Proposed (`Post-Hackathon`)**

## Completed Foundation & Core Engine (`WP-001`–`WP-012.7` — `Complete [Verified]`)
- **WP-001–WP-008.6 (`Complete [Verified]`):** Product pitch, locked MVP scope ([SPEC.md](../../SPEC.md)), UI/UX specs (`docs/wp-002/`), Zod contracts (`contracts/episode.schema.ts`), Next.js skeleton, `prototype/index.html`, creation flow, shared-desk player, onboarding docs, and Kuromate terminology.
- **WP-009–WP-012 (`Complete [Verified]`):** Gemini `gemini-3.8-flash` (+ `gemini-3.5-flash-lite`) script engine, Deepgram Aura-2 primary TTS + Gemini Flash-Lite fallback, Layer-1 Kuromate identities (`Maya=thalia`, `Leo=hermes`, `Sam=orion`), hybrid batch compilation (`NO AUDIO, NO ADVANCE`), `24 kHz` mono WAV stitching, scrubber, downloads, and zero-key `Sample Preview`.
- **WP-012.5 (`Complete [Verified]`):** 5-screen product workflow (`Home -> Create -> Preparation -> 9:16 Portrait Player -> Episodes`), 5 editorial shots with stable seats, 1–2 line synchronized subtitles, and procedural SVG Splash ident (`PR #10` merged `22098be`).
- **WP-012.6 (`Complete [Verified]`):** Mascot-led dark studio Home, dedicated dark Create console, `3+3+3` SVG mascot refinement (`KuroMascotIdent`), whole-hero pointer tracking, pure compiled-playback manifest module, and dark session media library (`PR #11` merged `532d77e`).
- **WP-012.7 (`Complete [Verified]`):** Asset-free procedural Three.js Home mascot (`KuroMascot3D`), reusable `webgl/` guardrails, permanent `KuroMascotIdent` SVG fallback, `3+3+3` outer-frame vents, Home bugfixes, narrow `SPEC.md` exception, and canonical docs sync (`PR #13` merged `6ecb8fb`).

## Active & Upcoming Hackathon Packages (`WP-012.8`–`WP-020`)

| WP | Scope | Owner & Status |
| --- | --- | --- |
| **WP-012.8** | **UI/UX Foundations, Structure, and Dark-Studio Skin:** Slice 1 refines **Your Kuro Episodes** (`EpisodePoster`, `?` tooltip, randomized 3-tag topics); Slice 2/2.5/2.5B refine **Create & Kuromate Studio** (`StudioPortraitStage`, `600×180` panoramic rooms, auto-directed preview, fullscreen modal); Slice 2.6 aligns **SVG Mascot Parity** (`KuroMascotIdent` <-> `KuroMascot3D`) and Home CTA layout; Slice 3 (Player/Preparation style integration) pending. | **Jendrick (Project Owner)** — **`In Progress` (`feat/wp-012-8-ui-ux-foundations-skin`, PR #14 Draft)** |
| **WP-013** | **Kuromate & Full Visual Redesign:** Built on top of approved `WP-012.5`/`WP-012.6`/`WP-012.7`: Maya, Leo, Sam character artwork, contextual-chart styling, dark sub-panel polish, responsive typography, and UI refinement. | **Lucky (Angel)** — **`Queued`** |
| **WP-014** | **Trusted-Source Experience:** Improve generation from **pasted study material** and clearly distinguish source-based explanations from open-topic generation *(honoring `SPEC.md`: no PDF upload, live web search, or claim citations)*. | **Owner confirmation required** |
| **WP-015** | **Interaction & Accessibility Polish:** Animation refinement, responsive behavior, reduced motion, keyboard navigation, loading transitions, and smaller UX details. | **Owner confirmation required** *(provisional: Lucky + owner integration)* |
| **WP-016** | **Reliability & Recovery:** Compiled playback-clock migration (`compiled-playback.ts`), API rate limiting, security headers, error pages (`404`/`500`), recovery UX, diagnostics, observability, and testing architecture. **PR #12 is Draft Phase 1 audit & prototype only (`0` `src/` runtime changes yet).** | **JR (John Rae)** — **`Draft` Phase 1 (`PR #12`, Phase 2 pending)** |
| **WP-017** | **Responsible AI Safeguards:** Privacy guidance, uncertainty handling, informational-use notices, and safe-generation boundaries. | **Owner confirmation required** *(provisional: JR)* |
| **WP-018** | **Demo & Backup Mode:** Polished pre-generated episodes that remain usable if script generation or hosted audio is unavailable. | **Owner confirmation required** *(provisional: Owner integration + team assets)* |
| **WP-019** | **Release-Candidate QA:** Feature freeze, end-to-end testing, desktop/mobile/accessibility checks, deployment validation, and final defect correction. | **Owner confirmation required** *(provisional: Owner + JR, team review)* |
| **WP-020** | **Hackathon Submission Package:** Final README, screenshots, architecture explanation, demo script/video, limitations, and submission materials. | **Owner confirmation required** *(provisional: Whole team, owner-led)* |

## Locked Execution Sequence
1. **`WP-012.7` Procedural Kuro Mascot Integration & Home Fixes** (`feat/wp-012-7-procedural-3d-mascot` — active PR under owner review).
2. **Queued Parallel / Sequential Integration (after `WP-012.7` merges):**
   - **Lucky (`WP-013`):** Kuromate artwork (Maya, Leo, Sam), broader visual system & contextual-chart styling.
   - **JR (`WP-016` Phase 2):** Compiled playback-clock isolation (`compiled-playback.ts`), security headers, error pages (`404`/`500`), recovery hardening, and testing.
3. **Sequential Finish:** `WP-014` -> `WP-015` -> `WP-017` -> `WP-018` -> `WP-019` -> `WP-020`.

## Post-Hackathon Stretch Ideas (`Proposed` — Not in MVP)
Optional bounded Three.js/WebGL studio spike (with CSS fallback), theme customization (*Contemporary Studio*, *Retro Broadcast*, *Noir*, *Student Study Session*, *Commute Lounge*), editable host names/personalities/accessories, document/URL ingestion, citations, comprehension quizzes, offline LLMs, and optional minimal Supabase persistence.

---

> **Would you like a brief explanation of Kuro’s roadmap, completed work packages, and the next package relevant to your role?**
