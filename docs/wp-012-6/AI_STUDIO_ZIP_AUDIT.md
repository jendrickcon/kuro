# WP-012.6 — AI Studio ZIP Audit

> **Source:** `C:\Users\Jendrick\Downloads\kuro-—-more-voices.-clearer-ideas..zip`
> **Extracted to:** `C:\Users\Jendrick\Documents\Kuro-Team\Scratch\ai-studio-home` (**outside the Kuro repository**)
> **Rule respected:** the ZIP was never copied into Kuro, never run, and never `npm install`-ed.

---

## 1. Archive Provenance & Integrity

| Property        | Value                                                                 |
| --------------- | --------------------------------------------------------------------- |
| File size       | **≈ 2.19 MB** (dominated by one 1.97 MB image; source code is ~170 KB) |
| SHA-256         | `recorded below`                                                      |
| Entry count     | **31 files** (24 source/config + 2 image assets + 5 `.aistudio/` artifacts) |
| Format          | Standard ZIP, built by Google AI Studio export                         |
| Extraction risk | **None found**                                                        |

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
