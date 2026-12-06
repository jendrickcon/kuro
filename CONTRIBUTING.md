# Contributing to Kuro

**Kuro** (*More voices. Clearer ideas.*) turns a topic, class reading, or pasted study material into an engaging multi-host conversation with `2` or `3` Kuromates, synchronized captions, semi-transparent contextual visuals, and accessible controls.

> Conversational hosts are **Kuromates** (singular: Kuromate). Kuro's non-speaking Home guide mascot is separate and is never called a Kuromate.

Kuro is led by **Jendrick** (Project Owner) with one collaborator and AI agents. Contribution is open to both of us through pull requests. This file is the working agreement for every human and agent who touches the repo.

## Start Here

1. Read `README.md`, `SPEC.md`, `AGENTS.md`, and this file.
2. Read the current package in [ROADMAP_BRIEF.md](./docs/contributing/ROADMAP_BRIEF.md).
3. Follow [AI_ONBOARDING.md](./docs/contributing/AI_ONBOARDING.md) for the agent start sequence.
4. Set up Windows with [SETUP_WINDOWS.md](./docs/contributing/SETUP_WINDOWS.md).

## Dependencies

Node.js 24.x and npm. `package.json` and `package-lock.json` are the only dependency files (`npm ci` installs exact locked versions; never create `requirements.txt`). Add a dependency only when `SPEC.md` approves it or the Owner does.

## Version Control Rules

1. **Sync first.** Run `git fetch origin`, keep `git status` clean before switching branches, and create each branch from `origin/main`.
2. **One package per branch**, named `type/wp-xxx-short-name` (`feat/`, `fix/`, `docs/`, `chore/`). Never commit directly to `main`.
3. **Claim before starting.** Check `git branch -r` and the open PR list, then name yourself in the package's draft PR (or tell the Owner). One human contributor per package; never push to someone else's branch. Suggest changes through PR review comments.
4. **Small, clear commits** (`feat(wp-013a): add Kuromate SVG renderer`). Never commit secrets, `.env*`, `node_modules`, build output, or personal files.
5. **Never force-push.** Not to `main`, not to any pushed branch, and not with `--force-with-lease`. If your branch is behind, merge `origin/main` into it and resolve conflicts. If a pushed commit is wrong, fix it with a new commit or `git revert`. Amending is fine only for commits that have never been pushed.
6. **Never rewrite published history.** No rebasing, squashing, or resetting commits that are already on the remote.
7. **Open a PR per package** with `.github/pull_request_template.md`: link the package, list your verification evidence, and leave it OPEN. The other contributor or the Owner reviews; **only the Owner merges** into `main`.
8. **After a merge,** run `git switch main` and `git pull --ff-only origin main`, then start the next package from fresh `main`. Delete merged branches on GitHub.
9. **Coordinate on shared files** (`contracts/`, `package.json`, lockfile, `SPEC.md`, `ROADMAP_BRIEF.md`): tell the Owner before editing so two PRs never collide.

**Recommended repo settings (Owner, in GitHub):** protect `main` by requiring pull requests, blocking force-pushes and branch deletion, and requiring the branch to be up to date before merge.

## Verification

Run `npm run typecheck`, `npm run lint`, the package's `test:*` script (listed in `package.json`), and `npm run build`. Skip live-quota `test:generation` and `test:tts` unless a provider change is being tested. Cite evidence for every claim of pushed, merged, passing, or deployed (see `AGENTS.md` §4).

## Creative Freedom Rule

Inside an assigned package, contributors and agents have creative freedom over implementation details, visual polish, and technical improvements, provided they respect Kuro's identity, the contracts, accessibility expectations, verification gates, and protected boundaries. That freedom never covers changing the name or tagline, adding `SPEC.md` excluded features beyond approved exceptions, breaking `hosts[]`, changing `contracts/episode.schema.ts` without approval, exposing secrets, copying third-party characters or assets, committing to `main`, force-pushing, skipping verification, or merging PRs.

## Protected Files

Protect `README.md`, `SPEC.md`, `AGENTS.md`, `contracts/`, `fixtures/`, and accepted package handoffs unless the assigned package explicitly covers them.
