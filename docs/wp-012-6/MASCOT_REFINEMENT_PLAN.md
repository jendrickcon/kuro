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

### 1b. But its grille violates the locked rules

The existing grille is a **microphone crosshatch**, not symmetric side vents:

```ts
const GRILLE_ROW_YS = [104, 118, 132, 146, 160, 174];  // 6 full-width rows (x=100, w=120)
const GRILLE_COL_XS = [122, 160, 198];                 // 3 vertical columns crossing center
```

| Locked rule | Existing SVG | Verdict |
| --- | --- | --- |
| 1. Symmetric side vents | 6 **full-width** bars | ❌ |
| 2. Max 3 vents per side | 6 rows + 3 columns | ❌ |
| 3. Max 3–4 top vents | n/a | ⚠️ |
| 4. Rounded ends | `rx=2.1` on 4.2 height = fully rounded | ✅ |
| 5. Consistent spacing | 14 px uniform | ✅ |
| 6. Lower contrast than face | `fillOpacity 0.28` | ✅ |
| 7. No scratch-like marks | continuous bars | ✅ |
| 8. No vents crossing face | **columns run y=90–186 through center** | ❌ |
| 9. Clean center facial zone | crossed by 3 columns | ❌ |

**So the WP-012.6 mascot work is a grille redesign of an existing component, not a new component.** Four of nine rules already pass; rules 1, 2, 8, 9 need the crosshatch replaced with mirrored side vents.

### 1c. Scope warning

`KuroMascotIdent` is shared with the **splash**. Changing its grille changes the splash too. Two options:

| Option | Trade-off |
| --- | --- |
| **A.** Refine the shared component | Splash and Home stay visually identical — desirable, but the change touches an approved splash |
| **B.** Add a `variant` prop (`"splash" \| "home"`) | Isolates risk; risks the two drifting apart |

**Recommendation: A**, with owner visual approval, because a mascot with two different grilles would look like a bug. This is **owner decision M5**.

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
- A darker **horizontal grille band** across the lower body with repeating short strokes.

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

## 3. Locked Grille Rules

These are binding if the mascot is refined in any form (SVG, CSS, or 3D):

1. **Symmetric side vents** — left/right mirrored exactly.
2. **Maximum three vents per side.**
3. **Maximum three or four top vents**, evenly spaced, centered.
4. **Rounded ends** on every vent — no sharp terminals.
5. **Consistent spacing** — equal gap between every pair of vents.
6. **Lower contrast than the face** — vents must be visibly lighter/softer than the eyes.
7. **No scratch-like short marks** — each vent is a **single continuous slot**, never a broken stroke.
8. **No vents crossing the face** — the central facial zone stays completely clean.
9. **Clean center facial zone** — eyes, smile, and surrounding area free of any detail.

### Suggested geometry targets

| Property                    | Target                                            |
| --------------------------- | ------------------------------------------------- |
| Vent corner radius          | ≥ 40% of vent height (fully rounded capsule ends) |
| Vent length                 | ~1.6–2.0× vent height                             |
| Gap between vents           | ~0.6× vent height                                 |
| Vent color contrast vs body | ≤ 25% darker than body surface                    |
| Minimum on-screen vent size | 3 px at 360 px viewport, else hide vents entirely |

> **Responsive rule:** below the minimum legible size, **omit the vents** rather than letting them blur into noise. A clean body beats a muddy grille.

---

## 4. Static Reference Path (recommended for WP-012.6)

**WP-012.6 does not need a 3D mascot, and does not need a new SVG either.**

| Option                                                 | Decision                                                                                                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ship the Three.js renderer from the ZIP                | **Rejected** — new `three` dependency; SPEC §4 excludes Canvas/WebGL rendering for the MVP; violates the no-new-dependency stop condition                                  |
| **Refine the existing `KuroMascotIdent` SVG**          | **RECOMMENDED** — zero dependencies, already on-brand, already used by the splash, crisp at every size                                                                     |
| Owner-supplied final artwork                           | **Preferred if available** — drops into the same boundary                                                                                                                  |

`kuro-mascot-ident.tsx` already supports `mode="static"` and already exports the approved palette constants, so the only new art work is the **grille redesign** described in §1b.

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
| Low power        | Static fallback renderer                                |

---

## 7. Reduced-Motion Fallback

- `prefers-reduced-motion: reduce` → **static** mascot, no idle bob, no gaze tracking, no bubble transitions.
- Bubble text still appears (it is information), but switches instantly.
- The splash ident already handles reduced motion; the Home mascot must match that behavior.

---

## 8. Visual Approval Gate

The mascot cannot be considered done until the owner reviews:

1. Grille matches all nine locked rules at **360 px and 1440 px**.
2. Vents omitted below legibility threshold (no blurry noise).
3. Face reads first — eyes and smile are the highest-contrast elements.
4. Palette unchanged from the approved direction (silver-blue body, cyan eyes, cobalt headset, coral controls, golden ring).
5. Static and reduced-motion versions are visually consistent.

---

## 9. Owner Decisions Required

| #   | Decision                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------- |
| M1  | Confirm refining the existing `KuroMascotIdent` SVG as the WP-012.6 renderer (vs. waiting for new owner artwork) |
| M2  | Confirm the nine locked grille rules above                                                             |
| M3  | Confirm the AI-generated concept image is **reference only** and will not ship (see ZIP audit licensing) |
| M4  | Confirm whether a future 3D renderer is desired at all post-hackathon                                  |
| M5  | Confirm grille refinement may change the **splash** too (shared component) rather than forking a variant |
