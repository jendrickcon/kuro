import type { Episode, Host, VisualCue } from "@contracts/episode.schema";
import {
  computeAstroZeroGravityMotion,
  computeClaymationJitter,
  computeHostFocusTransform,
  quantizeArtStyleTime,
  snapCrispCelPixelBuffer,
} from "@/lib/experience/art-style-motion";
import {
  resolveCompiledPlaybackFrame,
  resolveCompiledSubtitleCue,
  type CompiledEpisodePlayback,
} from "@/lib/experience/compiled-playback";
import {
  selectEditorialShot,
  type EditorialShotDecision,
  type EditorialShotType,
  type StudioSeat,
} from "@/lib/experience/editorial-shot-selector";
import {
  buildQuantizedSpeechSampleKey,
  computeRealAudioSpeechSample,
  type SpeechEmotion,
  type SpeechFrameSample,
  type VisemeShape,
} from "@/lib/experience/speech-visemes";
import {
  getFocusSeatCrop,
  getVisualRoomCrop,
  getWideSeatCrop,
  STUDIO_ROOM_DESK_Y,
  STUDIO_ROOM_HORIZON_Y,
  type StudioRoomCrop,
} from "@/lib/experience/studio-room";
import {
  cloneStudioStyleConfig,
  DEFAULT_STUDIO_STYLE_CONFIG,
  normalizeStudioCastStyle,
  resolveKuromateDisplayName,
  resolveKuromateVisualIdentityKey,
  type KuromateVisualIdentityKey,
  type StudioArtStyle,
  type StudioBackdrop,
  type StudioCastStyle,
  type StudioStyleConfig,
} from "@/lib/experience/studio-style";
import type { SubtitleCue } from "@/lib/experience/subtitle-cues";
import { buildSubtitleCues, resolveActiveSubtitleCue } from "@/lib/experience/subtitle-cues";
import {
  renderVisualSymbolToCanvas,
  type CanvasPathRenderContext,
} from "@/lib/experience/visual-icons";
import {
  computeProgressiveBarRatio,
  computeSequentialStepReveal,
  formatProgressiveHeroValue,
  normalizeVisualCue,
  STUDIO_BACKDROP_PALETTES,
  STUDIO_CLASSIC_SLAT_XS,
  type ComparisonVisualModel,
  type FactVisualModel,
  type ProcessVisualModel,
  type TimelineVisualModel,
} from "@/lib/experience/visual-presentation";
import {
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";

export const VIDEO_WIDTH = 540;
export const VIDEO_HEIGHT = 960;
export const VIDEO_FPS = 30;

/** Broadcast layout safe zones on 540×960 portrait output. */
export const CAPTION_SAFE_ZONE = Object.freeze({
  topMin: 730,
  top: 744,
  maxBottom: 836,
  controlReserveTop: 840,
});

export const FOOTER_REGION = Object.freeze({
  top: 840,
  height: 120,
});

export const VISUAL_HUD_BOUNDS = Object.freeze({
  x: 24,
  y: 70,
  width: 492,
  maxHeight: 186,
});

export type VideoShotLayout = "solo" | "split-vertical" | "stacked-wide";

export interface CanvasGradientLike {
  addColorStop: (offset: number, color: string) => void;
}

/** Structural 2D Canvas interface testable in Node without DOM bindings. */
export interface Canvas2DContextLike {
  fillStyle: string | CanvasGradientLike | CanvasPattern;
  strokeStyle: string | CanvasGradientLike | CanvasPattern;
  lineWidth: number;
  lineCap?: "butt" | "round" | "square";
  lineJoin?: "round" | "bevel" | "miter";
  font: string;
  textAlign: "left" | "center" | "right" | "start" | "end";
  textBaseline: "top" | "middle" | "bottom" | "alphabetic" | "hanging" | "ideographic";
  globalAlpha: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  save: () => void;
  restore: () => void;
  translate?: (x: number, y: number) => void;
  scale?: (x: number, y: number) => void;
  rotate?: (angle: number) => void;
  beginPath: () => void;
  closePath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  quadraticCurveTo?: (cpx: number, cpy: number, x: number, y: number) => void;
  bezierCurveTo?: (
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number,
  ) => void;
  arc: (
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ) => void;
  ellipse?: (
    x: number,
    y: number,
    rx: number,
    ry: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
  ) => void;
  rect: (x: number, y: number, w: number, h: number) => void;
  clip: () => void;
  fill: { (): void; (path: Path2D): void };
  stroke: { (): void; (path: Path2D): void };
  fillRect: (x: number, y: number, w: number, h: number) => void;
  strokeRect?: (x: number, y: number, w: number, h: number) => void;
  setLineDash?: (segments: number[]) => void;
  fillText: (text: string, x: number, y: number, maxWidth?: number) => void;
  measureText: (text: string) => { width: number };
  imageSmoothingEnabled?: boolean;
  drawImage?: (
    image: HTMLCanvasElement,
    dx: number,
    dy: number,
    dw?: number,
    dh?: number,
  ) => void;
  getImageData?: (sx: number, sy: number, sw: number, sh: number) => ImageData;
  putImageData?: (imageData: ImageData, dx: number, dy: number) => void;
  createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => CanvasGradientLike;
  createRadialGradient: (
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ) => CanvasGradientLike;
}

export interface VideoPixelStageBuffer {
  canvas: HTMLCanvasElement;
  ctx: Canvas2DContextLike;
  width: number;
  height: number;
  lastStageKey?: string;
}

export interface RenderEpisodeVideoFrameInput {
  episode: Episode;
  manifest: CompiledEpisodePlayback | null;
  studioStyle?: StudioStyleConfig;
  elapsedMs: number;
  audioEnergy: number;
  width?: number;
  height?: number;
  pixelStageBuffer?: VideoPixelStageBuffer | null;
}

interface HostCharacterFeatures {
  skin: string;
  skinShadow: string;
  hair: string;
  hairHighlight: string;
  outfitAccent: string;
}

const CHARACTER_FEATURES_BY_KEY: Readonly<Record<KuromateVisualIdentityKey, HostCharacterFeatures>> = {
  maya: {
    skin: "#F4C9AA",
    skinShadow: "#E2AB86",
    hair: "#1F2947",
    hairHighlight: "#3C4C7A",
    outfitAccent: "#38BDF8",
  },
  leo: {
    skin: "#EAB48A",
    skinShadow: "#D29366",
    hair: "#3B2418",
    hairHighlight: "#5C3A28",
    outfitAccent: "#FBBF24",
  },
  sam: {
    skin: "#E7BD9B",
    skinShadow: "#CE9D77",
    hair: "#1B2E2A",
    hairHighlight: "#31514A",
    outfitAccent: "#6EE7B7",
  },
  guest: {
    skin: "#EAC1A4",
    skinShadow: "#D19E7B",
    hair: "#2A1F42",
    hairHighlight: "#493770",
    outfitAccent: "#C4B5FD",
  },
};

interface HostPalette {
  body: string;
  bodyHighlight: string;
  bodyShade: string;
  visor: string;
  accent: string;
}

const HOST_PALETTE_BY_IDENTITY: Readonly<Record<KuromateIdentityProfileId, HostPalette>> = {
  kuromate_maya_v1: {
    body: "#2563EB",
    bodyHighlight: "#7BA5FF",
    bodyShade: "#163B8C",
    visor: "#0F172A",
    accent: "#38E8FF",
  },
  kuromate_leo_v1: {
    body: "#D97706",
    bodyHighlight: "#FBBF58",
    bodyShade: "#92400E",
    visor: "#1F140A",
    accent: "#F5BE58",
  },
  kuromate_sam_v1: {
    body: "#059669",
    bodyHighlight: "#4ADE9D",
    bodyShade: "#065F46",
    visor: "#081C15",
    accent: "#7CE3B0",
  },
  kuromate_guest_01_v1: {
    body: "#7C3AED",
    bodyHighlight: "#A78BFA",
    bodyShade: "#4C1D95",
    visor: "#170F2B",
    accent: "#C4B5FD",
  },
  kuromate_guest_02_v1: {
    body: "#BE123C",
    bodyHighlight: "#FB7185",
    bodyShade: "#881337",
    visor: "#240B14",
    accent: "#FDA4AF",
  },
  kuromate_guest_03_v1: {
    body: "#0E7490",
    bodyHighlight: "#38BDF8",
    bodyShade: "#155E75",
    visor: "#091B24",
    accent: "#67E8F9",
  },
};

const SEAT_SORT_ORDER: Readonly<Record<StudioSeat, number>> = {
  left: 0,
  center: 1,
  right: 2,
};

export function resolveNoirSignaturePinColor(identityKey: KuromateVisualIdentityKey): string {
  if (identityKey === "maya") return "#3B82F6";
  if (identityKey === "leo") return "#F59E0B";
  if (identityKey === "sam") return "#10B981";
  return "#C084FC";
}

function resolveHostPalette(
  host: Host,
  index: number,
  studioStyle: StudioStyleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
): HostPalette {
  const base = (KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(host.voiceId)
    ? HOST_PALETTE_BY_IDENTITY[host.voiceId as KuromateIdentityProfileId]
    : HOST_PALETTE_BY_IDENTITY[
        KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length]
      ];
  const castStyle = normalizeStudioCastStyle(studioStyle.castStyle);
  const isNoir = castStyle === "noir";
  const isSketch = studioStyle.artStyle === "sketchbook";
  if (isNoir) {
    const noirPin = resolveNoirSignaturePinColor(resolveKuromateVisualIdentityKey(host, index));
    return {
      body: isSketch ? "#D6D3CB" : "#262934",
      bodyHighlight: isSketch ? "#F3F2EE" : "#52586B",
      bodyShade: isSketch ? "#9CA3AF" : "#14161D",
      visor: "#111014",
      accent: noirPin,
    };
  }
  if (isSketch) {
    const markerWashed = ["#A5E8F7", "#F9E28B", "#B8EBD4", "#DDD2FA"][index % 4] ?? "#F9E28B";
    return {
      body: castStyle === "astro" ? "#FCF9F0" : "#F3EDE0",
      bodyHighlight: "#FAF6EB",
      bodyShade: "#DDD3BC",
      visor: "#1E1B24",
      accent: markerWashed,
    };
  }
  if (castStyle === "robot") {
    return {
      body: "#DFD9CE",
      bodyHighlight: "#FAF7F2",
      bodyShade: "#B6AEA0",
      visor: "#0F172A",
      accent: base.accent,
    };
  }
  if (castStyle === "astro") {
    return {
      body: "#EDEAE4",
      bodyHighlight: "#FFFFFF",
      bodyShade: "#C6C1B8",
      visor: "#334155",
      accent: base.body,
    };
  }
  if (castStyle === "scholar") {
    const identityKey = resolveKuromateVisualIdentityKey(host, index);
    if (identityKey === "maya") {
      return {
        body: "#1E3A6E",
        bodyHighlight: "#38BDF8",
        bodyShade: "#13264A",
        visor: "#0F172A",
        accent: "#38BDF8",
      };
    }
    if (identityKey === "leo") {
      return {
        body: "#8A243B",
        bodyHighlight: "#F43F5E",
        bodyShade: "#5E1526",
        visor: "#1F1016",
        accent: "#F43F5E",
      };
    }
    if (identityKey === "sam") {
      return {
        body: "#1B5E4B",
        bodyHighlight: "#10B981",
        bodyShade: "#114033",
        visor: "#081C15",
        accent: "#10B981",
      };
    }
    return {
      body: "#374151",
      bodyHighlight: "#9CA3AF",
      bodyShade: "#1F2937",
      visor: "#111827",
      accent: "#D1D5DB",
    };
  }
  return base;
}

function resolveCharacterFeatures(
  identityKey: KuromateVisualIdentityKey,
  studioStyle: StudioStyleConfig,
): HostCharacterFeatures {
  const base = CHARACTER_FEATURES_BY_KEY[identityKey];
  const castStyle = normalizeStudioCastStyle(studioStyle.castStyle);
  if (castStyle === "noir") {
    return {
      skin: "#E2E4E9",
      skinShadow: "#A1A6B3",
      hair: "#181A20",
      hairHighlight: "#373B47",
      outfitAccent: resolveNoirSignaturePinColor(identityKey),
    };
  }
  if (studioStyle.artStyle === "sketchbook") {
    return {
      skin: castStyle === "pets" ? "#FAF6EB" : castStyle === "robot" ? "#EFE8D8" : "#F8F2E2",
      skinShadow: "#E7DEC8",
      hair: "#1E1B24",
      hairHighlight: "#524C42",
      outfitAccent: base.outfitAccent,
    };
  }
  if (castStyle === "pets") {
    if (identityKey === "maya") {
      return {
        skin: "#EAB468",
        skinShadow: "#D2954B",
        hair: "#C7833B",
        hairHighlight: "#F2C683",
        outfitAccent: "#38BDF8",
      };
    }
    if (identityKey === "leo") {
      return {
        skin: "#F28B30",
        skinShadow: "#D86D1E",
        hair: "#C85A14",
        hairHighlight: "#FFA954",
        outfitAccent: "#FBBF24",
      };
    }
    return {
      skin: "#EDE4D8",
      skinShadow: "#D3C4B2",
      hair: "#C4B4A0",
      hairHighlight: "#FFFDF9",
      outfitAccent: "#34D399",
    };
  }
  if (castStyle === "robot") {
    return {
      skin: "#EAE5DC",
      skinShadow: "#C8C1B4",
      hair: base.outfitAccent,
      hairHighlight: "#FFFFFF",
      outfitAccent: base.outfitAccent,
    };
  }
  return base;
}

export function drawRoundedRect(
  ctx: Canvas2DContextLike,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  if (ctx.quadraticCurveTo) {
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    ctx.rect(x, y, width, height);
  }
  ctx.closePath();
}

export function wrapCanvasText(
  ctx: Canvas2DContextLike,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
      continue;
    }

    if (lines.length + 1 >= maxLines) {
      let truncated = current;
      while (truncated.length > 3 && ctx.measureText(`${truncated}…`).width > maxWidth) {
        truncated = truncated.slice(0, -1).trimEnd();
      }
      lines.push(`${truncated}…`);
      return lines;
    }

    lines.push(current);
    current = word;
  }

  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

export function resolveVideoShotLayout(
  shotType: EditorialShotType,
  visibleCount: number,
): VideoShotLayout {
  if (shotType === "wide-shot" && visibleCount >= 2) {
    return "stacked-wide";
  }
  if (visibleCount >= 2 && (shotType === "two-shot" || shotType === "reaction-shot")) {
    return "split-vertical";
  }
  return "solo";
}

function formatClock(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${min}:${String(rem).padStart(2, "0")}`;
}

function renderRoomCellBackdrop(
  ctx: Canvas2DContextLike,
  backdrop: StudioBackdrop,
  artStyle: StudioArtStyle,
  castStyle: StudioCastStyle,
  crop: StudioRoomCrop,
  cellX: number,
  cellY: number,
  cellW: number,
  cellH: number,
): void {
  const safeBackdrop: StudioBackdrop =
    backdrop in STUDIO_BACKDROP_PALETTES ? backdrop : "classic-studio";
  const palette = STUDIO_BACKDROP_PALETTES[safeBackdrop];
  const isNoir = castStyle === "noir";
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isPixel = artStyle === "pixel-art";
  const isSketch = artStyle === "sketchbook";
  const isPixelNoir = isNoir && isPixel;
  const isClay = artStyle === "claymation";

  const mHex = (col: string, monoHex: string): string => (isNoir ? monoHex : col);

  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

  // Base gradient wall matching StudioPanoramicRoom (monochrome Noir or Sketchbook cream paper)
  const wallGrad = ctx.createLinearGradient(cellX, cellY, cellX, cellY + cellH);
  if (isSketch) {
    wallGrad.addColorStop(0, isNoir ? "#ECECE8" : "#FAF6EC");
    wallGrad.addColorStop(1, isNoir ? "#E1E1DC" : "#EFE7D6");
  } else if (isPixelNoir) {
    wallGrad.addColorStop(0, "#525E75");
    wallGrad.addColorStop(1, "#707F9A");
  } else if (isNoir) {
    wallGrad.addColorStop(0, "#1A1C23");
    wallGrad.addColorStop(1, "#2A2E39");
  } else {
    wallGrad.addColorStop(0, palette.wallTop);
    wallGrad.addColorStop(1, palette.wallBottom);
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(cellX, cellY, cellW, cellH);

  // Map 600x180 room coordinates cleanly using preserveAspectRatio="xMidYMid slice"
  const scale = Math.max(cellW / crop.width, cellH / crop.height);
  const drawOriginX = cellX + (cellW - crop.width * scale) / 2 - crop.x * scale;
  const drawOriginY = cellY + (cellH - crop.height * scale) / 2 - crop.y * scale;
  const toX = (rx: number) => drawOriginX + rx * scale;
  const toY = (ry: number) => drawOriginY + ry * scale;
  const toW = (rw: number) => rw * scale;

  if (isSketch) {
    // Dot-grid notebook background + 2 light highlighter wall washes
    ctx.fillStyle = "rgba(35, 31, 43, 0.18)";
    const dotStep = Math.max(8, cellW * 0.038);
    for (let dy = cellY + dotStep * 0.6; dy < cellY + cellH; dy += dotStep) {
      for (let dx = cellX + dotStep * 0.6; dx < cellX + cellW; dx += dotStep) {
        ctx.fillRect(dx, dy, 1.4, 1.4);
      }
    }
    ctx.fillStyle = isNoir ? "rgba(212, 212, 216, 0.34)" : "rgba(249, 226, 139, 0.36)";
    ctx.fillRect(cellX + cellW * 0.08, cellY + cellH * 0.12, cellW * 0.44, cellH * 0.12);
    ctx.fillStyle = isNoir ? "rgba(228, 228, 231, 0.28)" : "rgba(165, 232, 247, 0.28)";
    ctx.fillRect(cellX + cellW * 0.44, cellY + cellH * 0.34, cellW * 0.42, cellH * 0.11);
  } else {
    // Dual warm/silver keylights matching StudioPanoramicRoom
    const centerGlow = ctx.createRadialGradient(toX(300), toY(62), 4, toX(300), toY(62), toW(280));
    centerGlow.addColorStop(0, isPixelNoir ? "rgba(226, 232, 240, 0.30)" : isNoir ? "rgba(226, 232, 240, 0.16)" : palette.keyWash);
    centerGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(cellX, cellY, cellW, cellH);

    const keyLightX = crop.keyLightSide === "left" ? 130 : crop.keyLightSide === "right" ? 470 : 300;
    const seatKey = ctx.createRadialGradient(toX(keyLightX), toY(40), 4, toX(keyLightX), toY(40), toW(230));
    seatKey.addColorStop(0, isPixelNoir ? "rgba(226, 232, 240, 0.24)" : isNoir ? "rgba(203, 213, 225, 0.14)" : palette.keyWash);
    seatKey.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = seatKey;
    ctx.fillRect(cellX, cellY, cellW, cellH);
  }

  // Horizon wainscot line + shaded lower dado
  const horizonY = toY(STUDIO_ROOM_HORIZON_Y);
  const deskY = cellY + cellH * (STUDIO_ROOM_DESK_Y / 180);
  ctx.strokeStyle = isSketch ? "#231F2B" : isNoir ? "rgba(226,232,240,0.22)" : palette.trim;
  ctx.lineWidth = Math.max(1, scale * (isSketch ? 1.8 : 1.2));
  ctx.beginPath();
  ctx.moveTo(cellX, horizonY);
  ctx.lineTo(cellX + cellW, horizonY);
  ctx.stroke();

  // Pixel Art horizon sky checkerboard dither band (strictly architectural background, never on faces)
  if (isPixel) {
    const dStep = Math.max(3, Math.round(scale * 3.5));
    ctx.fillStyle = isNoir ? "rgba(241, 245, 249, 0.14)" : "rgba(255, 255, 255, 0.08)";
    for (let dy = Math.max(cellY, horizonY - dStep * 3); dy < horizonY; dy += dStep) {
      const rowPhase = Math.floor(dy / dStep) % 2;
      for (let dx = cellX + rowPhase * dStep; dx < cellX + cellW; dx += dStep * 2) {
        ctx.fillRect(dx, dy, dStep, dStep);
      }
    }
  }

  ctx.fillStyle = isSketch ? "rgba(35,31,43,0.05)" : "rgba(0,0,0,0.22)";
  ctx.fillRect(cellX, horizonY, cellW, Math.max(0, deskY - horizonY));

  const drawSketchHatchLines = (rx: number, ry: number, rw: number, rh: number, step = 6) => {
    if (!isSketch) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    ctx.strokeStyle = "rgba(35, 31, 43, 0.28)";
    ctx.lineWidth = Math.max(0.8, scale * 0.75);
    const inc = Math.max(4, step * scale);
    for (let x = rx - rh; x < rx + rw + rh; x += inc) {
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x + rh * 0.75, ry + rh);
      ctx.stroke();
    }
    ctx.restore();
  };

  if (safeBackdrop === "classic-studio") {
    // Acoustic slats
    for (const sx of STUDIO_CLASSIC_SLAT_XS) {
      drawRoundedRect(ctx, toX(sx), toY(24), toW(8), toW(86), toW(2));
      ctx.fillStyle = isSketch ? "#EFE7D6" : mHex("#29211D", "#232630");
      ctx.fill();
      ctx.strokeStyle = isSketch ? "#231F2B" : "rgba(255,255,255,0.08)";
      ctx.lineWidth = Math.max(0.8, scale * 0.9);
      ctx.stroke();
    }

    // Center arched alcove + glowing ON AIR sign + pendant lamp
    drawRoundedRect(ctx, toX(218), toY(22), toW(164), toW(86), toW(8));
    ctx.fillStyle = isSketch ? "#EFE8D8" : mHex("#121722", "#161922");
    ctx.fill();
    drawSketchHatchLines(toX(218), toY(22), toW(164), toW(86), 5.5);
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(255,255,255,0.20)", "rgba(226,232,240,0.24)");
    ctx.lineWidth = Math.max(1.2, scale * 1.6);
    ctx.stroke();

    // Glowing ON AIR sign
    drawRoundedRect(ctx, toX(264), toY(8), toW(72), toW(18), toW(4));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("#3A1512", "#1F1215");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("#FF7A4D", "#DC2626");
    ctx.lineWidth = Math.max(1.2, scale * 1.4);
    ctx.stroke();
    ctx.fillStyle = isSketch ? "#231F2B" : mHex("#FF7A4D", "#F87171");
    ctx.font = `800 ${Math.max(7, Math.round(toW(8.5)))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ON AIR", toX(300), toY(17.5));

    // Studio wall clock ring
    ctx.beginPath();
    ctx.arc(toX(152), toY(50), toW(15), 0, Math.PI * 2);
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("#211A16", "#22252F");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(255,224,185,0.34)", "rgba(226,232,240,0.38)");
    ctx.lineWidth = Math.max(1.2, scale * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(152), toY(41));
    ctx.lineTo(toX(152), toY(50));
    ctx.lineTo(toX(158), toY(53));
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("#FF7A4D", "#E2E8F0");
    ctx.lineWidth = Math.max(1.4, scale * 1.5);
    ctx.stroke();

    // Cyan monitor glow + warm amber/silver pendant lamp
    drawRoundedRect(ctx, toX(272), toY(72), toW(56), toW(22), toW(3));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("rgba(56,232,255,0.22)", "rgba(203,213,225,0.18)");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(56,232,255,0.44)", "rgba(226,232,240,0.36)");
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(286), toY(32));
    ctx.lineTo(toX(314), toY(32));
    ctx.lineTo(toX(308), toY(40));
    ctx.lineTo(toX(292), toY(40));
    ctx.closePath();
    ctx.fillStyle = isSketch ? "#EFE7D6" : mHex("#FF7A4D", "#D4D4D8");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.lineWidth = Math.max(0.9, scale * 1.1);
      ctx.stroke();
    }

    // Right bookshelf + wall support brackets + 3 books + potted plant
    ctx.fillStyle = isSketch ? "#EFE7D6" : mHex("#3B2E26", "#303440");
    drawRoundedRect(ctx, toX(406), toY(42), toW(64), toW(5), toW(2));
    ctx.fill();
    for (const bx of [414, 456]) {
      ctx.beginPath();
      ctx.moveTo(toX(bx), toY(47));
      ctx.lineTo(toX(bx + 7), toY(47));
      ctx.lineTo(toX(bx), toY(55));
      ctx.closePath();
      ctx.fill();
    }
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.lineWidth = Math.max(0.9, scale);
      ctx.stroke();
    }
    const books = [
      { x: 412, y: 24, w: 12, h: 18, color: isSketch ? "#FAF6EC" : mHex("#2B3D5B", "#4B5563") },
      { x: 427, y: 27, w: 14, h: 15, color: isSketch ? "#EAE1CE" : mHex("#B45309", "#6B7280") },
      { x: 444, y: 25, w: 16, h: 17, color: isSketch ? "#FAF6EC" : mHex("#0F766E", "#374151") },
    ];
    for (const b of books) {
      drawRoundedRect(ctx, toX(b.x), toY(b.y), toW(b.w), toW(b.h), toW(1.5));
      ctx.fillStyle = b.color;
      ctx.fill();
      if (isSketch) {
        ctx.strokeStyle = "#231F2B";
        ctx.lineWidth = Math.max(0.8, scale);
        ctx.stroke();
      }
    }

    drawRoundedRect(ctx, toX(498), toY(96), toW(18), toW(26), toW(3));
    ctx.fillStyle = isSketch ? "#E5DCC9" : mHex("#46352C", "#2E323D");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.stroke();
    }
    ctx.fillStyle = isSketch ? "#EFE8D8" : mHex("#2D6A4F", "#525866");
    ctx.beginPath();
    ctx.moveTo(toX(507), toY(96));
    ctx.lineTo(toX(490), toY(68));
    ctx.lineTo(toX(507), toY(88));
    ctx.lineTo(toX(525), toY(64));
    ctx.closePath();
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.stroke();
    }
  } else if (safeBackdrop === "classroom") {
    const pennantCols = isSketch
      ? ["#FAF6EC", "#EAE1CE"]
      : isNoir
        ? ["#64748B", "#94A3B8", "#475569", "#CBD5E1"]
        : ["#F59E0B", "#38BDF8", "#FB7185", "#34D399"];
    // Bunting string connecting all classroom pennants cleanly
    ctx.beginPath();
    ctx.moveTo(toX(36), toY(6));
    ctx.lineTo(toX(564), toY(6));
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(148,163,184,0.55)", "rgba(148,163,184,0.45)");
    ctx.lineWidth = Math.max(1, scale * 1.2);
    ctx.stroke();
    for (let p = 0; p < 6; p += 1) {
      const px = 44 + p * 86;
      ctx.beginPath();
      ctx.moveTo(toX(px), toY(6));
      ctx.lineTo(toX(px + 28), toY(6));
      ctx.lineTo(toX(px + 14), toY(20));
      ctx.closePath();
      ctx.fillStyle = pennantCols[p % pennantCols.length];
      ctx.fill();
      if (isSketch) {
        ctx.strokeStyle = "#231F2B";
        ctx.lineWidth = Math.max(0.8, scale);
        ctx.stroke();
      }
    }

    drawRoundedRect(ctx, toX(24), toY(28), toW(96), toW(62), toW(4));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("#24332C", "#252932");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(187,247,208,0.24)", "rgba(226,232,240,0.26)");
    ctx.stroke();
    ctx.fillStyle = isSketch ? "#EFE7D6" : isNoir ? "#CBD5E1" : "rgba(253, 230, 138, 0.72)";
    ctx.fillRect(toX(34), toY(38), toW(24), toW(18));
    ctx.fillStyle = isSketch ? "#EAE1CE" : isNoir ? "#94A3B8" : "rgba(147, 197, 253, 0.62)";
    ctx.fillRect(toX(64), toY(40), toW(28), toW(14));
    ctx.fillStyle = isSketch ? "#E5DCC9" : isNoir ? "#64748B" : "rgba(252, 165, 165, 0.58)";
    ctx.fillRect(toX(36), toY(62), toW(32), toW(18));

    // Continuous chalkboard + wave curve
    drawRoundedRect(ctx, toX(166), toY(22), toW(268), toW(86), toW(4));
    ctx.fillStyle = isSketch ? "#F4EEE0" : mHex("#17342A", "#1C2028");
    ctx.fill();
    drawSketchHatchLines(toX(166), toY(22), toW(268), toW(86), 7);
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("#5C4433", "#3B404D");
    ctx.lineWidth = Math.max(2, scale * (isSketch ? 2.2 : 3.8));
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(186), toY(72));
    if (ctx.bezierCurveTo) {
      ctx.bezierCurveTo(toX(222), toY(38), toX(258), toY(88), toX(300), toY(54));
      ctx.bezierCurveTo(toX(342), toY(26), toX(378), toY(82), toX(414), toY(48));
    } else {
      ctx.lineTo(toX(300), toY(54));
      ctx.lineTo(toX(414), toY(48));
    }
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(236, 253, 245, 0.48)", "rgba(226, 232, 240, 0.48)");
    ctx.lineWidth = Math.max(1.5, scale * 2.2);
    ctx.stroke();

    // Protruding wooden chalk tray ledge flush under chalkboard
    drawRoundedRect(ctx, toX(162), toY(108), toW(276), toW(5), toW(1.5));
    ctx.fillStyle = isSketch ? "#EBE2CE" : mHex("#5C4433", "#3B404D");
    ctx.fill();

    // Right mullioned study window + sill + grounded shelf & globe
    drawRoundedRect(ctx, toX(454), toY(24), toW(92), toW(72), toW(4));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("#182C32", "#1D222B");
    ctx.fill();
    drawSketchHatchLines(toX(454), toY(24), toW(92), toW(72), 6);
    ctx.strokeStyle = isSketch ? "#231F2B" : "rgba(255,255,255,0.2)";
    ctx.lineWidth = Math.max(1.1, scale * 1.4);
    ctx.stroke();
    drawRoundedRect(ctx, toX(448), toY(96), toW(104), toW(5), toW(1.5));
    ctx.fillStyle = isSketch ? "#EBE2CE" : mHex("#5C4433", "#3B404D");
    ctx.fill();
    // Grounded shelf supporting the globe flush at y=124
    drawRoundedRect(ctx, toX(450), toY(124), toW(38), toW(22), toW(2));
    ctx.fillStyle = isSketch ? "#E4DBC7" : mHex("#2B231E", "#222630");
    ctx.fill();
    drawRoundedRect(ctx, toX(448), toY(122), toW(42), toW(4.5), toW(1.5));
    ctx.fillStyle = isSketch ? "#EBE2CE" : mHex("#5C4433", "#3B404D");
    ctx.fill();
    ctx.beginPath();
    ctx.arc(toX(468), toY(111), toW(11), 0, Math.PI * 2);
    ctx.fillStyle = isSketch ? "#F4EEE0" : mHex("#1D4ED8", "#475569");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("#93C5FD", "#CBD5E1");
    ctx.stroke();
  } else if (safeBackdrop === "forest") {
    // Full glowing moon
    ctx.beginPath();
    ctx.arc(toX(198), toY(36), toW(18), 0, Math.PI * 2);
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("#FEF3C7", "#F1F5F9");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.lineWidth = Math.max(1, scale * 1.4);
      ctx.stroke();
    }

    // Distant mountain ridge
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(118));
    for (const [mx, my] of [
      [75, 74],
      [152, 106],
      [232, 62],
      [300, 92],
      [374, 58],
      [462, 104],
      [540, 70],
      [600, 108],
      [600, 148],
      [0, 148],
    ]) {
      ctx.lineTo(toX(mx), toY(my));
    }
    ctx.closePath();
    ctx.fillStyle = isSketch ? "#EFE7D6" : mHex("#112A24", "#222631");
    ctx.fill();
    if (isSketch) {
      drawSketchHatchLines(toX(0), toY(58), toW(600), toW(90), 6);
      ctx.strokeStyle = "#231F2B";
      ctx.lineWidth = Math.max(0.9, scale * 1.2);
      ctx.stroke();
    }

    // Monochrome pines in Sketchbook, evergreen otherwise
    const pines = [
      { cx: 48, topY: 48, halfW: 26, color: isSketch ? "#EBE2CE" : mHex("#183D33", "#2A2F3B") },
      { cx: 94, topY: 64, halfW: 26, color: isSketch ? "#E4DBC7" : mHex("#215245", "#373D4C") },
      { cx: 144, topY: 82, halfW: 18, color: isSketch ? "#EBE2CE" : mHex("#183D33", "#2A2F3B") },
      { cx: 432, topY: 76, halfW: 20, color: isSketch ? "#E4DBC7" : mHex("#1D4B3F", "#333947") },
      { cx: 574, topY: 58, halfW: 24, color: isSketch ? "#EBE2CE" : mHex("#183D33", "#2A2F3B") },
    ];
    for (const p of pines) {
      ctx.beginPath();
      ctx.moveTo(toX(p.cx), toY(p.topY));
      ctx.lineTo(toX(p.cx + p.halfW), toY(146));
      ctx.lineTo(toX(p.cx - p.halfW), toY(146));
      ctx.closePath();
      ctx.fillStyle = isNoir && isSketch ? "#D8D8D2" : p.color;
      ctx.fill();
      if (isSketch) {
        drawSketchHatchLines(toX(p.cx), toY(p.topY), toW(p.halfW), toW(146 - p.topY), 4.5);
        ctx.strokeStyle = "#231F2B";
        ctx.lineWidth = Math.max(0.9, scale * 1.3);
        ctx.stroke();
      }
    }

    // Grounded timber lantern shepherd's post + hanging lantern + cabin silhouette
    drawRoundedRect(ctx, toX(276), toY(22), toW(5), toW(124), toW(1));
    ctx.fillStyle = isSketch ? "#E5DCC9" : mHex("#5B361E", "#27272A");
    ctx.fill();
    drawRoundedRect(ctx, toX(276), toY(22), toW(28), toW(4.5), toW(1));
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(toX(300), toY(26));
    ctx.lineTo(toX(300), toY(34));
    ctx.strokeStyle = isSketch ? "#231F2B" : "rgba(255,255,255,0.22)";
    ctx.stroke();
    drawRoundedRect(ctx, toX(291), toY(34), toW(18), toW(22), toW(4));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("rgba(253, 224, 142, 0.85)", "rgba(241, 245, 249, 0.85)");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(toX(466), toY(146));
    ctx.lineTo(toX(526), toY(52));
    ctx.lineTo(toX(590), toY(64));
    ctx.lineTo(toX(590), toY(146));
    ctx.closePath();
    ctx.fillStyle = isSketch ? "#E5DCC9" : mHex("#231F1D", "#1E222B");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.stroke();
    }
    drawRoundedRect(ctx, toX(514), toY(88), toW(28), toW(24), toW(2));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("rgba(251, 191, 36, 0.65)", "rgba(226, 232, 240, 0.62)");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.stroke();
    }
  } else {
    for (const [sx, sy, col] of [
      [54, 30, mHex("#E0F2FE", "#F1F5F9")],
      [118, 22, mHex("#BAE6FD", "#CBD5E1")],
      [178, 42, mHex("#FDE68A", "#E2E8F0")],
      [426, 26, mHex("#BAE6FD", "#CBD5E1")],
      [496, 44, mHex("#FDE68A", "#E2E8F0")],
      [556, 24, mHex("#E0F2FE", "#F1F5F9")],
    ] as const) {
      ctx.beginPath();
      ctx.arc(toX(sx), toY(sy), Math.max(1.2, scale * 1.4), 0, Math.PI * 2);
      ctx.fillStyle = isSketch ? "#231F2B" : col;
      ctx.fill();
    }

    drawRoundedRect(ctx, toX(78), toY(48), toW(84), toW(54), toW(4));
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("#101B33", "#1A1E28");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(56,232,255,0.28)", "rgba(203,213,225,0.28)");
    ctx.stroke();

    // Central dome window + ringed planet
    ctx.beginPath();
    ctx.arc(toX(300), toY(78), toW(64), 0, Math.PI * 2);
    ctx.fillStyle = isSketch ? "#EFE7D6" : mHex("#091022", "#141720");
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(125,211,252,0.34)", "rgba(203,213,225,0.34)");
    ctx.lineWidth = Math.max(1.4, scale * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(300), toY(68), toW(15), 0, Math.PI * 2);
    ctx.fillStyle = isSketch ? "#FAF6EC" : mHex("rgba(56, 189, 248, 0.42)", "rgba(203, 213, 225, 0.44)");
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = "#231F2B";
      ctx.lineWidth = Math.max(1, scale * 1.2);
      ctx.stroke();
    }

    if (ctx.ellipse) {
      ctx.beginPath();
      ctx.ellipse(toX(300), toY(68), toW(28), toW(7), -0.24, 0, Math.PI * 2);
      ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(253,230,138,0.65)", "rgba(241,245,249,0.65)");
      ctx.lineWidth = Math.max(1.2, scale * 1.8);
      ctx.stroke();
    }

    // Observatory gallery balcony deck supporting the right telescope tripod
    drawRoundedRect(ctx, toX(446), toY(144), toW(96), toW(5), toW(1.5));
    ctx.fillStyle = isSketch ? "#EBE2CE" : mHex("#B45309", "#52525B");
    ctx.fill();
    // Right telescope silhouette grounded on balcony rail
    ctx.beginPath();
    ctx.moveTo(toX(472), toY(144));
    ctx.lineTo(toX(496), toY(92));
    ctx.lineTo(toX(512), toY(144));
    ctx.strokeStyle = isSketch ? "#231F2B" : "#475569";
    ctx.lineWidth = Math.max(1.8, scale * 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(454), toY(74));
    ctx.lineTo(toX(538), toY(96));
    ctx.lineTo(toX(532), toY(108));
    ctx.lineTo(toX(448), toY(86));
    ctx.closePath();
    ctx.fillStyle = isSketch ? "#EBE2CE" : "#1E293B";
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : mHex("rgba(125,211,252,0.32)", "rgba(226,232,240,0.32)");
    ctx.stroke();
  }

  // Continuous desk floor & rail matching StudioDeskOverlay + Noir monochrome / Sketchbook
  ctx.fillStyle = isSketch
    ? isNoir ? "#CFCFC8" : "#E5DCC9"
    : isPixelNoir
      ? "#20293D"
      : isNoir
        ? "#1E2028"
        : palette.deskFill;
  ctx.fillRect(cellX, deskY, cellW, cellY + cellH - deskY);
  ctx.fillStyle = isSketch
    ? "#231F2B"
    : isNoir
      ? "#525866"
      : palette.deskRail;
  ctx.fillRect(cellX, deskY, cellW, Math.max(2, 3.5 * (cellW / 540)));

  // Art-style architectural texture pass
  if (isRisograph) {
    ctx.strokeStyle = isNoir ? "#94A3B8" : palette.accent;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = Math.max(0.8, cellW / 540);
    ctx.beginPath();
    ctx.moveTo(cellX, horizonY + 1.5);
    ctx.lineTo(cellX + cellW, horizonY + 1.5);
    ctx.stroke();
    // Boosted Risograph 45-deg halftone corner stipple dots
    ctx.fillStyle = isNoir ? "#CBD5E1" : "#38BDF8";
    ctx.globalAlpha = 0.24;
    const dotStep = Math.max(6, cellW * 0.032);
    for (let dy = cellY + dotStep; dy < horizonY; dy += dotStep * 1.8) {
      for (let dx = cellX + dotStep; dx < cellX + cellW * 0.32; dx += dotStep * 1.8) {
        ctx.fillRect(dx, dy, 1.8, 1.8);
      }
    }
    ctx.globalAlpha = 1;
  } else if (isPaper) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(cellX, deskY + Math.max(2, 3 * (cellW / 540)), cellW, 5);
    ctx.fillStyle = "rgba(255, 250, 240, 0.08)";
    ctx.fillRect(cellX, horizonY - 1, cellW, 1.5);
  } else if (isClay) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(cellX, deskY + 1, cellW, 2);
  }

  ctx.restore();
}

function renderCastAccessories(
  ctx: Canvas2DContextLike,
  rawCastStyle: StudioCastStyle,
  artStyle: StudioArtStyle,
  identityKey: KuromateVisualIdentityKey,
  headX: number,
  headY: number,
  headW: number,
  headH: number,
  palette: HostPalette,
  earBounceDeg = 0,
  scaleMultiplier = 1,
): void {
  const castStyle = normalizeStudioCastStyle(rawCastStyle);
  const strokeCol =
    artStyle === "pixel-art"
      ? "#111014"
      : artStyle === "sketchbook"
        ? "#231F2B"
        : "#f8fafc";
  const lineW = Math.max(1.2, (artStyle === "pixel-art" ? 2.2 : 1.5) * scaleMultiplier);

  if (castStyle === "pets") {
    if (identityKey === "maya") {
      // Maya = Dog (floppy bouncing ears + studio headband)
      ctx.fillStyle = "#C7833B";
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lineW;
      const earLift = Math.abs(earBounceDeg) * 0.35;
      for (const dir of [-1, 1]) {
        ctx.save();
        if (ctx.translate && ctx.rotate) {
          ctx.translate(headX + dir * headW * 0.48, headY - headH * 0.16);
          ctx.rotate(dir * (0.12 + earLift * 0.025));
          drawRoundedRect(ctx, -headW * 0.12, -headH * 0.06, headW * 0.24, headH * 0.56, headW * 0.11);
        } else {
          drawRoundedRect(
            ctx,
            headX + dir * headW * 0.48 - headW * 0.12,
            headY - headH * 0.22 - earLift,
            headW * 0.24,
            headH * 0.56,
            headW * 0.11,
          );
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(headX, headY - headH * 0.04, headW * 0.54, Math.PI * 1.12, Math.PI * 1.88);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = Math.max(2, 3 * scaleMultiplier);
      ctx.stroke();
    } else if (identityKey === "leo") {
      // Leo = Cat (pointed triangular ears + inner pink triangles + studio cups)
      ctx.fillStyle = "#F28B30";
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lineW;
      for (const dir of [-1, 1]) {
        const tipX = headX + dir * headW * 0.44 + earBounceDeg * 0.18 * dir;
        ctx.beginPath();
        ctx.moveTo(headX + dir * headW * 0.36, headY - headH * 0.28);
        ctx.lineTo(tipX, headY - headH * 0.72);
        ctx.lineTo(headX + dir * headW * 0.11, headY - headH * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(headX + dir * headW * 0.31, headY - headH * 0.35);
        ctx.lineTo(headX + dir * headW * 0.40 + earBounceDeg * 0.12 * dir, headY - headH * 0.60);
        ctx.lineTo(headX + dir * headW * 0.17, headY - headH * 0.45);
        ctx.closePath();
        ctx.fillStyle = "#FDA4AF";
        ctx.fill();
        ctx.fillStyle = "#F28B30";
      }
      for (const dir of [-1, 1]) {
        drawRoundedRect(
          ctx,
          headX + dir * headW * 0.52 - headW * 0.08,
          headY - headH * 0.16,
          headW * 0.16,
          headH * 0.36,
          headW * 0.06,
        );
        ctx.fillStyle = "#1E293B";
        ctx.fill();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = Math.max(1, 1.3 * scaleMultiplier);
        ctx.stroke();
      }
    } else {
      // Sam / Guest = Bunny (tall upright left ear + playfully tilted right ear w/ pink inner ears)
      for (const dir of [-1, 1]) {
        ctx.save();
        const earTilt = dir === 1 ? 0.26 + earBounceDeg * 0.015 : -0.08 - earBounceDeg * 0.008;
        const baseX = headX + dir * headW * 0.22;
        const baseY = headY - headH * 0.42;
        if (ctx.translate && ctx.rotate) {
          ctx.translate(baseX, baseY);
          ctx.rotate(earTilt);
          drawRoundedRect(ctx, -headW * 0.11, -headH * 0.58, headW * 0.22, headH * 0.62, headW * 0.11);
          ctx.fillStyle = "#EDE4D8";
          ctx.fill();
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = lineW;
          ctx.stroke();
          drawRoundedRect(ctx, -headW * 0.055, -headH * 0.46, headW * 0.11, headH * 0.42, headW * 0.055);
          ctx.fillStyle = "#F8A1AC";
          ctx.fill();
        } else {
          drawRoundedRect(ctx, baseX - headW * 0.11, baseY - headH * 0.58, headW * 0.22, headH * 0.62, headW * 0.11);
          ctx.fillStyle = "#EDE4D8";
          ctx.fill();
        }
        ctx.restore();
      }
    }
  } else if (castStyle === "robot") {
    // Springy top studio antenna + host-colored ear-dials
    ctx.save();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(2, 2.6 * scaleMultiplier);
    ctx.beginPath();
    ctx.moveTo(headX, headY - headH * 0.48);
    ctx.lineTo(headX + earBounceDeg * 0.6, headY - headH * 0.78);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX + earBounceDeg * 0.6, headY - headH * 0.82, Math.max(4, 5.5 * scaleMultiplier), 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.stroke();
    for (const dir of [-1, 1]) {
      drawRoundedRect(
        ctx,
        headX + dir * headW * 0.52 - headW * 0.08,
        headY - headH * 0.20,
        headW * 0.16,
        headH * 0.40,
        headW * 0.06,
      );
      ctx.fillStyle = palette.accent;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (castStyle === "astro") {
    // Retro-modern white outer space helmet shell + comm pods behind head
    ctx.save();
    for (const dir of [-1, 1]) {
      drawRoundedRect(
        ctx,
        headX + dir * headW * 0.64 - headW * 0.07,
        headY - headH * 0.16,
        headW * 0.14,
        headH * 0.30,
        headW * 0.05,
      );
      ctx.fillStyle = palette.accent;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(headX, headY - headH * 0.02, headW * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = palette.body;
    ctx.fill();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX, headY - headH * 0.02, headW * 0.57, 0, Math.PI * 2);
    ctx.fillStyle = artStyle === "sketchbook" ? "#E9E3D3" : "#1C2436";
    ctx.fill();
    ctx.restore();
  } else if (castStyle === "noir") {
    ctx.fillStyle = "#191B24";
    ctx.strokeStyle = artStyle === "pixel-art" ? "#111014" : "rgba(245, 190, 88, 0.78)";
    ctx.lineWidth = lineW;
    drawRoundedRect(
      ctx,
      headX - headW * 0.56,
      headY - headH * 0.48,
      headW * 1.12,
      headH * 0.14,
      headH * 0.06,
    );
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(
      ctx,
      headX - headW * 0.35,
      headY - headH * 0.74,
      headW * 0.70,
      headH * 0.28,
      headH * 0.08,
    );
    ctx.fill();
    ctx.stroke();
    // Brass hatband
    ctx.fillStyle = "#F5BE58";
    ctx.fillRect(headX - headW * 0.34, headY - headH * 0.53, headW * 0.68, Math.max(2, headH * 0.055));
  } else if (castStyle === "scholar") {
    ctx.strokeStyle = identityKey === "sam" ? "#A7F3D0" : palette.accent;
    ctx.lineWidth = Math.max(1.6, 2.2 * scaleMultiplier);
    const glassR = headW * 0.145;
    ctx.beginPath();
    ctx.arc(headX - headW * 0.175, headY - headH * 0.05, glassR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX + headW * 0.175, headY - headH * 0.05, glassR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - headW * 0.03, headY - headH * 0.05);
    ctx.lineTo(headX + headW * 0.03, headY - headH * 0.05);
    ctx.stroke();
  } else {
    // Classic subtle twin crest + identity silhouette accent
    ctx.fillStyle = palette.accent;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(1.1, 1.4 * scaleMultiplier);
    drawRoundedRect(
      ctx,
      headX - headW * 0.12,
      headY - headH * 0.60,
      headW * 0.1,
      headH * 0.16,
      headW * 0.05,
    );
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(
      ctx,
      headX + headW * 0.02,
      headY - headH * 0.56,
      headW * 0.09,
      headH * 0.12,
      headW * 0.04,
    );
    ctx.fill();
    ctx.stroke();
  }
}

function renderHostHairCrown(
  ctx: Canvas2DContextLike,
  identityKey: KuromateVisualIdentityKey,
  artStyle: StudioArtStyle,
  headX: number,
  headY: number,
  headW: number,
  headH: number,
  scaleMultiplier: number,
  studioStyle: StudioStyleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
): void {
  const feats = resolveCharacterFeatures(identityKey, studioStyle);
  ctx.save();
  ctx.fillStyle = feats.hair;
  ctx.strokeStyle =
    artStyle === "pixel-art"
      ? "#111014"
      : artStyle === "sketchbook"
        ? "#1B1B24"
        : "rgba(248, 250, 252, 0.42)";
  ctx.lineWidth = Math.max(
    1,
    (artStyle === "pixel-art" || artStyle === "sketchbook" ? 1.9 : 1.1) * scaleMultiplier,
  );

  if (identityKey === "maya") {
    // Rounded bob swoop with teal hair clip
    ctx.beginPath();
    ctx.arc(headX, headY - headH * 0.16, headW * 0.51, Math.PI * 1.05, Math.PI * 1.96);
    ctx.quadraticCurveTo?.(headX + headW * 0.15, headY - headH * 0.25, headX - headW * 0.49, headY - headH * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, headX + headW * 0.16, headY - headH * 0.36, headW * 0.14, headH * 0.06, 2);
    ctx.fillStyle = feats.outfitAccent;
    ctx.fill();
  } else if (identityKey === "leo") {
    // Spiky dynamic crest
    ctx.beginPath();
    ctx.moveTo(headX - headW * 0.46, headY - headH * 0.22);
    ctx.lineTo(headX - headW * 0.30, headY - headH * 0.54);
    ctx.lineTo(headX - headW * 0.08, headY - headH * 0.42);
    ctx.lineTo(headX + headW * 0.08, headY - headH * 0.58);
    ctx.lineTo(headX + headW * 0.28, headY - headH * 0.43);
    ctx.lineTo(headX + headW * 0.47, headY - headH * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (identityKey === "sam") {
    // Tall parted academic crop
    drawRoundedRect(ctx, headX - headW * 0.48, headY - headH * 0.52, headW * 0.96, headH * 0.28, headW * 0.2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Guest swept crescent bangs
    ctx.beginPath();
    ctx.arc(headX - headW * 0.04, headY - headH * 0.18, headW * 0.50, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function renderHostVisemeMouth(
  ctx: Canvas2DContextLike,
  viseme: VisemeShape,
  artStyle: StudioArtStyle,
  mouthX: number,
  mouthY: number,
  scaleMultiplier: number,
  energy: number,
  options?: {
    isRobot?: boolean;
    ledColor?: string;
    accentColor?: string;
    isNoir?: boolean;
  },
): void {
  const s = scaleMultiplier;
  const isRobot = Boolean(options?.isRobot);
  const isNoir = Boolean(options?.isNoir);
  const ink = isRobot ? (options?.ledColor ?? "#38E8FF") : isNoir ? "#18181F" : "#111014";
  const accent = isRobot ? (options?.accentColor ?? "#F5BE58") : isNoir ? "#71717A" : "#FB7185";
  const teeth = "#FFFDF9";
  const strokeW = Math.max(1.5, (artStyle === "pixel-art" ? 2.1 : 1.7) * s);

  ctx.save();
  if (isRobot) {
    if (viseme === "closed-m") {
      drawRoundedRect(ctx, mouthX - 9 * s, mouthY - 1.2 * s, 18 * s, 2.8 * s, 1.4 * s);
      ctx.fillStyle = ink;
      ctx.fill();
    } else if (viseme === "round-oo") {
      const r = Math.max(3.2, (4.8 + energy * 1.2) * s);
      ctx.beginPath();
      ctx.arc(mouthX, mouthY + 0.5 * s, r, 0, Math.PI * 2);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.8, 2.4 * s);
      ctx.stroke();
    } else if (viseme === "f-v") {
      drawRoundedRect(ctx, mouthX - 10 * s, mouthY - 2.6 * s, 20 * s, 2.8 * s, 1.1 * s);
      ctx.fillStyle = ink;
      ctx.fill();
      drawRoundedRect(ctx, mouthX - 7 * s, mouthY + 1.4 * s, 14 * s, 2.0 * s, 1.0 * s);
      ctx.fillStyle = accent;
      ctx.fill();
    } else if (viseme === "th-l") {
      drawRoundedRect(ctx, mouthX - 9.5 * s, mouthY - 3.6 * s, 19 * s, 7.6 * s, 3.6 * s);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.6, 2.0 * s);
      ctx.stroke();
      drawRoundedRect(ctx, mouthX - 4.8 * s, mouthY - 0.5 * s, 9.6 * s, 2.3 * s, 1.1 * s);
      ctx.fillStyle = accent;
      ctx.fill();
    } else if (viseme === "ch-sh") {
      drawRoundedRect(ctx, mouthX - 6.6 * s, mouthY - 3.8 * s, 13.2 * s, 8.2 * s, 2.4 * s);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.6, 2.0 * s);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillRect(mouthX - 3.5 * s, mouthY - 0.6 * s, 7 * s, Math.max(1.5, 1.9 * s));
    } else if (viseme === "wide-ee") {
      ctx.fillStyle = ink;
      drawRoundedRect(ctx, mouthX - 10.5 * s, mouthY - 2.4 * s, 4.5 * s, 5 * s, 1.6 * s);
      ctx.fill();
      drawRoundedRect(ctx, mouthX - 4.5 * s, mouthY - 3.8 * s, 9 * s, 7.8 * s, 2.2 * s);
      ctx.fill();
      drawRoundedRect(ctx, mouthX + 6 * s, mouthY - 2.4 * s, 4.5 * s, 5 * s, 1.6 * s);
      ctx.fill();
    } else if (viseme === "grin-laugh") {
      drawRoundedRect(ctx, mouthX - 11 * s, mouthY - 3.4 * s, 22 * s, 9.4 * s, 4.4 * s);
      ctx.fillStyle = ink;
      ctx.fill();
    } else if (viseme === "open-ah") {
      drawRoundedRect(ctx, mouthX - 8 * s, mouthY - 3.6 * s, 16 * s, 8.6 * s, 4.0 * s);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.8, 2.2 * s);
      ctx.stroke();
      drawRoundedRect(ctx, mouthX - 4.2 * s, mouthY - 0.2 * s, 8.4 * s, 2.6 * s, 1.2 * s);
      ctx.fillStyle = accent;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(mouthX - 7 * s, mouthY - 0.4 * s);
      ctx.quadraticCurveTo?.(mouthX, mouthY + 3.8 * s, mouthX + 7 * s, mouthY - 0.4 * s);
      ctx.strokeStyle = ink;
      ctx.lineWidth = strokeW;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (viseme === "closed-m") {
    ctx.beginPath();
    ctx.moveTo(mouthX - 7 * s, mouthY);
    ctx.quadraticCurveTo?.(mouthX, mouthY + 1.4 * s, mouthX + 7 * s, mouthY);
    ctx.strokeStyle = ink;
    ctx.lineWidth = strokeW;
    ctx.stroke();
  } else if (viseme === "f-v") {
    const w = 16 * s;
    const h = 6.2 * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h * 0.42, w, h, h * 0.42);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = teeth;
    ctx.fillRect(mouthX - w * 0.4, mouthY - h * 0.4, w * 0.8, Math.max(1.8, h * 0.42));
  } else if (viseme === "th-l") {
    const w = 15.5 * s;
    const h = 7.4 * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h * 0.45, w, h, h * 0.45);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = teeth;
    ctx.fillRect(mouthX - w * 0.36, mouthY - h * 0.42, w * 0.72, Math.max(1.5, h * 0.28));
    ctx.fillStyle = accent;
    ctx.beginPath();
    if (ctx.ellipse) {
      ctx.ellipse(mouthX, mouthY + h * 0.16, w * 0.28, h * 0.26, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(mouthX, mouthY + h * 0.16, w * 0.24, 0, Math.PI * 2);
    }
    ctx.fill();
  } else if (viseme === "ch-sh") {
    const w = 12 * s;
    const h = 8.4 * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h * 0.48, w, h, 3 * s);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = teeth;
    ctx.fillRect(mouthX - w * 0.34, mouthY - h * 0.36, w * 0.68, Math.max(1.4, h * 0.24));
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + h * 0.22, w * 0.22, 0, Math.PI);
    ctx.fill();
  } else if (viseme === "round-oo") {
    const rX = Math.max(3.2, (4.2 + energy * 1.6) * s);
    const rY = Math.max(3.8, (5.2 + energy * 2.1) * s);
    ctx.beginPath();
    if (ctx.ellipse) {
      ctx.ellipse(mouthX, mouthY + 0.5 * s, rX, rY, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(mouthX, mouthY + 0.5 * s, rX, 0, Math.PI * 2);
    }
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (viseme === "wide-ee") {
    const w = (16 + energy * 3) * s;
    const h = (6.8 + energy * 2.2) * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h / 2, w, h, h * 0.45);
    ctx.fillStyle = ink;
    ctx.fill();
    // Bright top tooth strip
    ctx.fillStyle = teeth;
    ctx.fillRect(mouthX - w * 0.34, mouthY - h * 0.35, w * 0.68, Math.max(1.5, h * 0.32));
  } else if (viseme === "grin-laugh") {
    const w = (19 + energy * 3) * s;
    const h = (9.5 + energy * 2.5) * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h * 0.45, w, h, h * 0.45);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = teeth;
    ctx.fillRect(mouthX - w * 0.36, mouthY - h * 0.36, w * 0.72, Math.max(1.8, h * 0.28));
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + h * 0.22, w * 0.22, 0, Math.PI);
    ctx.fill();
  } else if (viseme === "open-ah") {
    const w = (11.5 + energy * 3.5) * s;
    const h = (7.2 + energy * 4.5) * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h / 2, w, h, w * 0.42);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + h * 0.18, w * 0.26, 0, Math.PI);
    ctx.fill();
  } else {
    // Calm rest smile
    ctx.beginPath();
    ctx.moveTo(mouthX - 6.5 * s, mouthY - 0.5 * s);
    ctx.quadraticCurveTo?.(mouthX, mouthY + 3.4 * s, mouthX + 6.5 * s, mouthY - 0.5 * s);
    ctx.strokeStyle = ink;
    ctx.lineWidth = strokeW;
    ctx.stroke();
  }
  ctx.restore();
}

function renderBroadcastMicrophone(
  ctx: Canvas2DContextLike,
  side: StudioSeat,
  anchorX: number,
  deskY: number,
  headW: number,
  scaleMultiplier: number,
  isSpeaking: boolean,
  palette: HostPalette,
): void {
  const dir = side === "right" ? -1 : 1;
  const baseX = anchorX + dir * headW * 0.72;
  const baseY = deskY + 2;
  const neckX = baseX - dir * 8 * scaleMultiplier;
  const neckY = deskY - 22 * scaleMultiplier;
  const tipX = neckX - dir * 14 * scaleMultiplier;
  const tipY = neckY - 12 * scaleMultiplier;

  ctx.save();
  // Boom arm + neck
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.lineTo(neckX, neckY);
  ctx.lineTo(tipX, tipY);
  ctx.strokeStyle = "#64748B";
  ctx.lineWidth = Math.max(2.2, 3 * scaleMultiplier);
  ctx.stroke();

  // Dark mic capsule head
  drawRoundedRect(
    ctx,
    tipX - 8 * scaleMultiplier,
    tipY - 6 * scaleMultiplier,
    16 * scaleMultiplier,
    11 * scaleMultiplier,
    5 * scaleMultiplier,
  );
  ctx.fillStyle = "#0F172A";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Speaking LED indicator dot (bright cyan/green speaking glow vs dim slate listening)
  if (isSpeaking) {
    ctx.beginPath();
    ctx.arc(tipX, tipY - 0.5 * scaleMultiplier, 5.5 * scaleMultiplier, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56, 232, 255, 0.28)";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(tipX, tipY - 0.5 * scaleMultiplier, Math.max(2, 2.4 * scaleMultiplier), 0, Math.PI * 2);
  ctx.fillStyle = isSpeaking ? palette.accent : "#475569";
  ctx.fill();

  ctx.restore();
}

function renderKuromateCell(
  ctx: Canvas2DContextLike,
  params: {
    host: Host;
    hostIndex: number;
    displayName: string;
    studioStyle: StudioStyleConfig;
    seat: StudioSeat;
    crop: StudioRoomCrop;
    cellX: number;
    cellY: number;
    cellW: number;
    cellH: number;
    isSpeaking: boolean;
    isReacting: boolean;
    audioEnergy: number;
    scaleMultiplier: number;
    lookBias: number;
    speechSample: SpeechFrameSample;
    steppedSec: number;
    anchorXOverride?: number;
    deskYOverride?: number;
    drawBackdrop?: boolean;
    drawDesk?: boolean;
    drawNameplate?: boolean;
    showDeskProps?: boolean;
    showLaptop?: boolean;
  },
): void {
  const {
    host,
    hostIndex,
    displayName,
    studioStyle,
    seat,
    crop,
    cellX,
    cellY,
    cellW,
    cellH,
    isSpeaking,
    isReacting,
    audioEnergy,
    scaleMultiplier,
    lookBias,
    speechSample,
    steppedSec,
    anchorXOverride,
    deskYOverride,
    drawBackdrop = true,
    drawDesk = true,
    drawNameplate = true,
    showDeskProps = true,
    showLaptop = false,
  } = params;

  if (drawBackdrop) {
    renderRoomCellBackdrop(
      ctx,
      studioStyle.backdrop,
      studioStyle.artStyle,
      studioStyle.castStyle,
      crop,
      cellX,
      cellY,
      cellW,
      cellH,
    );
  }

  const identityKey = resolveKuromateVisualIdentityKey(host, hostIndex);
  const castStyle = normalizeStudioCastStyle(studioStyle.castStyle);
  const normalizedStudioStyle: StudioStyleConfig = { ...studioStyle, castStyle };
  const charFeatures = resolveCharacterFeatures(identityKey, normalizedStudioStyle);
  const palette = resolveHostPalette(host, hostIndex, normalizedStudioStyle);
  const clampedEnergy = Math.max(0, Math.min(1, audioEnergy));
  const artStyle = studioStyle.artStyle;
  const isNoir = castStyle === "noir";
  const isPets = castStyle === "pets";
  const isRobot = castStyle === "robot";
  const isAstro = castStyle === "astro";
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const isRiso = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isSketch = artStyle === "sketchbook";

  const clayJitter = isClay ? computeClaymationJitter(steppedSec, hostIndex) : { dx: 0, dy: 0, rotDeg: 0 };
  const astroMotion = isAstro ? computeAstroZeroGravityMotion(steppedSec, hostIndex, false) : { floatY: 0, rollDeg: 0 };
  const deskY = deskYOverride ?? cellY + cellH * (STUDIO_ROOM_DESK_Y / 180);
  const anchorX =
    (anchorXOverride ?? cellX + cellW * (crop.hostAnchorXPercent / 100)) +
    clayJitter.dx * scaleMultiplier;
  const vocalLift =
    (isSpeaking ? 2.5 + clampedEnergy * 4.5 : isReacting ? 1.5 : 0) -
    speechSample.headBobY * 0.55 -
    clayJitter.dy * scaleMultiplier -
    astroMotion.floatY * 0.55 * scaleMultiplier;

  const headW = Math.round(74 * scaleMultiplier);
  const headH = Math.round(64 * scaleMultiplier);
  const torsoW = Math.round(62 * scaleMultiplier);
  const torsoH = Math.round(45 * scaleMultiplier);
  const lowerH = Math.round(12 * scaleMultiplier);
  const lowerBottomY = deskY + 2 - vocalLift;
  const torsoBottomY = lowerBottomY - lowerH + 2;
  const torsoTopY = torsoBottomY - torsoH;
  // Tighter head-to-shoulder spacing matching live SVG shorter-neck proportions
  const headCenterY = torsoTopY - headH * 0.37;

  const crispInk = isPixel
    ? "#111014"
    : isSketch
      ? "#231F2B"
      : isRiso
        ? "#18181B"
        : isClay
          ? "#1E293B"
          : isSpeaking
            ? "#ffffff"
            : "#f8fafc";
  const outlineWidth = Math.max(
    1.5,
    (isPixel ? 2.4 : isSketch ? 2.6 : isClay ? 1.6 : 1.9) * scaleMultiplier,
  );

  // Clip speaking halo cleanly to cell bounds
  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

  // Gentle weightless roll for Astro Cast Style
  const applyAstroRoll = isAstro && Math.abs(astroMotion.rollDeg) > 0.01 && Boolean(ctx.translate && ctx.rotate);
  if (applyAstroRoll) {
    ctx.save();
    ctx.translate!(anchorX, torsoTopY + torsoH * 0.4);
    ctx.rotate!((astroMotion.rollDeg * Math.PI) / 180);
    ctx.translate!(-anchorX, -(torsoTopY + torsoH * 0.4));
  }

  if (isSpeaking && !isPixel) {
    const haloRadius = headW * (0.98 + clampedEnergy * 0.34);
    const halo = ctx.createRadialGradient(anchorX, headCenterY, headW * 0.18, anchorX, headCenterY, haloRadius);
    halo.addColorStop(0, "rgba(255, 200, 140, 0.36)");
    halo.addColorStop(0.55, "rgba(255, 160, 100, 0.14)");
    halo.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(anchorX - haloRadius, headCenterY - haloRadius, haloRadius * 2, haloRadius * 2);
  }

  // Paper cutout / Risograph cast offset silhouette
  if (isPaper) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = "#000000";
    drawRoundedRect(ctx, anchorX - headW / 2 + 5 * scaleMultiplier, headCenterY - headH / 2 + 6 * scaleMultiplier, headW, headH, headW * 0.38);
    ctx.fill();
    drawRoundedRect(ctx, anchorX - torsoW / 2 + 4 * scaleMultiplier, torsoTopY + 5 * scaleMultiplier, torsoW, torsoH, 16 * scaleMultiplier);
    ctx.fill();
    ctx.restore();
  } else if (isRiso) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = "#FF6B6B";
    drawRoundedRect(ctx, anchorX - headW / 2 - 3.5 * scaleMultiplier, headCenterY - headH / 2 + 2.5 * scaleMultiplier, headW, headH, headW * 0.38);
    ctx.fill();
    ctx.fillStyle = "#38BDF8";
    drawRoundedRect(ctx, anchorX - headW / 2 + 3 * scaleMultiplier, headCenterY - headH / 2 - 2 * scaleMultiplier, headW, headH, headW * 0.38);
    ctx.fill();
    ctx.restore();
  }

  // Floating angled arms & rounded hands driven by speechSample.gestureAmount
  const armW = Math.max(8, 11 * scaleMultiplier);
  const armH = Math.max(16, 25 * scaleMultiplier);
  const armTopY = torsoTopY + 5 * scaleMultiplier;
  for (const dir of [-1, 1] as const) {
    const isRight = dir === 1;
    const gestureLift = speechSample.gestureAmount * (isSpeaking ? 0.34 : 0.08);
    const armAngle = isRight
      ? -0.26 - gestureLift
      : 0.26 + (isReacting ? 0.22 : 0) + gestureLift * 0.4;
    const armPivotX = anchorX + dir * (torsoW * 0.55);
    ctx.save();
    if (ctx.translate && ctx.rotate) {
      ctx.translate(armPivotX, armTopY);
      ctx.rotate(armAngle);
      drawRoundedRect(ctx, -armW / 2, 0, armW, armH, armW / 2);
      ctx.fillStyle = palette.body;
      ctx.fill();
      ctx.strokeStyle = crispInk;
      ctx.lineWidth = Math.max(1.3, outlineWidth * 0.9);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, armH + 1.5 * scaleMultiplier, 4.5 * scaleMultiplier, 0, Math.PI * 2);
      ctx.fillStyle = charFeatures.skin;
      ctx.fill();
      ctx.strokeStyle = "#111014";
      ctx.lineWidth = Math.max(1, 1.3 * scaleMultiplier);
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, armPivotX - armW / 2, armTopY, armW, armH, armW / 2);
      ctx.fillStyle = palette.body;
      ctx.fill();
    }
    ctx.restore();
  }

  // Lower dark slate waist band
  drawRoundedRect(
    ctx,
    anchorX - (torsoW + 8 * scaleMultiplier) / 2,
    lowerBottomY - lowerH,
    torsoW + 8 * scaleMultiplier,
    lowerH + 2,
    8 * scaleMultiplier,
  );
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.strokeStyle = isPixel ? "#111014" : "rgba(248, 250, 252, 0.72)";
  ctx.lineWidth = Math.max(1.3, outlineWidth * 0.85);
  ctx.stroke();

  // Identity Outfit Torso
  if (isRiso || isPaper || isPixel || isClay || isSketch) {
    ctx.fillStyle = palette.body;
  } else {
    const torsoGrad = ctx.createLinearGradient(0, torsoTopY, 0, torsoBottomY);
    torsoGrad.addColorStop(0, palette.body);
    torsoGrad.addColorStop(1, palette.bodyShade);
    ctx.fillStyle = torsoGrad;
  }
  drawRoundedRect(ctx, anchorX - torsoW / 2, torsoTopY, torsoW, torsoH, 16 * scaleMultiplier);
  ctx.fill();
  ctx.strokeStyle = crispInk;
  ctx.lineWidth = outlineWidth;
  ctx.stroke();

  if (isSketch) {
    // Diagonal pen cross-hatching + subtle restrained highlighter swipe OVER torso fill
    ctx.save();
    ctx.strokeStyle = "rgba(35, 31, 43, 0.34)";
    ctx.lineWidth = Math.max(0.8, 0.9 * scaleMultiplier);
    for (let hx = 0; hx < torsoW * 0.45; hx += Math.max(4, 4.5 * scaleMultiplier)) {
      ctx.beginPath();
      ctx.moveTo(anchorX + hx, torsoTopY + 3 * scaleMultiplier);
      ctx.lineTo(anchorX + torsoW * 0.48, torsoTopY + torsoH - hx);
      ctx.stroke();
    }
    if (!isNoir) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = palette.accent;
      drawRoundedRect(
        ctx,
        anchorX - torsoW * 0.34,
        torsoTopY + torsoH * 0.35,
        torsoW * 0.68,
        Math.max(4, 7 * scaleMultiplier),
        3 * scaleMultiplier,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  // Shorter neck capsule anchored deeply behind head silhouette & collar
  {
    const neckW = Math.max(10, 14 * scaleMultiplier);
    const neckH = Math.max(10, 16 * scaleMultiplier);
    const neckY = torsoTopY - neckH * 0.72;
    drawRoundedRect(
      ctx,
      anchorX - neckW / 2,
      neckY,
      neckW,
      neckH,
      3 * scaleMultiplier,
    );
    ctx.fillStyle = isRobot ? "#1E293B" : charFeatures.skinShadow;
    ctx.fill();
    if (isSketch) {
      ctx.strokeStyle = crispInk;
      ctx.lineWidth = Math.max(1.2, outlineWidth * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(anchorX - neckW * 0.3, neckY + neckH * 0.25);
      ctx.lineTo(anchorX + neckW * 0.3, neckY + neckH * 0.85);
      ctx.stroke();
    }
    if (isAstro) {
      drawRoundedRect(
        ctx,
        anchorX - torsoW * 0.36,
        torsoTopY - 4 * scaleMultiplier,
        torsoW * 0.72,
        7 * scaleMultiplier,
        3.5 * scaleMultiplier,
      );
      ctx.fillStyle = "#334155";
      ctx.fill();
    }
  }

  // Outfit collar & identity crest pin
  drawRoundedRect(
    ctx,
    anchorX - torsoW * 0.27,
    torsoTopY + 5 * scaleMultiplier,
    torsoW * 0.54,
    Math.max(3, 4 * scaleMultiplier),
    2 * scaleMultiplier,
  );
  ctx.fillStyle = castStyle === "noir" ? "#334155" : "rgba(255, 255, 255, 0.78)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(anchorX, torsoTopY + 16 * scaleMultiplier, 4.5 * scaleMultiplier, 0, Math.PI * 2);
  ctx.fillStyle = charFeatures.outfitAccent;
  ctx.fill();

  // Cast accessory behind/around head (except scholar glasses which draw over eyes)
  if (castStyle !== "scholar") {
    renderCastAccessories(
      ctx,
      castStyle,
      artStyle,
      identityKey,
      anchorX,
      headCenterY,
      headW,
      headH,
      palette,
      speechSample.earBounceDeg,
      scaleMultiplier,
    );
  }

  // Human ears for non-pet, non-robot casts (crisp charcoal outline in Sketchbook)
  if (!isPets && !isRobot) {
    for (const dir of [-1, 1] as const) {
      ctx.beginPath();
      ctx.arc(anchorX + dir * headW * 0.49, headCenterY + headH * 0.05, 6 * scaleMultiplier, 0, Math.PI * 2);
      ctx.fillStyle = dir === -1 ? charFeatures.skin : charFeatures.skinShadow;
      ctx.fill();
      if (isSketch) {
        ctx.strokeStyle = crispInk;
        ctx.lineWidth = Math.max(1.2, outlineWidth * 0.9);
        ctx.stroke();
      }
    }
  }

  // Head silhouette (warm skin, pet fur, robot chassis, or Noir monochrome tint)
  const headLeft = anchorX - headW / 2;
  const headTop = headCenterY - headH / 2;
  if (isRiso || isPaper || isPixel || isClay || isSketch) {
    ctx.fillStyle = charFeatures.skin;
  } else {
    const headGrad = ctx.createLinearGradient(headLeft, headTop, headLeft + headW, headTop + headH);
    headGrad.addColorStop(0, charFeatures.skin);
    headGrad.addColorStop(1, charFeatures.skinShadow);
    ctx.fillStyle = headGrad;
  }
  drawRoundedRect(ctx, headLeft, headTop, headW, headH, isRobot ? headW * 0.28 : headW * 0.42);
  ctx.fill();
  if (isSketch) {
    ctx.save();
    ctx.strokeStyle = "rgba(35, 31, 43, 0.3)";
    ctx.lineWidth = Math.max(0.8, 0.9 * scaleMultiplier);
    for (let hy = headTop + 6 * scaleMultiplier; hy < headTop + headH - 6 * scaleMultiplier; hy += Math.max(4, 4.5 * scaleMultiplier)) {
      ctx.beginPath();
      ctx.moveTo(anchorX + headW * 0.08, hy);
      ctx.lineTo(anchorX + headW * 0.44, hy + 4 * scaleMultiplier);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.strokeStyle = crispInk;
  ctx.lineWidth = outlineWidth;
  ctx.stroke();

  if (isRobot) {
    // Recessed dark glowing visor screen inside robot head
    drawRoundedRect(
      ctx,
      headLeft + headW * 0.11,
      headTop + headH * 0.20,
      headW * 0.78,
      headH * 0.62,
      headW * 0.16,
    );
    ctx.fillStyle = palette.visor;
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(1.2, 1.5 * scaleMultiplier);
    ctx.stroke();
  }

  // Paper / Editorial rim highlight (never glossy in Claymation, Risograph, or Sketchbook)
  if ((artStyle === "editorial-vector" || isPaper) && ctx.ellipse) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      anchorX - headW * 0.14,
      headCenterY - headH * 0.24,
      headW * 0.22,
      headH * 0.13,
      -0.3,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.restore();
  }

  // Host distinct hair silhouette (omitted on Noir fedora, Pets, and Robot)
  if (!isNoir && !isPets && !isRobot) {
    renderHostHairCrown(
      ctx,
      identityKey,
      artStyle,
      anchorX,
      headCenterY,
      headW,
      headH,
      scaleMultiplier,
      normalizedStudioStyle,
    );
  } else if (isNoir) {
    // Dramatic noir half-shadow overlay
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#0F172A";
    drawRoundedRect(ctx, anchorX, headTop + 2, headW * 0.48, headH - 4, headW * 0.25);
    ctx.fill();
    ctx.restore();
  }

  // Pet facial markings: Dog muzzle (Maya), Cat whiskers (Leo), Bunny nose & tufts (Sam/Guest)
  if (isPets && identityKey === "leo") {
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = Math.max(1, 1.2 * scaleMultiplier);
    for (const dir of [-1, 1]) {
      for (const wy of [-3, 0, 3]) {
        ctx.beginPath();
        ctx.moveTo(anchorX + dir * headW * 0.26, headCenterY + (6 + wy) * scaleMultiplier);
        ctx.lineTo(anchorX + dir * headW * 0.45, headCenterY + (5 + wy * 1.4) * scaleMultiplier);
        ctx.stroke();
      }
    }
  } else if (isPets && identityKey === "maya") {
    drawRoundedRect(ctx, anchorX - headW * 0.16, headCenterY + headH * 0.04, headW * 0.32, headH * 0.24, headW * 0.14);
    ctx.fillStyle = "#FFF7ED";
    ctx.fill();
  } else if (isPets) {
    // Bunny soft cream cheek tufts + pink nose
    ctx.beginPath();
    ctx.arc(anchorX - headW * 0.11, headCenterY + headH * 0.13, headW * 0.12, 0, Math.PI * 2);
    ctx.arc(anchorX + headW * 0.11, headCenterY + headH * 0.13, headW * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFBF5";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(anchorX, headCenterY + headH * 0.06, Math.max(2.2, 3 * scaleMultiplier), 0, Math.PI * 2);
    ctx.fillStyle = "#F47E96";
    ctx.fill();
  }

  // Natural deterministic blink cycle + eyebrow expressions + look-direction iris shift
  const blinkPhase = (steppedSec + hostIndex * 1.7) % 4.3;
  const isBlinking = blinkPhase > 4.14 && speechSample.viseme !== "grin-laugh";
  const isSquint = speechSample.viseme === "grin-laugh";
  const eyeGap = headW * 0.18;
  const eyeY = headCenterY - headH * 0.06;
  const eyeXShift = lookBias * headW * 0.055;

  // Eyebrows (omitted inside robot LED visor)
  if (!isRobot) {
    const browY = eyeY - headH * 0.16 - (speechSample.eyebrowState === "raised" ? 2.4 * scaleMultiplier : 0);
    ctx.strokeStyle = charFeatures.hair;
    ctx.lineWidth = Math.max(1.5, 2.2 * scaleMultiplier);
    for (const dir of [-1, 1]) {
      const bx = anchorX + dir * eyeGap + eyeXShift * 0.5;
      const tilt =
        speechSample.eyebrowState === "thoughtful"
          ? dir * 2.2 * scaleMultiplier
          : speechSample.eyebrowState === "happy"
            ? -1.6 * scaleMultiplier
            : 0;
      ctx.beginPath();
      ctx.moveTo(bx - 6 * scaleMultiplier, browY + tilt);
      ctx.lineTo(bx + 6 * scaleMultiplier, browY - tilt);
      ctx.stroke();
    }
  }

  // Eyes (luminous glowing LEDs for Robot, crisp dark ink otherwise)
  const eyeFill = isRobot ? palette.accent : "#0f172a";
  ctx.fillStyle = eyeFill;
  ctx.strokeStyle = eyeFill;
  for (const dir of [-1, 1]) {
    const ex = anchorX + dir * eyeGap + eyeXShift;
    if (isBlinking) {
      ctx.beginPath();
      ctx.moveTo(ex - 4 * scaleMultiplier, eyeY);
      ctx.lineTo(ex + 4 * scaleMultiplier, eyeY);
      ctx.lineWidth = Math.max(1.6, 2.1 * scaleMultiplier);
      ctx.stroke();
    } else if (isSquint) {
      ctx.beginPath();
      ctx.arc(ex, eyeY + 2 * scaleMultiplier, Math.max(3, 4.2 * scaleMultiplier), Math.PI, 0);
      ctx.lineWidth = Math.max(1.8, 2.2 * scaleMultiplier);
      ctx.stroke();
    } else {
      if (ctx.ellipse) {
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, Math.max(3, 3.8 * scaleMultiplier), Math.max(3.6, 4.4 * scaleMultiplier), 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(ex, eyeY, Math.max(3, 3.8 * scaleMultiplier), 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle eye catchlight (skip in low-res pixel buffer so eyes stay crisp like live SVG)
      if (!isPixel) {
        ctx.beginPath();
        ctx.arc(ex - 1 * scaleMultiplier, eyeY - 1.3 * scaleMultiplier, Math.max(1, 1.3 * scaleMultiplier), 0, Math.PI * 2);
        ctx.fillStyle = "#FFFDF9";
        ctx.fill();
        ctx.fillStyle = eyeFill;
      }
    }
  }

  // Scholar glasses drawn cleanly over eyes
  if (castStyle === "scholar") {
    renderCastAccessories(
      ctx,
      "scholar",
      artStyle,
      identityKey,
      anchorX,
      headCenterY,
      headW,
      headH,
      palette,
      speechSample.earBounceDeg,
      scaleMultiplier,
    );
  }

  // 9 true phoneme viseme shapes synced to caption progress, PCM energy & Robot LED visor contrast
  const mouthY = headCenterY + headH * 0.18;
  renderHostVisemeMouth(ctx, speechSample.viseme, artStyle, anchorX, mouthY, scaleMultiplier, speechSample.energy, {
    isRobot,
    ledColor: palette.accent,
    accentColor: "#F5BE58",
    isNoir,
  });

  // Curved tinted glass visor dome + specular highlight over Astro face
  if (isAstro) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(anchorX, headCenterY - headH * 0.02, headW * 0.57, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(147, 217, 255, 0.15)";
    ctx.fill();
    ctx.strokeStyle = isSketch ? "#231F2B" : "rgba(186, 230, 253, 0.65)";
    ctx.lineWidth = Math.max(1.5, 2 * scaleMultiplier);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(anchorX, headCenterY - headH * 0.02, headW * 0.44, Math.PI * 1.15, Math.PI * 1.48);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = Math.max(2, 3.2 * scaleMultiplier);
    ctx.stroke();
    ctx.restore();
  }

  if (applyAstroRoll) {
    ctx.restore();
  }

  if (drawDesk) {
    // Grounded Wooden Studio Desk Apron + Coffee Mug (+ Center Laptop strictly on Wide) + Boom Mic
    const deskLipH = Math.max(4, 6 * scaleMultiplier);
    const deskLipFill = isSketch
      ? isNoir ? "#E2E8F0" : "#F3E8D2"
      : isRiso
        ? isNoir ? "#363842" : "#FF7A4D"
        : isNoir
          ? "#32323B"
          : "#B8603F";
    const deskHighlightFill = isSketch ? "#1B1B24" : isNoir ? "#71717A" : "#DF845A";
    const deskApronFill = isSketch
      ? isNoir ? "#94A3B8" : "#DFD3BE"
      : isRiso
        ? isNoir ? "#141418" : "#1E2F5C"
        : isNoir
          ? "#141418"
          : "#4B2230";
    ctx.fillStyle = deskApronFill;
    ctx.fillRect(cellX, deskY + deskLipH * 0.65, cellW, Math.max(0, cellY + cellH - deskY));
    ctx.fillStyle = deskLipFill;
    ctx.fillRect(cellX, deskY - deskLipH * 0.3, cellW, deskLipH);
    ctx.fillStyle = deskHighlightFill;
    ctx.fillRect(cellX, deskY - deskLipH * 0.3, cellW, Math.max(1.5, 2 * scaleMultiplier));

    if (showDeskProps) {
      const mugW = Math.round(14 * scaleMultiplier);
      const mugH = Math.round(17 * scaleMultiplier);
      const mugX = seat === "right" ? cellX + cellW - mugW - 14 * scaleMultiplier : cellX + 14 * scaleMultiplier;
      const mugY = deskY - mugH + 1;
      drawRoundedRect(ctx, mugX, mugY, mugW, mugH, isPixel ? 0 : 3 * scaleMultiplier);
      ctx.fillStyle = isSketch ? "#FAF7F0" : isNoir ? "#3F3F48" : "#9C4656";
      ctx.fill();
      if (isPixel || isSketch) {
        ctx.strokeStyle = isSketch ? "#1B1B24" : "#111014";
        ctx.lineWidth = Math.max(1.2, 1.5 * scaleMultiplier);
        ctx.stroke();
      }

      if (showLaptop) {
        const lapW = Math.round(56 * scaleMultiplier);
        const lapH = Math.round(30 * scaleMultiplier);
        const lapX = cellX + cellW - lapW - 28 * scaleMultiplier;
        const lapY = deskY - lapH + 1;
        drawRoundedRect(ctx, lapX, lapY, lapW, lapH, isPixel ? 0 : 3.5 * scaleMultiplier);
        ctx.fillStyle = isSketch ? "#CBD5E1" : isNoir ? "#27272F" : "#3A3768";
        ctx.fill();
        drawRoundedRect(ctx, lapX, lapY, lapW, Math.max(2, 3.5 * scaleMultiplier), isPixel ? 0 : 2 * scaleMultiplier);
        ctx.fillStyle = isSketch ? "#D5CCB8" : isRiso ? "#F5C451" : isNoir ? "#71717A" : "#6461A8";
        ctx.fill();
        if (isPixel || isSketch) {
          drawRoundedRect(ctx, lapX, lapY, lapW, lapH, isPixel ? 0 : 3.5 * scaleMultiplier);
          ctx.strokeStyle = isSketch ? "#1B1B24" : "#111014";
          ctx.lineWidth = Math.max(1.2, 1.5 * scaleMultiplier);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(lapX + lapW / 2, lapY + lapH * 0.52, Math.max(2.8, 4 * scaleMultiplier), 0, Math.PI * 2);
        ctx.fillStyle = isNoir ? "#A1A1AA" : "#8B88C9";
        ctx.fill();
      }
    }

    // Broadcast Microphone Boom mounted on host's desk edge
    renderBroadcastMicrophone(ctx, seat, anchorX, deskY, headW, scaleMultiplier, isSpeaking, palette);
  }

  if (drawNameplate) {
    renderKuromateNameplate(ctx, {
      displayName,
      cellX,
      cellY,
      cellW,
      cellH,
      anchorX,
      deskY,
      isSpeaking,
      palette,
    });
  }

  ctx.restore();
}

function renderContinuousStudioDesk(
  ctx: Canvas2DContextLike,
  params: {
    stageX: number;
    stageY: number;
    stageW: number;
    stageH: number;
    deskY: number;
    studioStyle: StudioStyleConfig;
    scaleFactor: number;
    showLaptop: boolean;
    isSpeakingLeft: boolean;
    isSpeakingRight: boolean;
    leftPalette: HostPalette;
    rightPalette: HostPalette;
  },
): void {
  const {
    stageX,
    stageY,
    stageW,
    stageH,
    deskY,
    studioStyle,
    scaleFactor,
    showLaptop,
    isSpeakingLeft,
    isSpeakingRight,
    leftPalette,
    rightPalette,
  } = params;
  const castStyle = normalizeStudioCastStyle(studioStyle.castStyle);
  const artStyle = studioStyle.artStyle;
  const isNoir = castStyle === "noir";
  const isPixel = artStyle === "pixel-art";
  const isRiso = artStyle === "risograph";
  const isSketch = artStyle === "sketchbook";

  const deskLipH = Math.max(5, 8 * scaleFactor);
  const deskLipFill = isSketch
    ? isNoir ? "#E2E8F0" : "#F3E8D2"
    : isRiso
      ? isNoir ? "#363842" : "#FF7A4D"
      : isNoir
        ? "#32323B"
        : "#B8603F";
  const deskHighlightFill = isSketch ? "#1B1B24" : isNoir ? "#71717A" : "#DF845A";
  const deskApronFill = isSketch
    ? isNoir ? "#94A3B8" : "#DFD3BE"
    : isRiso
      ? isNoir ? "#141418" : "#1E2F5C"
      : isNoir
        ? "#141418"
        : "#4B2230";

  // Left & Right Coffee Mugs grounded on the desk lip
  const mugW = Math.round(16 * scaleFactor);
  const mugH = Math.round(20 * scaleFactor);
  const mugY = deskY - mugH + 1;
  for (const mugX of [stageX + stageW * 0.08, stageX + stageW * 0.92 - mugW]) {
    drawRoundedRect(ctx, mugX, mugY, mugW, mugH, isPixel ? 0 : 3.5 * scaleFactor);
    ctx.fillStyle = isSketch ? "#FAF7F0" : isNoir ? "#3F3F48" : "#9C4656";
    ctx.fill();
    if (isPixel || isSketch) {
      ctx.strokeStyle = isSketch ? "#1B1B24" : "#111014";
      ctx.lineWidth = Math.max(1.2, 1.6 * scaleFactor);
      ctx.stroke();
    }
  }

  // Enlarged Center Podcast Laptop matching StudioDeskOverlay proportions (clamped on short multi-cam rows)
  if (showLaptop) {
    const rawLapW = Math.round(stageW * 0.215);
    const lapW = Math.min(rawLapW, Math.round(stageH * 0.38));
    const lapH = Math.min(Math.round(lapW * 0.52), Math.round(stageH * 0.2));
    const lapX = stageX + (stageW - lapW) / 2;
    const lapY = deskY - lapH + 2;
    drawRoundedRect(ctx, lapX, lapY, lapW, lapH, isPixel ? 0 : 4.5 * scaleFactor);
    ctx.fillStyle = isSketch ? "#CBD5E1" : isNoir ? "#27272F" : "#3A3768";
    ctx.fill();
    drawRoundedRect(ctx, lapX, lapY, lapW, Math.max(2.5, 4.5 * scaleFactor), isPixel ? 0 : 2.5 * scaleFactor);
    ctx.fillStyle = isSketch ? "#D5CCB8" : isRiso ? "#F5C451" : isNoir ? "#71717A" : "#6461A8";
    ctx.fill();
    if (isPixel || isSketch) {
      drawRoundedRect(ctx, lapX, lapY, lapW, lapH, isPixel ? 0 : 4.5 * scaleFactor);
      ctx.strokeStyle = isSketch ? "#1B1B24" : "#111014";
      ctx.lineWidth = Math.max(1.2, 1.6 * scaleFactor);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(lapX + lapW / 2, lapY + lapH * 0.52, Math.max(3.2, 5.2 * scaleFactor), 0, Math.PI * 2);
    ctx.fillStyle = isNoir ? "#A1A1AA" : "#8B88C9";
    ctx.fill();
  }

  // Continuous broadcast desk apron + top lip + bevel highlight
  ctx.fillStyle = deskApronFill;
  ctx.fillRect(stageX, deskY + deskLipH * 0.65, stageW, Math.max(0, stageY + stageH - deskY));
  ctx.fillStyle = deskLipFill;
  ctx.fillRect(stageX, deskY - deskLipH * 0.3, stageW, deskLipH);
  ctx.fillStyle = deskHighlightFill;
  ctx.fillRect(stageX, deskY - deskLipH * 0.3, stageW, Math.max(1.5, 2.4 * scaleFactor));

  // Left & Right Broadcast Boom Microphones
  renderBroadcastMicrophone(
    ctx,
    "left",
    stageX + stageW * 0.16,
    deskY,
    68 * scaleFactor,
    scaleFactor,
    isSpeakingLeft,
    leftPalette,
  );
  renderBroadcastMicrophone(
    ctx,
    "right",
    stageX + stageW * 0.84,
    deskY,
    68 * scaleFactor,
    scaleFactor,
    isSpeakingRight,
    rightPalette,
  );
}

function renderKuromateNameplate(
  ctx: Canvas2DContextLike,
  params: {
    displayName: string;
    cellX: number;
    cellY: number;
    cellW: number;
    cellH: number;
    anchorX: number;
    deskY: number;
    isSpeaking: boolean;
    palette: HostPalette;
  },
): void {
  const { displayName, cellX, cellY, cellW, cellH, anchorX, deskY, isSpeaking, palette } = params;
  ctx.save();
  ctx.font = "700 13px sans-serif";
  const pillW = Math.min(cellW - 18, Math.max(66, ctx.measureText(displayName).width + 30));
  const pillH = 26;
  const pillX = Math.max(cellX + 8, Math.min(cellX + cellW - pillW - 8, anchorX - pillW / 2));
  const pillY = Math.min(cellY + cellH - pillH - 8, deskY + 12);
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = isSpeaking ? "rgba(20, 22, 30, 0.94)" : "rgba(18, 13, 10, 0.82)";
  ctx.fill();
  ctx.strokeStyle = isSpeaking ? palette.accent : "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = isSpeaking ? 1.5 : 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pillX + 12, pillY + pillH / 2, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  ctx.fillStyle = "#FAF7F2";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(displayName, pillX + 20, pillY + pillH / 2 + 0.5, pillW - 28);
  ctx.restore();
}

interface VisualHudTheme {
  artStyle: StudioArtStyle;
  isNoir: boolean;
  isSketch: boolean;
  isPixel: boolean;
  isPaper: boolean;
  isRiso: boolean;
  isClay: boolean;
  cardFill: string;
  cardBorder: string;
  cardRadius: number;
  nodeFill: string;
  nodeBorder: string;
  ink: string;
  muted: string;
  primaryAccent: string;
  secondaryAccent: string;
  badgeText: string;
  trackBg: string;
  nodeDarkBg: string;
}

function resolveVisualHudTheme(
  artStyle: StudioArtStyle,
  castStyle: StudioCastStyle = "classic",
): VisualHudTheme {
  const isNoir = castStyle === "noir";
  const isSketch = artStyle === "sketchbook";
  const isPixel = artStyle === "pixel-art";
  const isPaper = artStyle === "paper-cutout";
  const isRiso = artStyle === "risograph";
  const isClay = artStyle === "claymation";

  const isLightPaper = isSketch || isPaper || isRiso || isClay;

  if (isNoir) {
    if (isLightPaper) {
      return {
        artStyle,
        isNoir: true,
        isSketch,
        isPixel: false,
        isPaper,
        isRiso,
        isClay,
        cardFill: "rgba(239, 236, 230, 0.82)",
        cardBorder: "rgba(39, 39, 42, 0.72)",
        cardRadius: isClay ? 22 : 12,
        nodeFill: "rgba(250, 249, 246, 0.68)",
        nodeBorder: "rgba(39, 39, 42, 0.34)",
        ink: "#18181B",
        muted: "#52525B",
        primaryAccent: "#DC2626",
        secondaryAccent: "#3F3F46",
        badgeText: "#B91C1C",
        trackBg: "rgba(24, 24, 27, 0.16)",
        nodeDarkBg: "#F4F4F5",
      };
    }
    return {
      artStyle,
      isNoir: true,
      isSketch: false,
      isPixel,
      isPaper: false,
      isRiso: false,
      isClay: false,
      cardFill: "rgba(22, 23, 28, 0.76)",
      cardBorder: isPixel ? "#111014" : "rgba(244, 244, 245, 0.30)",
      cardRadius: isPixel ? 0 : 18,
      nodeFill: "rgba(39, 39, 42, 0.62)",
      nodeBorder: "rgba(244, 244, 245, 0.22)",
      ink: "#F4F4F5",
      muted: "#A1A1AA",
      primaryAccent: "#DC2626",
      secondaryAccent: "#D4D4D8",
      badgeText: "#F4F4F5",
      trackBg: "rgba(244, 244, 245, 0.16)",
      nodeDarkBg: "#18181B",
    };
  }

  if (isSketch) {
    return {
      artStyle,
      isNoir: false,
      isSketch: true,
      isPixel: false,
      isPaper: false,
      isRiso: false,
      isClay: false,
      cardFill: "rgba(250, 246, 236, 0.80)",
      cardBorder: "rgba(35, 31, 43, 0.85)",
      cardRadius: 12,
      nodeFill: "rgba(252, 249, 242, 0.66)",
      nodeBorder: "rgba(35, 31, 43, 0.38)",
      ink: "#231F2B",
      muted: "#4A443B",
      primaryAccent: "#C24E32",
      secondaryAccent: "#1E5F74",
      badgeText: "#9C341D",
      trackBg: "rgba(35, 31, 43, 0.16)",
      nodeDarkBg: "#FAF6EC",
    };
  }

  if (isRiso) {
    return {
      artStyle,
      isNoir: false,
      isSketch: false,
      isPixel: false,
      isPaper: false,
      isRiso: true,
      isClay: false,
      cardFill: "rgba(247, 238, 221, 0.82)",
      cardBorder: "rgba(29, 37, 89, 0.55)",
      cardRadius: 12,
      nodeFill: "rgba(255, 251, 243, 0.64)",
      nodeBorder: "rgba(29, 37, 89, 0.30)",
      ink: "#1D2559",
      muted: "#3B4A82",
      primaryAccent: "#E03A24",
      secondaryAccent: "#2B439E",
      badgeText: "#C6361F",
      trackBg: "rgba(29, 37, 89, 0.18)",
      nodeDarkBg: "#F7EEDD",
    };
  }

  if (isPaper) {
    return {
      artStyle,
      isNoir: false,
      isSketch: false,
      isPixel: false,
      isPaper: true,
      isRiso: false,
      isClay: false,
      cardFill: "rgba(246, 239, 225, 0.84)",
      cardBorder: "rgba(110, 88, 62, 0.42)",
      cardRadius: 12,
      nodeFill: "rgba(255, 252, 246, 0.68)",
      nodeBorder: "rgba(110, 88, 62, 0.32)",
      ink: "#1E1B24",
      muted: "#4F473E",
      primaryAccent: "#2563EB",
      secondaryAccent: "#C24E32",
      badgeText: "#1E3A6E",
      trackBg: "rgba(30, 27, 36, 0.16)",
      nodeDarkBg: "#F6EFE1",
    };
  }

  if (isClay) {
    return {
      artStyle,
      isNoir: false,
      isSketch: false,
      isPixel: false,
      isPaper: false,
      isRiso: false,
      isClay: true,
      cardFill: "rgba(245, 237, 224, 0.82)",
      cardBorder: "rgba(130, 106, 78, 0.36)",
      cardRadius: 22,
      nodeFill: "rgba(255, 251, 245, 0.68)",
      nodeBorder: "rgba(130, 106, 78, 0.28)",
      ink: "#231C18",
      muted: "#5A4C42",
      primaryAccent: "#C44D2C",
      secondaryAccent: "#1E6B5E",
      badgeText: "#A83C20",
      trackBg: "rgba(35, 28, 24, 0.15)",
      nodeDarkBg: "#F5EDE0",
    };
  }

  if (isPixel) {
    return {
      artStyle,
      isNoir: false,
      isSketch: false,
      isPixel: true,
      isPaper: false,
      isRiso: false,
      isClay: false,
      cardFill: "rgba(20, 23, 46, 0.80)",
      cardBorder: "#111014",
      cardRadius: 0,
      nodeFill: "rgba(30, 35, 70, 0.68)",
      nodeBorder: "rgba(92, 225, 230, 0.38)",
      ink: "#FAF7F2",
      muted: "#B6C2FA",
      primaryAccent: "#FFD166",
      secondaryAccent: "#5CE1E6",
      badgeText: "#FFD166",
      trackBg: "rgba(165, 180, 252, 0.24)",
      nodeDarkBg: "#14172E",
    };
  }

  return {
    artStyle,
    isNoir: false,
    isSketch: false,
    isPixel: false,
    isPaper: false,
    isRiso: false,
    isClay: false,
    cardFill: "rgba(20, 18, 22, 0.72)",
    cardBorder: "rgba(250, 247, 242, 0.18)",
    cardRadius: 18,
    nodeFill: "rgba(255, 255, 255, 0.06)",
    nodeBorder: "rgba(250, 247, 242, 0.16)",
    ink: "#FAF7F2",
    muted: "#D6C8B4",
    primaryAccent: "#FF7A4D",
    secondaryAccent: "#38E8FF",
    badgeText: "#FF9E75",
    trackBg: "rgba(255, 255, 255, 0.16)",
    nodeDarkBg: "#14100E",
  };
}

function renderProcessDiagramHud(
  ctx: Canvas2DContextLike,
  model: ProcessVisualModel,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: VisualHudTheme,
  turnProgress: number,
): void {
  const steps = model.steps.slice(0, 4);
  const { activeCount, currentIndex } = computeSequentialStepReveal(steps.length, turnProgress);
  if (steps.length <= 3) {
    const gap = 14;
    const nodeW = (w - gap * (steps.length - 1)) / Math.max(1, steps.length);
    steps.forEach((step, idx) => {
      const nx = x + idx * (nodeW + gap);
      const isVisible = idx < activeCount;
      const isCurrent = idx === currentIndex;
      ctx.save();
      ctx.globalAlpha = isVisible ? 1 : 0.36;
      drawRoundedRect(ctx, nx, y, nodeW, h, theme.isSketch ? 6 : 10);
      ctx.fillStyle = theme.nodeFill;
      ctx.fill();
      ctx.strokeStyle = isCurrent ? theme.primaryAccent : theme.nodeBorder;
      ctx.lineWidth = isCurrent ? 1.6 : 1;
      ctx.stroke();

      renderVisualSymbolToCanvas(
        ctx as unknown as CanvasPathRenderContext,
        step.symbol,
        nx + nodeW / 2 - 10,
        y + 10,
        20,
        theme.secondaryAccent,
      );

      ctx.fillStyle = theme.ink;
      ctx.font = "700 12.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`${step.order}. ${step.label}`, nx + nodeW / 2, y + 36, nodeW - 12);

      if (step.detail) {
        ctx.fillStyle = theme.muted;
        ctx.font = "500 10.5px sans-serif";
        const detailLines = wrapCanvasText(ctx, step.detail, nodeW - 12, 2);
        detailLines.forEach((line, lIdx) => {
          ctx.fillText(line, nx + nodeW / 2, y + 56 + lIdx * 13, nodeW - 12);
        });
      }

      if (idx < steps.length - 1) {
        const ax = nx + nodeW + 3;
        const ay = y + h / 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay - 5);
        ctx.lineTo(ax + 7, ay);
        ctx.lineTo(ax, ay + 5);
        ctx.strokeStyle = theme.primaryAccent;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    });
  } else {
    const cols = 2;
    const cellW = (w - 10) / cols;
    const cellH = (h - 8) / 2;
    steps.forEach((step, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const nx = x + col * (cellW + 10);
      const ny = y + row * (cellH + 8);
      const isVisible = idx < activeCount;
      const isCurrent = idx === currentIndex;
      ctx.save();
      ctx.globalAlpha = isVisible ? 1 : 0.36;
      drawRoundedRect(ctx, nx, ny, cellW, cellH, theme.isSketch ? 6 : 9);
      ctx.fillStyle = theme.nodeFill;
      ctx.fill();
      ctx.strokeStyle = isCurrent ? theme.primaryAccent : theme.nodeBorder;
      ctx.lineWidth = isCurrent ? 1.5 : 1;
      ctx.stroke();

      renderVisualSymbolToCanvas(
        ctx as unknown as CanvasPathRenderContext,
        step.symbol,
        nx + 10,
        ny + cellH / 2 - 10,
        20,
        theme.primaryAccent,
      );

      ctx.fillStyle = theme.ink;
      ctx.font = "700 12px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${step.order}. ${step.label}`, nx + 36, ny + 7, cellW - 44);
      if (step.detail) {
        ctx.fillStyle = theme.muted;
        ctx.font = "500 10px sans-serif";
        const detailLines = wrapCanvasText(ctx, step.detail, cellW - 44, 2);
        detailLines.forEach((line, lIdx) => {
          ctx.fillText(line, nx + 36, ny + 23 + lIdx * 12, cellW - 44);
        });
      }
      ctx.restore();
    });
  }
}

function renderComparisonDiagramHud(
  ctx: Canvas2DContextLike,
  model: ComparisonVisualModel,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: VisualHudTheme,
  turnProgress: number,
): void {
  const vsGap = 32;
  const colW = (w - vsGap) / 2;
  const sides = [
    {
      x,
      side: model.left,
      color: theme.primaryAccent,
      pct: computeProgressiveBarRatio(62, turnProgress) / 100,
    },
    {
      x: x + colW + vsGap,
      side: model.right,
      color: theme.secondaryAccent,
      pct: computeProgressiveBarRatio(78, turnProgress) / 100,
    },
  ];

  for (const entry of sides) {
    drawRoundedRect(ctx, entry.x, y, colW, h, theme.isSketch ? 6 : 10);
    ctx.fillStyle = theme.nodeFill;
    ctx.fill();
    ctx.strokeStyle = entry.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    renderVisualSymbolToCanvas(
      ctx as unknown as CanvasPathRenderContext,
      entry.side.symbol,
      entry.x + 10,
      y + 10,
      18,
      entry.color,
    );

    ctx.fillStyle = theme.ink;
    ctx.font = "700 12.5px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(entry.side.heading, entry.x + 34, y + 19, colW - 42);

    // Relative meter bar
    drawRoundedRect(ctx, entry.x + 10, y + 35, colW - 20, 5, 2.5);
    ctx.fillStyle = theme.trackBg;
    ctx.fill();
    drawRoundedRect(ctx, entry.x + 10, y + 35, Math.round((colW - 20) * entry.pct), 5, 2.5);
    ctx.fillStyle = entry.color;
    ctx.fill();

    ctx.fillStyle = theme.muted;
    ctx.font = "500 10.5px sans-serif";
    ctx.textBaseline = "top";
    let tokenY = y + 46;
    const maxTokenY = y + h - 12;
    entry.side.tokens.slice(0, 3).forEach((tok) => {
      if (tokenY > maxTokenY) return;
      const maxTokLines = tokenY + 24 <= maxTokenY + 12 ? 2 : 1;
      const tokLines = wrapCanvasText(ctx, tok, colW - 20, maxTokLines);
      tokLines.forEach((line) => {
        if (tokenY > maxTokenY) return;
        ctx.fillText(line, entry.x + 10, tokenY, colW - 20);
        tokenY += 13;
      });
      tokenY += 2;
    });
  }

  // Central VS badge
  const midX = x + colW + vsGap / 2;
  const midY = y + h / 2;
  ctx.beginPath();
  ctx.arc(midX, midY, 12, 0, Math.PI * 2);
  ctx.fillStyle = theme.nodeDarkBg;
  ctx.fill();
  ctx.strokeStyle = theme.nodeBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = theme.ink;
  ctx.font = "800 9.5px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("VS", midX, midY + 0.5);
}

function renderTimelineDiagramHud(
  ctx: Canvas2DContextLike,
  model: TimelineVisualModel,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: VisualHudTheme,
  turnProgress: number,
): void {
  const milestones = model.milestones.slice(0, 4);
  const { activeCount, currentIndex } = computeSequentialStepReveal(milestones.length, turnProgress);
  const trackY = y + 14;
  const startX = x + 32;
  const endX = x + w - 32;

  ctx.beginPath();
  ctx.moveTo(startX, trackY);
  ctx.lineTo(endX, trackY);
  ctx.strokeStyle = theme.trackBg;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const progressEndX =
    startX + ((endX - startX) * Math.max(0.12, Math.min(1, turnProgress / 0.72)));
  ctx.beginPath();
  ctx.moveTo(startX, trackY);
  ctx.lineTo(progressEndX, trackY);
  ctx.strokeStyle = theme.primaryAccent;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const cardW = (w - (milestones.length - 1) * 8) / Math.max(1, milestones.length);
  milestones.forEach((m, idx) => {
    const isVisible = idx < activeCount;
    const isCurrent = idx === currentIndex;
    const cx =
      milestones.length === 1
        ? (startX + endX) / 2
        : startX + (idx * (endX - startX)) / (milestones.length - 1);
    ctx.save();
    ctx.globalAlpha = isVisible ? 1 : 0.4;
    ctx.beginPath();
    ctx.arc(cx, trackY, isCurrent ? 7 : 6, 0, Math.PI * 2);
    ctx.fillStyle = theme.nodeDarkBg;
    ctx.fill();
    ctx.strokeStyle = theme.primaryAccent;
    ctx.lineWidth = 2;
    ctx.stroke();

    const bx = x + idx * (cardW + 8);
    drawRoundedRect(ctx, bx, y + 28, cardW, h - 28, theme.isSketch ? 6 : 9);
    ctx.fillStyle = theme.nodeFill;
    ctx.fill();
    ctx.strokeStyle = isCurrent ? theme.primaryAccent : theme.nodeBorder;
    ctx.lineWidth = isCurrent ? 1.5 : 1;
    ctx.stroke();

    renderVisualSymbolToCanvas(
      ctx as unknown as CanvasPathRenderContext,
      m.symbol,
      bx + cardW / 2 - 8,
      y + 34,
      16,
      theme.secondaryAccent,
    );

    ctx.fillStyle = theme.badgeText;
    ctx.font = "700 10.5px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(m.marker, bx + cardW / 2, y + 54, cardW - 10);

    ctx.fillStyle = theme.ink;
    ctx.font = "600 10.5px sans-serif";
    const labelLines = wrapCanvasText(ctx, m.label, cardW - 10, 2);
    labelLines.forEach((line, lIdx) => {
      ctx.fillText(line, bx + cardW / 2, y + 68 + lIdx * 12, cardW - 10);
    });
    ctx.restore();
  });
}

function renderFactDiagramHud(
  ctx: Canvas2DContextLike,
  model: FactVisualModel,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: VisualHudTheme,
  turnProgress: number,
  explanationLines?: readonly string[],
): void {
  drawRoundedRect(ctx, x, y, w, h, theme.isSketch ? 8 : 12);
  ctx.fillStyle = theme.nodeFill;
  ctx.fill();
  ctx.strokeStyle = theme.nodeBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  const cx = x + 46;
  const cy = y + h / 2;
  const ringR = 28;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = theme.trackBg;
  ctx.lineWidth = 4;
  ctx.stroke();

  const targetPct = Math.round((model.gaugeRatio ?? 0.72) * 100);
  const activePct = computeProgressiveBarRatio(targetPct, turnProgress) / 100;
  const sweep = activePct * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + sweep);
  ctx.strokeStyle = theme.primaryAccent;
  ctx.lineWidth = 4;
  ctx.stroke();

  renderVisualSymbolToCanvas(
    ctx as unknown as CanvasPathRenderContext,
    model.symbol,
    cx - 11,
    cy - 11,
    22,
    theme.ink,
  );

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = theme.badgeText;
  ctx.font = "700 11px sans-serif";
  ctx.fillText(model.label, x + 92, y + 12, w - 106);

  ctx.fillStyle = theme.ink;
  ctx.font = "800 24px sans-serif";
  ctx.fillText(formatProgressiveHeroValue(model.heroValue, turnProgress), x + 92, y + 28, w - 106);

  ctx.fillStyle = theme.muted;
  ctx.font = "500 12px sans-serif";
  const lines = explanationLines && explanationLines.length > 0
    ? explanationLines
    : wrapCanvasText(ctx, model.supportingLine, w - 106, 3);
  lines.slice(0, 3).forEach((line, lIdx) => {
    ctx.fillText(line, x + 92, y + 60 + lIdx * 16, w - 106);
  });
}

export function renderVisualCueHud(
  ctx: Canvas2DContextLike,
  visualCue: VisualCue,
  artStyle: StudioArtStyle = "editorial-vector",
  turnProgress = 1,
  castStyle: StudioCastStyle = "classic",
): void {
  const model = normalizeVisualCue(visualCue);
  if (model.kind === "none") return;

  const theme = resolveVisualHudTheme(artStyle, castStyle);
  const { x: cardX, y: cardY, width: cardW } = VISUAL_HUD_BOUNDS;
  const innerX = cardX + 16;
  const innerW = cardW - 32;
  let factExplanationLines: string[] = [];
  let cardH = 168;
  if (model.kind === "fact-card") {
    const rawExplanation =
      visualCue.type === "fact-card" && visualCue.explanation.trim().length > 0
        ? visualCue.explanation.trim()
        : model.supportingLine;
    ctx.save();
    ctx.font = "500 12px sans-serif";
    factExplanationLines = wrapCanvasText(ctx, rawExplanation, innerW - 106, 3);
    ctx.restore();
    cardH = Math.max(148, Math.min(178, 120 + factExplanationLines.length * 18));
  }

  ctx.save();

  // Art-style shadow / offset plate beneath card
  if (theme.isRiso) {
    drawRoundedRect(ctx, cardX + 3, cardY + 3, cardW, cardH, theme.cardRadius);
    ctx.fillStyle = theme.isNoir ? "rgba(24, 24, 27, 0.34)" : "rgba(255, 82, 56, 0.45)";
    ctx.fill();
  } else if (theme.isPaper) {
    drawRoundedRect(ctx, cardX, cardY + 6, cardW, cardH, theme.cardRadius);
    ctx.fillStyle = "rgba(16, 12, 8, 0.28)";
    ctx.fill();
  } else if (theme.isPixel) {
    ctx.fillStyle = "#111014";
    ctx.fillRect(cardX + 4, cardY + 4, cardW, cardH);
  } else if (theme.isSketch) {
    drawRoundedRect(ctx, cardX + 3, cardY + 3, cardW, cardH, theme.cardRadius);
    ctx.fillStyle = "rgba(35, 31, 43, 0.72)";
    ctx.fill();
  }

  // Main translucent card body
  if (theme.isPixel) {
    ctx.fillStyle = theme.cardFill;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = "#111014";
    ctx.lineWidth = 2.4;
    if (ctx.strokeRect) {
      ctx.strokeRect(cardX, cardY, cardW, cardH);
    } else {
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = theme.isNoir ? "#D4D4D8" : "#5CE1E6";
    ctx.lineWidth = 1.5;
    if (ctx.strokeRect) {
      ctx.strokeRect(cardX + 2, cardY + 2, cardW - 4, cardH - 4);
    } else {
      drawRoundedRect(ctx, cardX + 2, cardY + 2, cardW - 4, cardH - 4, 0);
      ctx.stroke();
    }
    ctx.fillStyle = theme.isNoir ? "#DC2626" : "#FFD166";
    ctx.fillRect(cardX + 4, cardY + 4, 5, 5);
    ctx.fillRect(cardX + cardW - 9, cardY + 4, 5, 5);
    ctx.fillRect(cardX + 4, cardY + cardH - 9, 5, 5);
    ctx.fillRect(cardX + cardW - 9, cardY + cardH - 9, 5, 5);
  } else {
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, theme.cardRadius);
    ctx.fillStyle = theme.cardFill;
    ctx.fill();
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = theme.isSketch ? 2 : 1.4;
    ctx.stroke();
  }

  // Sketchbook red vertical margin + pastel highlighter sweep behind header
  if (theme.isSketch) {
    ctx.beginPath();
    ctx.moveTo(cardX + 22, cardY + 6);
    ctx.lineTo(cardX + 22, cardY + cardH - 6);
    ctx.strokeStyle = theme.isNoir ? "rgba(113,113,122,0.38)" : "rgba(217,75,43,0.32)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = theme.isNoir ? "rgba(212,212,216,0.52)" : "rgba(253,224,71,0.44)";
    ctx.fillRect(cardX + 14, cardY + 10, 108, 15);
  }

  // Paper Cutout diagonal translucent masking-tape strips at top corners
  if (theme.isPaper) {
    const tapeFill = theme.isNoir ? "rgba(228,228,231,0.74)" : "rgba(246,232,190,0.80)";
    const tapeStroke = theme.isNoir ? "rgba(82,82,91,0.28)" : "rgba(180,152,102,0.36)";
    // Top-left tape polygon
    ctx.beginPath();
    ctx.moveTo(cardX - 8, cardY + 8);
    ctx.lineTo(cardX + 34, cardY - 6);
    ctx.lineTo(cardX + 38, cardY + 7);
    ctx.lineTo(cardX - 4, cardY + 20);
    ctx.closePath();
    ctx.fillStyle = tapeFill;
    ctx.fill();
    ctx.strokeStyle = tapeStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Top-right tape polygon
    ctx.beginPath();
    ctx.moveTo(cardX + cardW - 34, cardY - 6);
    ctx.lineTo(cardX + cardW + 8, cardY + 8);
    ctx.lineTo(cardX + cardW + 4, cardY + 20);
    ctx.lineTo(cardX + cardW - 38, cardY + 7);
    ctx.closePath();
    ctx.fillStyle = tapeFill;
    ctx.fill();
    ctx.strokeStyle = tapeStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = theme.badgeText;
  ctx.font = theme.isPixel ? "700 11px monospace" : "700 11px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const badgeText =
    model.kind === "comparison"
      ? "Comparison"
      : model.kind === "timeline"
        ? "Timeline"
        : model.kind === "process"
          ? "Process"
          : "Key Fact";
  ctx.fillText(theme.isPixel ? badgeText.toUpperCase() : badgeText, innerX, cardY + 12);

  if (model.kind === "fact-card") {
    renderFactDiagramHud(
      ctx,
      model,
      innerX,
      cardY + 32,
      innerW,
      cardH - 44,
      theme,
      turnProgress,
      factExplanationLines,
    );
  } else {
    ctx.fillStyle = theme.ink;
    ctx.font = theme.isPixel ? "700 14px monospace" : "700 15px sans-serif";
    ctx.fillText(model.title, innerX, cardY + 29, innerW);

    const bodyY = cardY + 52;
    const bodyH = cardH - 64;
    if (model.kind === "process") {
      renderProcessDiagramHud(ctx, model, innerX, bodyY, innerW, bodyH, theme, turnProgress);
    } else if (model.kind === "comparison") {
      renderComparisonDiagramHud(ctx, model, innerX, bodyY, innerW, bodyH, theme, turnProgress);
    } else {
      renderTimelineDiagramHud(ctx, model, innerX, bodyY, innerW, bodyH, theme, turnProgress);
    }
  }

  ctx.restore();
}

/**
 * Renders one 540×960 portrait broadcast frame at `elapsedMs` with live Player visual parity:
 * shared room landmarks, glossy Kuromates + accessories + mics + halos, static SVG-parity
 * vector diagrams, high-contrast caption safe zone, and non-interactive broadcast footer.
 */
export function renderEpisodeVideoFrame(
  ctx: Canvas2DContextLike,
  input: RenderEpisodeVideoFrameInput,
): { shotType: EditorialShotType; layout: VideoShotLayout } {
  const {
    episode,
    manifest,
    studioStyle: rawStudioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
    elapsedMs,
    audioEnergy,
    width = VIDEO_WIDTH,
    height = VIDEO_HEIGHT,
    pixelStageBuffer = null,
  } = input;
  const studioStyle = cloneStudioStyleConfig(rawStudioStyle);

  // Base dark studio canvas
  ctx.fillStyle = "#140F0C";
  ctx.fillRect(0, 0, width, height);

  const clampedMs = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  const frame = manifest ? resolveCompiledPlaybackFrame(manifest, clampedMs) : null;
  const totalDurationMs = manifest?.durationMs ?? 0;

  const activeSegmentIndex = frame
    ? Math.max(0, episode.segments.findIndex((s) => s.id === frame.segmentId))
    : 0;
  const activeSegment = episode.segments[activeSegmentIndex] ?? episode.segments[0];
  const previousSegment = activeSegmentIndex > 0 ? episode.segments[activeSegmentIndex - 1] : null;
  const activeHost = episode.hosts.find((h) => h.id === activeSegment?.speakerId) ?? episode.hosts[0];
  const previousHost = previousSegment
    ? episode.hosts.find((h) => h.id === previousSegment.speakerId)
    : undefined;

  const isSpeaking = frame ? frame.isSpeaking : true;
  const isInPadding = frame ? frame.isInPadding : false;

  const shotDecision: EditorialShotDecision = selectEditorialShot({
    episode,
    activeSegmentIndex,
    activeSegment,
    previousSegment,
    activeHost,
    previousHost,
    isSpeaking,
    isInPadding,
    reactionHostId: frame?.reactionHostId ?? null,
    playbackStatus: "playing",
    isBufferingAtBoundary: false,
  });

  const visibleHostSet = new Set(shotDecision.hostFraming.map((f) => f.hostId));
  const orderedCast = episode.hosts
    .map((host, idx) => ({
      host,
      index: idx,
      seat:
        shotDecision.studioSeats[host.id] ??
        (episode.hosts.length === 3
          ? idx === 0
            ? "left"
            : idx === 1
              ? "center"
              : "right"
          : idx === 0
            ? "left"
            : "right"),
      isOwner: host.id === shotDecision.audioOwnerHostId,
      isReacting: host.id === shotDecision.reactionIndicatorHostId,
    }))
    .sort((a, b) => SEAT_SORT_ORDER[a.seat] - SEAT_SORT_ORDER[b.seat]);

  const visibleEntries = orderedCast.filter((entry) => visibleHostSet.has(entry.host.id));
  const layout = resolveVideoShotLayout(shotDecision.shotType, visibleEntries.length);

  // Stage region stops cleanly above Caption Safe Zone (`y = 744`)
  const stageTop = 64;
  const stageBottom = CAPTION_SAFE_ZONE.top - 6;
  const stageHeight = stageBottom - stageTop;
  const hostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const hasVisualCard = Boolean(activeSegment && activeSegment.visualCue.type !== "none");

  const steppedSec = quantizeArtStyleTime(clampedMs / 1000, studioStyle.artStyle);
  const compiledSeg =
    manifest && frame
      ? manifest.batches[frame.batchIndex]?.segments[frame.segmentIndex] ?? null
      : null;
  const segDurationMs = Math.max(
    250,
    compiledSeg ? compiledSeg.endMs - compiledSeg.startMs : 3000,
  );
  const segElapsedMs = frame ? frame.segmentElapsedMs : clampedMs % 3000;
  const captionProgress = Math.max(0, Math.min(1, segElapsedMs / segDurationMs));
  const speechEmotion: SpeechEmotion = isSpeaking
    ? activeSegment?.visualCue.type === "comparison" || activeSegment?.text.includes("?")
      ? "curious"
      : "explaining"
    : "neutral";

  const speechSampleByHostId = new Map<string, SpeechFrameSample>();
  const sampleKeys: string[] = [];
  for (const entry of orderedCast) {
    const speakingNow = isSpeaking && entry.isOwner;
    const hostEnergy = entry.isOwner ? audioEnergy : 0;
    const sample = computeRealAudioSpeechSample({
      captionText: activeSegment?.text ?? "",
      captionProgress,
      audioEnergy: hostEnergy,
      tone: episode.tone ?? "casual",
      emotion: entry.isReacting && !speakingNow ? "reacting" : speechEmotion,
      elapsedSec: steppedSec,
      isSpeaking: speakingNow,
      isPlaying: true,
    });
    speechSampleByHostId.set(entry.host.id, sample);
    sampleKeys.push(
      `${entry.host.id}:${buildQuantizedSpeechSampleKey(sample, steppedSec, studioStyle.artStyle)}`,
    );
  }

  const usePixelStageBuffer =
    studioStyle.artStyle === "pixel-art" &&
    pixelStageBuffer !== null &&
    pixelStageBuffer !== undefined &&
    typeof ctx.drawImage === "function";

  const renderContinuousStudioScene = (
    targetCtx: Canvas2DContextLike,
    params: {
      clipX: number;
      clipY: number;
      clipW: number;
      clipH: number;
      sceneX: number;
      sceneY: number;
      sceneW: number;
      sceneH: number;
      scaleFactor: number;
      cameraZoom: number;
      panXPct: number;
      panYPct: number;
      showLaptop: boolean;
      hostScaleOverride?: number;
      deskYRatio?: number;
      backdropCrop?: StudioRoomCrop;
    },
  ) => {
    const {
      clipX,
      clipY,
      clipW,
      clipH,
      sceneX,
      sceneY,
      sceneW,
      sceneH,
      scaleFactor,
      cameraZoom,
      panXPct,
      panYPct,
      showLaptop,
      hostScaleOverride,
      deskYRatio = STUDIO_ROOM_DESK_Y / 180,
      backdropCrop,
    } = params;

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(clipX, clipY, clipW, clipH);
    targetCtx.clip();

    if (cameraZoom > 1.001 && targetCtx.translate && targetCtx.scale) {
      const originX = sceneX + sceneW * 0.5;
      const originY = sceneY + sceneH * 0.82;
      targetCtx.translate(originX, originY);
      targetCtx.scale(cameraZoom, cameraZoom);
      targetCtx.translate(
        -originX + (panXPct / 100) * sceneW,
        -originY + (panYPct / 100) * sceneH,
      );
    }

    // Unified panoramic studio backdrop (pulled back wider for 3-Kuromate Wide parity)
    const isWide3Pullback = hostCount === 3 && !backdropCrop;
    const bgX = isWide3Pullback ? sceneX - sceneW * 0.14 : clipX;
    const bgY = isWide3Pullback ? sceneY - sceneH * 0.05 : clipY;
    const bgW = isWide3Pullback ? sceneW * 1.28 : clipW;
    const bgH = isWide3Pullback ? sceneH * 1.1 : clipH;
    renderRoomCellBackdrop(
      targetCtx,
      studioStyle.backdrop,
      studioStyle.artStyle,
      studioStyle.castStyle,
      backdropCrop ?? getVisualRoomCrop(),
      bgX,
      bgY,
      bgW,
      bgH,
    );

    const deskY = sceneY + sceneH * deskYRatio;
    const hostScale = (hostScaleOverride ?? (hostCount === 3 ? 1.16 : 1.46)) * scaleFactor;
    orderedCast.forEach((entry, idx) => {
      const anchorRatio =
        hostCount === 3
          ? idx === 0
            ? 0.22
            : idx === 1
              ? 0.5
              : 0.78
          : idx === 0
            ? 0.29
            : 0.71;
      const lookBias = entry.seat === "left" ? 1 : entry.seat === "right" ? -1 : 0;
      const sample = speechSampleByHostId.get(entry.host.id)!;
      renderKuromateCell(targetCtx, {
        host: entry.host,
        hostIndex: entry.index,
        displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
        studioStyle,
        seat: entry.seat,
        crop: getVisualRoomCrop(),
        cellX: sceneX,
        cellY: sceneY,
        cellW: sceneW,
        cellH: sceneH,
        anchorXOverride: sceneX + sceneW * anchorRatio,
        deskYOverride: deskY,
        isSpeaking: isSpeaking && entry.isOwner,
        isReacting: entry.isReacting,
        audioEnergy: entry.isOwner ? audioEnergy : 0,
        scaleMultiplier: hostScale,
        lookBias,
        speechSample: sample,
        steppedSec,
        drawBackdrop: false,
        drawDesk: false,
        drawNameplate: false,
        showDeskProps: false,
        showLaptop: false,
      });
    });

    const leftEntry = orderedCast[0];
    const rightEntry = orderedCast[orderedCast.length - 1] ?? leftEntry;
    if (leftEntry && rightEntry) {
      renderContinuousStudioDesk(targetCtx, {
        stageX: sceneX,
        stageY: sceneY,
        stageW: sceneW,
        stageH: sceneH,
        deskY,
        studioStyle,
        scaleFactor: (hostScaleOverride ? hostScaleOverride / 1.16 : 1) * scaleFactor,
        showLaptop,
        isSpeakingLeft: isSpeaking && leftEntry.isOwner,
        isSpeakingRight: isSpeaking && rightEntry.isOwner,
        leftPalette: resolveHostPalette(leftEntry.host, leftEntry.index, studioStyle),
        rightPalette: resolveHostPalette(rightEntry.host, rightEntry.index, studioStyle),
      });
    }

    targetCtx.restore();
  };

  const renderStageCells = (
    targetCtx: Canvas2DContextLike,
    targetX: number,
    targetY: number,
    targetW: number,
    targetH: number,
    scaleFactor: number,
  ) => {
    if (layout === "stacked-wide") {
      // Continuous panoramic Wide shot (matches Create Preview & Live Player 1:1; zero chest nameplates)
      renderContinuousStudioScene(targetCtx, {
        clipX: targetX,
        clipY: targetY,
        clipW: targetW,
        clipH: targetH,
        sceneX: targetX,
        sceneY: targetY,
        sceneW: targetW,
        sceneH: targetH,
        scaleFactor,
        cameraZoom: 1,
        panXPct: 0,
        panYPct: 0,
        showLaptop: true,
      });
    } else if (layout === "split-vertical") {
      if (hostCount === 3) {
        // 3-host Multi-Cam Split: 3 static horizontal rows each framing the FULL continuous 3-host studio bench + desk/laptop/mics
        const rows = orderedCast.length;
        const rowH = targetH / Math.max(1, rows);
        const benchW = targetW * 1.54;
        orderedCast.forEach((entry, rowIdx) => {
          const rowY = targetY + rowIdx * rowH;
          const benchOffsetPct = rowIdx === 0 ? 0 : rowIdx === 1 ? -0.27 : -0.54;
          renderContinuousStudioScene(targetCtx, {
            clipX: targetX,
            clipY: rowY,
            clipW: targetW,
            clipH: rowH,
            sceneX: targetX + targetW * benchOffsetPct,
            sceneY: rowY,
            sceneW: benchW,
            sceneH: rowH,
            scaleFactor,
            cameraZoom: 1,
            panXPct: 0,
            panYPct: 0,
            showLaptop: true,
            hostScaleOverride: 0.94,
            deskYRatio: 0.84,
            backdropCrop: getWideSeatCrop(hostCount, entry.seat),
          });
          if (rowIdx > 0) {
            targetCtx.fillStyle = "#111014";
            targetCtx.fillRect(
              targetX,
              rowY - Math.max(1.5, 2 * scaleFactor),
              targetW,
              Math.max(3, 4 * scaleFactor),
            );
          }
        });
      } else {
        // 2-host Vertical Split: two independent static clipped panes with full desk/mics, zero panning, crisp full-height seam
        const cols = visibleEntries.length;
        const colW = targetW / Math.max(1, cols);
        visibleEntries.forEach((entry, idx) => {
          const cellX = targetX + idx * colW;
          const lookBias = entry.seat === "left" ? 1 : entry.seat === "right" ? -1 : 0;
          const sample = speechSampleByHostId.get(entry.host.id)!;
          renderKuromateCell(targetCtx, {
            host: entry.host,
            hostIndex: entry.index,
            displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
            studioStyle,
            seat: entry.seat,
            crop: getFocusSeatCrop(entry.seat),
            cellX,
            cellY: targetY,
            cellW: colW,
            cellH: targetH,
            isSpeaking: isSpeaking && entry.isOwner,
            isReacting: entry.isReacting,
            audioEnergy: entry.isOwner ? audioEnergy : 0,
            scaleMultiplier: (hasVisualCard ? 1.28 : 1.44) * scaleFactor,
            lookBias,
            speechSample: sample,
            steppedSec,
            drawNameplate: false,
            showDeskProps: true,
            showLaptop: false,
          });
        });
        for (let i = 1; i < cols; i += 1) {
          const seamX = targetX + i * colW;
          const seamW = Math.max(3, 4 * scaleFactor);
          targetCtx.fillStyle = "#111014";
          targetCtx.fillRect(seamX - seamW / 2, targetY, seamW, targetH);
          targetCtx.fillStyle = "rgba(255, 255, 255, 0.12)";
          targetCtx.fillRect(seamX + seamW / 2, targetY, Math.max(0.8, scaleFactor), targetH);
        }
      }
    } else {
      // Body-centered Host Focus zoomed smoothly over the continuous studio scene (co-host partially visible, zero chest nameplate)
      const solo = visibleEntries[0] ?? {
        host: activeHost,
        index: 0,
        seat: shotDecision.speakerStudioSeat,
        isOwner: true,
        isReacting: false,
      };
      const soloKey = resolveKuromateVisualIdentityKey(solo.host, solo.index);
      const focus = computeHostFocusTransform(soloKey, hostCount, -4.2);
      renderContinuousStudioScene(targetCtx, {
        clipX: targetX,
        clipY: targetY,
        clipW: targetW,
        clipH: targetH,
        sceneX: targetX,
        sceneY: targetY,
        sceneW: targetW,
        sceneH: targetH,
        scaleFactor,
        cameraZoom: focus.zoom,
        panXPct: focus.panXPct,
        panYPct: focus.panYPct,
        showLaptop: true,
      });
    }
  };

  if (usePixelStageBuffer) {
    const namesKey = `${studioStyle.displayNames?.maya ?? ""}|${studioStyle.displayNames?.leo ?? ""}|${studioStyle.displayNames?.sam ?? ""}`;
    const stageKey = `${episode.id}|${activeSegmentIndex}|${shotDecision.shotType}|${studioStyle.backdrop}|${studioStyle.castStyle}|${namesKey}|${sampleKeys.join(",")}`;
    if (pixelStageBuffer.lastStageKey !== stageKey) {
      const bufW = Math.max(72, pixelStageBuffer.width);
      const bufH = Math.max(96, pixelStageBuffer.height);
      const bufScale = bufW / width;
      pixelStageBuffer.ctx.fillStyle = "#140F0C";
      pixelStageBuffer.ctx.fillRect(0, 0, bufW, bufH);
      renderStageCells(pixelStageBuffer.ctx, 0, 0, bufW, bufH, bufScale);
      if (pixelStageBuffer.ctx.getImageData && pixelStageBuffer.ctx.putImageData) {
        const imgData = pixelStageBuffer.ctx.getImageData(0, 0, bufW, bufH);
        snapCrispCelPixelBuffer(imgData.data, bufW, bufH);
        pixelStageBuffer.ctx.putImageData(imgData, 0, 0);
      }
      pixelStageBuffer.lastStageKey = stageKey;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage!(pixelStageBuffer.canvas, 0, stageTop, width, stageHeight);
    ctx.restore();
  } else {
    renderStageCells(ctx, 0, stageTop, width, stageHeight, 1);
  }

  // Static SVG-first Visual Diagram HUD overlay when segment carries a visualCue
  if (activeSegment && activeSegment.visualCue.type !== "none") {
    renderVisualCueHud(
      ctx,
      activeSegment.visualCue,
      studioStyle.artStyle,
      captionProgress,
      studioStyle.castStyle,
    );
  }

  // Top broadcast header (`y = 0..64`)
  const topScrim = ctx.createLinearGradient(0, 0, 0, stageTop);
  topScrim.addColorStop(0, "#120D0A");
  topScrim.addColorStop(1, "rgba(18, 13, 10, 0.92)");
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, stageTop);
  ctx.fillStyle = "rgba(245, 231, 208, 0.14)";
  ctx.fillRect(0, stageTop - 1, width, 1);

  ctx.beginPath();
  ctx.arc(24, 32, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#E0783F";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(36, 32, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = "#FAF7F2";
  ctx.fill();

  ctx.fillStyle = "#FAF7F2";
  ctx.font = "700 15px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const headerTitle = wrapCanvasText(ctx, episode.title, width - 165, 1)[0] ?? episode.title;
  ctx.fillText(headerTitle, 49, 32);

  const turnStamp = `${String(activeSegmentIndex + 1).padStart(2, "0")}/${String(
    episode.segments.length,
  ).padStart(2, "0")}`;
  ctx.fillStyle = "#FAF7F2";
  ctx.font = "600 12.5px monospace";
  ctx.textAlign = "right";
  ctx.fillText(turnStamp, width - 22, 32);

  // Caption Safe Zone + Lower Broadcast Footer (`y = 738..960`, leaving 840..960 free of controls/captions)
  ctx.fillStyle = "#16110E";
  ctx.fillRect(0, stageBottom, width, height - stageBottom);
  ctx.fillStyle = "rgba(245, 231, 208, 0.14)";
  ctx.fillRect(0, stageBottom, width, 1);

  let cue: SubtitleCue | null = null;
  if (manifest && frame) {
    cue = resolveCompiledSubtitleCue(manifest, frame);
  } else if (activeSegment) {
    const fallbackCues = buildSubtitleCues(activeSegment.text, 3000);
    cue = resolveActiveSubtitleCue(fallbackCues, clampedMs % 3000);
  }

  const cueLines = cue?.lines?.slice(0, 2) ?? (activeSegment ? [activeSegment.text] : []);
  if (cueLines.length > 0) {
    const boxY = CAPTION_SAFE_ZONE.top;
    const boxH = CAPTION_SAFE_ZONE.maxBottom - boxY;
    drawRoundedRect(ctx, 20, boxY, width - 40, boxH, 16);
    ctx.fillStyle = "rgba(12, 10, 9, 0.90)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = "#FAF7F2";
    ctx.font = "700 20px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textMaxW = width - 76;
    if (cueLines.length === 1) {
      const single = wrapCanvasText(ctx, cueLines[0], textMaxW, 1)[0] ?? cueLines[0];
      ctx.fillText(single, width / 2, boxY + boxH / 2);
    } else {
      ctx.fillText(
        wrapCanvasText(ctx, cueLines[0], textMaxW, 1)[0] ?? cueLines[0],
        width / 2,
        boxY + boxH * 0.34,
      );
      ctx.fillText(
        wrapCanvasText(ctx, cueLines[1], textMaxW, 1)[0] ?? cueLines[1],
        width / 2,
        boxY + boxH * 0.68,
      );
    }
  }

  // Non-interactive broadcast footer inside native-control reserve (`y = 840..960`)
  const barX = 24;
  const barY = FOOTER_REGION.top + 18;
  const barW = width - 48;
  const progress = totalDurationMs > 0 ? Math.max(0, Math.min(1, clampedMs / totalDurationMs)) : 0;

  drawRoundedRect(ctx, barX, barY, barW, 3, 1.5);
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fill();
  if (progress > 0) {
    drawRoundedRect(ctx, barX, barY, Math.max(4, barW * progress), 3, 1.5);
    ctx.fillStyle = "#E0783F";
    ctx.fill();
  }

  ctx.fillStyle = "#D6C8B4";
  ctx.font = "600 11.5px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`${formatClock(clampedMs)} / ${formatClock(totalDurationMs)}`, barX, barY + 10);

  ctx.textAlign = "right";
  ctx.fillStyle = "#FF9E75";
  ctx.font = "700 11.5px sans-serif";
  ctx.fillText("Kuro", barX + barW, barY + 10);

  return {
    shotType: shotDecision.shotType,
    layout,
  };
}
