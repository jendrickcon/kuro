import { clamp, type ShowcaseBeat, type ShowcaseCaption } from "./meet-kuro-showcase";

export interface ShowcaseVoiceEnergies {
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
  voices: Record<string, string>;
  ttsModels: Record<string, number>;
  lyriaBeds: string[];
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

export const VOICE_SPEAKING_THRESHOLD = 0.08;

/**
 * Returns the isolated per-speaker RMS loudness (0..1) at real master timestamp `masterSec`.
 * Strictly returns 0 whenever absent, out of bounds, or below the silence floor.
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
  const raw = arr[idx] / 100;
  return clamp(raw, 0, 1);
}

export function getAllSpeakerVoiceEnergies(
  timeline: MeetKuroMasterTimeline | undefined | null,
  masterSec: number,
): ShowcaseVoiceEnergies | undefined {
  if (!timeline) return undefined;
  return {
    maya: getSpeakerVoiceEnergy(timeline, "maya", masterSec),
    leo: getSpeakerVoiceEnergy(timeline, "leo", masterSec),
    sam: getSpeakerVoiceEnergy(timeline, "sam", masterSec),
  };
}

/**
 * Piecewise-linearly maps a real audio-first master timestamp (e.g. 0..104s)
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
  // Secondary check strictly on real RMS energy so mouth & audio can never disagree
  const e = getAllSpeakerVoiceEnergies(timeline, masterSec);
  if (!e) return "";
  const best = Math.max(e.maya, e.leo, e.sam);
  if (best < VOICE_SPEAKING_THRESHOLD) return "";
  if (best === e.maya) return "Maya";
  if (best === e.leo) return "Leo";
  return "Sam";
}
