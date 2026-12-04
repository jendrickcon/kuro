import type { Episode, Host, VisualCue } from "@contracts/episode.schema";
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

export interface RenderEpisodeVideoFrameInput {
  episode: Episode;
  manifest: CompiledEpisodePlayback | null;
  studioStyle?: StudioStyleConfig;
  elapsedMs: number;
  audioEnergy: number;
  width?: number;
  height?: number;
}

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

  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

  // Base gradient wall matching StudioPanoramicRoom
  const wallGrad = ctx.createLinearGradient(cellX, cellY, cellX, cellY + cellH);
  wallGrad.addColorStop(0, palette.wallTop);
  wallGrad.addColorStop(1, palette.wallBottom);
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
    // Venetian blind warm light rays
    ctx.fillStyle = "rgba(253, 224, 178, 0.08)";
    ctx.beginPath();
    ctx.moveTo(toX(18), toY(16));
    ctx.lineTo(toX(148), toY(16));
    ctx.lineTo(toX(178), toY(136));
    ctx.lineTo(toX(48), toY(136));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#090B10";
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
    ctx.fillStyle = "#191D2A";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 190, 88, 0.30)";
    ctx.lineWidth = Math.max(1.2, scale * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(toX(300), toY(48), toW(11), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(245, 190, 88, 0.72)";
    ctx.fill();

    // Right city skyline window
    drawRoundedRect(ctx, toX(424), toY(26), toW(132), toW(78), toW(4));
    ctx.fillStyle = "#0B101C";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.stroke();
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(toX(444), toY(62), toW(16), toW(42));
    ctx.fillRect(toX(494), toY(56), toW(18), toW(48));
    ctx.fillStyle = "#273248";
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
  ctx.fillStyle = palette.deskFill;
  ctx.fillRect(cellX, deskY, cellW, cellY + cellH - deskY);
  ctx.fillStyle = palette.deskRail;
  ctx.fillRect(cellX, deskY, cellW, 3);

  // Subtle art-style accent overlay
  if (isRisograph) {
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cellX, horizonY + 1.5);
    ctx.lineTo(cellX + cellW, horizonY + 1.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (isPaper) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
    ctx.fillRect(cellX, deskY + 3, cellW, 5);
  }

  ctx.restore();
}

function renderCastAccessories(
  ctx: Canvas2DContextLike,
  castStyle: StudioCastStyle,
  headX: number,
  headY: number,
  headW: number,
  headH: number,
  palette: HostPalette,
): void {
  if (castStyle === "cat") {
    ctx.fillStyle = palette.body;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.6;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(headX + dir * headW * 0.34, headY - headH * 0.28);
      ctx.lineTo(headX + dir * headW * 0.44, headY - headH * 0.68);
      ctx.lineTo(headX + dir * headW * 0.12, headY - headH * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (castStyle === "dog") {
    ctx.fillStyle = palette.bodyShade;
    ctx.strokeStyle = "rgba(248, 250, 252, 0.72)";
    ctx.lineWidth = 1.6;
    for (const dir of [-1, 1]) {
      drawRoundedRect(
        ctx,
        headX + dir * headW * 0.48 - headW * 0.11,
        headY - headH * 0.24,
        headW * 0.22,
        headH * 0.58,
        headW * 0.1,
      );
      ctx.fill();
      ctx.stroke();
    }
  } else if (castStyle === "noir") {
    ctx.fillStyle = "#191B24";
    ctx.strokeStyle = "rgba(245, 190, 88, 0.65)";
    ctx.lineWidth = 1.5;
    drawRoundedRect(
      ctx,
      headX - headW * 0.54,
      headY - headH * 0.47,
      headW * 1.08,
      headH * 0.14,
      headH * 0.06,
    );
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(
      ctx,
      headX - headW * 0.34,
      headY - headH * 0.72,
      headW * 0.68,
      headH * 0.27,
      headH * 0.08,
    );
    ctx.fill();
    ctx.stroke();
  } else if (castStyle === "scholar") {
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.1;
    const glassR = headW * 0.14;
    ctx.beginPath();
    ctx.arc(headX - headW * 0.17, headY - headH * 0.06, glassR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX + headW * 0.17, headY - headH * 0.06, glassR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - headW * 0.03, headY - headH * 0.06);
    ctx.lineTo(headX + headW * 0.03, headY - headH * 0.06);
    ctx.stroke();
  } else {
    // Classic subtle twin antenna/crest matching .kuromate-crest without role labels
    ctx.fillStyle = palette.accent;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.4;
    drawRoundedRect(
      ctx,
      headX - headW * 0.12,
      headY - headH * 0.58,
      headW * 0.1,
      headH * 0.16,
      headW * 0.05,
    );
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(
      ctx,
      headX + headW * 0.02,
      headY - headH * 0.54,
      headW * 0.09,
      headH * 0.12,
      headW * 0.04,
    );
    ctx.fill();
    ctx.stroke();
  }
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
  } = params;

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

  const palette = resolveHostPalette(host, hostIndex);
  const clampedEnergy = Math.max(0, Math.min(1, audioEnergy));
  const deskY = cellY + cellH * (STUDIO_ROOM_DESK_Y / 180);
  const anchorX = cellX + cellW * (crop.hostAnchorXPercent / 100);
  const vocalLift = isSpeaking ? 3.5 + clampedEnergy * 6.5 : isReacting ? 2 : 0;

  const headW = Math.round(74 * scaleMultiplier);
  const headH = Math.round(64 * scaleMultiplier);
  const torsoW = Math.round(62 * scaleMultiplier);
  const torsoH = Math.round(45 * scaleMultiplier);
  const lowerH = Math.round(12 * scaleMultiplier);
  const lowerBottomY = deskY + 1 - vocalLift;
  const torsoBottomY = lowerBottomY - lowerH + 2;
  const torsoTopY = torsoBottomY - torsoH;
  const headCenterY = torsoTopY - headH * 0.44;

  // Clip speaking halo cleanly to cell bounds
  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

  if (isSpeaking) {
    const haloRadius = headW * (0.98 + clampedEnergy * 0.34);
    const halo = ctx.createRadialGradient(anchorX, headCenterY, headW * 0.18, anchorX, headCenterY, haloRadius);
    halo.addColorStop(0, "rgba(255, 200, 140, 0.36)");
    halo.addColorStop(0.55, "rgba(255, 160, 100, 0.14)");
    halo.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(anchorX - haloRadius, headCenterY - haloRadius, haloRadius * 2, haloRadius * 2);
  }

  // Paper cutout / Risograph cast offset silhouette
  if (studioStyle.artStyle === "paper-cutout") {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#000000";
    drawRoundedRect(ctx, anchorX - headW / 2 + 5, headCenterY - headH / 2 + 6, headW, headH, headW * 0.38);
    ctx.fill();
    ctx.restore();
  } else if (studioStyle.artStyle === "risograph") {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, anchorX - headW / 2 - 3.5, headCenterY - headH / 2 + 2.5, headW, headH, headW * 0.38);
    ctx.fill();
    ctx.restore();
  }

  // Floating angled arms & rounded hands (.kuromate-arm & .kuromate-hand)
  const armW = Math.max(8, 11 * scaleMultiplier);
  const armH = Math.max(16, 25 * scaleMultiplier);
  const armTopY = torsoTopY + 5 * scaleMultiplier;
  for (const dir of [-1, 1] as const) {
    const isRight = dir === 1;
    const armAngle = isRight
      ? -0.26 - (isSpeaking ? clampedEnergy * 0.18 : 0)
      : 0.26 + (isReacting ? 0.22 : 0);
    const armPivotX = anchorX + dir * (torsoW * 0.55);
    ctx.save();
    if (ctx.translate && ctx.rotate) {
      ctx.translate(armPivotX, armTopY);
      ctx.rotate(armAngle);
      drawRoundedRect(ctx, -armW / 2, 0, armW, armH, armW / 2);
      ctx.fillStyle = palette.body;
      ctx.fill();
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = Math.max(1.5, 1.8 * scaleMultiplier);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, armH + 1.5 * scaleMultiplier, 4.5 * scaleMultiplier, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = Math.max(1, 1.4 * scaleMultiplier);
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, armPivotX - armW / 2, armTopY, armW, armH, armW / 2);
      ctx.fillStyle = palette.body;
      ctx.fill();
    }
    ctx.restore();
  }

  // Lower dark slate waist band (.kuromate-lower)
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
  ctx.strokeStyle = "rgba(248, 250, 252, 0.72)";
  ctx.lineWidth = Math.max(1.4, 1.8 * scaleMultiplier);
  ctx.stroke();

  // Gradient Torso (.kuromate-torso) + Collar Bar + Chest Badge
  const torsoGrad = ctx.createLinearGradient(0, torsoTopY, 0, torsoBottomY);
  torsoGrad.addColorStop(0, palette.body);
  torsoGrad.addColorStop(1, palette.bodyShade);
  drawRoundedRect(ctx, anchorX - torsoW / 2, torsoTopY, torsoW, torsoH, 16 * scaleMultiplier);
  ctx.fillStyle = torsoGrad;
  ctx.fill();
  ctx.strokeStyle = isSpeaking ? "#ffffff" : "#f8fafc";
  ctx.lineWidth = Math.max(1.6, 2 * scaleMultiplier);
  ctx.stroke();

  // White collar pill
  drawRoundedRect(
    ctx,
    anchorX - torsoW * 0.27,
    torsoTopY + 5 * scaleMultiplier,
    torsoW * 0.54,
    Math.max(3, 4 * scaleMultiplier),
    2 * scaleMultiplier,
  );
  ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
  ctx.fill();

  // Round chest badge
  ctx.beginPath();
  ctx.arc(anchorX, torsoTopY + 15 * scaleMultiplier, 4.5 * scaleMultiplier, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
  ctx.fill();

  // Cast accessory behind/around head (Cat ears, Dog ears, Noir fedora, Scholar glasses, or Classic crest)
  if (studioStyle.castStyle !== "scholar") {
    renderCastAccessories(ctx, studioStyle.castStyle, anchorX, headCenterY, headW, headH, palette);
  }

  // Glossy Gradient Head (.kuromate-head + specular highlight + crisp white outline)
  const headLeft = anchorX - headW / 2;
  const headTop = headCenterY - headH / 2;
  const headGrad = ctx.createLinearGradient(headLeft, headTop, headLeft + headW, headTop + headH);
  headGrad.addColorStop(0, palette.bodyHighlight);
  headGrad.addColorStop(0.55, palette.body);
  headGrad.addColorStop(1, palette.bodyShade);

  drawRoundedRect(ctx, headLeft, headTop, headW, headH, headW * 0.42);
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.strokeStyle = isSpeaking ? "#ffffff" : "#f8fafc";
  ctx.lineWidth = Math.max(1.8, 2 * scaleMultiplier);
  ctx.stroke();

  // Top-left glossy specular highlight
  if (ctx.ellipse) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      anchorX - headW * 0.14,
      headCenterY - headH * 0.24,
      headW * 0.24,
      headH * 0.16,
      -0.3,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fill();
    ctx.restore();
  }

  // Dark eyes (matching .kuromate-eye) shifted subtly by lookBias
  const eyeGap = headW * 0.18;
  const eyeY = headCenterY - headH * 0.08;
  const eyeXShift = lookBias * headW * 0.05;
  ctx.fillStyle = "#0f172a";
  for (const dir of [-1, 1]) {
    if (ctx.ellipse) {
      ctx.beginPath();
      ctx.ellipse(
        anchorX + dir * eyeGap + eyeXShift,
        eyeY,
        Math.max(3, 3.8 * scaleMultiplier),
        Math.max(3.6, 4.4 * scaleMultiplier),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(
        anchorX + dir * eyeGap + eyeXShift,
        eyeY,
        Math.max(3, 3.8 * scaleMultiplier),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  // Scholar glasses drawn cleanly over eyes
  if (studioStyle.castStyle === "scholar") {
    renderCastAccessories(ctx, "scholar", anchorX, headCenterY, headW, headH, palette);
  }

  // Three audio-reactive mouth equalizer bars (.kuromate-mouth + .kuromate-wave-bar)
  const mouthY = headCenterY + headH * 0.17;
  const barW = Math.max(3, 4.2 * scaleMultiplier);
  const barSpacing = Math.max(6.5, 8 * scaleMultiplier);
  const startBarX = anchorX - barSpacing - barW / 2;
  for (let b = 0; b < 3; b += 1) {
    const waveWeight = b === 1 ? 1.0 : 0.72;
    const h = isSpeaking
      ? Math.max(4, (4.5 + clampedEnergy * 9.5 * waveWeight) * scaleMultiplier)
      : Math.max(3.5, 4 * scaleMultiplier);
    drawRoundedRect(ctx, startBarX + b * barSpacing, mouthY - h / 2, barW, h, barW / 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
  }

  // Broadcast Microphone Boom mounted on host's desk edge
  renderBroadcastMicrophone(ctx, seat, anchorX, deskY, headW, scaleMultiplier, isSpeaking, palette);

  // Bright Names-Only Rounded Pill Nameplate (zero host.role labels)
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

  if (layout === "stacked-wide") {
    const rows = visibleEntries.length;
    const rowH = stageHeight / Math.max(1, rows);
    visibleEntries.forEach((entry, idx) => {
      const cellY = stageTop + idx * rowH;
      const lookBias = entry.seat === "left" ? 1 : entry.seat === "right" ? -1 : 0;
      renderKuromateCell(ctx, {
        host: entry.host,
        hostIndex: entry.index,
        displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
        studioStyle,
        seat: entry.seat,
        crop: getWideSeatCrop(hostCount, entry.seat),
        cellX: 0,
        cellY,
        cellW: width,
        cellH: rowH,
        isSpeaking: isSpeaking && entry.isOwner,
        isReacting: entry.isReacting,
        audioEnergy: entry.isOwner ? audioEnergy : 0,
        scaleMultiplier: rows === 3 ? 0.94 : 1.18,
        lookBias,
      });
      if (idx > 0) {
        ctx.fillStyle = "rgba(245, 231, 208, 0.24)";
        ctx.fillRect(0, cellY - 1, width, 2);
      }
    });
  } else if (layout === "split-vertical") {
    const cols = visibleEntries.length;
    const colW = width / Math.max(1, cols);
    visibleEntries.forEach((entry, idx) => {
      const cellX = idx * colW;
      const lookBias = entry.seat === "left" ? 1 : entry.seat === "right" ? -1 : 0;
      renderKuromateCell(ctx, {
        host: entry.host,
        hostIndex: entry.index,
        displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
        studioStyle,
        seat: entry.seat,
        crop: getFocusSeatCrop(entry.seat),
        cellX,
        cellY: stageTop,
        cellW: colW,
        cellH: stageHeight,
        isSpeaking: isSpeaking && entry.isOwner,
        isReacting: entry.isReacting,
        audioEnergy: entry.isOwner ? audioEnergy : 0,
        scaleMultiplier: hasVisualCard ? (cols === 3 ? 0.92 : 1.16) : cols === 3 ? 0.98 : 1.28,
        lookBias,
      });
      if (idx > 0) {
        ctx.fillStyle = "rgba(245, 231, 208, 0.24)";
        ctx.fillRect(cellX - 1, stageTop, 2, stageHeight);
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
    renderKuromateCell(ctx, {
      host: solo.host,
      hostIndex: solo.index,
      displayName: resolveKuromateDisplayName(solo.host, studioStyle.displayNames, solo.index),
      studioStyle,
      seat: solo.seat,
      crop: isVisual ? getVisualRoomCrop() : getFocusSeatCrop(solo.seat),
      cellX: 0,
      cellY: stageTop,
      cellW: width,
      cellH: stageHeight,
      isSpeaking: isSpeaking && solo.isOwner,
      isReacting: solo.isReacting,
      audioEnergy: solo.isOwner ? audioEnergy : 0,
      scaleMultiplier: isVisual || hasVisualCard ? 1.24 : 1.62,
      lookBias: 0,
    });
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
