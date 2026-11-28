# WP-012.6 — Create Experience Decision

> **Screen:** `create` (`#create`)
> **Current file:** `src/components/kuro/creation-form.tsx`
> **Decision owner gate:** brief §16

---

## 1. Decision: Dedicated Screen (not a modal)

**Locked: `Create Episode` is its own screen.**

The AI Studio prototype renders creation inside a modal over Home (`EpisodeViews.tsx`). **That is rejected as the final structure** for five concrete reasons:

| #   | Reason                 | Detail                                                                                                                                                                                                                                           |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **Mobile keyboard**    | A 10–2,500 character textarea inside a modal on a 640 px phone leaves almost no viewport; the save/generate button is pushed under the software keyboard. A full screen scrolls normally.                                                        |
| 2   | **State preservation** | Kuro deliberately keeps the draft and the compiled session alive across navigation (`KuroAppShell` owns `input`, `tone`, `length`, `hostCount`). A modal implies transient state and invites accidental loss.                                    |
| 3   | **Routing**            | Kuro already hash-routes five screens (`#home`, `#create`, `#prepare`, `#player`, `#episodes`) with `resolveScreenNavigation`. A modal would need a parallel overlay state machine.                                                              |
| 4   | **Accessibility**      | Modals require focus trapping, `aria-modal`, inert background, and focus restoration. Kuro's transcript drawer already implements that pattern for a _read-only_ surface; repeating it for a form multiplies the bug surface for zero user gain. |
| 5   | **Back behavior**      | Hardware/browser back must return to Home. As a screen this is one `history.pushState`; as a modal it is a custom `popstate` interception.                                                                                                       |

**Desktop** may still _look_ like a centered panel — that is a styling choice on a dedicated route, not a modal.

---

## 2. Structure

```
#create  (dedicated screen)

┌────────────────────────────────────────────┐
│ ← Back to Home                             │
│                                            │
│  Create your episode                       │
│  Turn a topic or a chunk of your reading   │
│  into a conversation.                      │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │ Paste a topic or study material…     │  │  ← textarea, 10–2,500 chars
│  └──────────────────────────────────────┘  │
│  1,204 / 2,500               [Clear]       │
│                                            │
│  Try a topic:                              │
│  [Photosynthesis] [Big-O notation]         │
│  [Supply & demand] [Cell division]         │
│                                            │
│  Kuromates      ( ) 2   ( ) 3              │
│  Tone           ( ) Casual  ( ) Serious    │
│  Length         ( ) Quick   ( ) Detailed   │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │        Generate episode              │  │  ← primary
│  └──────────────────────────────────────┘  │
│                                            │
│  Not ready to generate? Try a sample       │  ← tertiary
│  episode.  [ Play sample ]                 │
└────────────────────────────────────────────┘
```

---

## 3. Field Contract (unchanged)

| Field               | Control                            | Default    | Validation                                       |
| ------------------- | ---------------------------------- | ---------- | ------------------------------------------------ |
| Study topic / notes | `<textarea>`                       | `""`       | Trimmed 10–2,500 chars; inline error below field |
| Hosts               | Segmented radio (2 / 3)            | **2**      | `2 \| 3` literal union                           |
| Tone                | Segmented radio (Casual / Serious) | **Casual** | `casual \| serious`                              |
| Length              | Segmented radio (Quick / Detailed) | **Quick**  | `quick \| detailed`                              |

All four map 1:1 onto `CreateEpisodeRequestSchema`. **No schema change is required** — a hard stop condition if it ever became one.

---

## 4. Suggested Topics

Four static chips, **client-side only** (no request, no storage):

| Chip            | Inserts                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Photosynthesis  | "Explain how photosynthesis converts light into chemical energy for a college biology student." |
| Big-O notation  | "Explain Big-O notation and why it matters when choosing data structures."                      |
| Supply & demand | "Explain how supply and demand set prices, with a simple everyday example."                     |
| Cell division   | "Explain the difference between mitosis and meiosis."                                           |

Clicking a chip **fills the textarea** (replacing content only if the textarea is empty; otherwise it **appends** after a space). Chips never submit.

---

## 5. Inline Validation

- Appears **under the textarea**, not in a toast.
- Triggers on submit; clears as soon as the user types.
- Message must state the fix, not the rule: "Enter at least 10 characters so Kuro has enough context."
- Server errors (non-field) still render through the existing `RecoverableErrorCard` with Retry / Edit / Try sample actions.

---

## 6. Form Preservation

- Draft text, tone, length, and host count live in `KuroAppShell` state and **survive** Back → Home → Create.
- Navigating Back to Home does **not** clear the draft.
- "Clear" (deliberate) is the only path that empties it.
- After a successful generation, the draft **remains** so the user can tweak and regenerate.

---

## 7. Sample Preview Placement

| Aspect     | Decision                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| Location   | **Create screen, tertiary action, below Generate**                                                                       |
| Copy       | "Not ready to generate? Try a sample episode." + `Play sample`                                                           |
| Behavior   | Identical to today: `getSampleEpisode()` → `store.openSamplePreview()` → player. **0 TTS calls, 0 provider calls.**      |
| On Home    | **Removed**                                                                                                              |
| Constraint | Moving it must not break the zero-call guarantee — sample episodes are `isSamplePreview` and `syncClock` no-ops for them |

**Hard stop check:** Sample Preview must still work with **no API keys configured**. `createEpisodeBatchCompiler` sets `isSamplePreview` from `source === "sample"`; moving the trigger between screens does not touch that path.

---

## 8. Back Behavior

| Trigger                   | Result                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------- |
| "← Back to Home"          | `navigateToScreen("home")`, draft preserved                                            |
| Browser back              | `popstate` → `resolveScreenNavigation` → `home`                                        |
| Submit                    | → `prepare` (`#prepare`), `pushState`                                                  |
| Cancel during preparation | aborts the request, cancels the unstarted entry, returns to `create` with draft intact |

---

## 9. Layout

**Mobile (full viewport):** single column, textarea min-height **140 px**, segmented controls wrap to two rows if needed, primary button **sticky at the bottom** of the scroll area (not fixed) so it is reachable with the keyboard open.

**Desktop:** centered panel `max-w-[720px]`, comfortable 24 px gaps, chips and segmented controls aligned in a two-column settings grid.

---

## 10. Acceptance Criteria

1. `#create` is reachable directly by URL and renders the form.
2. No sample CTA exists on Home; one exists on Create.
3. Draft survives Back → Home → Create.
4. Validation messages appear inline and clear on typing.
5. Keyboard does not cover the Generate button on a 360×800 viewport.
6. Suggested-topic chips fill/append without submitting.
7. Generate posts to `/api/episodes` with the exact schema shape.
8. Sample Preview performs **zero** `/api/tts` calls (verified in network panel + test).
9. Browser back from Create returns Home; browser back from Prepare returns Create with draft.
