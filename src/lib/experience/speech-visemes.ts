import { quantizeArtStyleTime } from "@/lib/experience/art-style-motion";
import type { StudioArtStyle } from "@/lib/experience/studio-style";

export type VisemeShape =
  | "rest"
  | "closed-m"
  | "open-ah"
  | "wide-ee"
  | "round-oo"
  | "grin-laugh";

export type SpeechEmotion = "neutral" | "curious" | "explaining" | "reacting";
export type EyebrowState = "neutral" | "raised" | "thoughtful" | "happy";
export type LookDirection = "left" | "right" | "center";

export const VISEME_SHAPES: readonly VisemeShape[] = Object.freeze([
  "rest",
  "closed-m",
  "open-ah",
  "wide-ee",
  "round-oo",
  "grin-laugh",
]);

export type VisemeSource = {
  captionText: string;
  captionProgress: number;
  audioEnergy: number;
  emotion: SpeechEmotion;
  elapsedSec: number;
  isSpeaking: boolean;
  isPlaying: boolean;
  reducedMotion?: boolean;
};

export type SpeechFrameSample = {
  viseme: VisemeShape;
  energy: number;
  headBobY: number;
  headTiltDeg: number;
  gestureAmount: number;
  earBounceDeg: number;
  eyebrowState: EyebrowState;
};

/**
 * Extracts a deterministic sequence of viseme shapes strictly from caption text
 * and segment emotion so phoneme choices align with spoken syllables rather than volume spikes.
 */
export function extractCaptionVisemes(
  captionText: string,
  emotion: SpeechEmotion = "neutral",
): VisemeShape[] {
  const words = (captionText ?? "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return ["open-ah", "closed-m", "wide-ee"];
  }

  const seq: VisemeShape[] = [];
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (w.includes("haha") || (emotion === "reacting" && i % 4 === 1)) {
      seq.push("grin-laugh");
      seq.push("open-ah");
      continue;
    }
    if (/^[mbp]/.test(w)) {
      seq.push("closed-m");
    }
    if (/(oo|ou|ow|oh|o|u|w)/.test(w)) {
      seq.push("round-oo");
    } else if (/(ee|ea|ie|ei|i|y|e)/.test(w)) {
      seq.push("wide-ee");
    } else {
      seq.push("open-ah");
    }
    if (/[mbp]$/.test(w) || i % 3 === 2) {
      seq.push("closed-m");
    }
  }

  return seq.length > 0 ? seq : ["open-ah", "wide-ee", "round-oo"];
}

/**
 * Pure eye-direction helper: focused solo hosts or active speakers look toward camera/audience,
 * while co-hosts in wide/split framing look naturally toward the active speaker seat.
 */
export function resolveLookDirection(params: {
  hostIndex: number;
  activeSpeakerIndex: number;
  hostCount: 2 | 3;
  isSoloFocus?: boolean;
}): LookDirection {
  const { hostIndex, activeSpeakerIndex, hostCount, isSoloFocus = false } = params;
  if (isSoloFocus || hostIndex === activeSpeakerIndex) {
    return "center";
  }
  if (hostIndex < 0 || activeSpeakerIndex < 0 || hostIndex >= hostCount || activeSpeakerIndex >= hostCount) {
    return "center";
  }
  return activeSpeakerIndex > hostIndex ? "right" : "left";
}

/**
 * Computes real-audio-driven expression & viseme state without timers or DOM access.
 * - Caption text & caption progress determine approximate viseme choice.
 * - Real PCM audio energy scales mouth energy, vertical lift, ear bounce, and hand gestures.
 * - Paused or non-speaking hosts settle calmly to `rest`.
 */
export function computeRealAudioSpeechSample(source: VisemeSource): SpeechFrameSample {
  const {
    captionText,
    captionProgress,
    audioEnergy,
    emotion,
    elapsedSec,
    isSpeaking,
    isPlaying,
    reducedMotion = false,
  } = source;

  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const clampedEnergy = Number.isFinite(audioEnergy) ? Math.max(0, Math.min(1, audioEnergy)) : 0;
  const clampedProgress = Number.isFinite(captionProgress)
    ? Math.max(0, Math.min(1, captionProgress))
    : 0;

  if (!isPlaying || !isSpeaking) {
    const idleEyebrow: EyebrowState =
      emotion === "curious" ? "thoughtful" : emotion === "reacting" ? "happy" : "neutral";
    const breatheY = reducedMotion || !isPlaying ? 0 : Number((Math.sin(safeElapsed * 1.9) * 1.0).toFixed(2));
    const idleTilt = reducedMotion || !isPlaying ? 0 : Number((Math.sin(safeElapsed * 1.1) * 1.0).toFixed(2));
    const idleEar = reducedMotion || !isPlaying ? 0 : Number((Math.sin(safeElapsed * 1.9) * 1.0).toFixed(2));
    return {
      viseme: "rest",
      energy: 0.06,
      headBobY: breatheY,
      headTiltDeg: idleTilt,
      gestureAmount: 0,
      earBounceDeg: idleEar,
      eyebrowState: idleEyebrow,
    };
  }

  const visemeSeq = extractCaptionVisemes(captionText, emotion);
  const progressIdx = Math.min(
    visemeSeq.length - 1,
    Math.floor(clampedProgress * visemeSeq.length),
  );
  const phonemeViseme = visemeSeq[progressIdx] ?? "open-ah";

  // Near-zero PCM silence closes briefly to `closed-m`; spoken energy preserves caption-selected phoneme
  const viseme: VisemeShape =
    clampedEnergy < 0.05 && phonemeViseme !== "grin-laugh" ? "closed-m" : phonemeViseme;

  const eyebrowState: EyebrowState =
    emotion === "reacting" || viseme === "grin-laugh"
      ? "happy"
      : emotion === "curious"
        ? "raised"
        : emotion === "explaining" && clampedEnergy > 0.68
          ? "raised"
          : "neutral";

  if (reducedMotion) {
    return {
      viseme,
      energy: clampedEnergy,
      headBobY: 0,
      headTiltDeg: 0,
      gestureAmount: clampedEnergy > 0.2 ? 0.25 : 0,
      earBounceDeg: 0,
      eyebrowState,
    };
  }

  const headBobY = Number((-clampedEnergy * 3.6 + Math.sin(safeElapsed * 3.1) * 0.9).toFixed(2));
  const headTiltDeg =
    emotion === "curious"
      ? Number((3.4 + Math.sin(safeElapsed * 2.4) * 1.8).toFixed(2))
      : emotion === "reacting"
        ? Number((Math.sin(safeElapsed * 6.8) * (1.8 + clampedEnergy * 2.2)).toFixed(2))
        : Number((Math.sin(safeElapsed * 2.8) * (1.4 + clampedEnergy * 1.4)).toFixed(2));
  const gestureAmount = Number(
    Math.min(1, 0.2 + clampedEnergy * 0.72 + (emotion === "reacting" ? 0.1 : 0)).toFixed(2),
  );
  const earBounceDeg = Number(
    (Math.sin(safeElapsed * (emotion === "reacting" ? 10.5 : 8.0)) * (1.8 + clampedEnergy * 6.0)).toFixed(2),
  );

  return {
    viseme,
    energy: Number(clampedEnergy.toFixed(3)),
    headBobY,
    headTiltDeg,
    gestureAmount,
    earBounceDeg,
    eyebrowState,
  };
}

/**
 * Produces a coarse discrete key used by the parent speech-state scheduler so unchanged
 * viseme, eyebrow, head bucket, and gesture bucket samples skip redundant React state updates.
 */
export function buildQuantizedSpeechSampleKey(
  sample: SpeechFrameSample,
  elapsedSec: number,
  artStyle: StudioArtStyle,
): string {
  const stepped = quantizeArtStyleTime(elapsedSec, artStyle);
  const headBucket = Math.round(sample.headBobY);
  const gestureBucket = Math.round(sample.gestureAmount * 4);
  const styleStep =
    artStyle === "pixel-art" || artStyle === "claymation"
      ? Math.round(stepped * 100)
      : Math.round(sample.energy * 6);
  return `${sample.viseme}|${sample.eyebrowState}|${headBucket}|${gestureBucket}|${styleStep}`;
}
