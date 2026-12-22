# Kuro

**More voices. Clearer ideas.**

Kuro (*Kuro: Adaptive Conversations for Better Understanding*) turns a topic, study notes, or an uploaded PDF/DOCX reading into an adaptive `9:16` multi-host video podcast for commuting college students, with distinct Kuromate voices, lip-synced animated hosts, contextual broadcast visuals, offline PWA replay, and downloadable audio, video, and transcripts.

## Hackathon & Live Production

- **Event:** [SLAY HACKS 2026](https://slayy-hacks.devpost.com/) � **Deadline:** December 25, 2026 EST (**December 26, 2026 GMT+8**). Official Devpost rules remain authoritative.
- **Live Production:** [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app)

## Current Status

- **Verified `main` (`a1c1ab7`):** Merged `WP-001`�`WP-012.8`, `WP-016` (PR #17), `WP-016.5` (PR #18), `WP-014` (PR #19), Phase 0 Docs (PR #20), `WP-013A` (PR #21), `WP-013B` (PR #22), `WP-016.7` (PR #23), `WP-016.6` (PR #24), `WP-014.5` (PR #25), and README sync (PR #28).
  - **AI Script & Document Pipeline:** Gemini `gemini-3.8-flash` (+ `gemini-3.5-flash-lite` fallback), strict Zod schema, anti-delusion & host-personality validator with 10,000-char repair, delimiter-safe prompts, and in-memory **PDF/DOCX upload** (`unpdf`, `mammoth`, `<= 4 MB`, `<= 30 pages`, `Cache-Control: no-store`) with automatic 2�3 part Deep Dive series and deferred lazy TTS.
  - **Broadcast Studio & Stage:** `6` Art Styles (*Editorial Vector*, *Risograph*, *Paper Cutout*, *Pixel Art*, *Claymation*, *Sketchbook*), `5` Cast Styles on `main` (`6` in PR #26), `4` Panoramic Backdrops (*Classic Studio*, *Classroom*, *Forest*, *Observatory*), `36`-symbol Visual Monitor (*Process*, *Comparison*, *Timeline*, *Fact Card*), 20ms WAV RMS lip-sync, and `9:16` Portrait Player (`-10s / Play / +10s`).
  - **Voices, Offline PWA & Exports:** Deepgram Aura-2 primary TTS (+ Gemini fallback), `24 kHz` mono WAV stitching (`NO AUDIO, NO ADVANCE`), `15`-episode IndexedDB storage, production PWA service worker (`public/sw.js`) for cold Airplane-Mode launch, and browser-native WebCodecs + `mediabunny` seekable `9:16` MP4, `.wav`, and `.txt` exports.
- **Open PRs & Upcoming Release (see [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md)):**
  - **PR #26 (`WP-013C`, `feat/wp-013c-plush-mascot-loading` @ `c5cd970`):** Plush 3D Kuro + living 2.5D SVG fallback, Panoramic Loading Studio with free-roam breakout, 6 Cast Styles (*Classic*, *Scholar*, *Noir*, *Pets*, *Robot*, *Astro*), 9-viseme live-SVG-to-MP4 parity, translucent per-Art-Style Visual Monitors, device-aware PWA Install modal, `3/day` early-Kuro rate guard, stacked in-place 3-Part Series cards, and unified mobile/desktop poster cards.
  - **PR #27 (`WP-012.9`, `feat/wp-012-9-showcase-preview` @ `76480b5`):** Flagship **"Meet Kuro"** interactive showcase & outage fallback (scheduled for full-body 10-scene upgrade after PR #26 merges).
  - **Next (`WP-015`, Dec 22�25):** Final release QA, live AI + prompt-injection evaluation scorecard, physical Airplane-Mode test, demo video, and Devpost submission.

## Core MVP

- Enter `10�2,500` chars or upload a PDF/DOCX (`<= 4 MB`, `<= 30 pages`); choose **Casual**, **Serious**, or **Playful**; **Quick** (~1 min), **Balanced** (~3 min), or **Deep Dive** (~5 min, 22�26 turns); **2** or **3** Kuromates (`hosts[]`); optional custom spoken names; and Kuro Studio presets.
- **Hybrid batch audio:** Quick compiles before Play; longer episodes compile in rolling batches; multi-part document series defer Parts 2�3 TTS until opened. **Sample Preview** works with zero API keys. See [SPEC.md](./SPEC.md) for the locked spec and exclusions.

## Tech Stack

- **App:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Zod, `lucide-react`, procedural Three.js (`three`), `mediabunny`, `unpdf`, `mammoth`, IndexedDB + PWA service worker (`10` runtime / `9` dev dependencies)
- **AI & Audio:** Gemini structured script generation, Deepgram Aura-2 primary TTS, Gemini TTS fallback, in-browser `24 kHz` WAV stitching & PCM RMS envelopes
- **Hosting & Workflow:** Vercel, GitHub

## Local Setup & Verification Suites

Prerequisites: Node.js 24+ and npm. Sample Preview and all deterministic suites need **no API keys**. Live generation needs server-side `GEMINI_API_KEY` and `DEEPGRAM_API_KEY` in `.env.local` (never `NEXT_PUBLIC_*`; see `.env.example`).

```bash
npm ci && npm run dev
npm run typecheck && npm run lint && npm run build
```

| Scope / WP | Deterministic Test Commands (Zero API Keys / Zero Quota) |
| --- | --- |
| Contracts, Audio & Core UI (`WP-001`�`WP-012.6`) | `test:schema`, `test:wav`, `test:audio-queue`, `test:experience`, `test:wp-012-6`, `test:compiled-playback` |
| Mascot, Hero & Studio UI (`WP-012.7`�`WP-012.8`) | `test:mascot-home`, `test:hero-interaction`, `test:wp-012-7`, `test:wp-012-8`, `test:wp-012-8:episodes`, `test:wp-012-8:create-studio`, `test:wp-012-8:mascot-parity`, `test:wp-012-8:slice3` |
| Offline, Video, Reliability & Visual Overhaul (`WP-013`�`WP-016.7`) | `test:wp-014`, `test:wp-016`, `test:wp-016-5:offline`, `test:wp-016-5:video`, `test:wp-013a`, `test:wp-013b` |
| Open PR Suites (`PR #26` / `PR #27`) | `test:wp-013c` (PR #26 � 28 checks), `test:wp-012-9` (PR #27) |
| Live-Quota Only (skip in routine PR checks) | `test:generation` (Gemini API), `test:tts` (Deepgram / Gemini TTS) |

Run any suite via `npm run <script>`.

## Collaboration & Docs

- [SPEC.md](./SPEC.md) � Locked specification, contract, and exclusions
- [AGENTS.md](./AGENTS.md) � Team lanes, PR rules, and stop conditions
- [CONTRIBUTING.md](./CONTRIBUTING.md) & [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md) � Onboarding and active roadmap
