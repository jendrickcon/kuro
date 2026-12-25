export type ShowcaseSceneId =
  | "studio"
  | "train"
  | "aisle"
  | "neighborhood"
  | "classroom"
  | "space"
  | "forest"
  | "sketchbook"
  | "noir"
  | "lockup";

export type ShowcaseShotId =
  | "wide"
  | "frontHalf"
  | "insertPhone"
  | "wideAisle"
  | "halfBody";

export type ShowcaseTransitionId =
  | "glitch"
  | "flicker"
  | "phoneBurst"
  | "doorSlide"
  | "bellWipe"
  | "windowZoom"
  | "claySquish"
  | "pagePullback"
  | "inkToRain"
  | "haloShrink";

export type ShowcaseArtStyleLabel =
  | "Editorial Vector"
  | "Paper Cutout"
  | "Risograph"
  | "Pixel Art"
  | "Claymation"
  | "Sketchbook"
  | "Noir";

export type ShowcaseActorKey = "maya" | "leo" | "sam" | "kuro" | "stu";

export type ShowcaseSfxKind =
  | "glitch"
  | "pop"
  | "whoosh"
  | "doors"
  | "bell"
  | "rain";

export interface ShowcaseCaption {
  t: number;
  speaker: "" | "Maya" | "Leo" | "Sam" | "Kuro";
  text: string;
}

export interface ShowcaseBeat {
  id: string;
  start: number;
  end: number;
  scene: ShowcaseSceneId;
  artStyle: ShowcaseArtStyleLabel;
  shot: ShowcaseShotId;
  transitionIn: ShowcaseTransitionId | null;
  transitionDuration: number;
  captions: ShowcaseCaption[];
  actors: ShowcaseActorKey[];
}

export interface ShowcaseSfxCue {
  id: string;
  t: number;
  kind: ShowcaseSfxKind;
  beatId: string;
  note: string;
}

export interface ShotCameraTransform {
  scale: number;
  cx: number;
  cy: number;
  svgTransform: string;
}

export interface ResolvedShowcaseFrame {
  t: number;
  beat: ShowcaseBeat;
  beatIndex: number;
  prevBeat: ShowcaseBeat | null;
  localProgress: number;
  shotTransform: ShotCameraTransform;
  prevShotTransform: ShotCameraTransform | null;
  isTransitioning: boolean;
  transitionIn: ShowcaseTransitionId | null;
  transitionProgress: number;
  useFadeFallback: boolean;
  activeCaption: ShowcaseCaption | null;
  activeCaptionIndex: number;
  activeSpeaker: "" | "Maya" | "Leo" | "Sam" | "Kuro";
}

export const SHOWCASE_STAGE_WIDTH = 360;
export const SHOWCASE_STAGE_HEIGHT = 640;
export const SHOWCASE_DURATION_SEC = 93;
export const SHOWCASE_MAX_SEEK_SEC = 92.99;

/** Canonical scene start/end timing anchors (93.0s master timeline) */
export const SHOWCASE_TIMING = {
  studioStart: 0,
  studioEnd: 17.0,
  trainOpenStart: 17.0,
  trainPovStart: 22.0,
  trainPovEnd: 25.0,
  trainFlyStart: 25.0,
  trainFlyEnd: 26.0,
  aisleStart: 26.0,
  aisleEnd: 34.0,
  neighborhoodStart: 34.0,
  neighborhoodEnd: 40.5,
  classroomStart: 40.5,
  classroomHalfStart: 44.0,
  ceilingOpenerStart: 47.0,
  classroomEnd: 48.0,
  spaceStart: 48.0,
  ceilingOpenerEnd: 49.6,
  spaceEnd: 55.5,
  forestStart: 55.5,
  forestEnd: 64.5,
  sketchStart: 64.5,
  sketchEnd: 73.0,
  noirStart: 73.0,
  noirEnd: 80.5,
  returnPovStart: 80.5,
  returnPovEnd: 83.5,
  returnWideStart: 83.5,
  returnWideEnd: 88.5,
  lockupStart: 88.5,
  lockupEnd: 93.0,
} as const;

export const SHOWCASE_PALETTE = {
  cream: "#FAF7F2",
  coral: "#FF6B4A",
  brandCoral: "#D94B2B",
  gold: "#F5B942",
  cyan: "#4FE3F0",
  navy: "#2A2560",
  darkBg: "#141210",
  mayaBlue: "#3B6FD8",
  leoOrange: "#F08A2C",
  samGreen: "#3FAE6A",
} as const;

export const MEET_KURO_META = {
  id: "meet-kuro-showcase",
  title: "Meet Kuro",
  subtitle: "A trip with Kuro, Maya, Leo & Sam",
  durationLabel: "1:33",
  durationSec: SHOWCASE_DURATION_SEC,
} as const;

export function clamp(x: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, x));
}

export function lerp(a: number, b: number, p: number): number {
  return a + (b - a) * p;
}

export function smoothstep(x: number): number {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Range progress equivalent to animatic `ss(t, a, b)` */
export function rangeProgress(t: number, a: number, b: number): number {
  if (b === a) return t >= b ? 1 : 0;
  return clamp((t - a) / (b - a), 0, 1);
}

/** Deterministic seeded pseudo-random matching animatic `R(n)` */
export function seededRand(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5;
  return x - Math.floor(x);
}

/** Snap value to integer pixel grid (e.g. 4px for Pixel Art space scene) */
export function snapToGrid(value: number, step = 4): number {
  return Math.round(value / step) * step;
}

/** Quantize time to fixed stepped fps (e.g. 6fps pixel space, 8fps claymation) */
export function stepTime(t: number, fps: number): number {
  return Math.floor(t * fps) / fps;
}

function makeBeat(
  id: string,
  start: number,
  end: number,
  scene: ShowcaseSceneId,
  artStyle: ShowcaseArtStyleLabel,
  shot: ShowcaseShotId,
  transitionIn: ShowcaseTransitionId | null,
  captions: Array<[number, ShowcaseCaption["speaker"], string]>,
  actors: ShowcaseActorKey[] = [],
  transitionDuration = 0.8
): ShowcaseBeat {
  return {
    id,
    start,
    end,
    scene,
    artStyle,
    shot,
    transitionIn,
    transitionDuration,
    captions: captions.map(([t, speaker, text]) => ({ t, speaker, text })),
    actors,
  };
}

/**
 * 20 showcase beat records (0–93s).
 */
export const MEET_KURO_BEATS: readonly ShowcaseBeat[] = [
  makeBeat(
    "a1",
    0,
    6,
    "studio",
    "Editorial Vector",
    "wide",
    null,
    [
      [0.5, "Maya", "Real talk — podcasts have saved so many of my commutes."],
      [3.3, "Leo", "Same. That's why students download them like crazy."],
    ],
    ["maya", "leo"]
  ),
  makeBeat(
    "a2",
    6,
    10,
    "studio",
    "Editorial Vector",
    "wide",
    null,
    [[6.2, "Maya", "And look — students spend hours a week just in transit…"]],
    ["maya", "leo"]
  ),
  makeBeat(
    "a3",
    10,
    13,
    "studio",
    "Editorial Vector",
    "wide",
    null,
    [
      [10.3, "Leo", "Uh… is the graph supposed to do that?"],
      [11.8, "Kuro", "♪ *pop*"],
    ],
    ["maya", "leo", "kuro"]
  ),
  makeBeat(
    "a4",
    13,
    17,
    "studio",
    "Editorial Vector",
    "wide",
    "glitch",
    [[13.3, "Maya", "Wait, wait, wait—"]],
    ["maya", "leo", "kuro"],
    4.0
  ),
  makeBeat(
    "a5",
    17,
    18,
    "train",
    "Paper Cutout",
    "frontHalf",
    "flicker",
    [[17, "", "(calm train ambience)"]],
    ["stu"],
    1.0
  ),
  makeBeat(
    "b1",
    18,
    22,
    "train",
    "Paper Cutout",
    "frontHalf",
    null,
    [[18, "", "(calm train ambience)"]],
    ["stu"]
  ),
  makeBeat(
    "b2",
    22,
    25,
    "train",
    "Paper Cutout",
    "insertPhone",
    null,
    [
      [22.3, "", "*glitch*"],
      [23.8, "Kuro", "*pop*"],
    ],
    ["stu", "kuro"],
    0
  ),
  makeBeat(
    "b3",
    25,
    26,
    "train",
    "Paper Cutout",
    "frontHalf",
    null,
    [[25, "", "(phone flickers)"]],
    ["stu"]
  ),
  makeBeat(
    "b4",
    26,
    30,
    "aisle",
    "Paper Cutout",
    "wideAisle",
    null,
    [
      [26.3, "Leo", "Did we just fall out of someone's phone?!"],
      [28.3, "Maya", "That's Kuro. Honestly? Follow him."],
    ],
    ["maya", "leo", "kuro"]
  ),
  makeBeat(
    "b5",
    30,
    34,
    "aisle",
    "Paper Cutout",
    "wideAisle",
    null,
    [
      [30.6, "Kuro", "♪"],
      [31.3, "Maya", "He's headed for the doors — come on!"],
      [32.9, "Leo", "Wherever he goes, the show goes."],
    ],
    ["maya", "leo", "kuro"]
  ),
  makeBeat(
    "c1",
    34,
    40.5,
    "neighborhood",
    "Risograph",
    "wide",
    "doorSlide",
    [
      [34.4, "Maya", "Outside already? Look — he's hopping on everyone!"],
      [
        36.4,
        "Maya",
        "Their notes are flying up… he's turning them into a script.",
      ],
      [38.4, "Leo", "Pasted notes, a quick topic — anything works."],
    ],
    ["maya", "leo"],
    1.2
  ),
  makeBeat(
    "c2",
    40.5,
    44.0,
    "classroom",
    "Editorial Vector",
    "wide",
    "bellWipe",
    [
      [40.8, "Maya", "A school bell? Kuro's taking us to class."],
      [
        42.5,
        "Leo",
        "Look — he turned that handout into a diagram on the board.",
      ],
    ],
    ["maya", "leo"],
    1.0
  ),
  makeBeat(
    "c2b",
    44.0,
    47.0,
    "classroom",
    "Editorial Vector",
    "halfBody",
    null,
    [
      [44.2, "Maya", "Two voices help — but a third could ask what we'd miss…"],
      [45.6, "Sam", "Room for one more? Three voices, clearer ideas."],
    ],
    ["maya", "leo", "sam"]
  ),
  makeBeat(
    "c2c",
    47.0,
    48.0,
    "classroom",
    "Editorial Vector",
    "halfBody",
    null,
    [],
    ["maya", "leo", "sam"],
    0
  ),
  makeBeat(
    "c3",
    48.0,
    55.5,
    "space",
    "Pixel Art",
    "wide",
    "windowZoom",
    [
      [48.4, "Maya", "Kuro, that's the ceiling!"],
      [50.2, "Leo", "Okay, this is NOT a normal study session."],
      [52.6, "Maya", "Synced captions, though!"],
    ],
    ["maya", "leo", "sam"],
    1.6
  ),
  makeBeat(
    "c4",
    55.5,
    64.5,
    "forest",
    "Claymation",
    "wide",
    "claySquish",
    [
      [55.9, "Leo", "Kuro just swapped the whole art style on us!"],
      [57.6, "Sam", "Wait — am I a bunny?"],
      [59.7, "Maya", "Six art styles, six casts — one for every topic."],
    ],
    ["maya", "leo", "sam"],
    1.0
  ),
  makeBeat(
    "c5",
    64.5,
    73.0,
    "sketchbook",
    "Sketchbook",
    "wide",
    "pagePullback",
    [
      [64.8, "Leo", "Hold on — this whole forest is a drawing?"],
      [66.9, "Maya", "Visuals that show up right when we explain them."],
    ],
    ["maya", "leo", "kuro"],
    1.5
  ),
  makeBeat(
    "c6",
    73.0,
    80.5,
    "noir",
    "Noir",
    "wide",
    "inkToRain",
    [
      [73.4, "Maya", "Storm outside… and the signal's dropping."],
      [76.2, "Leo", "No signal? Still playing — saved offline."],
      [78.4, "Sam", "And exportable as video."],
    ],
    ["maya", "leo", "sam"],
    1.0
  ),
  makeBeat(
    "d1",
    80.5,
    83.5,
    "train",
    "Paper Cutout",
    "frontHalf",
    "haloShrink",
    [
      [80.7, "Kuro", "♪"],
      [82.0, "Leo", "He brought us right back to where we started."],
    ],
    ["stu"],
    3.0
  ),
  makeBeat(
    "d2",
    83.5,
    88.5,
    "train",
    "Paper Cutout",
    "frontHalf",
    null,
    [[84.0, "Maya", "So… where to next?"]],
    ["stu", "kuro"]
  ),
  makeBeat(
    "d3",
    88.5,
    93.0,
    "lockup",
    "Editorial Vector",
    "wide",
    null,
    [[89.0, "", "More voices. Clearer ideas."]],
    ["kuro"],
    0
  ),
] as const;

export const MEET_KURO_SFX_CUES: readonly ShowcaseSfxCue[] = [
  { id: "sfx-glitch-chart", t: 10.1, kind: "glitch", beatId: "a3", note: "Chart begins RGB glitch" },
  { id: "sfx-pop-kuro-studio", t: 11.8, kind: "pop", beatId: "a3", note: "Kuro pops into studio" },
  { id: "sfx-glitch-cut", t: 13.0, kind: "glitch", beatId: "a4", note: "Full-frame static tear" },
  { id: "sfx-glitch-phone", t: 22.3, kind: "glitch", beatId: "b2", note: "Phone screen glitch flash" },
  { id: "sfx-pop-phone", t: 23.8, kind: "pop", beatId: "b2", note: "Kuro pops out of phone" },
  { id: "sfx-whoosh-aisle", t: 26.2, kind: "whoosh", beatId: "b4", note: "Maya & Leo tumble into aisle" },
  { id: "sfx-doors-open", t: 34.0, kind: "doors", beatId: "c1", note: "Subway doors slide open" },
  { id: "sfx-pop-hop-1", t: 34.9, kind: "pop", beatId: "c1", note: "Note card pops from walker 1" },
  { id: "sfx-pop-hop-2", t: 36.0, kind: "pop", beatId: "c1", note: "Note card pops from walker 2" },
  { id: "sfx-bell-school", t: 40.5, kind: "bell", beatId: "c2", note: "School bell ripple wipe" },
  { id: "sfx-whoosh-window", t: 48.0, kind: "whoosh", beatId: "c3", note: "Window zoom into space" },
  { id: "sfx-pop-clay", t: 55.5, kind: "pop", beatId: "c4", note: "Claymation squish swap" },
  { id: "sfx-whoosh-page", t: 64.5, kind: "whoosh", beatId: "c5", note: "Sketchbook page pullback" },
  { id: "sfx-rain-noir", t: 73.0, kind: "rain", beatId: "c6", note: "Noir ink-to-rain tunnel ambience" },
  { id: "sfx-pop-halo", t: 80.7, kind: "pop", beatId: "d1", note: "Golden halo returns to phone" },
] as const;

export function getShotTransform(
  shot: ShowcaseShotId,
  localProgress: number
): ShotCameraTransform {
  const p = clamp(localProgress, 0, 1);
  let scale = 1;
  let cx = 180;
  let cy = 320;

  switch (shot) {
    case "wide":
      scale = 1;
      cx = 180;
      cy = 320;
      break;
    case "frontHalf":
      scale = 1.5 + p * 0.05;
      cx = 180;
      cy = 450;
      break;
    case "insertPhone":
      scale = 8;
      cx = 210;
      cy = 440;
      break;
    case "wideAisle":
      scale = 1 + p * 0.04;
      cx = 180;
      cy = 330;
      break;
    case "halfBody":
      scale = 1.9;
      cx = 180;
      cy = 300;
      break;
  }

  return {
    scale,
    cx,
    cy,
    svgTransform: `translate(180 320) scale(${scale.toFixed(4)}) translate(${-cx} ${-cy})`,
  };
}

export function getBeatAtTime(t: number): { beat: ShowcaseBeat; index: number } {
  const clamped = clamp(t, 0, SHOWCASE_MAX_SEEK_SEC);
  for (let i = 0; i < MEET_KURO_BEATS.length; i++) {
    if (clamped < MEET_KURO_BEATS[i].end) {
      return { beat: MEET_KURO_BEATS[i], index: i };
    }
  }
  const lastIdx = MEET_KURO_BEATS.length - 1;
  return { beat: MEET_KURO_BEATS[lastIdx], index: lastIdx };
}

export function getCaptionAtTime(
  t: number,
  beat?: ShowcaseBeat
): { caption: ShowcaseCaption | null; index: number } {
  const clamped = clamp(t, 0, SHOWCASE_MAX_SEEK_SEC);
  const b = beat ?? getBeatAtTime(clamped).beat;
  let found: ShowcaseCaption | null = null;
  let foundIndex = -1;

  for (let i = 0; i < b.captions.length; i++) {
    const cap = b.captions[i];
    if (cap.t <= clamped) {
      found = cap;
      foundIndex = i;
    }
  }

  if (found && clamped < found.t + 4.5) {
    return { caption: found, index: foundIndex };
  }
  return { caption: null, index: -1 };
}

export function getCaptionAudioUrl(beatId: string, captionIndex: number): string {
  return `/showcase/audio/${beatId}-${captionIndex}.wav`;
}

interface SpeakerDialogueSpan {
  speaker: ShowcaseCaption["speaker"];
  start: number;
  end: number;
}

const SPEAKER_DIALOGUE_SPANS: SpeakerDialogueSpan[] = (() => {
  const spans: SpeakerDialogueSpan[] = [];
  for (const beat of MEET_KURO_BEATS) {
    for (let i = 0; i < beat.captions.length; i++) {
      const cap = beat.captions[i];
      if (!cap.speaker) continue;
      const nextCapStart = i + 1 < beat.captions.length ? beat.captions[i + 1].t : beat.end;
      const end = Math.min(cap.t + 4.5, nextCapStart, beat.end);
      if (end > cap.t) {
        spans.push({ speaker: cap.speaker, start: cap.t, end });
      }
    }
  }
  return spans;
})();

const ACTOR_KEY_TO_SPEAKER: Record<ShowcaseActorKey, ShowcaseCaption["speaker"]> = {
  maya: "Maya",
  leo: "Leo",
  sam: "Sam",
  kuro: "Kuro",
  stu: "",
};

/**
 * Continuous C1-smooth speaking gesture weight (0..1) for a character at time `t`.
 * Ramps smoothly in over 0.36s and out over 0.42s around every dialogue line so
 * arm/torso/head gestures never snap or twitch on a single frame when lines start/end.
 */
export function computeSpeakerSmoothWeight(t: number, actorKey: ShowcaseActorKey): number {
  const speaker = ACTOR_KEY_TO_SPEAKER[actorKey];
  if (!speaker) return 0;
  const clamped = clamp(t, 0, SHOWCASE_MAX_SEEK_SEC);
  const fadeIn = 0.36;
  const fadeOut = 0.42;
  let weight = 0;
  for (let i = 0; i < SPEAKER_DIALOGUE_SPANS.length; i++) {
    const span = SPEAKER_DIALOGUE_SPANS[i];
    if (span.speaker !== speaker) continue;
    if (clamped < span.start - 0.08 || clamped > span.end + fadeOut) continue;
    const enter = smoothstep(clamp((clamped - (span.start - 0.08)) / fadeIn, 0, 1));
    const exit = 1 - smoothstep(clamp((clamped - (span.end - 0.06)) / fadeOut, 0, 1));
    const w = enter * exit;
    if (w > weight) weight = w;
  }
  return clamp(weight, 0, 1);
}

export function resolveShowcaseFrame(
  rawT: number,
  reducedMotion = false
): ResolvedShowcaseFrame {
  const t = clamp(rawT, 0, SHOWCASE_MAX_SEEK_SEC);
  const { beat, index: beatIndex } = getBeatAtTime(t);
  const prevBeat = beatIndex > 0 ? MEET_KURO_BEATS[beatIndex - 1] : null;
  const span = Math.max(0.001, beat.end - beat.start);
  const localProgress = clamp((t - beat.start) / span, 0, 1);

  const shotTransform = getShotTransform(beat.shot, localProgress);
  const prevShotTransform = prevBeat
    ? getShotTransform(
        prevBeat.shot,
        clamp(
          (prevBeat.end - 0.01 - prevBeat.start) /
            Math.max(0.001, prevBeat.end - prevBeat.start),
          0,
          1
        )
      )
    : null;

  const rawQ =
    beat.transitionDuration > 0
      ? (t - beat.start) / beat.transitionDuration
      : 1;
  const isTransitioning =
    Boolean(beat.transitionIn) &&
    prevBeat !== null &&
    rawQ >= 0 &&
    rawQ < 1;

  const { caption: activeCaption, index: activeCaptionIndex } =
    getCaptionAtTime(t, beat);

  return {
    t,
    beat,
    beatIndex,
    prevBeat,
    localProgress,
    shotTransform,
    prevShotTransform,
    isTransitioning,
    transitionIn: isTransitioning ? beat.transitionIn : null,
    transitionProgress: isTransitioning ? clamp(rawQ, 0, 1) : 1,
    useFadeFallback: isTransitioning && reducedMotion,
    activeCaption,
    activeCaptionIndex,
    activeSpeaker: activeCaption?.speaker ?? "",
  };
}

export function formatShowcaseTime(sec: number): string {
  const clamped = Math.max(0, Math.min(SHOWCASE_DURATION_SEC, sec));
  const mins = Math.floor(clamped / 60);
  const rem = Math.floor(clamped % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export interface ShowcaseAudioCueRow {
  beatId: string;
  captionIndex: number;
  audioPath: string;
  startSec: number;
  speaker: ShowcaseCaption["speaker"];
  text: string;
}

export function listShowcaseCaptionAudioRows(): ShowcaseAudioCueRow[] {
  const rows: ShowcaseAudioCueRow[] = [];
  for (const beat of MEET_KURO_BEATS) {
    beat.captions.forEach((cap, idx) => {
      rows.push({
        beatId: beat.id,
        captionIndex: idx,
        audioPath: getCaptionAudioUrl(beat.id, idx),
        startSec: cap.t,
        speaker: cap.speaker,
        text: cap.text,
      });
    });
  }
  return rows;
}
