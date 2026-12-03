import type { Episode } from "@contracts/episode.schema";
import {
  computeWavAmplitudeEnvelope,
  sampleAudioEnvelopeAtMs,
} from "@/lib/experience/audio-envelope";
import type { CompiledEpisodePlayback } from "@/lib/experience/compiled-playback";
import type { StudioStyleConfig } from "@/lib/experience/studio-style";
import {
  renderEpisodeVideoFrame,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "@/lib/experience/video-canvas-renderer";

export type VideoContainerExtension = "mp4" | "webm";

export interface VideoCodecCandidate {
  mimeType: string;
  extension: VideoContainerExtension;
}

export const VIDEO_MIME_CANDIDATES: readonly VideoCodecCandidate[] = Object.freeze([
  { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
  { mimeType: "video/mp4", extension: "mp4" },
  { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
  { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
]);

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
}

export interface ExportedEpisodeVideo {
  blob: Blob;
  mimeType: string;
  extension: VideoContainerExtension;
  filename: string;
  durationMs: number;
  width: number;
  height: number;
}

/**
 * Resolves the actual file extension from a concrete recorded MIME string so an `.mp4`
 * filename is NEVER emitted on WebM container bytes.
 */
export function extensionForMimeType(mimeType: string): VideoContainerExtension {
  return mimeType.toLowerCase().includes("mp4") ? "mp4" : "webm";
}

/**
 * Negotiates the best supported MediaRecorder video+audio MIME container without faking extensions.
 */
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
      reason: "Browser MediaRecorder video export is not supported in this environment.",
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
    reason: "No supported MP4 or WebM video recording codec is available in this browser.",
  };
}

/** Detects whether browser APIs required for silent offscreen 9:16 video export exist. */
export function detectVideoExportSupport(): VideoExportSupportResult {
  if (typeof document === "undefined" || typeof MediaRecorder === "undefined") {
    return {
      supported: false,
      reason: "Video export requires a modern desktop or mobile browser.",
    };
  }

  const probeCanvas = document.createElement("canvas");
  if (typeof probeCanvas.captureStream !== "function") {
    return {
      supported: false,
      reason: "This browser does not support offscreen canvas stream recording.",
    };
  }

  const AudioCtx =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return {
      supported: false,
      reason: "This browser does not support Web Audio decoding for video export.",
    };
  }

  const codec = negotiateVideoCodec();
  if (!codec.supported) {
    return { supported: false, reason: codec.reason };
  }

  return {
    supported: true,
    mimeType: codec.mimeType,
    extension: codec.extension,
  };
}

/** Creates a safe, bounded download filename matching the actual exported container extension. */
export function buildEpisodeVideoFilename(
  episode: Pick<Episode, "id" | "title">,
  extension: VideoContainerExtension,
): string {
  const slug =
    episode.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 44)
      .replace(/-+$/g, "") ||
    episode.id
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) ||
    "episode";
  return `${slug}-kuro-video.${extension}`;
}

function createAbortError(): Error {
  return typeof DOMException !== "undefined"
    ? new DOMException("Video export cancelled", "AbortError")
    : Object.assign(new Error("Video export cancelled"), { name: "AbortError" });
}

/**
 * Exports a silent offscreen `540×960` (`9:16`) broadcast video muxed with the compiled
 * WAV track via Web Audio (`createMediaStreamDestination`) and `MediaRecorder`.
 */
export async function exportEpisodeVideo(
  input: ExportEpisodeVideoInput,
): Promise<ExportedEpisodeVideo> {
  const { episode, manifest, studioStyle, wavBlob, signal, onProgress } = input;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const support = detectVideoExportSupport();
  if (!support.supported || !support.mimeType || !support.extension) {
    throw new Error(support.reason ?? "Video export is unsupported in this browser.");
  }

  const AudioCtx =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : (globalThis as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const wavArrayBuffer = await wavBlob.arrayBuffer();
  if (signal?.aborted) {
    throw createAbortError();
  }

  // Extract RMS voice envelope BEFORE decodeAudioData detaches its copy.
  const envelope = computeWavAmplitudeEnvelope(wavArrayBuffer, 40);
  const audioCtx = new AudioCtx();
  let sourceNode: AudioBufferSourceNode | null = null;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let renderTimerId: number | null = null;

  try {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => undefined);
    }

    const decodedAudio = await audioCtx.decodeAudioData(wavArrayBuffer.slice(0));
    if (signal?.aborted) {
      throw createAbortError();
    }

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
      throw new Error("Unable to initialize offscreen 2D canvas context for video export.");
    }

    // Paint initial frame before capturing stream so frame 0 is immediately populated.
    renderEpisodeVideoFrame(ctx, {
      episode,
      manifest,
      studioStyle,
      elapsedMs: 0,
      audioEnergy: sampleAudioEnvelopeAtMs(envelope, 0),
    });

    const destination = audioCtx.createMediaStreamDestination();
    sourceNode = audioCtx.createBufferSource();
    sourceNode.buffer = decodedAudio;
    // Route strictly to MediaStreamDestination (never audioCtx.destination) for silent export.
    sourceNode.connect(destination);

    const videoStream = canvas.captureStream(VIDEO_FPS);
    stream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...destination.stream.getAudioTracks(),
    ]);

    const chunks: BlobPart[] = [];
    recorder = new MediaRecorder(stream, {
      mimeType: support.mimeType,
      videoBitsPerSecond: 2_200_000,
      audioBitsPerSecond: 128_000,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      if (!recorder || !sourceNode) {
        reject(new Error("Recorder failed to initialize."));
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
        finishReject(new Error("Browser video encoder failed during export."));
      };

      recorder.onstop = () => {
        signal?.removeEventListener("abort", onAbort);
        if (settled) return;
        settled = true;
        const actualMime = recorder?.mimeType || support.mimeType || "video/webm";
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
        });
        onProgress?.(100);
        if (recorder && recorder.state !== "inactive") {
          recorder.stop();
        }
      };

      renderTimerId = window.setInterval(() => {
        if (signal?.aborted || stoppedRecording) return;
        const elapsedMs = Math.max(
          0,
          Math.min(totalDurationMs, (audioCtx.currentTime - startAudioTime) * 1000),
        );
        const energy = sampleAudioEnvelopeAtMs(envelope, elapsedMs);
        renderEpisodeVideoFrame(ctx, {
          episode,
          manifest,
          studioStyle,
          elapsedMs,
          audioEnergy: energy,
        });
        const pct = Math.min(99, Math.max(0, Math.round((elapsedMs / totalDurationMs) * 100)));
        onProgress?.(pct);

        if (elapsedMs >= totalDurationMs) {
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
      }, frameIntervalMs);
    });

    if (signal?.aborted) {
      throw createAbortError();
    }

    const actualMime = recordedBlob.type || support.mimeType;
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
    };
  } finally {
    if (renderTimerId !== null) {
      window.clearInterval(renderTimerId);
      renderTimerId = null;
    }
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
