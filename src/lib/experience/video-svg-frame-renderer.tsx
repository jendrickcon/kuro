"use client";

import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import type { Episode } from "@contracts/episode.schema";
import {
  StudioStageCompositeSvg,
  resolveCompositeCamLayout,
} from "@/components/kuro/studio/studio-stage-composite-svg";
import {
  quantizeArtStyleTime,
  snapCrispCelPixelBuffer,
} from "@/lib/experience/art-style-motion";
import {
  resolveCompiledPlaybackFrame,
  resolveCompiledSubtitleCue,
  type CompiledEpisodePlayback,
} from "@/lib/experience/compiled-playback";
import { selectEditorialShot } from "@/lib/experience/editorial-shot-selector";
import {
  buildQuantizedSpeechSampleKey,
  computeRealAudioSpeechSample,
  type SpeechEmotion,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
import {
  DEFAULT_STUDIO_STYLE_CONFIG,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import { buildSubtitleCues, resolveActiveSubtitleCue } from "@/lib/experience/subtitle-cues";
import {
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  drawRoundedRect,
  renderVisualCueHud,
  wrapCanvasText,
} from "@/lib/experience/video-canvas-renderer";

const PIXEL_BUFFER_W = 150;
const PIXEL_BUFFER_H = 266;

export interface SvgStageFrameInput {
  episode: Episode;
  manifest: CompiledEpisodePlayback | null;
  studioStyle?: StudioStyleConfig;
  elapsedMs: number;
  audioEnergy: number;
  prevAudioEnergy?: number;
  reducedMotion?: boolean;
}

export interface SvgStageVideoRenderer {
  renderFrame: (
    ctx: CanvasRenderingContext2D,
    input: SvgStageFrameInput,
    signal?: AbortSignal,
  ) => Promise<void>;
  getStats: () => { stageRasterCount: number; frameCount: number; cacheHits: number };
  dispose: () => void;
}

function drawTopRightTurnBadge(
  ctx: CanvasRenderingContext2D,
  turnIndex: number,
  totalTurns: number,
): void {
  const paddedTurn = String(turnIndex + 1).padStart(2, "0");
  const paddedTotal = String(totalTurns).padStart(2, "0");
  const label = `${paddedTurn}/${paddedTotal}`;

  ctx.save();
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const textW = ctx.measureText(label).width;
  const badgeW = Math.max(58, Math.ceil(textW + 22));
  const badgeH = 28;
  const badgeX = VIDEO_WIDTH - 16 - badgeW;
  const badgeY = 16;

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 8);
  ctx.fillStyle = "rgba(20, 18, 16, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(250, 247, 242, 0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "rgba(250, 247, 242, 0.88)";
  ctx.fillText(label, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);
  ctx.restore();
}

function drawLiveCaptionPill(
  ctx: CanvasRenderingContext2D,
  lines: readonly string[],
): void {
  const cleanLines = lines.map((l) => l.trim()).filter(Boolean).slice(0, 2);
  if (cleanLines.length === 0) return;

  ctx.save();
  ctx.font = '600 18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const maxInnerW = 452;
  const wrapped: string[] = [];
  for (const raw of cleanLines) {
    const parts = wrapCanvasText(ctx, raw, maxInnerW, 2 - wrapped.length);
    wrapped.push(...parts);
    if (wrapped.length >= 2) break;
  }
  if (wrapped.length === 0) {
    ctx.restore();
    return;
  }

  let widest = 0;
  for (const line of wrapped) {
    widest = Math.max(widest, ctx.measureText(line).width);
  }
  const padX = 18;
  const padY = 11;
  const lineH = 24;
  const pillW = Math.min(492, Math.max(120, Math.ceil(widest + padX * 2)));
  const pillH = wrapped.length * lineH + padY * 2;
  const pillX = (VIDEO_WIDTH - pillW) / 2;
  const pillY = VIDEO_HEIGHT - 56 - pillH;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 10);
  ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#F9FAFB";
  for (let i = 0; i < wrapped.length; i += 1) {
    const lineY = pillY + padY + lineH * i + lineH / 2 + 0.5;
    ctx.fillText(wrapped[i], VIDEO_WIDTH / 2, lineY, maxInnerW);
  }
  ctx.restore();
}

function loadSvgBlobIntoImage(blobUrl: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Export cancelled.", "AbortError"));
      return;
    }
    const img = new Image();
    img.decoding = "sync";

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException("Export cancelled.", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error("Failed to rasterize SVG broadcast frame."));
    };
    img.src = blobUrl;
  });
}

function resolveEmotion(
  rawEmotion: string | undefined,
  isSpeaker: boolean,
): SpeechEmotion {
  if (rawEmotion === "curious" || rawEmotion === "question") return "curious";
  if (rawEmotion === "excited" || rawEmotion === "reacting") return "reacting";
  if (rawEmotion === "explaining" || rawEmotion === "analytical") return "explaining";
  return isSpeaker ? "explaining" : "neutral";
}

/**
 * Browser-native exact-SVG broadcast stage rasterizer using `createRoot` + `flushSync`
 * (zero SSR renderer imports and zero new dependencies). Caches the rasterized
 * stage buffer by deterministic quantized pose + camera key for fast Mediabunny exports.
 */
export function createSvgStageVideoRenderer(): SvgStageVideoRenderer {
  const container = document.createElement("div");
  const root: Root = createRoot(container);
  const serializer = new XMLSerializer();

  const stageCanvas = document.createElement("canvas");
  stageCanvas.width = VIDEO_WIDTH;
  stageCanvas.height = VIDEO_HEIGHT;
  const stageCtx = stageCanvas.getContext("2d");

  const pixelCanvas = document.createElement("canvas");
  pixelCanvas.width = PIXEL_BUFFER_W;
  pixelCanvas.height = PIXEL_BUFFER_H;
  const pixelCtx = pixelCanvas.getContext("2d", { willReadFrequently: true });

  const mouthOpenByHost = new Map<string, boolean>();
  const cuesCache = new Map<string, ReturnType<typeof buildSubtitleCues>>();
  const activeUrls = new Set<string>();
  const MAX_STAGE_CACHE = 10;
  const stageCache = new Map<string, HTMLCanvasElement>();

  let stageRasterCount = 0;
  let frameCount = 0;
  let cacheHits = 0;
  let disposed = false;

  async function renderFrame(
    ctx: CanvasRenderingContext2D,
    input: SvgStageFrameInput,
    signal?: AbortSignal,
  ): Promise<void> {
    if (disposed) {
      throw new Error("SVG stage renderer has been disposed.");
    }
    if (signal?.aborted) {
      throw new DOMException("Export cancelled.", "AbortError");
    }
    if (!stageCtx) {
      throw new Error("Offscreen 2D stage canvas unavailable.");
    }

    const {
      episode,
      manifest,
      studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
      elapsedMs,
      audioEnergy,
      prevAudioEnergy = 0,
      reducedMotion = false,
    } = input;

    const frame = manifest ? resolveCompiledPlaybackFrame(manifest, elapsedMs) : null;
    const segIdx = frame
      ? Math.max(0, episode.segments.findIndex((s) => s.id === frame.segmentId))
      : 0;
    const currentSegment = episode.segments[segIdx] ?? episode.segments[0];
    if (!currentSegment) return;
    const previousSegment = segIdx > 0 ? episode.segments[segIdx - 1] : null;
    const activeHost = episode.hosts.find((h) => h.id === currentSegment.speakerId) ?? episode.hosts[0];
    const previousHost = previousSegment
      ? episode.hosts.find((h) => h.id === previousSegment.speakerId)
      : undefined;

    const compiledSeg =
      manifest && frame
        ? manifest.batches[frame.batchIndex]?.segments.find((s) => s.segmentId === frame.segmentId) ?? null
        : null;

    const isInPadding = frame?.isInPadding ?? false;
    const isSpeakingActive = frame ? frame.isSpeaking && !isInPadding : true;
    const speechStartMs = compiledSeg?.speechStartMs ?? 0;
    const speechEndMs =
      compiledSeg?.speechEndMs ?? Math.max(speechStartMs + 2000, elapsedMs + 1000);
    const segmentDurationMs = Math.max(200, speechEndMs - speechStartMs);
    const intraMs = compiledSeg
      ? Math.max(0, Math.min(segmentDurationMs, elapsedMs - speechStartMs))
      : Math.max(0, Math.min(segmentDurationMs, frame?.segmentElapsedMs ?? elapsedMs));
    const turnProgress = Math.max(0, Math.min(1, intraMs / segmentDurationMs));

    const compiledCue =
      manifest && frame ? resolveCompiledSubtitleCue(manifest, frame) : null;
    let activeCueLines: readonly string[] = [];
    let activeCueText = currentSegment.text;
    let captionProgress = turnProgress;

    if (compiledCue) {
      activeCueLines = compiledCue.lines;
      activeCueText = compiledCue.lines.join(" ") || currentSegment.text;
      const cueDur = Math.max(80, compiledCue.endMs - compiledCue.startMs);
      captionProgress = Math.max(0, Math.min(1, (elapsedMs - compiledCue.startMs) / cueDur));
    } else {
      let cues = cuesCache.get(currentSegment.id);
      if (!cues) {
        cues = buildSubtitleCues(currentSegment.text, segmentDurationMs);
        cuesCache.set(currentSegment.id, cues);
      }
      const fallbackCue = resolveActiveSubtitleCue(cues, intraMs);
      if (fallbackCue) {
        activeCueLines = fallbackCue.lines;
        activeCueText = fallbackCue.text;
        const cueDur = Math.max(80, fallbackCue.endMs - fallbackCue.startMs);
        captionProgress = Math.max(0, Math.min(1, (intraMs - fallbackCue.startMs) / cueDur));
      } else {
        activeCueLines = [currentSegment.text];
      }
    }

    const shotDecision = selectEditorialShot({
      episode,
      activeSegmentIndex: segIdx,
      activeSegment: currentSegment,
      previousSegment,
      activeHost,
      previousHost,
      isSpeaking: isSpeakingActive,
      isInPadding,
      reactionHostId: frame?.reactionHostId ?? null,
      playbackStatus: "playing",
      isBufferingAtBoundary: false,
    });
    const hostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
    const camLayout = resolveCompositeCamLayout(hostCount, shotDecision);
    const quantizedElapsedSec = quantizeArtStyleTime(elapsedMs / 1000, studioStyle.artStyle);
    const tone = episode.tone ?? "casual";

    const speechByHostId: Record<string, SpeechFrameSample> = {};
    const poseKeyParts: string[] = [];
    for (const host of episode.hosts) {
      const isSpeaker = isSpeakingActive && host.id === shotDecision.audioOwnerHostId;
      const prevOpen = mouthOpenByHost.get(host.id) ?? false;
      const sample = computeRealAudioSpeechSample({
        captionText: isSpeaker ? activeCueText : "",
        captionProgress: isSpeaker ? captionProgress : 0,
        audioEnergy: isSpeaker ? audioEnergy : 0,
        prevAudioEnergy: isSpeaker ? prevAudioEnergy : 0,
        tone,
        emotion: resolveEmotion(currentSegment.emotion, isSpeaker),
        elapsedSec: quantizedElapsedSec,
        isSpeaking: isSpeaker,
        isPlaying: true,
        wasMouthOpen: prevOpen,
        reducedMotion,
      });
      mouthOpenByHost.set(host.id, sample.viseme !== "rest" && sample.viseme !== "closed-m");
      speechByHostId[host.id] = sample;
      poseKeyParts.push(
        `${host.id}:${isSpeaker ? 1 : 0}:${Math.round(sample.energy * 10)}:${buildQuantizedSpeechSampleKey(sample, quantizedElapsedSec, studioStyle.artStyle)}`,
      );
    }

    // Breathing/sway cadence bucketed at 12 Hz while mouth visemes + energy stay responsive;
    // camera viewBox depends on camLayout + activeSpeakerId (not raw turnProgress).
    const poseElapsedBucket = Math.round(quantizedElapsedSec * 12) / 12;
    const stageCacheKey = [
      studioStyle.artStyle,
      studioStyle.castStyle,
      studioStyle.backdrop,
      tone,
      camLayout,
      shotDecision.audioOwnerHostId,
      isSpeakingActive ? 1 : 0,
      poseElapsedBucket.toFixed(2),
      ...poseKeyParts,
    ].join("|");

    frameCount += 1;

    const cachedStage = stageCache.get(stageCacheKey);
    if (cachedStage) {
      // Refresh LRU insertion order
      stageCache.delete(stageCacheKey);
      stageCache.set(stageCacheKey, cachedStage);
      cacheHits += 1;
      ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
      ctx.drawImage(cachedStage, 0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    } else {
      flushSync(() => {
        root.render(
          <StudioStageCompositeSvg
            episode={episode}
            studioStyle={studioStyle}
            shotDecision={shotDecision}
            speechByHostId={speechByHostId}
            elapsedSec={quantizedElapsedSec}
            turnProgress={turnProgress}
            isSpeakingActive={isSpeakingActive}
            defsUid="kurosvgexp"
            reducedMotion={reducedMotion}
            width={VIDEO_WIDTH}
            height={VIDEO_HEIGHT}
          />,
        );
      });

      const svgEl = container.querySelector("svg");
      if (!svgEl) {
        throw new Error("Composite SVG element failed to render.");
      }

      const markup = serializer.serializeToString(svgEl);
      const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      activeUrls.add(blobUrl);
      try {
        const img = await loadSvgBlobIntoImage(blobUrl, signal);
        if (signal?.aborted) {
          throw new DOMException("Export cancelled.", "AbortError");
        }
        stageCtx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
        if (studioStyle.artStyle === "pixel-art" && pixelCtx) {
          pixelCtx.imageSmoothingEnabled = false;
          pixelCtx.clearRect(0, 0, PIXEL_BUFFER_W, PIXEL_BUFFER_H);
          pixelCtx.drawImage(img, 0, 0, PIXEL_BUFFER_W, PIXEL_BUFFER_H);
          try {
            const imgData = pixelCtx.getImageData(0, 0, PIXEL_BUFFER_W, PIXEL_BUFFER_H);
            snapCrispCelPixelBuffer(imgData.data, PIXEL_BUFFER_W, PIXEL_BUFFER_H);
            pixelCtx.putImageData(imgData, 0, 0);
          } catch {
            // Preserve crisp nearest-neighbor scaling if readback is unavailable.
          }
          stageCtx.imageSmoothingEnabled = false;
          stageCtx.drawImage(pixelCanvas, 0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
        } else {
          stageCtx.imageSmoothingEnabled = true;
          stageCtx.drawImage(img, 0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
        }
        const entryCanvas = document.createElement("canvas");
        entryCanvas.width = VIDEO_WIDTH;
        entryCanvas.height = VIDEO_HEIGHT;
        const entryCtx = entryCanvas.getContext("2d");
        if (entryCtx) {
          entryCtx.drawImage(stageCanvas, 0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
          if (stageCache.size >= MAX_STAGE_CACHE) {
            const oldestKey = stageCache.keys().next().value;
            if (oldestKey !== undefined) {
              const evicted = stageCache.get(oldestKey);
              if (evicted) {
                evicted.width = 0;
                evicted.height = 0;
              }
              stageCache.delete(oldestKey);
            }
          }
          stageCache.set(stageCacheKey, entryCanvas);
        }
        stageRasterCount += 1;
      } finally {
        activeUrls.delete(blobUrl);
        URL.revokeObjectURL(blobUrl);
      }
      ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
      ctx.drawImage(stageCanvas, 0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    }

    if (currentSegment.visualCue.type !== "none") {
      renderVisualCueHud(
        ctx,
        currentSegment.visualCue,
        studioStyle.artStyle,
        turnProgress,
        studioStyle.castStyle,
      );
    }

    drawTopRightTurnBadge(ctx, segIdx, episode.segments.length);
    drawLiveCaptionPill(ctx, activeCueLines);
  }

  return {
    renderFrame,
    getStats: () => ({ stageRasterCount, frameCount, cacheHits }),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      for (const url of activeUrls) {
        URL.revokeObjectURL(url);
      }
      activeUrls.clear();
      for (const entry of stageCache.values()) {
        entry.width = 0;
        entry.height = 0;
      }
      stageCache.clear();
      try {
        root.unmount();
      } catch {
        // Ignore teardown race.
      }
      stageCanvas.width = 0;
      stageCanvas.height = 0;
      pixelCanvas.width = 0;
      pixelCanvas.height = 0;
    },
  };
}
