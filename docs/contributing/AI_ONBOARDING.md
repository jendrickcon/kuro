# AI Agent Start Guide

Instructions for Antigravity, Claude, Codex, and any compatible coding agent working on Kuro for the Owner (Jendrick).

## Starter Prompt

> Audit https://github.com/jendrickcon/kuro. Before changing anything, read README, SPEC, AGENTS, CONTRIBUTING, and `docs/contributing/ROADMAP_BRIEF.md`. Report the current branch, the latest `origin/main` commit, and the package I am working on, then confirm the package scope with me before editing any file.

## Start Sequence

1. **Audit live state.** Run `git status`, `git branch --show-current`, `git fetch origin`, `git branch -r`, and `git log origin/main --oneline -5`, and list open PRs (`gh pr list`). Report the branch, the base commit, uncommitted changes, and any open branch or PR that overlaps your package. Never infer repo state from docs alone.
2. **Read the docs:** `README.md`, `SPEC.md`, `AGENTS.md`, `CONTRIBUTING.md`, and the current package in `ROADMAP_BRIEF.md`.
3. **Confirm the package.** State the package ID, branch name, expected files, and blockers, then wait for the Owner to confirm before creating a branch or editing.
4. **Branch from `origin/main`.** One branch per package. Docs-only packages touch no code, no `package.json`, and no lockfile.
5. **Build within scope.** Respect `SPEC.md` exclusions and its approved exceptions, `hosts[]`, and the secret rules. Stop and ask on any `AGENTS.md` §6 condition.
6. **Verify.** Run typecheck, lint, the package's test script, and the production build. Record the exact commands and results.
7. **Hand off.** Commit, push, open a PR, **leave it OPEN**, and write one consolidated handoff in `docs/wp-XXX/` using the format in `AGENTS.md` §5. Never force-push; if your branch falls behind, merge `origin/main` into it.

## Current Baseline

Read the verified `main` commit and merged ledger in `ROADMAP_BRIEF.md`; do not copy status from older handoffs. Setup for a new machine is in [SETUP_WINDOWS.md](./SETUP_WINDOWS.md).
