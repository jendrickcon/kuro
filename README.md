# Kuro

**More voices. Clearer ideas.**

Kuro (*Kuro: Adaptive Conversations for Better Understanding*) turns a topic, class reading, or pasted study material into an adaptive multi-host conversation for commuting college students, with distinct Kuromate voices, synchronized captions, semi-transparent contextual visuals, and downloadable audio, video, and transcripts.

## Hackathon & Live Production

- **Event:** [SLAY HACKS 2026](https://slayy-hacks.devpost.com/). **Deadline: December 26, 2026 (GMT+8)** — extended, confirmed by email. The official rules page remains the authority.
- **Live Production:** [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app)
- **Eligibility note:** Verify eligibility on the official Devpost rules page.

## Current Status

- **Verified `main`:** `e33dd40`. Merged: `WP-001`–`WP-012.8`, `WP-014` (PR #19), `WP-016` (PR #17), `WP-016.5` (PR #18).
- **Live today:** Gemini structured scripts with quality validation, Deepgram Aura-2 primary TTS with Gemini Flash-Lite fallback, locked Maya/Leo/Sam voices, hybrid batch compilation (`NO AUDIO, NO ADVANCE`), `24 kHz` WAV stitching, directed `9:16` Portrait Player, Create & Kuromate Studio (3 art styles, 5 backdrops, 5 cast styles), Home guide mascot (procedural 3D with SVG fallback), rate limiting, security headers, and branded error pages.
- **Saving and exporting:** `Save offline` stores the episode and audio in the browser (IndexedDB, up to 10 episodes) so it reappears on **Your Kuro Episodes** and replays with zero API calls, even after the browser is closed. `Download Video` (and audio and transcript in `⋯`) writes a standalone `.mp4` / `.wav` / `.txt` to your device.
- **Not yet:** launching a fully closed site from scratch in Airplane Mode (needs the service worker + manifest in `WP-016.7`). A tab that is already open keeps working offline.
- **Next (see [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md)):** `WP-013A/B/C` AI Studio visual port (5 art styles, Visual Monitor, plush mascot), `WP-014.5` PDF upload, `WP-016.6` episode lengths of ~1, ~2–3, and ~4–5 minutes, `WP-016.7` PWA, `WP-012.9` showcase, `WP-015` release.

## Core MVP

- Input 10–2,500 chars; choose **Casual**, **Serious**, or **Playful**; **Quick** (~1 min), **Detailed** (~2–3 min), or **Deep**; **2** or **3** Kuromates (`hosts[]`); optional spoken names; Kuromate Studio presentation styles.
- **Hybrid batch audio:** Quick compiles fully before Play; longer episodes compile in rolling batches. **Sample Preview** works with zero keys.

See [SPEC.md](./SPEC.md) for the locked specification, contract, exclusions, and approved exceptions.

## Tech Stack

- **App:** Next.js (App Router), React, TypeScript, Tailwind CSS, Zod, `lucide-react`, procedural Three.js (Home mascot), `mediabunny` (MP4 export), browser IndexedDB
- **AI & Audio:** Gemini scripts, Deepgram Aura-2 primary TTS, Gemini TTS fallback, in-browser WAV stitching and loudness envelopes
- **Hosting & Workflow:** Vercel, GitHub

## Local Setup

Prerequisites: Node.js 24+ and npm. Sample Preview and the deterministic tests need no keys. Live generation needs `GEMINI_API_KEY` and `DEEPGRAM_API_KEY` in `.env.local` (server-side only; never `NEXT_PUBLIC_*`; see `.env.example`).

```bash
npm ci
npm run dev
npm run typecheck && npm run lint
npm run test:schema && npm run test:experience && npm run test:wp-014
npm run build
```

`package.json` lists every `test:*` script. Skip live-quota `test:generation` and `test:tts` unless you are testing a provider change.

## Contributing

Kuro is led by **Jendrick** (Project Owner: scope and merge authority) with one collaborator and AI agents (Antigravity as lead implementation agent, Claude for audits, design review, and docs). Contribution is open to both of us through pull requests only: one branch per package, no direct commits to `main`, and no force-pushes. See [AGENTS.md](./AGENTS.md) and [CONTRIBUTING.md](./CONTRIBUTING.md) for the version-control rules and handoff standards.

## Notice

Kuro is a provisional product name used for the hackathon prototype and may change following formal brand and trademark clearance.
