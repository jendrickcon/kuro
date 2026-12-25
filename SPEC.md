# Kuro — Product & Technical Specification

> **Tagline:** More voices. Clearer ideas.
> **Hackathon title:** Kuro: Adaptive Conversations for Better Understanding ([SLAY HACKS 2026](https://slayy-hacks.devpost.com/))
> **One-line pitch:** Kuro transforms topics and supplied information into adaptive multi-host conversations with distinct voices, synchronized captions, contextual visuals, and downloadable audio.

## 1. Problem & Primary Persona

Dense lecture readings, syllabi, and difficult study topics are hard to absorb on a phone during noisy commutes or short study breaks. Plain text feels fatiguing, while single-voice summaries miss the back-and-forth questioning that makes complex concepts click.

- **Primary MVP persona (locked):** A commuting college student who wants to turn a difficult topic, class reading, or pasted study material into a short, engaging visual-audio conversation that is easier to understand and replay.
- **Demo alignment:** Copy, defaults, accessibility choices, contextual visuals, and the Devpost demo center on a college study topic or pasted reading (general free-text topics remain accepted).

## 2. Product Value & Core Principle

Kuro is not merely an AI podcast generator. Information becomes easier to understand when explored through multiple voices (`explainer`, `learner`, `skeptic`, `storyteller`, `specialist`, `moderator`), relatable examples, synchronized visual context, and an accessible listening experience.

- Architecture and UI must support a dynamic `hosts[]` array (2 hosts by default, optional 3rd host in MVP; never hard-code `hostA`/`hostB` or `speakerOne`/`speakerTwo`).

## 3. Locked Hackathon MVP

**Inputs**
- Topic or pasted text (language inferred automatically from input)
- Tone: `casual` (default), `serious`, or `playful`
- Length: `quick` (~1 min, 8–10 turns, default), `detailed` (~2–3 min, 12–15 turns), or `deep` (~4–5 min, 22–26 turns)
- Host count: `2` (default) or `3` hosts via `hosts[]`, with optional custom spoken host names
- Optional PDF upload (`WP-014.5`: one episode first; `.docx` and a 3-part series only if time allows; see the Section 4 document-ingestion exception)

**Outputs**
- Validated multi-host script with deterministic turn order and distinct per-host voices
- Sequential dialogue playback, active-speaker indicator, and synchronized captions
- Lightweight React/CSS animated host states
- One template-driven contextual visual (`comparison`, `timeline`, `process`, `fact-card`, or `none`)
- One downloadable combined audio file (requires verified stitching; see Section 7)
- One downloadable transcript and one polished pre-generated backup episode
- `Save offline` (browser IndexedDB library, up to 10 episodes) and on-demand `9:16` MP4 export (`Download Video`)

## 4. Explicit Exclusions (Out of Scope for MVP)

Do not implement unless the Project Owner explicitly approves a later work package:
- User accounts, authentication, personal libraries, social features, full analytics, or payments
- Language selector UI, reading-mode tabs, or switching among video/audio/reading modes (PDF/DOCX upload is allowed only under the document-ingestion exception below)
- Live recent-news retrieval, automatic web research, evidence-linked claim citations, source timestamping, or conflicting-report classification
- Quiz generation, comprehension scoring, or corrective follow-up conversations
- AI-generated video, complex lip sync, voice cloning, custom character creation, or unlimited hosts (Canvas/WebGL and MP4 export are allowed only within the exceptions below)
- Fully offline AI generation, local LLM installation, premature multi-provider AI abstraction, production background queues, or normalized multi-table databases
- Playwright, Husky, lint-staged, or complex GitHub Actions CI pipelines

> **Narrow Procedural Mascot Exception (`WP-012.7`):** Asset-free procedural Three.js/WebGL rendering using only `three` and `@types/three` is permitted exclusively for Kuro’s non-speaking Home studio-guide mascot. The renderer must use conditional dynamic client-only loading, contain zero external GLB/GLTF/HDRI/image downloads, preserve `KuroMascotIdent` as the mandatory reduced-motion/WebGL-unavailable/low-power/error fallback, render zero frames while hidden or offscreen, and automatically fall back after sustained unacceptable performance. Canvas/WebGL remains excluded from the portrait podcast player, Kuromate host avatars, contextual visuals, forms, navigation, captions, controls, error states, and media export unless approved in a future work package.

> **Narrow Offline Library & Media-Export Exception (`WP-016.5`):** Browser-local IndexedDB storage (`kuro_offline_episodes_v1`, scoped strictly to `src/lib/experience/offline-episode-db.ts`, capped at 10 episodes, never storing Sample Preview) is permitted for keeping created episode metadata across tab closes and caching user-saved offline WAV audio for zero-Wi-Fi playback. Offscreen `9:16` Canvas video export is reserved exclusively for explicit on-demand Download Video export (`WP-016.5`).

> **Narrow Mascot Extension — Full Plush Rebuild (`WP-013C`, approved Dec 5, 2026):** The non-speaking guide mascot may use procedurally generated crochet/fur materials, plush physics, the Studio Warm-Up room, breakout overlay, and async pill on Home, loading, and library surfaces. All other `WP-012.7` conditions stay: asset-free, dynamic client-only loading, permanent SVG fallback, zero frames while hidden, automatic low-performance fallback, and zero external model/texture/image downloads.

> **Narrow Kuromate Studio Visual Exception (`WP-013A`/`WP-013B`, approved Dec 5, 2026):** Five art styles (`editorial-vector`, `risograph`, `paper-cutout`, `pixel-art`, `claymation`). Kuromates stay SVG-first; a self-contained `<canvas>` rasterizer is permitted only for the `pixel-art` look. Visual Monitor motion is driven by one deterministic progress value bound to the real playback clock (never a timer simulation), and mouth motion stays audio-energy driven (no phoneme lip sync). MP4 export must reproduce the chosen style or fall back to the previous look and say so.

> **Narrow Document-Ingestion Exception (`WP-014.5`, approved Dec 5, 2026):** PDF text extraction first, `.docx` only if time allows, both server-side, in memory, with strict size/page limits and without storing the uploaded file. Extracted text is untrusted data and never an instruction. One extraction dependency per format is approved after license and size review. A 3-part series is a stretch: Part 1 is playable first, Parts 2–3 generate while the screen stays open, with no durable queue or database.

> **Narrow PWA App-Shell Exception (`WP-016.7`, approved Dec 5, 2026):** A lightweight service worker (`public/sw.js`) plus a manifest may cache `/`, `_next/static/**`, and icons so Kuro can launch from scratch in Airplane Mode. It must never cache `/api/*`. Saved episodes continue to come from IndexedDB.

> **Narrow Emergency Script-Fallback Exception (`WP-015`, approved Dec 25, 2026):** Optional zero-dependency server-side `fetch` failover to Groq (`openai/gpt-oss-120b`, allowlist `openai/gpt-oss-120b` / `openai/gpt-oss-20b`) is permitted strictly when both Gemini primary and fallback fail with transient capacity errors (`503`/`429`/timeout) and server-only `GROQ_API_KEY` is configured. All Groq output passes the same `assembleEpisodeCandidate`, `EpisodeSchema`, and `validateEpisodeQuality` gates; `missing_key`, auth, safety, and schema failures never trigger Groq failover.

## 5. Core User Flow

1. **Create screen:** Enter a topic or pasted study text; select tone (`casual`/`serious`/`playful`), length (`quick`/`detailed`/`deep`), and hosts (`2`/`3`).
2. **Generate state:** Display clear progress and a recoverable error state on failure.
3. **Multi-host player:** Play dialogue sequentially with active-speaker highlight, lightweight React/CSS avatar states, synchronized captions, progress display, and contextual visual slot.
4. **Download & replay:** Replay the episode, download combined audio (when verified), or download the transcript.

## 6. Minimal Episode Contract (WP-001 Baseline)

```ts
type HostRole = "explainer" | "learner" | "skeptic" | "storyteller" | "specialist" | "moderator";

type Host = {
  id: string; name: string; role: HostRole; voiceId: string; accentColor: string; avatarId: string;
};

type VisualCue = {
  type: "comparison" | "timeline" | "process" | "fact-card" | "none";
  title?: string;
  payload?: Record<string, unknown>; // Temporary WP-001 placeholder — replaced in WP-003
};

type DialogueSegment = {
  id: string; order: number; speakerId: string; text: string;
  emotion?: "neutral" | "curious" | "explaining" | "reacting";
  audioUrl?: string; durationMs?: number; visualCue?: VisualCue;
};

type Episode = {
  id: string; title: string; topic: string; tone: "casual" | "serious" | "playful"; length: "quick" | "detailed" | "deep";
  status: "mock" | "generating" | "ready" | "failed"; hosts: Host[]; segments: DialogueSegment[];
  combinedAudioUrl?: string; createdAt: string;
};
```

**Contract invariants:**
- `hosts` holds 2 or 3 items; every `segment.speakerId` must match a `host.id`; `order` is deterministic.
- `quick` targets 8–10 segments (max 3 visuals); `detailed` targets 12–15 segments (max 3 visuals); `deep` targets 22–26 segments and 580–820 spoken words (max 4 non-consecutive visuals). Saved 16–20 turn Deep Dive episodes remain playable.
- Generated media fields (`audioUrl`, `durationMs`, `combinedAudioUrl`) remain optional so mock episodes work before live APIs.
- **WP-003 mandatory refinement:** Replace loose `VisualCue.payload` with a strict discriminated union (`ComparisonVisualCue | TimelineVisualCue | ProcessVisualCue | FactCardVisualCue | NoVisualCue`) defining exact required fields, array bounds, max text lengths, Zod validation, valid/invalid fixtures, and frontend-safe fallback behavior before UI or Gemini integration begins.

## 7. AI, Segmented TTS, Playback & Persistence

- **Script generation:** Use one currently available Gemini Flash-class model verified against active account access in `WP-003` (never hard-code unverified/speculative model names). Keep the integration simple and single-provider.
- **Segmented TTS:** Generate speech per dialogue turn (not one uncontrolled multi-speaker clip) for reliable speaker switching, segment-level caption sync, visual cue triggers, measurable duration, single-segment retries, and consistent host voices. Limit concurrency to ~2–3 requests at a time.
- **WP-003 verification:** Inspect actual TTS response format (do not assume raw PCM or WAV beforehand), sample rate, bit depth, channels, container, voice availability, rate limits, retry behavior, browser playback, and Vercel compatibility.
- **Combined audio download:** Verify compatible audio parameters across turns, decode/stitch in dialogue order into one downloadable file (e.g., WAV), and verify in Chrome + one other player. If server stitching proves unreliable, keep sequential playback and treat combined download as a stretch goal — never fake it.
- **Player & demo video:** Native browser audio with a controlled sequential queue and React/CSS/SVG animations (Canvas/WebGL only within the Section 4 exceptions). Record the Devpost demo video via screen recording.
- **Persistence:** Session store plus the browser IndexedDB offline library (Section 4 exception). Server-side databases stay excluded; if ever needed, use a minimal Supabase layout (one `episodes` table, one Storage bucket).

## 8. Contextual Visuals

Support one simple structured visual template (`comparison`, `timeline`, `process`, `fact-card`, or `none`) rendered by plain React components or simple SVG (e.g., comparing ₱100 purchasing power across two periods or illustrating a multi-step study concept). Never generate arbitrary images or unstructured payloads.

## 9. Quality, Schedule & Sprint Verification

- **Judging alignment (SLAY HACKS 2026):** Innovation & Originality, Technical Implementation, Real-World Impact, AI Integration & Responsible Use, User Experience & Presentation.
- **Required quality checks (once code exists):** TypeScript check, ESLint, production build, manual desktop + mobile-width testing, and 2–3 focused Zod schema tests if time permits.
- **Deadline:** December 26, 2026 (GMT+8; extended, confirmed by email). Led by the Owner with one collaborator and AI agents; contribution follows the version-control rules in [CONTRIBUTING.md](./CONTRIBUTING.md). Dated schedule and package list live in [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md).
- **Work packages:** `WP-001`–`WP-016.5` are merged. Remaining: `WP-012.9`, `WP-013A`/`B`/`C`, `WP-014.5`, `WP-016.6`, `WP-016.7`, `WP-015`.
- **Acceptance per package:** typecheck, lint, the package's test script, and `npm run build` pass, and the handoff cites command output and Git evidence.

## 10. Future Ideas (Post-Hackathon Roadmap)

Explicitly deferred beyond the current MVP:
- Broader domains (news, health, finance, business, entertainment), cultural localization controls, and dedicated language selection
- Live news/web retrieval, evidence-linked claims, source timestamping, and conflicting-report classification
- Adaptive comprehension checks, quizzes, corrective follow-up conversations, and reading/audio/video mode switching
- Data-budget-aware downloads, offline/local LLM support, custom characters, richer animation, and optional minimal Supabase persistence

---
*Kuro is a provisional product name used for the hackathon prototype and may change following formal brand and trademark clearance.*
