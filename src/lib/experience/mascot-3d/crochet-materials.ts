import * as THREE from "three";

export interface CrochetTextureBundle {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  displacement: THREE.CanvasTexture;
  ao?: THREE.CanvasTexture;
}

export interface SimpleSurfaceBundle {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal?: THREE.CanvasTexture;
}

interface CachedCrochetCanvases {
  albedo: HTMLCanvasElement;
  bump: HTMLCanvasElement;
  normal: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
  displacement: HTMLCanvasElement;
  ao?: HTMLCanvasElement;
}

interface CachedSimpleCanvases {
  albedo: HTMLCanvasElement;
  bump: HTMLCanvasElement;
  normal?: HTMLCanvasElement;
}

// Module-level source canvas caches so 1024px procedural synthesis happens only ONCE per session,
// keeping remounts (breakout overlay, async pill, view transitions) instantaneous at 60fps.
const crochetCanvasCache = new Map<string, CachedCrochetCanvases>();
const simpleCanvasCache = new Map<string, CachedSimpleCanvases>();
let fuzzNoiseCanvasCache: HTMLCanvasElement | null = null;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fast tangent-space Sobel normal map computed directly from a grayscale height canvas.
 * Runs at 512x512 (downsampled smoothly if input is 1024) for rapid initialization while
 * preserving crisp yarn ridge & ply-twist micro-relief.
 */
function buildNormalCanvasFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  targetSize = 512
): HTMLCanvasElement {
  const w = Math.min(targetSize, heightCanvas.width);
  const h = Math.min(targetSize, heightCanvas.height);

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = w;
  sampleCanvas.height = h;
  const sCtx = sampleCanvas.getContext("2d");
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const dstCtx = out.getContext("2d");
  if (!sCtx || !dstCtx) return out;

  sCtx.drawImage(heightCanvas, 0, 0, w, h);
  const src = sCtx.getImageData(0, 0, w, h).data;
  const dstImg = dstCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  dstCtx.putImageData(dstImg, 0, 0);
  return out;
}

/**
 * Draws a single curved twisted-ply yarn leg (with 4-ply diagonal twist fibers)
 * onto both the albedo canvas and the bump heightfield canvas.
 */
function drawTwistedYarnStrand(
  aCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  thickness: number,
  baseColor: string,
  highlightColor: string,
  creviceColor: string,
  plyCount: number
) {
  // 1) Deep AO shadow rim under the yarn strand
  aCtx.save();
  aCtx.lineCap = "round";
  aCtx.strokeStyle = creviceColor;
  aCtx.lineWidth = thickness * 1.24;
  aCtx.beginPath();
  aCtx.moveTo(x0, y0 + thickness * 0.14);
  aCtx.quadraticCurveTo(cx, cy + thickness * 0.14, x1, y1 + thickness * 0.14);
  aCtx.stroke();

  // 2) Plump core cotton yarn body
  aCtx.strokeStyle = baseColor;
  aCtx.lineWidth = thickness;
  aCtx.beginPath();
  aCtx.moveTo(x0, y0);
  aCtx.quadraticCurveTo(cx, cy, x1, y1);
  aCtx.stroke();

  // 3) Soft crest highlight along the upper fiber curve
  aCtx.strokeStyle = highlightColor;
  aCtx.globalAlpha = 0.55;
  aCtx.lineWidth = thickness * 0.44;
  aCtx.beginPath();
  aCtx.moveTo(x0 - thickness * 0.08, y0 - thickness * 0.12);
  aCtx.quadraticCurveTo(
    cx - thickness * 0.08,
    cy - thickness * 0.14,
    x1 - thickness * 0.06,
    y1 - thickness * 0.1
  );
  aCtx.stroke();

  // 4) Fine diagonal twisted-ply fiber grooves wrapping around the yarn strand
  const steps = Math.max(3, plyCount);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const inv = 1 - t;
    const px = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
    const py = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;

    // Tangent vector along quadratic Bezier
    const tx = 2 * inv * (cx - x0) + 2 * t * (x1 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * t * (y1 - cy);
    const len = Math.max(0.001, Math.hypot(tx, ty));
    const ux = tx / len;
    const uy = ty / len;
    const nx = -uy;
    const ny = ux;

    // Diagonal 4-ply twist slash
    const halfW = thickness * 0.48;
    const skew = thickness * 0.34;
    const sx0 = px - nx * halfW - ux * skew;
    const sy0 = py - ny * halfW - uy * skew;
    const sx1 = px + nx * halfW + ux * skew;
    const sy1 = py + ny * halfW + uy * skew;

    aCtx.globalAlpha = 0.34;
    aCtx.strokeStyle = creviceColor;
    aCtx.lineWidth = Math.max(1.2, thickness * 0.13);
    aCtx.beginPath();
    aCtx.moveTo(sx0, sy0);
    aCtx.lineTo(sx1, sy1);
    aCtx.stroke();

    aCtx.globalAlpha = 0.38;
    aCtx.strokeStyle = highlightColor;
    aCtx.lineWidth = Math.max(1.0, thickness * 0.1);
    aCtx.beginPath();
    aCtx.moveTo(sx0 + ux * 1.4, sy0 + uy * 1.4);
    aCtx.lineTo(sx1 + ux * 1.4, sy1 + uy * 1.4);
    aCtx.stroke();

    // Matching heightfield ply-twist micro-groove
    bCtx.save();
    bCtx.lineCap = "round";
    bCtx.strokeStyle = "rgba(42,42,42,0.45)";
    bCtx.lineWidth = Math.max(1.1, thickness * 0.14);
    bCtx.beginPath();
    bCtx.moveTo(sx0, sy0);
    bCtx.lineTo(sx1, sy1);
    bCtx.stroke();
    bCtx.restore();
  }
  aCtx.restore();

  // Heightfield rounded yarn ridge
  bCtx.save();
  bCtx.lineCap = "round";
  bCtx.strokeStyle = "#888888";
  bCtx.lineWidth = thickness * 1.05;
  bCtx.beginPath();
  bCtx.moveTo(x0, y0);
  bCtx.quadraticCurveTo(cx, cy, x1, y1);
  bCtx.stroke();

  bCtx.strokeStyle = "#E8E8E8";
  bCtx.lineWidth = thickness * 0.56;
  bCtx.beginPath();
  bCtx.moveTo(x0, y0);
  bCtx.quadraticCurveTo(cx, cy, x1, y1);
  bCtx.stroke();
  bCtx.restore();
}

export interface TwistedCrochetPalette {
  key: string;
  baseHex: string;
  warmHex: string;
  highlightHex: string;
  creviceHex: string;
  /** Optional lower-half palette for seamless two-tone crochet (e.g. denim-navy top -> cornflower lower earcup) */
  lowerHalf?: {
    splitRowFraction: number;
    baseHex: string;
    warmHex: string;
    highlightHex: string;
    creviceHex: string;
  };
  cols?: number;
  rows?: number;
  normalStrength?: number;
  seed?: number;
}

/**
 * Generates an authentic 1024x1024 plump rounded single-crochet cotton pebble texture set
 * (albedo + bump + Sobel normal + high-roughness + smooth vertex displacement + subtle AO map).
 * Every stitch is a puffy, softly rounded horizontal cotton pebble loop with delicate
 * diagonal 2-ply twist shading and handmade organic wobble (zero pointy triangles or waffle grids).
 */
export function createTwistedCrochetBundle(
  palette: TwistedCrochetPalette,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): CrochetTextureBundle | null {
  if (typeof document === "undefined") return null;

  let cached = crochetCanvasCache.get(palette.key);
  if (!cached) {
    const size = 1024;
    const dispSize = 256;
    const aoSize = 512;
    const cols = palette.cols ?? 16;
    const rows = palette.rows ?? 16;
    const cellW = size / cols;
    const cellH = size / rows;
    const rand = mulberry32(palette.seed ?? 42019);

    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    const dispCanvas = document.createElement("canvas");
    const aoCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;
    dispCanvas.width = dispCanvas.height = dispSize;
    aoCanvas.width = aoCanvas.height = aoSize;

    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    const rCtx = roughCanvas.getContext("2d");
    const dCtx = dispCanvas.getContext("2d");
    const aoCtx = aoCanvas.getContext("2d");
    if (!aCtx || !bCtx || !rCtx || !dCtx || !aoCtx) return null;

    // Warm soft shadow valley base (cozy crochet depth, never harsh black voids)
    aCtx.fillStyle = palette.creviceHex;
    aCtx.fillRect(0, 0, size, size);
    if (palette.lowerHalf) {
      const splitY = Math.round(size * palette.lowerHalf.splitRowFraction);
      aCtx.fillStyle = palette.lowerHalf.creviceHex;
      aCtx.fillRect(0, splitY, size, size - splitY);
    }

    bCtx.fillStyle = "#1E1E1E";
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#F6F6F6"; // ultra-matte crevices
    rCtx.fillRect(0, 0, size, size);
    dCtx.fillStyle = "#282828";
    dCtx.fillRect(0, 0, dispSize, dispSize);
    aoCtx.fillStyle = "#B2B2B2"; // soft warm valley AO (~0.70)
    aoCtx.fillRect(0, 0, aoSize, aoSize);

    const dispScaleX = dispSize / size;
    const dispScaleY = dispSize / size;
    const aoScaleX = aoSize / size;
    const aoScaleY = aoSize / size;

    // Pre-generate seamless-wrapping handmade organic stitch wobble
    const jitterGrid: Array<{
      dx: number;
      dy: number;
      wScale: number;
      hScale: number;
      tilt: number;
      tonePick: number;
    }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        jitterGrid.push({
          dx: (rand() - 0.5) * cellW * 0.08,
          dy: (rand() - 0.5) * cellH * 0.075,
          wScale: 0.94 + rand() * 0.12,
          hScale: 0.94 + rand() * 0.12,
          tilt: (rand() - 0.5) * 0.1,
          tonePick: rand(),
        });
      }
    }

    for (let row = 0; row < rows; row++) {
      const rowFrac = (row + 0.5) / rows;
      const useLower =
        palette.lowerHalf && rowFrac >= palette.lowerHalf.splitRowFraction;

      const baseTone = useLower ? palette.lowerHalf!.baseHex : palette.baseHex;
      const warmTone = useLower ? palette.lowerHalf!.warmHex : palette.warmHex;
      const hiTone = useLower
        ? palette.lowerHalf!.highlightHex
        : palette.highlightHex;
      const crevTone = useLower
        ? palette.lowerHalf!.creviceHex
        : palette.creviceHex;

      // Subtle half-stitch stagger matching continuous spiral amigurumi rounds
      const stagger = (row % 2) * (cellW * 0.24);
      const baseY = (row + 0.5) * cellH;

      // Gentle horizontal groove between crochet rows
      aCtx.fillStyle = "rgba(0,0,0,0.085)";
      aCtx.fillRect(0, row * cellH - 1.5, size, 3);

      for (let col = -1; col <= cols; col++) {
        const wCol = ((col % cols) + cols) % cols;
        const jit = jitterGrid[row * cols + wCol];
        const cx = (col + 0.5) * cellW + stagger + jit.dx;
        const cy = baseY + jit.dy;
        const sw = cellW * jit.wScale;
        const sh = cellH * jit.hScale;

        const stitchColor =
          jit.tonePick < 0.34
            ? warmTone
            : jit.tonePick > 0.72
              ? hiTone
              : baseTone;

        // 1) Plump puffy rounded cotton pebble core (fills the stitch cell softly!)
        aCtx.save();
        aCtx.translate(cx, cy);
        aCtx.rotate(jit.tilt);

        const pebbleRx = sw * 0.48;
        const pebbleRy = sh * 0.44;
        const pGrad = aCtx.createRadialGradient(
          -pebbleRx * 0.18,
          -pebbleRy * 0.26,
          pebbleRx * 0.08,
          0,
          pebbleRy * 0.08,
          pebbleRx * 1.15
        );
        pGrad.addColorStop(0, hiTone);
        pGrad.addColorStop(0.45, stitchColor);
        pGrad.addColorStop(0.84, warmTone);
        pGrad.addColorStop(1, crevTone);
        aCtx.fillStyle = pGrad;
        aCtx.beginPath();
        aCtx.ellipse(0, 0, pebbleRx, pebbleRy, 0, 0, Math.PI * 2);
        aCtx.fill();

        // 2) Delicate diagonal 2-ply cotton twist fibers curving across the plump pebble
        aCtx.save();
        aCtx.beginPath();
        aCtx.ellipse(0, 0, pebbleRx * 0.94, pebbleRy * 0.92, 0, 0, Math.PI * 2);
        aCtx.clip();

        // Left-tucked & right-tucked plump crochet loop pillows meeting softly in the middle
        aCtx.strokeStyle = crevTone;
        aCtx.globalAlpha = 0.22;
        aCtx.lineWidth = Math.max(1.5, sw * 0.055);
        aCtx.beginPath();
        aCtx.moveTo(-pebbleRx * 0.04, -pebbleRy * 0.72);
        aCtx.quadraticCurveTo(0, 0, -pebbleRx * 0.02, pebbleRy * 0.78);
        aCtx.stroke();

        // 2-ply twisted cotton grooves wrapped diagonally across the stitch
        const plyOffsets = [-0.56, -0.18, 0.2, 0.56];
        for (const pOff of plyOffsets) {
          const px = pOff * pebbleRx;
          aCtx.strokeStyle = crevTone;
          aCtx.globalAlpha = 0.24;
          aCtx.lineWidth = Math.max(1.4, sw * 0.05);
          aCtx.beginPath();
          aCtx.moveTo(px - pebbleRx * 0.22, -pebbleRy * 0.95);
          aCtx.quadraticCurveTo(px + pebbleRx * 0.06, 0, px + pebbleRx * 0.26, pebbleRy * 0.95);
          aCtx.stroke();

          aCtx.strokeStyle = hiTone;
          aCtx.globalAlpha = 0.34;
          aCtx.lineWidth = Math.max(1.2, sw * 0.045);
          aCtx.beginPath();
          aCtx.moveTo(px - pebbleRx * 0.14, -pebbleRy * 0.95);
          aCtx.quadraticCurveTo(px + pebbleRx * 0.14, 0, px + pebbleRx * 0.34, pebbleRy * 0.95);
          aCtx.stroke();
        }
        aCtx.restore();
        aCtx.restore();

        // 3) Soft plump horizontal top chain loop tucked neatly along top of pebble (~)
        const ridgeY = cy - sh * 0.3;
        drawTwistedYarnStrand(
          aCtx,
          bCtx,
          cx - sw * 0.42,
          ridgeY + sh * 0.06,
          cx,
          ridgeY - sh * 0.12,
          cx + sw * 0.42,
          ridgeY + sh * 0.06,
          sh * 0.27,
          stitchColor,
          hiTone,
          crevTone,
          3
        );

        // 4) Smooth pillowy dome heightfield for normalMap (no harsh waffle edges!)
        bCtx.save();
        bCtx.translate(cx, cy);
        bCtx.rotate(jit.tilt);
        const bRad = Math.max(pebbleRx, pebbleRy);
        const bGrad = bCtx.createRadialGradient(
          0,
          -pebbleRy * 0.08,
          bRad * 0.05,
          0,
          0,
          bRad * 1.05
        );
        bGrad.addColorStop(0, "#F5F5F5");
        bGrad.addColorStop(0.55, "#CCCCCC");
        bGrad.addColorStop(0.84, "#747474");
        bGrad.addColorStop(1, "rgba(30,30,30,0)");
        bCtx.fillStyle = bGrad;
        bCtx.beginPath();
        bCtx.ellipse(0, 0, pebbleRx * 0.96, pebbleRy * 0.92, 0, 0, Math.PI * 2);
        bCtx.fill();

        // Subtle diagonal 2-ply micro-groove in heightfield
        bCtx.strokeStyle = "rgba(52,52,52,0.32)";
        bCtx.lineWidth = Math.max(1.2, sw * 0.045);
        for (const pOff of [-0.36, 0.02, 0.4]) {
          const px = pOff * pebbleRx;
          bCtx.beginPath();
          bCtx.moveTo(px - pebbleRx * 0.16, -pebbleRy * 0.7);
          bCtx.lineTo(px + pebbleRx * 0.2, pebbleRy * 0.7);
          bCtx.stroke();
        }
        bCtx.restore();

        // 5) Soft stitch-crest roughness relief (yarn tops ~0.92, valleys ~0.98)
        rCtx.fillStyle = "#ECECEC";
        rCtx.beginPath();
        rCtx.ellipse(cx, cy, pebbleRx * 0.85, pebbleRy * 0.82, jit.tilt, 0, Math.PI * 2);
        rCtx.fill();

        // 6) Smooth rounded dome in vertex displacement map (real puffy silhouette!)
        const dCx = cx * dispScaleX;
        const dCy = cy * dispScaleY;
        const dRad = Math.max(sw * dispScaleX, sh * dispScaleY) * 0.54;
        const dGrad = dCtx.createRadialGradient(dCx, dCy, 0.5, dCx, dCy, dRad);
        dGrad.addColorStop(0, "#FFFFFF");
        dGrad.addColorStop(0.62, "#BEBEBE");
        dGrad.addColorStop(1, "rgba(40,40,40,0)");
        dCtx.fillStyle = dGrad;
        dCtx.beginPath();
        dCtx.arc(dCx, dCy, dRad, 0, Math.PI * 2);
        dCtx.fill();

        // 7) Soft Ambient Occlusion map (bright puffy pebble centers, warm shaded valleys)
        const aoCx = cx * aoScaleX;
        const aoCy = cy * aoScaleY;
        const aoRad = Math.max(sw * aoScaleX, sh * aoScaleY) * 0.52;
        const aoGrad = aoCtx.createRadialGradient(aoCx, aoCy, 1, aoCx, aoCy, aoRad);
        aoGrad.addColorStop(0, "#FFFFFF");
        aoGrad.addColorStop(0.66, "#EAEAEA");
        aoGrad.addColorStop(1, "rgba(156,156,156,0)");
        aoCtx.fillStyle = aoGrad;
        aoCtx.beginPath();
        aoCtx.arc(aoCx, aoCy, aoRad, 0, Math.PI * 2);
        aoCtx.fill();
      }
    }

    // Scatter fine wispy cotton stray fibers across yarn surface for tactile close-up realism
    aCtx.save();
    aCtx.lineCap = "round";
    for (let i = 0; i < 1800; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 5 + rand() * 12;
      const useLower =
        palette.lowerHalf && fy / size >= palette.lowerHalf.splitRowFraction;
      aCtx.strokeStyle =
        i % 3 === 0
          ? useLower
            ? palette.lowerHalf!.creviceHex
            : palette.creviceHex
          : useLower
            ? palette.lowerHalf!.highlightHex
            : palette.highlightHex;
      aCtx.globalAlpha = i % 3 === 0 ? 0.09 : 0.17;
      aCtx.lineWidth = 0.75 + rand() * 0.7;
      aCtx.beginPath();
      aCtx.moveTo(fx, fy);
      aCtx.quadraticCurveTo(
        fx + Math.cos(ang + 0.35) * (len * 0.5),
        fy + Math.sin(ang + 0.35) * (len * 0.5),
        fx + Math.cos(ang) * len,
        fy + Math.sin(ang) * len
      );
      aCtx.stroke();
    }
    aCtx.restore();

    const normalCanvas = buildNormalCanvasFromHeight(
      bumpCanvas,
      palette.normalStrength ?? 3.6,
      512
    );

    cached = {
      albedo: albedoCanvas,
      bump: bumpCanvas,
      normal: normalCanvas,
      roughness: roughCanvas,
      displacement: dispCanvas,
      ao: aoCanvas,
    };
    crochetCanvasCache.set(palette.key, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, repeatX, repeatY, maxAnisotropy, true),
    bump: configureTexture(cached.bump, repeatX, repeatY, maxAnisotropy, false),
    normal: configureTexture(cached.normal, repeatX, repeatY, maxAnisotropy, false),
    roughness: configureTexture(
      cached.roughness,
      repeatX,
      repeatY,
      maxAnisotropy,
      false
    ),
    displacement: configureTexture(
      cached.displacement,
      repeatX,
      repeatY,
      maxAnisotropy,
      false
    ),
    ao: cached.ao
      ? configureTexture(cached.ao, repeatX, repeatY, maxAnisotropy, false)
      : undefined,
  };
}

/**
 * Generates a high-resolution 1024x1024 flush concentric coiled-spiral crochet earcup disc
 * (turquoise outer rope -> cobalt mid coil -> sky-cyan inner spiral rounds with individual
 * twisted yarn stitch wraps & deep stitch grooves). Replaces the old detached cyan ring!
 */
export function createCoiledSpiralEarcupBundle(
  maxAnisotropy: number
): CrochetTextureBundle | null {
  if (typeof document === "undefined") return null;

  const cacheKey = "coiled-spiral-earcup-1024";
  let cached = crochetCanvasCache.get(cacheKey);

  if (!cached) {
    const size = 1024;
    const dispSize = 256;
    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    const dispCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;
    dispCanvas.width = dispCanvas.height = dispSize;

    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    const rCtx = roughCanvas.getContext("2d");
    const dCtx = dispCanvas.getContext("2d");
    if (!aCtx || !bCtx || !rCtx || !dCtx) return null;

    const cx = size / 2;
    const cy = size / 2;
    const rand = mulberry32(99173);

    aCtx.fillStyle = "#12294D";
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#181818";
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#F6F6F6";
    rCtx.fillRect(0, 0, size, size);
    dCtx.fillStyle = "#262626";
    dCtx.fillRect(0, 0, dispSize, dispSize);

    // Finer concentric coiled-spiral crochet rounds from outside -> center matching fine-gauge body
    const rounds = [
      { r: 482, color: "#1E4282", hi: "#3A64AB", dark: "#122952", w: 42, stitches: 62 },
      { r: 440, color: "#25B5D6", hi: "#5EE0F8", dark: "#146B84", w: 41, stitches: 56 },
      { r: 398, color: "#36CBE8", hi: "#78E8FA", dark: "#1B7E99", w: 40, stitches: 50 },
      { r: 356, color: "#2A72B2", hi: "#529CE0", dark: "#184673", w: 40, stitches: 45 },
      { r: 314, color: "#3EA2D4", hi: "#74CAF0", dark: "#1E5B80", w: 39, stitches: 40 },
      { r: 272, color: "#58C4DE", hi: "#90E6F6", dark: "#24728A", w: 38, stitches: 34 },
      { r: 230, color: "#2F80BA", hi: "#5EAAE0", dark: "#194C74", w: 38, stitches: 29 },
      { r: 188, color: "#4EB4DA", hi: "#84D8F4", dark: "#226885", w: 37, stitches: 24 },
      { r: 146, color: "#62CEE4", hi: "#9CEBF9", dark: "#277A90", w: 36, stitches: 19 },
      { r: 105, color: "#3C90C0", hi: "#70BAE4", dark: "#1C567A", w: 34, stitches: 14 },
      { r: 65, color: "#58BED8", hi: "#90E0F2", dark: "#236D85", w: 32, stitches: 10 },
      { r: 28, color: "#3286B5", hi: "#68B4DC", dark: "#1A4F72", w: 28, stitches: 6 },
    ];

    for (const round of rounds) {
      // Spiral crevice bed
      aCtx.strokeStyle = round.dark;
      aCtx.lineWidth = round.w + 10;
      aCtx.beginPath();
      aCtx.arc(cx, cy, round.r, 0, Math.PI * 2);
      aCtx.stroke();

      // Draw plump crocheted stitches all the way around this spiral round
      for (let s = 0; s < round.stitches; s++) {
        const a0 = (s / round.stitches) * Math.PI * 2;
        const a1 = ((s + 0.92) / round.stitches) * Math.PI * 2;
        const aMid = (a0 + a1) * 0.5;
        const jitterR = (rand() - 0.5) * 4.5;
        const rr = round.r + jitterR;

        const x0 = cx + Math.cos(a0) * rr;
        const y0 = cy + Math.sin(a0) * rr;
        const xm = cx + Math.cos(aMid) * (rr + 3.5);
        const ym = cy + Math.sin(aMid) * (rr + 3.5);
        const x1 = cx + Math.cos(a1) * rr;
        const y1 = cy + Math.sin(a1) * rr;

        drawTwistedYarnStrand(
          aCtx,
          bCtx,
          x0,
          y0,
          xm,
          ym,
          x1,
          y1,
          round.w * 0.72,
          round.color,
          round.hi,
          round.dark,
          3
        );

        // Radial stitch notch between adjacent loops
        const nx0 = cx + Math.cos(a0) * (rr - round.w * 0.48);
        const ny0 = cy + Math.sin(a0) * (rr - round.w * 0.48);
        const nx1 = cx + Math.cos(a0) * (rr + round.w * 0.48);
        const ny1 = cy + Math.sin(a0) * (rr + round.w * 0.48);

        aCtx.strokeStyle = round.dark;
        aCtx.lineWidth = 6;
        aCtx.beginPath();
        aCtx.moveTo(nx0, ny0);
        aCtx.lineTo(nx1, ny1);
        aCtx.stroke();

        bCtx.strokeStyle = "#222222";
        bCtx.lineWidth = 7;
        bCtx.beginPath();
        bCtx.moveTo(nx0, ny0);
        bCtx.lineTo(nx1, ny1);
        bCtx.stroke();
      }

      // Smooth concentric ridge in displacement canvas
      dCtx.strokeStyle = "#E6E6E6";
      dCtx.lineWidth = (round.w * 0.65) * (dispSize / size);
      dCtx.beginPath();
      dCtx.arc(dispSize / 2, dispSize / 2, round.r * (dispSize / size), 0, Math.PI * 2);
      dCtx.stroke();
    }

    // Center yarn knot button
    aCtx.fillStyle = "#5BC4DC";
    aCtx.beginPath();
    aCtx.arc(cx, cy, 18, 0, Math.PI * 2);
    aCtx.fill();

    // Fine stray cotton fibers around the coiled spiral
    aCtx.save();
    for (let i = 0; i < 700; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 5 + rand() * 10;
      aCtx.strokeStyle = i % 2 === 0 ? "#AEEFF9" : "#6AA5DB";
      aCtx.globalAlpha = 0.14;
      aCtx.lineWidth = 0.9;
      aCtx.beginPath();
      aCtx.moveTo(fx, fy);
      aCtx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      aCtx.stroke();
    }
    aCtx.restore();

    const normalCanvas = buildNormalCanvasFromHeight(bumpCanvas, 3.4, 512);
    cached = {
      albedo: albedoCanvas,
      bump: bumpCanvas,
      normal: normalCanvas,
      roughness: roughCanvas,
      displacement: dispCanvas,
    };
    crochetCanvasCache.set(cacheKey, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, 1, 1, maxAnisotropy, true),
    bump: configureTexture(cached.bump, 1, 1, maxAnisotropy, false),
    normal: configureTexture(cached.normal, 1, 1, maxAnisotropy, false),
    roughness: configureTexture(cached.roughness, 1, 1, maxAnisotropy, false),
    displacement: configureTexture(cached.displacement, 1, 1, maxAnisotropy, false),
  };
}

/**
 * Generates high-detail 512x512 fuzzy speckled charcoal or dark-navy wool felt
 * (roughness 1.0, dense crisscrossing fibers + fine lint flecks, zero glossy specular).
 */
export function createSpeckledWoolFeltBundle(
  key: string,
  baseHex: string,
  fiberLightHex: string,
  fiberDarkHex: string,
  speckleHex: string,
  maxAnisotropy: number
): SimpleSurfaceBundle | null {
  if (typeof document === "undefined") return null;

  let cached = simpleCanvasCache.get(key);
  if (!cached) {
    const size = 512;
    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = size;
    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    if (!aCtx || !bCtx) return null;

    const rand = mulberry32(key.length * 7331 + 19);

    aCtx.fillStyle = baseHex;
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#7D7D7D";
    bCtx.fillRect(0, 0, size, size);

    // Subtle matte felt tonal clouds
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 16 + rand() * 34;
      aCtx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.05)";
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();
    }

    // Dense crisscrossing wool felt hairs + matte heightfield
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 4 + rand() * 10;

      aCtx.strokeStyle =
        i % 9 === 0 ? speckleHex : i % 3 === 0 ? fiberLightHex : fiberDarkHex;
      aCtx.globalAlpha = i % 9 === 0 ? 0.22 : i % 3 === 0 ? 0.16 : 0.28;
      aCtx.lineWidth = i % 9 === 0 ? 0.85 : 1.05;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.quadraticCurveTo(
        x + Math.cos(ang + 0.4) * (len * 0.5),
        y + Math.sin(ang + 0.4) * (len * 0.5),
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len
      );
      aCtx.stroke();

      const shade = 70 + Math.floor(rand() * 115);
      bCtx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.lineWidth = 1.25;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      bCtx.stroke();
    }
    aCtx.globalAlpha = 1;

    // Fine wool felt micro-specks
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      aCtx.fillStyle = speckleHex;
      aCtx.globalAlpha = 0.18 + rand() * 0.16;
      aCtx.beginPath();
      aCtx.arc(x, y, 0.7 + rand() * 1.1, 0, Math.PI * 2);
      aCtx.fill();
    }
    aCtx.globalAlpha = 1;

    const normalCanvas = buildNormalCanvasFromHeight(bumpCanvas, 2.2, 256);
    cached = { albedo: albedoCanvas, bump: bumpCanvas, normal: normalCanvas };
    simpleCanvasCache.set(key, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, 2, 2, maxAnisotropy, true),
    bump: configureTexture(cached.bump, 2, 2, maxAnisotropy, false),
    normal: cached.normal
      ? configureTexture(cached.normal, 2, 2, maxAnisotropy, false)
      : undefined,
  };
}

/**
 * Generates crisp 512x512 horizontal satin-stitch embroidery floss texture
 * (fine parallel matte embroidery threads & stitch valleys, zero glossy plastic).
 */
export function createSatinStitchEmbroideryBundle(
  key: string,
  baseHex: string,
  brightHex: string,
  shadeHex: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): SimpleSurfaceBundle | null {
  if (typeof document === "undefined") return null;

  let cached = simpleCanvasCache.get(key);
  if (!cached) {
    const size = 512;
    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = size;
    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    if (!aCtx || !bCtx) return null;

    const rand = mulberry32(key.length * 1013 + 7);

    aCtx.fillStyle = shadeHex;
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#222222";
    bCtx.fillRect(0, 0, size, size);

    // Tightly packed horizontal satin-stitch embroidery floss threads with delicate hand-sewn wobble
    const threadPitch = 10;
    for (let y = -12; y < size + 12; y += threadPitch) {
      const jitter = (rand() - 0.5) * 1.4;
      const bow = (rand() - 0.5) * 4.5;

      // Soft valley shadow between horizontal satin floss rows
      aCtx.strokeStyle = shadeHex;
      aCtx.lineWidth = 2.6;
      aCtx.beginPath();
      aCtx.moveTo(0, y + jitter);
      aCtx.quadraticCurveTo(size * 0.5, y + jitter + bow, size, y + jitter);
      aCtx.stroke();

      // Main matte satin embroidery thread
      aCtx.strokeStyle = baseHex;
      aCtx.lineWidth = 6.2;
      aCtx.beginPath();
      aCtx.moveTo(0, y + 4.2 + jitter);
      aCtx.quadraticCurveTo(size * 0.5, y + 4.2 + jitter + bow, size, y + 4.2 + jitter);
      aCtx.stroke();

      // Soft spun-thread crest highlight filament
      aCtx.strokeStyle = brightHex;
      aCtx.globalAlpha = 0.48;
      aCtx.lineWidth = 2.0;
      aCtx.beginPath();
      aCtx.moveTo(0, y + 3.0 + jitter);
      aCtx.quadraticCurveTo(size * 0.5, y + 3.0 + jitter + bow, size, y + 3.0 + jitter);
      aCtx.stroke();
      aCtx.globalAlpha = 1;

      // Matching bump ridge
      bCtx.strokeStyle = "#F0F0F0";
      bCtx.lineWidth = 5.8;
      bCtx.beginPath();
      bCtx.moveTo(0, y + 4.2 + jitter);
      bCtx.quadraticCurveTo(size * 0.5, y + 4.2 + jitter + bow, size, y + 4.2 + jitter);
      bCtx.stroke();
    }

    // Subtle spun floss micro-grain across threads so it reads as soft cotton embroidery, not plastic
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      aCtx.fillStyle = i % 2 === 0 ? brightHex : shadeHex;
      aCtx.globalAlpha = 0.16;
      aCtx.fillRect(x, y, 4 + rand() * 8, 1.3);
    }
    aCtx.globalAlpha = 1;

    const normalCanvas = buildNormalCanvasFromHeight(bumpCanvas, 3.6, 256);
    cached = { albedo: albedoCanvas, bump: bumpCanvas, normal: normalCanvas };
    simpleCanvasCache.set(key, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, repeatX, repeatY, maxAnisotropy, true),
    bump: configureTexture(cached.bump, repeatX, repeatY, maxAnisotropy, false),
    normal: cached.normal
      ? configureTexture(cached.normal, repeatX, repeatY, maxAnisotropy, false)
      : undefined,
  };
}

/**
 * Generates tightly wound diagonal light-grey cotton cord texture for the U-yoke & stem
 * (completely matte, zero chrome metal).
 */
export function createWrappedCottonCordBundle(
  maxAnisotropy: number
): CrochetTextureBundle | null {
  if (typeof document === "undefined") return null;

  const cacheKey = "wrapped-cotton-cord-512";
  let cached = crochetCanvasCache.get(cacheKey);

  if (!cached) {
    const size = 512;
    const dispSize = 128;
    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    const dispCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;
    dispCanvas.width = dispCanvas.height = dispSize;

    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    const rCtx = roughCanvas.getContext("2d");
    const dCtx = dispCanvas.getContext("2d");
    if (!aCtx || !bCtx || !rCtx || !dCtx) return null;

    aCtx.fillStyle = "#7D8B99";
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#3E3E3E";
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#F5F5F5";
    rCtx.fillRect(0, 0, size, size);
    dCtx.fillStyle = "#686868";
    dCtx.fillRect(0, 0, dispSize, dispSize);

    const strandStep = 14;
    for (let x = -size; x < size * 2; x += strandStep) {
      aCtx.strokeStyle = "#485460";
      aCtx.lineWidth = 3.5;
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x + 92, size);
      aCtx.stroke();

      aCtx.strokeStyle = "#A2AEB9";
      aCtx.lineWidth = 6.2;
      aCtx.beginPath();
      aCtx.moveTo(x + 5.5, 0);
      aCtx.lineTo(x + 97.5, size);
      aCtx.stroke();

      aCtx.strokeStyle = "#C0CBD6";
      aCtx.lineWidth = 1.6;
      aCtx.beginPath();
      aCtx.moveTo(x + 4.8, 0);
      aCtx.lineTo(x + 96.8, size);
      aCtx.stroke();

      bCtx.strokeStyle = "#1E1E1E";
      bCtx.lineWidth = 3.8;
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x + 92, size);
      bCtx.stroke();

      bCtx.strokeStyle = "#EEEEEE";
      bCtx.lineWidth = 6.5;
      bCtx.beginPath();
      bCtx.moveTo(x + 5.5, 0);
      bCtx.lineTo(x + 97.5, size);
      bCtx.stroke();
    }

    const normalCanvas = buildNormalCanvasFromHeight(bumpCanvas, 3.8, 256);
    cached = {
      albedo: albedoCanvas,
      bump: bumpCanvas,
      normal: normalCanvas,
      roughness: roughCanvas,
      displacement: dispCanvas,
    };
    crochetCanvasCache.set(cacheKey, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, 10, 2, maxAnisotropy, true),
    bump: configureTexture(cached.bump, 10, 2, maxAnisotropy, false),
    normal: configureTexture(cached.normal, 10, 2, maxAnisotropy, false),
    roughness: configureTexture(cached.roughness, 10, 2, maxAnisotropy, false),
    displacement: configureTexture(cached.displacement, 10, 2, maxAnisotropy, false),
  };
}

/**
 * Generates soft matte plush golden-mustard velour/fleece texture for the base ring.
 */
export function createVelourFleeceBundle(
  maxAnisotropy: number
): SimpleSurfaceBundle | null {
  if (typeof document === "undefined") return null;

  const cacheKey = "mustard-velour-512";
  let cached = simpleCanvasCache.get(cacheKey);
  if (!cached) {
    const size = 512;
    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = size;
    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    if (!aCtx || !bCtx) return null;

    const rand = mulberry32(55213);
    aCtx.fillStyle = "#D4A349";
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#808080";
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 5 + rand() * 14;
      aCtx.fillStyle =
        i % 2 === 0 ? "rgba(238, 202, 122, 0.18)" : "rgba(154, 106, 30, 0.2)";
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();

      const s = i % 2 === 0 ? 158 : 96;
      bCtx.fillStyle = `rgba(${s},${s},${s},0.34)`;
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Subtle fleece seam line
    aCtx.strokeStyle = "rgba(128, 86, 22, 0.35)";
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(size * 0.5, 0);
    aCtx.lineTo(size * 0.5, size);
    aCtx.stroke();

    cached = { albedo: albedoCanvas, bump: bumpCanvas };
    simpleCanvasCache.set(cacheKey, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, 5, 2, maxAnisotropy, true),
    bump: configureTexture(cached.bump, 5, 2, maxAnisotropy, false),
  };
}

/**
 * Generates radial coiled orange-coral yarn knot texture for the two lower buttons.
 */
export function createCoralYarnKnotBundle(
  maxAnisotropy: number
): SimpleSurfaceBundle | null {
  if (typeof document === "undefined") return null;

  const cacheKey = "coral-yarn-knot-256";
  let cached = simpleCanvasCache.get(cacheKey);
  if (!cached) {
    const size = 256;
    const albedoCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    albedoCanvas.width = bumpCanvas.width = size;
    albedoCanvas.height = bumpCanvas.height = size;
    const aCtx = albedoCanvas.getContext("2d");
    const bCtx = bumpCanvas.getContext("2d");
    if (!aCtx || !bCtx) return null;

    const cx = size / 2;
    const cy = size / 2;
    aCtx.fillStyle = "#B8491B";
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#2E2E2E";
    bCtx.fillRect(0, 0, size, size);

    const knotRings = [108, 76, 44, 18];
    for (const r of knotRings) {
      aCtx.strokeStyle = "#8C330F";
      aCtx.lineWidth = 28;
      aCtx.beginPath();
      aCtx.arc(cx, cy, r, 0, Math.PI * 2);
      aCtx.stroke();

      aCtx.strokeStyle = "#E0682F";
      aCtx.lineWidth = 20;
      aCtx.beginPath();
      aCtx.arc(cx, cy, r, 0, Math.PI * 2);
      aCtx.stroke();

      aCtx.strokeStyle = "#F4945F";
      aCtx.lineWidth = 6;
      aCtx.beginPath();
      aCtx.arc(cx - 2, cy - 2, r, 0, Math.PI * 2);
      aCtx.stroke();

      bCtx.strokeStyle = "#EAEAEA";
      bCtx.lineWidth = 20;
      bCtx.beginPath();
      bCtx.arc(cx, cy, r, 0, Math.PI * 2);
      bCtx.stroke();
    }

    // Radial satin stitch grooves
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      aCtx.strokeStyle = "rgba(116, 38, 10, 0.5)";
      aCtx.lineWidth = 3.2;
      aCtx.beginPath();
      aCtx.moveTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
      aCtx.lineTo(cx + Math.cos(ang) * 124, cy + Math.sin(ang) * 124);
      aCtx.stroke();
    }

    const normalCanvas = buildNormalCanvasFromHeight(bumpCanvas, 3.4, 128);
    cached = { albedo: albedoCanvas, bump: bumpCanvas, normal: normalCanvas };
    simpleCanvasCache.set(cacheKey, cached);
  }

  return {
    albedo: configureTexture(cached.albedo, 1, 1, maxAnisotropy, true),
    bump: configureTexture(cached.bump, 1, 1, maxAnisotropy, false),
    normal: cached.normal
      ? configureTexture(cached.normal, 1, 1, maxAnisotropy, false)
      : undefined,
  };
}

/**
 * Builds a seamless 256x256 cotton-fiber alpha noise canvas for our Wool Fuzz Shell Shader.
 */
function getWoolFuzzAlphaCanvas(): HTMLCanvasElement {
  if (fuzzNoiseCanvasCache) return fuzzNoiseCanvasCache;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const rand = mulberry32(88421);
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, size, size);

  // Sparse crisp micro-tufts & curved wool strands so shells read as real fuzzy cotton hairs!
  ctx.lineCap = "round";
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 3 + rand() * 8;
    const bright = 140 + Math.floor(rand() * 115);
    ctx.strokeStyle = `rgb(${bright},${bright},${bright})`;
    ctx.lineWidth = 0.9 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(ang + 0.5) * (len * 0.5),
      y + Math.sin(ang + 0.5) * (len * 0.5),
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    ctx.stroke();

    // Fine tuft tip dot
    ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + rand() * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  fuzzNoiseCanvasCache = canvas;
  return canvas;
}

/**
 * Lightweight custom GLSL Wool-Fuzz Shell ShaderMaterial (60fps friendly).
 * Inflates a mesh gently outward along vertex normals and renders delicate rim-lit
 * fuzzy cotton fibers fading smoothly via Fresnel edge falloff — zero muddy haze on front!
 */
export function createWoolFuzzShellMaterial(
  tintHex: string,
  shellIndex: number,
  totalShells: number,
  uvTile: number,
  maxAnisotropy: number
): { material: THREE.ShaderMaterial; fuzzTexture: THREE.CanvasTexture } {
  const fuzzCanvas = getWoolFuzzAlphaCanvas();
  const fuzzTexture = configureTexture(
    fuzzCanvas,
    uvTile,
    uvTile,
    maxAnisotropy,
    false
  );

  // Layer fraction 0..1 from inner shell -> outer airy tip shell (subtle backing behind real 3D LineSegments!)
  const layerT = (shellIndex + 1) / Math.max(1, totalShells);
  const shellOffset = 0.009 + shellIndex * 0.0095;
  const maxOpacity = Math.max(0.14, 0.3 - shellIndex * 0.09);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uFuzzMap: { value: fuzzTexture },
      uColor: { value: new THREE.Color(tintHex) },
      uRimWarm: { value: new THREE.Color("#FFE9C8") },
      uShellOffset: { value: shellOffset },
      uUvScale: { value: uvTile },
      uLayerT: { value: layerT },
      uOpacity: { value: maxOpacity },
    },
    vertexShader: /* glsl */ `
      uniform float uShellOffset;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec3 displaced = position + normal * uShellOffset;
        vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uFuzzMap;
      uniform vec3 uColor;
      uniform vec3 uRimWarm;
      uniform float uUvScale;
      uniform float uLayerT;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

        // Concentrate delicate fuzzy cotton hairs around grazing rim silhouette!
        float fresnel = pow(1.0 - ndotv, 1.6);
        float rimMask = smoothstep(0.18, 0.88, fresnel);

        // Sample crisp procedural cotton strand alpha
        vec2 tiledUv = vUv * uUvScale + vec2(uLayerT * 0.37, uLayerT * 0.23);
        float fiber = texture2D(uFuzzMap, tiledUv).r;
        float strandAlpha = smoothstep(0.28 + uLayerT * 0.24, 0.9, fiber);

        float alpha = strandAlpha * rimMask * uOpacity;
        if (alpha < 0.025) discard;

        // Catch warm keylight & soft backlight on grazing fuzz fibers
        vec3 keyDir = normalize(vec3(0.45, 0.65, 0.6));
        float keyCatch = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);
        vec3 finalCol = mix(uColor * 0.85, mix(uColor, uRimWarm, 0.42), keyCatch * 0.75 + fresnel * 0.25);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  return { material, fuzzTexture };
}

/**
 * Generates real 3D curved stray wool micro-fibers (`THREE.LineSegments`) sprouting
 * 2-5mm outward along the surface normals of a crocheted mesh.
 * Each hair is a 2-segment curved fiber with soft vertex-color root->tip rim lighting,
 * delivering authentic hand-crocheted fuzzy silhouette hairs at 60fps in a single draw call!
 */
export function createStrayWoolFuzzLines(
  sourceGeo: THREE.BufferGeometry,
  rootHex: string,
  tipHex: string,
  fiberCount: number,
  minLen: number,
  maxLen: number,
  seed: number,
  opacity = 0.42
): { geometry: THREE.BufferGeometry; material: THREE.LineBasicMaterial } {
  const posAttr = sourceGeo.attributes.position;
  const normAttr = sourceGeo.attributes.normal;
  const rand = mulberry32(seed);

  const vertCount = posAttr ? posAttr.count : 0;
  const safeCount = vertCount > 0 ? fiberCount : 0;

  // 2 segments per curved micro-fiber -> 4 vertices (12 floats) per fiber
  const positions = new Float32Array(safeCount * 4 * 3);
  const colors = new Float32Array(safeCount * 4 * 3);

  const rootCol = new THREE.Color(rootHex);
  const midCol = rootCol.clone().lerp(new THREE.Color(tipHex), 0.58);
  const tipCol = new THREE.Color(tipHex);

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);

  let writeIdx = 0;
  for (let i = 0; i < safeCount; i++) {
    const vIdx = Math.floor(rand() * vertCount);
    p.fromBufferAttribute(posAttr, vIdx);
    if (normAttr) {
      n.fromBufferAttribute(normAttr, vIdx).normalize();
    } else {
      n.copy(p).normalize();
    }
    if (n.lengthSq() < 0.0001) n.set(0, 1, 0);

    // Build orthonormal tangent basis around vertex normal for organic micro-curl
    const ref = Math.abs(n.y) > 0.9 ? altRef : upRef;
    t1.crossVectors(n, ref).normalize();
    t2.crossVectors(n, t1).normalize();

    const len = minLen + rand() * (maxLen - minLen);
    const curlAngle = rand() * Math.PI * 2;
    const curlAmt = len * (0.35 + rand() * 0.55);
    const cx = Math.cos(curlAngle);
    const cy = Math.sin(curlAngle);

    // Base slightly tucked inside yarn surface so hairs never look detached
    const bx = p.x - n.x * 0.003;
    const by = p.y - n.y * 0.003;
    const bz = p.z - n.z * 0.003;

    // Midpoint curving gently outward
    const mx = p.x + n.x * (len * 0.58) + (t1.x * cx + t2.x * cy) * (curlAmt * 0.35);
    const my = p.y + n.y * (len * 0.58) + (t1.y * cx + t2.y * cy) * (curlAmt * 0.35);
    const mz = p.z + n.z * (len * 0.58) + (t1.z * cx + t2.z * cy) * (curlAmt * 0.35);

    // Wispy curled tip catching studio rim light
    const tx = p.x + n.x * len + (t1.x * cx + t2.x * cy) * curlAmt;
    const ty = p.y + n.y * len + (t1.y * cx + t2.y * cy) * curlAmt;
    const tz = p.z + n.z * len + (t1.z * cx + t2.z * cy) * curlAmt;

    // Segment 1: base -> mid
    positions[writeIdx] = bx;
    positions[writeIdx + 1] = by;
    positions[writeIdx + 2] = bz;
    colors[writeIdx] = rootCol.r;
    colors[writeIdx + 1] = rootCol.g;
    colors[writeIdx + 2] = rootCol.b;

    positions[writeIdx + 3] = mx;
    positions[writeIdx + 4] = my;
    positions[writeIdx + 5] = mz;
    colors[writeIdx + 3] = midCol.r;
    colors[writeIdx + 4] = midCol.g;
    colors[writeIdx + 5] = midCol.b;

    // Segment 2: mid -> tip
    positions[writeIdx + 6] = mx;
    positions[writeIdx + 7] = my;
    positions[writeIdx + 8] = mz;
    colors[writeIdx + 6] = midCol.r;
    colors[writeIdx + 7] = midCol.g;
    colors[writeIdx + 8] = midCol.b;

    positions[writeIdx + 9] = tx;
    positions[writeIdx + 10] = ty;
    positions[writeIdx + 11] = tz;
    colors[writeIdx + 9] = tipCol.r;
    colors[writeIdx + 10] = tipCol.g;
    colors[writeIdx + 11] = tipCol.b;

    writeIdx += 12;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  return { geometry, material };
}
