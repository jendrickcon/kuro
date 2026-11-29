# WP-012.6 — AI Studio ZIP Audit

> **Source:** `C:\Users\Jendrick\Downloads\kuro-—-more-voices.-clearer-ideas..zip`
> **Extracted to:** `C:\Users\Jendrick\Documents\Kuro-Team\Scratch\ai-studio-home` and `…\Scratch\ai-studio-audit-2026-11-29` (**outside the Kuro repository**)
> **Rule respected:** the ZIP was never copied into Kuro, never run, and never `npm install`-ed.
> **Forensic pass:** 2026-11-29 (read-only; see §10 below)

---

## 1. Archive Provenance & Integrity

| Property | Value |
| --- | --- |
| File size | **3,081,631 bytes (2.94 MB)** |
| **SHA-256** | **`C25013949D205BBC7E94DD44C860C855C00F2D6F4263C633F29455E47015C947`** |
| Entry count | **36 files**, 12 directories |
| Format | Standard ZIP, Google AI Studio export |
| Unsafe paths | **0** (no traversal, no absolute paths, no symlinks, no executables) |
| Extraction risk | **None found** |

### Safety checks performed **before** extraction

| Check                                                | Result                                                                  |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Absolute paths (`/…`, `C:\…`)                        | **0**                                                                   |
| Path traversal (`..`)                                | **0**                                                                   |
| Symlinks                                             | **0**                                                                   |
| Executables (`.exe`, `.dll`, `.bat`, `.cmd`, `.ps1`) | **0**                                                                   |
| Shell scripts (`.sh`)                                | **0**                                                                   |
| Nested archives (`.zip`, `.tar`, `.7z`)              | **0**                                                                   |
| Hidden files                                         | `.aistudio/` folder (AI Studio metadata + reference PNG screenshots)    |
| Unusually large files                                | `Gemini_Generated_Image_…jpg` at **1.97 MB** (wider than any source file) |

**Verdict: SAFE TO EXTRACT.** Extraction was a plain `ZipFile.ExtractToDirectory` into the scratch directory. No `npm install`, no build, no postinstall, no script execution, no server start, and no binary opened.

---

## 2. Project Shape

| Property  | Value                                                                                                                            |
| --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Name      | `react-example`                                                                                                                  |
| Framework | **Vite 8 + React 19** (not Next.js)                                                                                              |
| Language  | TypeScript                                                                                                                       |
| Styling   | **Tailwind CSS 4** via `@tailwindcss/vite`, plus a small `src/index.css`                                                         |
| Routing   | **None** — `App.tsx` is 129 bytes; the whole experience lives in `KuroHomeLanding.tsx`                                           |
| Backend   | **No backend.** `express` is in `dependencies`, but `server.js` **does not exist** and no script references it. Dead dependency. |
| Assets    | **Two unreferenced images** in `public/assets/aistudio/`: a 1.97 MB JPEG and a 157 KB PNG. **Neither is imported by any source file** — AI Studio leftovers. Plus five reference PNG screenshots under `.aistudio/` |
| Fonts     | Google Fonts CDN (`DM Sans`, `JetBrains Mono`, `Plus Jakarta Sans`)                                                              |

### Dependencies

| Package                                          | Version              | Note                                                 |
| ------------------------------------------------ | -------------------- | ---------------------------------------------------- |
| `three` + `@types/three`                         | `^0.187.0`           | 3D mascot — **SPEC-excluded Canvas/WebGL territory** |
| `@google/genai`                                  | `^2.4.0`             | **Present but never imported by any source file**    |
| `motion`                                         | `^12.23.24`          | Animation library                                    |
| `lucide-react`                                   | `^0.546.0`           | Icon set                                             |
| `express`, `dotenv`                              | `^4.21.2`, `^17.2.3` | Server scaffolding, unused                           |
| `vite`, `@vitejs/plugin-react`, `esbuild`, `tsx` | —                    | Build tooling                                        |

**Migration weight:** the ZIP's runtime stack (`three`, `motion`, `lucide-react`, Vite) shares almost nothing with Kuro's Next.js 16 / React 19 / Tailwind 4 / Zod 4 stack. Only `react` is common.

---

## 3. Security Audit

Scanned every `.ts`, `.tsx`, `.js`, `.json`, `.html`, `.css` file for risky primitives.

| Pattern                                       | Hits                                             | Result                                                 |
| --------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------ |
| `fetch(`                                      | **0**                                            | No network calls                                       |
| `XMLHttpRequest`, `WebSocket`                 | **0**                                            | —                                                      |
| Direct Gemini / Deepgram calls                | **0**                                            | `@google/genai` is an unused dependency                |
| API keys, bearer tokens, `AIza…`, `sk-…`      | **0**                                            | —                                                      |
| `NEXT_PUBLIC_*` / env reads                   | **0**                                            | —                                                      |
| `eval`, `new Function`                        | **0**                                            | —                                                      |
| `dangerouslySetInnerHTML`                     | **0**                                            | —                                                      |
| `localStorage`, `sessionStorage`, `indexedDB` | **0**                                            | **Fully in-memory**                                    |
| `caches`, `serviceWorker`                     | **0**                                            | —                                                      |
| `document.cookie`                             | **0**                                            | —                                                      |
| `getUserMedia`, `geolocation`, `clipboard`    | **0**                                            | `metadata.json` declares `requestFramePermissions: []` |
| `<iframe>`                                    | **0**                                            | —                                                      |
| Analytics endpoints                           | **0**                                            | —                                                      |
| Remote scripts / CDN JS imports               | **0**                                            | Only Google Fonts CSS                                  |
| `https://` URLs                               | Google Fonts links + documentation comments only |

**Conclusion:** the ZIP is a **self-contained, offline, animation-only prototype**. It makes zero provider calls, stores nothing, and collects nothing. This is why its interaction _idea_ can be adopted safely while its _implementation_ still gets rejected on architecture and scope grounds.

### Non-security but noteworthy

- `vite.config.ts` contains an AI-Studio-specific asset-copy plugin and `DISABLE_HMR` logic with "Do not modify" agent comments — build-time scaffolding irrelevant to Kuro.
- `index.html` and `metadata.json` contain **mojibake** (`â€”`, `â€™`) — the em-dash and apostrophes were double-encoded on export. Any copy reused verbatim would ship broken typography. Kuro's existing copy must be used instead.

### Licenses

- No vendored third-party component sources; no `LICENSE` file; no `SPDX` headers.
- **Image assets:** the 1.97 MB JPEG is a **Gemini-generated image** (`Gemini_Generated_Image_m5i5i2m5i5i2m5i5_84fec247.jpg`, 1616×2880) and the 157 KB PNG (`image_2618a7c6.png`) is an AI Studio export artifact. **Neither is imported by any source file.** Under SPEC §4 (*AI-generated video, arbitrary images*) and SPEC §8 (*never generate arbitrary images*), these must **not** ship as product assets. Retained in the scratch directory as **owner reference art only**.
- The **mascot is generated procedurally in code** (`kuro-mascot-geometry.ts`, 33 KB), so there is no third-party 3D model of unclear provenance.
- **Deliberately omitted from this repo's file list:** the entire `.aistudio/` tree (tooling state + screenshots) and both image assets.
- `bun.lock` ships alongside `package.json` and pins the same dependency set; it is **not** portable to Kuro's npm workflow.

**License risk: LOW for source code, NON-TRIVIAL for the images** — the images are AI-generated and outside the approved asset pipeline. An owner decision is required before any image is ever used (see `MASCOT_REFINEMENT_PLAN.md`).

---

## 4. File-by-File Inventory & Classification

| ZIP file                                                                                      | Size         | Content                                                                                               | Decision                                                              |
| --------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `src/components/KuroHomeLanding.tsx`                                                          | 28 KB        | Entire Home page: 3D mascot hero, speech bubble, CTAs, hero copy, player/recovery panel, session list | **REFERENCE ONLY** (composition idea)                                 |
| `src/components/KuroMascot3D.tsx`                                                             | 24 KB        | Three.js mascot: scene rig, geometry assembly, pointer tracking, speech-bubble motion, recovery shake | **REBUILD** (interaction logic only; not the renderer)                |
| `src/components/KuroMascotFallback.tsx`                                                       | 11 KB        | Static/SVG fallback mascot for reduced motion / no-WebGL                                              | **REUSE WITH MINOR ADAPTATION** (as the mascot boundary's static art) |
| `src/components/SpeechBubble.tsx`                                                             | 2.8 KB       | Presentational bubble with tail and enter/exit motion                                                 | **REBUILD** as a pure presentational component                        |
| `src/components/EpisodeViews.tsx`                                                             | 20 KB        | Modal-style Create flow, player, transcript, empty session state                                      | **REJECT as structure** — modal + duplicate nav                       |
| `src/components/PrototypeControlsDrawer.tsx`                                                  | 9.4 KB       | Dev/prototype toggles (state, bubble timing, mascot pose)                                             | **REJECT** — development-only, must never ship                        |
| `src/lib/kuro-mascot-geometry.ts`                                                             | 33 KB        | Mascot geometry: body, headset, vents, ring, eyes, mouth                                              | **OWNER DECISION** (see mascot plan)                                  |
| `src/lib/kuro-mascot-messages.ts`                                                             | 4.7 KB       | Message pools, tap throttle, cycle timing, state priority                                             | **REBUILD** as a pure controller in Kuro                              |
| `src/lib/pointer-tracker.ts`                                                                  | 5.2 KB       | Pointer/touch → normalized target with clamping/smoothing                                             | **REBUILD** (isolated, scroll-safe)                                   |
| `src/lib/kuro-episodes-data.ts`                                                               | 6.4 KB       | Hard-coded demo episodes incl. `SAMPLE_EPISODE`                                                       | **REJECT** — duplicates Kuro fixtures, wrong schema                   |
| `src/types/kuro-mascot.ts`                                                                    | 1.1 KB       | `KuroMascotState` union                                                                               | **REUSE WITH MINOR ADAPTATION**                                       |
| `src/lib/kuro-mascot-messages.test.ts`                                                        | 2.2 KB       | Message-pool unit tests                                                                               | **REFERENCE** for our test cases                                      |
| `src/lib/pointer-tracker.test.ts`                                                             | 2.8 KB       | Pointer-clamping tests                                                                                | **REFERENCE** for our test cases                                      |
| `src/index.css`                                                                               | 2.2 KB       | Base styles                                                                                           | **REJECT** — Kuro has its own `globals.css` design tokens             |
| `src/App.tsx`, `src/main.tsx`                                                                 | 129 B, 159 B | Mount only                                                                                            | **REJECT**                                                            |
| `public/assets/aistudio/Gemini_Generated_Image_….jpg`                                         | 1.97 MB      | AI-generated mascot concept image, **unreferenced by any source**                                     | **REJECT from product** — owner reference art only                    |
| `public/assets/aistudio/image_2618a7c6.png`                                                   | 157 KB       | AI Studio export artifact, **unreferenced**                                                           | **REJECT**                                                            |
| `.aistudio/**` (5 PNG screenshots + metadata)                                                 | ~250 KB      | AI Studio tool state — the owner's design reference                                                   | **REFERENCE ONLY** — never committed                                  |
| `bun.lock`                                                                                    | 62 KB        | Bun lockfile                                                                                          | **REJECT** — Kuro uses npm                                            |
| `index.html`, `package.json`, `vite.config.ts`, `tsconfig.json`, `.env.example`, `.gitignore` | small        | Vite scaffolding                                                                                      | **REJECT**                                                            |
| `metadata.json`, `.aistudio/**`                                                               | small        | AI Studio metadata                                                                                    | **REJECT**                                                            |
| `README.md`                                                                                   | small        | AI Studio boilerplate                                                                                 | **REJECT**                                                            |

### Summary counts

| Decision                           | Count               |
| ---------------------------------- | ------------------- |
| REUSE WITH MINOR ADAPTATION        | 2                    |
| REBUILD USING THE INTERACTION IDEA | 4                    |
| REFERENCE ONLY                     | 3 (+2 image refs)    |
| REJECT                             | 15                   |
| OWNER DECISION REQUIRED            | 1 (mascot geometry)  |

---

## 5. Expected vs. Confirmed Mapping

| Feature                         | Expected decision                   | Confirmed decision   | Note                                                        |
| ------------------------------- | ----------------------------------- | -------------------- | ----------------------------------------------------------- |
| Mascot-led Home composition     | Adapt                               | **Adapt**            | Idea only; rebuild in Kuro's shell                          |
| Dark broadcast visual direction | Adapt                               | **Adapt**            | Direction, not CSS                                          |
| Desktop two-column layout       | Adapt                               | **Adapt**            | —                                                           |
| Mobile mascot-first layout      | Adapt                               | **Adapt**            | —                                                           |
| Eye / pointer tracking          | Rebuild as isolated logic           | **Rebuild**          | Must be scroll-safe; see plan                               |
| Touch tracking                  | Rebuild, scroll-safe                | **Rebuild**          | ZIP touches raw `pointermove` w/o `touch-action` guarantees |
| Speech bubbles                  | Rebuild as pure controller          | **Rebuild**          | Message pools are useful copy references                    |
| Splash-to-Home transition       | Adapt if it fits                    | **Adapt**            | Kuro splash retained; transition only                       |
| Main CTA hierarchy              | Adapt                               | **Adapt**            | —                                                           |
| Session episodes CTA (Home)     | Adapt                               | **Adapt**            | Home shows a sessions CTA, not a list                       |
| Try a sample on Home            | Reject                              | **Reject**           | Moves to Create (owner decision 3)                          |
| Create modal                    | Reject as final structure           | **Reject**           | Dedicated screen                                            |
| Dedicated Create screen         | Build in Kuro                       | **Build**            | —                                                           |
| Prototype controls              | Development-only                    | **Reject**           | Never shipped                                               |
| Duplicate navigation            | Reject                              | **Reject**           | Kuro has `AppNavigation`                                    |
| Direct backend/provider calls   | Reject                              | **N/A — none exist** | Verified 0 calls                                            |
| Assets w/ unclear licensing     | Reject                              | **Reject images**    | 2 unreferenced AI-generated images; code fully procedural   |
| Generated mascot model          | Owner reference or replaceable slot | **OWNER DECISION**   | Not required for WP-012.6                                   |

---

## 6. Copy Assets Extracted From the ZIP (for owner review)

Useful, off-brand-neutral message copy found in `kuro-mascot-messages.ts`. These are **ideas**, to be re-written in Kuro's voice, not pasted:

- `"What should we explore today?"`
- `"Got a topic that refuses to make sense?"`
- `"Let's turn that reading into a conversation."`
- `"Paste a lesson, question, or difficult idea."`
- `"Two Kuromates or three?"`
- `"Quick review or detailed discussion?"`
- `"Your last episode is still here."`
- `"Want to continue where you stopped?"`
- `"Just looking around? Try the sample."` → **conflicts with owner decision 3** (sample moves to Create). Must be dropped or rewritten.

**Rejected copy:** everything in `SAMPLE_EPISODE` (hard-coded demo content that duplicates Kuro's validated fixtures).

---

## 7. Reuse / Rebuild / Reject Map (explicit)

```
ADAPT (idea → new code in Kuro)
  Home composition  → src/components/kuro/home-screen.tsx (rewrite)
  Mascot placement  → replaceable <KuroMascot> boundary (new)
  Splash bridge     → existing SplashScreen, transition tweak only

REBUILD (logic rewritten against Kuro conventions)
  pointer/touch tracking  → src/lib/experience/mascot-interaction.ts
  speech-bubble controller→ src/lib/experience/mascot-messages.ts
  message pool            → new copy, no "sample" category
  presentational bubble   → src/components/kuro/mascot/speech-bubble.tsx

REUSE (with adaptation, minimal)
  KuroMascotState type
  static SVG fallback art (redrawn)

REFERENCE ONLY
  HomeLanding layout proportions, message/test ideas

REJECT
  EpisodeViews modal, PrototypeControlsDrawer, kuro-episodes-data,
  index.css, App/main, all Vite scaffolding, all AI Studio metadata

OWNER DECISION
  kuro-mascot-geometry.ts (procedural 3D grille model)
```

---

## 8. Conclusion

The ZIP is **safe, offline, and architecturally alien**. Its value is **design intent and interaction ideas**, not code. Adopting it wholesale would import a Three.js/WebGL renderer that SPEC explicitly excludes, a duplicate data layer that contradicts `contracts/episode.schema.ts`, and a modal creation flow the owner has already rejected. WP-012.6 therefore takes the _composition and interaction concepts_ and re-implements them inside Kuro's existing Next.js shell, preserving every runtime invariant.

---

## 10. Forensic Pass — 2026-11-29 (read-only)

This section consolidates the deep audit. The previous parallel draft tree (`docs/ai-studio-audit/`) was **not committed**; its unique verified findings live here.

### 10.1 Technology, confirmed by evidence

| Layer | Technology | Evidence |
| --- | --- | --- |
| Build | **Vite 8.3** | `package.json` scripts, `@vitejs/plugin-react` |
| UI | React 19.0.1 | `src/main.tsx` `createRoot` |
| Styling | Tailwind CSS 4 | `src/index.css` `@import "tailwindcss"` |
| 3D | **Three.js 0.187** | `PerspectiveCamera(33…)`, `PMREMGenerator`, `ACESFilmicToneMapping`, `MeshPhysicalMaterial` |
| Routing | **none** | `App.tsx` is 129 bytes; view switching is `useState` |
| Backend | **none** | `express`/`dotenv`/`@google/genai` declared but **zero imports**; no `server.js` |

### 10.2 Source size (verified)

| File | Bytes | Lines |
| --- | --- | --- |
| `src/lib/kuro-mascot-geometry.ts` | 33,388 | **887** |
| `src/components/KuroHomeLanding.tsx` | 28,075 | **662** |
| `src/components/KuroMascot3D.tsx` | 23,559 | **647** |
| `src/components/EpisodeViews.tsx` | 20,516 | 486 |
| `src/components/KuroMascotFallback.tsx` | 11,005 | 268 |
| `src/components/PrototypeControlsDrawer.tsx` | 9,443 | 224 |
| `src/lib/pointer-tracker.ts` | 5,208 | 166 |
| `src/lib/kuro-mascot-messages.ts` | 4,683 | 178 |
| `src/lib/kuro-episodes-data.ts` | 6,427 | 171 |
| `src/index.css` | 2,232 | 86 |

Total application source ≈ **3,019 lines**. The mascot geometry (887) is the largest file — larger than the whole UI, which is the clearest quantitative signal that *visual fidelity*, not application logic, was the prototype's focus.

### 10.3 Security scan — no secrets

| Pattern | Hits |
| --- | --- |
| `fetch(`, `XMLHttpRequest`, `WebSocket` | **0** |
| `localStorage`, `sessionStorage`, `indexedDB` | **0** (a source comment states no storage) |
| `eval(`, `new Function`, `dangerouslySetInnerHTML` | **0** |
| `AIza…`, `Bearer`, real keys | **0** |
| `process.env` | 2 — both in `vite.config.ts` HMR guard |
| `sk-` substring | 1 — **false positive** (`risk-`/`desk-` style words) |

**No secrets present. No rotation required.**

### 10.4 Asset reality

Two images in `public/assets/aistudio/` — a **1,973,456 B** Gemini-generated JPEG and a **160,657 B** PNG. **Neither is imported by any source file.** Together they are 2,134,113 B ≈ **69% of the archive**. Rejected from the product per SPEC §8.

### 10.5 Functional reality — the critical finding

`buildGeneratedEpisode()` in `kuro-episodes-data.ts` **does not generate**. It returns a **fixed three-to-four-line template**, interpolating only the user's topic into the first line's title:

| User input | Effect |
| --- | --- |
| Topic text | becomes the title, echoed once |
| Host count 3 | appends one extra line |
| Format Quick/Detailed | changes **only a duration label string** |
| Tone | **ignored entirely** |

Two different topics produce the *same three sentences* with a different title. **This is templating, not generation.** There is no model call, no API, no network.

Also confirmed absent: `new Audio`, `.mp3`, `.wav`, `speechSynthesis` — **the prototype contains no audio of any kind.** "Playback" advances a `lineIndex` via `setTimeout(max(3200, durationSec × 650))`.

### 10.6 Mascot construction — the reusable lesson

The prototype's rig is a real scene-graph hierarchy:

```
KuroMicPivot            ← rotates with pointer (yaw ±4.8°, pitch ±3.8°)
├── KuroBodyGroup       ← housing, grille, face screen, eyes, smile
├── KuroHeadsetGroup    ← band, ear cups, cat-point ears
└── KuroYokeGroup
KuroHaloGroup           ← separate; counter-rotates
```

Because **eyes and smile are descendants of the rotating pivot**, facial motion was inherited *for free* — it was structurally impossible for the face to lag. The rig is driven by `pointer-tracker.ts`: one window-level listener, normalized to −1..1, damped per frame with `THREE.MathUtils.damp` equivalents, fanned out to independent targets (eyes, yaw, pitch, headset parallax, inverse halo).

The geometry file even documents an explicit design rejection at line ~176: *"ribs + vertical crown vents (zero solar-panel criss-cross)."* The prototype author deliberately avoided a grid grille.

### 10.7 Integration root cause (why the ported face was static)

The Kuro SVG port emitted the eyes and mouth as **siblings** of the rotated `.kuro-mascot-mic` group rather than children, so `rotateY()` turned the housing while the face stayed flat. **This was an integration defect, not a prototype limitation.** Fixed in `5d72deb` by wrapping both in a `data-mascot-part="face"` group carrying its own reduced transform tier.

### 10.8 Design tokens preserved

| Prototype value | Role | Repo token |
| --- | --- | --- |
| `#120e0b` | page espresso | `--kuro-studio-bg` |
| `#f5efe6` | cream text | `--kuro-studio-ink` |
| `#f5be58` | gold halo | `--kuro-studio-gold` |
| `#38e8ff` | cyan eyes/signal | `--kuro-studio-cyan` |
| coral / `#c2552b` | primary CTA | `--kuro-studio-accent` |

The whole studio environment is **gradient-only** — radial key light, cyan rim, vertical falloff, plus a masked repeating-gradient "acoustic slat" texture at 1.8% opacity. **Zero image assets.** A second desktop (`min-width: 1024px`) variant shifts the key light from 50%/42% to 70%/47% so the mascot column receives it.

### 10.9 Page/feature reality matrix

| Feature | Reality |
| --- | --- |
| Episode generation | **SIMULATED** (fixed template) |
| AI calls / TTS / audio | **NOT IMPLEMENTED** |
| Captions / transcript sync | **SIMULATED** (single index) |
| Persistence | **NOT IMPLEMENTED** |
| Audio & transcript downloads | **NOT IMPLEMENTED** |
| Kuromate selection | **REAL** |
| Responsive layout | **REAL** |
| Mascot interaction | **REAL** |
| Speech bubbles | **REAL** (pure logic) |

**16 of 23 features are real; the 7 that are not are exactly the product's core value proposition.**

### 10.10 Readiness scores (1–5)

| Area | Score | Area | Score |
| --- | --- | --- | --- |
| Architecture | 3 | Error handling | 2 |
| Maintainability | 2 | Security | 4 |
| Type safety | 2 | Testability | 2 |
| Accessibility | 3 | **Production integration** | **1** |
| Responsive design | 4 | Documentation | 2 |
| Animation performance | 3 | **Mean** | **2.67** |

**Interpretation: a strong design prototype (visual/responsive ≈ 4) and a weak application (engine/testing/integration ≤ 2).** That split is the signature of a tool optimising for appearance.

### 10.11 Audit limitations

- The prototype was **never executed** — behaviour is inferred from code.
- No WebGL profiling; frame cost is reasoned, not measured.
- Real-device touch was not exercised.
- An early scan reported `â€”`/`â€™` sequences; re-checking with explicit UTF-8 decoding confirmed the files are **valid UTF-8** — that was PowerShell 5.1 console rendering, **not** file corruption.
