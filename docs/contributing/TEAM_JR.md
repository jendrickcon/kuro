# Contributor Guide — Team Member JR (Contracts, Backend, AI & Testing)

## Primary Lane & Tooling
- **Owner:** Team Member **JR** (`John Rae`)
- **Primary AI Workflow:** Codex (`Astra` technical spike -> `Sol` backend/API implementation -> `Terra` tests & verification utilities), adaptable to any compatible coding agent.
- **Owns:** `contracts/episode.schema.ts`, Zod schemas & validation helpers, `fixtures/`, Gemini prompt construction, structured output enforcement, segmented TTS integration, audio format inspection & stitching, API routes (`src/app/api/`), error handling, reliability, security, and automated/manual test matrices.
- **Boundary:** Must not build a competing frontend or overwrite UI components outside your claimed package unless coordinated cleanly.

## Self-Serve Creative Freedom
JR does **not** need to wait for Project Owner assignment to begin. Pick any `OPEN TO CLAIM` backend/reliability package in [ROADMAP_BRIEF.md](./ROADMAP_BRIEF.md) (such as **`WP-016`** Phase 2 rebased onto `5eff41c`+, **`WP-014`** Playful Tone & Custom Names in Scripts, or **`WP-017`** Safeguards), claim it in the shared Control Center doc or via an early Draft PR, and build freely on your own branch from latest `main`.

## Testing-First Completion Requirement
> **Implementation is not complete until the relevant test matrix passes or blocked/skipped tests are explicitly documented.**

For Gemini or segmented TTS work, JR’s AI **must never** mark a task finished simply because TypeScript compiles or routes lint cleanly. Use deterministic mocked/unit tests by default (skipping live-quota `test:generation` / `test:tts` unless intentionally validating one controlled live change) and mark skipped or blocked checks honestly.

## Required Verification Evidence Checklist
Every JR work package should record exact command outputs for applicable checks:
- Strict TypeScript check (`npm run typecheck`) and `npm run lint`
- Schema & pipeline deterministic suites: `npm run test:schema`, `npm run test:wav`, `npm run test:audio-queue`, `npm run test:compiled-playback`, `npm run test:experience`, and `npm run test:wp-012-8:slice3`
- Unit / API integration matrix (empty, `<10` chars, `10` chars, `2,500` chars, `>2,500` chars, invalid JSON, invalid `hostCount`)
- Failure & edge paths: rate limits (`429`), upstream timeouts, malformed model output, `TTS_PARTIAL_FAILURE`, `AUDIO_STITCH_FAILED`
- Voice identity stability: preserve canonical server-locked Maya/Leo/Sam identities (`kuromate_maya_v1` / `kuromate_leo_v1` / `kuromate_sam_v1`) and verify audio container/headers before any combined download claim
- Server-only secret verification: keep `GEMINI_API_KEY` and `DEEPGRAM_API_KEY` out of client bundles, zero `NEXT_PUBLIC_*` credential exposure
- Production build (`npm run build`) and reproducible check commands

## PR & Handoff Workflow
1. Branch from up-to-date `main` (`git fetch origin --prune`) using one dedicated branch per claimed package.
2. Commit and push cleanly; preserve existing passing tests and mock fallbacks.
3. Produce one consolidated handoff (`AGENTS.md` Section 5) listing `[Verified]` vs `[Skipped/Blocked]` evidence honestly.
4. Open a PR targeting `main` using `.github/pull_request_template.md`, **leave the PR OPEN**, report the PR number and URL, and stop for Project Owner review.

## Stop Conditions
Stop and ask the Project Owner before changing `contracts/episode.schema.ts` breaking fields/limits, adding a database, adding a second AI provider, changing API costs materially, committing real `.env` files, writing competing UI routes, or merging/closing any PR.
