# WP-012.6 — Compiled Playback Plan

> **Concern:** the whole app shell re-renders on every playback frame.
> **Status:** measured, root-caused, and designed. **Not implemented** — awaiting owner approval.
> **Hard constraint:** this is **not** MP4/video rendering. No FFmpeg, no Remotion, no server rendering.

---

## 1. Measurement (evidence, not assumption)

A temporary probe drove the real `createSessionEpisodeStore` + `createEpisodeBatchCompiler` with a deterministic fake audio driver and counted emissions over 600 frames (10 s at 60 Hz).

| Scenario | Store emissions | Compiler emissions | Commits per frame |
| --- | --- | --- | --- |
| **Hosted playback** (real browser path) | **600** | 600 | **1.000** |
| Sample Preview | 0 | 0 | 0.000 |

The probe was deleted before any commit; `git status` returned to its exact prior state.

---

## 2. Root Cause

```
useSessionEpisodes
  └─ requestAnimationFrame loop while playing
       └─ controller.syncClock()                 ← every frame
            ├─ elapsedMs = …                     (changes every frame — expected)
            ├─ resolveTimelineStateAtMs(...)     (cheap)
            └─ emit()                            ← ALWAYS, no change detection
                 └─ resolveSnapshot()
                      ├─ turns.map(...)          ← rebuilds every turn object
                      ├─ batches.map(...)        ← rebuilds every batch object
                      └─ timeline (shared ref)
       └─ store listener → setState(next)        ← new object identity
            └─ KuroAppShell re-renders
                 └─ mounted screen re-renders in full
```

Three independent faults compound:

1. **`syncClock` emits unconditionally.** No comparison against the previous visible state (`episode-batch-compiler.ts:1456–1470`).
2. **`resolveSnapshot()` rebuilds arrays** on every call (turns/batches mapping), so even an unchanged logical state produces a brand-new object graph — defeating any shallow-equality optimization downstream.
3. **A single global subscription** feeds `setState` at the app-shell root, so *every* consumer re-renders.

**Note:** `elapsedMs` genuinely must change every frame (the scrubber advances). The fix is not to stop the clock — it is to stop **broadcasting** the whole snapshot at 60 Hz.

---

## 3. Options

### Option A — Isolated playback clock
Keep the compiled WAV + timeline. `HTMLAudioElement.currentTime` stays authoritative. Only the portrait stage, subtitle cue, progress control, and shot renderer subscribe to a clock store; Home, nav, session list and shell do not.

- **Pros:** smallest change; no new data structures; fixes the shell problem directly.
- **Cons:** components still recompute editorial decisions per tick unless the tick is also throttled.

### Option B — Precompiled scene timeline
After a batch compiles, freeze an immutable manifest (speech boundaries, subtitle cues, shot decisions, visual cues, host identity). Playback reads the manifest instead of recomputing.

- **Pros:** all editorial logic runs **once** per batch; replay is exact; trivially testable.
- **Cons:** new module; must stay faithful to today's behaviour.

### Option C — Pre-render real video (MP4/WebM)
- **Rejected.** Adds FFmpeg/Remotion, a rendering pipeline, long waits, and breaks transcript jumps and interactive seeking. Violates the "no new dependency / no scope expansion" stop conditions. Not recommended.

### Option D — Batch scene compilation
Compile the first playable batch into audio + subtitle/shot/visual timelines; play it as a stable prepared sequence; compile the next Detailed batch while the current one plays; append the next immutable scene batch before the boundary. `NO AUDIO, NO ADVANCE` preserved.

- **Pros:** exactly the owner's intended feel ("replaying a prepared production"); naturally matches existing 4-turn batches.
- **Cons:** needs a manifest per batch and a safe append path.

---

## 4. Recommended Target: A + B + D

```
Existing hybrid audio compilation (unchanged)
            │
            ▼
  compile immutable SceneBatch per ready batch   ← Option B + D
            │
            ▼
  narrow playback clock store                    ← Option A
            │
   ┌────────┼──────────┬───────────┬──────────────┐
   ▼        ▼          ▼           ▼              ▼
Subtitle  Stage      Shot       Visual       Scrubber
(cue      (segment   (shot      card         (4–10 Hz,
bounds)   bounds)    bounds)    changes)     drag = full)
```

Home, `AppNavigation`, session list, app shell, download controls: **subscribed to nothing clock-related.**

---

## 5. Playback Manifest Shape

```ts
export interface CompiledSubtitleCue {
  startMs: number;
  endMs: number;
  text: string;
}

export interface CompiledSceneSegment {
  segmentId: string;
  order: number;
  speakerId: string;
  hostName: string;
  identityProfileId: KuromateIdentityProfileId;
  speechStartMs: number;
  speechEndMs: number;
  subtitleCues: CompiledSubtitleCue[];
  shot: EditorialShot;
  visualCue: VisualCue;
}

export interface CompiledSceneBatch {
  batchIndex: number;
  startMs: number;
  endMs: number;
  audioUrl: string;          // existing batch Blob URL
  segments: CompiledSceneSegment[];
}

export interface CompiledEpisodePlayback {
  episodeId: string;
  durationMs: number;
  batches: CompiledSceneBatch[];
  compiledAt: string;
}
```

Produced by a **pure function** (`buildCompiledSceneBatch(batch, timeline, episode)`) so it can be unit-tested without a browser or audio.

---

## 6. Subscription Boundaries

| Surface | Subscribes to | Update trigger |
| --- | --- | --- |
| `KuroAppShell` | store **metadata only** (entries, active id) | on entry add/remove/id change |
| `AppNavigation` | nothing clock-related | — |
| Session list | nothing clock-related | — |
| `PodcastStage` | `activeSegmentIndex` | segment boundary |
| Subtitle overlay | active cue index | cue boundary |
| Shot renderer | shot index | shot boundary |
| Visual card | `visualCue` | cue change |
| Scrubber | elapsed (throttled) | **4–10 Hz** while playing; full rate only while dragging |
| CSS animations | nothing | compositor-driven, independent of React |

---

## 7. Change Detection Rule

`syncClock` becomes:

```ts
const next = resolvePlaybackFrame(manifest, elapsedMs);   // pure
if (
  next.segmentIndex !== last.segmentIndex ||
  next.cueIndex !== last.cueIndex ||
  next.shotIndex !== last.shotIndex ||
  next.visualKey !== last.visualKey ||
  isScrubberDue(elapsedMs)                 // throttled 4–10 Hz
) {
  publish(next);
}
```

Clock state lives in a tiny external store (`useSyncExternalStore`), NOT in the session store. The session store keeps owning episode lifecycle only.

---

## 8. Batch Append Behaviour

- Detailed episodes compile Batch 1 → playable.
- Batch 2 compiles **while Batch 1 plays** (existing behaviour, unchanged).
- When Batch 2's audio + scene batch are both ready, it is appended to `CompiledEpisodePlayback.batches` as an **immutable** entry.
- At a batch boundary the player checks: next scene batch ready? → continue. Not ready → existing `buffering-at-boundary` UI, **no advance**.
- `NO AUDIO, NO ADVANCE` is preserved exactly.

---

## 9. Pause / Seek / Replay

| Action | Behaviour |
| --- | --- |
| Pause | Audio pauses; clock loop stops; no emissions |
| Seek | `currentTime` set; manifest lookup by absolute ms; publish once |
| Replay | Zero provider calls; reuses compiled audio + manifest; `replayCount` unchanged semantics |
| Batch boundary | Manifest lookup spans batches by absolute ms |
| Transcript jump | Seek to cue `startMs`; same publish path |

---

## 10. Performance Targets

| Metric | Today (measured) | Target |
| --- | --- | --- |
| App-shell commits during playback | **~60/s** | **0** |
| Home/nav/session-list commits during playback | ~60/s | **0** |
| Active speaker/shot re-render | every frame | **only on boundary** |
| Subtitle re-render | every frame | **only on cue change** |
| Scrubber updates | 60/s | **4–10/s** (full rate while dragging) |
| Store emissions per 10 s | **600** | **≤ ~80** (cue+segment+shot+throttled scrub) |
| Audio sync | — | **unchanged** |
| Provider calls | — | **unchanged** |

---

## 11. Migration Steps

1. Add `src/lib/experience/compiled-playback.ts` — types + pure `buildCompiledSceneBatch` + `resolvePlaybackFrame`. **No UI changes yet.** Add unit tests asserting manifest fidelity against the existing timeline.
2. Add `src/lib/experience/playback-clock-store.ts` — external store with `useSyncExternalStore`.
3. Change `syncClock` to compare-and-publish (segment/cue/shot/visual + throttled scrub).
4. Move the player's clock consumers onto the new store, one at a time (subtitle → stage → shot → visual → scrubber).
5. Stop `useSessionEpisodes` from setting full-snapshot state on clock ticks.
6. Delete the dead `episode-audio-queue-engine.ts` + `useEpisodeAudioQueue` (separate cleanup, owner-approved).
7. Re-measure with the same probe; record before/after in the handoff.

Each step is independently shippable and leaves the app working.

---

## 12. Rollback

- Every step is additive or behaviour-preserving. If step 3–5 regress sync, revert to the previous commit for those files only; the manifest module (step 1) is inert and harmless.
- No schema, API, provider, or fixture change is involved anywhere in this plan.

---

## 13. Where Should This Live?

| Option | Assessment |
| --- | --- |
| **Inside WP-012.6** | Eligible — it is a rendering-architecture change with no product-visible behaviour change, and it directly serves the Home/Create rewrite quality bar |
| **WP-016 (Reliability & Performance)** | Also defensible — JR's lane already owns reliability |
| **Separate package** | Cleanest for review isolation |

**Recommendation:** Steps 1–2 (pure module + tests) can land in WP-012.6 safely; steps 3–6 are better as **WP-016** work with JR, because they touch the performance-critical playback engine. **Owner decision required (P2).**

---

## 14. Acceptance Criteria (if approved)

1. Measured store emissions during 10 s of playback drop from 600 to ≤ ~80.
2. `KuroAppShell` commits **0** times from the playback clock.
3. Subtitle changes exactly at cue boundaries (no drift > 50 ms).
4. Pause/seek/replay/batch-append all preserve sync.
5. Zero provider calls in replay.
6. `NO AUDIO, NO ADVANCE` unchanged.
7. Existing 125 baseline tests still pass plus new manifest tests.
