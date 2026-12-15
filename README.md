# Kuro

**More voices. Clearer ideas.**

Kuro (*Kuro: Adaptive Conversations for Better Understanding*) turns a topic, lecture notes, or an uploaded PDF/DOCX reading into an adaptive multi-host study podcast for commuting college students, complete with distinct Kuromate voices, synchronized captions, contextual broadcast visuals, offline PWA replay, and downloadable audio, video, and transcripts.

## Hackathon & Live Production

- **Event:** [SLAY HACKS 2026](https://slayy-hacks.devpost.com/) — **Deadline: December 26, 2026 (GMT+8)** (Feature Freeze: December 19, 2026). The official Devpost rules page remains authoritative.
- **Live Production:** [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app)

## Current Status

- **Verified `main` (`63b55b0`):** Merged `WP-001`–`WP-012.8`, `WP-016` (PR #17), `WP-016.5` (PR #18), `WP-014` (PR #19), Phase 0 Docs (PR #20), `WP-013A` (PR #21), `WP-013B` (PR #22), `WP-016.7` (PR #23), `WP-016.6` (PR #24), and `WP-014.5` (PR #25).
- **Live on `main` today:**
  - **Multi-Host Script & Document Engine:** Gemini `gemini-3.8-flash` (+ `gemini-3.5-flash-lite` fallback), strict Zod schema, anti-delusion & host-personality quality validator with 10,000-char repair, delimiter-safe prompts, plus server-side in-memory **PDF & DOCX upload** (`unpdf`, `mammoth`, `<= 4 MB`, `<= 30 pages`, `Cache-Control: no-store`) with automatic 2–3 part Deep Dive series and deferred lazy TTS for Parts 2–3.
  - **Broadcast Studio & Visual Monitor:** `6` Art Styles (*Editorial Vector*, *Risograph*, *Paper Cutout*, *Pixel Art*, *Claymation*, *Sketchbook*), `5` Cast Styles (*Classic*, *Scholar*, *Noir*, *Cat*, *Dog*), `4` Panoramic Backdrops (*Classic Studio*, *Classroom*, *Forest*, *Observatory*), `36`-symbol Visual Monitor (*Process*, *Comparison*, *Timeline*, *Fact Card*), 20ms WAV RMS lip-sync, decoupled host motion, full-bleed `9:16` Portrait Player (`-10s / Play / +10s`), floating glass island nav, and deterministic inline-SVG Episodes poster shelf.
  - **Voices, Offline PWA & Exports:** Deepgram Aura-2 primary TTS (+ Gemini fallback), server-locked Maya/Leo/Sam voices, `24 kHz` mono WAV stitching (`NO AUDIO, NO ADVANCE`), `15`-episode IndexedDB offline storage, production PWA service worker (`public/sw.js`) + install manifest for cold Airplane-Mode launch, and browser-native WebCodecs + `mediabunny` seekable `9:16` MP4 export + `.wav` / `.txt` downloads.
- **In open review & final release (see [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md)):**
  - **PR #26 (`WP-013C`):** Plush 3D Kuro, Living 2.5D SVG Kuro, Panoramic Loading Studio with free-roam breakout, translucent per-Art-Style Visual Monitors, inline `+`→`×` PDF/DOCX upload, `6` Cast Styles (*Pets*, *Robot*, *Astro*), and Player/MP4 parity polish.
  - **PR #27 (`WP-012.9`):** Flagship **"Meet Kuro"** interactive in-player showcase & outage fallback.
  - **Next (`WP-015`, Dec 19–24):** Final release QA, evaluation scorecard, physical-device Airplane-Mode verification, demo video, and Devpost submission.

## Core MVP

- Enter `10–2,500` chars or upload a PDF/DOCX (`<= 4 MB`, `<= 30 pages`); choose **Casual**, **Serious**, or **Playful**; **Quick** (~1 min), **Balanced** (~3 min), or **Deep Dive** (~5 min, 22–26 turns); **2** or **3** Kuromates (`hosts[]`); optional custom spoken names; and Kuro Studio visual presets.
- **Hybrid batch audio:** Quick compiles fully before Play; longer episodes compile in rolling batches; multi-part document series defer Parts 2–3 audio until opened. **Sample Preview** works with zero API keys.

See [SPEC.md](./SPEC.md) for the locked specification, contract, exclusions, and approved exceptions.

## Tech Stack

- **App:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Zod, `lucide-react`, procedural Three.js (`three`), `mediabunny` (MP4 export), `unpdf` & `mammoth` (PDF/DOCX), IndexedDB + PWA service worker
- **AI & Audio:** Gemini structured script generation, Deepgram Aura-2 primary TTS, Gemini TTS fallback, in-browser `24 kHz` WAV stitching and PCM RMS loudness envelopes
- **Hosting & Workflow:** Vercel, GitHub

## Local Setup

Prerequisites: Node.js 24+ and npm. Sample Preview and all deterministic tests need no keys. Live generation requires server-side `GEMINI_API_KEY` and `DEEPGRAM_API_KEY` in `.env.local` (never `NEXT_PUBLIC_*`; see `.env.example`).

```bash
npm ci
npm run dev
npm run typecheck && npm run lint
npm run test:schema && npm run test:experience && npm run test:wp-014
npm run build
```

`package.json` lists every deterministic `test:*` script. Skip live-quota `test:generation` and `test:tts` unless verifying a provider change.

## Contributing

Kuro is led by **Jendrick** (Project Owner: scope and sole `main` merge authority) with collaborator **JR (`zap1104`)** and AI agents. All work flows through dedicated branches and pull requests — no direct commits to `main` and no force-pushes. See [AGENTS.md](./AGENTS.md) and [CONTRIBUTING.md](./CONTRIBUTING.md) for workflow rules and handoff standards.

## Notice

Kuro is a provisional product name used for the hackathon prototype and may change following formal brand and trademark clearance.
