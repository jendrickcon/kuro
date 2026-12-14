import * as THREE from "three";

export interface PlushFurShellConfig {
  /** Primary plush fleece/minky fur albedo color */
  color: string;
  /** Deeper warm/cool shaded root color near shellHeight = 0 */
  rootColor: string;
  /** Soft backlit velvety rim fuzz tint around silhouettes */
  rimColor: string;
  /** Number of concentric extruded shells (shell 0 = solid root coat, 1..N-1 = tapered fur) */
  shellCount?: number;
  /** Extruded fur strand length in local world units */
  furLength?: number;
  /** Surface-space triplanar tiling density (higher = finer velvety plush pile) */
  density?: number;
  /** Subtle downward gravity droop & organic combing flow proportional to shellHeight^2 */
  gravityDroop?: number;
  /** Root ambient occlusion floor (0.45..0.65) */
  rootAO?: number;
  /** Rim fuzz backlit sheen strength */
  rimStrength?: number;
  /**
   * Analytical soft contact shadow mode:
   * 0 = none
   * 1 = cream-white microphone body (headband arch AO + L/R earpad ring AO + visor/waist/EQ tuck AO)
   * 2 = cream earpad cushions (inner body-tuck crease + outer blue-dome seat crease)
   * 3 = navy headband (soft under-arch AO facing capsule crown)
   */
  contactAOMode?: 0 | 1 | 2 | 3;
}

export interface PlushFurShellRig {
  mesh: THREE.InstancedMesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

// =============================================================================
// SINGLE CACHED SEAMLESS 256x256 PROCEDURAL FLUFFY PLUSH STRAND FIELD
//   R = finely tapered conical micro-strand peak height (0..1) — airy plush tips!
//   G = per-strand warm/cool fiber micro-variation (0..1)
//   B = subtle organic pile clumping & combing flow variation (0..1)
// =============================================================================
let cachedFurFieldTexture: THREE.DataTexture | null = null;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getSharedPlushFurFieldTexture(): THREE.DataTexture {
  if (cachedFurFieldTexture) return cachedFurFieldTexture;

  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const heightField = new Float32Array(size * size);
  const tintField = new Float32Array(size * size);
  const clumpField = new Float32Array(size * size);
  const rand = mulberry32(918273);

  // Subtle low-frequency organic plush tuft clumping (2D periodic harmonics so 100% tileable!)
  for (let y = 0; y < size; y++) {
    const ty = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const tx = (x / size) * Math.PI * 2;
      const idx = y * size + x;
      const clump =
        0.5 +
        0.22 * Math.sin(tx * 4 + ty * 3 + 0.7) +
        0.16 * Math.cos(tx * 7 - ty * 5 + 1.9) +
        0.12 * Math.sin(tx * 11 + ty * 9 + 0.3);
      clumpField[idx] = Math.max(0, Math.min(1, clump));
      tintField[idx] = 0.5;
      heightField[idx] = 0.04;
    }
  }

  // Scatter ~11,664 jittered overlapping fine plush hairs (toroidally wrapped for 100% seamless tiling).
  // Stratified jittered grid guarantees lush uniform coverage with ZERO bald spots and ZERO grid lines,
  // while 30% wispy taller guard hairs create the signature Plush Octopus airy edge halo!
  const gridCells = 108;
  const cellStep = size / gridCells;

  for (let gy = 0; gy < gridCells; gy++) {
    for (let gx = 0; gx < gridCells; gx++) {
      const cx = (gx + 0.06 + rand() * 0.88) * cellStep;
      const cy = (gy + 0.06 + rand() * 0.88) * cellStep;

      const rPick = rand();
      const isGuardHair = rPick > 0.7;
      const peakH = isGuardHair
        ? 0.82 + rand() * 0.18
        : 0.42 + rand() * 0.44;
      const radius = isGuardHair
        ? 1.28 + rand() * 0.44
        : 1.48 + rand() * 0.64;
      const strandTint = 0.28 + rand() * 0.72;

      const rCeil = Math.ceil(radius);
      const baseX = Math.floor(cx);
      const baseY = Math.floor(cy);

      for (let dy = -rCeil; dy <= rCeil; dy++) {
        const py = (baseY + dy + size * 2) % size;
        const distY = baseY + dy + 0.5 - cy;
        for (let dx = -rCeil; dx <= rCeil; dx++) {
          const px = (baseX + dx + size * 2) % size;
          const distX = baseX + dx + 0.5 - cx;
          const dist = Math.hypot(distX, distY);
          if (dist >= radius) continue;

          // Finer, softer tapered plush needle cone (plump fuzzy base -> whisper-thin airy tip!)
          const normDist = dist / radius;
          const taper = Math.pow(1 - normDist * normDist, 0.84);
          const h = peakH * taper;
          const idx = py * size + px;
          if (h > heightField[idx]) {
            heightField[idx] = h;
            tintField[idx] = strandTint;
          }
        }
      }
    }
  }

  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    data[o] = Math.round(Math.max(0, Math.min(1, heightField[i])) * 255);
    data[o + 1] = Math.round(Math.max(0, Math.min(1, tintField[i])) * 255);
    data[o + 2] = Math.round(Math.max(0, Math.min(1, clumpField[i])) * 255);
    data[o + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;

  cachedFurFieldTexture = tex;
  return tex;
}

const PLUSH_FUR_VERTEX_SHADER = /* glsl */ `
  attribute float aShellHeight;

  uniform float uFurLength;
  uniform float uGravityDroop;

  varying float vShellHeight;
  varying vec3 vSurfacePos;
  varying vec3 vSurfaceNormal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vShellHeight = aShellHeight;
    vSurfacePos = position;
    vSurfaceNormal = normalize(normal);

    // Smooth shell progression gives dense velvety plush body + airy wispy outer halo
    float baseOffset = 0.0025;
    float hCurve = pow(aShellHeight, 0.86);
    vec3 displaced = position + vSurfaceNormal * (baseOffset + uFurLength * hCurve);

    // Gentle organic combing flow projected onto surface tangent plane + subtle plush gravity droop
    float combCurve = aShellHeight * aShellHeight;
    vec3 downVec = vec3(0.0, -1.0, 0.0);
    vec3 tangentDown = downVec - vSurfaceNormal * dot(downVec, vSurfaceNormal);
    vec3 swirlDir = cross(vSurfaceNormal, vec3(0.0, 1.0, 0.0));
    float combWave = sin(position.y * 14.0 + position.x * 11.0 - position.z * 9.0);
    float combWave2 = cos(position.x * 17.0 - position.y * 12.0 + position.z * 13.0);

    displaced += tangentDown * (uGravityDroop * combCurve);
    displaced += swirlDir * (uFurLength * 0.14 * combWave * combCurve);
    displaced.y -= uGravityDroop * 0.35 * combCurve;
    displaced += vSurfaceNormal * (uFurLength * 0.05 * combWave2 * combCurve);

    vec4 worldPosition = modelMatrix * instanceMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vSurfaceNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const PLUSH_FUR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uFurField;
  uniform vec3 uBaseColor;
  uniform vec3 uRootColor;
  uniform vec3 uRimColor;
  uniform float uDensity;
  uniform float uRootAO;
  uniform float uRimStrength;
  uniform float uContactAOMode;
  uniform vec3 uKeyLightDir;
  uniform vec3 uRimLightDir;

  varying float vShellHeight;
  varying vec3 vSurfacePos;
  varying vec3 vSurfaceNormal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  // Seamless isotropic 3D triplanar sampling on UN-EXTRUDED surface position:
  // guarantees 100% continuous strands from root to wispy tip with ZERO UV seam & ZERO stretch!
  vec3 sampleTriplanarFur(vec3 p, vec3 n, float density, float h) {
    vec3 an = abs(normalize(n));
    vec3 w = smoothstep(0.28, 0.57, an);

    // Gentle organic combing curl along shell height so tall hairs arc gracefully
    vec2 curl = vec2(
      sin(p.y * 12.0 + p.z * 9.0) * 0.016,
      cos(p.x * 11.0 - p.y * 8.0) * 0.016 - 0.012
    ) * (h * h);

    vec3 sX = texture2D(uFurField, p.yz * density + curl).rgb;
    vec3 sY = texture2D(uFurField, p.xz * density + curl).rgb;
    vec3 sZ = texture2D(uFurField, p.xy * density + curl).rgb;

    float hX = sX.r * w.x;
    float hY = sY.r * w.y;
    float hZ = sZ.r * w.z;

    float bestH = hX;
    float bestTint = sX.g;
    float bestClump = sX.b;

    if (hY > bestH) {
      bestH = hY;
      bestTint = sY.g;
      bestClump = sY.b;
    }
    if (hZ > bestH) {
      bestH = hZ;
      bestTint = sZ.g;
      bestClump = sZ.b;
    }

    return vec3(bestH, bestTint, bestClump);
  }

  // Analytical soft ambient-occlusion contact shadows where headset & accents press into plush fur
  float computeContactAO(vec3 p) {
    float ao = 1.0;

    if (uContactAOMode > 0.5 && uContactAOMode < 1.5) {
      // Mode 1: Fluffy Cream-White Microphone Body Capsule
      // 1) Soft plush crease shadow right underneath the navy cat-ear headband arch
      float bandZ = 1.0 - smoothstep(0.08, 0.28, abs(p.z));
      float bandCrown = smoothstep(0.54, 0.80, p.y);
      float bandShoulders = smoothstep(0.46, 0.68, abs(p.x)) * smoothstep(0.26, 0.56, p.y);
      float headbandShadow = clamp(max(bandCrown, bandShoulders * 0.92) * bandZ, 0.0, 1.0);
      ao *= mix(1.0, 0.60, headbandShadow);

      // 2) Soft circular plush contact halo around BOTH left & right cream earpad cushions
      vec2 earDelta = vec2((p.y - 0.075) / 0.44, p.z / 0.38);
      float earRadial = length(earDelta);
      float earFlank = smoothstep(0.44, 0.67, abs(p.x));
      float earpadShadow = earFlank * (1.0 - smoothstep(0.70, 1.24, earRadial));
      ao *= mix(1.0, 0.58, earpadShadow);

      // 3) Gentle recess tuck shadow along the 3D braided navy waist yarn cord
      float waistTuck = 1.0 - smoothstep(0.012, 0.074, abs(p.y + 0.215));
      ao *= mix(1.0, 0.78, waistTuck);

      // 4) Soft crease shadow hugging the 3D braided cream visor rope frame
      vec2 visorDelta = vec2(abs(p.x) - 0.43, abs(p.y - 0.195) - 0.30);
      float visorDist = abs(length(max(visorDelta, 0.0)) + min(max(visorDelta.x, visorDelta.y), 0.0));
      float visorTuck = smoothstep(0.32, 0.48, p.z) * (1.0 - smoothstep(0.015, 0.095, visorDist));
      ao *= mix(1.0, 0.80, visorTuck);

      // 5) Gentle warm under-belly shadow above U-yoke
      float underBelly = 1.0 - smoothstep(-0.76, -0.44, p.y);
      ao *= mix(1.0, 0.84, underBelly);
    } else if (uContactAOMode > 1.5 && uContactAOMode < 2.5) {
      // Mode 2: Cream Earpad Cushions (lathe +Y points outward from capsule to blue dome)
      float innerCrease = 1.0 - smoothstep(-0.10, 0.015, p.y);
      float outerCrease = smoothstep(0.055, 0.135, p.y);
      ao *= mix(1.0, 0.66, innerCrease);
      ao *= mix(1.0, 0.75, outerCrease);
    } else if (uContactAOMode > 2.5) {
      // Mode 3: Navy Headband (soft shadow on underside resting against body crown)
      float underArch = smoothstep(0.55, 0.92, p.y) * (1.0 - smoothstep(-0.08, 0.06, vSurfaceNormal.y));
      ao *= mix(1.0, 0.74, underArch);
    }

    return ao;
  }

  void main() {
    float h = vShellHeight;
    float localHeightScale = 1.0;

    // Keep the recessed dark wool-felt visor window AND lower EQ felt patch 100% free of poking body fur!
    if (uContactAOMode > 0.5 && uContactAOMode < 1.5 && vSurfacePos.z > 0.34) {
      vec2 q = abs(vec2(vSurfacePos.x, vSurfacePos.y - 0.195)) - vec2(0.295, 0.165);
      float visorSdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.135;
      if (visorSdf < 0.0) {
        discard;
      }
      // Gently trim fur height right over the lower charcoal EQ felt patch & coral knots
      vec2 eqQ = abs(vec2(vSurfacePos.x, vSurfacePos.y + 0.455)) - vec2(0.175, 0.045);
      float eqSdf = length(max(eqQ, 0.0)) + min(max(eqQ.x, eqQ.y), 0.0) - 0.05;
      if (eqSdf < 0.0 && h > 0.18) {
        discard;
      }
      // Gently hug shorter plush right around the visor rope perimeter so rope sits crisp & snug
      localHeightScale = mix(0.68, 1.0, smoothstep(0.0, 0.075, visorSdf));
    }

    vec3 furData = sampleTriplanarFur(vSurfacePos, vSurfaceNormal, uDensity, h);
    float strandHeight = furData.r;
    float strandTint = furData.g;
    float clump = furData.b;

    // Shell 0 (h < 0.001) is the opaque velvety plush root coat; outer shells taper into wispy hairs!
    if (h > 0.001) {
      float modulatedPeak = strandHeight * mix(0.84, 1.10, clump) * localHeightScale;
      if (h > modulatedPeak) {
        discard;
      }
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L_key = normalize(uKeyLightDir);
    vec3 L_rim = normalize(uRimLightDir);

    // 1. Warm Half-Lambert diffuse lighting (plush velvet scatter wrap — zero plastic sheen!)
    float ndlKey = dot(N, L_key) * 0.5 + 0.5;
    float warmDiffuse = mix(0.36, 1.12, ndlKey * ndlKey);

    // Soft hemisphere sky/ground fill + warm studio bounce from below
    float hemiMix = N.y * 0.5 + 0.5;
    vec3 hemiLight = mix(vec3(0.40, 0.31, 0.24), vec3(1.06, 1.01, 0.95), hemiMix);
    float underBounce = max(0.0, -N.y) * 0.16;

    // 2. Soft warm root-to-tip plush AO + airy tip lift (matching Plush Octopus fluffy pile!)
    float rootFactor = pow(h, 0.68);
    float rootAO = mix(uRootAO, 1.0, rootFactor);
    float airyTipLift = mix(1.0, 1.13, h * h);

    // 3. Analytical soft contact shadows (headband arch, earpad rings, waist & visor tucks)
    float contactAO = computeContactAO(vSurfacePos);

    // Subtle per-fiber tonal variation + root-to-tip plush warmth gradient
    vec3 fiberBase = mix(uRootColor, uBaseColor, smoothstep(0.0, 0.80, rootFactor));
    fiberBase *= mix(0.93, 1.07, strandTint);
    fiberBase *= mix(0.95, 1.05, clump);

    // Combine soft studio lighting
    vec3 keyTint = vec3(1.05, 0.98, 0.90);
    vec3 litColor = fiberBase * (
      keyTint * warmDiffuse * 0.76 +
      hemiLight * 0.36 +
      vec3(0.94, 0.76, 0.50) * underBounce
    );
    litColor *= rootAO * contactAO * airyTipLift;

    // 4. Lush backlit Fresnel silhouette fuzz halo (signature Plush Octopus fuzzy edge glow!)
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndv, 1.98);
    float backRimBoost = 0.62 + 0.38 * (dot(N, L_rim) * 0.5 + 0.5);
    float tipRimWeight = mix(0.22, 1.0, pow(h, 0.75));
    vec3 rimGlow = uRimColor * fresnel * uRimStrength * backRimBoost * tipRimWeight * contactAO;

    vec3 finalColor = litColor + rimGlow;

    gl_FragColor = vec4(finalColor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Creates a single-draw-call multi-layer GLSL Shell-Texturing Plush Fur InstancedMesh
 * over any source BufferGeometry (body capsule, headband, cat ears, cushions, base ring).
 */
export function createPlushFurShellMesh(
  sourceGeometry: THREE.BufferGeometry,
  config: PlushFurShellConfig
): PlushFurShellRig {
  const shellCount = Math.max(4, Math.min(28, config.shellCount ?? 20));
  const furField = getSharedPlushFurFieldTexture();

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = sourceGeometry.index;
  instGeo.attributes.position = sourceGeometry.attributes.position;
  instGeo.attributes.normal = sourceGeometry.attributes.normal;
  if (sourceGeometry.attributes.uv) {
    instGeo.attributes.uv = sourceGeometry.attributes.uv;
  }
  instGeo.instanceCount = shellCount;

  const shellHeights = new Float32Array(shellCount);
  for (let i = 0; i < shellCount; i++) {
    shellHeights[i] = shellCount > 1 ? i / (shellCount - 1) : 0;
  }
  instGeo.setAttribute(
    "aShellHeight",
    new THREE.InstancedBufferAttribute(shellHeights, 1)
  );

  sourceGeometry.computeBoundingSphere();
  if (sourceGeometry.boundingSphere) {
    instGeo.boundingSphere = sourceGeometry.boundingSphere.clone();
    instGeo.boundingSphere.radius += (config.furLength ?? 0.06) + 0.06;
  }

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uFurField: { value: furField },
      uBaseColor: { value: new THREE.Color(config.color) },
      uRootColor: { value: new THREE.Color(config.rootColor) },
      uRimColor: { value: new THREE.Color(config.rimColor) },
      uFurLength: { value: config.furLength ?? 0.06 },
      uDensity: { value: config.density ?? 1.88 },
      uGravityDroop: { value: config.gravityDroop ?? 0.018 },
      uRootAO: { value: config.rootAO ?? 0.54 },
      uRimStrength: { value: config.rimStrength ?? 0.56 },
      uContactAOMode: { value: config.contactAOMode ?? 0 },
      uKeyLightDir: { value: new THREE.Vector3(-2.9, 3.1, 3.35).normalize() },
      uRimLightDir: { value: new THREE.Vector3(3.1, 1.8, -2.5).normalize() },
    },
    vertexShader: PLUSH_FUR_VERTEX_SHADER,
    fragmentShader: PLUSH_FUR_FRAGMENT_SHADER,
    side: THREE.FrontSide,
    depthTest: true,
    depthWrite: true,
    transparent: false,
  });

  const mesh = new THREE.InstancedMesh(instGeo, material, shellCount);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < shellCount; i++) {
    mesh.setMatrixAt(i, identity);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  const dispose = () => {
    instGeo.deleteAttribute("position");
    instGeo.deleteAttribute("normal");
    instGeo.deleteAttribute("uv");
    instGeo.index = null;
    instGeo.dispose();
    material.dispose();
  };

  return { mesh, material, dispose };
}
