# Contributing to Kuro

**Kuro** (*More voices. Clearer ideas.*) transforms a difficult college topic, class reading, or pasted study material into an engaging multi-host conversation with dynamic `hosts[]` (`2` or `3`), synchronized captions, semi-transparent contextual visuals, and accessible controls.

> Kuro’s conversational hosts are called Kuromates. “Kuromate” is singular and “Kuromates” is plural. Kuro’s non-speaking studio-guide mascot on Home/Splash is separate and is never called a Kuromate.

## Current Milestone Status

- **Completed on `main` (`Verified` — `5eff41c`, PR #14 merged):** `WP-001`–`WP-012.8` live at [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app) (Next.js App Router, Gemini script generation, Deepgram Aura-2 primary TTS + Gemini Flash-Lite fallback, server-locked Maya/Leo/Sam identities, hybrid batch compilation with `NO AUDIO, NO ADVANCE`, in-browser `.wav` & `.txt` downloads, zero-key `Sample Preview`, procedural 3D/SVG Home guide mascot, **Your Kuro Episodes**, **Create & Kuromate Studio** with `9:16` panoramic multi-cam preview, animated **Studio Warm-Up**, and voice-reactive directed **Portrait Player**).
- **Open Self-Serve Packages (`WP-012.9`, `WP-013`, `WP-014`, `WP-016`, `WP-015`):** Teammates do **not** need to wait for Project Owner assignment to begin. Pick any `OPEN TO CLAIM` package in [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md) or the shared Google Doc Control Center, claim it (or open an early Draft PR), build freely on your own branch, and open a PR for owner review. (`PR #12` Draft Phase 1 is open for `WP-016`.)

## Required First Instructions for Contributor AIs

> Before proposing or editing code, audit the repository and read `README.md`, `SPEC.md`, `AGENTS.md`, and `CONTRIBUTING.md`.

Next, identify who you are working with and **wait for their answer before modifying anything**:

> Which Kuro contributor are you: Team Member Lucky (Angel) or Team Member JR (John Rae)?

*(Contributors may also answer **"I am the project owner (Jendrick)."** Note: Angel = Lucky and John Rae = JR; there is no fourth contributor.)*

Read [AI Onboarding Instructions](./docs/contributing/AI_ONBOARDING.md) for the exact step-by-step AI greeting, audit, setup, and self-serve package flow.

## Dependency & Windows Setup

Kuro is a **Node.js + npm** Next.js/TypeScript project (`engines.node: "24.x"` in [package.json](./package.json)).

- **Dependency files:** [package.json](./package.json) and [package-lock.json](./package-lock.json) (`npm ci` installs exact locked versions; do **not** create `requirements.txt`).
- **Full setup steps:** See [Windows Setup Guide](./docs/contributing/SETUP_WINDOWS.md).

## Team Lanes & Contributor Guides

- [AI_ONBOARDING.md](./docs/contributing/AI_ONBOARDING.md) — Starter prompt and 6-step onboarding contract for Claude Code, Codex, and compatible AIs.
- [TEAM_LUCKY.md](./docs/contributing/TEAM_LUCKY.md) — Lucky’s (`Angel`) UI/UX, Kuromate character art, semi-transparent visuals, typography, accessibility, and responsive lane (Claude Code).
- [TEAM_JR.md](./docs/contributing/TEAM_JR.md) — JR’s (`John Rae`) schema, backend, Gemini/TTS pipeline, security, reliability, and testing-first lane (Codex).
- [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md) — Open self-serve work packages (`WP-012.9`–`WP-020`), completed milestones, and stretch ideas.
- [SETUP_WINDOWS.md](./docs/contributing/SETUP_WINDOWS.md) — Beginner-friendly Windows clone, `npm ci`, verification, and troubleshooting guide.

## Self-Serve Branch, PR & Verification Rules

- **Claim first to avoid overlap:** Put your name next to the package in the shared Control Center doc or open an early Draft PR so two people do not build the exact same package simultaneously.
- **Always branch from up-to-date `main`:** Use one dedicated branch per work package (never commit or push directly to `main`).
- **Verify locally without wasting live API quota:** Run `npm run typecheck`, `npm run lint`, deterministic test suites (`npm run test:schema`, `npm run test:wav`, `npm run test:audio-queue`, `npm run test:experience`, `npm run test:wp-012-6`, `npm run test:wp-012-7`, `npm run test:wp-012-8`, `npm run test:wp-012-8:create-studio`, `npm run test:wp-012-8:mascot-parity`, `npm run test:wp-012-8:slice3`), and `npm run build`. Skip live-quota `test:generation` / `test:tts` unless intentionally testing a single provider change.
- **Leave PRs OPEN for owner merge:** Open one PR targeting `main` using `.github/pull_request_template.md`, **leave the PR OPEN**, report the PR number and URL, and stop for Project Owner review. Only the Project Owner merges or closes PRs.

## Creative Freedom Rule

> Contributors and their AI tools have **full creative freedom** to pick any open work package and design original implementation details, visual polish, and technical improvements in their own time — provided they respect Kuro’s core identity, contracts, accessibility expectations, verification gates, and protected boundaries.

Creative freedom **never** permits changing Kuro’s name or tagline, adding `SPEC.md` excluded features, breaking `hosts[]`, altering `contracts/episode.schema.ts` without approval, exposing secrets (`NEXT_PUBLIC_*`), copying third-party characters/assets, committing directly to `main`, skipping verification, or merging PRs without Project Owner authorization.

## Protected Files

Protect `README.md`, `SPEC.md`, `AGENTS.md`, `contracts/`, `fixtures/`, and accepted WP handoffs unless your claimed package explicitly covers them.
