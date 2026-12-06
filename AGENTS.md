# AGENTS.md — Operating Guide for Kuro (Owner, Contributor & AI Agents)

Read [README.md](./README.md) and [SPEC.md](./SPEC.md) before starting work. Keep the product name strictly **Kuro** (never `Kuro AI`, `KuroCast`, or `Klaro`), the tagline strictly **"More voices. Clearer ideas."**, and host characters strictly **Kuromate** (singular) / **Kuromates** (plural). Kuro's non-speaking Home guide mascot is never called a Kuromate.

## 1. Roles

| Role | Who | Scope |
| --- | --- | --- |
| Project Owner | Jendrick | Scope, architecture, merge authority for `main`, deploy, final PR review |
| Contributor | The project collaborator | Implements or reviews assigned packages on their own branch, via PR only |
| Lead implementation agent | Antigravity | Implements one work package at a time on its own branch |
| Audit / design / docs agent | Claude | Repo audits, design review, docs, and plans; edits only what the Owner asks |
| Other agents (Codex, Claude Code, etc.) | Optional | Only for isolated, clearly scoped tasks the Owner assigns |

- **One lead agent per work package** and one consolidated handoff per package. Never spawn extra agents just because they exist.
- **One human contributor per package at a time.** Check open branches and PRs before starting, and claim the package in its draft PR or with the Owner.
- Never edit files outside the assigned package, and never touch another contributor's or agent's active branch, without explicit Owner instruction.

## 2. Branch, Documentation & Secret Rules

- `main` must stay reviewable and deployable. No direct commits to `main` without explicit Owner authorization.
- One dedicated branch per approved package, always created from up-to-date `origin/main` (e.g., `feat/wp-013a-kuromate-art-styles`, `docs/phase-0-roadmap-sync`). Do not pre-create unused branches.
- **Standard PR workflow:** one package branch → verify locally → commit and push → open a titled, described GitHub PR → **leave the PR OPEN** → report the PR number and URL → stop for review. Only the Owner merges into `main`; agents never merge, close, reopen, or delete a PR.
- **No force-push, ever:** not to `main`, not to any pushed branch. Update a branch by merging `origin/main` into it, and undo published work with `git revert`. The full rules are in [CONTRIBUTING.md](./CONTRIBUTING.md).
- **Docs:** keep `README.md` under 80 lines, `SPEC.md` under 180, and this file under 120. The roadmap lives only in `docs/contributing/ROADMAP_BRIEF.md`; per-package evidence lives in `docs/wp-XXX/` handoffs. Add no other planning docs unless the Owner asks.
- **Secrets:** never commit secrets, never put API keys in client code or `NEXT_PUBLIC_*`, and keep `.env.example` free of real values.

## 3. What Agents Must Not Implement

- Anything under **Explicit Exclusions** in [SPEC.md](./SPEC.md), except the features covered by its approved narrow exceptions (document ingestion, 5-style Kuromate studio, full plush mascot, offline library and MP4 export, PWA app shell) and only inside their stated bounds.
- Hard-coded two-host fields (`hostA`, `hostB`, `speakerOne`, `speakerTwo`); always use `hosts[]`.
- Unverified or speculative AI model names, assumed TTS formats, or faked audio, progress, or downloads.
- Work belonging to another package without Owner approval.
- Mock data, timer-simulated loading, or fake playback clocks from prototypes (for example, the Google AI Studio export): port visuals and pure math only, and bind them to real state.

## 4. Verification Evidence Rules

Never claim any outcome without direct recorded evidence:
- **Pushed / merged:** cite actual Git output and commit hash.
- **Pull request exists:** cite the PR number or link.
- **API or TTS works:** cite the recorded test command and observed response.
- **Deployment works:** cite a verified reachable preview URL.
- **Docs status lines:** every "merged", "live", or "verified" statement must match `git log`, `gh pr list`, or a recorded command.

## 5. Session Reporting & Final Handoff Format

**Start of task:** package ID, branch name, expected files, session goal, known dependencies and blockers.

**End of task (one consolidated handoff per package):**
- **Status:** `Complete` | `Partially complete` | `Blocked`
- **Files created or changed:** each file and what it controls
- **Decisions locked:** material decisions only
- **Verification performed:** exact commands and results
- **Git evidence:** branch, commit hash, push status, PR status, merge status
- **Remaining work / known problems / open decisions:** only genuine blockers or Owner decisions
- **Recommended next action:** the exact next step for the Owner

## 6. Stop Conditions

Stop and ask the Owner before:
- Changing the locked MVP, adding an excluded feature, or changing the product name or tagline
- Adding a database, authentication, a major dependency beyond those SPEC approves, a second AI provider, or complex CI
- Making a technical choice that materially increases API cost
- Merging into `main`, or publishing or deploying with real secrets

If a minor uncertainty does not affect scope, cost, or safety, record the assumption and continue.
