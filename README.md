# Kuro

**More voices. Clearer ideas.**

Kuro (*Kuro: Adaptive Conversations for Better Understanding*) turns a topic, study notes, or an uploaded PDF/DOCX reading into an adaptive `9:16` multi-host video podcast for commuting college students, with distinct Kuromate voices, lip-synced animated hosts, contextual broadcast visuals, offline PWA replay, and downloadable audio, video, and transcripts.

[![Watch the 3:00 Kuro Demo on YouTube](https://i.ytimg.com/vi/3PiPljCNHw4/maxresdefault.jpg)](https://youtu.be/3PiPljCNHw4)

> **? [Watch the 3:00 Demo Video on YouTube](https://youtu.be/3PiPljCNHw4)** � **Live App:** [meetkuro.vercel.app](https://meetkuro.vercel.app)

## Hackathon & Live Production

- **Event:** [SLAY HACKS 2026](https://slayy-hacks.devpost.com/) — **Deadline:** December 25, 2026 EST (**December 26, 2026 GMT+8**). Official Devpost rules remain authoritative.
- **Live Production:** [meetkuro.vercel.app](https://meetkuro.vercel.app) � **Demo Video:** [Watch 3:00 Demo (YouTube)](https://youtu.be/3PiPljCNHw4)

## Final Shipped Status (`WP-001`–`WP-016.7` + `WP-012.9` + `WP-015`)

- **AI Script, Document & Resilience Pipeline:** Gemini `gemini-3.8-flash` (+ bounded `gemini-3.5-flash-lite` fallback) with optional zero-dependency server-side Groq emergency failover (`openai/gpt-oss-120b` on dual Gemini `503`/`429`/timeout), strict Zod schema, anti-delusion & host-personality validator with bounded repair, randomized delimiter-safe prompts, `3/day` early-preview guard, and in-memory **PDF/DOCX upload** (`unpdf`, `mammoth`, `<= 4 MB`, `<= 30 pages`, `Cache-Control: no-store`) with 2–3 part Deep Dive series.
- **Broadcast Studio, Plush Mascot & Flagship Showcase:** `6` Art Styles (*Editorial Vector*, *Risograph*, *Paper Cutout*, *Pixel Art*, *Claymation*, *Sketchbook*), `6` Cast Styles (*Classic*, *Scholar*, *Noir*, *Pets*, *Robot*, *Astro*), `4` Panoramic Backdrops, translucent `36`-symbol Visual Monitor, 9-viseme WAV RMS lip-sync, procedural Plush 3D Kuro + 2.5D SVG fallback + Panoramic Loading Studio breakout, `9:16` Portrait Player, and built-in **`Meet Kuro`** (`2:09` locked MP4) Sample Preview.
- **Voices, Offline PWA & Exports:** Deepgram Aura-2 primary TTS (+ bounded Gemini Flash-Lite fallback), `24 kHz` mono WAV stitching (`NO AUDIO, NO ADVANCE`), `15`-episode IndexedDB offline storage, cold Airplane-Mode PWA shell (`public/sw.js`), and browser-native WebCodecs + `mediabunny` seekable `9:16` MP4, `.wav`, and `.txt` exports.
- **Release Evaluation & QA (`WP-015`):** See [EVALUATION.md](./docs/wp-015/EVALUATION.md) (5-case live Gemini/Groq/Deepgram benchmark + 8-vector prompt-injection matrix) and [QA_REPORT.md](./docs/wp-015/QA_REPORT.md) (full regression + headless Chromium desktop/mobile QA).

## Core MVP

- Enter `10–2,500` chars or upload a PDF/DOCX (`<= 4 MB`, `<= 30 pages`); choose **Casual**, **Serious**, or **Playful**; **Quick** (~1 min), **Balanced** (~3 min), or **Deep Dive** (~5 min, 22–26 turns); **2** or **3** Kuromates (`hosts[]`); optional custom spoken names; and Kuro Studio presets.
- **Hybrid batch audio:** Quick compiles before Play; longer episodes compile in rolling batches; multi-part document series defer Parts 2–3 TTS until opened. **`Meet Kuro` Sample Preview** plays with zero API keys. See [SPEC.md](./SPEC.md) for the locked spec and exclusions.

## Tech Stack

- **App:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Zod, `lucide-react`, procedural Three.js (`three`), `mediabunny`, `unpdf`, `mammoth`, IndexedDB + PWA service worker (`10` runtime / `9` dev dependencies)
- **AI & Audio:** Gemini structured script generation (+ optional zero-dep Groq emergency failover), Deepgram Aura-2 primary TTS (+ Gemini TTS fallback), in-browser `24 kHz` WAV stitching & PCM RMS envelopes
- **Hosting & Workflow:** Vercel, GitHub

## Local Setup & Verification Suites

Prerequisites: Node.js 24+ and npm. Sample Preview and all `npm run test:*` suites run deterministically with **zero API keys / zero quota**. Live generation needs server-side `GEMINI_API_KEY` and `DEEPGRAM_API_KEY` (plus optional `GROQ_API_KEY`) in `.env.local` (never `NEXT_PUBLIC_*`; see `.env.example`).

```bash
npm ci && npm run dev
npm run typecheck && npm run lint && npm run build
```

| Scope / WP | Deterministic Test Commands (Zero API Keys / Zero Quota) |
| --- | --- |
| Contracts, AI, TTS & Audio (`WP-001`–`WP-012.6`) | `test:schema`, `test:generation`, `test:tts`, `test:wav`, `test:audio-queue`, `test:experience`, `test:wp-012-6`, `test:compiled-playback` |
| Mascot, Hero & Studio UI (`WP-012.7`–`WP-012.8`) | `test:mascot-home`, `test:hero-interaction`, `test:wp-012-7`, `test:wp-012-8`, `test:wp-012-8:episodes`, `test:wp-012-8:create-studio`, `test:wp-012-8:mascot-parity`, `test:wp-012-8:slice3` |
| Hardening, Offline, Video & Visuals (`WP-013`–`WP-016.7`) | `test:wp-014`, `test:wp-016`, `test:wp-016-5:offline`, `test:wp-016-5:video`, `test:wp-013a`, `test:wp-013b`, `test:wp-013c` |
| Flagship Showcase & Final Release (`WP-012.9` / `WP-015`) | `test:wp-012-9`, `test:wp-015` (Groq failover + 8 prompt-injection checks + hygiene) |

Run any suite via `npm run <script>` (plus `node scripts/test-wp-014-5.mjs` and `node scripts/test-wp-016-7.mjs`).

## Collaboration & Docs

- [SPEC.md](./SPEC.md) — Locked specification, contract, and approved narrow exceptions
- [AGENTS.md](./AGENTS.md) & [CONTRIBUTING.md](./CONTRIBUTING.md) — Team rules, PR workflow, and stop conditions
- [EVALUATION.md](./docs/wp-015/EVALUATION.md) & [QA_REPORT.md](./docs/wp-015/QA_REPORT.md) — Final live AI scorecard and release QA report
