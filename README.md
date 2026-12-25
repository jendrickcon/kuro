# Kuro

**More voices. Clearer ideas.**

[![Watch the 3:00 Kuro Demo on YouTube](https://i.ytimg.com/vi/3PiPljCNHw4/maxresdefault.jpg)](https://youtu.be/3PiPljCNHw4)

> **▶ [Watch the 3:00 Demo Video](https://youtu.be/3PiPljCNHw4)** · **Live App:** [meetkuro.vercel.app](https://meetkuro.vercel.app) · **Event:** [SLAY HACKS 2026](https://slayy-hacks.devpost.com/)

## Why Kuro?

Dense lecture PDFs, syllabi, and tough exam concepts are exhausting to read on a phone during noisy commutes, while single-voice summaries miss the back-and-forth questioning and analogies that make hard ideas actually click. **Kuro** turns any topic, pasted study notes, or uploaded PDF/DOCX reading into an adaptive **9:16 multi-host animated video podcast** you can customize, export as MP4, and replay completely offline.

## Meet Your Kuromates & Guide

- **Maya** — Breaks complex concepts down clearly with crisp structure and relatable analogies.
- **Leo** — Asks the sharp, practical questions commuting students actually think.
- **Sam** *(optional 3rd host)* — Pressure-tests assumptions and adds fresh perspective.
- **Kuro** — Our non-speaking procedural **3D plush studio guide** (with permanent 2.5D SVG & reduced-motion fallback) who welcomes you on Home, hosts the interactive Studio Warm-Up room, and breaks out of the frame when your episode is ready.

## What Kuro Does

| Capability | What Users Experience |
| --- | --- |
| **Topics, Notes & PDF/DOCX Series** | Enter `10–2,500` chars or upload a **PDF/DOCX** (`<= 4 MB`, `<= 30 pages`, parsed in memory with `Cache-Control: no-store`). Long documents auto-split into **2–3 part bingeable Deep Dive series** with cross-part recap continuity and lazy TTS. |
| **Adaptive Dialogue Controls** | Choose **2 or 3 Kuromates** (`hosts[]`), **3 tones** (*Casual*, *Serious*, *Playful*), **3 lengths** (*Quick ~1 min*, *Balanced ~3 min*, *Deep Dive ~5 min / 22–26 turns*), and **custom spoken host names** used naturally in dialogue. |
| **Kuro Studio (100% Procedural)** | Mix **6 Art Styles** (*Editorial Vector*, *Risograph*, *Paper Cutout*, *Pixel Art*, *Claymation*, *Sketchbook*), **6 Casts** (*Classic*, *Scholar*, *Noir*, *Pets*, *Robot*, *Astro*), and **4 Backdrops** (*Classic Studio*, *Classroom*, *Forest*, *Observatory*) with live `9:16` preview. |
| **Directed 9:16 Broadcast Player** | Real-time `20ms` WAV RMS **9-viseme lip-sync**, Wide / Focus / Split-Screen multi-cam framing, synchronized 1–2 line captions, clickable transcript seek, and a translucent **36-symbol Visual Monitor** (*Process*, *Comparison*, *Timeline*, *Fact Card*). |
| **Offline PWA & Browser Exports** | Install as a lightweight **PWA** (`public/sw.js`) for **cold Airplane-Mode launches**, store up to **15 episodes + stitched 24 kHz WAV audio** in IndexedDB, and export **seekable 9:16 MP4 videos** (WebCodecs + `mediabunny`), `.wav`, and `.txt` with zero server GPUs. |
| **1-Click Zero-API Showcase** | Launch the built-in `2:09` **`Meet Kuro`** animated preview directly in the player with toggleable `CC`, clickable transcript seek, and instant MP4 download — zero API keys required. |

## AI Architecture, Resilience & Verified Proof (`WP-015`)

- **Three-Tier Resilient Scripts:** **Gemini 3.8 Flash** (`@google/genai`) → automatic **Gemini 3.5 Flash-Lite** fallback → optional **zero-dependency Groq emergency failover (`openai/gpt-oss-120b`)** on dual `503`/`429`/timeout, all inside a shared `52s` budget with `AbortSignal` cancellation.
- **Security & Validation Gate:** Per-request randomized hex nonce `<study_material>` prompt-injection boundaries, strict **Zod** schemas, deterministic anti-delusion & custom-name validator with bounded repair, `3/day` quota protection, and **zero databases or accounts**.
- **Segmented Multi-Voice Audio:** **Deepgram Aura-2** primary TTS (+ bounded Gemini TTS fallback) stitched in dialogue order (`NO AUDIO, NO ADVANCE`).
- **Verified Release Evidence:** **`30/30`** build, lint & deterministic test suites (`27` scripts, `500+` assertions) · **`14/14`** headless Chromium desktop/mobile QA checks (`0` errors, `0px` overflow at `320px`) · **`8/8`** prompt-injection defenses + live injection stress test · **`9.5s`** live Groq failover · **`10`** pinned runtime dependencies. See [EVALUATION.md](./docs/wp-015/EVALUATION.md) and [QA_REPORT.md](./docs/wp-015/QA_REPORT.md).

## Tech Stack & Local Setup

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Zod, `lucide-react`, Three.js (`three`), `mediabunny`, `unpdf`, `mammoth`, IndexedDB + PWA Service Worker, deployed on Vercel (`10` runtime / `9` dev dependencies).

```bash
npm ci && npm run dev            # Zero-API "Meet Kuro" & all test:* suites work with no keys
npm run typecheck && npm run lint && npm run build
```

For live generation, add server-only `GEMINI_API_KEY`, `DEEPGRAM_API_KEY`, and optional `GROQ_API_KEY` to `.env.local` (never `NEXT_PUBLIC_*`; see [.env.example](./.env.example)).

| Deterministic Verification Scope (Zero API Keys) | Commands (`npm run <script>`) |
| --- | --- |
| Contracts, AI, TTS & Audio (`WP-001`–`WP-012.6`) | `test:schema`, `test:generation`, `test:tts`, `test:wav`, `test:audio-queue`, `test:experience`, `test:wp-012-6`, `test:compiled-playback` |
| Mascot, Hero & Studio UI (`WP-012.7`–`WP-012.8`) | `test:mascot-home`, `test:hero-interaction`, `test:wp-012-7`, `test:wp-012-8`, `test:wp-012-8:create-studio`, `test:wp-012-8:mascot-parity`, `test:wp-012-8:slice3` |
| Security, Offline, Video & Visuals (`WP-013`–`WP-016.7`) | `test:wp-014`, `test:wp-016`, `test:wp-016-5:offline`, `test:wp-016-5:video`, `test:wp-013a`, `test:wp-013b`, `test:wp-013c` (+ `node scripts/test-wp-014-5.mjs`, `test-wp-016-7.mjs`) |
| Flagship Showcase & Final Release (`WP-012.9` / `WP-015`) | `test:wp-012-9`, `test:wp-015` (Groq failover + 8 prompt-injection vectors + release hygiene) |

## Docs & Team

Built for **SLAY HACKS 2026** by **Jendrick** (`jendrickcon`) & **JR** (`zap1104`) *(first-time hackathon team)*.
- [SPEC.md](./SPEC.md) · [AGENTS.md](./AGENTS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [EVALUATION.md](./docs/wp-015/EVALUATION.md) · [QA_REPORT.md](./docs/wp-015/QA_REPORT.md)
