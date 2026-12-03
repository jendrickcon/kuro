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
  KUROMATE_IDENTITY_PROFILE_IDS,
  type KuromateIdentityProfileId,
} from "@/lib/tts/kuromate-identity-ids";

export const VIDEO_WIDTH = 540;
export const VIDEO_HEIGHT = 960;
export const VIDEO_FPS = 30;

export type VideoShotLayout = "solo" | "split-vertical" | "stacked-wide";

export interface CanvasGradientLike {
  addColorStop: (offset: number, color: string) => void;
}

/** Structural 2D Canvas interface testable in Node without DOM bindings. */
export interface Canvas2DContextLike {
  fillStyle: string | CanvasGradientLike | CanvasPattern;
  strokeStyle: string | CanvasGradientLike | CanvasPattern;
  lineWidth: number;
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
  beginPath: () => void;
  closePath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  quadraticCurveTo?: (cpx: number, cpy: number, x: number, y: number) => void;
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
  fill: () => void;
  stroke: () => void;
  fillRect: (x: number, y: number, w: number, h: number) => void;
  strokeRect?: (x: number, y: number, w: number, h: number) => void;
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
  visor: string;
  accent: string;
}

const HOST_PALETTE_BY_IDENTITY: Readonly<Record<KuromateIdentityProfileId, HostPalette>> = {
  kuromate_maya_v1: {
    body: "#1E4ED8",
    bodyHighlight: "#3B82F6",
    visor: "#0F172A",
    accent: "#38E8FF",
  },
  kuromate_leo_v1: {
    body: "#D97706",
    bodyHighlight: "#F59E0B",
    visor: "#1F140A",
    accent: "#F5BE58",
  },
  kuromate_sam_v1: {
    body: "#059669",
    bodyHighlight: "#10B981",
    visor: "#081C15",
    accent: "#7CE3B0",
  },
  kuromate_guest_01_v1: {
    body: "#7C3AED",
    bodyHighlight: "#8B5CF6",
    visor: "#170F2B",
    accent: "#C4B5FD",
  },
  kuromate_guest_02_v1: {
    body: "#BE123C",
    bodyHighlight: "#E11D48",
    visor: "#240B14",
    accent: "#FDA4AF",
  },
  kuromate_guest_03_v1: {
    body: "#0E7490",
    bodyHighlight: "#06B6D4",
    visor: "#091B24",
    accent: "#67E8F9",
  },
};

interface BackdropPalette {
  wallTop: string;
  wallBottom: string;
  trim: string;
  deskFill: string;
  deskRail: string;
  keyWash: string;
  accent: string;
}

const BACKDROP_PALETTES: Readonly<Record<StudioBackdrop, BackdropPalette>> = {
  "classic-studio": {
    wallTop: "#1E1917",
    wallBottom: "#14100E",
    trim: "rgba(255, 224, 185, 0.16)",
    deskFill: "#1F1916",
    deskRail: "#3A2D26",
    keyWash: "rgba(255, 198, 138, 0.22)",
    accent: "#FF7A4D",
  },
  classroom: {
    wallTop: "#13231D",
    wallBottom: "#0E1814",
    trim: "rgba(187, 247, 208, 0.16)",
    deskFill: "#1A221E",
    deskRail: "#33473C",
    keyWash: "rgba(220, 252, 231, 0.16)",
    accent: "#7CE3B0",
  },
  forest: {
    wallTop: "#0F221E",
    wallBottom: "#0A1714",
    trim: "rgba(153, 246, 228, 0.16)",
    deskFill: "#12211D",
    deskRail: "#25443B",
    keyWash: "rgba(253, 224, 142, 0.18)",
    accent: "#F5BE58",
  },
  "noir-lounge": {
    wallTop: "#11131B",
    wallBottom: "#090B10",
    trim: "rgba(245, 190, 88, 0.18)",
    deskFill: "#151720",
    deskRail: "#2E3142",
    keyWash: "rgba(245, 190, 88, 0.20)",
    accent: "#F5BE58",
  },
  observatory: {
    wallTop: "#0D1528",
    wallBottom: "#080D1B",
    trim: "rgba(125, 211, 252, 0.18)",
    deskFill: "#121B2E",
    deskRail: "#263A5E",
    keyWash: "rgba(56, 232, 255, 0.18)",
    accent: "#38E8FF",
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
  maxLines = 3,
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
  const palette = BACKDROP_PALETTES[backdrop];
  const isRisograph = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";

  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, cellW, cellH);
  ctx.clip();

  // Wall gradient fill
  const wallGrad = ctx.createLinearGradient(cellX, cellY, cellX, cellY + cellH);
  wallGrad.addColorStop(0, palette.wallTop);
  wallGrad.addColorStop(1, palette.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(cellX, cellY, cellW, cellH);

  // Map 600x180 room coordinates into cell viewport using cover/slice scale
  const scale = Math.max(cellW / crop.width, cellH / crop.height);
  const drawOriginX = cellX + (cellW - crop.width * scale) / 2 - crop.x * scale;
  const drawOriginY = cellY + (cellH - crop.height * scale) / 2 - crop.y * scale;
  const toX = (rx: number) => drawOriginX + rx * scale;
  const toY = (ry: number) => drawOriginY + ry * scale;
  const toW = (rw: number) => rw * scale;

  // Overhead practical key light wash
  const lightX = toX(crop.keyLightSide === "left" ? 130 : crop.keyLightSide === "right" ? 470 : 300);
  const lightY = toY(36);
  const radial = ctx.createRadialGradient(lightX, lightY, 6, lightX, lightY, cellW * 0.65);
  radial.addColorStop(0, palette.keyWash);
  radial.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = radial;
  ctx.fillRect(cellX, cellY, cellW, cellH);

  // Room-specific architectural landmarks matching StudioPanoramicRoom
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = Math.max(1, scale * 1.1);
  if (backdrop === "classic-studio") {
    ctx.fillStyle = "rgba(255, 224, 185, 0.05)";
    for (const sx of [26, 46, 66, 86, 106, 488, 508, 528, 548, 568]) {
      ctx.fillRect(toX(sx), toY(18), toW(8), toW(102));
    }
    // Center studio window frame & clock
    drawRoundedRect(ctx, toX(226), toY(22), toW(148), toW(82), toW(6));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toX(148), toY(48), toW(14), 0, Math.PI * 2);
    ctx.stroke();
  } else if (backdrop === "classroom") {
    drawRoundedRect(ctx, toX(166), toY(24), toW(268), toW(82), toW(6));
    ctx.fillStyle = "rgba(18, 54, 42, 0.55)";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(200), toY(68));
    ctx.lineTo(toX(255), toY(54));
    ctx.lineTo(toX(305), toY(72));
    ctx.lineTo(toX(365), toY(50));
    ctx.strokeStyle = palette.accent;
    ctx.stroke();
  } else if (backdrop === "forest") {
    ctx.fillStyle = "rgba(16, 48, 38, 0.65)";
    for (const px of [60, 120, 210, 390, 470, 540]) {
      ctx.beginPath();
      ctx.moveTo(toX(px), toY(32));
      ctx.lineTo(toX(px + 26), toY(STUDIO_ROOM_HORIZON_Y));
      ctx.lineTo(toX(px - 26), toY(STUDIO_ROOM_HORIZON_Y));
      ctx.closePath();
      ctx.fill();
    }
  } else if (backdrop === "noir-lounge") {
    ctx.fillStyle = "rgba(245, 190, 88, 0.07)";
    for (let b = 0; b < 6; b += 1) {
      ctx.fillRect(toX(54), toY(28 + b * 14), toW(84), toW(5));
    }
    ctx.beginPath();
    ctx.arc(toX(300), toY(78), toW(48), Math.PI, 0);
    ctx.stroke();
  } else if (backdrop === "observatory") {
    ctx.beginPath();
    ctx.arc(toX(300), toY(64), toW(46), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(14, 29, 62, 0.6)";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toX(312), toY(54), toW(12), 0, Math.PI * 2);
    ctx.strokeStyle = palette.accent;
    ctx.stroke();
  }

  // Horizon divider
  const horizonY = cellY + cellH * (STUDIO_ROOM_HORIZON_Y / 180);
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cellX, horizonY);
  ctx.lineTo(cellX + cellW, horizonY);
  ctx.stroke();

  // Studio desk floor & ledge
  const deskY = cellY + cellH * (STUDIO_ROOM_DESK_Y / 180);
  ctx.fillStyle = palette.deskFill;
  ctx.fillRect(cellX, deskY, cellW, cellY + cellH - deskY);
  ctx.fillStyle = palette.deskRail;
  ctx.fillRect(cellX, deskY, cellW, 3);

  // Subtle art-style accent overlay
  if (isRisograph) {
    ctx.strokeStyle = "rgba(56, 232, 255, 0.08)";
    ctx.lineWidth = 1;
    for (let y = cellY; y < cellY + cellH; y += 6) {
      ctx.beginPath();
      ctx.moveTo(cellX, y);
      ctx.lineTo(cellX + cellW, y);
      ctx.stroke();
    }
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
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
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
    ctx.fillStyle = palette.body;
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.lineWidth = 1.5;
    for (const dir of [-1, 1]) {
      drawRoundedRect(
        ctx,
        headX + dir * headW * 0.44 - headW * 0.1,
        headY - headH * 0.24,
        headW * 0.2,
        headH * 0.56,
        headW * 0.09,
      );
      ctx.fill();
      ctx.stroke();
    }
  } else if (castStyle === "noir") {
    ctx.fillStyle = "#191B24";
    ctx.strokeStyle = "rgba(245, 190, 88, 0.55)";
    ctx.lineWidth = 1.4;
    drawRoundedRect(
      ctx,
      headX - headW * 0.54,
      headY - headH * 0.46,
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
      headH * 0.28,
      headH * 0.08,
    );
    ctx.fill();
  } else if (castStyle === "scholar") {
    ctx.strokeStyle = "#F5E7CE";
    ctx.lineWidth = 2;
    const glassR = headW * 0.14;
    ctx.beginPath();
    ctx.arc(headX - headW * 0.16, headY - headH * 0.05, glassR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX + headW * 0.16, headY - headH * 0.05, glassR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - headW * 0.02, headY - headH * 0.05);
    ctx.lineTo(headX + headW * 0.02, headY - headH * 0.05);
    ctx.stroke();
  }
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
  },
): void {
  const {
    host,
    hostIndex,
    displayName,
    studioStyle,
    crop,
    cellX,
    cellY,
    cellW,
    cellH,
    isSpeaking,
    isReacting,
    audioEnergy,
    scaleMultiplier,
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
  const vocalLift = isSpeaking ? 4 + clampedEnergy * 8 : isReacting ? 2 : 0;

  const headW = Math.round(74 * scaleMultiplier);
  const headH = Math.round(62 * scaleMultiplier);
  const torsoW = Math.round(64 * scaleMultiplier);
  const torsoH = Math.round(46 * scaleMultiplier);
  const torsoBottomY = deskY + 2 - vocalLift;
  const torsoTopY = torsoBottomY - torsoH;
  const headCenterY = torsoTopY - headH * 0.44;

  // Paper cutout shadow or Risograph cyan offset halo
  if (studioStyle.artStyle === "paper-cutout") {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = "#000000";
    drawRoundedRect(ctx, anchorX - headW / 2 + 5, headCenterY - headH / 2 + 6, headW, headH, headW * 0.36);
    ctx.fill();
    ctx.restore();
  } else if (studioStyle.artStyle === "risograph") {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, anchorX - headW / 2 - 3, headCenterY - headH / 2 + 2, headW, headH, headW * 0.36);
    ctx.fill();
    ctx.restore();
  }

  // Voice-reactive speaking halo centered smoothly behind active speaker
  if (isSpeaking) {
    const haloRadius = headW * (0.85 + clampedEnergy * 0.35);
    const halo = ctx.createRadialGradient(anchorX, headCenterY, headW * 0.2, anchorX, headCenterY, haloRadius);
    halo.addColorStop(0, "rgba(255, 190, 120, 0.34)");
    halo.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(anchorX - haloRadius, headCenterY - haloRadius, haloRadius * 2, haloRadius * 2);
  }

  // Torso silhouette
  ctx.fillStyle = palette.body;
  ctx.strokeStyle = isSpeaking ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.22)";
  ctx.lineWidth = isSpeaking ? 2 : 1.25;
  drawRoundedRect(ctx, anchorX - torsoW / 2, torsoTopY, torsoW, torsoH, 14 * scaleMultiplier);
  ctx.fill();
  ctx.stroke();

  // Head silhouette + visor + eyes + waveform mouth
  drawRoundedRect(ctx, anchorX - headW / 2, headCenterY - headH / 2, headW, headH, headW * 0.38);
  ctx.fillStyle = palette.body;
  ctx.fill();
  ctx.stroke();

  const visorW = headW * 0.72;
  const visorH = headH * 0.56;
  drawRoundedRect(
    ctx,
    anchorX - visorW / 2,
    headCenterY - visorH / 2,
    visorW,
    visorH,
    10 * scaleMultiplier,
  );
  ctx.fillStyle = palette.visor;
  ctx.fill();

  // Eyes
  const eyeOffset = visorW * 0.22;
  const eyeY = headCenterY - visorH * 0.14;
  ctx.fillStyle = palette.accent;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(anchorX + dir * eyeOffset, eyeY, Math.max(2.5, 3.5 * scaleMultiplier), 0, Math.PI * 2);
    ctx.fill();
  }

  // Speaking waveform mouth bars
  const mouthY = headCenterY + visorH * 0.18;
  const barWidths = 2.5 * scaleMultiplier;
  const barCount = 5;
  const barSpacing = visorW * 0.12;
  const startBarX = anchorX - ((barCount - 1) * barSpacing) / 2 - barWidths / 2;
  for (let b = 0; b < barCount; b += 1) {
    const waveShape = b === 2 ? 1 : b === 1 || b === 3 ? 0.75 : 0.45;
    const h = isSpeaking
      ? Math.max(3, (3 + clampedEnergy * 11 * waveShape) * scaleMultiplier)
      : Math.max(2, 2.5 * scaleMultiplier);
    drawRoundedRect(ctx, startBarX + b * barSpacing, mouthY - h / 2, barWidths, h, barWidths / 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();
  }

  renderCastAccessories(
    ctx,
    studioStyle.castStyle,
    anchorX,
    headCenterY,
    headW,
    headH,
    palette,
  );

  // Floating name pill ONLY (zero host.role labels)
  ctx.font = "600 13px sans-serif";
  const pillW = Math.min(cellW - 24, Math.max(66, ctx.measureText(displayName).width + 28));
  const pillH = 26;
  const pillX = anchorX - pillW / 2;
  const pillY = Math.min(cellY + cellH - pillH - 10, deskY + 8);
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = isSpeaking ? "rgba(24, 18, 14, 0.88)" : "rgba(18, 13, 10, 0.72)";
  ctx.fill();
  ctx.strokeStyle = isSpeaking ? palette.accent : "rgba(245, 231, 208, 0.2)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pillX + 12, pillY + pillH / 2, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  ctx.fillStyle = "#FAF6EF";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(displayName, pillX + 20, pillY + pillH / 2 + 0.5, pillW - 28);
}

function renderVisualCueHud(
  ctx: Canvas2DContextLike,
  visualCue: VisualCue,
  stageW: number,
): void {
  if (visualCue.type === "none") return;

  const cardX = 24;
  const cardY = 82;
  const cardW = stageW - 48;
  const cardH = 264;

  // Semi-transparent frosted studio glass card (hosts remain full-size beneath!)
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = "rgba(24, 18, 14, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 231, 208, 0.24)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerX = cardX + 20;
  const innerW = cardW - 40;

  ctx.fillStyle = "#E0783F";
  ctx.font = "700 11px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const badgeText =
    visualCue.type === "comparison"
      ? "COMPARISON"
      : visualCue.type === "timeline"
        ? "TIMELINE"
        : visualCue.type === "process"
          ? "PROCESS"
          : "KEY FACT";
  ctx.fillText(badgeText, innerX, cardY + 18);

  ctx.fillStyle = "#FAF6EF";
  ctx.font = "700 17px sans-serif";
  const titleLines = wrapCanvasText(ctx, visualCue.title, innerW, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, innerX, cardY + 38 + idx * 21);
  });

  const bodyTop = cardY + 42 + titleLines.length * 22 + 8;

  if (visualCue.type === "comparison") {
    const colW = (innerW - 12) / 2;
    const sides = [
      { x: innerX, side: visualCue.left, border: "rgba(56, 232, 255, 0.35)" },
      { x: innerX + colW + 12, side: visualCue.right, border: "rgba(245, 190, 88, 0.35)" },
    ];
    for (const col of sides) {
      drawRoundedRect(ctx, col.x, bodyTop, colW, cardY + cardH - bodyTop - 18, 12);
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.fill();
      ctx.strokeStyle = col.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#FAF6EF";
      ctx.font = "700 13px sans-serif";
      ctx.fillText(wrapCanvasText(ctx, col.side.label, colW - 20, 1)[0] ?? "", col.x + 10, bodyTop + 12);

      ctx.fillStyle = "#D6C8B4";
      ctx.font = "500 12.5px sans-serif";
      const valLines = wrapCanvasText(ctx, col.side.value, colW - 20, 5);
      valLines.forEach((l, li) => {
        ctx.fillText(l, col.x + 10, bodyTop + 34 + li * 17);
      });
    }
  } else if (visualCue.type === "timeline") {
    const items = visualCue.points.slice(0, 4);
    items.forEach((pt, idx) => {
      const y = bodyTop + idx * 41;
      ctx.beginPath();
      ctx.arc(innerX + 7, y + 7, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#E0783F";
      ctx.fill();
      ctx.fillStyle = "#FAF6EF";
      ctx.font = "700 13px sans-serif";
      ctx.fillText(pt.label, innerX + 20, y);
      ctx.fillStyle = "#D6C8B4";
      ctx.font = "500 12px sans-serif";
      const desc = wrapCanvasText(ctx, pt.description, innerW - 24, 1)[0] ?? "";
      ctx.fillText(desc, innerX + 20, y + 17);
    });
  } else if (visualCue.type === "process") {
    const steps = visualCue.steps.slice(0, 4);
    steps.forEach((step, idx) => {
      const y = bodyTop + idx * 41;
      drawRoundedRect(ctx, innerX, y, 20, 20, 6);
      ctx.fillStyle = "rgba(224, 120, 63, 0.25)";
      ctx.fill();
      ctx.fillStyle = "#FAF6EF";
      ctx.font = "700 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(idx + 1), innerX + 10, y + 4);
      ctx.textAlign = "left";
      ctx.font = "700 13px sans-serif";
      ctx.fillText(step.label, innerX + 28, y + 1);
      ctx.fillStyle = "#D6C8B4";
      ctx.font = "500 12px sans-serif";
      ctx.fillText(wrapCanvasText(ctx, step.description, innerW - 32, 1)[0] ?? "", innerX + 28, y + 18);
    });
  } else if (visualCue.type === "fact-card") {
    ctx.fillStyle = "#FF8B58";
    ctx.font = "800 32px sans-serif";
    ctx.fillText(wrapCanvasText(ctx, visualCue.value, innerW, 1)[0] ?? "", innerX, bodyTop + 2);
    ctx.fillStyle = "#D6C8B4";
    ctx.font = "500 14px sans-serif";
    const expLines = wrapCanvasText(ctx, visualCue.explanation, innerW, 4);
    expLines.forEach((line, idx) => {
      ctx.fillText(line, innerX, bodyTop + 46 + idx * 20);
    });
  }

  ctx.restore();
}

/**
 * Renders one crisp 9:16 portrait broadcast frame at `elapsedMs` matching Kuro's
 * multi-cam studio framing, audio-reactive speaking energy, frosted visual cues, and subtitles.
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

  const hostCount: 2 | 3 = episode.hosts.length === 3 ? 3 : 2;
  const hostMap = new Map(episode.hosts.map((h, i) => [h.id, { host: h, index: i }]));
  const visibleEntries = shotDecision.visibleHostIds
    .map((id) => {
      const found = hostMap.get(id);
      if (!found) return null;
      return {
        ...found,
        seat: shotDecision.studioSeats[id] ?? "left",
        isOwner: id === shotDecision.audioOwnerHostId,
        isReacting: id === shotDecision.reactionIndicatorHostId,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => SEAT_SORT_ORDER[a.seat] - SEAT_SORT_ORDER[b.seat]);

  const layout = resolveVideoShotLayout(shotDecision.shotType, visibleEntries.length);

  // Stage body sits between top header bar and bottom subtitle safe-zone
  const stageTop = 0;
  const stageHeight = height - 122;

  if (layout === "stacked-wide") {
    const rows = visibleEntries.length;
    const rowH = stageHeight / Math.max(1, rows);
    visibleEntries.forEach((entry, idx) => {
      const cellY = stageTop + idx * rowH;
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
        scaleMultiplier: rows === 3 ? 0.92 : 1.05,
      });
      if (idx > 0) {
        ctx.fillStyle = "rgba(245, 231, 208, 0.22)";
        ctx.fillRect(0, cellY - 1, width, 2);
      }
    });
  } else if (layout === "split-vertical") {
    const cols = visibleEntries.length;
    const colW = width / Math.max(1, cols);
    visibleEntries.forEach((entry, idx) => {
      const cellX = idx * colW;
      renderKuromateCell(ctx, {
        host: entry.host,
        hostIndex: entry.index,
        displayName: resolveKuromateDisplayName(entry.host, studioStyle.displayNames, entry.index),
        studioStyle,
        seat: entry.seat,
        crop: getWideSeatCrop(hostCount, entry.seat),
        cellX,
        cellY: stageTop,
        cellW: colW,
        cellH: stageHeight,
        isSpeaking: isSpeaking && entry.isOwner,
        isReacting: entry.isReacting,
        audioEnergy: entry.isOwner ? audioEnergy : 0,
        scaleMultiplier: 1.05,
      });
      if (idx > 0) {
        ctx.fillStyle = "rgba(245, 231, 208, 0.22)";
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
      scaleMultiplier: isVisual ? 1.08 : 1.25,
    });
  }

  // Contextual Visual HUD overlay when segment carries a visualCue
  if (activeSegment && activeSegment.visualCue.type !== "none") {
    renderVisualCueHud(ctx, activeSegment.visualCue, width);
  }

  // Top broadcast scrim + Kuro brand dot + Episode title + Turn badge
  const topScrim = ctx.createLinearGradient(0, 0, 0, 74);
  topScrim.addColorStop(0, "rgba(10, 7, 5, 0.86)");
  topScrim.addColorStop(1, "rgba(10, 7, 5, 0)");
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, 74);

  ctx.beginPath();
  ctx.arc(24, 28, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#E0783F";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(36, 28, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#FAF6EF";
  ctx.fill();

  ctx.fillStyle = "#FAF6EF";
  ctx.font = "700 14px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const headerTitle = wrapCanvasText(ctx, episode.title, width - 165, 1)[0] ?? episode.title;
  ctx.fillText(headerTitle, 48, 28);

  const turnStamp = `${String(activeSegmentIndex + 1).padStart(2, "0")}/${String(
    episode.segments.length,
  ).padStart(2, "0")}`;
  ctx.fillStyle = "#D6C8B4";
  ctx.font = "600 12px monospace";
  ctx.textAlign = "right";
  ctx.fillText(turnStamp, width - 20, 28);

  // Bottom broadcast subtitle safe zone & progress footer
  ctx.fillStyle = "#18120E";
  ctx.fillRect(0, height - 122, width, 122);
  ctx.fillStyle = "rgba(245, 231, 208, 0.14)";
  ctx.fillRect(0, height - 122, width, 1);

  let cue: SubtitleCue | null = null;
  if (manifest && frame) {
    cue = resolveCompiledSubtitleCue(manifest, frame);
  } else if (activeSegment) {
    const fallbackCues = buildSubtitleCues(activeSegment.text, 3000);
    cue = resolveActiveSubtitleCue(fallbackCues, clampedMs % 3000);
  }

  const cueLines = cue?.lines?.slice(0, 2) ?? (activeSegment ? [activeSegment.text] : []);
  if (cueLines.length > 0) {
    drawRoundedRect(ctx, 20, height - 108, width - 40, 62, 14);
    ctx.fillStyle = "rgba(28, 21, 17, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 231, 208, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#FAF6EF";
    ctx.font = "600 15px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (cueLines.length === 1) {
      const single = wrapCanvasText(ctx, cueLines[0], width - 72, 1)[0] ?? cueLines[0];
      ctx.fillText(single, width / 2, height - 77);
    } else {
      ctx.fillText(wrapCanvasText(ctx, cueLines[0], width - 72, 1)[0] ?? cueLines[0], width / 2, height - 88);
      ctx.fillText(wrapCanvasText(ctx, cueLines[1], width - 72, 1)[0] ?? cueLines[1], width / 2, height - 66);
    }
  }

  // Bottom timeline bar & clock readout
  const barX = 24;
  const barY = height - 28;
  const barW = width - 48;
  const progress = totalDurationMs > 0 ? Math.max(0, Math.min(1, clampedMs / totalDurationMs)) : 0;

  ctx.fillStyle = "#D6C8B4";
  ctx.font = "600 11px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${formatClock(clampedMs)} / ${formatClock(totalDurationMs)}`, barX, barY - 6);

  ctx.textAlign = "right";
  ctx.fillStyle = "#E0783F";
  ctx.fillText("Kuro", barX + barW, barY - 6);

  drawRoundedRect(ctx, barX, barY, barW, 5, 2.5);
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.fill();
  if (progress > 0) {
    drawRoundedRect(ctx, barX, barY, Math.max(6, barW * progress), 5, 2.5);
    ctx.fillStyle = "#E0783F";
    ctx.fill();
  }

  return {
    shotType: shotDecision.shotType,
    layout,
  };
}
