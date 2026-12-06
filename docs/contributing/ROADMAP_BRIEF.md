# Kuro Roadmap Brief (Deadline Dec 26, 2026 GMT+8)

**Production:** [kuro-two-sigma.vercel.app](https://kuro-two-sigma.vercel.app) · **Verified `main`:** `e33dd40` (fast-forwarded Dec 5, 2026; Phase 0 branch `docs/phase-0-roadmap-sync` created from it)

**Owner:** Jendrick (scope and merge authority). **Contributors:** the Owner, one collaborator, and AI agents. One branch per package from latest `origin/main`; every PR stays open for review and the Owner's merge; no force-pushes (see `CONTRIBUTING.md`).

## Merged Ledger (Complete [Verified])

| Package | PR | Scope |
| --- | --- | --- |
| `WP-001`–`WP-007` | setup commits | Product pitch, SPEC, UX specs, Zod contracts, Next.js skeleton, creation flow, player |
| `WP-008`–`WP-012` | PRs #1–#8 | Sprint verification, Gemini script engine, Deepgram Aura-2 primary TTS + Gemini fallback, Maya/Leo/Sam identities, batch compilation, WAV stitching, Sample Preview |
| `WP-012.5`–`WP-012.8` | #10, #11, #13, #14 | 5-screen workflow, Home mascot, Create & Kuromate Studio, directed Portrait Player |
| `WP-016` Phase 2 | #17 | Security headers, rate limiting, error pages, compiled playback (#12 closed as superseded) |
| docs / cleanup | #9, #15, #16 | WP-012.5 onboarding/roadmap sync, roadmap sync, unused legacy files removed |
| `WP-016.5` | #18 | Offline library (IndexedDB), `Download Video` MP4, three minute-based lengths |
| `WP-014` | #19 | Script quality, `playful` tone, custom spoken names, request deadlines |

## Decisions Locked (Dec 5, 2026)

1. **5 art styles** (add `pixel-art`, `claymation` to the existing three).
2. **Full plush mascot rebuild** (crochet/fur materials, plush physics, Studio Warm-Up room, breakout, async pill).
3. **PDF/DOCX upload approved** with a narrow SPEC exception (PDF first).
4. **Lengths:** ~1 min, ~2–3 min, ~4–5 min (`quick` / `detailed` / `deep`).
5. **Open contribution:** the Owner and one collaborator both contribute through PRs; the old per-person lane docs are retired in favor of the package-claim and version-control process in `CONTRIBUTING.md`.
6. **Deadline** is December 26, 2026 (GMT+8), confirmed by email.

## Open Packages

**Claim rule:** one human contributor per package. Name yourself in the package's draft PR (or tell the Owner) before starting, and check open branches and PRs first.

| WP | Scope | Branch |
| --- | --- | --- |
| **`WP-013A`** | Port the Kuromate SVG character system (cast × art × mood × mouth shape), 5 art styles, 5 backdrops, art-style motion math; map onto `studio-style.ts` and `Host`; check MP4 export parity | `feat/wp-013a-kuromate-art-styles` |
| **`WP-013B`** | Visual Monitor (4 templates, curated ~36 symbols) behind an adapter from the real `VisualCue`; `9:16` stage visuals on the real `compiled-playback` clock; episode thumbnails | `feat/wp-013b-visual-monitor-stage` |
| **`WP-013C`** | Full plush mascot: materials, physics, 5-click poof, cursor follow, Studio Warm-Up squish and breakout, async pill; honest count-based loading (no fake percentages); SVG fallback kept | `feat/wp-013c-plush-mascot` |
| **`WP-014.5`** | PDF upload → one episode first; `.docx` and 3-part series only if ahead; server-side extraction, size limits, untrusted text, Part 1 playable first | `feat/wp-014-5-document-upload` |
| **`WP-016.6`** | Length migration to ~1 / ~2–3 / ~4–5 min: schema, prompts, batch TTS time, route deadline, MP4 size; starts with a one-hour spike | `feat/wp-016-6-length-migration` |
| **`WP-016.7`** | PWA app shell (below) | `feat/wp-016-7-pwa-shell` |
| **`WP-012.9`** | Flagship Featured Sample (Student Commute → Meet Kuro) as judge demo and outage backup | `feat/wp-012-9-showcase-preview` |
| **`WP-015`** | Accessibility and responsive audit, Responsible-AI and privacy copy, regression QA, signed-out production smoke test, demo video, screenshots, README and Devpost copy | `release/wp-015-qa-submission` |

### Saving, exporting, and offline (current truth)

- **Already built:** `Save offline` / `Saved offline ✓` stores the episode and audio in IndexedDB (up to 10 episodes) on the Episodes page. `Download Video` (and audio and transcript in `⋯`) exports `.mp4` / `.wav` / `.txt` to the device.
- **Already works:** saved episodes survive closing the tab or browser (not in Incognito or after clearing site data) and replay with zero API calls, online or offline. A tab already open keeps working if Wi-Fi drops.
- **Missing (`WP-016.7`):** opening a fully closed site fresh in Airplane Mode fails because there is no service worker or manifest. Add a lightweight app-shell `public/sw.js` + manifest (about 30 minutes) that caches `/`, `_next/static/**`, and icons and never caches `/api/*`.

## Not Porting From the AI Studio Export

Vite scaffolding, the `.aistudio/` tree, unreferenced images, dead packages (`express`, `dotenv`), the debug drawer, mock episode data, and the timer-driven loading and fake playback clock. Stateful logic is rebuilt on `main`'s contracts.

## Schedule (safe plan; finishing early moves QA earlier)

| Dates | Work |
| --- | --- |
| Dec 5–6 | Phase 0 docs PR (this) |
| Dec 7–9 | `WP-013A` |
| Dec 10–11 | `WP-013B` |
| Dec 12–13 | `WP-013C` |
| Dec 14–15 | `WP-014.5` (PDF) |
| Dec 16–17 | `WP-016.6` + `WP-016.7`; `.docx` / series only if ahead |
| Dec 18 | `WP-012.9` showcase |
| Dec 19 | **Feature freeze** |
| Dec 19–22 | `WP-015` QA, demo video, Devpost |
| Dec 23–24 | Submit with buffer |
| Dec 25–26 | Emergency fixes only; deadline Dec 26 |

## Cut Order If Time Slips

`.docx` → 3-part series → PWA → art-style polish. Never cut: showcase, Responsible-AI and accessibility QA, demo video.

## Post-Hackathon

Live news/web retrieval, citations, quizzes, local LLMs, accounts and cloud save, Taglish pronunciation tuning, interactive 3D diorama studio.
