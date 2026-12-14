import * as THREE from "three";
import type { KuroEyeExpression, KuroFinishMode } from "./types";
import {
  createCoiledSpiralEarcupBundle,
  createCoralYarnKnotBundle,
  createSatinStitchEmbroideryBundle,
  createSpeckledWoolFeltBundle,
  createStrayWoolFuzzLines,
  createTwistedCrochetBundle,
  createWoolFuzzShellMaterial,
  createWrappedCottonCordBundle,
} from "./crochet-materials";
import {
  createPlushFurShellMesh,
  type PlushFurShellConfig,
  type PlushFurShellRig,
} from "./plush-fur";

export interface EyeExpressionNodes {
  normal: THREE.Group;
  squint: THREE.Group;
  dizzy: THREE.Group;
  starry: THREE.Group;
  happy: THREE.Group;
  sleepy: THREE.Group;
}

export interface KuroMascotRig {
  root: THREE.Group;
  micPivot: THREE.Group;
  bodyGroup: THREE.Group;
  headsetGroup: THREE.Group;
  catEarsGroup: THREE.Group;
  yokeGroup: THREE.Group;
  haloGroup: THREE.Group;
  sparksGroup: THREE.Group;
  eyesGroup: THREE.Group;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftEyeExpressions: EyeExpressionNodes;
  rightEyeExpressions: EyeExpressionNodes;
  smileGroup: THREE.Group;
  smileTubeMesh: THREE.Mesh;
  smileGlowMesh: THREE.Mesh;
  eyeMaterial: THREE.MeshStandardMaterial;
  eyeGlowMaterial: THREE.MeshBasicMaterial;
  smileMaterial: THREE.MeshStandardMaterial;
  smileGlowMaterial: THREE.MeshBasicMaterial;
  earcupAccentMaterial: THREE.MeshStandardMaterial;
  haloMaterial: THREE.MeshPhysicalMaterial;
  haloUnderGlowMaterial: THREE.MeshBasicMaterial;
  eqBarsMesh: THREE.InstancedMesh;
  eqBarBasePositions: Array<{ x: number; y: number; z: number; baseScale: number }>;
  smileBaseCurvePoints: THREE.Vector3[];
  setFinishMode: (mode: KuroFinishMode) => void;
  setEyeExpression: (expr: KuroEyeExpression) => void;
  dispose: () => void;
}

function createBrushedMetalTexture(
  maxAnisotropy: number
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 114 + Math.floor(Math.sin(y * 1.45) * 14 + (y % 5) * 4);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createSoftRadialGlowTexture(
  innerColor: string,
  midColor: string
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoundedRectShape(
  width: number,
  height: number,
  radius: number
): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createCatPointShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Gently concave base anchored cleanly to the outer half of the curving headband arch
  // (y=0 at center, sloping gently to -0.018 at Â±0.175 so corners hug the outer shoulder
  // with zero underside poke-through!)
  s.moveTo(-0.175, -0.018);
  s.quadraticCurveTo(-0.135, 0.145, -0.024, 0.258);
  s.quadraticCurveTo(0.0, 0.284, 0.024, 0.258);
  s.quadraticCurveTo(0.135, 0.145, 0.175, -0.018);
  s.quadraticCurveTo(0.0, 0.012, -0.175, -0.018);
  s.closePath();
  return s;
}

function createFourPointStarShape(outerR: number, innerR: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createDizzySpiralGeo(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.15;
  const samples = 24;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const theta = u * turns * Math.PI * 2;
    const r = 0.01 + u * 0.076;
    pts.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, 0.01));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 24, 0.013, 5, false);
}

function createSquintChevronGeo(side: -1 | 1): THREE.TubeGeometry {
  const tipX = -side * 0.056;
  const outerX = side * 0.056;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(outerX, 0.058, 0.01),
    new THREE.Vector3(tipX, 0.0, 0.016),
    new THREE.Vector3(outerX, -0.058, 0.01),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.018, 6, false);
}

/** Happy `^ ^` arched stitched eyes */
function createHappyArchGeo(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, -0.024, 0.01),
    new THREE.Vector3(-0.032, 0.042, 0.014),
    new THREE.Vector3(0.0, 0.06, 0.016),
    new THREE.Vector3(0.032, 0.042, 0.014),
    new THREE.Vector3(0.068, -0.024, 0.01),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.018, 6, false);
}

/** Sleepy `- -` cozy flat stitched eyes */
function createSleepyDashGeo(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.072, -0.004, 0.012),
    new THREE.Vector3(0.0, -0.016, 0.015),
    new THREE.Vector3(0.072, -0.004, 0.012),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.017, 6, false);
}

export function buildSmileCurvePoints(
  amplitudeScale = 1,
  smileLift = 1,
  phase = 0,
  targetPoints?: THREE.Vector3[]
): THREE.Vector3[] {
  const count = 21;
  const out = targetPoints ?? new Array<THREE.Vector3>(count);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const u = t * 2 - 1;
    const x = u * 0.255;
    const smileArch = (u * u - 0.52) * 0.078 * smileLift;
    const envelope = Math.pow(Math.max(0, 1 - u * u), 0.72);
    const wave =
      Math.cos(u * Math.PI * 2.25 + phase) * 0.03 * amplitudeScale * envelope;
    const y = smileArch + wave;
    const z = 0.012;
    if (out[i]) {
      out[i].set(x, y, z);
    } else {
      out[i] = new THREE.Vector3(x, y, z);
    }
  }
  return out;
}

/**
 * Remaps spherical-cap UVs radially from the cap apex (+Y) so concentric spiral
 * crochet textures map onto curved earcup faces with zero polar pinching.
 */
function applyPlanarRadialUvs(geo: THREE.BufferGeometry, maxRadius: number) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  const safeR = Math.max(0.001, maxRadius);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = 0.5 + (x / safeR) * 0.49;
    const v = 0.5 + (z / safeR) * 0.49;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

/**
 * Duplicates primary UV attribute into `uv2` so MeshPhysicalMaterial.aoMap renders cleanly.
 */
function ensureUv2(geo: THREE.BufferGeometry) {
  if (geo.attributes.uv && !geo.attributes.uv2) {
    geo.setAttribute("uv2", geo.attributes.uv);
  }
}

/**
 * Applies clean seam-free front-facing planar UVs centered at (0.5, 0.5) so felt visors
 * and horizontally embroidered eyes have zero vertical UV wrap seams.
 */
function applyFrontPlanarUvs(
  geo: THREE.BufferGeometry,
  width: number,
  height: number
) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  const invW = 1 / Math.max(0.001, width);
  const invH = 1 / Math.max(0.001, height);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, 0.5 + x * invW, 0.5 + y * invH);
  }
  uv.needsUpdate = true;
}

/**
 * Applies uniform world-scale triplanar UVs so extruded pieces (like cat ears & crown cuffs)
 * render tiny, uniform, completely unstretched single-crochet stitches on front, back, and bevel sides.
 */
function applyTriplanarScaleUvs(
  geo: THREE.BufferGeometry,
  worldUnitsPerTile: number
) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  if (!norm) geo.computeVertexNormals();
  const normalAttr = geo.attributes.normal;
  const invTile = 1 / Math.max(0.01, worldUnitsPerTile);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = normalAttr ? Math.abs(normalAttr.getX(i)) : 0;
    const ay = normalAttr ? Math.abs(normalAttr.getY(i)) : 0;
    const az = normalAttr ? Math.abs(normalAttr.getZ(i)) : 1;
    if (az >= ax && az >= ay) {
      uv.setXY(i, 0.5 + x * invTile, 0.5 + y * invTile);
    } else if (ax >= ay) {
      uv.setXY(i, 0.5 + z * invTile, 0.5 + y * invTile);
    } else {
      uv.setXY(i, 0.5 + x * invTile, 0.5 + z * invTile);
    }
  }
  uv.needsUpdate = true;
}

/**
 * Modulates TubeGeometry vertices radially along a 2-ply helical braid so yarn ropes,
 * visor frames, waist cords, and earcup spirals have authentic 3D twisted strand relief.
 */
function modulateHelicalBraidTube(
  geo: THREE.TubeGeometry,
  tubularSegs: number,
  radialSegs: number,
  twists: number,
  amp: number
) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  if (!pos || !norm) return;
  const stride = radialSegs + 1;
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * stride + j;
      if (idx >= pos.count) continue;
      const theta = (j / radialSegs) * Math.PI * 2;
      const braid =
        Math.sin(t * twists * Math.PI * 2 + theta * 2) * amp +
        Math.cos(t * twists * Math.PI * 4 - theta) * (amp * 0.25);
      pos.setXYZ(
        idx,
        pos.getX(idx) + norm.getX(idx) * braid,
        pos.getY(idx) + norm.getY(idx) * braid,
        pos.getZ(idx) + norm.getZ(idx) * braid
      );
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * Generates a closed smooth rounded-rectangle 3D curve that conforms tightly to the
 * curved front surface of the oatmeal capsule around the charcoal wool felt visor.
 */
function createCurvedVisorRopeCurve(
  width: number,
  height: number,
  radius: number,
  samples = 84,
  zFront = 0.562,
  zCurve = 0.145
): THREE.CatmullRomCurve3 {
  const shape = createRoundedRectShape(width, height, radius);
  const pts2d = shape.getSpacedPoints(samples);
  // Drop closing duplicate so CatmullRomCurve3(..., true) wraps smoothly without kink
  if (pts2d.length > 1) pts2d.pop();
  const pts3d = pts2d.map((p) => {
    const z = zFront - p.x * p.x * zCurve - p.y * p.y * 0.055;
    return new THREE.Vector3(p.x, 0.195 + p.y, z);
  });
  return new THREE.CatmullRomCurve3(pts3d, true, "centripetal");
}

/**
 * Builds a real 3D raised Archimedean spiral yarn coil hugging the curved outer face
 * of each knitted earcup dome (aligned with spiralCapGeo's +X outward dome axis).
 */
function createEarcupSpiralCoilGeo(): THREE.TubeGeometry {
  const capRadius = 0.354;
  const turns = 4.25;
  const samples = 136;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const theta = u * turns * Math.PI * 2;
    const r = 0.024 + u * 0.242;
    const domeX =
      Math.sqrt(Math.max(0.01, capRadius * capRadius - r * r)) * 0.74 + 0.011;
    const y = Math.sin(theta) * r * 1.12;
    const z = Math.cos(theta) * r * 0.9;
    pts.push(new THREE.Vector3(domeX, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubularSegs = 148;
  const radialSegs = 8;
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 0.0125, radialSegs, false);
  modulateHelicalBraidTube(geo, tubularSegs, radialSegs, 48, 0.0014);
  ensureUv2(geo);
  return geo;
}

export function buildKuroMascotRig(
  maxAnisotropy: number,
  initialFinishMode: KuroFinishMode = "plush"
): KuroMascotRig {
  const disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  } = {
    geometries: [],
    materials: [],
    textures: [],
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture | null>(t: T): T => {
    if (t) disposables.textures.push(t);
    return t;
  };

  // ===========================================================================
  // HANDCRAFTED CROCHET & EMBROIDERY ACCENT TEXTURES
  // (Main plush body, headband, cat ears, earpads & base ring now use the
  //  16-18 layer real-time GLSL Shell-Texturing Plush Fur shader!)
  // ===========================================================================
  const brushedTex = trackTex(createBrushedMetalTexture(maxAnisotropy));

  // 1. Slim 3D braided cream visor rope border (fine-stitched to hug felt screen smoothly)
  const creamRopeCrochet = createTwistedCrochetBundle(
    {
      key: "cream-rope-fine-pebble-1024",
      baseHex: "#EAE0CC",
      warmHex: "#D4C3A8",
      highlightHex: "#F5ECDC",
      creviceHex: "#97846E",
      cols: 16,
      rows: 16,
      normalStrength: 2.7,
      seed: 22901,
    },
    4.8,
    0.58,
    maxAnisotropy
  );

  // 2. Two-tone blue knitted earcup dome: 34x34 fine grid so two-tone split stays single-band!
  const twoToneEarcupCrochet = createTwistedCrochetBundle(
    {
      key: "earcup-twotone-fine-pebble-1024",
      baseHex: "#214078",
      warmHex: "#1C3666",
      highlightHex: "#3C64AA",
      creviceHex: "#15294E",
      lowerHalf: {
        splitRowFraction: 0.56,
        baseHex: "#5599E0",
        warmHex: "#4789CE",
        highlightHex: "#7DBAF4",
        creviceHex: "#2E5A8A",
      },
      cols: 34,
      rows: 34,
      normalStrength: 2.8,
      seed: 44107,
    },
    0.92,
    0.92,
    maxAnisotropy
  );

  // 3. Raised 3D turquoise/sky-cyan coiled spiral yarn on outer earcup faces
  const cyanSpiralYarnCrochet = createTwistedCrochetBundle(
    {
      key: "cyan-spiral-coil-fine-pebble-1024",
      baseHex: "#2BBCE0",
      warmHex: "#209BC0",
      highlightHex: "#78E4F7",
      creviceHex: "#176B86",
      cols: 16,
      rows: 16,
      normalStrength: 2.7,
      seed: 55103,
    },
    5.6,
    0.44,
    maxAnisotropy
  );

  // 4. Flush concentric coiled-spiral crochet earcup backing disc
  const spiralEarcup = createCoiledSpiralEarcupBundle(maxAnisotropy);

  // 5. Tightly wound light-grey cotton yarn for U-yoke & stem
  const wrappedCotton = createWrappedCottonCordBundle(maxAnisotropy);

  // 6. Speckled fuzzy dark charcoal wool felt (#1E2126) & dark-navy inner cat-ear felt
  const charcoalFelt = createSpeckledWoolFeltBundle(
    "charcoal-wool-felt-512",
    "#1E2126",
    "#3A3E48",
    "#111317",
    "#6B707C",
    maxAnisotropy
  );
  const navyFelt = createSpeckledWoolFeltBundle(
    "navy-wool-felt-512",
    "#1B2D52",
    "#334E84",
    "#0E1930",
    "#5874A8",
    maxAnisotropy
  );

  // 7. Fine horizontal satin-stitch embroidery floss (cyan eyes/smile, navy cheek dashes, coral yarn knots)
  const cyanSatinStitch = createSatinStitchEmbroideryBundle(
    "cyan-satin-stitch-512",
    "#32C5E9",
    "#7CE5FA",
    "#157E9E",
    1.8,
    2.0,
    maxAnisotropy
  );
  const navySatinStitch = createSatinStitchEmbroideryBundle(
    "navy-satin-stitch-512",
    "#1D335B",
    "#3A578B",
    "#0E1B33",
    2.4,
    1.8,
    maxAnisotropy
  );
  const coralKnot = createCoralYarnKnotBundle(maxAnisotropy);

  [
    creamRopeCrochet,
    twoToneEarcupCrochet,
    cyanSpiralYarnCrochet,
    spiralEarcup,
    wrappedCotton,
  ].forEach((b) => {
    if (!b) return;
    trackTex(b.albedo);
    trackTex(b.bump);
    trackTex(b.normal);
    trackTex(b.roughness);
    trackTex(b.displacement);
    if (b.ao) trackTex(b.ao);
  });

  [charcoalFelt, navyFelt, cyanSatinStitch, navySatinStitch, coralKnot].forEach(
    (b) => {
      if (!b) return;
      trackTex(b.albedo);
      trackTex(b.bump);
      if (b.normal) trackTex(b.normal);
    }
  );

  const cyanGlowTex = trackTex(
    createSoftRadialGlowTexture(
      "rgba(56, 232, 255, 0.72)",
      "rgba(56, 232, 255, 0.22)"
    )
  );
  const warmHaloGlowTex = trackTex(
    createSoftRadialGlowTexture(
      "rgba(231, 189, 101, 0.34)",
      "rgba(217, 99, 43, 0.1)"
    )
  );
  const contactShadowTex = trackTex(
    createSoftRadialGlowTexture("rgba(6, 4, 3, 0.68)", "rgba(6, 4, 3, 0.24)")
  );

  // ===========================================================================
  // SHARED PBR MATERIALS
  // ===========================================================================
  const bodyShellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.96,
      sheen: 0.38,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color("#F3E7D2"),
      normalScale: new THREE.Vector2(1.45, 1.45),
      envMapIntensity: 0.2,
    })
  );

  const bezelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.94,
      sheen: 0.4,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color("#F4EAD7"),
      normalScale: new THREE.Vector2(1.25, 1.25),
      envMapIntensity: 0.2,
    })
  );

  // Dedicated 3D braided cream visor yarn rope material (matched yarn gauge)
  const visorRopeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.94,
      sheen: 0.42,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color("#F6ECDA"),
      normalScale: new THREE.Vector2(1.28, 1.28),
      envMapIntensity: 0.2,
    })
  );

  // Raised 3D turquoise/sky-cyan coiled spiral yarn on outer earcups
  const spiralCoilMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.94,
      sheen: 0.36,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color("#96EAFA"),
      normalScale: new THREE.Vector2(1.25, 1.25),
      envMapIntensity: 0.2,
    })
  );

  const yokeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.95,
      sheen: 0.28,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color("#D6DEE6"),
      normalScale: new THREE.Vector2(1.25, 1.25),
      envMapIntensity: 0.18,
    })
  );

  // Fuzzy speckled charcoal wool felt (roughness: 1.0, zero plastic shine)
  const darkRecessMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 1.0,
      sheen: 0.14,
      sheenRoughness: 0.98,
      sheenColor: new THREE.Color("#323740"),
      envMapIntensity: 0.04,
    })
  );

  // Satin-stitched dark-navy yarn dashes & waist cord
  const stitchedYarnDashMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.92,
      sheen: 0.26,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color("#48679C"),
      envMapIntensity: 0.14,
    })
  );

  const louverRibMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#8FA5BD"),
      metalness: 0.8,
      roughness: 0.28,
      envMapIntensity: 1.0,
    })
  );

  // Solid two-tone blue knitted earcup dome (dark denim-navy top -> cornflower-blue lower)
  const earcupTwoToneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.95,
      sheen: 0.36,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color("#84B8EA"),
      normalScale: new THREE.Vector2(1.4, 1.4),
      envMapIntensity: 0.22,
    })
  );

  // Flush concentric coiled-spiral crochet disc on outer earcup face
  const spiralEarcupMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.94,
      sheen: 0.34,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color("#8BE2F4"),
      normalScale: new THREE.Vector2(1.45, 1.45),
      envMapIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Flush plump knitted cream earpads
  const creamCushionMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.96,
      sheen: 0.36,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color("#F4E9D6"),
      normalScale: new THREE.Vector2(1.35, 1.35),
      envMapIntensity: 0.2,
    })
  );

  // Fine-gauge denim-navy knitted headband
  const navyBandMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.95,
      sheen: 0.34,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color("#587DB8"),
      normalScale: new THREE.Vector2(1.0, 1.0),
      envMapIntensity: 0.2,
    })
  );

  // Dedicated isotropic fine-gauge navy crochet material for outer cat ears & crown cuffs (zero vertical stretch!)
  const catEarMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.95,
      sheen: 0.34,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color("#587DB8"),
      normalScale: new THREE.Vector2(0.98, 0.98),
      envMapIntensity: 0.2,
    })
  );

  // Matte dark-navy wool felt inner cat-ear triangles (roughness: 1.0)
  const navyInnerEarMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 1.0,
      sheen: 0.14,
      sheenRoughness: 0.96,
      sheenColor: new THREE.Color("#334F84"),
      envMapIntensity: 0.06,
    })
  );

  // Radial coiled knitted orange-coral yarn knots (#D9632B)
  const coralButtonMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      metalness: 0.0,
      roughness: 0.92,
      sheen: 0.28,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color("#F49F70"),
      envMapIntensity: 0.16,
    })
  );

  // Soft matte horizontal satin-stitch embroidered cyan yarn eyes, smile & EQ bars
  const eyeMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#FFFFFF"),
      emissive: new THREE.Color("#1AA2C7"),
      emissiveIntensity: 0.09,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.08,
    })
  );

  const eyeOuterRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#168EB0"),
      emissive: new THREE.Color("#0E5D75"),
      emissiveIntensity: 0.07,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const eyeCatchlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#E8F8FE"),
      emissive: new THREE.Color("#B8E4F2"),
      emissiveIntensity: 0.06,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const eyeGlowMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      map: cyanGlowTex ?? undefined,
      color: new THREE.Color("#1EE0FF"),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );

  const smileMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#FFFFFF"),
      emissive: new THREE.Color("#1AA2C7"),
      emissiveIntensity: 0.18,
      roughness: 0.76,
      metalness: 0.0,
      envMapIntensity: 0.12,
    })
  );

  const smileGlowMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#1CD8FF"),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );

  // Retained for Studio-mode spine accent compatibility on rig interface
  const earcupAccentMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#2EBAD8"),
      emissive: new THREE.Color("#188AA6"),
      emissiveIntensity: 0.16,
      roughness: 0.82,
      metalness: 0.0,
    })
  );

  const eqBarMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color("#FFFFFF"),
      emissive: new THREE.Color("#1AA2C7"),
      emissiveIntensity: 0.18,
      roughness: 0.76,
      metalness: 0.0,
    })
  );

  // Soft matte golden-mustard fleece base ring
  const haloMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#FFFFFF"),
      emissive: new THREE.Color("#5E4112"),
      emissiveIntensity: 0.0,
      metalness: 0.0,
      roughness: 0.96,
      sheen: 0.44,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color("#FBE2A4"),
      envMapIntensity: 0.14,
    })
  );

  const haloUnderGlowMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      map: warmHaloGlowTex ?? undefined,
      color: new THREE.Color("#E7BD65"),
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex ?? undefined,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );

  const sparkMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#F5BE58"),
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    })
  );

  // ===========================================================================
  // ROOT HIERARCHY
  // ===========================================================================
  const root = new THREE.Group();
  root.name = "KuroMascotRoot";

  const micPivot = new THREE.Group();
  micPivot.name = "KuroMicPivot";
  root.add(micPivot);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = "KuroBodyGroup";
  micPivot.add(bodyGroup);

  // Rigid single-pivot head+headset hierarchy: parenting headsetGroup directly inside bodyGroup
  // guarantees ZERO rotation lag and ZERO cheek/visor clipping at any cursor turn angle or squish!
  const headsetGroup = new THREE.Group();
  headsetGroup.name = "KuroHeadsetGroup";
  bodyGroup.add(headsetGroup);

  const catEarsGroup = new THREE.Group();
  catEarsGroup.name = "KuroCatEarsGroup";
  headsetGroup.add(catEarsGroup);

  const yokeGroup = new THREE.Group();
  yokeGroup.name = "KuroYokeGroup";
  micPivot.add(yokeGroup);

  const haloGroup = new THREE.Group();
  haloGroup.name = "KuroHaloGroup";
  root.add(haloGroup);

  const sparksGroup = new THREE.Group();
  sparksGroup.name = "KuroOrbitSparks";
  sparksGroup.visible = false;
  root.add(sparksGroup);

  // Track all plush fur shell InstancedMeshes AND craft wool-fuzz accents
  // so Studio finish mode hides ALL plush fur cleanly!
  const woolFuzzObjects: THREE.Object3D[] = [];
  const plushFurRigs: PlushFurShellRig[] = [];

  const attachPlushFur = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    config: PlushFurShellConfig,
    position?: THREE.Vector3,
    rotation?: THREE.Euler,
    scale?: THREE.Vector3
  ) => {
    const furRig = createPlushFurShellMesh(geometry, config);
    if (position) furRig.mesh.position.copy(position);
    if (rotation) furRig.mesh.rotation.copy(rotation);
    if (scale) furRig.mesh.scale.copy(scale);
    parent.add(furRig.mesh);
    woolFuzzObjects.push(furRig.mesh);
    plushFurRigs.push(furRig);
    return furRig;
  };

  const attachWoolFuzzShells = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    tintHex: string,
    shellCount: number,
    uvTile: number,
    position?: THREE.Vector3,
    rotation?: THREE.Euler
  ) => {
    for (let s = 0; s < shellCount; s++) {
      const { material, fuzzTexture } = createWoolFuzzShellMaterial(
        tintHex,
        s,
        shellCount,
        uvTile,
        maxAnisotropy
      );
      trackMat(material);
      trackTex(fuzzTexture);
      const fuzzMesh = new THREE.Mesh(geometry, material);
      fuzzMesh.castShadow = false;
      fuzzMesh.receiveShadow = false;
      if (position) fuzzMesh.position.copy(position);
      if (rotation) fuzzMesh.rotation.copy(rotation);
      fuzzMesh.renderOrder = 3 + s;
      parent.add(fuzzMesh);
      woolFuzzObjects.push(fuzzMesh);
    }
  };

  const attachWoolFuzzLines = (
    parent: THREE.Object3D,
    sourceGeo: THREE.BufferGeometry,
    rootHex: string,
    tipHex: string,
    fiberCount: number,
    minLen: number,
    maxLen: number,
    seed: number,
    opacity = 0.42,
    position?: THREE.Vector3,
    rotation?: THREE.Euler
  ) => {
    const { geometry, material } = createStrayWoolFuzzLines(
      sourceGeo,
      rootHex,
      tipHex,
      fiberCount,
      minLen,
      maxLen,
      seed,
      opacity
    );
    trackGeo(geometry);
    trackMat(material);
    const lines = new THREE.LineSegments(geometry, material);
    lines.castShadow = false;
    lines.receiveShadow = false;
    lines.renderOrder = 5;
    if (position) lines.position.copy(position);
    if (rotation) lines.rotation.copy(rotation);
    parent.add(lines);
    woolFuzzObjects.push(lines);
  };

  // ===========================================================================
  // 1. PRIMARY SILHOUETTE: Subdivided Warm Oatmeal Single-Crochet Capsule Body
  // ===========================================================================
  const rawBodyProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.78),
    new THREE.Vector2(0.32, -0.78),
    new THREE.Vector2(0.52, -0.74),
    new THREE.Vector2(0.64, -0.64),
    new THREE.Vector2(0.695, -0.48),
    new THREE.Vector2(0.71, -0.26),
    new THREE.Vector2(0.695, -0.22),
    new THREE.Vector2(0.715, -0.18),
    new THREE.Vector2(0.72, 0.16),
    new THREE.Vector2(0.705, 0.44),
    new THREE.Vector2(0.645, 0.64),
    new THREE.Vector2(0.51, 0.775),
    new THREE.Vector2(0.31, 0.845),
    new THREE.Vector2(0.0, 0.865),
  ];
  const smoothBodyCurve = new THREE.SplineCurve(rawBodyProfile);
  const smoothBodyPts = smoothBodyCurve.getPoints(36);
  // Keep exact pole closure at top/bottom
  smoothBodyPts[0].x = 0;
  smoothBodyPts[smoothBodyPts.length - 1].x = 0;

  // Rotate LatheGeometry phiStart = Math.PI so the UV wrap seam sits strictly on the REAR (-Z),
  // leaving Kuro's forehead and front face 100% seamless!
  const shellGeo = trackGeo(
    new THREE.LatheGeometry(smoothBodyPts, 52, Math.PI, Math.PI * 2)
  );
  shellGeo.scale(1.0, 1.0, 0.76);
  shellGeo.computeVertexNormals();
  ensureUv2(shellGeo);
  const shellMesh = new THREE.Mesh(shellGeo, bodyShellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyGroup.add(shellMesh);

  // 24-layer GLSL Shell-Texturing fluffy cream-white plush fur (Plush Octopus silhouette halo!)
  attachPlushFur(bodyGroup, shellGeo, {
    color: "#F4ECE0",
    rootColor: "#C8B7A0",
    rimColor: "#FFFDF8",
    shellCount: 24,
    furLength: 0.082,
    density: 1.88,
    gravityDroop: 0.024,
    rootAO: 0.56,
    rimStrength: 0.64,
    contactAOMode: 1,
  });

  // Helper to sample exact capsule body surface X-radius & outward normal at any Y in [-0.78, 0.865]
  const sampleBodyRadiusAtY = (targetY: number): number => {
    for (let i = 0; i < smoothBodyPts.length - 1; i++) {
      const a = smoothBodyPts[i];
      const b = smoothBodyPts[i + 1];
      if (
        (targetY >= a.y && targetY <= b.y) ||
        (targetY >= b.y && targetY <= a.y)
      ) {
        const span = b.y - a.y;
        const t = Math.abs(span) > 1e-5 ? (targetY - a.y) / span : 0;
        return a.x + (b.x - a.x) * t;
      }
    }
    return 0.72;
  };

  const sampleFrontDomePoint = (
    x: number,
    y: number,
    normalOffset: number
  ): THREE.Vector3 => {
    const rx = Math.max(0.12, sampleBodyRadiusAtY(y));
    const rz = rx * 0.76;
    const clampedX = Math.max(-rx * 0.96, Math.min(rx * 0.96, x));
    const ratioX = clampedX / rx;
    const zSurf = rz * Math.sqrt(Math.max(0.04, 1 - ratioX * ratioX));

    // Analytical outward normal of body surface (includes vertical dome slope dr/dy)
    const eps = 0.015;
    const rAbove = sampleBodyRadiusAtY(Math.min(0.86, y + eps));
    const rBelow = sampleBodyRadiusAtY(Math.max(-0.77, y - eps));
    const drDy = (rAbove - rBelow) / (2 * eps);
    const nx = clampedX / (rx * rx);
    const nz = zSurf / (rz * rz);
    const ny = -drDy / rx;
    const nLen = Math.hypot(nx, ny, nz) || 1;

    return new THREE.Vector3(
      clampedX + (nx / nLen) * normalOffset,
      y + (ny / nLen) * normalOffset,
      zSurf + (nz / nLen) * normalOffset
    );
  };

  // 3D helical-braided dark-navy waist yarn cord nestled proudly around the fluffy belly
  const waistPts: THREE.Vector3[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    waistPts.push(
      new THREE.Vector3(Math.cos(a) * 0.762, -0.215, Math.sin(a) * 0.762 * 0.76)
    );
  }
  const waistCurve = new THREE.CatmullRomCurve3(waistPts, true);
  const seamGeo = trackGeo(new THREE.TubeGeometry(waistCurve, 72, 0.023, 10, true));
  modulateHelicalBraidTube(seamGeo, 72, 10, 32, 0.0038);
  ensureUv2(seamGeo);
  const seamMesh = new THREE.Mesh(seamGeo, stitchedYarnDashMat);
  seamMesh.castShadow = true;
  seamMesh.receiveShadow = true;
  bodyGroup.add(seamMesh);

  const collarGeo = trackGeo(new THREE.TorusGeometry(0.712, 0.014, 6, 28));
  collarGeo.rotateX(Math.PI / 2);
  collarGeo.scale(1.0, 1.0, 0.76);
  const collarMesh = new THREE.Mesh(collarGeo, bezelMat);
  collarMesh.position.y = -0.245;
  bodyGroup.add(collarMesh);

  // ===========================================================================
  // 2. SPECKLED CHARCOAL WOOL FELT VISOR + 3D BRAIDED CREAM YARN ROPE FRAME
  // ===========================================================================
  // Studio-mode machined metallic bezel (hidden in Plush mode in favor of the 3D yarn rope!)
  const bezelShape = createRoundedRectShape(0.98, 0.71, 0.22);
  const bezelHole = createRoundedRectShape(0.84, 0.57, 0.16);
  bezelShape.holes.push(bezelHole);
  const bezelGeo = trackGeo(
    new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.078,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.026,
      bevelSegments: 4,
      curveSegments: 14,
    })
  );
  bezelGeo.center();
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  bezelMesh.position.set(0, 0.195, 0.562);
  bodyGroup.add(bezelMesh);

  // Plush-mode real 3D twisted/braided cream yarn rope frame hugging the recessed felt visor!
  const plushVisorFrameGroup = new THREE.Group();
  plushVisorFrameGroup.name = "KuroPlushBraidedVisorFrame";
  bodyGroup.add(plushVisorFrameGroup);

  const outerRopeCurve = createCurvedVisorRopeCurve(0.895, 0.625, 0.185, 112, 0.606, 0.145);
  const plushVisorRopeGeo = trackGeo(
    new THREE.TubeGeometry(outerRopeCurve, 112, 0.035, 16, true)
  );
  modulateHelicalBraidTube(plushVisorRopeGeo, 112, 16, 62, 0.0018);
  ensureUv2(plushVisorRopeGeo);
  const plushVisorRopeMesh = new THREE.Mesh(plushVisorRopeGeo, visorRopeMat);
  plushVisorRopeMesh.castShadow = true;
  plushVisorRopeMesh.receiveShadow = true;
  plushVisorFrameGroup.add(plushVisorRopeMesh);

  // Inner tuck yarn cord seated right behind the outer rope so zero gap or notch shows against the felt visor
  const innerTuckCurve = createCurvedVisorRopeCurve(0.855, 0.585, 0.165, 84, 0.578, 0.125);
  const plushVisorTuckGeo = trackGeo(
    new THREE.TubeGeometry(innerTuckCurve, 84, 0.026, 10, true)
  );
  modulateHelicalBraidTube(plushVisorTuckGeo, 84, 10, 44, 0.001);
  ensureUv2(plushVisorTuckGeo);
  const plushVisorTuckMesh = new THREE.Mesh(plushVisorTuckGeo, visorRopeMat);
  plushVisorTuckMesh.receiveShadow = true;
  plushVisorFrameGroup.add(plushVisorTuckMesh);

  // 48 delicate stray cream wool hairs along the 3D braided visor rope
  attachWoolFuzzLines(
    plushVisorFrameGroup,
    plushVisorRopeGeo,
    "#EFE6D6",
    "#FFFDF8",
    48,
    0.014,
    0.028,
    80205,
    0.34
  );

  // Seam-free planar-UV dark charcoal wool felt visor (receives real soft shadow from braided rope!)
  const faceShape = createRoundedRectShape(0.86, 0.59, 0.16);
  const faceGeo = trackGeo(
    new THREE.ExtrudeGeometry(faceShape, {
      depth: 0.095,
      bevelEnabled: false,
      curveSegments: 12,
    })
  );
  faceGeo.center();
  applyFrontPlanarUvs(faceGeo, 0.86, 0.59);
  const faceScreenMesh = new THREE.Mesh(faceGeo, darkRecessMat);
  faceScreenMesh.position.set(0, 0.195, 0.558);
  faceScreenMesh.receiveShadow = true;
  bodyGroup.add(faceScreenMesh);

  // ===========================================================================
  // 2B. EXACT 4-LEFT / 4-RIGHT / 3-TOP OUTER-FRAME GRILLE (BOTH FINISHES!)
  //     - Plush Fur: satin-stitched navy yarn dashes seated proudly over pile
  //     - Original Studio: sculpted recessed broadcast vents with metallic rim
  // ===========================================================================
  const plushGrilleGroup = new THREE.Group();
  plushGrilleGroup.name = "KuroPlushGrille443";
  bodyGroup.add(plushGrilleGroup);

  const studioGrilleGroup = new THREE.Group();
  studioGrilleGroup.name = "KuroStudioGrille443";
  bodyGroup.add(studioGrilleGroup);

  const dummy = new THREE.Object3D();

  const buildCurvedLouver = (
    parent: THREE.Group,
    points: THREE.Vector3[],
    radius: number,
    material: THREE.Material,
    castShadow = false
  ) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 12, radius, 8, false));
    const mesh = new THREE.Mesh(tubeGeo, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);

    // Rounded end-caps for clean pill silhouette (no open flat tube ends)
    const capGeo = trackGeo(new THREE.SphereGeometry(radius, 8, 6));
    const startCap = new THREE.Mesh(capGeo, material);
    startCap.position.copy(points[0]);
    const endCap = new THREE.Mesh(capGeo, material);
    endCap.position.copy(points[points.length - 1]);
    parent.add(startCap, endCap);
  };

  // 4 balanced horizontal louvers on LEFT + 4 matching horizontal louvers on RIGHT
  const sideLouverSpecs = [
    { y: 0.008, xInner: 0.514, xOuter: 0.618 },
    { y: 0.132, xInner: 0.514, xOuter: 0.634 },
    { y: 0.258, xInner: 0.514, xOuter: 0.634 },
    { y: 0.382, xInner: 0.514, xOuter: 0.608 },
  ];

  for (const spec of sideLouverSpecs) {
    for (const side of [-1, 1] as const) {
      const plushPts: THREE.Vector3[] = [];
      const studioSlotPts: THREE.Vector3[] = [];
      const studioRimPts: THREE.Vector3[] = [];
      const samples = 5;
      for (let s = 0; s <= samples; s++) {
        const u = s / samples;
        const x = side * (spec.xInner + (spec.xOuter - spec.xInner) * u);
        plushPts.push(sampleFrontDomePoint(x, spec.y, 0.052));
        studioSlotPts.push(sampleFrontDomePoint(x, spec.y, 0.008));
        studioRimPts.push(sampleFrontDomePoint(x, spec.y + 0.022, 0.015));
      }
      buildCurvedLouver(plushGrilleGroup, plushPts, 0.0155, stitchedYarnDashMat, true);
      buildCurvedLouver(studioGrilleGroup, studioSlotPts, 0.0135, stitchedYarnDashMat, false);
      buildCurvedLouver(studioGrilleGroup, studioRimPts, 0.0095, louverRibMat, false);
    }
  }

  // 3 centered horizontal louvers along the top forehead arc above the visor
  const topLouverSpecs = [
    { y: 0.598, halfW: 0.228 },
    { y: 0.676, halfW: 0.176 },
    { y: 0.748, halfW: 0.122 },
  ];

  for (const spec of topLouverSpecs) {
    const plushPts: THREE.Vector3[] = [];
    const studioSlotPts: THREE.Vector3[] = [];
    const studioRimPts: THREE.Vector3[] = [];
    const samples = 7;
    for (let s = 0; s <= samples; s++) {
      const u = s / samples;
      const x = -spec.halfW + spec.halfW * 2 * u;
      plushPts.push(sampleFrontDomePoint(x, spec.y, 0.054));
      studioSlotPts.push(sampleFrontDomePoint(x, spec.y, 0.009));
      studioRimPts.push(sampleFrontDomePoint(x, spec.y + 0.021, 0.016));
    }
    buildCurvedLouver(plushGrilleGroup, plushPts, 0.015, stitchedYarnDashMat, true);
    buildCurvedLouver(studioGrilleGroup, studioSlotPts, 0.013, stitchedYarnDashMat, false);
    buildCurvedLouver(studioGrilleGroup, studioRimPts, 0.009, louverRibMat, false);
  }

  // ===========================================================================
  // 3. SATIN-STITCH EMBROIDERED CYAN EYES WITH ALL 6 EXPRESSIONS
  // ===========================================================================
  const eyesGroup = new THREE.Group();
  eyesGroup.name = "KuroEyesGroup";
  eyesGroup.position.set(0, 0.26, 0.624);
  bodyGroup.add(eyesGroup);

  const eyeCoreGeo = trackGeo(new THREE.SphereGeometry(0.088, 18, 14));
  eyeCoreGeo.scale(1.04, 1.0, 0.34);
  applyFrontPlanarUvs(eyeCoreGeo, 0.185, 0.185);

  const eyeRimGeo = trackGeo(new THREE.TorusGeometry(0.094, 0.015, 8, 22));
  const eyeCatchGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
  eyeCatchGeo.scale(1.15, 0.9, 0.42);
  const eyeGlowGeo = trackGeo(new THREE.PlaneGeometry(0.34, 0.34));

  const leftSquintGeo = trackGeo(createSquintChevronGeo(-1));
  const rightSquintGeo = trackGeo(createSquintChevronGeo(1));
  const dizzySpiralGeo = trackGeo(createDizzySpiralGeo());
  const happyArchGeo = trackGeo(createHappyArchGeo());
  const sleepyDashGeo = trackGeo(createSleepyDashGeo());

  const starShape = createFourPointStarShape(0.11, 0.036);
  const starGeo = trackGeo(
    new THREE.ExtrudeGeometry(starShape, {
      depth: 0.018,
      bevelEnabled: false,
    })
  );
  starGeo.center();

  const miniGlintGeo = trackGeo(new THREE.SphereGeometry(0.016, 6, 6));

  const createEyeWithExpressions = (
    side: -1 | 1
  ): { pivot: THREE.Group; expressions: EyeExpressionNodes } => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.205, 0, 0);

    const glowPlane = new THREE.Mesh(eyeGlowGeo, eyeGlowMaterial);
    glowPlane.position.set(0, 0, -0.008);
    pivot.add(glowPlane);

    const normal = new THREE.Group();
    const rim = new THREE.Mesh(eyeRimGeo, eyeOuterRingMat);
    rim.position.set(0, 0, 0.005);
    const eyeMesh = new THREE.Mesh(eyeCoreGeo, eyeMaterial);
    const catchlight = new THREE.Mesh(eyeCatchGeo, eyeCatchlightMat);
    catchlight.position.set(0.024, 0.028, 0.027);
    normal.add(rim, eyeMesh, catchlight);
    pivot.add(normal);

    const squint = new THREE.Group();
    const squintMesh = new THREE.Mesh(
      side === -1 ? leftSquintGeo : rightSquintGeo,
      eyeMaterial
    );
    squint.add(squintMesh);
    squint.visible = false;
    pivot.add(squint);

    const dizzy = new THREE.Group();
    const spiralMesh = new THREE.Mesh(dizzySpiralGeo, eyeMaterial);
    if (side === 1) spiralMesh.scale.x = -1;
    dizzy.add(spiralMesh);
    dizzy.visible = false;
    pivot.add(dizzy);

    const starry = new THREE.Group();
    const starMesh = new THREE.Mesh(starGeo, eyeMaterial);
    starMesh.position.z = 0.012;
    const starCore = new THREE.Mesh(miniGlintGeo, eyeCatchlightMat);
    starCore.position.set(0, 0, 0.024);
    const starCorner = new THREE.Mesh(miniGlintGeo, eyeCatchlightMat);
    starCorner.scale.setScalar(0.65);
    starCorner.position.set(0.068, 0.065, 0.02);
    starry.add(starMesh, starCore, starCorner);
    starry.visible = false;
    pivot.add(starry);

    const happy = new THREE.Group();
    const happyMesh = new THREE.Mesh(happyArchGeo, eyeMaterial);
    happy.add(happyMesh);
    happy.visible = false;
    pivot.add(happy);

    const sleepy = new THREE.Group();
    const sleepyMesh = new THREE.Mesh(sleepyDashGeo, eyeMaterial);
    sleepy.add(sleepyMesh);
    sleepy.visible = false;
    pivot.add(sleepy);

    return {
      pivot,
      expressions: { normal, squint, dizzy, starry, happy, sleepy },
    };
  };

  const leftEye = createEyeWithExpressions(-1);
  const rightEye = createEyeWithExpressions(1);
  const leftEyePivot = leftEye.pivot;
  const rightEyePivot = rightEye.pivot;
  const leftEyeExpressions = leftEye.expressions;
  const rightEyeExpressions = rightEye.expressions;
  eyesGroup.add(leftEyePivot, rightEyePivot);

  let currentExpr: KuroEyeExpression = "normal";
  const setEyeExpression = (expr: KuroEyeExpression) => {
    if (expr === currentExpr) return;
    currentExpr = expr;
    for (const set of [leftEyeExpressions, rightEyeExpressions]) {
      set.normal.visible = expr === "normal";
      set.squint.visible = expr === "squint";
      set.dizzy.visible = expr === "dizzy";
      set.starry.visible = expr === "starry";
      set.happy.visible = expr === "happy";
      set.sleepy.visible = expr === "sleepy";
    }
  };

  // ===========================================================================
  // 4. SATIN-STITCH EMBROIDERED WAVY CYAN SMILE
  // ===========================================================================
  const smileGroup = new THREE.Group();
  smileGroup.name = "KuroSmileGroup";
  smileGroup.position.set(0, 0.045, 0.618);
  bodyGroup.add(smileGroup);

  const smileBaseCurvePoints = buildSmileCurvePoints(1, 1, 0);
  const initialCurve = new THREE.CatmullRomCurve3(smileBaseCurvePoints);
  const smileTubeGeo = trackGeo(
    new THREE.TubeGeometry(initialCurve, 28, 0.022, 8, false)
  );
  const smileGlowGeo = trackGeo(
    new THREE.TubeGeometry(initialCurve, 20, 0.04, 6, false)
  );

  const smileTubeMesh = new THREE.Mesh(smileTubeGeo, smileMaterial);
  const smileGlowMesh = new THREE.Mesh(smileGlowGeo, smileGlowMaterial);
  smileGlowMesh.position.z = -0.006;
  smileGroup.add(smileGlowMesh, smileTubeMesh);

  // ===========================================================================
  // 5. SPECKLED CHARCOAL FELT EQ PATCH + 7 CYAN BARS + 2 CORAL YARN KNOTS
  // ===========================================================================
  const stripShape = createRoundedRectShape(0.46, 0.145, 0.07);
  const stripGeo = trackGeo(
    new THREE.ExtrudeGeometry(stripShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 8,
    })
  );
  stripGeo.center();
  applyFrontPlanarUvs(stripGeo, 0.46, 0.145);
  const stripMesh = new THREE.Mesh(stripGeo, darkRecessMat);
  stripMesh.position.set(0, -0.455, 0.558);
  stripMesh.receiveShadow = true;
  bodyGroup.add(stripMesh);

  const eqBarGeo = trackGeo(new THREE.CapsuleGeometry(0.012, 0.044, 4, 6));
  const eqCount = 7;
  const eqBarsMesh = new THREE.InstancedMesh(eqBarGeo, eqBarMaterial, eqCount);
  const eqBarBasePositions: Array<{
    x: number;
    y: number;
    z: number;
    baseScale: number;
  }> = [];
  const eqBaseWeights = [0.38, 0.68, 0.96, 1.0, 0.88, 0.62, 0.36];

  for (let i = 0; i < eqCount; i++) {
    const x = (i - (eqCount - 1) / 2) * 0.046;
    const y = -0.455;
    const z = 0.588;
    const baseScale = eqBaseWeights[i];
    eqBarBasePositions.push({ x, y, z, baseScale });

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, baseScale, 1);
    dummy.updateMatrix();
    eqBarsMesh.setMatrixAt(i, dummy.matrix);
  }
  eqBarsMesh.instanceMatrix.needsUpdate = true;
  eqBarsMesh.frustumCulled = false;
  bodyGroup.add(eqBarsMesh);

  const btnBezelGeo = trackGeo(
    new THREE.CylinderGeometry(0.052, 0.058, 0.032, 12)
  );
  btnBezelGeo.rotateX(Math.PI / 2);
  const btnCapGeo = trackGeo(new THREE.SphereGeometry(0.05, 16, 12));
  btnCapGeo.scale(1, 1, 0.62);

  const btnBezels = new THREE.InstancedMesh(btnBezelGeo, yokeMat, 2);
  const btnCaps = new THREE.InstancedMesh(btnCapGeo, coralButtonMat, 2);

  ([-1, 1] as const).forEach((side, i) => {
    dummy.position.set(side * 0.372, -0.46, 0.51);
    dummy.rotation.set(0, side * 0.42, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    btnBezels.setMatrixAt(i, dummy.matrix);

    dummy.position.set(side * 0.38, -0.46, 0.526);
    dummy.rotation.set(0, side * 0.42, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    btnCaps.setMatrixAt(i, dummy.matrix);
  });
  btnBezels.instanceMatrix.needsUpdate = true;
  btnCaps.instanceMatrix.needsUpdate = true;
  btnBezels.computeBoundingSphere();
  btnCaps.computeBoundingSphere();
  bodyGroup.add(btnBezels, btnCaps);

  // ===========================================================================
  // 6. FLUSH ZERO-GAP HEADSET GEOMETRY (MATCHING CLOSE-UP CROCHET REFERENCE!)
  //    - Chunky knitted headband plugs cleanly into the TOP crown of each earcup
  //    - Solid closed-back cream earpad pressed deeply into mic capsule sides
  //    - Solid two-tone blue knitted dome seated flush on outer face of earpad
  //    - Flush curved concentric coiled-spiral crochet disc (ZERO floating ring!)
  // ===========================================================================

  // A) Analytical Elliptical Denim-Navy Headband Arch seated over Kuro's fluffy crown & into each earcup dome
  const bandArchA = 0.882;
  const bandArchB = 0.712;
  const bandArchYc = 0.35;
  const bandControlPoints: THREE.Vector3[] = [];
  const bandArchSamples = 16;
  for (let i = 0; i <= bandArchSamples; i++) {
    const theta = (i / bandArchSamples) * Math.PI;
    bandControlPoints.push(
      new THREE.Vector3(
        -bandArchA * Math.cos(theta),
        bandArchYc + bandArchB * Math.sin(theta),
        0.0
      )
    );
  }
  const bandCurve = new THREE.CatmullRomCurve3(bandControlPoints);
  const bandGeo = trackGeo(
    new THREE.TubeGeometry(bandCurve, 64, 0.092, 16, false)
  );
  bandGeo.scale(1.0, 1.0, 1.72);
  bandGeo.computeVertexNormals();
  ensureUv2(bandGeo);
  const bandMesh = new THREE.Mesh(bandGeo, navyBandMat);
  bandMesh.castShadow = true;
  bandMesh.receiveShadow = true;
  headsetGroup.add(bandMesh);

  // 20-layer GLSL Shell-Texturing soft navy plush fur over headband!
  attachPlushFur(headsetGroup, bandGeo, {
    color: "#27467B",
    rootColor: "#14274A",
    rimColor: "#9AC4FF",
    shellCount: 20,
    furLength: 0.054,
    density: 1.94,
    gravityDroop: 0.014,
    rootAO: 0.5,
    rimStrength: 0.58,
    contactAOMode: 3,
  });

  // Plush navy crown collar cuffs where headband plugs into the top of each blue earcup dome
  const crownCuffGeo = trackGeo(
    new THREE.CylinderGeometry(0.108, 0.138, 0.115, 22, 4)
  );
  crownCuffGeo.scale(1.0, 1.0, 1.48);
  applyTriplanarScaleUvs(crownCuffGeo, 0.64);
  ensureUv2(crownCuffGeo);
  ([-1, 1] as const).forEach((side) => {
    const cuffPos = new THREE.Vector3(side * 0.88, 0.422, 0.0);
    const cuffRot = new THREE.Euler(0, 0, -side * 0.07);
    const cuff = new THREE.Mesh(crownCuffGeo, catEarMat);
    cuff.position.copy(cuffPos);
    cuff.rotation.copy(cuffRot);
    cuff.castShadow = true;
    cuff.receiveShadow = true;
    headsetGroup.add(cuff);

    attachPlushFur(
      headsetGroup,
      crownCuffGeo,
      {
        color: "#27467B",
        rootColor: "#14274A",
        rimColor: "#92BCFA",
        shellCount: 16,
        furLength: 0.042,
        density: 1.92,
        gravityDroop: 0.01,
        rootAO: 0.5,
        rimStrength: 0.48,
        contactAOMode: 0,
      },
      cuffPos,
      cuffRot
    );
  });

  // Studio-mode only cyan headband spine accent (hidden in Plush mode)
  const spinePts = bandCurve.getPoints(18).slice(4, 15).map((p) => {
    const dir = p.clone().sub(new THREE.Vector3(0, 0.25, 0)).normalize();
    return p.clone().addScaledVector(dir, 0.068);
  });
  const spineCurve = new THREE.CatmullRomCurve3(spinePts);
  const spineGeo = trackGeo(
    new THREE.TubeGeometry(spineCurve, 18, 0.022, 6, false)
  );
  spineGeo.scale(1.0, 1.0, 1.35);
  const spineMesh = new THREE.Mesh(spineGeo, earcupAccentMaterial);
  headsetGroup.add(spineMesh);

  // Established Cat-Ear Alignment: seated at earTheta = Math.PI * 0.305 (~55Â°),
  // tilted naturally outward along the elliptical headband normal with concave base
  // anchored strictly to the outer half of the headband (ZERO underside poke-through!)
  const catOuterShape = createCatPointShape();
  const catEarGeo = trackGeo(
    new THREE.ExtrudeGeometry(catOuterShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.026,
      bevelSegments: 3,
      curveSegments: 10,
    })
  );
  // Center ONLY X and Z, keeping y = 0 strictly at the concave base anchor!
  catEarGeo.computeBoundingBox();
  if (catEarGeo.boundingBox) {
    const cx = (catEarGeo.boundingBox.min.x + catEarGeo.boundingBox.max.x) * 0.5;
    const cz = (catEarGeo.boundingBox.min.z + catEarGeo.boundingBox.max.z) * 0.5;
    catEarGeo.translate(-cx, 0, -cz);
  }
  applyTriplanarScaleUvs(catEarGeo, 0.64);
  ensureUv2(catEarGeo);

  const catInnerShape = createCatPointShape();
  const catInnerGeo = trackGeo(
    new THREE.ExtrudeGeometry(catInnerShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 8,
    })
  );
  catInnerGeo.computeBoundingBox();
  if (catInnerGeo.boundingBox) {
    const cx = (catInnerGeo.boundingBox.min.x + catInnerGeo.boundingBox.max.x) * 0.5;
    const cz = (catInnerGeo.boundingBox.min.z + catInnerGeo.boundingBox.max.z) * 0.5;
    catInnerGeo.translate(-cx, 0, -cz);
  }
  catInnerGeo.scale(0.56, 0.56, 1.0);
  applyFrontPlanarUvs(catInnerGeo, 0.24, 0.24);

  const earTheta = Math.PI * 0.305;
  ([-1, 1] as const).forEach((side) => {
    const archX = side * bandArchA * Math.cos(earTheta);
    const archY = bandArchYc + bandArchB * Math.sin(earTheta);
    const rawNx = (side * Math.cos(earTheta)) / bandArchA;
    const rawNy = Math.sin(earTheta) / bandArchB;
    const nLen = Math.hypot(rawNx, rawNy) || 1;
    const earNx = rawNx / nLen;
    const earNy = rawNy / nLen;
    const earTiltZ = Math.atan2(earNx, earNy);

    const earPivot = new THREE.Group();
    earPivot.name = side === -1 ? "KuroLeftCatEar" : "KuroRightCatEar";
    // Anchor strictly to outer half (+0.048 along outward normal from 0.092 tube centerline)
    earPivot.position.set(
      archX + earNx * 0.048,
      archY + earNy * 0.048,
      -0.004
    );
    earPivot.rotation.set(0, side * 0.05, -earTiltZ);
    catEarsGroup.add(earPivot);

    const earMesh = new THREE.Mesh(catEarGeo, catEarMat);
    earMesh.castShadow = true;
    earMesh.receiveShadow = true;
    earPivot.add(earMesh);

    attachPlushFur(earPivot, catEarGeo, {
      color: "#27467B",
      rootColor: "#14274A",
      rimColor: "#9AC4FF",
      shellCount: 20,
      furLength: 0.048,
      density: 1.96,
      gravityDroop: 0.011,
      rootAO: 0.49,
      rimStrength: 0.58,
      contactAOMode: 0,
    });

    const innerEarMesh = new THREE.Mesh(catInnerGeo, navyInnerEarMat);
    innerEarMesh.position.set(0, 0.056, 0.088);
    innerEarMesh.receiveShadow = true;
    earPivot.add(innerEarMesh);
  });

  // B) Solid Closed-Back Plump Cream Earpad Cushion (pressed deeply into mic body â€” ZERO air gap!)
  const rawCushionProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.13), // Solid inner seal deeply embedded inside capsule wall
    new THREE.Vector2(0.28, -0.13),
    new THREE.Vector2(0.355, -0.075),
    new THREE.Vector2(0.382, 0.0), // Thick plush knitted donut roll
    new THREE.Vector2(0.372, 0.078),
    new THREE.Vector2(0.315, 0.132),
    new THREE.Vector2(0.18, 0.14),
    new THREE.Vector2(0.0, 0.14), // Solid outer backing so earcup dome seats completely flush
  ];
  const smoothCushionPts = new THREE.SplineCurve(rawCushionProfile).getPoints(22);
  smoothCushionPts[0].x = 0;
  smoothCushionPts[smoothCushionPts.length - 1].x = 0;

  const cushionGeo = trackGeo(
    new THREE.LatheGeometry(smoothCushionPts, 40, Math.PI, Math.PI * 2)
  );
  // Lathe axis is +Y; scale X (front/back depth) and Z (vertical height after Â±90deg Z rotation)
  cushionGeo.scale(1.14, 1.0, 0.91);
  cushionGeo.computeVertexNormals();
  ensureUv2(cushionGeo);

  // C) Solid Plump Two-Tone Blue Knitted Earcup Dome (pole axis = +Y so top=dark navy, lower=cornflower!)
  const earcupDomeGeo = trackGeo(
    new THREE.SphereGeometry(
      0.348,
      40,
      26,
      Math.PI * 0.46,
      Math.PI * 1.08,
      0,
      Math.PI
    )
  );
  // Dome bulges along +X (thickness 0.74), tall along +Y (1.13), front/back Z (0.91)
  earcupDomeGeo.scale(0.74, 1.13, 0.91);
  earcupDomeGeo.computeVertexNormals();
  ensureUv2(earcupDomeGeo);

  // Solid inner closure disc behind earcup dome so it is 100% solid even from grazing rear angles
  const earcupBackCapGeo = trackGeo(new THREE.CircleGeometry(0.345, 28));
  earcupBackCapGeo.scale(0.91, 1.13, 1.0);
  earcupBackCapGeo.rotateY(-Math.PI / 2);

  // D) Flush Curved Concentric Coiled-Spiral Crochet Outer Disc + Real 3D Raised Spiral Yarn Coils!
  const capRadius = 0.354;
  const capAngle = Math.PI * 0.36;
  const spiralCapGeo = trackGeo(
    new THREE.SphereGeometry(capRadius, 40, 14, 0, Math.PI * 2, 0, capAngle)
  );
  applyPlanarRadialUvs(spiralCapGeo, capRadius * Math.sin(capAngle));
  // Before rotating apex +Y -> +X: X maps to vertical height, Z maps to front/back depth, Y is dome bulge
  spiralCapGeo.scale(1.13, 0.74, 0.91);
  spiralCapGeo.rotateZ(-Math.PI / 2); // Apex now points squarely along +X, matching earcupDomeGeo!
  spiralCapGeo.computeVertexNormals();
  ensureUv2(spiralCapGeo);

  const spiralCoilGeo = trackGeo(createEarcupSpiralCoilGeo());

  // Studio-mode only metal earcup pivot button (hidden in Plush mode)
  const pivotCapGeo = trackGeo(
    new THREE.CylinderGeometry(0.064, 0.07, 0.055, 12)
  );
  const pivotsInst = new THREE.InstancedMesh(pivotCapGeo, yokeMat, 2);

  const earcupDomeMeshes: THREE.Mesh[] = [];
  const spiralCapMeshes: THREE.Mesh[] = [];
  const spiralCoilMeshes: THREE.Mesh[] = [];

  ([-1, 1] as const).forEach((side, i) => {
    const cupGroup = new THREE.Group();
    cupGroup.name = side === -1 ? "KuroLeftEarcup" : "KuroRightEarcup";
    // Seat cleanly outside the capsule's fluffier cream-white fur flanks with a deep solid inner seal!
    cupGroup.position.set(side * 0.768, 0.075, 0.0);
    cupGroup.rotation.set(0, -side * 0.05, 0);
    headsetGroup.add(cupGroup);

    // 1. Flush Soft Cream-White Plush Earpad Cushion (20-layer GLSL shell fur with inner/outer crease AO!)
    const cushionRot = new THREE.Euler(0, 0, -side * (Math.PI / 2));
    const cushionMesh = new THREE.Mesh(cushionGeo, creamCushionMat);
    cushionMesh.rotation.copy(cushionRot);
    cushionMesh.castShadow = true;
    cushionMesh.receiveShadow = true;
    cupGroup.add(cushionMesh);

    attachPlushFur(
      cupGroup,
      cushionGeo,
      {
        color: "#F6EFE4",
        rootColor: "#CAB8A0",
        rimColor: "#FFFDF9",
        shellCount: 20,
        furLength: 0.056,
        density: 1.9,
        gravityDroop: 0.015,
        rootAO: 0.55,
        rimStrength: 0.6,
        contactAOMode: 2,
      },
      undefined,
      cushionRot
    );

    // 2. Solid Two-Tone Blue Knitted Dome Housing (embedded 0.06 inside outer face of cream cushion!)
    const domeHolder = new THREE.Group();
    domeHolder.position.set(side * 0.088, 0, 0);
    // Rotate PI around Y for left side so +X points outward (-X) while keeping +Y UP (navy top, cornflower bottom)!
    if (side === -1) {
      domeHolder.rotation.y = Math.PI;
    }
    cupGroup.add(domeHolder);

    const domeMesh = new THREE.Mesh(earcupDomeGeo, earcupTwoToneMat);
    domeMesh.castShadow = true;
    domeMesh.receiveShadow = true;
    const backCapMesh = new THREE.Mesh(earcupBackCapGeo, earcupTwoToneMat);
    backCapMesh.position.set(0.005, 0, 0);
    domeHolder.add(domeMesh, backCapMesh);
    earcupDomeMeshes.push(domeMesh);

    // Subtle blue wool halo shell + 40 real 3D curved cornflower wool micro-fibers per dome!
    attachWoolFuzzShells(domeHolder, earcupDomeGeo, "#70A8E4", 1, 7.5);
    attachWoolFuzzLines(
      domeHolder,
      earcupDomeGeo,
      "#5492D4",
      "#B2DCFF",
      40,
      0.015,
      0.034,
      side === -1 ? 80521 : 80522,
      0.4
    );

    // 3. Flush Curved Concentric Coiled-Spiral Crochet Disc + Real 3D Raised Yarn Spiral Coil!
    const spiralMesh = new THREE.Mesh(spiralCapGeo, spiralEarcupMat);
    spiralMesh.position.set(0.006, 0, 0);
    spiralMesh.receiveShadow = true;
    domeHolder.add(spiralMesh);
    spiralCapMeshes.push(spiralMesh);

    const spiralCoilMesh = new THREE.Mesh(spiralCoilGeo, spiralCoilMat);
    spiralCoilMesh.castShadow = true;
    spiralCoilMesh.receiveShadow = true;
    domeHolder.add(spiralCoilMesh);
    spiralCoilMeshes.push(spiralCoilMesh);

    // Studio-mode only metal pivot cap
    const worldPivot = new THREE.Object3D();
    worldPivot.position.set(side * 0.34, 0, 0);
    worldPivot.rotation.set(0, 0, Math.PI / 2);
    cupGroup.add(worldPivot);
    cupGroup.updateMatrixWorld(true);
    pivotsInst.setMatrixAt(i, worldPivot.matrixWorld);
    cupGroup.remove(worldPivot);
  });

  pivotsInst.instanceMatrix.needsUpdate = true;
  pivotsInst.computeBoundingSphere();
  headsetGroup.add(pivotsInst);

  // ===========================================================================
  // 7. WRAPPED LIGHT-GREY COTTON YARN U-YOKE + SNUG STEM (zero metal in Plush!)
  // ===========================================================================
  const yokeCurvePoints: THREE.Vector3[] = [
    new THREE.Vector3(-0.745, -0.22, 0.0),
    new THREE.Vector3(-0.745, -0.55, 0.0),
    new THREE.Vector3(-0.6, -0.82, 0.0),
    new THREE.Vector3(-0.33, -0.94, 0.0),
    new THREE.Vector3(0.0, -0.965, 0.0),
    new THREE.Vector3(0.33, -0.94, 0.0),
    new THREE.Vector3(0.6, -0.82, 0.0),
    new THREE.Vector3(0.745, -0.55, 0.0),
    new THREE.Vector3(0.745, -0.22, 0.0),
  ];
  const yokeCurve = new THREE.CatmullRomCurve3(yokeCurvePoints);
  const yokeTubeGeo = trackGeo(
    new THREE.TubeGeometry(yokeCurve, 36, 0.058, 12, false)
  );
  const yokeMesh = new THREE.Mesh(yokeTubeGeo, yokeMat);
  yokeMesh.castShadow = true;
  yokeMesh.receiveShadow = true;
  yokeGroup.add(yokeMesh);

  const bossGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 14));
  bossGeo.rotateZ(Math.PI / 2);
  const bossesInst = new THREE.InstancedMesh(bossGeo, yokeMat, 2);
  ([-1, 1] as const).forEach((side, i) => {
    dummy.position.set(side * 0.7, -0.23, 0.0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bossesInst.setMatrixAt(i, dummy.matrix);
  });
  bossesInst.instanceMatrix.needsUpdate = true;
  bossesInst.computeBoundingSphere();
  yokeGroup.add(bossesInst);

  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.092, 0.115, 0.18, 16));
  const stemMesh = new THREE.Mesh(stemGeo, yokeMat);
  stemMesh.position.set(0, -1.045, 0.0);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  yokeGroup.add(stemMesh);

  // ===========================================================================
  // 8. SNUG PLUSH GOLDEN-MUSTARD FLEECE BASE RING + CONTACT SHADOW
  // ===========================================================================
  // Seated directly beneath the wrapped-cotton stem so it never detaches or clips awkwardly
  haloGroup.position.set(0, -1.145, 0.0);

  const haloRingGeo = trackGeo(new THREE.TorusGeometry(0.54, 0.068, 16, 42));
  const haloRingMesh = new THREE.Mesh(haloRingGeo, haloMaterial);
  haloRingMesh.rotation.x = Math.PI * 0.455;
  haloRingMesh.castShadow = true;
  haloRingMesh.receiveShadow = true;
  haloGroup.add(haloRingMesh);

  // 18-layer velvety plush golden-mustard fleece fur over the base ring!
  attachPlushFur(
    haloGroup,
    haloRingGeo,
    {
      color: "#EBC570",
      rootColor: "#B38532",
      rimColor: "#FFF6D6",
      shellCount: 18,
      furLength: 0.044,
      density: 2.02,
      gravityDroop: 0.01,
      rootAO: 0.54,
      rimStrength: 0.56,
      contactAOMode: 0,
    },
    undefined,
    new THREE.Euler(Math.PI * 0.455, 0, 0),
    new THREE.Vector3(1, 1, 1.36)
  );

  const haloGlowDiscGeo = trackGeo(new THREE.PlaneGeometry(1.82, 0.7));
  const haloGlowDisc = new THREE.Mesh(haloGlowDiscGeo, haloUnderGlowMaterial);
  haloGlowDisc.position.set(0, 0.02, -0.18);
  haloGroup.add(haloGlowDisc);

  const contactShadowGeo = trackGeo(new THREE.PlaneGeometry(2.05, 0.72));
  const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadowMesh.position.set(0, -0.15, -0.1);
  haloGroup.add(contactShadowMesh);

  // ===========================================================================
  // 9. OPTIONAL ORBITING WARM SPARKS
  // ===========================================================================
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.034, 0));
  const sparkCount = 8;
  const sparksInst = new THREE.InstancedMesh(sparkGeo, sparkMaterial, sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    const angle = (i / sparkCount) * Math.PI * 2;
    const radius = 1.24 + (i % 2) * 0.18;
    const y = Math.sin(angle * 2) * 0.48 + 0.12;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius * 0.7);
    dummy.rotation.set(angle, angle * 0.7, 0);
    dummy.scale.setScalar(i % 2 === 0 ? 1.1 : 0.75);
    dummy.updateMatrix();
    sparksInst.setMatrixAt(i, dummy.matrix);
  }
  sparksInst.instanceMatrix.needsUpdate = true;
  sparksInst.computeBoundingSphere();
  sparksGroup.add(sparksInst);

  // ===========================================================================
  // LIVE SWITCHER: Authentic 1024px Amigurumi Plush Crochet vs Original Studio
  // ===========================================================================
  const setFinishMode = (mode: KuroFinishMode) => {
    const isPlush = mode === "plush";

    plushGrilleGroup.visible = isPlush;
    studioGrilleGroup.visible = !isPlush;
    seamMesh.visible = isPlush;
    collarMesh.visible = !isPlush;
    btnBezels.visible = !isPlush;
    pivotsInst.visible = !isPlush;
    spineMesh.visible = !isPlush;
    bezelMesh.visible = !isPlush;
    plushVisorFrameGroup.visible = isPlush;
    spiralCapMeshes.forEach((m) => {
      m.visible = isPlush;
    });
    spiralCoilMeshes.forEach((m) => {
      m.visible = isPlush;
    });
    woolFuzzObjects.forEach((obj) => {
      obj.visible = isPlush;
    });

    if (isPlush) {
      // 1. Solid inner shadow-casting core under the 24-layer GLSL fluffy cream-white plush fur shells
      bodyShellMat.color.set("#D3C3AE");
      bodyShellMat.map = null;
      bodyShellMat.bumpMap = null;
      bodyShellMat.bumpScale = 0;
      bodyShellMat.normalMap = null;
      bodyShellMat.roughnessMap = null;
      bodyShellMat.aoMap = null;
      bodyShellMat.displacementMap = null;
      bodyShellMat.displacementScale = 0;
      bodyShellMat.displacementBias = 0;
      bodyShellMat.roughness = 0.98;
      bodyShellMat.metalness = 0.0;
      bodyShellMat.clearcoat = 0.0;
      bodyShellMat.sheen = 0.22;
      bodyShellMat.sheenRoughness = 0.92;
      bodyShellMat.sheenColor.set("#F8F1E4");
      bodyShellMat.envMapIntensity = 0.08;
      bodyShellMat.needsUpdate = true;

      // 2. Slim 3D braided cream yarn visor rope border (handcrafted crochet accent framing the felt screen!)
      visorRopeMat.color.set(creamRopeCrochet ? "#FFFFFF" : "#EAE0CC");
      visorRopeMat.map = creamRopeCrochet?.albedo ?? null;
      visorRopeMat.bumpMap = creamRopeCrochet?.bump ?? null;
      visorRopeMat.bumpScale = 0.016;
      visorRopeMat.normalMap = creamRopeCrochet?.normal ?? null;
      visorRopeMat.normalScale.set(0.96, 0.96);
      visorRopeMat.roughnessMap = creamRopeCrochet?.roughness ?? null;
      visorRopeMat.aoMap = creamRopeCrochet?.ao ?? null;
      visorRopeMat.aoMapIntensity = 0.34;
      visorRopeMat.roughness = 0.94;
      visorRopeMat.metalness = 0.0;
      visorRopeMat.sheen = 0.42;
      visorRopeMat.sheenRoughness = 0.86;
      visorRopeMat.envMapIntensity = 0.2;
      visorRopeMat.needsUpdate = true;

      // 2b. Raised 3D turquoise/sky-cyan earcup spiral yarn coils
      spiralCoilMat.color.set(cyanSpiralYarnCrochet ? "#FFFFFF" : "#2BBCE0");
      spiralCoilMat.map = cyanSpiralYarnCrochet?.albedo ?? null;
      spiralCoilMat.bumpMap = cyanSpiralYarnCrochet?.bump ?? null;
      spiralCoilMat.bumpScale = 0.016;
      spiralCoilMat.normalMap = cyanSpiralYarnCrochet?.normal ?? null;
      spiralCoilMat.normalScale.set(0.96, 0.96);
      spiralCoilMat.roughnessMap = cyanSpiralYarnCrochet?.roughness ?? null;
      spiralCoilMat.aoMap = cyanSpiralYarnCrochet?.ao ?? null;
      spiralCoilMat.aoMapIntensity = 0.34;
      spiralCoilMat.roughness = 0.94;
      spiralCoilMat.metalness = 0.0;
      spiralCoilMat.sheen = 0.36;
      spiralCoilMat.sheenRoughness = 0.86;
      spiralCoilMat.envMapIntensity = 0.2;
      spiralCoilMat.needsUpdate = true;

      // 3. Fuzzy speckled dark charcoal wool felt visor & EQ patch (roughness: 1.0)
      darkRecessMat.color.set(charcoalFelt ? "#FFFFFF" : "#1E2126");
      darkRecessMat.map = charcoalFelt?.albedo ?? null;
      darkRecessMat.bumpMap = charcoalFelt?.bump ?? null;
      darkRecessMat.bumpScale = 0.02;
      darkRecessMat.normalMap = charcoalFelt?.normal ?? null;
      darkRecessMat.normalScale.set(0.82, 0.82);
      darkRecessMat.roughness = 1.0;
      darkRecessMat.metalness = 0.0;
      darkRecessMat.sheen = 0.14;
      darkRecessMat.sheenRoughness = 0.98;
      darkRecessMat.envMapIntensity = 0.04;
      darkRecessMat.needsUpdate = true;

      // 4. Satin-stitched dark-navy side cheek dashes & 3D braided waist cord
      stitchedYarnDashMat.color.set(navySatinStitch ? "#FFFFFF" : "#1D335B");
      stitchedYarnDashMat.map = navySatinStitch?.albedo ?? null;
      stitchedYarnDashMat.bumpMap = navySatinStitch?.bump ?? null;
      stitchedYarnDashMat.bumpScale = 0.02;
      stitchedYarnDashMat.normalMap = navySatinStitch?.normal ?? null;
      stitchedYarnDashMat.normalScale.set(0.92, 0.92);
      stitchedYarnDashMat.roughness = 0.92;
      stitchedYarnDashMat.metalness = 0.0;
      stitchedYarnDashMat.sheen = 0.26;
      stitchedYarnDashMat.needsUpdate = true;

      // 5. Solid matte root core under the 16-layer navy headband plush fur shells
      navyBandMat.color.set("#182C54");
      navyBandMat.map = null;
      navyBandMat.bumpMap = null;
      navyBandMat.bumpScale = 0;
      navyBandMat.normalMap = null;
      navyBandMat.roughnessMap = null;
      navyBandMat.aoMap = null;
      navyBandMat.displacementMap = null;
      navyBandMat.displacementScale = 0;
      navyBandMat.displacementBias = 0;
      navyBandMat.roughness = 0.98;
      navyBandMat.metalness = 0.0;
      navyBandMat.sheen = 0.18;
      navyBandMat.sheenRoughness = 0.92;
      navyBandMat.envMapIntensity = 0.08;
      navyBandMat.needsUpdate = true;

      // 5b. Solid matte root core under the 16-layer navy cat-ear & cuff plush fur shells
      catEarMat.color.set("#182C54");
      catEarMat.map = null;
      catEarMat.bumpMap = null;
      catEarMat.bumpScale = 0;
      catEarMat.normalMap = null;
      catEarMat.roughnessMap = null;
      catEarMat.aoMap = null;
      catEarMat.displacementMap = null;
      catEarMat.displacementScale = 0;
      catEarMat.displacementBias = 0;
      catEarMat.roughness = 0.98;
      catEarMat.metalness = 0.0;
      catEarMat.sheen = 0.18;
      catEarMat.sheenRoughness = 0.92;
      catEarMat.envMapIntensity = 0.08;
      catEarMat.needsUpdate = true;

      // 6. Matte dark-navy wool felt inner cat-ear triangles
      navyInnerEarMat.color.set(navyFelt ? "#FFFFFF" : "#1B2D52");
      navyInnerEarMat.map = navyFelt?.albedo ?? null;
      navyInnerEarMat.bumpMap = navyFelt?.bump ?? null;
      navyInnerEarMat.bumpScale = 0.016;
      navyInnerEarMat.normalMap = navyFelt?.normal ?? null;
      navyInnerEarMat.roughness = 1.0;
      navyInnerEarMat.metalness = 0.0;
      navyInnerEarMat.sheen = 0.14;
      navyInnerEarMat.needsUpdate = true;

      // 7. Handcrafted two-tone blue knitted earcup dome accent (fine 34x34 single-split gauge!)
      earcupTwoToneMat.color.set(twoToneEarcupCrochet ? "#FFFFFF" : "#2D5B9E");
      earcupTwoToneMat.map = twoToneEarcupCrochet?.albedo ?? null;
      earcupTwoToneMat.bumpMap = twoToneEarcupCrochet?.bump ?? null;
      earcupTwoToneMat.bumpScale = 0.018;
      earcupTwoToneMat.normalMap = twoToneEarcupCrochet?.normal ?? null;
      earcupTwoToneMat.normalScale.set(1.02, 1.02);
      earcupTwoToneMat.roughnessMap = twoToneEarcupCrochet?.roughness ?? null;
      earcupTwoToneMat.aoMap = twoToneEarcupCrochet?.ao ?? null;
      earcupTwoToneMat.aoMapIntensity = 0.36;
      earcupTwoToneMat.displacementMap = twoToneEarcupCrochet?.displacement ?? null;
      earcupTwoToneMat.displacementScale = 0.0065;
      earcupTwoToneMat.displacementBias = -0.0032;
      earcupTwoToneMat.roughness = 0.94;
      earcupTwoToneMat.metalness = 0.0;
      earcupTwoToneMat.clearcoat = 0.0;
      earcupTwoToneMat.sheen = 0.38;
      earcupTwoToneMat.sheenRoughness = 0.86;
      earcupTwoToneMat.envMapIntensity = 0.22;
      earcupTwoToneMat.needsUpdate = true;

      // 8. Flush curved concentric coiled-spiral crochet earcup backing disc
      spiralEarcupMat.color.set(spiralEarcup ? "#FFFFFF" : "#2BB3D4");
      spiralEarcupMat.map = spiralEarcup?.albedo ?? null;
      spiralEarcupMat.bumpMap = spiralEarcup?.bump ?? null;
      spiralEarcupMat.bumpScale = 0.018;
      spiralEarcupMat.normalMap = spiralEarcup?.normal ?? null;
      spiralEarcupMat.normalScale.set(1.0, 1.0);
      spiralEarcupMat.roughnessMap = spiralEarcup?.roughness ?? null;
      spiralEarcupMat.displacementMap = spiralEarcup?.displacement ?? null;
      spiralEarcupMat.displacementScale = 0.0045;
      spiralEarcupMat.displacementBias = -0.0022;
      spiralEarcupMat.roughness = 0.94;
      spiralEarcupMat.metalness = 0.0;
      spiralEarcupMat.sheen = 0.36;
      spiralEarcupMat.envMapIntensity = 0.22;
      spiralEarcupMat.needsUpdate = true;

      // 9. Solid matte root core under the 20-layer cream-white earpad plush fur shells
      creamCushionMat.color.set("#D8CBB8");
      creamCushionMat.map = null;
      creamCushionMat.bumpMap = null;
      creamCushionMat.bumpScale = 0;
      creamCushionMat.normalMap = null;
      creamCushionMat.roughnessMap = null;
      creamCushionMat.aoMap = null;
      creamCushionMat.displacementMap = null;
      creamCushionMat.displacementScale = 0;
      creamCushionMat.displacementBias = 0;
      creamCushionMat.roughness = 0.98;
      creamCushionMat.metalness = 0.0;
      creamCushionMat.sheen = 0.2;
      creamCushionMat.envMapIntensity = 0.08;
      creamCushionMat.needsUpdate = true;

      // 10. Radial coiled orange-coral yarn knots (#D9632B)
      coralButtonMat.color.set(coralKnot ? "#FFFFFF" : "#D9632B");
      coralButtonMat.map = coralKnot?.albedo ?? null;
      coralButtonMat.bumpMap = coralKnot?.bump ?? null;
      coralButtonMat.bumpScale = 0.03;
      coralButtonMat.normalMap = coralKnot?.normal ?? null;
      coralButtonMat.normalScale.set(1.12, 1.12);
      coralButtonMat.roughness = 0.92;
      coralButtonMat.metalness = 0.0;
      coralButtonMat.sheen = 0.28;
      coralButtonMat.needsUpdate = true;

      // 11. Tightly wound warm-grey cotton yarn U-yoke & stem
      yokeMat.color.set(wrappedCotton ? "#D0D4D8" : "#8B98A6");
      yokeMat.map = wrappedCotton?.albedo ?? null;
      yokeMat.bumpMap = wrappedCotton?.bump ?? null;
      yokeMat.bumpScale = 0.034;
      yokeMat.normalMap = wrappedCotton?.normal ?? null;
      yokeMat.normalScale.set(1.22, 1.22);
      yokeMat.roughnessMap = wrappedCotton?.roughness ?? null;
      yokeMat.roughness = 0.95;
      yokeMat.metalness = 0.0;
      yokeMat.sheen = 0.24;
      yokeMat.envMapIntensity = 0.12;
      yokeMat.needsUpdate = true;

      // 12. Solid matte root core under the 14-layer velvety golden-mustard plush fleece base ring
      haloMaterial.color.set("#B88938");
      haloMaterial.map = null;
      haloMaterial.bumpMap = null;
      haloMaterial.bumpScale = 0;
      haloMaterial.emissive.set("#5E4112");
      haloMaterial.emissiveIntensity = 0.0;
      haloMaterial.roughness = 0.98;
      haloMaterial.metalness = 0.0;
      haloMaterial.sheen = 0.24;
      haloMaterial.sheenRoughness = 0.9;
      haloMaterial.envMapIntensity = 0.08;
      haloMaterial.needsUpdate = true;
      haloRingMesh.scale.set(1, 1, 1.36);

      // 13. Soft matte horizontal satin-stitch embroidered cyan eyes, smile & EQ bars
      eyeMaterial.color.set(cyanSatinStitch ? "#FFFFFF" : "#32C5E9");
      eyeMaterial.map = cyanSatinStitch?.albedo ?? null;
      eyeMaterial.bumpMap = cyanSatinStitch?.bump ?? null;
      eyeMaterial.bumpScale = 0.024;
      eyeMaterial.normalMap = cyanSatinStitch?.normal ?? null;
      eyeMaterial.normalScale.set(1.05, 1.05);
      eyeMaterial.emissive.set("#199EC4");
      eyeMaterial.emissiveIntensity = 0.09;
      eyeMaterial.roughness = 0.88;
      eyeMaterial.metalness = 0.0;
      eyeMaterial.toneMapped = true;
      eyeMaterial.needsUpdate = true;

      eyeOuterRingMat.color.set("#168EB0");
      eyeOuterRingMat.emissive.set("#0E5D75");
      eyeOuterRingMat.emissiveIntensity = 0.07;
      eyeOuterRingMat.roughness = 0.9;
      eyeOuterRingMat.needsUpdate = true;

      eyeCatchlightMat.color.set("#E8F8FE");
      eyeCatchlightMat.emissive.set("#B8E4F2");
      eyeCatchlightMat.emissiveIntensity = 0.06;
      eyeCatchlightMat.roughness = 0.88;
      eyeCatchlightMat.needsUpdate = true;

      eyeGlowMaterial.opacity = 0.0;
      smileGlowMaterial.opacity = 0.0;

      smileMaterial.color.set(cyanSatinStitch ? "#FFFFFF" : "#32C5E9");
      smileMaterial.map = cyanSatinStitch?.albedo ?? null;
      smileMaterial.bumpMap = cyanSatinStitch?.bump ?? null;
      smileMaterial.bumpScale = 0.024;
      smileMaterial.normalMap = cyanSatinStitch?.normal ?? null;
      smileMaterial.normalScale.set(1.05, 1.05);
      smileMaterial.emissive.set("#199EC4");
      smileMaterial.emissiveIntensity = 0.08;
      smileMaterial.roughness = 0.88;
      smileMaterial.metalness = 0.0;
      smileMaterial.toneMapped = true;
      smileMaterial.needsUpdate = true;

      eqBarMaterial.color.set(cyanSatinStitch ? "#FFFFFF" : "#32C5E9");
      eqBarMaterial.map = cyanSatinStitch?.albedo ?? null;
      eqBarMaterial.bumpMap = cyanSatinStitch?.bump ?? null;
      eqBarMaterial.bumpScale = 0.02;
      eqBarMaterial.emissive.set("#199EC4");
      eqBarMaterial.emissiveIntensity = 0.08;
      eqBarMaterial.roughness = 0.88;
      eqBarMaterial.toneMapped = true;
      eqBarMaterial.needsUpdate = true;

      earcupDomeMeshes.forEach((m) => {
        m.material = earcupTwoToneMat;
      });
    } else {
      // Original Studio brushed silver-blue metal + glossy cobalt earcups + glowing cyan LEDs
      bodyShellMat.color.set("#C9D9E8");
      bodyShellMat.map = null;
      bodyShellMat.bumpMap = brushedTex ?? null;
      bodyShellMat.bumpScale = 0.004;
      bodyShellMat.normalMap = null;
      bodyShellMat.roughnessMap = null;
      bodyShellMat.aoMap = null;
      bodyShellMat.displacementMap = null;
      bodyShellMat.displacementScale = 0;
      bodyShellMat.roughness = 0.28;
      bodyShellMat.metalness = 0.72;
      bodyShellMat.clearcoat = 0.32;
      bodyShellMat.clearcoatRoughness = 0.24;
      bodyShellMat.sheen = 0;
      bodyShellMat.envMapIntensity = 1.15;
      bodyShellMat.needsUpdate = true;

      bezelMat.color.set("#DCE7F2");
      bezelMat.map = null;
      bezelMat.bumpMap = null;
      bezelMat.normalMap = null;
      bezelMat.roughnessMap = null;
      bezelMat.aoMap = null;
      bezelMat.roughness = 0.22;
      bezelMat.metalness = 0.82;
      bezelMat.sheen = 0;
      bezelMat.envMapIntensity = 1.25;
      bezelMat.needsUpdate = true;

      darkRecessMat.color.set("#101928");
      darkRecessMat.map = null;
      darkRecessMat.bumpMap = null;
      darkRecessMat.normalMap = null;
      darkRecessMat.roughness = 0.54;
      darkRecessMat.metalness = 0.16;
      darkRecessMat.sheen = 0;
      darkRecessMat.envMapIntensity = 0.35;
      darkRecessMat.needsUpdate = true;

      stitchedYarnDashMat.color.set("#1D2A3D");
      stitchedYarnDashMat.map = null;
      stitchedYarnDashMat.bumpMap = null;
      stitchedYarnDashMat.normalMap = null;
      stitchedYarnDashMat.roughness = 0.48;
      stitchedYarnDashMat.metalness = 0.38;
      stitchedYarnDashMat.sheen = 0;
      stitchedYarnDashMat.needsUpdate = true;

      navyBandMat.color.set("#132042");
      navyBandMat.map = null;
      navyBandMat.bumpMap = null;
      navyBandMat.normalMap = null;
      navyBandMat.roughnessMap = null;
      navyBandMat.aoMap = null;
      navyBandMat.displacementMap = null;
      navyBandMat.displacementScale = 0;
      navyBandMat.roughness = 0.46;
      navyBandMat.metalness = 0.2;
      navyBandMat.sheen = 0;
      navyBandMat.needsUpdate = true;

      catEarMat.color.set("#132042");
      catEarMat.map = null;
      catEarMat.bumpMap = null;
      catEarMat.normalMap = null;
      catEarMat.roughnessMap = null;
      catEarMat.aoMap = null;
      catEarMat.displacementMap = null;
      catEarMat.displacementScale = 0;
      catEarMat.roughness = 0.46;
      catEarMat.metalness = 0.2;
      catEarMat.sheen = 0;
      catEarMat.needsUpdate = true;

      navyInnerEarMat.color.set("#0C152B");
      navyInnerEarMat.map = null;
      navyInnerEarMat.bumpMap = null;
      navyInnerEarMat.normalMap = null;
      navyInnerEarMat.roughness = 0.85;
      navyInnerEarMat.needsUpdate = true;

      earcupTwoToneMat.color.set("#1E4ED8");
      earcupTwoToneMat.map = null;
      earcupTwoToneMat.bumpMap = null;
      earcupTwoToneMat.normalMap = null;
      earcupTwoToneMat.roughnessMap = null;
      earcupTwoToneMat.aoMap = null;
      earcupTwoToneMat.displacementMap = null;
      earcupTwoToneMat.displacementScale = 0;
      earcupTwoToneMat.roughness = 0.28;
      earcupTwoToneMat.metalness = 0.22;
      earcupTwoToneMat.clearcoat = 0.52;
      earcupTwoToneMat.sheen = 0;
      earcupTwoToneMat.envMapIntensity = 0.9;
      earcupTwoToneMat.needsUpdate = true;

      creamCushionMat.color.set("#E8D6B5");
      creamCushionMat.map = null;
      creamCushionMat.bumpMap = null;
      creamCushionMat.normalMap = null;
      creamCushionMat.roughnessMap = null;
      creamCushionMat.aoMap = null;
      creamCushionMat.displacementMap = null;
      creamCushionMat.displacementScale = 0;
      creamCushionMat.roughness = 0.78;
      creamCushionMat.sheen = 0;
      creamCushionMat.needsUpdate = true;

      earcupAccentMaterial.color.set("#38E8FF");
      earcupAccentMaterial.emissive.set("#1BD4FA");
      earcupAccentMaterial.emissiveIntensity = 0.85;
      earcupAccentMaterial.roughness = 0.22;
      earcupAccentMaterial.toneMapped = false;
      earcupAccentMaterial.needsUpdate = true;

      coralButtonMat.color.set("#F06449");
      coralButtonMat.map = null;
      coralButtonMat.bumpMap = null;
      coralButtonMat.normalMap = null;
      coralButtonMat.roughness = 0.32;
      coralButtonMat.metalness = 0.08;
      coralButtonMat.sheen = 0;
      coralButtonMat.needsUpdate = true;

      yokeMat.color.set("#7387A0");
      yokeMat.map = null;
      yokeMat.bumpMap = brushedTex ?? null;
      yokeMat.bumpScale = 0.004;
      yokeMat.normalMap = null;
      yokeMat.roughnessMap = null;
      yokeMat.roughness = 0.34;
      yokeMat.metalness = 0.78;
      yokeMat.sheen = 0;
      yokeMat.envMapIntensity = 1.05;
      yokeMat.needsUpdate = true;

      haloMaterial.color.set("#E9A93B");
      haloMaterial.map = null;
      haloMaterial.bumpMap = null;
      haloMaterial.emissive.set("#C97D1E");
      haloMaterial.emissiveIntensity = 0.5;
      haloMaterial.roughness = 0.26;
      haloMaterial.metalness = 0.58;
      haloMaterial.sheen = 0;
      haloMaterial.envMapIntensity = 1.15;
      haloMaterial.needsUpdate = true;
      haloRingMesh.scale.set(1, 1, 0.65);

      eyeMaterial.color.set("#38E8FF");
      eyeMaterial.map = null;
      eyeMaterial.bumpMap = null;
      eyeMaterial.normalMap = null;
      eyeMaterial.emissive.set("#22E4FF");
      eyeMaterial.emissiveIntensity = 0.92;
      eyeMaterial.roughness = 0.18;
      eyeMaterial.toneMapped = false;
      eyeMaterial.needsUpdate = true;

      eyeOuterRingMat.color.set("#00B4DF");
      eyeOuterRingMat.emissive.set("#008EB8");
      eyeOuterRingMat.emissiveIntensity = 0.4;
      eyeOuterRingMat.roughness = 0.22;
      eyeOuterRingMat.needsUpdate = true;

      eyeCatchlightMat.color.set("#FFFFFF");
      eyeCatchlightMat.emissive.set("#DDF7FF");
      eyeCatchlightMat.emissiveIntensity = 0.45;
      eyeCatchlightMat.roughness = 0.2;
      eyeCatchlightMat.needsUpdate = true;

      eyeGlowMaterial.opacity = 0.44;
      smileGlowMaterial.opacity = 0.24;

      smileMaterial.color.set("#38E8FF");
      smileMaterial.map = null;
      smileMaterial.bumpMap = null;
      smileMaterial.normalMap = null;
      smileMaterial.emissive.set("#24E4FF");
      smileMaterial.emissiveIntensity = 0.9;
      smileMaterial.roughness = 0.2;
      smileMaterial.toneMapped = false;
      smileMaterial.needsUpdate = true;

      eqBarMaterial.color.set("#38E8FF");
      eqBarMaterial.map = null;
      eqBarMaterial.bumpMap = null;
      eqBarMaterial.emissive.set("#1EE0FF");
      eqBarMaterial.emissiveIntensity = 0.88;
      eqBarMaterial.roughness = 0.2;
      eqBarMaterial.toneMapped = false;
      eqBarMaterial.needsUpdate = true;

      earcupDomeMeshes.forEach((m) => {
        m.material = earcupTwoToneMat;
      });
    }
  };

  setFinishMode(initialFinishMode);

  const dispose = () => {
    plushFurRigs.forEach((r) => r.dispose());
    disposables.geometries.forEach((g) => g.dispose());
    disposables.materials.forEach((m) => m.dispose());
    disposables.textures.forEach((t) => t.dispose());
  };

  return {
    root,
    micPivot,
    bodyGroup,
    headsetGroup,
    catEarsGroup,
    yokeGroup,
    haloGroup,
    sparksGroup,
    eyesGroup,
    leftEyePivot,
    rightEyePivot,
    leftEyeExpressions,
    rightEyeExpressions,
    smileGroup,
    smileTubeMesh,
    smileGlowMesh,
    eyeMaterial,
    eyeGlowMaterial,
    smileMaterial,
    smileGlowMaterial,
    earcupAccentMaterial,
    haloMaterial,
    haloUnderGlowMaterial,
    eqBarsMesh,
    eqBarBasePositions,
    smileBaseCurvePoints,
    setFinishMode,
    setEyeExpression,
    dispose,
  };
}
