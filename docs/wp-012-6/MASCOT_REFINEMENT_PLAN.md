# WP-012.6 — Mascot Refinement Plan

> **Reference art:** AI Studio prototype `KuroMascot3D.tsx` / `kuro-mascot-geometry.ts`, plus the owner's concept image and screenshots
> **Scope:** art direction + component boundary only. **No 3D requirement in WP-012.6.**

---

## 1. Current State

### 1a. What Kuro already has (important)

Kuro is **not** starting from zero. `src/components/kuro/kuro-mascot-ident.tsx` already contains a full inline-SVG mascot (388 lines) with the approved palette as exported constants:

```ts
KURO_MASCOT_EYE_COLOR      = "#38E8FF"   // cyan eyes
KURO_MASCOT_HALO_GOLD      = "#F5BE58"   // golden ring
KURO_MASCOT_HEADSET_COBALT = "#1E4ED8"   // cobalt headset
KURO_MASCOT_BAND_NAVY      = "#111C38"
KURO_MASCOT_CREAM_TRIM     = "#F4E7CE"
KURO_MASCOT_CORAL_ACCENT   = "#F06449"   // coral controls
```

It renders `mode="splash" | "static"` and is used by the **splash ident**. Its geometry already matches the owner's reference art (mic bust, cat-pointed cobalt band, cyan eyes, waveform smile, gold halo).

**This is the correct base for the Home mascot** — not the ZIP's Three.js model. Reuse beats redraw.
The same SVG identity is rendered by Splash, Home, and the reduced-motion static state.

### 1b. Final grille belongs on the outer microphone frame

The dark digital display is not a grille. Its contents are limited to two matching cyan eyes
(with pupils/highlights), one cyan waveform smile, and restrained display glow. Physical vents
are siblings of the display assembly, painted on the surrounding silver-blue shell:

- Three centered short vents above the bezel: `x=151`, `y=75/80/85`, `18×2.5`.
- Three left vents: `x=89.5`, `y=122/135/148`, `8.75×3`.
- Three mirrored right vents: `x=221.75`, with the same `y`, width, and height as the left.
- Every vent uses a fully rounded end (`rx=height/2`). There is no lower grille band.

The painted display rectangle is `x=100, y=90, width=120, height=96`, with a `2.5`-unit
stroke. Its conservative bezel bounds, including the stroke, are
`x=98.75..221.25, y=88.75..187.25`. The eye-socket bounds are
`x=118..150 / 170..202, y=113..147`; the waveform bounds including stroke are
`x=130.1..189.9, y=155.1..172.9`. Top vents end at `y=87.5`; left vents end at
`x=98.25`; right vents begin at `x=221.75`. Thus all vents remain outside the
display/bezel and cannot intersect the eyes or mouth.

Geometry and rule metadata live in `src/lib/experience/mascot-grille.ts`; the shared SVG
renders those exact values. Focused tests validate counts, mirrored dimensions, capsules,
safe-zone intersections, clear display contents, and absence of a lower band.

### 1c. Shared mascot identity

The approved physical grille belongs on the silver-blue shell outside the digital display. Splash,
Home, and reduced-motion rendering share `KuroMascotIdent`; do not fork a separate splash mascot
or add a Home-only face/grille variant.

---

## 2. Reference Art (AI Studio)

The AI Studio mascot is a **procedural Three.js bust** assembled from primitives (spheres, capsules, torus, rounded boxes). Its palette and silhouette are strong and match the owner's intent. Its **grille detailing is the weakest part**.

Observed from the reference render (1616×2880 concept image and `r3-desktop-final.png`):

- Silver-blue rounded body with a soft top highlight.
- Two large cyan eyes with a bright inner ring.
- A cyan waveform smile.
- Cobalt cat-eared headset with **pointed ear tips**.
- Coral/red circular control buttons on the headset cup.
- A golden floating ring behind/around the head.
- True Three.js shell/display depth and side geometry, which a flat SVG cannot reproduce.

The reference's lower band is intentionally **not** used in Kuro. Kuro's approved construction
keeps the physical vents on the outer frame and the digital display clean.

---

## 2. Identified Grille Issues

| #   | Issue                           | What it looks like                                                          | Why it matters                                          |
| --- | ------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | **Scratch-like short marks**    | The vents read as irregular pencil scratches rather than manufactured slots | Cheapens the character; looks like a rendering artifact |
| 2   | **Inconsistent spacing**        | Vent gaps are uneven left-to-right                                          | Reads as "broken" even at small sizes                   |
| 3   | **Vents cross the facial zone** | The band intrudes toward the center face area                               | Breaks the clean face-first read                        |
| 4   | **Too many marks**              | More than three per side in places                                          | Visual noise; unreadable below 360 px                   |
| 5   | **High contrast**               | Vents are nearly as dark as the eyes                                        | Competes with the face instead of supporting it         |
| 6   | **Rounded/squared mixture**     | Ends alternate between sharp and rounded                                    | Unintentional, looks unfinished                         |

---

## 3. Locked Grille and Display Rules

These are binding for the shared Splash/Home SVG and its reduced-motion static state:

1. Exactly three short, centered, evenly spaced top-frame vents.
2. Exactly three left-frame vents and three right-frame vents.
3. Left and right vents are exact mirrors with identical dimensions, spacing, and visual weight.
4. Every vent is a single continuous rounded capsule.
5. All vents are on the silver-blue outer frame, fully outside the dark display and its bezel.
6. No vent intersects either eye socket or the waveform smile.
7. The display contains only the cyan eyes, pupils/highlights, waveform smile, and restrained glow.
8. No grille marks, slots, scratches, or lower grille band appear in the display or below it.
9. Keep the cyan face brighter than the physical vents; vents must read as manufactured slots, not eyebrows or scratches.

### Suggested geometry targets

| Property                    | Target                                            |
| --------------------------- | ------------------------------------------------- |
| Vent corner radius          | ≥ 40% of vent height (fully rounded capsule ends) |
| Top vent size                | 18 × 2.5 SVG units; 5-unit vertical pitch          |
| Side vent size               | 8.75 × 3 SVG units; 13-unit vertical pitch         |
| Side-to-bezel clearance      | 0.5 SVG units, including bezel stroke              |
| Top-to-bezel clearance       | 1.25 SVG units                                     |
| Vent corner radius           | Exactly half vent height                           |
| Reduced-motion/icon behavior | Static SVG; inspect at 64px and omit no face parts |

At small icon sizes the vents may soften, but the silver-blue microphone silhouette and housing
must remain recognizable even when the face is hidden.

---

## 4. Static Reference Path (WP-012.6)

**WP-012.6 does not need a 3D mascot, and does not need a new SVG either.**

| Option                                                 | Decision                                                                                                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ship the Three.js renderer from the ZIP                | **Rejected** — new `three` dependency; SPEC §4 excludes Canvas/WebGL rendering for the MVP; violates the no-new-dependency stop condition                                  |
| **Refine the existing `KuroMascotIdent` SVG**          | **RECOMMENDED** — zero dependencies, already on-brand, already used by the splash, crisp at every size                                                                     |
| Owner-supplied final artwork                           | **Preferred if available** — drops into the same boundary                                                                                                                  |

`kuro-mascot-ident.tsx` supports `mode="static"` and exports the approved palette constants.
The same SVG and outer-frame grille are shared by Splash and Home; reduced motion uses the same
static rendering rather than a fork.

---

## 5. Replaceable Component Boundary

```
src/components/kuro/mascot/
├── kuro-mascot.tsx            # boundary: wraps KuroMascotIdent, owns prop surface
├── speech-bubble.tsx          # presentational only
└── (KuroMascotIdent stays where it is — shared with splash)
```

> **Simplification after inspecting the codebase:** a separate `kuro-mascot-static.tsx` is unnecessary. `kuro-mascot-ident.tsx` **already is** the static SVG renderer and already supports `mode="static"`. The boundary should wrap it rather than fork it. This removes one new file and one drift risk.

**Contract**

```ts
export type MascotState =
  | "idle"
  | "greeting"
  | "listening"
  | "ready"
  | "preparing"
  | "error";

export interface KuroMascotProps {
  state: MascotState;
  className?: string;
  /** Interaction target from useMascotPointer, already clamped. null when idle. */
  gaze?: { yaw: number; pitch: number } | null;
  onActivate?: () => void;
}
```

Rules:

- The boundary **owns no data** and performs **no requests**.
- Swapping renderers must not require touching `home-screen.tsx`.
- `gaze` is applied to CSS custom properties; the renderer never touches React state per frame.

---

## 6. Interaction Contract (summary)

Full detail in `HOME_EXPERIENCE_PLAN.md` §6.

| Aspect           | Rule                                                    |
| ---------------- | ------------------------------------------------------- |
| Pointer tracking | Fine pointers only; clamped ±10° yaw / ±6° pitch        |
| Touch            | Deliberate drag on mascot only; **never** blocks scroll |
| Update rate      | ≤ 30 Hz, via CSS custom properties                      |
| Reduced motion   | Static pose, no tracking                                |
| Low power        | Eyes-only parallax; body turn is disabled                |

---

## 7. Reduced-Motion Fallback

- `prefers-reduced-motion: reduce` → **static** mascot, no idle bob, no gaze tracking, no bubble transitions.
- Bubble text still appears (it is information), but switches instantly.
- The splash ident already handles reduced motion; the Home mascot must match that behavior.

---

## 8. Visual Approval Gate

The mascot cannot be considered done until the owner reviews:

1. Grille matches all nine locked rules at **360 px and 1440 px**.
2. All nine vents remain on the outer frame; at small sizes they must stay deliberate slots, not blurry scratches.
3. Face reads first — eyes and smile are the highest-contrast elements.
4. Palette unchanged from the approved direction (silver-blue body, cyan eyes, cobalt headset, coral controls, golden ring).
5. Static and reduced-motion versions are visually consistent.

---

## 9. Decisions Locked for WP-012.6

- The existing inline SVG is the shared Splash/Home/reduced-motion renderer.
- The display contains only the matching cyan eyes, their pupils/highlights, one waveform smile,
  and restrained glow.
- Exactly three top-frame vents and three mirrored side vents per side sit on the outer
  silver-blue shell; there is no lower grille band.
- Full convincing three-dimensional head/body rotation remains deferred. No Three.js or WebGL
  dependency is added in this patch.

## 10. Future Procedural Mascot Patch

The current inline SVG supports restrained 2.5D parallax through bounded CSS transforms and
CSS custom properties. It cannot expose real side geometry or convincingly rotate a three-
dimensional head/body. The AI Studio reference uses true Three.js geometry; that renderer is
not part of this WP and no Three.js dependency is added here.

Defer a **procedural pure-code mascot spike/integration** to a future approved package. Keep the
SVG as the immediate renderer and as the fallback for reduced motion and unavailable WebGL.
Preserve the locked identity: silver-blue microphone body, cyan eyes, waveform smile, cobalt
headset, coral controls, golden ring, microphone-first silhouette, three top-frame vents, and
three mirrored outer-frame side vents per side. Do not add a lower grille band.
