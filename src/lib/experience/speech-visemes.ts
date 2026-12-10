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
  const syllableRate = emotion === "reacting" ? 6.4 : 5.2;
  const waveA = Math.max(0, Math.sin(t * syllableRate * Math.PI));
  const waveB = 0.5 + 0.5 * Math.sin(t * 2.7 + 0.8);
  const pauseDip = Math.sin(t * 1.65) > -0.74 ? 1 : 0.18;
  return Number(
    Math.max(0.1, Math.min(1, (0.24 + waveA * 0.62 + waveB * 0.2) * pauseDip)).toFixed(3),
  );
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
    captionProgress,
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
  const clampedProgress = Number.isFinite(captionProgress)
    ? Math.max(0, Math.min(1, captionProgress))
    : 0;

  if (!isPlaying || !isSpeaking || clampedEnergy < MOUTH_REST_THRESHOLD) {
    const idleEyebrow: EyebrowState =
      emotion === "curious" ? "thoughtful" : emotion === "reacting" ? "happy" : "neutral";
    const calmActive = isPlaying && !reducedMotion;
    const breatheY = calmActive ? Number((Math.sin(safeElapsed * 1.9) * 1.15).toFixed(2)) : 0;
    const idleTilt = calmActive ? Number((Math.sin(safeElapsed * 1.1) * 1.35).toFixed(2)) : 0;
    const idleEar = calmActive ? Number((Math.sin(safeElapsed * 1.9) * 1.1).toFixed(2)) : 0;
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
  const progressIdx = Math.min(
    visemeSeq.length - 1,
    Math.floor(clampedProgress * visemeSeq.length),
  );
  const phonemeViseme = visemeSeq[progressIdx] ?? "open-ah";
  const mouthOpen = resolveMouthOpenWithHysteresis(clampedEnergy, wasMouthOpen);

  let viseme: VisemeShape;
  if (!mouthOpen) {
    viseme = "closed-m";
  } else if (clampedEnergy >= 0.78 && (emotion === "reacting" || phonemeViseme === "grin-laugh")) {
    viseme = "grin-laugh";
  } else if (phonemeViseme === "closed-m" && clampedEnergy >= 0.56) {
    viseme = "open-ah";
  } else if (phonemeViseme === "rest") {
    viseme = clampedEnergy >= 0.48 ? "open-ah" : "wide-ee";
  } else {
    viseme = phonemeViseme;
  }

  const browWave = Math.sin(safeElapsed * 1.85);
  const eyebrowState: EyebrowState =
    emotion === "reacting" || viseme === "grin-laugh"
      ? "happy"
      : emotion === "curious"
        ? clampedEnergy >= 0.52 || browWave > 0.25
          ? "raised"
          : "thoughtful"
        : clampedEnergy >= 0.58 || (emotion === "explaining" && browWave > 0.55)
          ? "raised"
          : browWave < -0.62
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

  const rawBob = -clampedEnergy * 3.8 + Math.sin(safeElapsed * 3.3) * 1.15;
  const headBobY = Number(Math.max(-4.4, Math.min(1.3, rawBob)).toFixed(2));
  const rawTilt =
    emotion === "curious"
      ? 2.8 + Math.sin(safeElapsed * 2.4) * (1.1 + clampedEnergy * 0.8)
      : emotion === "reacting"
        ? Math.sin(safeElapsed * 6.8) * (1.6 + clampedEnergy * 2.6)
        : Math.sin(safeElapsed * 2.9) * (1.35 + clampedEnergy * 2.5);
  const headTiltDeg = Number(Math.max(-4.4, Math.min(4.4, rawTilt)).toFixed(2));
  const gestureAmount = Number(
    Math.min(1, 0.30 + clampedEnergy * 0.66 + (emotion === "reacting" ? 0.08 : 0)).toFixed(2),
  );
  const earBounceDeg = Number(
    (Math.sin(safeElapsed * (emotion === "reacting" ? 10.5 : 8.5)) * (2.2 + clampedEnergy * 6.5)).toFixed(2),
  );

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
  const headBucket = Math.round(sample.headBobY);
  const gestureBucket = Math.round(sample.gestureAmount * 4);
  const styleStep =
    artStyle === "pixel-art" || artStyle === "claymation"
      ? Math.round(stepped * 100)
      : Math.round(sample.energy * 6);
  return `${sample.viseme}|${sample.eyebrowState}|${headBucket}|${gestureBucket}|${styleStep}`;
}
