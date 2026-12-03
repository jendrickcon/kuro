# Contributor Guide — Team Member Lucky (UI/UX & Frontend Presentation)

## Primary Lane & Tooling
- **Owner:** Team Member **Lucky** (`Angel`)
- **Primary AI Workflow:** Claude Code (`Opus` research -> `Sonnet` UI implementation -> `Fable` copy/polish), adaptable to any compatible coding agent.
- **Owns:** UI/UX research, Kuromate character artwork & cast presets (`Classic`, `Cat`, `Dog`, `Noir`, `Scholar`), semi-transparent contextual visual charts, typography & spacing systems, responsive layouts (`320px+`), accessibility, and hackathon screenshots/demo assets.
- **Boundary:** Must not rewrite backend contracts, app architecture, or add `SPEC.md` excluded features without Project Owner approval.

## Self-Serve Creative Freedom
Lucky does **not** need to wait for Project Owner assignment to begin. Pick any `OPEN TO CLAIM` package in [ROADMAP_BRIEF.md](./ROADMAP_BRIEF.md) (such as **`WP-013`** Kuromate Character Art & Semi-Transparent Visuals, **`WP-012.9`** Showcase Preview, or **`WP-015`** Demo/Submission Polish), claim it in the shared Control Center doc or via an early Draft PR, and build freely on top of the merged `WP-012.8` dark-studio foundation (`5eff41c`).

## Research-Before-Implementation Workflow
Before designing or editing UI in a new package, examine current public products and open-source UI/accessibility references:
- **Products:** Google NotebookLM, Spotify, Apple Podcasts, ElevenLabs, Riverside, Descript, Duolingo, Khan Academy, Speechify.
- **Open-Source & UI Systems:** Media Chrome, shadcn/ui, Radix UI, accessible media players, caption panels, and educational multimedia layouts.

### Character & Visual Reference Boundaries (Originality Rule)
Lucky may study bold educational animation principles—simplified geometric silhouettes, expressive color systems, clear visual hierarchy, and digestible explanatory framing—to inform **original** Kuro design decisions.

**Never copy or trace:**
- Do not imitate third-party characters, copyrighted textures, palettes, or motion language, and never surface third-party studio brand names in Kuro UI.
- Do not reuse third-party illustrations, icons, or source assets as Kuro’s work.

## Core Design Guardrails
- **Identity:** Strictly **Kuro** — *"More voices. Clearer ideas."* Keep `KuroMascot3D` / `KuroMascotIdent` (Home/Splash studio guide) completely separate from speaking **Kuromates** (`Maya`, `Leo`, `Sam`).
- **Multi-Host Architecture:** Render dynamically from `episode.hosts[]` (`2` or `3` hosts); never hard-code `hostA`/`hostB`, and keep stage nameplates names-only (no `explainer`/`learner`/`skeptic` role badges).
- **Semi-Transparent Visuals & Multi-Cam Stage:** Keep contextual charts (`Comparison`, `Timeline`, `Process`, `Key Fact`) mostly semi-transparent frosted HUD overlays floating cleanly without shrinking hosts or shifting stage height; plug character upgrades cleanly into `StudioStyleConfig` and `--kuro-audio-energy`.
- **Responsive & Accessible UX:** Zero horizontal overflow at `320px`, `44×44px` minimum primary touch targets, semantic HTML/ARIA (`aria-live="polite"`, fieldsets, labels), high contrast, and full `prefers-reduced-motion` posture preservation.

## Required Verification & PR Workflow
1. Branch from up-to-date `main` (`git fetch origin --prune`).
2. Run `npm ci` (only on clean/initial setup), `npm run typecheck`, `npm run lint`, `npm run test:wp-012-6`, `npm run test:wp-012-8:create-studio`, `npm run test:wp-012-8:slice3`, and `npm run build` (skip live-quota `test:generation` / `test:tts`).
3. Inspect mobile (`360×800`) and desktop (`1280×800`) layouts, keyboard navigation, focus states, reduced motion, and zero console errors.
4. Provide one consolidated handoff matching `AGENTS.md` Section 5.
5. Push branch, open a PR with `.github/pull_request_template.md`, **leave the PR OPEN**, report its URL, and stop for Project Owner review.

## Stop Conditions
Stop and ask the Project Owner before changing `contracts/episode.schema.ts`, adding `SPEC.md` excluded features, importing external artwork/audio libraries, editing backend/API code outside your lane, deploying, or merging/closing PRs.
