/**
 * Crisp 16-bit cel-pixel post-processor matching Kuro's exact stage-level Pixel Art rasterizer:
 * - Hard-snaps alpha to 0 or 255 (zero mushy semi-transparent fringe)
 * - Snaps dark outline pixels to crisp ink #111014 (17, 16, 20)
 * - Quantizes RGB channels into clean 8-step cel tones (multiples of 32, clamped to 255)
 */
export function snapCrispCelPixelBuffer(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 110) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 0;
      continue;
    }
    data[i + 3] = 255;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Perceived luminance for crisp dark outline snapping
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma < 42) {
      data[i] = 17;
      data[i + 1] = 16;
      data[i + 2] = 20;
      continue;
    }

    // Quantize RGB to clean 8-step cel tones
    data[i] = Math.min(255, Math.round(r / 32) * 32);
    data[i + 1] = Math.min(255, Math.round(g / 32) * 32);
    data[i + 2] = Math.min(255, Math.round(b / 32) * 32);
  }
}

export const PIXEL_ART_RASTER_WIDTH = 150;
export const PIXEL_ART_RASTER_HEIGHT = 266;
export const PIXEL_ART_FPS = 9;

export function quantizePixelArtFrameIndex(t: number): number {
  return Math.floor(Math.max(0, t) * PIXEL_ART_FPS);
}
