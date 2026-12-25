import { EpisodeSchema, type Episode, type Host, type VisualCue } from "@contracts/episode.schema";
import type { KuroMascotState, KuroEyeExpression, KuroFinishMode } from "./mascot-3d/types";
import type { StudioArtStyle, StudioBackdrop, StudioCastStyle } from "./studio-style";

export const MEET_KURO_EPISODE_ID = "ep_sample_meet_kuro_v1";
export const MEET_KURO_AUDIO_CANDIDATES = ["/showcase/meet-kuro.wav", "/showcase/meet-kuro.mp3"] as const;
export const MEET_KURO_TIMING_URL = "/showcase/meet-kuro-timing.json";

const hosts = [
  ["Maya", "explainer", "#93C5FD"], ["Leo", "learner", "#FDBA74"], ["Sam", "skeptic", "#6EE7B7"],
] as const;
type Name = typeof hosts[number][0];
export type ShowcaseSceneId = "studio" | "portal" | "train" | "walk" | "school" | "space" | "forest" | "sketch" | "noir" | "finale";
export type ShowcaseTransitionKind = "cut" | "portal" | "fold" | "window" | "bell" | "channel" | "ripple" | "page" | "lamp" | "halo";
export type Sound = "glitch" | "chirp" | "paper-fold" | "channel-zap" | "clay-boing" | "sketch-draw" | "noir-click" | "finale-chime";
type Pose = readonly [x: number, y: number, width: number, tilt: number];
export interface ShowcaseKuroCue {
  state: KuroMascotState;
  finishMode: KuroFinishMode;
  eyeExpressionOverride: KuroEyeExpression;
  settle?: KuroEyeExpression;
  from: Pose;
  to: Pose;
}
type Line = readonly [name: Name, duration: number, words: string, visual?: VisualCue];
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
const guide = (eyeExpressionOverride: KuroEyeExpression, from: Pose, to: Pose,
  extra: Partial<ShowcaseKuroCue> = {}): ShowcaseKuroCue =>
  ({ state: "listening", finishMode: "plush", eyeExpressionOverride, from, to, ...extra });

export const MEET_KURO_BEATS: readonly ShowcaseBeatDefinition[] = [
  { scene: "studio", transition: "cut", art: "editorial-vector", cast: "classic", backdrop: "classic-studio", seats: duo,
    lines: [
      ["Maya", 4000, "Ever read the same paragraph three times on the ride home?"],
      ["Leo", 4100, "Every Friday. That's why I download podcasts on Spotify before the train."],
      ["Maya", 3800, "On tired days, hearing someone talk it through helps me."],
      ["Leo", 3100, "And a picture helps me remember. Like this graph.", {type:"fact-card",title:"A study routine",value:"Listen and recall",explanation:"Try explaining the idea from memory."}],
    ] },
  { scene: "portal", transition: "portal", art: "editorial-vector", cast: "classic", backdrop: "classic-studio", seats: duo,
    guide: guide("happy",[50,30,8,-15],[50,35,36,6]), sounds: [[0,"glitch"],[0.24,"chirp"]],
    lines: [["Leo",2200,"Wait. Is that Kuro in the graph?"],["Maya",1800,"He's waving us in!"]] },
  { scene: "train", transition: "fold", art: "paper-cutout", cast: "classic", backdrop: "classic-studio", seats: duo,
    guide: guide("happy",[14,30,21,12],[78,33,25,-9],{state:"preparing"}), sounds: [[0,"paper-fold"]],
    lines: [["Maya",3100,"Those are my lecture notes flying past!"],["Leo",2900,"Straight into my headphones. Next stop?"]] },
  { scene: "walk", transition: "window", art: "risograph", cast: "scholar", backdrop: "classic-studio", seats: duo,
    guide: guide("normal",[78,33,25,-9],[32,39,21,11]), sounds: [[0.4,"chirp"]],
    lines: [["Leo",3200,"The walk to school. Can I pick a topic?"],["Maya",3300,"Sure. Paste notes, or upload a PDF or DOCX."]] },
  { scene: "school", transition: "bell", art: "editorial-vector", cast: "scholar", backdrop: "classroom", seats: trio,
    guide: guide("starry",[32,39,21,-15],[79,41,24,4],{state:"ready"}), sounds: [[0.08,"chirp"]],
    lines: [["Sam",3200,"Hold on. Can you explain it without looking?"],["Leo",3300,"Sam! Okay, watch me draw each step.",{type:"fact-card",title:"Try it",value:"Recall",explanation:"Hide the steps, then draw them."}]] },
  { scene: "space", transition: "channel", art: "pixel-art", cast: "pets", backdrop: "observatory", seats: trio,
    guide: guide("dizzy",[80,42,23,0],[44,27,23,360],{finishMode:"studio",settle:"happy"}), sounds: [[0,"channel-zap"]],
    lines: [["Leo",3200,"Why am I a pixel cat in space?"],["Sam",2800,"Gravity's gone. Your coffee's escaping."]] },
  { scene: "forest", transition: "ripple", art: "claymation", cast: "pets", backdrop: "forest", seats: trio,
    guide: guide("squint",[50,15,26,3],[50,38,25,-4],{settle:"happy"}), sounds: [[0.22,"clay-boing"]],
    lines: [["Maya",2600,"Six art styles. Five casts."],["Leo",2400,"And two very floppy ears."]] },
  { scene: "sketch", transition: "page", art: "sketchbook", cast: "classic", backdrop: "classroom", seats: ["Sam","Maya"],
    guide: guide("normal",[16,29,20,-20],[85,35,18,22],{state:"preparing"}), sounds: [[0.15,"sketch-draw"]],
    lines: [["Sam",4500,"Now sketch the idea from memory. Then check your notes.",{type:"fact-card",title:"Self-check",value:"Sketch and verify",explanation:"Compare your drawing with the source."}]] },
  { scene: "noir", transition: "lamp", art: "editorial-vector", cast: "noir", backdrop: "classic-studio", seats: trio,
    guide: guide("squint",[82,39,20,10],[18,40,21,-8],{finishMode:"studio"}), sounds: [[0.05,"noir-click"]],
    lines: [["Maya",4500,"Case closed. Save it offline or export a portrait video."]] },
  { scene: "finale", transition: "halo", art: "editorial-vector", cast: "classic", backdrop: "classic-studio", seats: trio,
    guide: guide("starry",[50,45,16,-9],[50,39,25,0],{state:"ready"}), sounds: [[0.12,"finale-chime"],[0.68,"chirp"]],
    lines: [["Sam",2700,"Same lesson. What stuck with you?"],["Leo",2600,"The question I had to answer."],["Sam",1900,"Take it with you."],["Maya",2800,"Kuro. More voices. Clearer ideas."]] },
];

export const MEET_KURO_SCRIPT = MEET_KURO_BEATS.flatMap((beat) =>
  beat.lines.map(([name, durationMs, text, visualCue]) => ({
    beat, name, durationMs, text, speakerId: "host_" + name.toLowerCase(), visualCue: visualCue ?? {type:"none" as const},
  })));
export interface MeetKuroTimingManifest { boundariesMs: number[] }
const defaults = [0];
for (const line of MEET_KURO_SCRIPT) defaults.push(defaults.at(-1)! + line.durationMs);
export const MEET_KURO_DURATION = defaults.at(-1)!;
export const DEFAULT_SHOWCASE_TIMING: MeetKuroTimingManifest = { boundariesMs: defaults };
export function parseTiming(input: unknown): MeetKuroTimingManifest | undefined {
  if (!input || typeof input !== "object" || !("boundariesMs" in input)) return;
  const b = input.boundariesMs;
  if (!Array.isArray(b) || b.length !== defaults.length || b[0] !== 0 ||
    !b.every((n,i) => Number.isSafeInteger(n) && (!i || (n > b[i-1] && n - b[i-1] <= 120000)))) return;
  return { boundariesMs: [...b] };
}

export function resolveMeetKuroFrame(currentTimeMs: number, overrides?: MeetKuroTimingManifest) {
  const times = overrides?.boundariesMs ?? defaults;
  const totalDurationMs = times.at(-1)!;
  const time = Math.max(0, Math.min(totalDurationMs, Number.isFinite(currentTimeMs) ? currentTimeMs : 0));
  const next = times.findIndex(t => t > time);
  const index = next < 0 ? times.length - 2 : next - 1;
  const { beat, name } = MEET_KURO_SCRIPT[index];
  const first = MEET_KURO_SCRIPT.findIndex(line => line.beat === beat);
  const start = times[first], end = times[first + beat.lines.length];
  return { beat, name, index, first, time, totalDurationMs, sceneProgress: (time-start)/(end-start),
    turnProgress: (time-times[index])/(times[index+1]-times[index]), sceneElapsed: time-start };
}
export type ShowcaseFrame = ReturnType<typeof resolveMeetKuroFrame>;

export function createMeetKuroSampleEpisode(): Episode {
  const cast: Host[] = hosts.map(([name,role,accentColor],i) => ({
    id: "host_" + name.toLowerCase(), name, role, accentColor, voiceId: "voice_provisional_" + role + "_01",
    avatarId: "avatar_" + role + "_0" + (i+1),
  }));
  return EpisodeSchema.parse({
    id: MEET_KURO_EPISODE_ID, title: "Meet Kuro", topic: "Follow Kuro from the morning train to a classroom and beyond.",
    length: "deep", tone: "playful", status: "mock", hosts: cast, createdAt:"2026-12-15T00:00:00.000Z",
    segments: MEET_KURO_SCRIPT.map(({speakerId, durationMs, text, visualCue},order) => ({
      id: "show_" + (order+1), order, speakerId, durationMs, text, visualCue, emotion: text.endsWith("?") ? "curious" : "neutral",
    })),
  });
}
