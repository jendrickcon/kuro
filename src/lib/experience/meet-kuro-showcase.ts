import { EpisodeSchema, type Episode, type Host, type VisualCue } from "@contracts/episode.schema";
import {
  MEET_KURO_BEATS as SHOWCASE_VIDEO_BEATS,
  SHOWCASE_DURATION_SEC,
  getCaptionAtTime,
} from "@/lib/showcase/meet-kuro-showcase";
import type { KuroMascotState, KuroEyeExpression, KuroFinishMode } from "./mascot-3d/types";
import type { StudioArtStyle, StudioBackdrop, StudioCastStyle } from "./studio-style";

export const MEET_KURO_EPISODE_ID = "ep_sample_meet_kuro_v1";
export const MEET_KURO_AUDIO_M4A_URL = "/showcase/meet-kuro-audio.m4a";
export const MEET_KURO_TIMELINE_URL = "/showcase/meet-kuro-timeline.json";
export const MEET_KURO_POSTER_URL = "/showcase/meet-kuro-poster.jpg";
export const MEET_KURO_AUDIO_CANDIDATES = ["/showcase/meet-kuro-audio.m4a", "/showcase/meet-kuro.wav", "/showcase/meet-kuro.mp3"] as const;
export const MEET_KURO_TIMING_URL = "/showcase/meet-kuro-timing.json";
export const MEET_KURO_DURATION_MS = SHOWCASE_DURATION_SEC * 1000;

const HOSTS = [
  ["Maya", "explainer", "#93C5FD"],
  ["Leo", "learner", "#FDBA74"],
  ["Sam", "skeptic", "#6EE7B7"],
] as const;
type Name = (typeof HOSTS)[number][0];

export type ShowcaseSceneId =
  | "studio"
  | "portal"
  | "train"
  | "walk"
  | "school"
  | "space"
  | "forest"
  | "sketch"
  | "noir"
  | "finale";

export type ShowcaseTransitionKind =
  | "cut"
  | "portal"
  | "fold"
  | "window"
  | "bell"
  | "channel"
  | "ripple"
  | "page"
  | "lamp"
  | "halo";

export type Sound =
  | "glitch"
  | "chirp"
  | "paper-fold"
  | "channel-zap"
  | "clay-boing"
  | "sketch-draw"
  | "noir-click"
  | "finale-chime";

type Pose = readonly [x: number, y: number, width: number, tilt: number];
export interface ShowcaseKuroCue {
  state: KuroMascotState;
  finishMode: KuroFinishMode;
  eyeExpressionOverride: KuroEyeExpression;
  settle?: KuroEyeExpression;
  from: Pose;
  to: Pose;
}

type Line = readonly [name: Name, startMs: number, words: string, visual?: VisualCue];
export interface ShowcaseBeatDefinition {
  scene: ShowcaseSceneId;
  transition: ShowcaseTransitionKind;
  art: StudioArtStyle;
  cast: StudioCastStyle;
  backdrop: StudioBackdrop;
  seats: readonly Name[];
  lines: readonly Line[];
  guide?: ShowcaseKuroCue;
  sounds?: readonly (readonly [number, Sound])[];
}

const duo = ["Maya", "Leo"] as const;
const trio = [...duo, "Sam"] as const;
const guide = (
  eyeExpressionOverride: KuroEyeExpression,
  from: Pose,
  to: Pose,
  extra: Partial<ShowcaseKuroCue> = {},
): ShowcaseKuroCue => ({
  state: "listening",
  finishMode: "plush",
  eyeExpressionOverride,
  from,
  to,
  ...extra,
});

/**
 * 26 EpisodeSchema-valid turns aligned 1:1 with the locked 93.0s `public/showcase/meet-kuro.mp4`
 * master timeline (29 spoken dialogue lines with 3 natural adjacent same-speaker merges).
 */
export const MEET_KURO_BEATS: readonly ShowcaseBeatDefinition[] = [
  {
    scene: "studio",
    transition: "cut",
    art: "editorial-vector",
    cast: "classic",
    backdrop: "classic-studio",
    seats: duo,
    lines: [
      ["Maya", 0, "Real talk — podcasts have saved so many of my commutes."],
      ["Leo", 3300, "Same. That's why students download them like crazy."],
      [
        "Maya",
        6200,
        "And look — students spend hours a week just in transit…",
        {
          type: "fact-card",
          title: "Commute study time",
          value: "6.2h / wk",
          explanation: "Turn idle transit time into focused audio review.",
        },
      ],
      ["Leo", 10300, "Uh… is the graph supposed to do that?"],
      ["Maya", 13300, "Wait, wait, wait—"],
    ],
  },
  {
    scene: "train",
    transition: "fold",
    art: "paper-cutout",
    cast: "classic",
    backdrop: "classic-studio",
    seats: duo,
    guide: guide("happy", [14, 30, 21, 12], [78, 33, 25, -9], { state: "preparing" }),
    sounds: [[0, "paper-fold"]],
    lines: [
      ["Leo", 26300, "Did we just fall out of someone's phone?!"],
      ["Maya", 28300, "That's Kuro. Honestly? Follow him. He's headed for the doors — come on!"],
      ["Leo", 32900, "Wherever he goes, the show goes."],
    ],
  },
  {
    scene: "walk",
    transition: "window",
    art: "risograph",
    cast: "scholar",
    backdrop: "classic-studio",
    seats: duo,
    guide: guide("normal", [78, 33, 25, -9], [32, 39, 21, 11]),
    sounds: [[0.4, "chirp"]],
    lines: [
      ["Maya", 34400, "Outside already? Look — he's hopping on everyone! Their notes are flying up… he's turning them into a script."],
      ["Leo", 38400, "Pasted notes, a quick topic — anything works."],
    ],
  },
  {
    scene: "school",
    transition: "bell",
    art: "editorial-vector",
    cast: "scholar",
    backdrop: "classroom",
    seats: trio,
    guide: guide("starry", [32, 39, 21, -15], [79, 41, 24, 4], { state: "ready" }),
    sounds: [[0.08, "chirp"]],
    lines: [
      ["Maya", 40800, "A school bell? Kuro's taking us to class."],
      [
        "Leo",
        42500,
        "Look — he turned that handout into a diagram on the board.",
        {
          type: "fact-card",
          title: "Visual breakdown",
          value: "Live board",
          explanation: "Key handouts turn into clear diagrams while hosts talk.",
        },
      ],
      ["Maya", 44200, "Two voices help — but a third could ask what we'd miss…"],
      ["Sam", 45800, "Room for one more? Three voices, clearer ideas."],
    ],
  },
  {
    scene: "space",
    transition: "channel",
    art: "pixel-art",
    cast: "astro",
    backdrop: "observatory",
    seats: trio,
    guide: guide("dizzy", [80, 42, 23, 0], [44, 27, 23, 360], {
      finishMode: "studio",
      settle: "happy",
    }),
    sounds: [[0, "channel-zap"]],
    lines: [
      ["Maya", 48400, "Kuro, that's the ceiling!"],
      ["Leo", 50200, "Okay, this is NOT a normal study session."],
      ["Maya", 52600, "Synced captions, though!"],
    ],
  },
  {
    scene: "forest",
    transition: "ripple",
    art: "claymation",
    cast: "pets",
    backdrop: "forest",
    seats: trio,
    guide: guide("squint", [50, 15, 26, 3], [50, 38, 25, -4], { settle: "happy" }),
    sounds: [[0.22, "clay-boing"]],
    lines: [
      ["Leo", 55900, "Kuro just swapped the whole art style on us!"],
      ["Sam", 57600, "Wait — am I a bunny?"],
      ["Maya", 59700, "Six art styles, six casts — one for every topic."],
    ],
  },
  {
    scene: "sketch",
    transition: "page",
    art: "sketchbook",
    cast: "classic",
    backdrop: "classroom",
    seats: ["Maya", "Leo"],
    guide: guide("normal", [16, 29, 20, -20], [85, 35, 18, 22], { state: "preparing" }),
    sounds: [[0.15, "sketch-draw"]],
    lines: [
      ["Leo", 64800, "Hold on — this whole forest is a drawing?"],
      [
        "Maya",
        66900,
        "Visuals that show up right when we explain them. Storm outside… and the signal's dropping.",
        {
          type: "fact-card",
          title: "Live visuals",
          value: "In sync",
          explanation: "Charts and diagrams appear right as each idea clicks.",
        },
      ],
    ],
  },
  {
    scene: "noir",
    transition: "lamp",
    art: "editorial-vector",
    cast: "noir",
    backdrop: "classic-studio",
    seats: trio,
    guide: guide("squint", [82, 39, 20, 10], [18, 40, 21, -8], { finishMode: "studio" }),
    sounds: [[0.05, "noir-click"]],
    lines: [
      ["Leo", 76200, "No signal? Still playing — saved offline."],
      ["Sam", 78400, "And exportable as video."],
    ],
  },
  {
    scene: "finale",
    transition: "halo",
    art: "editorial-vector",
    cast: "classic",
    backdrop: "classic-studio",
    seats: trio,
    guide: guide("starry", [50, 45, 16, -9], [50, 39, 25, 0], { state: "ready" }),
    sounds: [
      [0.12, "finale-chime"],
      [0.68, "chirp"],
    ],
    lines: [
      ["Leo", 82000, "He brought us right back to where we started."],
      ["Maya", 84000, "So… where to next? More voices. Clearer ideas."],
    ],
  },
];

export const MEET_KURO_SCRIPT = MEET_KURO_BEATS.flatMap((beat) =>
  beat.lines.map(([name, startMs, text, visualCue]) => ({
    beat,
    name,
    startMs,
    text,
    speakerId: "host_" + name.toLowerCase(),
    visualCue: visualCue ?? { type: "none" as const },
  })),
);

export interface MeetKuroTimingManifest {
  boundariesMs: number[];
}

const DEFAULT_BOUNDARIES: number[] = MEET_KURO_SCRIPT.map((row) => row.startMs);
DEFAULT_BOUNDARIES.push(MEET_KURO_DURATION_MS);

export const MEET_KURO_DURATION = MEET_KURO_DURATION_MS;
export const DEFAULT_SHOWCASE_TIMING: MeetKuroTimingManifest = {
  boundariesMs: DEFAULT_BOUNDARIES,
};

export function parseTiming(input: unknown): MeetKuroTimingManifest | undefined {
  if (!input || typeof input !== "object" || !("boundariesMs" in input)) return;
  const b = input.boundariesMs;
  if (
    !Array.isArray(b) ||
    b.length !== DEFAULT_BOUNDARIES.length ||
    b[0] !== 0 ||
    !b.every(
      (n, i) => Number.isSafeInteger(n) && (!i || (n > b[i - 1] && n - b[i - 1] <= 120000)),
    )
  ) {
    return;
  }
  return { boundariesMs: [...b] };
}

export function resolveMeetKuroFrame(
  currentTimeMs: number,
  overrides?: MeetKuroTimingManifest,
) {
  const times = overrides?.boundariesMs ?? DEFAULT_BOUNDARIES;
  const totalDurationMs = times.at(-1)!;
  const time = Math.max(
    0,
    Math.min(totalDurationMs, Number.isFinite(currentTimeMs) ? currentTimeMs : 0),
  );
  const next = times.findIndex((t) => t > time);
  const index = next < 0 ? times.length - 2 : next - 1;
  const { beat, name } = MEET_KURO_SCRIPT[index];
  const first = MEET_KURO_SCRIPT.findIndex((line) => line.beat === beat);
  const start = times[first];
  const end = times[first + beat.lines.length];
  return {
    beat,
    name,
    index,
    first,
    time,
    totalDurationMs,
    sceneProgress: end > start ? (time - start) / (end - start) : 0,
    turnProgress: times[index + 1] > times[index] ? (time - times[index]) / (times[index + 1] - times[index]) : 0,
    sceneElapsed: time - start,
  };
}

export type ShowcaseFrame = ReturnType<typeof resolveMeetKuroFrame>;

/** Live caption helper reading directly from the 93s showcase video beats. */
export function getShowcaseCaptionAtMs(currentTimeMs: number): {
  speaker: "" | "Maya" | "Leo" | "Sam" | "Kuro";
  text: string;
} | null {
  const { caption } = getCaptionAtTime(Math.max(0, currentTimeMs) / 1000);
  return caption ? { speaker: caption.speaker, text: caption.text } : null;
}

export function createMeetKuroSampleEpisode(): Episode {
  const cast: Host[] = HOSTS.map(([name, role, accentColor], i) => ({
    id: "host_" + name.toLowerCase(),
    name,
    role,
    accentColor,
    voiceId: "voice_provisional_" + role + "_01",
    avatarId: "avatar_" + role + "_0" + (i + 1),
  }));
  return EpisodeSchema.parse({
    id: MEET_KURO_EPISODE_ID,
    title: "Meet Kuro",
    topic: "Follow Kuro from the morning train to a classroom and beyond.",
    length: "deep",
    tone: "playful",
    status: "mock",
    hosts: cast,
    createdAt: "2026-12-15T00:00:00.000Z",
    segments: MEET_KURO_SCRIPT.map(({ speakerId, text, visualCue }, order) => ({
      id: "show_" + (order + 1),
      order,
      speakerId,
      durationMs: DEFAULT_BOUNDARIES[order + 1] - DEFAULT_BOUNDARIES[order],
      text,
      visualCue,
      emotion: text.endsWith("?") ? "curious" : "neutral",
    })),
  });
}

export { SHOWCASE_VIDEO_BEATS };
