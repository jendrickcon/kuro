import type { Tone } from "@contracts/episode.schema";
import { quantizeArtStyleTime } from "@/lib/experience/art-style-motion";
import type { StudioArtStyle } from "@/lib/experience/studio-style";

export type VisemeShape =
  | "rest"
  | "closed-m"
  | "open-ah"
  | "wide-ee"
  | "round-oo"
  | "f-v"
  | "th-l"
  | "ch-sh"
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
  "f-v",
  "th-l",
  "ch-sh",
  "grin-laugh",
]);

export interface VisemeToken {
  shape: VisemeShape;
  weight: number;
}

export interface ToneMotionProfile {
  scale: number;
  browBias: "calm" | "neutral" | "lively";
}

export const TONE_MOTION_PROFILES: Readonly<Record<Tone, ToneMotionProfile>> = Object.freeze({
  serious: Object.freeze({ scale: 0.75, browBias: "calm" }),
  casual: Object.freeze({ scale: 1.0, browBias: "neutral" }),
  playful: Object.freeze({ scale: 1.25, browBias: "lively" }),
});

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
  prevAudioEnergy?: number;
  tone?: Tone;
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

const VOWEL_SHAPES = new Set<VisemeShape>(["open-ah", "wide-ee", "round-oo", "grin-laugh"]);
const CONSONANT_SHAPES = new Set<VisemeShape>(["closed-m", "f-v", "th-l", "ch-sh"]);
const LIGHT_STOPWORDS = new Set<string>([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "did", "for",
  "get", "go", "had", "has", "he", "her", "him", "his", "how", "i", "in", "is",
  "it", "its", "let", "may", "me", "my", "new", "no", "not", "now", "of", "old",
  "on", "one", "or", "our", "out", "see", "she", "so", "the", "to", "too", "up",
  "use", "was", "we", "who", "you",
]);

function pushVisemeToken(tokens: VisemeToken[], shape: VisemeShape, weight: number): void {
  const prev = tokens[tokens.length - 1];
  if (prev && prev.shape === shape) {
    return;
  }
  tokens.push({ shape, weight });
}

function tokenizeWordVisemes(word: string, emotion: SpeechEmotion): VisemeToken[] {
  if (!word) return [];
  if (word.includes("haha") || word === "lol" || word === "heh") {
    return [
      { shape: "grin-laugh", weight: 1.0 },
      { shape: "open-ah", weight: 0.8 },
    ];
  }

  const out: VisemeToken[] = [];
  const isStopword = LIGHT_STOPWORDS.has(word);
  let i = 0;

  while (i < word.length) {
    const rest = word.slice(i);

    // Suffixes & digraphs first (left-to-right greedy match)
    if (rest.startsWith("tion") || rest.startsWith("sion")) {
      pushVisemeToken(out, "ch-sh", 0.55);
      pushVisemeToken(out, "open-ah", 1.0);
      i += 4;
    } else if (rest.startsWith("ph")) {
      pushVisemeToken(out, "f-v", 0.55);
      i += 2;
    } else if (rest.startsWith("th")) {
      pushVisemeToken(out, "th-l", 0.55);
      i += 2;
    } else if (rest.startsWith("ch") || rest.startsWith("sh")) {
      pushVisemeToken(out, "ch-sh", 0.55);
      i += 2;
    } else if (
      rest.startsWith("oo") ||
      rest.startsWith("ou") ||
      rest.startsWith("ow") ||
      rest.startsWith("oh")
    ) {
      pushVisemeToken(out, "round-oo", 1.0);
      i += 2;
    } else if (
      rest.startsWith("ee") ||
      rest.startsWith("ea") ||
      rest.startsWith("ie") ||
      rest.startsWith("ei") ||
      rest.startsWith("ey")
    ) {
      pushVisemeToken(out, "wide-ee", 1.0);
      i += 2;
    } else if (
      rest.startsWith("ar") ||
      rest.startsWith("au") ||
      rest.startsWith("aw") ||
      rest.startsWith("ai") ||
      rest.startsWith("ay")
    ) {
      pushVisemeToken(out, "open-ah", 1.0);
      i += 2;
    } else {
      const ch = word[i];
      const nextCh = word[i + 1];
      const isVowel = ch === "a" || ch === "e" || ch === "i" || ch === "o" || ch === "u";

      // Skip doubled consonants
      if (!isVowel && nextCh === ch) {
        i += 1;
        continue;
      }

      // Skip silent final 'e' on longer words that already contain an earlier vowel
      if (
        ch === "e" &&
        i === word.length - 1 &&
        word.length > 2 &&
        /[aeiouy]/.test(word.slice(0, -1))
      ) {
        i += 1;
        continue;
      }

      if (ch === "m" || ch === "b" || ch === "p") {
        pushVisemeToken(out, "closed-m", 0.55);
      } else if (ch === "f" || ch === "v") {
        pushVisemeToken(out, "f-v", 0.55);
      } else if (ch === "l") {
        pushVisemeToken(out, "th-l", 0.55);
      } else if (ch === "j") {
        pushVisemeToken(out, "ch-sh", 0.55);
      } else if (ch === "w") {
        pushVisemeToken(out, "round-oo", 0.55);
      } else if (ch === "o" || ch === "u") {
        pushVisemeToken(out, "round-oo", 1.0);
      } else if (ch === "i" || ch === "e" || (ch === "y" && i > 0)) {
        pushVisemeToken(out, "wide-ee", 1.0);
      } else if (ch === "a") {
        pushVisemeToken(out, "open-ah", 1.0);
      }
      i += 1;
    }

    // Keep lightweight stopwords to a single primary token for smooth conversational pacing
    if (isStopword && out.length >= 1) {
      break;
    }
  }

  if (out.length === 0) {
    return [{ shape: emotion === "reacting" ? "grin-laugh" : "open-ah", weight: 0.75 }];
  }
  return out;
}

/**
 * Weighted grapheme-to-viseme tokenizer preserving left-to-right syllable order and placing
 * `rest` pauses strictly at punctuation boundaries (never artificially every 3rd word).
 */
export function tokenizeCaptionVisemes(
  captionText: string,
  emotion: SpeechEmotion = "neutral",
): VisemeToken[] {
  const raw = (captionText ?? "").toLowerCase();
  const chunks = raw.match(/[a-z']+|[,;:.!?—–]+/g) ?? [];
  const tokens: VisemeToken[] = [];

  for (const chunk of chunks) {
    if (/^[,;:.!?—–]+$/.test(chunk)) {
      if (tokens.length > 0 && tokens[tokens.length - 1]?.shape !== "rest") {
        tokens.push({ shape: "rest", weight: 0.75 });
      }
      continue;
    }
    const cleanWord = chunk.replace(/[^a-z]/g, "");
    if (!cleanWord) continue;
    const wordTokens = tokenizeWordVisemes(cleanWord, emotion);
    for (const tok of wordTokens) {
      pushVisemeToken(tokens, tok.shape, tok.weight);
    }
  }

  // Trim trailing pause so progress=1 lands cleanly on the final spoken viseme
  while (tokens.length > 1 && tokens[tokens.length - 1]?.shape === "rest") {
    tokens.pop();
  }

  if (tokens.length === 0) {
    return [
      { shape: "open-ah", weight: 1.0 },
      { shape: "closed-m", weight: 0.55 },
      { shape: "wide-ee", weight: 1.0 },
    ];
  }
  return tokens;
}

function selectTokenIndexByProgress(
  tokens: readonly VisemeToken[],
  captionProgress: number,
): number {
  if (tokens.length <= 1) return 0;
  const clamped = Number.isFinite(captionProgress) ? Math.max(0, Math.min(1, captionProgress)) : 0;
  if (clamped <= 0) return 0;
  if (clamped >= 1) return tokens.length - 1;

  let totalWeight = 0;
  for (const tok of tokens) {
    totalWeight += tok.weight;
  }
  if (totalWeight <= 0) return 0;

  const target = clamped * totalWeight;
  let acc = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    acc += tokens[i].weight;
    if (acc >= target) return i;
  }
  return tokens.length - 1;
}

/**
 * Extracts a deterministic sequence of viseme shapes strictly from caption text
 * and segment emotion so phoneme choices align with spoken syllables rather than volume spikes.
 */
export function extractCaptionVisemes(
  captionText: string,
  emotion: SpeechEmotion = "neutral",
): VisemeShape[] {
  return tokenizeCaptionVisemes(captionText, emotion).map((tok) => tok.shape);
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
    captionProgress,
    audioEnergy,
    prevAudioEnergy,
    tone = "casual",
    emotion,
    elapsedSec,
    isSpeaking,
    isPlaying,
    reducedMotion = false,
    wasMouthOpen = false,
  } = source;

  const toneProfile = TONE_MOTION_PROFILES[tone] ?? TONE_MOTION_PROFILES.casual;
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const clampedEnergy = Number.isFinite(audioEnergy) ? Math.max(0, Math.min(1, audioEnergy)) : 0;

  if (!isPlaying || !isSpeaking || clampedEnergy < 0.08) {
    const idleEyebrow: EyebrowState =
      tone === "serious"
        ? emotion === "curious"
          ? "thoughtful"
          : "neutral"
        : emotion === "curious"
          ? "thoughtful"
          : emotion === "reacting"
            ? "happy"
            : "neutral";
    const calmActive = isPlaying && !reducedMotion;
    const idleTilt = calmActive
      ? Number((Math.sin(safeElapsed * 0.72) * 0.65 * toneProfile.scale).toFixed(2))
      : 0;
    const idleEar = calmActive
      ? Number((Math.sin(safeElapsed * 1.1) * 0.55 * toneProfile.scale).toFixed(2))
      : 0;
    return {
      viseme: "rest",
      energy: 0.04,
      headBobY: 0,
      headTiltDeg: idleTilt,
      gestureAmount: 0,
      earBounceDeg: idleEar,
      eyebrowState: idleEyebrow,
      mouthOpen: false,
    };
  }

  const tokens = tokenizeCaptionVisemes(captionText, emotion);
  let tokenIdx = selectTokenIndexByProgress(tokens, captionProgress);
  let phonemeViseme = tokens[tokenIdx]?.shape ?? "open-ah";

  // Rising-onset vowel assist: when energy spikes sharply on a consonant, step to the upcoming vowel token
  const isRisingOnset =
    typeof prevAudioEnergy === "number" &&
    Number.isFinite(prevAudioEnergy) &&
    clampedEnergy - prevAudioEnergy >= 0.16;
  if (isRisingOnset && CONSONANT_SHAPES.has(phonemeViseme)) {
    const nextTok = tokens[tokenIdx + 1];
    if (nextTok && VOWEL_SHAPES.has(nextTok.shape)) {
      tokenIdx += 1;
      phonemeViseme = nextTok.shape;
    }
  }

  const mouthOpen = resolveMouthOpenWithHysteresis(clampedEnergy, wasMouthOpen);

  let viseme: VisemeShape;
  if (!mouthOpen || clampedEnergy < 0.16) {
    viseme = "closed-m";
  } else if (
    tone !== "serious" &&
    clampedEnergy >= 0.74 &&
    (emotion === "reacting" || phonemeViseme === "grin-laugh" || (tone === "playful" && clampedEnergy >= 0.86))
  ) {
    viseme = "grin-laugh";
  } else if (tone === "serious" && phonemeViseme === "grin-laugh") {
    viseme = "wide-ee";
  } else if (phonemeViseme === "rest") {
    viseme = clampedEnergy >= 0.42 ? "closed-m" : "rest";
  } else {
    viseme = phonemeViseme;
  }

  // Slow emotion + phrase waves decoupled from fast syllable energy, shaped by episode tone.
  const slowBrowWave = Math.sin(safeElapsed * 0.65);
  const raiseThreshold =
    toneProfile.browBias === "lively" ? 0.3 : toneProfile.browBias === "calm" ? 0.88 : 0.62;
  const thoughtThreshold =
    toneProfile.browBias === "lively" ? -0.82 : toneProfile.browBias === "calm" ? -0.25 : -0.68;
  const eyebrowState: EyebrowState =
    tone === "serious"
      ? emotion === "curious" || slowBrowWave < thoughtThreshold
        ? "thoughtful"
        : slowBrowWave > raiseThreshold
          ? "raised"
          : "neutral"
      : emotion === "reacting" || viseme === "grin-laugh"
        ? "happy"
        : emotion === "curious"
          ? slowBrowWave > (toneProfile.browBias === "lively" ? -0.1 : 0.2)
            ? "raised"
            : "thoughtful"
          : slowBrowWave > raiseThreshold
            ? toneProfile.browBias === "lively"
              ? "happy"
              : "raised"
            : slowBrowWave < thoughtThreshold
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

  const maxBobMin = tone === "casual" ? -1.6 : -2.2;
  const maxBobMax = tone === "casual" ? 0.7 : 1.0;
  const maxTilt = tone === "casual" ? 2.0 : 2.8;
  const emphasisBeat = Math.max(0, Math.sin(safeElapsed * 0.52 * 2 * Math.PI));
  const rawBob = (-0.5 - Math.sin(safeElapsed * 1.35) * 0.72 - emphasisBeat * 0.42) * toneProfile.scale;
  const headBobY = Number(Math.max(maxBobMin, Math.min(maxBobMax, rawBob)).toFixed(2));
  const rawTilt =
    ((emotion === "curious" ? 1.2 : 0) +
      Math.sin(safeElapsed * 0.75) * (emotion === "curious" ? 0.7 : 1.9)) *
    toneProfile.scale;
  const headTiltDeg = Number(Math.max(-maxTilt, Math.min(maxTilt, rawTilt)).toFixed(2));

  const phraseWave = Math.sin(safeElapsed * 0.48 * 2 * Math.PI - 2.501);
  const rawGesture =
    phraseWave > 0
      ? (0.12 + Math.sin(Math.min(1, phraseWave) * (Math.PI / 2)) * (emotion === "reacting" ? 0.6 : 0.56)) *
        toneProfile.scale
      : (0.06 + (phraseWave + 1) * 0.06) * toneProfile.scale;
  const gestureAmount = Number(Math.max(0, Math.min(0.95, rawGesture)).toFixed(2));
  const earBounceDeg = Number((Math.sin(safeElapsed * 2.2) * 2.1 * toneProfile.scale).toFixed(2));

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
