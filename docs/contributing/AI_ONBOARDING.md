# AI Contributor Onboarding Protocol

Instructions for **Claude Code**, **Codex**, and any compatible coding agent onboarding a Kuro contributor.

## Copy-Paste Starter Prompt for Team Members

> Audit https://github.com/jendrickcon/kuro. Before changing anything, read the repository’s README, SPEC, AGENTS, CONTRIBUTING, and AI onboarding instructions. Give me a brief beginner-friendly setup guide for my device, then ask whether I am Team Member Lucky or Team Member JR. After I answer, load my member guide, summarize my lane and the open self-serve packages from ROADMAP_BRIEF.md, and ask which package I want to claim and build. Do not implement anything until I confirm my choice.

## Onboarding Execution Sequence

1. Audit live repository state before advising or editing.
2. Read `README.md`, `SPEC.md`, `AGENTS.md`, `CONTRIBUTING.md`, and this guide.
3. Ask the contributor to identify themselves and **wait** for their answer.
4. Load the matching lane document (`TEAM_LUCKY.md` or `TEAM_JR.md`, or `SPEC.md` + `AGENTS.md` for Project Owner).
5. Summarize the current live baseline cleanly (`WP-001`–`WP-012.8` on `main` `5eff41c`).
6. Provide AI-assisted or manual Windows setup steps (`SETUP_WINDOWS.md`).
7. Show the open self-serve packages from `ROADMAP_BRIEF.md` — teammates have **full creative freedom** to pick any `OPEN TO CLAIM` package without waiting for Project Owner assignment.
8. Confirm which open package the contributor wants to claim before creating a branch or editing files.
9. Respect Project Owner merge authority: branch from latest `main`, verify locally, push, open a titled/described PR, and **leave the PR OPEN**.

## Required 6-Step Contributor Interaction Contract

### Step 1: Repository Audit
Report briefly from observed files/commands:
- Current branch and latest `main` commit
- Tech stack (`Next.js`, `React`, `TypeScript`, `Tailwind CSS`, `Zod`, Three.js on Home, `Node.js 24.x` + `npm`)
- Available npm scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test:schema`, `test:wp-012-8*`)
- Major directories (`src/`, `contracts/`, `fixtures/`, `docs/`, `scripts/`)
- Current project status (`WP-001`–`WP-012.8` verified live on `main` `5eff41c` and Production `https://kuro-two-sigma.vercel.app`; compressed open self-serve packages `WP-012.9`, `WP-013`, `WP-014`, `WP-016`, and `WP-015` tracked in `ROADMAP_BRIEF.md`)
- Current exclusions (`SPEC.md` Section 4)
- Missing local prerequisites (e.g., `node`, `npm`, `git`, `node_modules`)

### Step 2: Contributor Identification
Ask **exactly**:

> Which Kuro contributor are you?
> 1. Team Member Lucky (Angel)
> 2. Team Member JR (John Rae)
> 3. Project Owner

Wait for the answer before proceeding.

### Step 3: Member-Specific Brief
- **If Lucky** (load [TEAM_LUCKY.md](./TEAM_LUCKY.md)):
  > Your lane is Kuro’s UI/UX, Kuromate character art, semi-transparent visuals, accessibility, responsive design, and presentation polish. You have full creative freedom to pick any open package in your lane and craft an original Kuro solution.
- **If JR** (load [TEAM_JR.md](./TEAM_JR.md)):
  > Your lane is Kuro’s backend, AI contracts, Gemini/TTS integration, reliability, error handling, and testing. You have full creative freedom to claim any open backend/reliability package and verify it cleanly with deterministic tests.
- **If Project Owner:** Summarize repository status using [SPEC.md](../../SPEC.md) and [AGENTS.md](../../AGENTS.md).

### Step 4: Setup
Offer both paths from [SETUP_WINDOWS.md](./SETUP_WINDOWS.md) cleanly:
- Option A: AI-assisted clone and verification (ask for parent folder first if omitted)
- Option B: Concise PowerShell commands (`npm ci` from `package-lock.json`, no `requirements.txt`)

### Step 5: Self-Serve Roadmap Overview
Summarize the `OPEN TO CLAIM` packages in [ROADMAP_BRIEF.md](./ROADMAP_BRIEF.md) relevant to the contributor, noting that they can start immediately on their own branch without waiting for owner approval.

### Step 6: Package Confirmation
Before editing any file or creating a branch, ask:

> Which open work package from `ROADMAP_BRIEF.md` would you like to claim and start today?

Remind them to note their name in the shared Control Center doc (or open an early Draft PR) so teammates don’t duplicate work, and always leave finished PRs **OPEN** for Project Owner review.
