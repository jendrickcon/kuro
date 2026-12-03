# Kuro

**More voices. Clearer ideas.**

Kuro (*Kuro: Adaptive Conversations for Better Understanding*) transforms a topic, class reading, or pasted study material into an adaptive multi-host conversation built for commuting college students, with distinct Kuromate voices, synchronized captions, semi-transparent contextual visuals, and downloadable audio and transcripts.

## Hackathon & Live Production

- **Event:** [SLAY HACKS 2026](https://slayy-hacks.devpost.com/) (Internal cutoff: Dec 7, 2026 Manila; official: Dec 7, 5:00 PM EST).
- **Live Production:** [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app)
- **Eligibility note:** Each team member must independently verify eligibility on the official Devpost rules page.

## Current Status & Open Self-Serve Roadmap

- **Completed (`WP-001`–`WP-012.8`):** Verified live on `main` (`5eff41c`, PR #14 merged): Gemini structured scripts (`WP-009`), Deepgram Aura-2 primary TTS + Gemini Flash-Lite fallback (`WP-010`–`WP-011.5`), locked canonical Maya/Leo/Sam voices, hybrid batch compilation (`NO AUDIO, NO ADVANCE`), in-browser `.wav` stitching, procedural 3D/SVG Home guide mascot (`WP-012.7`), and the full dark-studio UI/UX system — **Your Kuro Episodes**, **Create & Kuromate Studio** (`9:16` panoramic multi-cam preview), animated **Studio Warm-Up**, and voice-reactive directed **Portrait Player** (`WP-012.8`).
- **Open Self-Serve Packages (`WP-012.9`, `WP-013`, `WP-014`, `WP-016`, `WP-015`):** Contributors have full creative freedom to claim any open package directly from [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md) without waiting for assignment, work on a dedicated branch, and open a PR for owner review (`PR #12` Draft open for `WP-016` Phase 1).

## Core MVP

- Input 10–2,500 chars; choose **Casual** or **Serious**, **Quick** (8–10 turns) or **Detailed** (12–15 turns), **2** or **3** Kuromates (`hosts[]`), plus **Kuromate Studio** presentation styles (3 art styles, 5 backdrops, 5 cast presets, optional session names).
- **Hybrid batch audio (`NO AUDIO, NO ADVANCE`):** Quick compiles 100% before Play; Detailed compiles Batch 1 (4 turns) before Play and rolls 4-turn batches in background. Built-in **Sample Preview** works with zero keys (`0` TTS calls).

See [SPEC.md](./SPEC.md) for the locked specification, contract, and exclusions.

## Tech Stack

- **App:** Next.js (App Router), React, TypeScript, Tailwind CSS, Zod, procedural Three.js (`Home` guide mascot with SVG fallback)
- **AI & Audio:** Gemini `gemini-3.8-flash` (`v1`, fallback `gemini-3.5-flash-lite`) scripts + Deepgram Aura-2 primary TTS & Gemini `gemini-3.8-flash-lite-tts` (`v1beta`) fallback; in-browser `24 kHz` mono WAV stitching + PCM loudness envelopes
- **Hosting & Workflow:** Vercel, GitHub

## Local Setup

Prerequisites: Node.js 24+ and npm. Zero keys are needed for `Sample Preview` or deterministic tests (`GEMINI_API_KEY`, `DEEPGRAM_API_KEY`, `KURO_TTS_PROVIDER`, `GEMINI_TEXT_MODEL`, `GEMINI_TTS_MODEL`, and `GEMINI_TTS_FALLBACK_MODEL` in `.env.example` stay server-side only; never `NEXT_PUBLIC_*`).

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run test:schema
npm run test:wav
npm run test:audio-queue
npm run build
npm run start
```

## Team Lanes

| Member | Primary Tooling | Ownership |
| --- | --- | --- |
| Project Owner (`Jendrick`) | Antigravity (`Neon` lead) | Scope, architecture, UI/UX foundations, deploy, PR review, sole `main` merge authority |
| Lucky (`Angel`) | Claude Code (`Opus` -> `Sonnet` / `Fable`) | UI/UX research, visual system, `WP-013` Kuromates & semi-transparent visuals, responsive/a11y polish, demo assets |
| JR (`John Rae`) | Codex (`Astra` -> `Sol` / `Terra`) | Contracts, schemas, Gemini/TTS pipeline, WAV stitching, `WP-016` reliability/recovery & tests |

See [AGENTS.md](./AGENTS.md) and [CONTRIBUTING.md](./CONTRIBUTING.md) for self-serve branch rules, onboarding, and handoff standards.

## Notice

Kuro is a provisional product name used for the hackathon prototype and may change following formal brand and trademark clearance.
