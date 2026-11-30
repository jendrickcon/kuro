# WP-012.6 — Current State Reconciliation

> **Package:** `WP-012.6` — AI Studio Home, Dedicated Creation Flow, and Compiled Playback Architecture
> **Branch:** `feat/wp-012-6-ai-studio-home-integration`
> **Base:** `origin/main` @ `22098be`
> **Stage:** **Planning only.** No runtime source has been modified.
> **Authority rule:** GitHub + `origin/main` are authoritative. A local commit object existing is never evidence of a merge.

This document re-verifies every conclusion from the previous (WP-012.5-era) audit before any file is touched. Several prior findings were **stale because the local clone was stale**, not because the claims were wrong when written.

---

## 1. Authoritative Git State (refreshed 2026-11-28)

Commands run against `C:\Users\Jendrick\HACKATHON PROJECT`:

```powershell
git status -sb
git remote -v
git fetch origin --prune
git branch --show-current
git rev-parse HEAD
git rev-parse main
git rev-parse origin/main
git log --oneline --decorate --graph --all -n 30
git branch -a --contains 22098be49e523290ee8840d302909712e0fc4a8c
```

| Item | Verified value |
| --- | --- |
| Remote | `origin` → `https://github.com/jendrickcon/kuro` |
| Working branch at audit start | `feat/wp-012-5-experience-architecture` @ `e9bfc40` |
| **`origin/main` (authoritative)** | **`22098be`** — `merge: WP-012.5 five-screen experience architecture (#10)` |
| **Local `main`** | `fe21cf1` — **stale, behind `origin/main`** |
| `22098be` reachable from `origin/main` | **Yes** |
| `22098be` reachable from local `main` | **No** |
| Open pull requests | **None** |
| Stashes | **None** |

### The conflict, resolved
The previous audit reported "`22098be` exists but **no branch contains it**" and therefore flagged the merge as unproven. That observation was **literally true of the local clone at the time**, because `git fetch` had not been run and local `main` was pinned to `fe21cf1`. After fetching:

- `origin/main` **is** `22098be`.
- `origin/main` **does** contain the full WP-012.5 implementation (`home-screen.tsx`, `splash-screen.tsx`, `kuro-mascot-ident.tsx`, `session-episodes-screen.tsx`, `use-session-episodes.ts`, `session-episode-store.ts`, `docs/wp-012-5/**`).
- **PR #10 is genuinely merged.**

**Classification: `RESOLVED`** — not because the prior audit invented anything, but because it measured a stale baseline. This is exactly the failure mode the WP-012.6 brief warned about, and it is now corrected.

---

## 2. Canonical Production Deployment (new finding)

The previous audit tested `https://kuro-enuhri.vercel.app` and received `404 / DEPLOYMENT_NOT_FOUND`. The owner's screenshots used a different host. Both were tested with `GET`/`HEAD` only — **no provider requests were sent**.

| URL | HTTP status | Redirects | Verdict |
| --- | --- | --- | --- |
| `https://kuro-two-sigma.vercel.app/` | **200** | 0 | **CURRENT / CANONICAL** |
| `https://kuro-enuhri.vercel.app/` | **404** (`X-Vercel-Error: DEPLOYMENT_NOT_FOUND`) | 0 | **DEAD** |

Content verification on `kuro-two-sigma` (static HTML, no auth):

- `<title>` renders the approved brand copy.
- Tagline `More voices. Clearer ideas.` present.
- `Welcome to Kuro` Home heading present.
- WP-012.5 Home marker `Try a sample episode` present — **the exact thing WP-012.6 will change.**
- `/_next/static/*` assets resolve.
- `GET /api/episodes` and `GET /api/tts` return non-200 method/validation responses (routes exist); **no POST was sent**, so no quota was spent.
- `robots.txt` and `favicon.ico` return 404 (unchanged from prior audit; see Separate Findings).

**P0 documentation defect:** the GitHub repository homepage URL and `README.md` still point at the **dead** `kuro-enuhri` host. The brief forbids doc changes outside `docs/wp-012-6/**` during planning, so it is recorded here and escalated as an owner decision. **Canonical URL: `https://kuro-two-sigma.vercel.app`.**

---

## 3. Dirty Worktree Resolution

The brief requires classification before any branch work. At audit start the worktree held:

| Path | Status | Classification | Preservation |
| --- | --- | --- | --- |
| `docs/wp-012-5/INTEGRATION_BOUNDARIES.md` | modified | WP-012.5 post-merge doc edits | left in place, unstaged |
| `docs/wp-012-5/PRODUCT_STRUCTURE.md` | modified | same | left in place, unstaged |
| `docs/wp-012-5/USER_WORKFLOW.md` | modified | same | left in place, unstaged |
| `docs/wp-012-5/WP-012-5_HANDOFF.md` | modified | same | left in place, unstaged |
| `docs/wp-013/` | untracked | **planning-only WP-013 material** (Lucky's lane) | **left untracked, untouched** |

**Policy applied:** nothing was deleted, stashed, committed, or moved. Local edits were preserved across `git checkout` because the incoming commit did not touch those files.

> **Note on the original plan.** The first safety attempt used a separate `git worktree` to avoid touching this tree at all. That worktree (`Documents\Kuro-Team\Scratch\kuro-origin-main`) was **removed** because the tooling workspace cannot write outside the repository root. The branch was therefore created directly from `origin/main` in place, after confirming (a) no stash existed that could be orphaned and (b) the modified files were identical content across both commits. This is recorded for transparency.

**Result:** branch `feat/wp-012-6-ai-studio-home-integration` is at `22098be` with the five pre-existing paths still visible as modified/untracked and **not staged**. WP-012.6 commits will stage **only** `docs/wp-012-6/**`.

---

## 4. Re-classified Previous-Audit Findings

| # | Prior finding | Classification | Evidence / note |
| --- | --- | --- | --- |
| 1 | PR #10 not merged / ambiguous | **RESOLVED** | `origin/main` = `22098be`, contains all WP-012.5 files |
| 2 | Production URL returns 404 | **PARTIALLY RESOLVED** | `kuro-enuhri` dead; **`kuro-two-sigma` live (200)** |
| 3 | README/ROADMAP dead URL + wrong SHA | **STILL VALID — owner decision** | Not edited this stage; §5 |
| 4 | Dirty worktree | **RESOLVED (isolated)** | Pre-existing edits preserved, unstaged |
| 5 | `/api/episodes` has no `maxDuration` | **STILL VALID** | Only `/api/tts` declares `runtime="nodejs"`, `maxDuration=30` |
| 6 | Missing security headers | **STILL VALID** | `next.config.ts` = `reactStrictMode` only |
| 7 | Missing `error.tsx`/`global-error.tsx`/`not-found.tsx` | **STILL VALID** | `src/app` has `layout.tsx`, `page.tsx`, `globals.css`, `api/**` |
| 8 | Duplicate keys in `.env.local` | **STILL VALID — local hygiene** | Not tracked in repo |
| 9 | No application-level rate limiting | **STILL VALID** | Neither route throttles |
| 10 | Legacy audio queue dead code | **STILL VALID** | `episode-audio-queue-engine.ts` (2,605 lines) used only for `createTtsSessionCircuit` + types; `useEpisodeAudioQueue` has no callers |
| 11 | Playback re-renders at ~60 FPS | **STILL VALID — now MEASURED** | §6 |
| 12 | Missing focus management / skip link | **STILL VALID** | No skip link; no focus move on screen change |
| 13 | Test counts | **REFRESHED** | 11 + 21 + 69 + 24 = **125 passing** at `22098be` |

---

## 5. Documentation Status Defects (owner decision, not fixed here)

| File | Claim | Reality |
| --- | --- | --- |
| `README.md` (Live Production link) | `kuro-enuhri.vercel.app` | **404.** Canonical is `kuro-two-sigma.vercel.app` |
| `README.md` (status line) | verified on `main` at an older short SHA | `origin/main` is `22098be` |
| `docs/contributing/ROADMAP_BRIEF.md` (header) | older SHA + `kuro-enuhri` | Same two staleness issues |
| `docs/contributing/ROADMAP_BRIEF.md` (table) | `WP-012.5` = `Next` | Merged at `22098be` |
| GitHub repo homepage | `kuro-enuhri` | Should be `kuro-two-sigma` |

These are **P0 documentation accuracy** items, excluded from this stage per the brief and escalated as **owner decision 7**.

---

## 6. Playback Re-render: Measured Evidence

The brief requires measurement before design. A temporary probe was written, run, and **deleted** (confirmed: `git status` returned to its exact prior state). It drove the real `createSessionEpisodeStore` + `createEpisodeBatchCompiler` with a deterministic fake audio driver and counted emissions.

**Scenario B — hosted episode, 600 `syncClock()` calls (= 10 s at 60 Hz):**

| Metric | Measured |
| --- | --- |
| Store emissions (→ one React `setState` each) | **600** |
| **Store commits per frame** | **1.000** |
| Compiler emissions | 600 |

**Root cause chain (verified in source):**

1. `useSessionEpisodes` runs a `requestAnimationFrame` loop while playing and calls `controller.syncClock()` every frame.
2. `syncClock` (`episode-batch-compiler.ts:1456`) recomputes `elapsedMs`, resolves the timeline index, and calls **`emit()` unconditionally — no change detection**.
3. `emit()` calls `resolveSnapshot()`, which rebuilds the **entire** snapshot — including `turns.map(...)` and `batches.map(...)` — on every frame.
4. The store subscription in `useSessionEpisodes` does `setState(next)` on every emission.
5. `KuroAppShell` re-renders; because the `state` object identity changed, the mounted screen (`EpisodePlayer`) re-renders in full.

**Consequence:** the whole application shell is reconciled ~60×/second during playback even though almost nothing changes visually.

**Scenario A (Sample Preview):** `syncClock` is an explicit no-op for sample episodes (`if (… || isSamplePreview) return;`), so the sample path emits **0** clock-driven commits. The defect is **live-playback only** — exactly the demo path that matters.

**Conclusion:** the owner's concern is **correct and now quantified**. `COMPILED_PLAYBACK_PLAN.md` addresses this measured root cause.

---

## 7. Baseline Verification at `22098be`

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `npx tsc --noEmit` | **exit 0** |
| Lint | `npx eslint` | **exit 0** |
| Schema | `node scripts/test-schema.mjs` | **11 PASS** |
| WAV stitcher | `node scripts/test-wav-stitcher.mjs` | **21 PASS** |
| Audio queue | `node scripts/test-audio-queue.mjs` | **69 PASS** |
| Experience | `node scripts/test-experience.mjs` | **24 PASS** |

`test:generation` (33) and `test:tts` (68) were **not run** — both require live provider keys and spend quota. Deferred to the implementation stage or an approved mocked run.

> **Tooling note:** `node scripts/test-experience.mjs` emits harmless `MODULE_TYPELESS_PACKAGE_JSON` warnings on stderr. PowerShell surfaces these as a `NativeCommandError`, making the command look failed. The suite itself reports 24/24 PASS with exit status 0 when stderr is separated. Not a test failure. (Tracked as a deferred cleanup item.)

**Total locally verified baseline: 125 assertions passing at `22098be`.**

---

## 8. Summary

- **Main SHA:** `22098be` (`origin/main`, authoritative)
- **PR #10:** **MERGED** (confirmed against GitHub + `origin/main`)
- **Canonical production URL:** `https://kuro-two-sigma.vercel.app` (200)
- **Dead URL:** `https://kuro-enuhri.vercel.app` (404)
- **Open PRs:** none
- **Working tree:** pre-existing edits preserved and unstaged; WP-012.6 stages only `docs/wp-012-6/**`
- **Baseline tests:** 125 passing
- **Playback defect:** measured at **1.000 store commit per frame**
