# WP-012.6 — Home Experience Plan

> **Screen:** `home` (`#home`) — mascot-led broadcast studio landing
> **Current file:** `src/components/kuro/home-screen.tsx`
> **Design reference:** AI Studio prototype + owner screenshots
> **Status:** **IMPLEMENTED (final visual patch).** Owner feedback from the first runtime pass addressed below.

---

## 0. Final implementation (owner feedback round)

The first runtime pass was rejected as "structurally correct but visually underwhelming". The final
patch rebuilds the surface itself:

| Owner complaint | Resolution |
| --- | --- |
| Light cream page + brown mascot **card** | The dark studio is now **the page**. The hero is full-bleed (`bg-[var(--kuro-studio-bg)]`) and the mascot floats directly on it — no enclosing card. |
| "Conventional layout, panel beside text" | Two-column studio grid with the mascot dominant (up to **520 px**), warm radial key light and a floor fade that grounds it. |
| Only eyes followed the pointer | **Full 2.5D parallax**: body `rotateY ±7°` / `rotateX ±4°` + ≤5 px shift, headset/cat-ears ±2.5 px, ring counter-parallax ±3.5 px, eyes ±6 px. |
| Interaction only inside the brown panel | `attachHeroInteraction` binds to **the whole hero**, not the mascot: a pointer at the far-left hero edge still produces −6.6° body rotation. |
| Prototype clutter | `Preview demo greeting` / `Hello, Jendrick!` **removed** from production UI. Greeting is always `Welcome to Kuro`. |
| Bullet-list hero copy | **Removed.** Replaced by one tagline eyebrow + one value sentence. |

### Locked content

- Eyebrow: `More voices. Clearer ideas.` (coral)
- `H1`: **Welcome to Kuro**
- One sentence value proposition
- Primary CTA: **Create a new episode →** (coral, 51 px tall)
- Secondary: **Episodes from this session** (only when `sessionCount > 0`)
- Tertiary: **Continue listening** (only when a playable entry exists)
- **No sample CTA on Home**

---

## 1. Intent

Home should feel like **walking into a small broadcast studio where a Kuromate is waiting for you** — not like a form, and not like a marketing landing page. The mascot is the host; the only thing Home asks is _"what should we explore?"_.

The AI Studio reference lands this well: a dark studio, one mascot, one speech bubble, two clear actions. Kuro's WP-012.5 Home already has the right _flow_ (Continue listening / Create / Episodes / Sample) but reads as a card stack rather than a character-led moment.

**WP-012.6 keeps the flow and changes the composition.**

---

## 2. What Is Preserved From WP-012.5

| Element                                                 | Status                  |
| ------------------------------------------------------- | ----------------------- |
| `SplashScreen` on first `/` entry                       | **Preserved unchanged** |
| `AppNavigation` header + mobile bottom nav              | **Preserved**           |
| "Welcome to Kuro" greeting + demo greeting toggle       | **Preserved**           |
| `Continue listening` when a session episode is playable | **Preserved**           |
| Session count passed to navigation                      | **Preserved**           |
| Hash routing + `resolveScreenNavigation`                | **Preserved**           |
| In-memory session store, zero persistence               | **Preserved**           |

---

## 3. What Changes

### Removed from Home (per brief §9)

| Removed                                        | Reason                                                          |
| ---------------------------------------------- | --------------------------------------------------------------- |
| **Try a sample episode** primary/secondary CTA | Owner decision: sample moves to **Create** as a tertiary action |
| "No live key" / sample-mode explanatory copy   | Belongs to Create, not Home                                     |
| Any prototype/dev controls                     | ZIP `PrototypeControlsDrawer` was dev-only; **rejected**        |
| Duplicate navigation (the ZIP's own nav bar)   | Kuro already has `AppNavigation`                                |
| Excess framing cards / stat chips              | Compose around the mascot instead of a grid of cards            |

### Added / adapted

| Added                                               | Source idea                                                      |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| Mascot as dominant hero visual                      | AI Studio `KuroMascot3D` → rebuilt as a **replaceable boundary** |
| Speech bubble with rotating, non-repetitive prompts | ZIP `kuro-mascot-messages.ts` → rewritten controller             |
| Constrained pointer/touch eye contact               | ZIP `pointer-tracker.ts` → rewritten, scroll-safe                |
| Desktop two-column composition                      | Owner screenshots                                                |
| Mobile mascot-first stack                           | Owner screenshots                                                |

### Home CTA hierarchy (locked)

1. **Primary — "Create episode"** → navigates to the dedicated `create` screen.
2. **Secondary — "Episodes from this session"** (only when `sessionCount > 0`) → `episodes` screen.
3. **Tertiary — "Continue listening"** (only when a playable entry exists) → resumes the portrait player.
4. **No sample CTA on Home.**

When there is no session yet, Home shows **only** the Create CTA plus a quiet line ("Your episode will appear here."). The empty state must not look broken.

---

## 4. Mobile Composition (320–430 px)

```
┌─────────────────────────────┐
│  [AppNavigation header]     │
│                             │
│        ╭───────────╮        │
│        │ speech    │        │   ← bubble overlaps mascot top-right
│        │ bubble    │        │
│        ╰─────┬─────╯        │
│                             │
│         ( mascot )          │   ← 52–60% of viewport height
│          cat-eared           │
│          headset base        │
│                             │
│   Welcome to Kuro           │
│   More voices. Clearer      │
│   ideas.                    │
│                             │
│  ┌───────────────────────┐  │
│  │   Create episode      │  │   ← primary, full-width, ≥48px
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ Episodes (2)          │  │   ← secondary, only if sessions exist
│  └───────────────────────┘  │
│   Continue listening →      │   ← tertiary text button
│                             │
│  [mobile bottom nav]        │
└─────────────────────────────┘
```

**Rules**

- Mascot never causes horizontal scroll; it is clipped by an `overflow: hidden` stage, not by the page.
- Bubble text is capped at **2 lines** on mobile; long messages truncate rather than push layout.
- All CTAs ≥ 48 px tall; primary button ≥ 56 px.
- Safe-area insets respected (`env(safe-area-inset-bottom)`).

---

## 5. Desktop Composition (≥ 768 px)

Two columns inside the existing `max-w-[1160px]` shell:

```
┌──────────────────────────────────────────────────────────────┐
│ [AppNavigation]                                              │
│ ┌───────────────────────────┐  ┌───────────────────────────┐ │
│ │                           │  │  Welcome to Kuro          │ │
│ │     ( mascot studio )     │  │  More voices. Clearer     │ │
│ │   ╭──── speech bubble     │  │  ideas.                   │ │
│ │   ╰──── (floats above)    │  │                           │ │
│ │                           │  │  [ Create episode ]       │ │
│ │                           │  │  [ Episodes from session ]│ │
│ │                           │  │  Continue listening →     │ │
│ └───────────────────────────┘  └───────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

- Mascot column ≈ **55%**, copy/actions ≈ **45%**.
- At **1024 px+** the studio gains a subtle floor/backdrop gradient; below that it is flat.
- **No third column**, no companion rail on Home (the player owns that pattern).

---

## 6. Mascot Interaction Contract

| Behavior                  | Rule                                                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Pointer eye/head tracking | Active on `pointer: fine` devices. Target clamped to **±10° yaw / ±6° pitch**.                                                                |
| Touch                     | On `pointer: coarse`, tracking responds **only to a deliberate drag** on the mascot, never to page scroll.                                    |
| **Scroll safety**         | Tracking **must not** call `preventDefault` on any touch event; the stage sets `touch-action: pan-y`.                                         |
| Idle                      | After 6 s without input, the mascot eases back to center.                                                                                     |
| Updates                   | Interaction state is applied via **CSS custom properties** on the mascot element, updated at most **30 Hz**, never via React state per frame. |
| Reduced motion            | No tracking, no bobbing, no bubble transitions. Static pose.                                                                                  |
| Low power                 | If `navigator.hardwareConcurrency ≤ 2` or `prefers-reduced-data: reduce`, degrade to the static fallback.                                     |

**Hard boundary:** the mascot component exposes a single prop surface (`state`, `className`). It owns no data, makes no requests, and can be swapped for `KuroMascotFallback` without touching Home.

---

## 7. Speech Bubbles

### Message controller (pure, testable)

```
states:  idle | greeting | listening | ready | preparing | error
```

| State       | Message pool (Kuro voice — rewritten, not pasted)                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------- |
| `greeting`  | "Welcome to Kuro." / "More voices, clearer ideas." / "What should we explore today?"                      |
| `idle`      | "Paste a topic or a chunk of your reading." / "I'll turn it into a conversation you can actually follow." |
| `ready`     | "Ready when you are."                                                                                     |
| `preparing` | "Give me a moment — I'm lining up the voices."                                                            |
| `error`     | "That didn't come through. Want to try again?"                                                            |

### Timing

- First message appears **600 ms** after splash dismiss (never during splash).
- Rotation interval: **7 s**, with no repeat of the previous message.
- Tap/click the mascot → advance to the next message, **throttled to 1 per 2.5 s**.
- **Hidden tab:** all timers pause on `visibilitychange → hidden` and resume on visible. No catch-up bursts.
- Maximum **1** bubble on screen.

---

## 8. Splash Transition

The existing `SplashScreen` (≈2.2 s ident) is **retained as-is**. WP-012.6 adds only a transition detail:

- On splash dismiss, the mascot fades/settles in over **300 ms**; the bubble waits until it finishes.
- Deep links (`#create`, `#episodes`, …) **skip the splash** exactly as today — no change to that guard.
- `prefers-reduced-motion`: instant swap, no transition.

---

## 9. Accessibility

| Requirement                | Implementation                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| Mascot is decorative       | `aria-hidden="true"`; it is never the only path to an action                                     |
| Speech bubble announcement | `role="status"` `aria-live="polite"`, but **only** for state changes — rotation is not announced |
| Reduced motion             | No tracking, no rotation animation, no bubble motion                                             |
| Keyboard                   | All CTAs are native `<button>`/`<a>`; mascot is **not** a tab stop                               |
| Focus on screen change     | Home's `<h1>` receives focus on arrival (`tabIndex={-1}`)                                        |
| Contrast                   | Bubble text ≥ 4.5:1 on the studio background                                                     |
| Touch targets              | ≥ 48×48 px                                                                                       |

---

## 10. Acceptance Criteria

1. Home contains **no** sample-episode CTA.
2. Home renders **exactly one** primary CTA ("Create episode").
3. "Episodes from this session" appears **iff** `sessionCount > 0`.
4. "Continue listening" appears **iff** a playable entry exists, and resumes at the retained position.
5. Mascot stage never causes horizontal page overflow at 320 / 360 / 390 / 430 px.
6. Scroll still works when a finger starts on the mascot (touch-action respected).
7. `prefers-reduced-motion: reduce` removes tracking and bubble animation.
8. Tab order: header → Home h1 → Create → Episodes → Continue listening → bottom nav.
9. No provider calls, no storage writes, no console errors on Home.
10. `KuroMascot` can be replaced by `KuroMascotFallback` with **no** Home changes.
