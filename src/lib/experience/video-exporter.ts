import type { Episode } from "@contracts/episode.schema";
import {
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  EncodedVideoPacketSource,
  Mp4OutputFormat,
  Output,
} from "mediabunny";
import {
  computeWavAmplitudeEnvelope,
  sampleAudioEnvelopeAtMs,
} from "@/lib/experience/audio-envelope";
import {
  resolveCompiledPlaybackFrame,
  type CompiledEpisodePlayback,
} from "@/lib/experience/compiled-playback";
import type { StudioStyleConfig } from "@/lib/experience/studio-style";
import {
  renderEpisodeVideoFrame,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  type Canvas2DContextLike,
  type VideoPixelStageBuffer,
} from "@/lib/experience/video-canvas-renderer";
import type { SvgStageVideoRenderer } from "@/lib/experience/video-svg-frame-renderer";

export type VideoContainerExtension = "mp4" | "webm";
export type VideoExportMode = "primary-mp4" | "fallback-mp4" | "fallback-webm";

export interface VideoCodecCandidate {
  mimeType: string;
  extension: VideoContainerExtension;
}

/** Compatibility fallback MediaRecorder candidates ordered honestly. */
export const VIDEO_MIME_CANDIDATES: readonly VideoCodecCandidate[] = Object.freeze([
  { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
  { mimeType: "video/mp4", extension: "mp4" },
  { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
  { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
]);

export const H264_CODEC_CANDIDATES: readonly string[] = Object.freeze([
  "avc1.42001f",
  "avc1.4d001f",
  "avc1.64001f",
  "avc1.42E01E",
]);

export const VIDEO_BITRATE_BPS = 2_000_000;
export const AUDIO_BITRATE_BPS = 128_000;
export const KEYFRAME_INTERVAL_FRAMES = 45; // 1.5s at 30 FPS
export const MAX_EXPORT_DURATION_MS = 600_000; // 10 min safety guard
export const AAC_NORMALIZED_SAMPLE_RATE_HZ = 48_000;

export type NegotiatedVideoCodec =
  | {
      supported: true;
      mimeType: string;
      extension: VideoContainerExtension;
    }
  | {
      supported: false;
      reason: string;
    };

export interface VideoExportSupportResult {
  supported: boolean;
  primarySupported: boolean;
  mimeType?: string;
  extension?: VideoContainerExtension;
  reason?: string;
}

export interface ExportEpisodeVideoInput {
  episode: Episode;
  manifest: CompiledEpisodePlayback | null;
  studioStyle?: StudioStyleConfig;
  wavBlob: Blob;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
  onStatus?: (message: string) => void;
}

export interface ExportedEpisodeVideo {
  blob: Blob;
  mimeType: string;
  extension: VideoContainerExtension;
  filename: string;
  durationMs: number;
  width: number;
  height: number;
  mode: VideoExportMode;
  wallClockMs: number;
  peakEncodeQueueSize: number;
  audioSampleRateHz: number;
  resampledAudio: boolean;
  codecString: string;
}

/** Computes exact non-negative microsecond timestamp for frame `index`. */
export function computeVideoFrameTimestampUs(
  frameIndex: number,
  fps = VIDEO_FPS,
): number {
  const safeIndex = Math.max(0, Math.floor(frameIndex));
  return Math.round((safeIndex * 1_000_000) / fps);
}

/** Computes exact sample count when resampling mono audio to `targetSampleRateHz`. */
export function computeResampledFrameCount(
  durationSec: number,
  targetSampleRateHz = AAC_NORMALIZED_SAMPLE_RATE_HZ,
): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return 1;
  }
  return Math.max(1, Math.round(durationSec * targetSampleRateHz));
}

/**
 * Strips repeated/mismatched media extensions and `-kuro-video` suffixes case-insensitively
 * so exported filenames NEVER contain `.mp4.mp4`, `.mo4.mp4`, `.webm.mp4`, or `.wav.mp4`.
 */
export function sanitizeEpisodeFilenameStem(raw: string, fallback = "episode"): string {
  let cleaned = (raw ?? "").trim();
  let previous = "";
  while (cleaned !== previous) {
    previous = cleaned;
    cleaned = cleaned
      .replace(/(?:\.(?:mp4|mo4|webm|wav))+$/gi, "")
      .replace(/-kuro-video$/gi, "")
      .trim();
  }
  const slug = cleaned
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-kuro-video$/gi, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44)
    .replace(/-+$/g, "");
  return slug || fallback;
}

/** Resolves actual container extension from a concrete MIME string (never faking .mp4 on WebM). */
export function extensionForMimeType(mimeType: string): VideoContainerExtension {
  return mimeType.toLowerCase().includes("mp4") ? "mp4" : "webm";
}

/** Negotiates MediaRecorder compatibility fallback MIME without ever mislabeling WebM as MP4. */
export function negotiateVideoCodec(
  isTypeSupported?: ((mimeType: string) => boolean) | null,
): NegotiatedVideoCodec {
  const checker =
    isTypeSupported ??
    (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
      ? (mime: string) => MediaRecorder.isTypeSupported(mime)
      : null);

  if (!checker) {
    return {
      supported: false,
      reason: "Browser video recording fallback is not available in this environment.",
    };
  }

  for (const candidate of VIDEO_MIME_CANDIDATES) {
    try {
      if (checker(candidate.mimeType)) {
        return {
          supported: true,
          mimeType: candidate.mimeType,
          extension: extensionForMimeType(candidate.mimeType),
        };
      }
    } catch {
      // Try next candidate
    }
  }

  return {
    supported: false,
    reason: "No supported MP4 or WebM video encoding codec is available in this browser.",
  };
}

export interface WebCodecsProbeResult {
  supported: boolean;
  videoConfig?: VideoEncoderConfig;
  audioConfig?: AudioEncoderConfig;
  targetAudioSampleRateHz?: number;
  resampledRequired?: boolean;
  reason?: string;
}

/** Probes WebCodecs `VideoEncoder` (H.264) & `AudioEncoder` (AAC-LC, 24 kHz or 48 kHz fallback). */
export async function probeWebCodecsMp4Support(
  sourceSampleRateHz: number,
  probers?: {
    isVideoConfigSupported?: (cfg: VideoEncoderConfig) => Promise<{ supported?: boolean; config?: VideoEncoderConfig }>;
    isAudioConfigSupported?: (cfg: AudioEncoderConfig) => Promise<{ supported?: boolean; config?: AudioEncoderConfig }>;
  },
): Promise<WebCodecsProbeResult> {
  const checkVideo =
    probers?.isVideoConfigSupported ??
    (typeof VideoEncoder !== "undefined" && typeof VideoEncoder.isConfigSupported === "function"
      ? (cfg: VideoEncoderConfig) => VideoEncoder.isConfigSupported(cfg)
      : null);
  const checkAudio =
    probers?.isAudioConfigSupported ??
    (typeof AudioEncoder !== "undefined" && typeof AudioEncoder.isConfigSupported === "function"
      ? (cfg: AudioEncoderConfig) => AudioEncoder.isConfigSupported(cfg)
      : null);

  if (!checkVideo || !checkAudio) {
    return { supported: false, reason: "WebCodecs VideoEncoder/AudioEncoder unavailable." };
  }

  let selectedVideo: VideoEncoderConfig | undefined;
  for (const codec of H264_CODEC_CANDIDATES) {
    try {
      const candidate: VideoEncoderConfig = {
        codec,
        width: VIDEO_WIDTH,
        height: VIDEO_HEIGHT,
        bitrate: VIDEO_BITRATE_BPS,
        framerate: VIDEO_FPS,
        avc: { format: "avc" },
        hardwareAcceleration: "no-preference",
      };
      const res = await checkVideo(candidate);
      if (res.supported) {
        selectedVideo = res.config ?? candidate;
        break;
      }
    } catch {
      // Try next H.264 profile
    }
  }

  if (!selectedVideo) {
    return { supported: false, reason: "No supported WebCodecs H.264 profile found for 540x960." };
  }

  const rateCandidates =
    sourceSampleRateHz === AAC_NORMALIZED_SAMPLE_RATE_HZ
      ? [AAC_NORMALIZED_SAMPLE_RATE_HZ]
      : [sourceSampleRateHz, AAC_NORMALIZED_SAMPLE_RATE_HZ];

  let selectedAudio: AudioEncoderConfig | undefined;
  let chosenRate = AAC_NORMALIZED_SAMPLE_RATE_HZ;
  for (const rate of rateCandidates) {
    try {
      const candidate: AudioEncoderConfig = {
        codec: "mp4a.40.2",
        numberOfChannels: 1,
        sampleRate: rate,
        bitrate: AUDIO_BITRATE_BPS,
      };
      const res = await checkAudio(candidate);
      if (res.supported) {
        selectedAudio = res.config ?? candidate;
        chosenRate = rate;
        break;
      }
    } catch {
      // Try normalized 48 kHz AAC
    }
  }

  if (!selectedAudio) {
    return { supported: false, reason: "No supported WebCodecs AAC-LC configuration found." };
  }

  return {
    supported: true,
    videoConfig: selectedVideo,
    audioConfig: selectedAudio,
    targetAudioSampleRateHz: chosenRate,
    resampledRequired: chosenRate !== sourceSampleRateHz,
  };
}

/** Detects whether browser APIs required for either primary WebCodecs MP4 or fallback exist. */
export function detectVideoExportSupport(): VideoExportSupportResult {
  if (typeof document === "undefined") {
    return {
      supported: false,
      primarySupported: false,
      reason: "Video export requires a modern desktop or mobile browser.",
    };
  }

  const AudioCtx =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return {
      supported: false,
      primarySupported: false,
      reason: "This browser does not support Web Audio decoding for video export.",
    };
  }

  const hasWebCodecs =
    typeof VideoEncoder !== "undefined" &&
    typeof AudioEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof AudioData !== "undefined" &&
    typeof OfflineAudioContext !== "undefined";

  if (hasWebCodecs) {
    return {
      supported: true,
      primarySupported: true,
      mimeType: "video/mp4",
      extension: "mp4",
    };
  }

  const probeCanvas = document.createElement("canvas");
  if (typeof MediaRecorder !== "undefined" && typeof probeCanvas.captureStream === "function") {
    const fallback = negotiateVideoCodec();
    if (fallback.supported) {
      return {
        supported: true,
        primarySupported: false,
        mimeType: fallback.mimeType,
        extension: fallback.extension,
      };
    }
    return { supported: false, primarySupported: false, reason: fallback.reason };
  }

  return {
    supported: false,
    primarySupported: false,
    reason: "WebCodecs and MediaRecorder video export are not supported in this browser.",
  };
}

/** Creates a safe, bounded download filename with strictly ONE verified extension. */
export function buildEpisodeVideoFilename(
  episode: Pick<Episode, "id" | "title">,
  extension: VideoContainerExtension,
): string {
  const idFallback = sanitizeEpisodeFilenameStem(episode.id, "episode").slice(0, 32) || "episode";
  const slug = sanitizeEpisodeFilenameStem(episode.title, idFallback);
  return `${slug}-kuro-video.${extension}`;
}

function createAbortError(): Error {
  return typeof DOMException !== "undefined"
    ? new DOMException("Video export cancelled", "AbortError")
    : Object.assign(new Error("Video export cancelled"), { name: "AbortError" });
}

function validateMonoSamples(samples: Float32Array, label: string): void {
  if (samples.length === 0) {
    throw new Error(`${label} produced zero audio samples.`);
  }
  for (let i = 0; i < samples.length; i += 1) {
    if (!Number.isFinite(samples[i])) {
      throw new Error(`${label} produced non-finite sample at index ${i}.`);
    }
  }
}

async function decodeAndNormalizeMonoAudio(
  wavArrayBuffer: ArrayBuffer,
  targetSampleRateHz: number,
  signal?: AbortSignal,
): Promise<{
  samples: Float32Array<ArrayBuffer>;
  sampleRateHz: number;
  durationMs: number;
  resampled: boolean;
}> {
  const AudioCtx =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const tempCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await tempCtx.decodeAudioData(wavArrayBuffer.slice(0));
  } finally {
    await tempCtx.close().catch(() => undefined);
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  const durationMs = Math.max(100, Math.round(decoded.duration * 1000));
  const needsResample =
    decoded.sampleRate !== targetSampleRateHz || decoded.numberOfChannels !== 1;

  if (!needsResample) {
    const monoCopy = new Float32Array(decoded.getChannelData(0));
    validateMonoSamples(monoCopy, "Decoded audio");
    return {
      samples: monoCopy,
      sampleRateHz: decoded.sampleRate,
      durationMs,
      resampled: false,
    };
  }

  if (typeof OfflineAudioContext === "undefined") {
    throw new Error("OfflineAudioContext is required to resample episode audio to 48 kHz AAC.");
  }

  const targetFrames = computeResampledFrameCount(decoded.duration, targetSampleRateHz);
  const offline = new OfflineAudioContext(1, targetFrames, targetSampleRateHz);
  const bufferSource = offline.createBufferSource();
  bufferSource.buffer = decoded;
  bufferSource.connect(offline.destination);
  bufferSource.start(0);

  const rendered = await offline.startRendering();
  if (signal?.aborted) {
    throw createAbortError();
  }

  const samples = new Float32Array(rendered.getChannelData(0));
  validateMonoSamples(samples, "48 kHz resampled audio");

  return {
    samples,
    sampleRateHz: targetSampleRateHz,
    durationMs: Math.max(100, Math.round((samples.length / targetSampleRateHz) * 1000)),
    resampled: true,
  };
}

async function waitForQueueDrain(
  getQueueSize: () => number,
  maxQueue: number,
  signal?: AbortSignal,
): Promise<void> {
  while (getQueueSize() >= maxQueue) {
    if (signal?.aborted) {
      throw createAbortError();
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 4));
  }
}

function createVideoPixelStageBuffer(
  artStyle: StudioStyleConfig["artStyle"],
): VideoPixelStageBuffer | null {
  if (artStyle !== "pixel-art" || typeof document === "undefined") {
    return null;
  }
  const pixelWidth = 135;
  const pixelHeight = 168;
  const pixelCanvas = document.createElement("canvas");
  pixelCanvas.width = pixelWidth;
  pixelCanvas.height = pixelHeight;
  const pixelCtx =
    pixelCanvas.getContext("2d", { willReadFrequently: true }) ??
    pixelCanvas.getContext("2d");
  if (!pixelCtx) {
    pixelCanvas.width = 0;
    pixelCanvas.height = 0;
    return null;
  }
  pixelCtx.imageSmoothingEnabled = false;
  return {
    canvas: pixelCanvas,
    ctx: pixelCtx as unknown as Canvas2DContextLike,
    width: pixelWidth,
    height: pixelHeight,
  };
}

function disposeVideoPixelStageBuffer(buffer: VideoPixelStageBuffer | null): void {
  if (!buffer) return;
  const canvas = buffer.canvas as HTMLCanvasElement | null;
  if (canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function exportPrimaryWebCodecsMp4(
  input: ExportEpisodeVideoInput,
  wavArrayBuffer: ArrayBuffer,
  probe: WebCodecsProbeResult,
): Promise<ExportedEpisodeVideo> {
  const { episode, manifest, studioStyle, signal, onProgress, onStatus } = input;
  const startedAtMs = performance.now();

  if (!probe.supported || !probe.videoConfig || !probe.audioConfig || !probe.targetAudioSampleRateHz) {
    throw new Error(probe.reason ?? "WebCodecs MP4 configuration unsupported.");
  }

  onStatus?.("Exporting MP4 video…");
  onProgress?.(2);

  const envelope = computeWavAmplitudeEnvelope(wavArrayBuffer, 40);
  const normalizedAudio = await decodeAndNormalizeMonoAudio(
    wavArrayBuffer,
    probe.targetAudioSampleRateHz,
    signal,
  );
  if (signal?.aborted) {
    throw createAbortError();
  }

  const totalDurationMs = Math.max(
    100,
    manifest?.durationMs ?? normalizedAudio.durationMs,
    normalizedAudio.durationMs,
  );
  if (totalDurationMs > MAX_EXPORT_DURATION_MS) {
    throw new Error("Episode exceeds maximum browser export duration guard (10 minutes).");
  }

  const totalDurationUs = Math.round(totalDurationMs * 1000);
  const totalFrames = Math.max(1, Math.round((totalDurationMs / 1000) * VIDEO_FPS));

  const canvas = document.createElement("canvas");
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas context for MP4 export.");
  }
  const pixelStageBuffer = createVideoPixelStageBuffer(studioStyle?.artStyle ?? "editorial-vector");
  let svgStageRenderer: SvgStageVideoRenderer | null = null;
  if (typeof document !== "undefined") {
    try {
      const mod = await import("@/lib/experience/video-svg-frame-renderer");
      svgStageRenderer = mod.createSvgStageVideoRenderer();
    } catch {
      svgStageRenderer = null;
    }
  }

  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });

  const videoSource = new EncodedVideoPacketSource("avc");
  const audioSource = new EncodedAudioPacketSource("aac");
  output.addVideoTrack(videoSource, { frameRate: VIDEO_FPS });
  output.addAudioTrack(audioSource);

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let muxError: Error | null = null;
  let videoMuxChain = Promise.resolve();
  let audioMuxChain = Promise.resolve();
  let finalized = false;
  let peakEncodeQueueSize = 0;

  try {
    await output.start();

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        const packet = EncodedPacket.fromEncodedChunk(chunk);
        videoMuxChain = videoMuxChain
          .then(() => videoSource.add(packet, meta))
          .catch((err) => {
            muxError = err instanceof Error ? err : new Error(String(err));
          });
      },
      error: (err) => {
        muxError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure(probe.videoConfig);

    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        const packet = EncodedPacket.fromEncodedChunk(chunk);
        audioMuxChain = audioMuxChain
          .then(() => audioSource.add(packet, meta))
          .catch((err) => {
            muxError = err instanceof Error ? err : new Error(String(err));
          });
      },
      error: (err) => {
        muxError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure(probe.audioConfig);

    // 1. Encode all AAC audio chunks deterministically starting at timestamp 0
    const audioChunkFrames = 1024;
    const sampleRate = normalizedAudio.sampleRateHz;
    const totalSamples = normalizedAudio.samples.length;
    for (let offset = 0; offset < totalSamples; offset += audioChunkFrames) {
      if (signal?.aborted) throw createAbortError();
      if (muxError) throw muxError;

      const count = Math.min(audioChunkFrames, totalSamples - offset);
      const slice = new Float32Array(normalizedAudio.samples.subarray(offset, offset + count));
      const chunkTimestampUs = Math.round((offset * 1_000_000) / sampleRate);
      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate,
        numberOfFrames: count,
        numberOfChannels: 1,
        timestamp: chunkTimestampUs,
        data: slice,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      if (audioEncoder.encodeQueueSize > 8) {
        await waitForQueueDrain(() => audioEncoder?.encodeQueueSize ?? 0, 4, signal);
      }
    }
    await audioEncoder.flush();
    await audioMuxChain;
    if (muxError) throw muxError;

    onProgress?.(12);

    // 2. Render & encode deterministic 30 FPS VideoFrames faster-than-real-time
    let previousSegmentId: string | null = null;
    let lastKeyframeIndex = -KEYFRAME_INTERVAL_FRAMES;
    let prevAudioEnergy = 0;

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
      if (signal?.aborted) throw createAbortError();
      if (muxError) throw muxError;

      const timestampUs = computeVideoFrameTimestampUs(frameIdx, VIDEO_FPS);
      const nextTimestampUs =
        frameIdx + 1 < totalFrames
          ? computeVideoFrameTimestampUs(frameIdx + 1, VIDEO_FPS)
          : Math.max(timestampUs + 1, totalDurationUs);
      const durationUs = Math.max(1, nextTimestampUs - timestampUs);
      const elapsedMs = Math.min(totalDurationMs, timestampUs / 1000);
      const audioEnergy = sampleAudioEnvelopeAtMs(envelope, elapsedMs);

      const frameLookup = manifest ? resolveCompiledPlaybackFrame(manifest, elapsedMs) : null;
      const segmentId = frameLookup?.segmentId ?? null;
      const isShotCut =
        previousSegmentId !== null &&
        segmentId !== null &&
        segmentId !== previousSegmentId &&
        frameIdx - lastKeyframeIndex >= 12;
      previousSegmentId = segmentId;

      if (svgStageRenderer) {
        try {
          await svgStageRenderer.renderFrame(
            ctx,
            {
              episode,
              manifest,
              studioStyle,
              elapsedMs,
              audioEnergy,
              prevAudioEnergy,
            },
            signal,
          );
        } catch (err) {
          if (
            signal?.aborted ||
            (err instanceof DOMException && err.name === "AbortError") ||
            (err instanceof Error && err.name === "AbortError")
          ) {
            throw err;
          }
          svgStageRenderer.dispose();
          svgStageRenderer = null;
          renderEpisodeVideoFrame(ctx, {
            episode,
            manifest,
            studioStyle,
            elapsedMs,
            audioEnergy,
            pixelStageBuffer,
          });
        }
      } else {
        renderEpisodeVideoFrame(ctx, {
          episode,
          manifest,
          studioStyle,
          elapsedMs,
          audioEnergy,
          pixelStageBuffer,
        });
      }
      prevAudioEnergy = audioEnergy;

      const isKeyFrame =
        frameIdx === 0 ||
        frameIdx - lastKeyframeIndex >= KEYFRAME_INTERVAL_FRAMES ||
        isShotCut;
      if (isKeyFrame) {
        lastKeyframeIndex = frameIdx;
      }

      const videoFrame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: durationUs,
      });
      try {
        videoEncoder.encode(videoFrame, { keyFrame: isKeyFrame });
      } finally {
        videoFrame.close();
      }

      peakEncodeQueueSize = Math.max(peakEncodeQueueSize, videoEncoder.encodeQueueSize);
      if (videoEncoder.encodeQueueSize >= 4) {
        await waitForQueueDrain(() => videoEncoder?.encodeQueueSize ?? 0, 2, signal);
      }

      if (frameIdx % 4 === 0 || frameIdx === totalFrames - 1) {
        const pct = Math.min(96, 12 + Math.round(((frameIdx + 1) / totalFrames) * 84));
        onProgress?.(pct);
      }
    }

    if (signal?.aborted) throw createAbortError();

    await videoEncoder.flush();
    await videoMuxChain;
    if (muxError) throw muxError;

    await output.finalize();
    finalized = true;

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error("Finalized MP4 buffer was empty.");
    }

    onProgress?.(100);
    const filename = buildEpisodeVideoFilename(episode, "mp4");
    return {
      blob: new Blob([buffer], { type: "video/mp4" }),
      mimeType: "video/mp4",
      extension: "mp4",
      filename,
      durationMs: totalDurationMs,
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      mode: "primary-mp4",
      wallClockMs: Math.round(performance.now() - startedAtMs),
      peakEncodeQueueSize,
      audioSampleRateHz: sampleRate,
      resampledAudio: normalizedAudio.resampled,
      codecString: `${probe.videoConfig.codec},${probe.audioConfig.codec}`,
    };
  } finally {
    svgStageRenderer?.dispose();
    svgStageRenderer = null;
    disposeVideoPixelStageBuffer(pixelStageBuffer);
    canvas.width = 0;
    canvas.height = 0;
    if (videoEncoder && videoEncoder.state !== "closed") {
      try {
        videoEncoder.close();
      } catch {}
    }
    if (audioEncoder && audioEncoder.state !== "closed") {
      try {
        audioEncoder.close();
      } catch {}
    }
    if (!finalized && output.state === "started") {
      await output.cancel().catch(() => undefined);
    }
  }
}

async function exportWithMediaRecorderFallback(
  input: ExportEpisodeVideoInput,
  wavArrayBuffer: ArrayBuffer,
): Promise<ExportedEpisodeVideo> {
  const { episode, manifest, studioStyle, signal, onProgress, onStatus } = input;
  const startedAtMs = performance.now();
  const codec = negotiateVideoCodec();
  if (!codec.supported) {
    throw new Error(codec.reason);
  }

  onStatus?.(
    codec.extension === "webm"
      ? "Exporting WebM compatibility video…"
      : "Exporting compatibility MP4 video…",
  );

  const AudioCtx =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const envelope = computeWavAmplitudeEnvelope(wavArrayBuffer, 40);
  const audioCtx = new AudioCtx();
  let sourceNode: AudioBufferSourceNode | null = null;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let renderTimerId: number | null = null;
  let pixelStageBuffer: VideoPixelStageBuffer | null = null;
  let svgStageRenderer: SvgStageVideoRenderer | null = null;

  try {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => undefined);
    }

    const decodedAudio = await audioCtx.decodeAudioData(wavArrayBuffer.slice(0));
    if (signal?.aborted) throw createAbortError();

    const totalDurationMs = Math.max(
      100,
      manifest?.durationMs ?? 0,
      Math.round(decodedAudio.duration * 1000),
    );

    const canvas = document.createElement("canvas");
    canvas.width = VIDEO_WIDTH;
    canvas.height = VIDEO_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to initialize compatibility canvas context for video export.");
    }
    pixelStageBuffer = createVideoPixelStageBuffer(studioStyle?.artStyle ?? "editorial-vector");
    if (typeof document !== "undefined") {
      try {
        const mod = await import("@/lib/experience/video-svg-frame-renderer");
        svgStageRenderer = mod.createSvgStageVideoRenderer();
      } catch {
        svgStageRenderer = null;
      }
    }

    const initialEnergy = sampleAudioEnvelopeAtMs(envelope, 0);
    if (svgStageRenderer) {
      try {
        await svgStageRenderer.renderFrame(
          ctx,
          {
            episode,
            manifest,
            studioStyle,
            elapsedMs: 0,
            audioEnergy: initialEnergy,
            prevAudioEnergy: 0,
          },
          signal,
        );
      } catch (err) {
        if (
          signal?.aborted ||
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          throw err;
        }
        svgStageRenderer.dispose();
        svgStageRenderer = null;
        renderEpisodeVideoFrame(ctx, {
          episode,
          manifest,
          studioStyle,
          elapsedMs: 0,
          audioEnergy: initialEnergy,
          pixelStageBuffer,
        });
      }
    } else {
      renderEpisodeVideoFrame(ctx, {
        episode,
        manifest,
        studioStyle,
        elapsedMs: 0,
        audioEnergy: initialEnergy,
        pixelStageBuffer,
      });
    }

    const destination = audioCtx.createMediaStreamDestination();
    sourceNode = audioCtx.createBufferSource();
    sourceNode.buffer = decodedAudio;
    sourceNode.connect(destination);

    const videoStream = canvas.captureStream(VIDEO_FPS);
    stream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...destination.stream.getAudioTracks(),
    ]);

    const chunks: BlobPart[] = [];
    recorder = new MediaRecorder(stream, {
      mimeType: codec.mimeType,
      videoBitsPerSecond: VIDEO_BITRATE_BPS,
      audioBitsPerSecond: AUDIO_BITRATE_BPS,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      if (!recorder || !sourceNode) {
        reject(new Error("Compatibility recorder failed to initialize."));
        return;
      }
      let settled = false;
      const finishReject = (err: unknown) => {
        if (settled) return;
        settled = true;
        reject(err instanceof Error ? err : new Error("Video recording failed."));
      };
      const onAbort = () => {
        if (recorder && recorder.state !== "inactive") {
          try {
            recorder.stop();
          } catch {}
        }
        finishReject(createAbortError());
      };
      signal?.addEventListener("abort", onAbort, { once: true });

      recorder.onerror = () => {
        signal?.removeEventListener("abort", onAbort);
        finishReject(new Error("Browser compatibility encoder failed during export."));
      };
      recorder.onstop = () => {
        signal?.removeEventListener("abort", onAbort);
        if (settled) return;
        settled = true;
        const actualMime = recorder?.mimeType || codec.mimeType;
        resolve(new Blob(chunks, { type: actualMime }));
      };

      const startAudioTime = audioCtx.currentTime + 0.04;
      const frameIntervalMs = Math.max(16, Math.round(1000 / VIDEO_FPS));
      let stoppedRecording = false;

      onProgress?.(0);
      recorder.start(250);
      sourceNode.start(startAudioTime);

      sourceNode.onended = () => {
        if (stoppedRecording || signal?.aborted) return;
        stoppedRecording = true;
        if (renderTimerId !== null) {
          window.clearInterval(renderTimerId);
          renderTimerId = null;
        }
        renderEpisodeVideoFrame(ctx, {
          episode,
          manifest,
          studioStyle,
          elapsedMs: totalDurationMs,
          audioEnergy: 0,
          pixelStageBuffer,
        });
        onProgress?.(100);
        if (recorder && recorder.state !== "inactive") {
          recorder.stop();
        }
      };

      let prevFallbackEnergy = initialEnergy;
      let renderingFrame = false;
      renderTimerId = window.setInterval(() => {
        if (signal?.aborted || stoppedRecording || renderingFrame) return;
        const elapsedMs = Math.max(
          0,
          Math.min(totalDurationMs, (audioCtx.currentTime - startAudioTime) * 1000),
        );
        const energy = sampleAudioEnvelopeAtMs(envelope, elapsedMs);
        const prevEnergy = prevFallbackEnergy;
        prevFallbackEnergy = energy;

        const finishIfDone = () => {
          onProgress?.(Math.min(99, Math.max(0, Math.round((elapsedMs / totalDurationMs) * 100))));
          if (elapsedMs >= totalDurationMs && !stoppedRecording) {
            stoppedRecording = true;
            if (renderTimerId !== null) {
              window.clearInterval(renderTimerId);
              renderTimerId = null;
            }
            onProgress?.(100);
            if (recorder && recorder.state !== "inactive") {
              recorder.stop();
            }
          }
        };

        if (svgStageRenderer) {
          renderingFrame = true;
          void svgStageRenderer
            .renderFrame(
              ctx,
              {
                episode,
                manifest,
                studioStyle,
                elapsedMs,
                audioEnergy: energy,
                prevAudioEnergy: prevEnergy,
              },
              signal,
            )
            .catch(() => {
              if (signal?.aborted) return;
              svgStageRenderer?.dispose();
              svgStageRenderer = null;
              renderEpisodeVideoFrame(ctx, {
                episode,
                manifest,
                studioStyle,
                elapsedMs,
                audioEnergy: energy,
                pixelStageBuffer,
              });
            })
            .finally(() => {
              renderingFrame = false;
              finishIfDone();
            });
        } else {
          renderEpisodeVideoFrame(ctx, {
            episode,
            manifest,
            studioStyle,
            elapsedMs,
            audioEnergy: energy,
            pixelStageBuffer,
          });
          finishIfDone();
        }
      }, frameIntervalMs);
    });

    if (signal?.aborted) throw createAbortError();

    const actualMime = recordedBlob.type || codec.mimeType;
    const actualExt = extensionForMimeType(actualMime);
    const filename = buildEpisodeVideoFilename(episode, actualExt);

    return {
      blob: recordedBlob,
      mimeType: actualMime,
      extension: actualExt,
      filename,
      durationMs: totalDurationMs,
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      mode: actualExt === "mp4" ? "fallback-mp4" : "fallback-webm",
      wallClockMs: Math.round(performance.now() - startedAtMs),
      peakEncodeQueueSize: 0,
      audioSampleRateHz: decodedAudio.sampleRate,
      resampledAudio: false,
      codecString: actualMime,
    };
  } finally {
    svgStageRenderer?.dispose();
    svgStageRenderer = null;
    disposeVideoPixelStageBuffer(pixelStageBuffer);
    if (renderTimerId !== null) window.clearInterval(renderTimerId);
    if (sourceNode) {
      try {
        sourceNode.onended = null;
        sourceNode.stop();
      } catch {}
      try {
        sourceNode.disconnect();
      } catch {}
    }
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {}
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
    }
    await audioCtx.close().catch(() => undefined);
  }
}

/**
 * Exports a `540×960` (`9:16`) portrait broadcast video using WebCodecs + Mediabunny
 * finalized fast-start MP4 as primary path, falling back honestly to MediaRecorder ONLY if needed.
 */
export async function exportEpisodeVideo(
  input: ExportEpisodeVideoInput,
): Promise<ExportedEpisodeVideo> {
  const { wavBlob, signal } = input;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const support = detectVideoExportSupport();
  if (!support.supported) {
    throw new Error(support.reason ?? "Video export is unsupported in this browser.");
  }

  const wavArrayBuffer = await wavBlob.arrayBuffer();
  if (signal?.aborted) {
    throw createAbortError();
  }

  if (support.primarySupported) {
    // Compiled WAVs are 24 kHz mono; probe 24 kHz and normalize to 48 kHz AAC when needed.
    const probe = await probeWebCodecsMp4Support(24_000);
    if (probe.supported) {
      try {
        return await exportPrimaryWebCodecsMp4(input, wavArrayBuffer, probe);
      } catch (err) {
        if (
          signal?.aborted ||
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          throw err;
        }
        // Only fall back to MediaRecorder if primary fails before producing output and fallback exists
        const fallbackCodec = negotiateVideoCodec();
        if (!fallbackCodec.supported) {
          throw err;
        }
      }
    }
  }

  return exportWithMediaRecorderFallback(input, wavArrayBuffer);
}
