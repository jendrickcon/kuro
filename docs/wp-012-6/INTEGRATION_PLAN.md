# WP-012.6 — Integration Plan

> Maps every reusable AI Studio concept to a concrete Kuro file. **Planning only** — nothing below has been implemented yet.

---

## 1. Current Kuro Files In Play

| Kuro file | Current role | WP-012.6 action |
| --- | --- | --- |
| `src/components/kuro/kuro-app-shell.tsx` | 5-screen orchestrator, owns form state | **Adapt** — remove Home sample handler wiring, keep draft state |
| `src/components/kuro/home-screen.tsx` | Card-stack Home | **Rewrite** — mascot-led composition |
| `src/components/kuro/creation-form.tsx` | Creation form | **Adapt** — add suggested topics, sample CTA, sticky submit |
| `src/components/kuro/app-navigation.tsx` | Top + bottom nav | **Preserve** |
| `src/components/kuro/splash-screen.tsx` | Splash ident | **Preserve** |
| `src/components/kuro/kuro-mascot-ident.tsx` | Splash mascot SVG | **REFINE grille + reuse on Home** |
| `src/components/kuro/generation-status.tsx` | Preparation screen | **Preserve** |
| `src/components/kuro/player/*` | Portrait player | **Preserve** (playback optimization is separate) |
| `src/components/kuro/session-episodes-screen.tsx` | Session list | **Preserve** |
| `src/hooks/use-session-episodes.ts` | Store root | **Preserve** (optimization touches it only if approved) |
| `src/lib/experience/navigation.ts` | Screen resolution | **Preserve** — no new screens |
| `contracts/episode.schema.ts` | Zod contract | **UNTOUCHED** |
| `src/app/api/**`, `src/lib/tts/**`, `src/lib/episode/**` | Backend | **UNTOUCHED** |

---

## 2. New Kuro Files (proposed)

| New file | Purpose | Source idea |
| --- | --- | --- |
| `src/components/kuro/mascot/kuro-mascot.tsx` | Replaceable boundary wrapping KuroMascotIdent | Boundary idea from `KuroMascot3D` |
| `src/components/kuro/mascot/speech-bubble.tsx` | Presentational bubble | `SpeechBubble.tsx` |
| `src/lib/experience/mascot-messages.ts` | Pure message controller | `kuro-mascot-messages.ts` |
| `src/lib/experience/mascot-interaction.ts` | Clamped, scroll-safe gaze | `pointer-tracker.ts` |
| `src/components/kuro/create/suggested-topics.tsx` | Chip row | New |
| `src/lib/experience/compiled-playback.ts` | Manifest + pure frame resolver | **New (Option B)** |
| `src/lib/experience/playback-clock-store.ts` | Narrow clock store | **New (Option A)** |

---

## 3. ZIP → Kuro Mapping

| ZIP file | Kuro destination | Decision | Notes |
| --- | --- | --- | --- |
| `KuroHomeLanding.tsx` | `home-screen.tsx` | **ADAPT → rewrite** | Composition only; keep Kuro flow |
| `KuroMascot3D.tsx` | `mascot/kuro-mascot*.tsx` | **REBUILD** | Drop Three.js; keep state model |
| `KuroMascotFallback.tsx` | `kuro-mascot-ident.tsx` (existing) | **ADAPT grille** | Existing SVG already satisfies rules 4,5,6,7 |
| `SpeechBubble.tsx` | `mascot/speech-bubble.tsx` | **REBUILD** | Pure presentational |
| `kuro-mascot-messages.ts` | `lib/experience/mascot-messages.ts` | **REBUILD** | New copy; no "sample" category |
| `pointer-tracker.ts` | `lib/experience/mascot-interaction.ts` | **REBUILD** | Scroll-safe; CSS vars; ≤30 Hz |
| `types/kuro-mascot.ts` | inside boundary file | **REUSE/ADAPT** | `MascotState` union |
| `kuro-mascot-geometry.ts` | *(none)* | **OWNER DECISION** | 3D only; not needed for SVG path |
| `EpisodeViews.tsx` | `creation-form.tsx` | **REJECT structure**, reuse field ideas | Modal → dedicated screen |
| `PrototypeControlsDrawer.tsx` | *(none)* | **REJECT** | Dev-only |
| `kuro-episodes-data.ts` | *(none)* | **REJECT** | Use `@/lib/episode/fixtures` |
| `index.css`, `App.tsx`, `main.tsx`, Vite config, `index.html`, `metadata.json`, `.aistudio/**`, images, `bun.lock`, `README.md` | *(none)* | **REJECT** | Scaffolding / unreferenced assets |

---

## 4. Boundaries That Must Not Move

| Boundary | Rule |
| --- | --- |
| `contracts/episode.schema.ts` | **No change.** Any needed change = **stop**. |
| `src/app/api/**` | **No change.** |
| `src/lib/episode/**` | **No change.** |
| `src/lib/tts/**` | **No change** in WP-012.6 unless playback optimization is approved (limited to `episode-batch-compiler.ts` change detection). |
| Provider behavior | Deepgram/Gemini selection, identity mapping, fallbacks all unchanged. |
| Sample Preview | Must remain **zero provider calls**. |
| `NO AUDIO, NO ADVANCE` | Unchanged. |
| Storage | No `localStorage`/`sessionStorage`/`indexedDB`. |
| Secrets | No key or `NEXT_PUBLIC_*` in client code. |

---

## 5. Sequencing (post-approval)

```
1. (optional) compiled-playback pure module + tests        — inert, no UI effect
2. mascot boundary + static SVG                             — Home renders it
3. mascot interaction (gaze) + reduced-motion guard         — CSS vars only
4. message controller + bubble                              — pure logic + view
5. Home rewrite                                             — removes sample CTA
6. Create screen: suggested topics + sample CTA + sticky CTA
7. shell wiring                                             — remove Home sample handler
8. (optional) playback clock migration                      — if owner includes it
9. verification, browser matrix, docs handoff
```

Steps 1, 2, 3, 4, 6 are independent and can be reviewed in isolation.

---

## 6. Risk Register

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Mascot SVG bloats bundle | Low | Inline SVG < ~8 KB; no image assets |
| Gaze tracking jank on low-end | Medium | CSS vars, ≤30 Hz, static fallback |
| Touch blocks scroll | Medium | `touch-action: pan-y`, no `preventDefault`, test on device matrix |
| Removing Home sample CTA breaks a test | **High (expected)** | Update `test:experience` assertions deliberately |
| Playback change desyncs audio | Medium | Migration in isolated steps; re-measure; revert per file |
| Draft loss on navigation | Low | Draft stays in `KuroAppShell` state; explicit test |

---

## 7. Verification Matrix (implementation stage)

**Viewports:** 320×640 · 360×800 · 390×844 · 430×932 · 768×1024 · 1280×800 · 1440×900 · 150% zoom.

**Per viewport:** no horizontal overflow; mascot visible and proportioned; one primary CTA; no sample CTA on Home; sample CTA on Create; keyboard does not cover Generate; touch scroll works over the mascot.

**Commands:** `typecheck`, `lint`, `test:schema`, `test:wav`, `test:audio-queue`, `test:experience`, `build`, `git diff --check` (+ `test:generation`/`test:tts` only with owner-approved spend).

---

## 8. Definition of Done

- Home is mascot-led and contains **no** sample CTA.
- Create is a dedicated screen with suggested topics and the sample CTA.
- All runtime invariants in §4 hold.
- Baseline 125 tests pass plus the new focused tests.
- Browser matrix clean.
- Docs updated; handoff written.
