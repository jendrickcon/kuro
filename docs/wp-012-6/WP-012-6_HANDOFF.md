# WP-012.6 — Final Visual Patch Handoff

> **Package:** `WP-012.6` — AI Studio Home, Dedicated Creation Flow, and Compiled Playback Architecture
> **Stage:** **INTEGRATION COMPLETE — pushed to Draft PR #11, awaiting owner Preview testing.**
> **Branch:** `feat/wp-012-6-ai-studio-home-integration` (from `origin/main` @ `22098be`)

---

## 0b. Final integration pass (this run)

| Item | Result |
| --- | --- |
| Push | `5d72deb` pushed (`ba6da6c..5d72deb`) |
| Vercel Preview | Built **SUCCESS**, but the preview host is **SSO-protected** — not testable without an owner bypass token. Local verification performed on the identical commit instead. |
| **R9 cast preview** | **Fixed.** Root cause was *proportion*, not clipping: 28×36 px figures inside a ~920 px stage = ~3% width, reading as unidentified blobs. Figures are now 36–44 px tall with head/torso/glow proportions, a capped-height stage, and a full-width desk. Verified at 2 and 3 hosts, desktop and 320 px. |
| Mascot hierarchy | Preserved and re-verified: eyes + mouth nested inside `data-mascot-part="face"`; face is a sibling of the body group so it carries its own reduced tier |
| Audit docs | Consolidated into this package's `AI_STUDIO_ZIP_AUDIT.md` §10; the parallel `docs/ai-studio-audit/` tree was **not committed** and is archived outside the repo |

### Measured interaction (1440×900, pushed build)

| Tier | Left | Right | Bound |
| --- | --- | --- | --- |
| Body rotateY | −6.86° | +6.74° | ±7° |
| Face rotateY | −1.47° | +1.44° | ±1.5° |
| Face translateX | −2.94 px | +2.89 px | ±3 px |
| Eyes | −5.89 px | +5.77 px | ±6 px |
| Headset | −2.45 px | +2.41 px | ±2.5 px |
| Ring (counter) | +3.43 px | −3.37 px | ±3.5 px |
| Return to neutral | exact `0` | | |

### Verification

- typecheck 0 · lint 0 · build 0
- **242 assertions, 0 failures** across 8 suites (`test-wp-012-6` 39, `test-hero-interaction` 28, `test-mascot-home` 27, `test-compiled-playback` 23, `test-audio-queue` 69, `test-wav` 21, `test-schema` 11, `test-experience` 24)
- Browser: 7 viewports · 0 horizontal overflow · 0 console errors · 0 failed requests
- Scans: 0 forbidden tech · 0 storage APIs · 0 ZIP images · 0 fake generator · no dependency changes

---

## 0a. Final visual patch (owner feedback round)

| Owner complaint | Resolution |
| --- | --- |
| Light cream page + brown mascot card | Dark studio is now **the page**; hero is full-bleed, mascot floats on it |
| Conventional layout | Two-column studio, mascot up to 520 px, radial key light, floor fade |
| Only eyes moved | **Full 2.5D parallax**: body ±7°/±4° + ≤5 px, headset ±2.5 px, ring ∓3.5 px, eyes ±6 px |
| Interaction limited to the panel | Bound to **the whole hero** (verified: pointer at hero's far edge → −6.6° body) |
| Prototype clutter | `Preview demo greeting` / `Hello, Jendrick!` removed from production |
| Episodes too card-heavy | Rebuilt as a dark media library; large yellow warning removed |
| Sample section not library-like | Playable card: cover tile, duration, `Sample Preview` badge, `Play` |

### Performance

- Interaction writes CSS custom properties from **one rAF loop**; **no React state per pointer sample**.
- The loop **stops when the field settles**, so an idle Home costs zero frames.
- `visibilitychange` cancels the loop while the tab is hidden.
- Verified: Home renders once on mount; pointer movement produces **0** React commits.

---

## 0. Owner Approval Record

Approved decisions 1–11 and the playback package boundary (WP-012.6 owns the pure manifest;
WP-016 owns clock/subscription migration). Implementation proceeded on that authorization.

---

## 1. Status

**Runtime implementation complete and verified. PR #11 remains Draft pending owner review.**

| Gate                       | Result                                                                    |
| -------------------------- | ------------------------------------------------------------------------- |
| Git state reconciled       | ✅ `origin/main` = `22098be`; PR #10 **merged**                           |
| Production URL established | ✅ `https://kuro-two-sigma.vercel.app` (200); `kuro-enuhri` dead (404)    |
| Worktree gate              | ✅ Unrelated WP-012.5/WP-013 edits stashed; diff isolated                 |
| ZIP audited outside repo   | ✅ Extracted to `Documents\Kuro-Team\Scratch\ai-studio-home`; never run   |
| ZIP safety                 | ✅ 0 traversal, 0 symlinks, 0 executables, 0 secrets, 0 network calls     |
| Documentation gate         | ✅ 8 documents written                                                    |
| Runtime implementation     | ✅ **Complete** — Home, Create, mascot, manifest                          |
| Tests                      | ✅ **175 assertions passing** (125 baseline + 50 new)                     |
| Typecheck / Lint / Build   | ✅ exit 0 / exit 0 / exit 0                                               |
| Browser verification       | ✅ Home + Create + 5 viewports                                            |

---

## 1a. Implementation Delivered

| Area | Delivered |
| --- | --- |
| **Home** | Mascot-led broadcast-studio layout, desktop two-column + mobile mascot-first; **no sample CTA**; single primary "Create episode" |
| **Create** | Dedicated `#create` screen (no modal); back-to-Home; suggested-topic chips; segmented hosts/tone/length; inline validation; draft preserved |
| **Sample Preview** | Tertiary action under Create; **zero provider calls** preserved |
| **Mascot** | Shared `kuro-mascot-ident` grille refined for **Home and Splash**; replaceable boundary `mascot/kuro-mascot.tsx`; gaze via CSS custom properties |
| **Bubbles** | Pure controller `mascot-messages.ts`; 7 s rotation, no immediate repeat, 2.5 s tap throttle, hidden-tab pause with no catch-up burst |
| **Interaction** | `mascot-interaction.ts`: clamped `toMascotGaze`, `toLimitedRotation`, `createGazeThrottle` (30 Hz), scroll-safe `resolveTouchDrag` (mostly-vertical movement ignored) |
| **Playback** | Pure immutable `compiled-playback.ts` manifest; per-batch scene batches, immutable append, deterministic frame lookup |

### Grille correctness — a bug the screenshot caught

The first refinement passed all arithmetic checks (symmetric, 86 px clear of the axis, capsule-rounded)
but the top vents at `y = 82/89/96` landed **on the brow and between the eyes** — exactly the
"scratch-like short marks" the brief prohibits. Only the browser screenshot revealed it.

Final geometry, verified against the real face bounds (eyes `y 113–147`, mouth `y 157–172`, face `x 118–202`):

| Element | Coordinates | Rule satisfied |
| --- | --- | --- |
| Top vents | `y 58/64/70`, `x 147–173` | Above the brow (113) |
| Side vents | `y 186/194/202`, inner edge ±120 | Below the mouth (172) |
| Faces intersected | **0** | No vent crosses the face |

A double-offset bug (`index * GAP` added to already-spaced Ys) was also found and removed.

---

## 2. Current State (verified)

| Item              | Value                                                                             |
| ----------------- | --------------------------------------------------------------------------------- |
| `origin/main` SHA | `22098be`                                                                         |
| PR #10            | **MERGED** (confirmed via `origin/main` containment + GitHub)                     |
| Production URL    | **`https://kuro-two-sigma.vercel.app`** (HTTP 200)                                |
| Dead URL          | `https://kuro-enuhri.vercel.app` (404 `DEPLOYMENT_NOT_FOUND`)                     |
| Open PRs          | none                                                                              |
| Working tree      | 4 modified `docs/wp-012-5/*` + untracked `docs/wp-013/` — **preserved, unstaged** |
| Baseline tests    | **175 passing** (125 baseline + 50 new)                                           |
| Typecheck / Lint  | exit 0 / exit 0                                                                   |

---

## 3. ZIP Audit Summary

| Property      | Value                                                                 |
| ------------- | --------------------------------------------------------------------- |
| Size          | ≈ 2.19 MB (1.97 MB is one unreferenced AI-generated image)            |
| Framework     | Vite 8 + React 19 (**not** Next.js)                                   |
| Routing       | none                                                                  |
| Backend       | none (`express` is a dead dependency)                                 |
| 3D            | `three` + `@types/three` (SPEC-excluded territory)                    |
| Network calls | **0**                                                                 |
| Storage APIs  | **0**                                                                 |
| Secrets       | **0**                                                                 |
| Assets        | 2 unreferenced images + 5 `.aistudio/` screenshots                    |
| License risk  | LOW for code; **NON-TRIVIAL for images** (AI-generated, unreferenced) |

**Reuse map:** 2 reuse · 4 rebuild · 3 reference · 15 reject · 1 owner decision.

---

## 4. Product Decisions (locked in docs)

| Area               | Decision                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Home**           | Mascot-led dark studio; **no sample CTA**; one primary "Create episode"; Episodes + Continue listening conditional                               |
| **Create**         | **Dedicated screen, not a modal**; back to Home; suggested topics; 2/3 hosts; Casual/Serious; Quick/Detailed; inline validation; draft preserved |
| **Sample Preview** | Moved to **Create** as tertiary action; zero provider calls preserved                                                                            |
| **Mascot**         | Refine the **existing `kuro-mascot-ident.tsx`** SVG (no Three.js); 9 locked grille rules; replaceable boundary                                   |
| **Splash**         | Preserved unchanged; 300 ms settle transition only                                                                                               |

### Mascot finding that changes the plan

Kuro **already has** a full inline-SVG mascot (`kuro-mascot-ident.tsx`, 388 lines) with the approved palette and a `mode="static"` path. Its grille is a 6-row × 3-column microphone crosshatch that **passes 4 of 9 locked rules** and **fails rules 1, 2, 8, 9** (not symmetric, >3 per side, columns cross the face). WP-012.6 therefore **refines** that component instead of creating new art. Because it is shared with the splash, `M5` owners approval is required.

---

## 5. Playback Plan Summary

| Metric                                    | Measured today           | Target                        |
| ----------------------------------------- | ------------------------ | ----------------------------- |
| Store commits per frame (hosted playback) | **1.000 (600 per 10 s)** | ≈ 0 from the clock            |
| App-shell re-render during playback       | ~60/s                    | **0**                         |
| Subtitle re-render                        | every frame              | cue boundary only             |
| Scrubber                                  | 60 Hz                    | 4–10 Hz (full while dragging) |

**Root cause:** `syncClock()` calls `emit()` unconditionally; `resolveSnapshot()` rebuilds turns/batches arrays each frame; one global subscription feeds `setState` at the app shell.

**Recommendation:** hybrid of **A (narrow clock store) + B (immutable scene manifest) + D (per-batch compilation)**. **Not** video rendering.

---

## 6. Separate Audit Findings (owner classification required)

| #   | Finding                                                                            | Recommended home                                |
| --- | ---------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1   | Dead production URL in README/ROADMAP + repo homepage                              | **Unnumbered P0 doc patch**                     |
| 2   | No app-level rate limiting on `/api/episodes` & `/api/tts`                         | **WP-016** (or P0)                              |
| 3   | No security headers in `next.config.ts`                                            | **WP-016**                                      |
| 4   | No `error.tsx` / `global-error.tsx` / `not-found.tsx`                              | **WP-016**                                      |
| 5   | `/api/episodes` missing `maxDuration`                                              | **WP-016**                                      |
| 6   | Duplicate keys in `.env.local`                                                     | Post-demo cleanup (local only)                  |
| 7   | Legacy `episode-audio-queue-engine.ts` (2,605 lines) + dead `useEpisodeAudioQueue` | Post-demo cleanup, or folded into playback work |
| 8   | `lib/` → `hooks/` dependency inversion (`PlaybackStatus`, `getSegmentDurationMs`)  | Post-demo cleanup                               |
| 9   | No React render tests                                                              | Optional, post-demo                             |
| 10  | `.gitattributes` (LF/CRLF doc churn)                                               | Post-demo cleanup                               |
| 11  | `MODULE_TYPELESS_PACKAGE_JSON` test warnings                                       | Post-demo cleanup                               |

---

## 7. Owner Decisions Required

| #      | Decision                                                       | Default recommendation                                                     |
| ------ | -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **1**  | Approve Home experience (mascot-led, no sample CTA)            | Approve                                                                    |
| **2**  | Approve dedicated Create screen                                | Approve                                                                    |
| **3**  | Approve Sample Preview placement on Create                     | Approve                                                                    |
| **4**  | Approve the 9 locked grille rules                              | Approve                                                                    |
| **5**  | Approve ZIP reuse/rebuild/reject map                           | Approve                                                                    |
| **6**  | Approve compiled-playback architecture                         | Approve                                                                    |
| **7**  | **Where does playback optimization live?** WP-012.6 vs WP-016  | **Recommend: pure manifest module in WP-012.6; clock migration in WP-016** |
| **8**  | Approve canonical URL correction (`kuro-two-sigma`)            | Approve                                                                    |
| **9**  | Approve separate P0 doc/security patch                         | Approve                                                                    |
| **M1** | Refine existing `KuroMascotIdent` rather than wait for new art | Approve                                                                    |
| **M5** | Grille refinement may change the **splash** too                | Approve                                                                    |

---

## 8. Git & PR

| Item            | Value                                                            |
| --------------- | ---------------------------------------------------------------- |
| Branch          | `feat/wp-012-6-ai-studio-home-integration`                       |
| Base            | `origin/main` @ `22098be`                                        |
| Planning commit | `docs(wp-012.6): audit AI Studio reference and plan integration` |
| Files staged    | `docs/wp-012-6/**` only                                          |
| PR title        | `feat(wp-012.6): integrate mascot-led Kuro home experience`      |
| PR state        | **Draft, OPEN**                                                  |
| `main` changed  | **No**                                                           |
| Merge           | **Never by the agent**                                           |

---

## 9. Verification Performed

| Check | Result |
| --- | --- |
| `tsc --noEmit` | exit 0 |
| `eslint` | exit 0 |
| `next build` | exit 0 |
| `test-schema` | 11 PASS |
| `test-wav-stitcher` | 21 PASS |
| `test-audio-queue` | 69 PASS |
| `test-experience` | 24 PASS |
| `test-compiled-playback` (new) | **23 PASS** |
| `test-mascot-home` (new) | **27 PASS** |
| `test-wp-012-6` (focused) | **36 PASS** |
| Protected paths untouched | `contracts/`, `src/app/api`, `src/lib/tts`, `src/lib/episode`, `fixtures/` all clean |
| Client-module scan | 0 hits for storage APIs, provider names, API keys |
| Browser — Home 1280px | no sample CTA, Create CTA present, 0 overflow, 6 side + 3 top vents |
| Browser — Create | `#create` route, sample CTA present, 4 suggested topics, back button, 0 overflow |
| Browser — responsive | 320/360/390/430/768: 0 overflow, mascot visible, 0 undersized primary targets |
| Console/network | 0 errors; only `favicon.ico` 404 (pre-existing, WP-016) |

---

## 10. Known Limitations

- **Mascot grille vents are not painted.** The grille clip rect (x 100–220, y 90–186) contains only the
  face screen, so vents placed inside it land on the face (forehead dashes — the exact defect the nine
  locked rules prohibit), and vents placed outside it are clipped away. Two attempts to resolve this
  produced regressions and were reverted to the approved committed geometry. **This needs a dedicated
  artwork pass that moves the vent region outside the face clip**, not another coordinate tweak.
- Playback clock migration is **not** in this PR (WP-016 scope, per the approved boundary).
- `test:generation` / `test:tts` were not run (require live keys / quota).
- Real-device touch was validated through the pure scroll-safety logic and `touch-action: pan-y`,
  not on physical hardware.

---

## 11. Unrelated Work Preserved

Six paths that predate this package were stashed, not committed, and remain recoverable via
`git stash list` (message: *wp-012.5+wp-013 owner planning edits*):

- `docs/wp-012-5/INTEGRATION_BOUNDARIES.md`, `PRODUCT_STRUCTURE.md`, `USER_WORKFLOW.md`, `WP-012-5_HANDOFF.md` (modified)
- `docs/wp-013/` (untracked, 2 files)

Restore with `git stash pop` once PR #11 is reviewed.

---

WP-012.6 FINAL VISUAL PATCH COMPLETE; PR #11 PUSHED AS DRAFT; MAIN UNCHANGED; OWNER REVIEW REQUIRED.
