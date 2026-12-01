# WP-012.7 — Procedural Kuro Mascot Integration, Home Bugfixes & Canonical Docs Sync

- **Status:** Complete (awaiting Project Owner Vercel Preview review before merge)
- **Work Package:** `WP-012.7`
- **Branch:** `feat/wp-012-7-procedural-3d-mascot`
- **Base (`origin/main`):** `532d77e7cf296a500a920530849fa108f2f1b011` (`PR #11` merged)

---

## 1. Deliverables Summary

1. **Asset-Free Procedural 3D Kuro Mascot (`three` only):**
   - Installed strictly `three@^0.187.0` and `@types/three@^0.187.0` with zero React wrappers (`@react-three/fiber`, `drei`), zero motion/icon libraries, and zero `.glb`/`.gltf`/HDRI/image files.
   - Built [kuro-mascot-identity.ts](../../src/lib/experience/kuro-mascot-identity.ts), reusable [webgl/](../../src/lib/experience/webgl/capabilities.ts) guardrails, procedural [mascot-3d/](../../src/lib/experience/mascot-3d/geometry.ts) rig (`9,660` triangles, `32` draw calls, `16` materials, `3+3+3` outer-frame capsule vents clear of `DigitalDisplayBezel`), and lazy [kuro-mascot-3d-loader.tsx](../../src/components/kuro/mascot/kuro-mascot-3d-loader.tsx) (`next/dynamic` `ssr: false` + ErrorBoundary).
   - Preserved [KuroMascotIdent](../../src/components/kuro/kuro-mascot-ident.tsx) SVG permanently for non-Home surfaces and true fallback conditions (`reduced-motion`, `save-data`, `low-power-hardware`, `webgl-unavailable`, `software-renderer`, `webgl-context-lost`, `webgl-init-error`, sustained `<24 FPS`, non-Home route).
2. **WP-012.6 Home Bugfixes Integrated:**
   - Automatic silent ~7s speech-bubble auto-rotation starts immediately on Home mount when visible and pauses cleanly on `document.hidden`.
   - Semantic `<button>` mascot activation with `min-h-11 min-w-11`, `touch-pan-y` scroll safety, and keyboard (`Enter`/`Space`) + reduced-motion bubble cycling.
   - Single polite screen-reader live region (`role="status" aria-live="polite" aria-atomic="true"`) firing **only** on manual tap/keyboard activation (auto-rotation remains silent).
   - Fixed `"Talk to Kuro — studio guide"` mascot labeling (zero `"Kuromate"` labels on Kuro's guide mascot) and kept `"Episodes from this session"` CTA visible even when `sessionCount === 0`.
3. **Narrow Spec Exception & Canonical Docs Sync:**
   - Recorded narrow Home mascot WebGL exception in [SPEC.md](../../SPEC.md) while keeping `Create`, `Preparing`, `Episodes`, `Player`, and Splash SVG-only.
   - Synced production URL (`https://kuro-two-sigma.vercel.app`) and current repository status across [README.md](../../README.md), [CONTRIBUTING.md](../../CONTRIBUTING.md), [ROADMAP_BRIEF.md](../contributing/ROADMAP_BRIEF.md), and [AI_ONBOARDING.md](../contributing/AI_ONBOARDING.md).

---

## 2. Verification & Hardware-GPU QA Matrix

- **Static & Security Scans (`.next/static/` & `src/`):** `0` secrets, `0` provider/voice leaks, `0` browser storage writes (`localStorage.setItem`, `sessionStorage.setItem`, `indexedDB`, `caches.open`), `0` external `http(s)` URLs in 3D/mascot code, `0` `three` imports outside `mascot/`, `mascot-3d/`, `webgl/`, `0` files in `public/`, `0` excluded files modified.
- **Document Line Limits:** `README.md` (`61` lines < 80), `SPEC.md` (`123` lines < 180), `AGENTS.md` (`62` lines < 120).
- **Lazy Three.js Client Bundle:** `3l22qyf9btdm_.js` (`602,354` B raw / `151,128` B = **`147.59 KB` gzipped**).
- **Chrome ANGLE Direct3D11 Hardware GPU QA (`AMD Radeon(TM) 610M`):**
  - Desktop `1280×800`: `60 FPS`, `0` long tasks, `0` console/page errors; whole-hero pointer tracking verified (`--kuro-hero-x` updates smoothly).
  - Mobile `390×844` + `4×` CPU Throttle `[Measured — Desktop GPU + 4× CPU Throttle]`: `60 FPS`, `0` long tasks, `touch-action: pan-y` enforced.
  - Zero horizontal overflow (`scrollWidth <= innerWidth`) across `320×640`, `360×800`, `390×844`, `430×932`, `768×1024`, `1280×800`, `1440×900`, and `150%` zoom.
  - Off-Home routes (`#create`, `#episodes`) and `prefers-reduced-motion` / `saveData` / `hardwareConcurrency=2` / WebGL unavailable: **`0` Three.js chunks requested**; `SVG` rendered cleanly.
  - Live `webglcontextlost`: permanently downgraded `<canvas>` -> `SVG` (`fallback: "webgl-context-lost"`).
  - `5×` Home ↔ Create cycles: `0` leaked contexts / `0` errors.

---

## 3. Owner Pre-Merge Preview Checklist

- [ ] Open the PR's Vercel Preview `/` on a real smartphone over mobile browser hardware GPU and confirm 3D render clarity, smooth vertical touch scrolling over the mascot, tap speech-bubble advance, and responsive layout before merging into `main`.
