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

export const MOUTH_OPEN_THRESHOLD = 0.14;
export const MOUTH_CLOSE_THRESHOLD = 0.09;
export const MOUTH_REST_THRESHOLD = 0.06;

/**
 * Hysteresis gate preventing lip-sync chatter around silence boundaries:
 * opens at `>= 0.14`, stays open until `<= 0.09`, and rests cleanly below `0.06`.
 */
export function resolveMouthOpenWithHysteresis(
  energy: number,
  wasMouthOpen = false,
): boolean {
  if (!Number.isFinite(energy) || energy < MOUTH_REST_THRESHOLD) {
    return false;
  }
  if (wasMouthOpen) {
    return energy > MOUTH_CLOSE_THRESHOLD;
  }
  return energy >= MOUTH_OPEN_THRESHOLD;
}

export type VisemeSource = {
  captionText: string;
  captionProgress: number;
  audioEnergy: number;
  emotion: SpeechEmotion;
  elapsedSec: number;
  isSpeaking: boolean;
  isPlaying: boolean;
  reducedMotion?: boolean;
  wasMouthOpen?: boolean;
};

export type SpeechFrameSample = {
  viseme: VisemeShape;
  energy: number;
  headBobY: number;
  headTiltDeg: number;
  gestureAmount: number;
  earBounceDeg: number;
  eyebrowState: EyebrowState;
  mouthOpen?: boolean;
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
 * Lively deterministic syllable + breath cadence curve for Create Studio preview animation
 * matching AI Studio's multi-wave conversational rhythm.
 */
export function computePreviewSpeechCadence(
  elapsedSec: number,
  emotion: SpeechEmotion = "explaining",
): number {
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const syllableRate = emotion === "reacting" ? 3.6 : 3.2;
  const rawWave = Math.sin(t * syllableRate * 2 * Math.PI);
  const waveB = 0.5 + 0.5 * Math.sin(t * 2.1 + 0.7);
  const breathPause = Math.sin(t * 1.45 + 0.4) < -0.78;
  if (breathPause) {
    return Number((0.045 + waveB * 0.025).toFixed(3));
  }
  if (rawWave < -0.32) {
    return Number((0.065 + ((rawWave + 1) / 0.68) * 0.021).toFixed(3));
  }
  const activeNorm = Math.max(0, (rawWave + 0.32) / 1.32);
  const peak = 0.3 + activeNorm * 0.48 + waveB * 0.14;
  return Number(Math.max(0.04, Math.min(1, peak)).toFixed(3));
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
  elapsedSec?: number;
  phraseGlance?: boolean;
}): LookDirection {
  const {
    hostIndex,
    activeSpeakerIndex,
    hostCount,
    isSoloFocus = false,
    elapsedSec = 0,
    phraseGlance = false,
  } = params;
  if (isSoloFocus) {
    return "center";
  }
  if (hostIndex < 0 || activeSpeakerIndex < 0 || hostIndex >= hostCount || activeSpeakerIndex >= hostCount) {
    return "center";
  }
  if (hostIndex === activeSpeakerIndex) {
    if (!phraseGlance) {
      return "center";
    }
    const safeSec = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
    const cycle = (safeSec * 0.42 + activeSpeakerIndex * 0.37) % 1;
    if (cycle < 0.74) {
      return "center";
    }
    const coHostIdx =
      activeSpeakerIndex === 0
        ? 1
        : activeSpeakerIndex === hostCount - 1
          ? hostCount - 2
          : Math.floor(safeSec) % 2 === 0
            ? 0
            : 2;
    return coHostIdx > hostIndex ? "right" : "left";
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
    audioEnergy,
    emotion,
    elapsedSec,
    isSpeaking,
    isPlaying,
    reducedMotion = false,
    wasMouthOpen = false,
  } = source;

  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const clampedEnergy = Number.isFinite(audioEnergy) ? Math.max(0, Math.min(1, audioEnergy)) : 0;

  if (!isPlaying || !isSpeaking || clampedEnergy < 0.08) {
    const idleEyebrow: EyebrowState =
      emotion === "curious" ? "thoughtful" : emotion === "reacting" ? "happy" : "neutral";
    const calmActive = isPlaying && !reducedMotion;
    const breatheY = calmActive ? Number((Math.sin(safeElapsed * 1.25) * 0.55).toFixed(2)) : 0;
    const idleTilt = calmActive ? Number((Math.sin(safeElapsed * 0.72) * 0.75).toFixed(2)) : 0;
    const idleEar = calmActive ? Number((Math.sin(safeElapsed * 1.1) * 0.65).toFixed(2)) : 0;
    return {
      viseme: "rest",
      energy: 0.04,
      headBobY: breatheY,
      headTiltDeg: idleTilt,
      gestureAmount: 0,
      earBounceDeg: idleEar,
      eyebrowState: idleEyebrow,
      mouthOpen: false,
    };
  }

  const visemeSeq = extractCaptionVisemes(captionText, emotion);
  const syllableRate = emotion === "reacting" ? 3.6 : 3.2;
  const syllableStep = Math.floor(safeElapsed * syllableRate);
  const phonemeViseme = visemeSeq[syllableStep % visemeSeq.length] ?? "open-ah";
  const mouthOpen = resolveMouthOpenWithHysteresis(clampedEnergy, wasMouthOpen);

  let viseme: VisemeShape;
  if (!mouthOpen || clampedEnergy < 0.16) {
    viseme = "closed-m";
  } else if (clampedEnergy >= 0.78 && (emotion === "reacting" || phonemeViseme === "grin-laugh")) {
    viseme = "grin-laugh";
  } else if (phonemeViseme === "rest") {
    viseme = clampedEnergy >= 0.48 ? "open-ah" : "wide-ee";
  } else {
    viseme = phonemeViseme;
  }

  // Slow emotion + phrase waves decoupled from fast syllable energy.
  const slowBrowWave = Math.sin(safeElapsed * 0.65);
  const eyebrowState: EyebrowState =
    emotion === "reacting" || viseme === "grin-laugh"
      ? "happy"
      : emotion === "curious"
        ? slowBrowWave > 0.2
          ? "raised"
          : "thoughtful"
        : slowBrowWave > 0.62
          ? "raised"
          : slowBrowWave < -0.68
            ? "thoughtful"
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
      mouthOpen,
    };
  }

  const emphasisBeat = Math.max(0, Math.sin(safeElapsed * 0.52 * 2 * Math.PI));
  const rawBob = -0.5 - Math.sin(safeElapsed * 1.35) * 0.72 - emphasisBeat * 0.42;
  const headBobY = Number(Math.max(-1.6, Math.min(0.7, rawBob)).toFixed(2));
  const rawTilt =
    (emotion === "curious" ? 1.2 : 0) +
    Math.sin(safeElapsed * 0.75) * (emotion === "curious" ? 0.7 : 1.9);
  const headTiltDeg = Number(Math.max(-2.0, Math.min(2.0, rawTilt)).toFixed(2));

  const phraseWave = Math.sin(safeElapsed * 0.48 * 2 * Math.PI - 2.501);
  const gestureAmount = Number(
    (phraseWave > 0
      ? 0.12 + Math.sin(Math.min(1, phraseWave) * (Math.PI / 2)) * (emotion === "reacting" ? 0.6 : 0.56)
      : 0.06 + (phraseWave + 1) * 0.06
    ).toFixed(2),
  );
  const earBounceDeg = Number((Math.sin(safeElapsed * 2.2) * 2.1).toFixed(2));

  return {
    viseme,
    energy: Number(clampedEnergy.toFixed(3)),
    headBobY,
    headTiltDeg,
    gestureAmount,
    earBounceDeg,
    eyebrowState,
    mouthOpen,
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
  const headBucket = Math.round(sample.headBobY * 4);
  const tiltBucket = Math.round(sample.headTiltDeg * 3);
  const gestureBucket = Math.round(sample.gestureAmount * 12);
  const styleStep =
    artStyle === "pixel-art" || artStyle === "claymation"
      ? Math.round(stepped * 100)
      : Math.round(sample.energy * 6);
  return `${sample.viseme}|${sample.eyebrowState}|${headBucket}|${tiltBucket}|${gestureBucket}|${styleStep}`;
}
