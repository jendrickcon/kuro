# WP-012.9 | Meet Kuro

JR · 15 December 2026 · `feat/wp-012-9-showcase-preview` · [PR #27](https://github.com/jendrickcon/kuro/pull/27)

## Owner review

Open **Episodes → Play Meet Kuro**. Pause around 0:15 for the monitor takeover, seek to 0:38 using Leo's pixel cat transcript line, then try replay. The 68-second version ships with timed dialogue captions and synthesized sound effects. There is no voice recording in this revision. Reduced motion suppresses effects. The outage action uses the same sample.

The submitter's earlier 55-second recording and Home shortcut are superseded. PR #27 incorporates the open #26 head, so review the difference from `6ece454`. After #26 lands, check the base of #27 against main and rerun checks before merging. No deploy, provider call or main-branch change is part of this handoff.

## Step 0 | WP-013C read-only review

**Clean with minor non-blocking notes.** Reviewed [PR #26](https://github.com/jendrickcon/kuro/pull/26) from `63b55b0` through `6ece454` before implementation. Inspected `949c086`, `d8a8f96`, `d5ae30c`, `d90393b` and `6ece454`. No blocking defect surfaced. The baseline `node scripts/test-wp-013c.mjs` passed all eight checks.

- `kuro-mascot-3d.tsx` lines 1211–1224 stop animation, remove listeners, disconnect observers, release the rig, environment target and renderer and detach the canvas. `plush-geometry.ts` lines 2532–2537 release the fur, geometries, materials and textures. The 2.5D SVG leaves space around its bounds and has reduced-motion and parallax controls. Home and Splash are unchanged against #26.
- `unified-loading-state.ts` uses preparation milestones and ready voices, reserving completion for actual readiness. The loading stage changes from square to widescreen. The breakout overlay docks on request.
- Reviewed the contextual monitor and canvas renderer for six styles and Noir. The inline module uploader cancels work on removal or unmount. The Episodes hero opens its menu down, cards open up, and the island permits overflow.
- A code review cannot establish long-session GPU memory use, physical phone performance or pixel parity with every exported video. Check these on the target devices during release QA.

## Implementation by file

| File | Purpose |
| --- | --- |
| `src/lib/experience/meet-kuro-showcase.ts` | Typed scene and cue definitions, 22 turns, Maya, Leo and Sam, three nonadjacent visuals, timing validation and frame lookup. |
| `src/lib/experience/showcase-sfx.ts` | Web Audio tones and filtered noise with mute, reduced motion and disposal. |
| `src/components/kuro/showcase/meet-kuro-scenes.tsx` | Monitor, portal, train, neighborhood, school, space, forest, sketch, Noir and closing artwork. |
| `src/components/kuro/showcase/meet-kuro-stage.tsx` | Fits the portrait frame and coordinates performers, desk, room, pixel canvas and transitions. |
| `src/components/kuro/showcase/showcase-kuro-mascot.tsx` | Positions the non-speaking SVG guide and controls expressions without trapping input. |
| `src/components/kuro/showcase/use-showcase-playback.ts` | Maps the player controls and transcript to the showcase clock or optional audio. Uses exact boundaries even for lines shorter than 2.5 seconds. |
| `src/lib/episode/fixtures.ts` | Exposes the featured sample separately from the two- and three-host Create fixtures. |
| `src/components/kuro/kuro-app-shell.tsx` | Routes the sample and outage fallback to the featured episode. |
| `src/components/kuro/session-episodes-screen.tsx` | Keeps the Episodes poster and directional menus. |
| `src/components/kuro/player/podcast-stage.tsx` | Selects the dedicated stage only for Meet Kuro. |
| `src/components/kuro/player/episode-player.tsx` | Connects timing, mute, caption and transcript controls. Improves transcript number contrast. |
| `next.config.ts` | Declares the optional static filenames found at build time to avoid missing-file requests. |
| `scripts/bake-meet-kuro-audio.mjs` | Manual, explicitly confirmed voice preparation with the existing server adapter and WAV stitcher. Refuses CI. |
| `public/showcase/README.md` | Owner instructions for recording, timing, rebuild and playback review. |
| `scripts/test-wp-012-9.mjs` and `package.json` | Offline regression checks and npm alias. Dependency counts remain 10 runtime and 9 development. |

## Verification on Node 24

Passed the following commands on the combined tree. No live generation, live TTS or voice bake was run. The bake received a syntax check only.

```sh
npm run typecheck
npm run lint
npm run test:schema
npm run test:wav
npm run test:audio-queue
npm run test:experience
npm run test:wp-012-6
npm run test:compiled-playback
npm run test:mascot-home
npm run test:hero-interaction
npm run test:wp-012-7
npm run test:wp-012-8:episodes
npm run test:wp-012-8:create-studio
npm run test:wp-012-8:mascot-parity
npm run test:wp-012-8:slice3
npm run test:wp-016
npm run test:wp-014
npm run test:wp-016-5:offline
npm run test:wp-016-5:video
npm run test:wp-013a
npm run test:wp-013b
npm run test:wp-012-9
npm run test:wp-013c
node scripts/test-wp-014-5.mjs
node scripts/test-wp-016-7.mjs
node --check scripts/bake-meet-kuro-audio.mjs
npm run build
git diff --check
```

Production Chrome on localhost used 1280×800 and 390×844, plus reduced motion at 390×844 and 320×667. The smallest viewport reloaded offline after service worker installation. Checked keyboard launch, paused position, mute, 9:16 bounds, scene seeks, ten-second skips, transcript seek to 0:38, replay and horizontal overflow. No console errors, page errors or API requests were observed. The final player axe scans at 1280 and 390 reported no violations in the tested WCAG A/AA rules. The tests exercise the caption and effects path. They do not measure sustained frame rate or verify recorded voices.

## Remaining owner decisions

Review the stacked change and decide whether to prepare the optional voices using [the manual guide](../../public/showcase/README.md). Rebuild after adding audio. Test the recording on a real phone, including a cold offline launch after caching, before promising narrated offline playback. Final WP-015 production smoke tests and submission remain separate.
