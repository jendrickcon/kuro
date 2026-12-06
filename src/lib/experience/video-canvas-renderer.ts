import type { Episode, Host, VisualCue } from "@contracts/episode.schema";
import {
  computeClaymationJitter,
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
  DEFAULT_STUDIO_STYLE_CONFIG,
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

function resolveHostPalette(host: Host, index: number): HostPalette {
  if ((KUROMATE_IDENTITY_PROFILE_IDS as readonly string[]).includes(host.voiceId)) {
    return HOST_PALETTE_BY_IDENTITY[host.voiceId as KuromateIdentityProfileId];
  }
  const fallback = KUROMATE_IDENTITY_PROFILE_IDS[index % KUROMATE_IDENTITY_PROFILE_IDS.length];
  return HOST_PALETTE_BY_IDENTITY[fallback];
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
  crop: StudioRoomCrop,
  cellX: number,
  cellY: number,
  cellW: number,
  cellH: number,
): void {
  const palette = STUDIO_BACKDROP_PALETTES[backdrop];
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isPixelNoir = artStyle === "pixel-art" && backdrop === "noir-lounge";
  const isClay = artStyle === "claymation";

  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

  // Base gradient wall matching StudioPanoramicRoom (lifted mid-slate in Noir + Pixel Art for silhouette contrast)
  const wallGrad = ctx.createLinearGradient(cellX, cellY, cellX, cellY + cellH);
  wallGrad.addColorStop(0, isPixelNoir ? "#242D42" : palette.wallTop);
  wallGrad.addColorStop(1, isPixelNoir ? "#313C57" : palette.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(cellX, cellY, cellW, cellH);

  // Map 600x180 room coordinates cleanly using preserveAspectRatio="xMidYMid slice"
  const scale = Math.max(cellW / crop.width, cellH / crop.height);
  const drawOriginX = cellX + (cellW - crop.width * scale) / 2 - crop.x * scale;
  const drawOriginY = cellY + (cellH - crop.height * scale) / 2 - crop.y * scale;
  const toX = (rx: number) => drawOriginX + rx * scale;
  const toY = (ry: number) => drawOriginY + ry * scale;
  const toW = (rw: number) => rw * scale;

  // Dual warm keylights matching StudioPanoramicRoom (#center-glow & #seat-key)
  const centerGlow = ctx.createRadialGradient(toX(300), toY(62), 4, toX(300), toY(62), toW(280));
  centerGlow.addColorStop(0, palette.keyWash);
  centerGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(cellX, cellY, cellW, cellH);

  const keyLightX = crop.keyLightSide === "left" ? 130 : crop.keyLightSide === "right" ? 470 : 300;
  const seatKey = ctx.createRadialGradient(toX(keyLightX), toY(40), 4, toX(keyLightX), toY(40), toW(230));
  seatKey.addColorStop(0, palette.keyWash);
  seatKey.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = seatKey;
  ctx.fillRect(cellX, cellY, cellW, cellH);

  // Horizon wainscot line + shaded lower dado
  const horizonY = toY(STUDIO_ROOM_HORIZON_Y);
  const deskY = cellY + cellH * (STUDIO_ROOM_DESK_Y / 180);
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = Math.max(1, scale * 1.2);
  ctx.beginPath();
  ctx.moveTo(cellX, horizonY);
  ctx.lineTo(cellX + cellW, horizonY);
  ctx.stroke();

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(cellX, horizonY, cellW, Math.max(0, deskY - horizonY));

  if (backdrop === "classic-studio") {
    // Acoustic slats
    for (const sx of STUDIO_CLASSIC_SLAT_XS) {
      drawRoundedRect(ctx, toX(sx), toY(24), toW(8), toW(86), toW(2));
      ctx.fillStyle = "#29211D";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = Math.max(0.7, scale * 0.7);
      ctx.stroke();
    }

    // Studio wall clock ring + orange hour/angle hands + minute hand
    ctx.beginPath();
    ctx.arc(toX(152), toY(50), toW(15), 0, Math.PI * 2);
    ctx.fillStyle = "#211A16";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,224,185,0.32)";
    ctx.lineWidth = Math.max(1.2, scale * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(152), toY(41));
    ctx.lineTo(toX(152), toY(50));
    ctx.lineTo(toX(158), toY(53));
    ctx.strokeStyle = "#FF7A4D";
    ctx.lineWidth = Math.max(1.4, scale * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(152), toY(50));
    ctx.lineTo(toX(152), toY(39));
    ctx.strokeStyle = "rgba(255,224,185,0.75)";
    ctx.lineWidth = Math.max(1, scale * 1.1);
    ctx.stroke();

    // Left practical sconce & warm glow
    drawRoundedRect(ctx, toX(108), toY(92), toW(24), toW(30), toW(4));
    ctx.fillStyle = "#28201B";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toX(120), toY(84), toW(6), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,198,138,0.36)";
    ctx.fill();

    // Center wide studio glass window + cyan monitor glow + orange pendant lamp
    drawRoundedRect(ctx, toX(222), toY(26), toW(156), toW(74), toW(6));
    ctx.fillStyle = "#121722";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = Math.max(1.2, scale * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(300), toY(26));
    ctx.lineTo(toX(300), toY(100));
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.stroke();

    drawRoundedRect(ctx, toX(272), toY(72), toW(56), toW(22), toW(3));
    ctx.fillStyle = "rgba(56,232,255,0.20)";
    ctx.fill();
    ctx.strokeStyle = "rgba(56,232,255,0.40)";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(300), toY(0));
    ctx.lineTo(toX(300), toY(20));
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX(286), toY(20));
    ctx.lineTo(toX(314), toY(20));
    ctx.lineTo(toX(308), toY(28));
    ctx.lineTo(toX(292), toY(28));
    ctx.closePath();
    ctx.fillStyle = "#FF7A4D";
    ctx.fill();

    // Right bookshelf + 3 colored books (#2B3D5B, #B45309, #0F766E) + potted plant
    drawRoundedRect(ctx, toX(406), toY(42), toW(64), toW(5), toW(2));
    ctx.fillStyle = "#3B2E26";
    ctx.fill();
    const books = [
      { x: 412, y: 24, w: 12, h: 18, color: "#2B3D5B" },
      { x: 427, y: 27, w: 14, h: 15, color: "#B45309" },
      { x: 444, y: 25, w: 16, h: 17, color: "#0F766E" },
    ];
    for (const b of books) {
      drawRoundedRect(ctx, toX(b.x), toY(b.y), toW(b.w), toW(b.h), toW(1.5));
      ctx.fillStyle = b.color;
      ctx.fill();
    }

    drawRoundedRect(ctx, toX(498), toY(96), toW(18), toW(26), toW(3));
    ctx.fillStyle = "#46352C";
    ctx.fill();
    ctx.fillStyle = "#2D6A4F";
    ctx.beginPath();
    ctx.moveTo(toX(507), toY(96));
    ctx.lineTo(toX(490), toY(68));
    ctx.lineTo(toX(507), toY(88));
    ctx.lineTo(toX(525), toY(64));
    ctx.closePath();
    ctx.fill();
  } else if (backdrop === "classroom") {
    // Left pinboard & sticky notes
    drawRoundedRect(ctx, toX(24), toY(28), toW(96), toW(62), toW(4));
    ctx.fillStyle = "#24332C";
    ctx.fill();
    ctx.strokeStyle = "rgba(187,247,208,0.22)";
    ctx.stroke();
    ctx.fillStyle = "rgba(253, 230, 138, 0.65)";
    ctx.fillRect(toX(34), toY(38), toW(24), toW(18));
    ctx.fillStyle = "rgba(147, 197, 253, 0.55)";
    ctx.fillRect(toX(64), toY(40), toW(28), toW(14));
    ctx.fillStyle = "rgba(252, 165, 165, 0.50)";
    ctx.fillRect(toX(36), toY(62), toW(32), toW(18));

    // Continuous slate chalkboard + teaching wave curve
    drawRoundedRect(ctx, toX(166), toY(22), toW(268), toW(86), toW(4));
    ctx.fillStyle = "#17342A";
    ctx.fill();
    ctx.strokeStyle = "#5C4433";
    ctx.lineWidth = Math.max(2, scale * 3.8);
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
    ctx.strokeStyle = "rgba(236, 253, 245, 0.45)";
    ctx.lineWidth = Math.max(1.5, scale * 2.2);
    ctx.stroke();

    // Right mullioned study window + globe
    drawRoundedRect(ctx, toX(454), toY(24), toW(92), toW(72), toW(4));
    ctx.fillStyle = "#182C32";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = Math.max(1.1, scale * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(500), toY(24));
    ctx.lineTo(toX(500), toY(96));
    ctx.moveTo(toX(454), toY(60));
    ctx.lineTo(toX(546), toY(60));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toX(468), toY(112), toW(11), 0, Math.PI * 2);
    ctx.fillStyle = "#1D4ED8";
    ctx.fill();
    ctx.strokeStyle = "#93C5FD";
    ctx.stroke();
  } else if (backdrop === "forest") {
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
    ctx.fillStyle = "#112A24";
    ctx.fill();

    // Pines
    const pines = [
      { cx: 48, topY: 48, halfW: 26, color: "#183D33" },
      { cx: 94, topY: 64, halfW: 26, color: "#215245" },
      { cx: 144, topY: 82, halfW: 18, color: "#183D33" },
      { cx: 432, topY: 76, halfW: 20, color: "#1D4B3F" },
      { cx: 574, topY: 58, halfW: 24, color: "#183D33" },
    ];
    for (const p of pines) {
      ctx.beginPath();
      ctx.moveTo(toX(p.cx), toY(p.topY));
      ctx.lineTo(toX(p.cx + p.halfW), toY(146));
      ctx.lineTo(toX(p.cx - p.halfW), toY(146));
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
    }

    // Center hanging lantern + right cabin silhouette
    ctx.beginPath();
    ctx.moveTo(toX(300), toY(0));
    ctx.lineTo(toX(300), toY(34));
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.stroke();
    drawRoundedRect(ctx, toX(291), toY(34), toW(18), toW(22), toW(4));
    ctx.fillStyle = "rgba(253, 224, 142, 0.80)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(toX(466), toY(146));
    ctx.lineTo(toX(526), toY(52));
    ctx.lineTo(toX(590), toY(64));
    ctx.lineTo(toX(590), toY(146));
    ctx.closePath();
    ctx.fillStyle = "#231F1D";
    ctx.fill();
    drawRoundedRect(ctx, toX(514), toY(88), toW(28), toW(24), toW(2));
    ctx.fillStyle = "rgba(251, 191, 36, 0.58)";
    ctx.fill();
  } else if (backdrop === "noir-lounge") {
    // Venetian blind warm/silver light rays (Noir + Pixel lifts rays so dark cel ink pops cleanly)
    ctx.fillStyle = isPixelNoir ? "rgba(226, 232, 240, 0.24)" : "rgba(253, 224, 178, 0.08)";
    ctx.beginPath();
    ctx.moveTo(toX(18), toY(16));
    ctx.lineTo(toX(148), toY(16));
    ctx.lineTo(toX(178), toY(136));
    ctx.lineTo(toX(48), toY(136));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isPixelNoir ? "#1E293B" : "#090B10";
    ctx.lineWidth = Math.max(2, scale * 4);
    for (let b = 0; b < 4; b += 1) {
      ctx.beginPath();
      ctx.moveTo(toX(20 + b * 6), toY(30 + b * 18));
      ctx.lineTo(toX(152 + b * 6), toY(30 + b * 18));
      ctx.stroke();
    }

    // Central arch alcove + brass lamp
    ctx.beginPath();
    ctx.arc(toX(300), toY(74), toW(52), Math.PI, 0);
    ctx.lineTo(toX(352), toY(148));
    ctx.lineTo(toX(248), toY(148));
    ctx.closePath();
    ctx.fillStyle = isPixelNoir ? "#384563" : "#191D2A";
    ctx.fill();
    ctx.strokeStyle = isPixelNoir ? "rgba(245, 190, 88, 0.56)" : "rgba(245, 190, 88, 0.30)";
    ctx.lineWidth = Math.max(1.2, scale * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(300), toY(48), toW(11), 0, Math.PI * 2);
    ctx.fillStyle = isPixelNoir ? "rgba(245, 190, 88, 0.92)" : "rgba(245, 190, 88, 0.72)";
    ctx.fill();

    // Right city skyline window
    drawRoundedRect(ctx, toX(424), toY(26), toW(132), toW(78), toW(4));
    ctx.fillStyle = isPixelNoir ? "#2B3854" : "#0B101C";
    ctx.fill();
    ctx.strokeStyle = isPixelNoir ? "rgba(226,232,240,0.42)" : "rgba(255,255,255,0.16)";
    ctx.stroke();
    ctx.fillStyle = isPixelNoir ? "#3D4E70" : "#1E293B";
    ctx.fillRect(toX(444), toY(62), toW(16), toW(42));
    ctx.fillRect(toX(494), toY(56), toW(18), toW(48));
    ctx.fillStyle = isPixelNoir ? "#4E628A" : "#273248";
    ctx.fillRect(toX(466), toY(48), toW(22), toW(56));
    ctx.fillRect(toX(518), toY(42), toW(20), toW(62));
    ctx.fillStyle = "#F5BE58";
    ctx.fillRect(toX(452), toY(72), toW(3.5), toW(3.5));
    ctx.fillRect(toX(472), toY(64), toW(3.5), toW(3.5));
    ctx.fillStyle = "#38E8FF";
    ctx.fillRect(toX(524), toY(54), toW(3.5), toW(3.5));
  } else {
    // OBSERVATORY: stars + left chart board + dome ringed planet + right telescope
    for (const [sx, sy, col] of [
      [54, 30, "#E0F2FE"],
      [118, 22, "#BAE6FD"],
      [178, 42, "#FDE68A"],
      [426, 26, "#BAE6FD"],
      [496, 44, "#FDE68A"],
      [556, 24, "#E0F2FE"],
    ] as const) {
      ctx.beginPath();
      ctx.arc(toX(sx), toY(sy), Math.max(1.2, scale * 1.4), 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }

    drawRoundedRect(ctx, toX(78), toY(48), toW(84), toW(54), toW(4));
    ctx.fillStyle = "#101B33";
    ctx.fill();
    ctx.strokeStyle = "rgba(56,232,255,0.28)";
    ctx.stroke();

    // Central dome window + ringed planet
    ctx.beginPath();
    ctx.arc(toX(300), toY(78), toW(64), 0, Math.PI * 2);
    ctx.fillStyle = "#091022";
    ctx.fill();
    ctx.strokeStyle = "rgba(125,211,252,0.30)";
    ctx.lineWidth = Math.max(1.4, scale * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(300), toY(68), toW(15), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56, 189, 248, 0.38)";
    ctx.fill();

    if (ctx.ellipse) {
      ctx.beginPath();
      ctx.ellipse(toX(300), toY(68), toW(28), toW(7), -0.24, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(253,230,138,0.62)";
      ctx.lineWidth = Math.max(1.2, scale * 1.8);
      ctx.stroke();
    }

    // Right telescope silhouette
    ctx.beginPath();
    ctx.moveTo(toX(472), toY(146));
    ctx.lineTo(toX(496), toY(92));
    ctx.lineTo(toX(512), toY(146));
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = Math.max(1.8, scale * 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(454), toY(74));
    ctx.lineTo(toX(538), toY(96));
    ctx.lineTo(toX(532), toY(108));
    ctx.lineTo(toX(448), toY(86));
    ctx.closePath();
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    ctx.strokeStyle = "rgba(125,211,252,0.32)";
    ctx.stroke();
  }

  // Continuous desk floor & rail matching StudioPanoramicRoom
  ctx.fillStyle = isPixelNoir ? "#20293D" : palette.deskFill;
  ctx.fillRect(cellX, deskY, cellW, cellY + cellH - deskY);
  ctx.fillStyle = palette.deskRail;
  ctx.fillRect(cellX, deskY, cellW, Math.max(2, 3 * (cellW / 540)));

  // Art-style architectural texture pass
  if (isRisograph) {
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(0.8, cellW / 540);
    ctx.beginPath();
    ctx.moveTo(cellX, horizonY + 1.5);
    ctx.lineTo(cellX + cellW, horizonY + 1.5);
    ctx.stroke();
    // Risograph 45-deg halftone corner stipple hints
    ctx.fillStyle = "#38BDF8";
    ctx.globalAlpha = 0.14;
    const dotStep = Math.max(8, cellW * 0.04);
    for (let dy = cellY + dotStep; dy < horizonY; dy += dotStep * 2.2) {
      for (let dx = cellX + dotStep; dx < cellX + cellW * 0.24; dx += dotStep * 2) {
        ctx.fillRect(dx, dy, 1.5, 1.5);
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
  castStyle: StudioCastStyle,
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
  const strokeCol = artStyle === "pixel-art" ? "#111014" : "#f8fafc";
  const lineW = Math.max(1.2, (artStyle === "pixel-art" ? 2.2 : 1.5) * scaleMultiplier);

  if (castStyle === "cat") {
    ctx.fillStyle = palette.body;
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

      // Inner pink cat ear triangle
      ctx.beginPath();
      ctx.moveTo(headX + dir * headW * 0.31, headY - headH * 0.35);
      ctx.lineTo(headX + dir * headW * 0.40 + earBounceDeg * 0.12 * dir, headY - headH * 0.60);
      ctx.lineTo(headX + dir * headW * 0.17, headY - headH * 0.45);
      ctx.closePath();
      ctx.fillStyle = "#FDA4AF";
      ctx.fill();
      ctx.fillStyle = palette.body;
    }
    // Studio headphone cups on cat cast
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
  } else if (castStyle === "dog") {
    ctx.fillStyle = palette.bodyShade;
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
    // Headphone band
    ctx.beginPath();
    ctx.arc(headX, headY - headH * 0.04, headW * 0.54, Math.PI * 1.12, Math.PI * 1.88);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = Math.max(2, 3 * scaleMultiplier);
    ctx.stroke();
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
): void {
  const feats = CHARACTER_FEATURES_BY_KEY[identityKey];
  ctx.save();
  ctx.fillStyle = feats.hair;
  ctx.strokeStyle = artStyle === "pixel-art" ? "#111014" : "rgba(248, 250, 252, 0.42)";
  ctx.lineWidth = Math.max(1, (artStyle === "pixel-art" ? 1.8 : 1.1) * scaleMultiplier);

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
): void {
  const s = scaleMultiplier;
  const ink = "#111014";
  const strokeW = Math.max(1.5, (artStyle === "pixel-art" ? 2.1 : 1.7) * s);

  ctx.save();
  if (viseme === "closed-m") {
    ctx.beginPath();
    ctx.moveTo(mouthX - 7 * s, mouthY);
    ctx.quadraticCurveTo?.(mouthX, mouthY + 1.4 * s, mouthX + 7 * s, mouthY);
    ctx.strokeStyle = ink;
    ctx.lineWidth = strokeW;
    ctx.stroke();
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
    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(mouthX - w * 0.34, mouthY - h * 0.35, w * 0.68, Math.max(1.5, h * 0.32));
  } else if (viseme === "grin-laugh") {
    const w = (19 + energy * 3) * s;
    const h = (9.5 + energy * 2.5) * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h * 0.45, w, h, h * 0.45);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(mouthX - w * 0.36, mouthY - h * 0.36, w * 0.72, Math.max(1.8, h * 0.28));
    ctx.fillStyle = "#FB7185";
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + h * 0.22, w * 0.22, 0, Math.PI);
    ctx.fill();
  } else if (viseme === "open-ah") {
    const w = (11.5 + energy * 3.5) * s;
    const h = (7.2 + energy * 4.5) * s;
    drawRoundedRect(ctx, mouthX - w / 2, mouthY - h / 2, w, h, w * 0.42);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.fillStyle = "#F472B6";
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
    drawBackdrop?: boolean;
    drawNameplate?: boolean;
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
    drawBackdrop = true,
    drawNameplate = true,
  } = params;

  if (drawBackdrop) {
    renderRoomCellBackdrop(
      ctx,
      studioStyle.backdrop,
      studioStyle.artStyle,
      crop,
      cellX,
      cellY,
      cellW,
      cellH,
    );
  }

  const identityKey = resolveKuromateVisualIdentityKey(host, hostIndex);
  const charFeatures = CHARACTER_FEATURES_BY_KEY[identityKey];
  const palette = resolveHostPalette(host, hostIndex);
  const clampedEnergy = Math.max(0, Math.min(1, audioEnergy));
  const artStyle = studioStyle.artStyle;
  const isPixel = artStyle === "pixel-art";
  const isClay = artStyle === "claymation";
  const isRiso = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";

  const clayJitter = isClay ? computeClaymationJitter(steppedSec, hostIndex) : { dx: 0, dy: 0, rotDeg: 0 };
  const deskY = cellY + cellH * (STUDIO_ROOM_DESK_Y / 180);
  const anchorX = cellX + cellW * (crop.hostAnchorXPercent / 100) + clayJitter.dx * scaleMultiplier;
  const vocalLift = (isSpeaking ? 2.5 + clampedEnergy * 4.5 : isReacting ? 1.5 : 0) - speechSample.headBobY * 0.55 - clayJitter.dy * scaleMultiplier;

  const headW = Math.round(74 * scaleMultiplier);
  const headH = Math.round(64 * scaleMultiplier);
  const torsoW = Math.round(62 * scaleMultiplier);
  const torsoH = Math.round(45 * scaleMultiplier);
  const lowerH = Math.round(12 * scaleMultiplier);
  const lowerBottomY = deskY + 1 - vocalLift;
  const torsoBottomY = lowerBottomY - lowerH + 2;
  const torsoTopY = torsoBottomY - torsoH;
  const headCenterY = torsoTopY - headH * 0.44;

  const crispInk = isPixel ? "#111014" : isRiso ? "#18181B" : isClay ? "#1E293B" : isSpeaking ? "#ffffff" : "#f8fafc";
  const outlineWidth = Math.max(1.4, (isPixel ? 2.4 : isClay ? 1.6 : 1.9) * scaleMultiplier);

  // Clip speaking halo cleanly to cell bounds
  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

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
  if (isRiso || isPaper || isPixel || isClay) {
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

  // Outfit collar & identity crest pin
  drawRoundedRect(
    ctx,
    anchorX - torsoW * 0.27,
    torsoTopY + 5 * scaleMultiplier,
    torsoW * 0.54,
    Math.max(3, 4 * scaleMultiplier),
    2 * scaleMultiplier,
  );
  ctx.fillStyle = studioStyle.castStyle === "noir" ? "#334155" : "rgba(255, 255, 255, 0.78)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(anchorX, torsoTopY + 16 * scaleMultiplier, 4.5 * scaleMultiplier, 0, Math.PI * 2);
  ctx.fillStyle = charFeatures.outfitAccent;
  ctx.fill();

  // Cast accessory behind/around head (except scholar glasses which draw over eyes)
  if (studioStyle.castStyle !== "scholar") {
    renderCastAccessories(
      ctx,
      studioStyle.castStyle,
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

  // Head silhouette (warm skin or Noir monochrome tint, two-tone cel or clay matte)
  const headLeft = anchorX - headW / 2;
  const headTop = headCenterY - headH / 2;
  if (isRiso || isPaper || isPixel || isClay) {
    ctx.fillStyle = charFeatures.skin;
  } else {
    const headGrad = ctx.createLinearGradient(headLeft, headTop, headLeft + headW, headTop + headH);
    headGrad.addColorStop(0, charFeatures.skin);
    headGrad.addColorStop(1, charFeatures.skinShadow);
    ctx.fillStyle = headGrad;
  }
  drawRoundedRect(ctx, headLeft, headTop, headW, headH, headW * 0.42);
  ctx.fill();
  ctx.strokeStyle = crispInk;
  ctx.lineWidth = outlineWidth;
  ctx.stroke();

  // Paper / Editorial rim highlight (never glossy in Claymation or Risograph)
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

  // Host distinct hair silhouette (covered by fedora when castStyle === "noir")
  if (studioStyle.castStyle !== "noir") {
    renderHostHairCrown(ctx, identityKey, artStyle, anchorX, headCenterY, headW, headH, scaleMultiplier);
  } else {
    // Dramatic noir half-shadow overlay
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#0F172A";
    drawRoundedRect(ctx, anchorX, headTop + 2, headW * 0.48, headH - 4, headW * 0.25);
    ctx.fill();
    ctx.restore();
  }

  // Cheek warmth / cat whiskers
  if (studioStyle.castStyle === "cat") {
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
  } else if (studioStyle.castStyle === "dog") {
    drawRoundedRect(ctx, anchorX - headW * 0.16, headCenterY + headH * 0.04, headW * 0.32, headH * 0.24, headW * 0.14);
    ctx.fillStyle = "#FFF7ED";
    ctx.fill();
  }

  // Natural deterministic blink cycle + eyebrow expressions + look-direction iris shift
  const blinkPhase = (steppedSec + hostIndex * 1.7) % 4.3;
  const isBlinking = blinkPhase > 4.14 && speechSample.viseme !== "grin-laugh";
  const isSquint = speechSample.viseme === "grin-laugh";
  const eyeGap = headW * 0.18;
  const eyeY = headCenterY - headH * 0.06;
  const eyeXShift = lookBias * headW * 0.055;

  // Eyebrows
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

  // Eyes
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#0f172a";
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
      // Subtle eye catchlight (skip in low-res pixel buffer so eyes stay crisp black like live SVG)
      if (!isPixel) {
        ctx.beginPath();
        ctx.arc(ex - 1 * scaleMultiplier, eyeY - 1.3 * scaleMultiplier, Math.max(1, 1.3 * scaleMultiplier), 0, Math.PI * 2);
        ctx.fillStyle = "#FFFDF9";
        ctx.fill();
        ctx.fillStyle = "#0f172a";
      }
    }
  }

  // Scholar glasses drawn cleanly over eyes
  if (studioStyle.castStyle === "scholar") {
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

  // 6 true phoneme viseme shapes synced to caption & PCM energy
  const mouthY = headCenterY + headH * 0.18;
  renderHostVisemeMouth(ctx, speechSample.viseme, artStyle, anchorX, mouthY, scaleMultiplier, speechSample.energy);

  // Broadcast Microphone Boom mounted on host's desk edge
  renderBroadcastMicrophone(ctx, seat, anchorX, deskY, headW, scaleMultiplier, isSpeaking, palette);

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

function renderProcessDiagramHud(
  ctx: Canvas2DContextLike,
  model: ProcessVisualModel,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const steps = model.steps.slice(0, 4);
  if (steps.length <= 3) {
    const gap = 14;
    const nodeW = (w - gap * (steps.length - 1)) / Math.max(1, steps.length);
    steps.forEach((step, idx) => {
      const nx = x + idx * (nodeW + gap);
      drawRoundedRect(ctx, nx, y, nodeW, h, 10);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fill();
      ctx.strokeStyle = "rgba(245,231,208,0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();

      renderVisualSymbolToCanvas(
        ctx as unknown as CanvasPathRenderContext,
        step.symbol,
        nx + nodeW / 2 - 10,
        y + 10,
        20,
        "#38E8FF",
      );

      ctx.fillStyle = "#FAF7F2";
      ctx.font = "700 12.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`${step.order}. ${step.label}`, nx + nodeW / 2, y + 38, nodeW - 12);

      if (step.detail) {
        ctx.fillStyle = "#D6C8B4";
        ctx.font = "500 10.5px sans-serif";
        ctx.fillText(step.detail, nx + nodeW / 2, y + 58, nodeW - 12);
      }

      if (idx < steps.length - 1) {
        const ax = nx + nodeW + 3;
        const ay = y + h / 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay - 5);
        ctx.lineTo(ax + 7, ay);
        ctx.lineTo(ax, ay + 5);
        ctx.strokeStyle = "#FF7A4D";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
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
      drawRoundedRect(ctx, nx, ny, cellW, cellH, 9);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fill();
      ctx.strokeStyle = "rgba(245,231,208,0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();

      renderVisualSymbolToCanvas(
        ctx as unknown as CanvasPathRenderContext,
        step.symbol,
        nx + 10,
        ny + cellH / 2 - 10,
        20,
        "#FF7A4D",
      );

      ctx.fillStyle = "#FAF7F2";
      ctx.font = "700 12px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${step.order}. ${step.label}`, nx + 36, ny + 8, cellW - 44);
      if (step.detail) {
        ctx.fillStyle = "#D6C8B4";
        ctx.font = "500 10.5px sans-serif";
        ctx.fillText(step.detail, nx + 36, ny + 25, cellW - 44);
      }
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
): void {
  const vsGap = 32;
  const colW = (w - vsGap) / 2;
  const sides = [
    { x, side: model.left, color: "#FF7A4D", pct: 0.62 },
    { x: x + colW + vsGap, side: model.right, color: "#38E8FF", pct: 0.78 },
  ];

  for (const entry of sides) {
    drawRoundedRect(ctx, entry.x, y, colW, h, 10);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = entry.color;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    renderVisualSymbolToCanvas(
      ctx as unknown as CanvasPathRenderContext,
      entry.side.symbol,
      entry.x + 10,
      y + 10,
      18,
      entry.color,
    );

    ctx.fillStyle = "#FAF7F2";
    ctx.font = "700 12.5px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(entry.side.heading, entry.x + 34, y + 19, colW - 42);

    // Relative meter bar
    drawRoundedRect(ctx, entry.x + 10, y + 35, colW - 20, 5, 2.5);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    drawRoundedRect(ctx, entry.x + 10, y + 35, Math.round((colW - 20) * entry.pct), 5, 2.5);
    ctx.fillStyle = entry.color;
    ctx.fill();

    ctx.fillStyle = "#D6C8B4";
    ctx.font = "500 11px sans-serif";
    ctx.textBaseline = "top";
    entry.side.tokens.slice(0, 3).forEach((tok, idx) => {
      ctx.fillText(tok, entry.x + 10, y + 48 + idx * 17, colW - 20);
    });
  }

  // Central VS badge
  const midX = x + colW + vsGap / 2;
  const midY = y + h / 2;
  ctx.beginPath();
  ctx.arc(midX, midY, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#14100E";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.24)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#FAF7F2";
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
): void {
  const milestones = model.milestones.slice(0, 4);
  const trackY = y + 14;
  const startX = x + 32;
  const endX = x + w - 32;

  ctx.beginPath();
  ctx.moveTo(startX, trackY);
  ctx.lineTo(endX, trackY);
  ctx.strokeStyle = "#FF7A4D";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const cardW = (w - (milestones.length - 1) * 8) / Math.max(1, milestones.length);
  milestones.forEach((m, idx) => {
    const cx =
      milestones.length === 1
        ? (startX + endX) / 2
        : startX + (idx * (endX - startX)) / (milestones.length - 1);
    ctx.beginPath();
    ctx.arc(cx, trackY, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#14100E";
    ctx.fill();
    ctx.strokeStyle = "#FF7A4D";
    ctx.lineWidth = 2;
    ctx.stroke();

    const bx = x + idx * (cardW + 8);
    drawRoundedRect(ctx, bx, y + 28, cardW, h - 28, 9);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245,231,208,0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    renderVisualSymbolToCanvas(
      ctx as unknown as CanvasPathRenderContext,
      m.symbol,
      bx + cardW / 2 - 8,
      y + 34,
      16,
      "#38E8FF",
    );

    ctx.fillStyle = "#FF9E75";
    ctx.font = "700 10.5px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(m.marker, bx + cardW / 2, y + 54, cardW - 10);

    ctx.fillStyle = "#FAF7F2";
    ctx.font = "600 11px sans-serif";
    ctx.fillText(m.label, bx + cardW / 2, y + 70, cardW - 10);
  });
}

function renderFactDiagramHud(
  ctx: Canvas2DContextLike,
  model: FactVisualModel,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245,231,208,0.18)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const cx = x + 46;
  const cy = y + h / 2;
  const ringR = 28;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 4;
  ctx.stroke();

  const sweep = (model.gaugeRatio ?? 0.72) * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + sweep);
  ctx.strokeStyle = "#FF7A4D";
  ctx.lineWidth = 4;
  ctx.stroke();

  renderVisualSymbolToCanvas(
    ctx as unknown as CanvasPathRenderContext,
    model.symbol,
    cx - 11,
    cy - 11,
    22,
    "#FAF7F2",
  );

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FF9E75";
  ctx.font = "700 11px sans-serif";
  ctx.fillText(model.label, x + 92, y + 14, w - 106);

  ctx.fillStyle = "#FAF7F2";
  ctx.font = "800 26px sans-serif";
  ctx.fillText(model.heroValue, x + 92, y + 32, w - 106);

  ctx.fillStyle = "#D6C8B4";
  ctx.font = "500 12.5px sans-serif";
  ctx.fillText(model.supportingLine, x + 92, y + 66, w - 106);
}

function renderVisualCueHud(
  ctx: Canvas2DContextLike,
  visualCue: VisualCue,
): void {
  const model = normalizeVisualCue(visualCue);
  if (model.kind === "none") return;

  const { x: cardX, y: cardY, width: cardW } = VISUAL_HUD_BOUNDS;
  const cardH = model.kind === "fact-card" ? 142 : 168;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "rgba(24, 18, 14, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 232, 255, 0.28)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const innerX = cardX + 16;
  const innerW = cardW - 32;

  ctx.fillStyle = "#FF9E75";
  ctx.font = "700 11px sans-serif";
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
  ctx.fillText(badgeText, innerX, cardY + 12);

  if (model.kind === "fact-card") {
    renderFactDiagramHud(ctx, model, innerX, cardY + 32, innerW, cardH - 44);
  } else {
    ctx.fillStyle = "#FAF7F2";
    ctx.font = "700 15px sans-serif";
    ctx.fillText(model.title, innerX, cardY + 29, innerW);

    const bodyY = cardY + 52;
    const bodyH = cardH - 64;
    if (model.kind === "process") {
      renderProcessDiagramHud(ctx, model, innerX, bodyY, innerW, bodyH);
    } else if (model.kind === "comparison") {
      renderComparisonDiagramHud(ctx, model, innerX, bodyY, innerW, bodyH);
    } else {
      renderTimelineDiagramHud(ctx, model, innerX, bodyY, innerW, bodyH);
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
    studioStyle = DEFAULT_STUDIO_STYLE_CONFIG,
    elapsedMs,
    audioEnergy,
    width = VIDEO_WIDTH,
    height = VIDEO_HEIGHT,
    pixelStageBuffer = null,
  } = input;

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
  for (const entry of visibleEntries) {
    const speakingNow = isSpeaking && entry.isOwner;
    const hostEnergy = entry.isOwner ? audioEnergy : 0;
    const sample = computeRealAudioSpeechSample({
      captionText: activeSegment?.text ?? "",
      captionProgress,
      audioEnergy: hostEnergy,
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

  const renderStageCells = (
    targetCtx: Canvas2DContextLike,
    targetX: number,
    targetY: number,
    targetW: number,
    targetH: number,
    scaleFactor: number,
    drawNameplates: boolean,
  ) => {
    if (layout === "stacked-wide") {
      const rows = visibleEntries.length;
      const rowH = targetH / Math.max(1, rows);
      visibleEntries.forEach((entry, idx) => {
        const cellY = targetY + idx * rowH;
        const lookBias = entry.seat === "left" ? 1 : entry.seat === "right" ? -1 : 0;
        const sample = speechSampleByHostId.get(entry.host.id)!;
        renderKuromateCell(targetCtx, {
          host: entry.host,
          hostIndex: entry.index,
          displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
          studioStyle,
          seat: entry.seat,
          crop: getWideSeatCrop(hostCount, entry.seat),
          cellX: targetX,
          cellY,
          cellW: targetW,
          cellH: rowH,
          isSpeaking: isSpeaking && entry.isOwner,
          isReacting: entry.isReacting,
          audioEnergy: entry.isOwner ? audioEnergy : 0,
          scaleMultiplier: (rows === 3 ? 0.94 : 1.18) * scaleFactor,
          lookBias,
          speechSample: sample,
          steppedSec,
          drawNameplate: drawNameplates,
        });
        if (idx > 0) {
          targetCtx.fillStyle = "rgba(245, 231, 208, 0.24)";
          targetCtx.fillRect(targetX, cellY - 1, targetW, Math.max(1, 2 * scaleFactor));
        }
      });
    } else if (layout === "split-vertical") {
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
          scaleMultiplier: (hasVisualCard ? (cols === 3 ? 0.92 : 1.16) : cols === 3 ? 0.98 : 1.28) * scaleFactor,
          lookBias,
          speechSample: sample,
          steppedSec,
          drawNameplate: drawNameplates,
        });
        if (idx > 0) {
          targetCtx.fillStyle = "rgba(245, 231, 208, 0.24)";
          targetCtx.fillRect(cellX - 1, targetY, Math.max(1, 2 * scaleFactor), targetH);
        }
      });
    } else {
      const solo = visibleEntries[0] ?? {
        host: activeHost,
        index: 0,
        seat: shotDecision.speakerStudioSeat,
        isOwner: true,
        isReacting: false,
      };
      const isVisual = shotDecision.shotType === "visual-explanation";
      const sample =
        speechSampleByHostId.get(solo.host.id) ??
        computeRealAudioSpeechSample({
          captionText: activeSegment?.text ?? "",
          captionProgress,
          audioEnergy,
          emotion: speechEmotion,
          elapsedSec: steppedSec,
          isSpeaking,
          isPlaying: true,
        });
      renderKuromateCell(targetCtx, {
        host: solo.host,
        hostIndex: solo.index,
        displayName: resolveKuromateDisplayName(solo.host, studioStyle.displayNames, solo.index),
        studioStyle,
        seat: solo.seat,
        crop: isVisual ? getVisualRoomCrop() : getFocusSeatCrop(solo.seat),
        cellX: targetX,
        cellY: targetY,
        cellW: targetW,
        cellH: targetH,
        isSpeaking: isSpeaking && solo.isOwner,
        isReacting: solo.isReacting,
        audioEnergy: solo.isOwner ? audioEnergy : 0,
        scaleMultiplier: (isVisual || hasVisualCard ? 1.24 : 1.62) * scaleFactor,
        lookBias: 0,
        speechSample: sample,
        steppedSec,
        drawNameplate: drawNameplates,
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
      renderStageCells(pixelStageBuffer.ctx, 0, 0, bufW, bufH, bufScale, false);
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

    // Draw crisp high-resolution nameplates above upscaled Pixel Art stage
    if (layout === "stacked-wide") {
      const rowH = stageHeight / Math.max(1, visibleEntries.length);
      visibleEntries.forEach((entry, idx) => {
        const cellY = stageTop + idx * rowH;
        const crop = getWideSeatCrop(hostCount, entry.seat);
        renderKuromateNameplate(ctx, {
          displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
          cellX: 0,
          cellY,
          cellW: width,
          cellH: rowH,
          anchorX: width * (crop.hostAnchorXPercent / 100),
          deskY: cellY + rowH * (STUDIO_ROOM_DESK_Y / 180),
          isSpeaking: isSpeaking && entry.isOwner,
          palette: resolveHostPalette(entry.host, entry.index),
        });
      });
    } else if (layout === "split-vertical") {
      const colW = width / Math.max(1, visibleEntries.length);
      visibleEntries.forEach((entry, idx) => {
        const cellX = idx * colW;
        const crop = getFocusSeatCrop(entry.seat);
        renderKuromateNameplate(ctx, {
          displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
          cellX,
          cellY: stageTop,
          cellW: colW,
          cellH: stageHeight,
          anchorX: cellX + colW * (crop.hostAnchorXPercent / 100),
          deskY: stageTop + stageHeight * (STUDIO_ROOM_DESK_Y / 180),
          isSpeaking: isSpeaking && entry.isOwner,
          palette: resolveHostPalette(entry.host, entry.index),
        });
      });
    } else {
      const solo = visibleEntries[0] ?? {
        host: activeHost,
        index: 0,
        seat: shotDecision.speakerStudioSeat,
        isOwner: true,
        isReacting: false,
      };
      const crop = shotDecision.shotType === "visual-explanation" ? getVisualRoomCrop() : getFocusSeatCrop(solo.seat);
      renderKuromateNameplate(ctx, {
        displayName: resolveKuromateDisplayName(solo.host, studioStyle.displayNames, solo.index),
        cellX: 0,
        cellY: stageTop,
        cellW: width,
        cellH: stageHeight,
        anchorX: width * (crop.hostAnchorXPercent / 100),
        deskY: stageTop + stageHeight * (STUDIO_ROOM_DESK_Y / 180),
        isSpeaking: isSpeaking && solo.isOwner,
        palette: resolveHostPalette(solo.host, solo.index),
      });
    }
  } else {
    renderStageCells(ctx, 0, stageTop, width, stageHeight, 1, true);
  }

  // Static SVG-first Visual Diagram HUD overlay when segment carries a visualCue
  if (activeSegment && activeSegment.visualCue.type !== "none") {
    renderVisualCueHud(ctx, activeSegment.visualCue);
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
