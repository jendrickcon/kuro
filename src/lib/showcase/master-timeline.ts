import { clamp, smoothstep, type ShowcaseBeat, type ShowcaseCaption } from "./meet-kuro-showcase";

export interface ShowcaseVoiceEnergies {
  maya: number;
  leo: number;
  sam: number;
}

export interface ShowcaseTurnWeights {
  maya: number;
  leo: number;
  sam: number;
}

export interface MasterTimelineBeat extends ShowcaseBeat {
  origStart: number;
  origEnd: number;
}

export interface MasterTimelineCaption {
  id: string;
  beatId: string;
  speaker: ShowcaseCaption["speaker"];
  start: number;
  end: number;
  dur: number;
  text: string;
}

export interface MeetKuroMasterTimeline {
  version: number;
  engine: string;
  musicSource?: string;
  voices: Record<string, string>;
  ttsModels: Record<string, number>;
  lyriaBeds: string[];
  musicBedsUsed?: string[];
  durationSec: number;
  durationMs: number;
  overlapCount: number;
  frameMs: number;
  beats: MasterTimelineBeat[];
  captions: MasterTimelineCaption[];
  envelopes: {
    maya: number[];
    leo: number[];
    sam: number[];
  };
}

export const VOICE_SPEAKING_THRESHOLD = 0.09;

const TRI_WINDOW_OFFSETS = [-2, -1, 0, 1, 2] as const;
const TRI_WINDOW_WEIGHTS = [0.12, 0.22, 0.32, 0.22, 0.12] as const;

/**
 * Returns raw instantaneous isolated per-speaker RMS loudness (0..1) at `masterSec`.
 */
export function getSpeakerVoiceEnergy(
  timeline: MeetKuroMasterTimeline | undefined | null,
  speaker: "maya" | "leo" | "sam",
  masterSec: number,
): number {
  if (!timeline || !Number.isFinite(masterSec) || masterSec < 0) return 0;
  const arr = timeline.envelopes?.[speaker];
  if (!arr || !arr.length) return 0;
  const frameMs = timeline.frameMs > 0 ? timeline.frameMs : 20;
  const idx = Math.floor((masterSec * 1000) / frameMs);
  if (idx < 0 || idx >= arr.length) return 0;
  return clamp(arr[idx] / 100, 0, 1);
}

/**
 * Returns a weighted 5-frame (100ms) triangular moving average of speaker RMS loudness,
 * snapping cleanly to 0 whenever the center 20ms frame & neighbors are silent (< 0.06).
 * Eliminates raw 50 Hz lip jitter while staying tightly synchronized to every spoken word.
 */
export function getSmoothedSpeakerVoiceEnergy(
  timeline: MeetKuroMasterTimeline | undefined | null,
  speaker: "maya" | "leo" | "sam",
  masterSec: number,
): number {
  if (!timeline || !Number.isFinite(masterSec) || masterSec < 0) return 0;
  const arr = timeline.envelopes?.[speaker];
  if (!arr || !arr.length) return 0;
  const frameMs = timeline.frameMs > 0 ? timeline.frameMs : 20;
  const centerIdx = Math.floor((masterSec * 1000) / frameMs);
  if (centerIdx < 0 || centerIdx >= arr.length) return 0;

  let centerPeak = 0;
  let weighted = 0;
  for (let i = 0; i < TRI_WINDOW_OFFSETS.length; i++) {
    const idx = centerIdx + TRI_WINDOW_OFFSETS[i];
    const v = idx >= 0 && idx < arr.length ? clamp(arr[idx] / 100, 0, 1) : 0;
    if (Math.abs(TRI_WINDOW_OFFSETS[i]) <= 1 && v > centerPeak) centerPeak = v;
    weighted += v * TRI_WINDOW_WEIGHTS[i];
  }
  if (centerPeak < 0.06) return 0;
  return clamp(weighted, 0, 1);
}

/**
 * Smooth C1-continuous 0..1 turn activity envelope for body lean, head bob, gestures,
 * and eyebrows. Ramps smoothly in over 0.32s and out over 0.42s around each speaker's
 * dialogue captions so hosts NEVER snap sideways on micro-pauses between words!
 */
export function getSpeakerTurnWeight(
  timeline: MeetKuroMasterTimeline | undefined | null,
  speaker: "maya" | "leo" | "sam",
  masterSec: number,
): number {
  if (!timeline || !timeline.captions?.length || !Number.isFinite(masterSec)) return 0;
  const targetName = speaker === "maya" ? "Maya" : speaker === "leo" ? "Leo" : "Sam";
  const fadeIn = 0.32;
  const fadeOut = 0.42;
  let maxW = 0;
  for (let i = 0; i < timeline.captions.length; i++) {
    const cap = timeline.captions[i];
    if (cap.speaker !== targetName) continue;
    if (masterSec < cap.start - 0.14 || masterSec > cap.end + fadeOut) continue;
    const enter = smoothstep(clamp((masterSec - (cap.start - 0.14)) / fadeIn, 0, 1));
    const exit = 1 - smoothstep(clamp((masterSec - cap.end) / fadeOut, 0, 1));
    const w = enter * exit;
    if (w > maxW) maxW = w;
  }
  return clamp(maxW, 0, 1);
}

export function getAllSpeakerVoiceEnergies(
  timeline: MeetKuroMasterTimeline | undefined | null,
  masterSec: number,
): ShowcaseVoiceEnergies | undefined {
  if (!timeline) return undefined;
  return {
    maya: getSmoothedSpeakerVoiceEnergy(timeline, "maya", masterSec),
    leo: getSmoothedSpeakerVoiceEnergy(timeline, "leo", masterSec),
    sam: getSmoothedSpeakerVoiceEnergy(timeline, "sam", masterSec),
  };
}

export function getAllSpeakerTurnWeights(
  timeline: MeetKuroMasterTimeline | undefined | null,
  masterSec: number,
): ShowcaseTurnWeights | undefined {
  if (!timeline) return undefined;
  return {
    maya: getSpeakerTurnWeight(timeline, "maya", masterSec),
    leo: getSpeakerTurnWeight(timeline, "leo", masterSec),
    sam: getSpeakerTurnWeight(timeline, "sam", masterSec),
  };
}

/**
 * Piecewise-linearly maps a real audio-first master timestamp (e.g. 0..128s)
 * onto the canonical 0..93s choreography clock so every camera move, door slide,
 * transition, ceiling opener, CRT bonk, and lockup stays frame-locked to its beat.
 */
export function mapMasterTimeToChoreoTime(
  timeline: MeetKuroMasterTimeline | undefined | null,
  masterSec: number,
): number {
  if (!timeline || !timeline.beats?.length) return clamp(masterSec, 0, 92.99);
  const t = clamp(masterSec, 0, Math.max(0.01, timeline.durationSec - 0.01));
  for (let i = 0; i < timeline.beats.length; i++) {
    const b = timeline.beats[i];
    if (t < b.end || i === timeline.beats.length - 1) {
      const span = Math.max(0.001, b.end - b.start);
      const u = clamp((t - b.start) / span, 0, 1);
      return b.origStart + u * (b.origEnd - b.origStart);
    }
  }
  return 92.99;
}

export function resolveMasterCaptionAtTime(
  timeline: MeetKuroMasterTimeline | undefined | null,
  masterSec: number,
): MasterTimelineCaption | null {
  if (!timeline || !timeline.captions?.length) return null;
  const t = Math.max(0, masterSec);
  for (let i = 0; i < timeline.captions.length; i++) {
    const cap = timeline.captions[i];
    if (t >= cap.start && t <= cap.end + 0.12) {
      return cap;
    }
  }
  return null;
}

export function resolveActiveSpeakerAtMasterTime(
  timeline: MeetKuroMasterTimeline | undefined | null,
  masterSec: number,
): ShowcaseCaption["speaker"] {
  if (!timeline) return "";
  const cap = resolveMasterCaptionAtTime(timeline, masterSec);
  if (cap?.speaker) return cap.speaker;
  const e = getAllSpeakerVoiceEnergies(timeline, masterSec);
  if (!e) return "";
  const best = Math.max(e.maya, e.leo, e.sam);
  if (best < VOICE_SPEAKING_THRESHOLD) return "";
  if (best === e.maya) return "Maya";
  if (best === e.leo) return "Leo";
  return "Sam";
}
