# WP-012.6 — Planning Handoff

> **Package:** `WP-012.6` — AI Studio Home, Dedicated Creation Flow, and Compiled Playback Architecture
> **Stage:** **PLANNING COMPLETE — awaiting owner approval.** No runtime source modified.
> **Branch:** `feat/wp-012-6-ai-studio-home-integration` (from `origin/main` @ `22098be`)

---

## 1. Status

**Planning complete. Owner review required before any implementation.**

| Gate | Result |
| --- | --- |
| Git state reconciled | ✅ `origin/main` = `22098be`; PR #10 **merged** |
| Production URL established | ✅ `https://kuro-two-sigma.vercel.app` (200); `kuro-enuhri` dead (404) |
| Working tree protected | ✅ Pre-existing edits preserved, unstaged; only `docs/wp-012-6/**` staged |
| ZIP audited outside repo | ✅ Extracted to `Documents\Kuro-Team\Scratch\ai-studio-home`; never run |
| ZIP safety | ✅ 0 traversal, 0 symlinks, 0 executables, 0 secrets, 0 network calls |
| Documentation gate | ✅ 8 documents written |
| Runtime implementation | ⛔ **Blocked on owner approval** |

---

## 2. Current State (verified)

| Item | Value |
| --- | --- |
| `origin/main` SHA | `22098be` |
| PR #10 | **MERGED** (confirmed via `origin/main` containment + GitHub) |
| Production URL | **`https://kuro-two-sigma.vercel.app`** (HTTP 200) |
| Dead URL | `https://kuro-enuhri.vercel.app` (404 `DEPLOYMENT_NOT_FOUND`) |
| Open PRs | none |
| Working tree | 4 modified `docs/wp-012-5/*` + untracked `docs/wp-013/` — **preserved, unstaged** |
| Baseline tests | **125 passing** (11 schema + 21 wav + 69 audio-queue + 24 experience) |
| Typecheck / Lint | exit 0 / exit 0 |

---

## 3. ZIP Audit Summary

| Property | Value |
| --- | --- |
| Size | ≈ 2.19 MB (1.97 MB is one unreferenced AI-generated image) |
| Framework | Vite 8 + React 19 (**not** Next.js) |
| Routing | none |
| Backend | none (`express` is a dead dependency) |
| 3D | `three` + `@types/three` (SPEC-excluded territory) |
| Network calls | **0** |
| Storage APIs | **0** |
| Secrets | **0** |
| Assets | 2 unreferenced images + 5 `.aistudio/` screenshots |
| License risk | LOW for code; **NON-TRIVIAL for images** (AI-generated, unreferenced) |

**Reuse map:** 2 reuse · 4 rebuild · 3 reference · 15 reject · 1 owner decision.

---

## 4. Product Decisions (locked in docs)

| Area | Decision |
| --- | --- |
| **Home** | Mascot-led dark studio; **no sample CTA**; one primary "Create episode"; Episodes + Continue listening conditional |
| **Create** | **Dedicated screen, not a modal**; back to Home; suggested topics; 2/3 hosts; Casual/Serious; Quick/Detailed; inline validation; draft preserved |
| **Sample Preview** | Moved to **Create** as tertiary action; zero provider calls preserved |
| **Mascot** | Refine the **existing `kuro-mascot-ident.tsx`** SVG (no Three.js); 9 locked grille rules; replaceable boundary |
| **Splash** | Preserved unchanged; 300 ms settle transition only |

### Mascot finding that changes the plan
Kuro **already has** a full inline-SVG mascot (`kuro-mascot-ident.tsx`, 388 lines) with the approved palette and a `mode="static"` path. Its grille is a 6-row × 3-column microphone crosshatch that **passes 4 of 9 locked rules** and **fails rules 1, 2, 8, 9** (not symmetric, >3 per side, columns cross the face). WP-012.6 therefore **refines** that component instead of creating new art. Because it is shared with the splash, `M5` owners approval is required.

---

## 5. Playback Plan Summary

| Metric | Measured today | Target |
| --- | --- | --- |
| Store commits per frame (hosted playback) | **1.000 (600 per 10 s)** | ≈ 0 from the clock |
| App-shell re-render during playback | ~60/s | **0** |
| Subtitle re-render | every frame | cue boundary only |
| Scrubber | 60 Hz | 4–10 Hz (full while dragging) |

**Root cause:** `syncClock()` calls `emit()` unconditionally; `resolveSnapshot()` rebuilds turns/batches arrays each frame; one global subscription feeds `setState` at the app shell.

**Recommendation:** hybrid of **A (narrow clock store) + B (immutable scene manifest) + D (per-batch compilation)**. **Not** video rendering.

---

## 6. Separate Audit Findings (owner classification required)

| # | Finding | Recommended home |
| --- | --- | --- |
| 1 | Dead production URL in README/ROADMAP + repo homepage | **Unnumbered P0 doc patch** |
| 2 | No app-level rate limiting on `/api/episodes` & `/api/tts` | **WP-016** (or P0) |
| 3 | No security headers in `next.config.ts` | **WP-016** |
| 4 | No `error.tsx` / `global-error.tsx` / `not-found.tsx` | **WP-016** |
| 5 | `/api/episodes` missing `maxDuration` | **WP-016** |
| 6 | Duplicate keys in `.env.local` | Post-demo cleanup (local only) |
| 7 | Legacy `episode-audio-queue-engine.ts` (2,605 lines) + dead `useEpisodeAudioQueue` | Post-demo cleanup, or folded into playback work |
| 8 | `lib/` → `hooks/` dependency inversion (`PlaybackStatus`, `getSegmentDurationMs`) | Post-demo cleanup |
| 9 | No React render tests | Optional, post-demo |
| 10 | `.gitattributes` (LF/CRLF doc churn) | Post-demo cleanup |
| 11 | `MODULE_TYPELESS_PACKAGE_JSON` test warnings | Post-demo cleanup |

---

## 7. Owner Decisions Required

| # | Decision | Default recommendation |
| --- | --- | --- |
| **1** | Approve Home experience (mascot-led, no sample CTA) | Approve |
| **2** | Approve dedicated Create screen | Approve |
| **3** | Approve Sample Preview placement on Create | Approve |
| **4** | Approve the 9 locked grille rules | Approve |
| **5** | Approve ZIP reuse/rebuild/reject map | Approve |
| **6** | Approve compiled-playback architecture | Approve |
| **7** | **Where does playback optimization live?** WP-012.6 vs WP-016 | **Recommend: pure manifest module in WP-012.6; clock migration in WP-016** |
| **8** | Approve canonical URL correction (`kuro-two-sigma`) | Approve |
| **9** | Approve separate P0 doc/security patch | Approve |
| **M1** | Refine existing `KuroMascotIdent` rather than wait for new art | Approve |
| **M5** | Grille refinement may change the **splash** too | Approve |

---

## 8. Git & PR

| Item | Value |
| --- | --- |
| Branch | `feat/wp-012-6-ai-studio-home-integration` |
| Base | `origin/main` @ `22098be` |
| Planning commit | `docs(wp-012.6): audit AI Studio reference and plan integration` |
| Files staged | `docs/wp-012-6/**` only |
| PR title | `feat(wp-012.6): integrate mascot-led Kuro home experience` |
| PR state | **Draft, OPEN** |
| `main` changed | **No** |
| Merge | **Never by the agent** |

---

## 9. Verification Performed

| Check | Result |
| --- | --- |
| `git status -sb` / `rev-parse` / `branch --contains` | Reconciled (§1 of reconciliation doc) |
| `gh pr view 10` / `gh pr list` | PR #10 merged; 0 open PRs |
| Domain `GET`/`HEAD` both hosts | 200 / 404 |
| Domain content markers | Title, tagline, `Welcome to Kuro`, sample CTA present |
| ZIP entry listing pre-extraction | 0 unsafe paths |
| ZIP security grep (8 pattern groups) | 0 risky hits |
| ZIP images inspected | 2 unreferenced, AI-generated |
| Baseline tests at `22098be` | 125 passing |
| Playback probe | 600/600 commits (probe deleted) |
| `git diff --check` on planning commit | pending commit |

---

## 10. Known Limitations

- `test:generation` (33) and `test:tts` (68) not re-run in planning — require live keys and spend quota.
- Playback re-render was measured with a deterministic fake audio driver, not a real browser profiler. Root cause is confirmed in source; actual React commit counts under a real browser are deferred to the implementation stage.
- Real device touch testing (scroll-over-mascot) cannot be done in planning.

---

WP-012.6 PLANNING AND ZIP AUDIT COMPLETE; DRAFT PR OPEN; RUNTIME INTEGRATION AWAITING OWNER APPROVAL.
