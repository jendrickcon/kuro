/**
 * Pure PCM WAV loudness envelope extractor and cadence sampler (`WP-012.8 Slice 3`).
 *
 * Runs cleanly without DOM, Canvas, React, or WebAudio so real compiled WAV buffers
 * drive `--kuro-audio-energy` smoothly via `requestAnimationFrame` with zero extra API calls
 * and zero browser autoplay/Safari muting side effects.
 */

export interface AudioEnvelope {
  frameMs: number;
  durationMs: number;
  samples: readonly number[];
}

export const EMPTY_AUDIO_ENVELOPE: AudioEnvelope = Object.freeze({
  frameMs: 40,
  durationMs: 0,
  samples: Object.freeze([]),
});

const NOISE_FLOOR_RMS = 0.012;
const SPEECH_NORM_SPAN = 0.24;

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

function toDataView(input: ArrayBuffer | Uint8Array): DataView | null {
  if (input instanceof ArrayBuffer) {
    return input.byteLength >= 44 ? new DataView(input) : null;
  }
  if (ArrayBuffer.isView(input)) {
    return input.byteLength >= 44
      ? new DataView(input.buffer, input.byteOffset, input.byteLength)
      : null;
  }
  return null;
}

/**
 * Extracts a normalized `[0..1]` RMS loudness envelope (`frameMs` resolution, default 40ms)
 * from a standard RIFF/WAVE 16-bit signed PCM buffer. Returns `EMPTY_AUDIO_ENVELOPE`
 * safely on malformed or non-PCM inputs.
 */
export function computeWavAmplitudeEnvelope(
  wavBytes: ArrayBuffer | Uint8Array,
  frameMs = 40,
): AudioEnvelope {
  const view = toDataView(wavBytes);
  if (!view) return EMPTY_AUDIO_ENVELOPE;

  if (readFourCC(view, 0) !== "RIFF" || readFourCC(view, 8) !== "WAVE") {
    return EMPTY_AUDIO_ENVELOPE;
  }

  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataLength = 0;

  let cursor = 12;
  const totalBytes = view.byteLength;
  while (cursor + 8 <= totalBytes) {
    const chunkId = readFourCC(view, cursor);
    const chunkSize = view.getUint32(cursor + 4, true);
    const payloadOffset = cursor + 8;

    if (payloadOffset > totalBytes) break;
    const clampedChunkSize = Math.min(chunkSize, totalBytes - payloadOffset);

    if (chunkId === "fmt " && clampedChunkSize >= 16) {
      audioFormat = view.getUint16(payloadOffset, true);
      numChannels = view.getUint16(payloadOffset + 2, true);
      sampleRate = view.getUint32(payloadOffset + 4, true);
      bitsPerSample = view.getUint16(payloadOffset + 14, true);
    } else if (chunkId === "data") {
      dataOffset = payloadOffset;
      dataLength = clampedChunkSize;
      break;
    }

    // RIFF chunks are word-aligned (2 bytes).
    const paddedSize = chunkSize + (chunkSize % 2);
    if (paddedSize <= 0 && chunkSize === 0) {
      cursor = payloadOffset;
    } else {
      cursor = payloadOffset + paddedSize;
    }
  }

  if (
    audioFormat !== 1 ||
    numChannels < 1 ||
    sampleRate <= 0 ||
    bitsPerSample !== 16 ||
    dataOffset < 0 ||
    dataLength < 2
  ) {
    return EMPTY_AUDIO_ENVELOPE;
  }

  const safeFrameMs = Math.max(10, Math.round(frameMs));
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  if (blockAlign <= 0) return EMPTY_AUDIO_ENVELOPE;

  const totalSampleFrames = Math.floor(dataLength / blockAlign);
  if (totalSampleFrames <= 0) return EMPTY_AUDIO_ENVELOPE;

  const samplesPerWindow = Math.max(1, Math.round((sampleRate * safeFrameMs) / 1000));
  const windowCount = Math.ceil(totalSampleFrames / samplesPerWindow);
  const envelope: number[] = new Array(windowCount);

  for (let w = 0; w < windowCount; w++) {
    const startFrame = w * samplesPerWindow;
    const endFrame = Math.min(totalSampleFrames, startFrame + samplesPerWindow);
    let sumSq = 0;
    let count = 0;

    for (let frame = startFrame; frame < endFrame; frame++) {
      const frameByteOffset = dataOffset + frame * blockAlign;
      for (let ch = 0; ch < numChannels; ch++) {
        const sample = view.getInt16(frameByteOffset + ch * bytesPerSample, true) / 32768;
        sumSq += sample * sample;
        count += 1;
      }
    }

    if (count === 0) {
      envelope[w] = 0;
      continue;
    }

    const rms = Math.sqrt(sumSq / count);
    if (rms <= NOISE_FLOOR_RMS) {
      envelope[w] = 0;
    } else {
      const normalized = Math.min(
        1,
        Math.pow((rms - NOISE_FLOOR_RMS) / SPEECH_NORM_SPAN, 0.72),
      );
      envelope[w] = Number(normalized.toFixed(4));
    }
  }

  const durationMs = Math.round((totalSampleFrames / sampleRate) * 1000);
  return {
    frameMs: safeFrameMs,
    durationMs,
    samples: envelope,
  };
}

/**
 * Samples an `AudioEnvelope` at `elapsedMs` with O(1) linear interpolation between frames.
 */
export function sampleAudioEnvelopeAtMs(
  envelope: AudioEnvelope | null | undefined,
  elapsedMs: number,
): number {
  if (!envelope || envelope.samples.length === 0 || !Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return 0;
  }
  if (envelope.durationMs > 0 && elapsedMs > envelope.durationMs) {
    return 0;
  }

  const frameMs = Math.max(1, envelope.frameMs);
  const exactIndex = elapsedMs / frameMs;
  const i0 = Math.floor(exactIndex);
  if (i0 >= envelope.samples.length) return 0;

  const s0 = envelope.samples[i0] ?? 0;
  const i1 = Math.min(envelope.samples.length - 1, i0 + 1);
  const s1 = envelope.samples[i1] ?? s0;
  const frac = exactIndex - i0;
  const interpolated = s0 + (s1 - s0) * frac;
  if (!Number.isFinite(interpolated)) return 0;
  return Math.max(0, Math.min(1, interpolated));
}

/**
 * Deterministic speech-cadence energy `[0..1]` for silent Sample Preview turns.
 * Always returns `0` when paused, idle, or in inter-turn padding.
 */
export function computeSampleCadenceEnergy(elapsedMs: number, isSpeaking: boolean): number {
  if (!isSpeaking || !Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return 0;
  }

  const tSec = elapsedMs / 1000;
  // Natural syllable + phrase cadence with brief breath pauses.
  const phraseEnvelope = 0.55 + 0.45 * Math.sin(tSec * 2.15 + 0.4);
  const syllableWave = 0.5 + 0.5 * Math.sin(tSec * 14.5);
  const stressWave = 0.5 + 0.5 * Math.cos(tSec * 6.2 - 0.5);
  const breathGate = Math.sin(tSec * 1.45) < -0.82 ? 0.15 : 1;

  const energy = (0.18 + 0.68 * (0.65 * syllableWave + 0.35 * stressWave)) * phraseEnvelope * breathGate;
  return Math.max(0, Math.min(1, Number(energy.toFixed(4))));
}
