# WP-012.7 — Architecture, Reuse Layer & Fallback Contract

> **Package:** `WP-012.7` — Procedural Kuro Mascot Integration, Home Bugfixes, and Canonical Documentation Sync
> **SPEC Exception:** Narrow `SPEC.md` §4 & §7 exception limiting asset-free Three.js/WebGL rendering strictly to Kuro’s non-speaking Home studio-guide mascot.

---

## 1. Module Architecture & Future Reuse Boundary

```text
src/lib/experience/
├── kuro-mascot-identity.ts      # Shared palette, 3+3+3 grille, interaction limits, fallback enum & perf thresholds
├── mascot-interaction.ts        # Full-hero passive scroll-safe pointer field (CSS vars + HeroPointerChannel ref)
├── webgl/                       # Reusable headless safety utilities for future approved 3D rooms / Kuromates
│   ├── capabilities.ts          # Software-GL regex, reduced-motion/saveData/low-power gating, offscreen probe
│   ├── performance-guard.ts     # Warm-up window + rolling <24 FPS one-way permanent downgrade latch
│   ├── disposal.ts              # Deterministic geometry/material/texture/PMREM/renderer cleanup registry
│   └── visibility-loop.ts       # IntersectionObserver + document.hidden + active/idle FPS scheduler
└── mascot-3d/
    ├── materials.ts             # Shared 16-material PBR/emissive set + 5 in-memory <canvas> textures
    ├── geometry.ts              # KuroMascotRoot rig + clean 3+3+3 outer-frame capsule grille
    └── animation.ts             # Frame-rate-independent damping, blink, tap impulse & EQ bar animation

src/components/kuro/mascot/
├── kuro-mascot.tsx              # Boundary: renders KuroMascotIdent on SSR/fallback; gates 3D in useEffect
├── kuro-mascot-3d-loader.tsx    # Conditional next/dynamic(..., { ssr: false }) + Error Boundary
├── kuro-mascot-3d.tsx           # Three.js canvas host consuming shared mutable refs
└── speech-bubble.tsx            # Cross-fade bubble with tap-only aria-live="polite"
```

---

## 2. Procedural 3D Scene Graph & 3+3+3 Grille Parity

`buildKuroMascot3DRig()` builds the approved hierarchy cleanly:

```text
KuroMascotRoot
└── KuroMicPivot
    ├── KuroBodyGroup
    │   ├── SilverBlueShell (TopFrameVents [3], LeftFrameVents [3], RightFrameVents [3])
    │   ├── DigitalDisplayBezel -> DigitalDisplay (KuroEyesGroup, KuroSmileGroup)
    │   ├── LowerStatusPanel (strip + 7 animated cyan EQ bars)
    │   └── CoralControls (2 coral buttons + slate bezels)
    ├── KuroHeadsetGroup (navy band, beveled cat points, cobalt earcups, cream cushions)
    ├── KuroYokeGroup (metallic U-yoke + bosses + stem)
    └── KuroHaloGroup (warm golden torus + under-glow + floor contact shadow)
```

All four colliding AI Studio prototype clusters (`flankRows`, `flankRibs`, `cheekRows`, `crownAnglesX`) were removed. `KURO_3D_GRILLE_LAYOUT` places `3` centered crown slots above `DigitalDisplayBezel.maxY` and `3` mirrored left/right outer-frame capsule slots cleanly outside `[minX, maxX]` with lower contrast (`#334861`) than the glowing cyan display (`#38E8FF`).

---

## 3. Capability, Fallback & Render-Loop Policy

1. **Zero Eager Bundle / SSR Safety:** `<KuroMascot />` renders `KuroMascotIdent` on SSR and first hydration paint (`data-mascot-renderer="svg"`). Three.js (`~149.94 KB` gzipped lazy chunks) loads ONLY on Home when `evaluateWebGLCapability(...)` passes all gates (`!reducedMotion`, `!saveData`, `hardwareConcurrency > 2` or undefined, hardware WebGL available, not software GL).
2. **One-Way Non-Oscillating Downgrade:** WebGL unavailable, software renderer (`SwiftShader`/`llvmpipe`/`softpipe`/`Basic Render`), initialization failure, Error Boundary catch, `webglcontextlost`, or sustained active `< 24 FPS` for `>= 2000 ms` (after `1800 ms` shader warm-up, ignoring intentional idle throttling) permanently latches SVG fallback for that Home mount.
3. **Render-Loop Tiers:** Visible + active pointer/tap/transition (`<= 60 FPS`) -> Visible + settled idle (`~20 FPS` throttled) -> Offscreen `IntersectionObserver` (`0 FPS`) -> Hidden tab (`0 FPS`).
4. **Full-Hero Interaction & Home Bugfixes:** `attachHeroInteraction` writes both CSS custom properties and `HeroPointerChannel` ref (`0` React commits per pointer move) with `touch-action: pan-y` vertical-scroll escape. Home starts speech-bubble rotation automatically (`7000 ms`, silent auto-advance, pauses on hidden tab), wraps Kuro inside a semantic `<button>` (`Talk to Kuro — studio guide`), announces only user-triggered tap/Enter/Space advances via `aria-live="polite"`, and keeps `"Episodes from this session"` visible even at `sessionCount === 0`.
