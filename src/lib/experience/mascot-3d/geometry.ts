import * as THREE from "three";
import { KURO_MASCOT_GRILLE_SPEC } from "@/lib/experience/kuro-mascot-identity";
import { createDisposableRegistry } from "@/lib/experience/webgl/disposal";
import {
  createKuroMascot3DMaterials,
  type KuroMascot3DMaterials,
} from "@/lib/experience/mascot-3d/materials";

export interface Kuro3DVentPlacement {
  key: string;
  group: "top" | "left" | "right";
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rx: number;
  ry: number;
  rz: number;
}

/** Conservative outer bounds of `DigitalDisplayBezel` in KuroBodyGroup local space. */
export const KURO_3D_BEZEL_BOUNDS = Object.freeze({
  minX: -0.478,
  maxX: 0.478,
  minY: -0.148,
  maxY: 0.528,
});

const TOP_VENT_YS = [0.605, 0.66, 0.715] as const;
const SIDE_VENT_YS = [0.08, 0.19, 0.3] as const;
const SIDE_VENT_THETA_RAD = (51 * Math.PI) / 180;
const SHELL_RX_AT_SIDE = 0.718;
const SHELL_Z_SCALE = 0.76;

function buildTopVents(): Kuro3DVentPlacement[] {
  return TOP_VENT_YS.map((y, idx) => {
    const t = idx / Math.max(1, TOP_VENT_YS.length - 1);
    const rx = 0.654 - t * 0.088;
    const z = rx * SHELL_Z_SCALE + 0.004;
    return {
      key: `top-${idx}`,
      group: "top",
      x: 0,
      y,
      z,
      width: 0.175,
      height: 0.022,
      rx: -0.52 - t * 0.18,
      ry: 0,
      rz: 0,
    };
  });
}

function buildSideVents(side: -1 | 1): Kuro3DVentPlacement[] {
  const group = side === -1 ? "left" : "right";
  const sinT = Math.sin(SIDE_VENT_THETA_RAD);
  const cosT = Math.cos(SIDE_VENT_THETA_RAD);
  const baseX = side * sinT * SHELL_RX_AT_SIDE;
  const baseZ = cosT * (SHELL_RX_AT_SIDE * SHELL_Z_SCALE) + 0.004;

  return SIDE_VENT_YS.map((y, idx) => ({
    key: `${group}-${idx}`,
    group,
    x: baseX,
    y,
    z: baseZ,
    width: 0.11,
    height: 0.024,
    rx: 0,
    ry: side * (SIDE_VENT_THETA_RAD * 0.85),
    rz: 0,
  }));
}

/**
 * Pure 3+3+3 outer-frame grille placements shared with unit geometry verification:
 * - 3 centered horizontal crown slots above `KURO_3D_BEZEL_BOUNDS.maxY`
 * - 3 mirrored left outer-frame capsule slots cleanly outside `minX`
 * - 3 mirrored right outer-frame capsule slots cleanly outside `maxX`
 * - 0 lower grille bands, 0 marks inside `DigitalDisplay`
 */
export const KURO_3D_GRILLE_LAYOUT: Readonly<{
  rules: typeof KURO_MASCOT_GRILLE_SPEC;
  topVents: readonly Kuro3DVentPlacement[];
  leftVents: readonly Kuro3DVentPlacement[];
  rightVents: readonly Kuro3DVentPlacement[];
}> = Object.freeze({
  rules: KURO_MASCOT_GRILLE_SPEC,
  topVents: Object.freeze(buildTopVents()),
  leftVents: Object.freeze(buildSideVents(-1)),
  rightVents: Object.freeze(buildSideVents(1)),
});

export interface KuroMascot3DRig {
  root: THREE.Group;
  micPivot: THREE.Group;
  bodyGroup: THREE.Group;
  silverShell: THREE.Mesh;
  topFrameVents: THREE.InstancedMesh;
  leftFrameVents: THREE.InstancedMesh;
  rightFrameVents: THREE.InstancedMesh;
  displayBezel: THREE.Mesh;
  digitalDisplay: THREE.Group;
  lowerStatusPanel: THREE.Group;
  coralControls: THREE.Group;
  headsetGroup: THREE.Group;
  yokeGroup: THREE.Group;
  haloGroup: THREE.Group;
  eyesGroup: THREE.Group;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  smileGroup: THREE.Group;
  eqBarsMesh: THREE.InstancedMesh;
  eqBarBasePositions: Array<{ x: number; y: number; z: number; baseScale: number }>;
  materials: KuroMascot3DMaterials;
  materialCount: number;
  resourceCounts: () => ReturnType<ReturnType<typeof createDisposableRegistry>["getCounts"]>;
  dispose: () => void;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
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
  // Curve the base slightly downward toward the center and upward at the outer corners
  // so it conforms cleanly to the elliptical headband curvature with zero underside poke-through.
  s.moveTo(-0.142, 0.032);
  s.quadraticCurveTo(-0.115, 0.165, -0.02, 0.25);
  s.quadraticCurveTo(0.0, 0.272, 0.02, 0.25);
  s.quadraticCurveTo(0.115, 0.165, 0.142, 0.032);
  s.quadraticCurveTo(0.0, 0.012, -0.142, 0.032);
  s.closePath();
  return s;
}

type SmileCubicSegment = readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
];

const APPROVED_SVG_SMILE_SEGMENTS: readonly SmileCubicSegment[] = [
  [
    [132, 157.5],
    [134.5, 162.5],
    [136, 165],
    [138.5, 164.5],
  ],
  [
    [138.5, 164.5],
    [141, 164],
    [142, 159],
    [144.5, 159.5],
  ],
  [
    [144.5, 159.5],
    [147.5, 160],
    [148.5, 169.5],
    [152, 169.5],
  ],
  [
    [152, 169.5],
    [155.5, 169.5],
    [157, 162.5],
    [160, 162.5],
  ],
  [
    [160, 162.5],
    [163, 162.5],
    [164.5, 169.5],
    [168, 169.5],
  ],
  [
    [168, 169.5],
    [171.5, 169.5],
    [172.5, 160],
    [175.5, 159.5],
  ],
  [
    [175.5, 159.5],
    [178, 159],
    [179, 164],
    [181.5, 164.5],
  ],
  [
    [181.5, 164.5],
    [184, 165],
    [185.5, 162.5],
    [188, 157.5],
  ],
];

function evalCubicBezierPoint(seg: SmileCubicSegment, t: number): readonly [number, number] {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const w0 = mt2 * mt;
  const w1 = 3 * mt2 * t;
  const w2 = 3 * mt * t2;
  const w3 = t2 * t;
  const [p0, c1, c2, p3] = seg;
  return [
    w0 * p0[0] + w1 * c1[0] + w2 * c2[0] + w3 * p3[0],
    w0 * p0[1] + w1 * c1[1] + w2 * c2[1] + w3 * p3[1],
  ];
}

function buildSmileCurvePoints(amplitudeScale = 1, smileLift = 1): THREE.Vector3[] {
  const subdivisions = 6;
  const out: THREE.Vector3[] = [];
  for (let sIdx = 0; sIdx < APPROVED_SVG_SMILE_SEGMENTS.length; sIdx++) {
    const seg = APPROVED_SVG_SMILE_SEGMENTS[sIdx];
    const startStep = sIdx === 0 ? 0 : 1;
    for (let step = startStep; step <= subdivisions; step++) {
      const t = step / subdivisions;
      const [svgX, svgY] = evalCubicBezierPoint(seg, t);
      const nx = (svgX - 160) / 28;
      const x = nx * 0.275;
      const rawY = (163.5 - svgY) * (0.55 / 56);
      const baseY = (nx * nx - 0.52) * 0.068;
      const y = baseY * smileLift + (rawY - baseY) * amplitudeScale;
      const zCurve = (1 - nx * nx) * 0.026;
      out.push(new THREE.Vector3(x, y, zCurve));
    }
  }
  return out;
}

function populateVentMesh(
  name: string,
  capsuleGeo: THREE.BufferGeometry,
  material: THREE.Material,
  placements: readonly Kuro3DVentPlacement[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(capsuleGeo, material, placements.length);
  mesh.name = name;
  const dummy = new THREE.Object3D();

  placements.forEach((slot, idx) => {
    dummy.position.set(slot.x, slot.y, slot.z);
    dummy.rotation.set(slot.rx, slot.ry, slot.rz);
    dummy.scale.set(slot.width / 0.12, slot.height / 0.022, 0.55);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Builds Kuro's asset-free procedural 3D studio guide mascot matching the locked
 * Section 4 scene graph and clean 3+3+3 outer-frame capsule grille.
 */
export function buildKuroMascot3DRig(maxAnisotropy: number): KuroMascot3DRig {
  const registry = createDisposableRegistry();
  const materials = createKuroMascot3DMaterials(registry, maxAnisotropy);
  const dummy = new THREE.Object3D();

  const root = new THREE.Group();
  root.name = "KuroMascotRoot";

  const micPivot = new THREE.Group();
  micPivot.name = "KuroMicPivot";
  root.add(micPivot);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = "KuroBodyGroup";
  micPivot.add(bodyGroup);

  // 1. SilverBlueShell + clean 3+3+3 outer-frame vents
  const bodyProfile: THREE.Vector2[] = [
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
  const shellGeo = registry.trackGeometry(new THREE.LatheGeometry(bodyProfile, 24));
  shellGeo.scale(1.0, 1.0, SHELL_Z_SCALE);
  const silverShell = new THREE.Mesh(shellGeo, materials.silverBody);
  silverShell.name = "SilverBlueShell";
  bodyGroup.add(silverShell);

  const seamGeo = registry.trackGeometry(new THREE.TorusGeometry(0.705, 0.02, 6, 26));
  seamGeo.rotateX(Math.PI / 2);
  seamGeo.scale(1.0, 1.0, SHELL_Z_SCALE);
  const seamMesh = new THREE.Mesh(seamGeo, materials.darkRecess);
  seamMesh.position.y = -0.215;
  silverShell.add(seamMesh);

  const collarGeo = registry.trackGeometry(new THREE.TorusGeometry(0.712, 0.013, 6, 26));
  collarGeo.rotateX(Math.PI / 2);
  collarGeo.scale(1.0, 1.0, SHELL_Z_SCALE);
  const collarMesh = new THREE.Mesh(collarGeo, materials.silverBezel);
  collarMesh.position.y = -0.245;
  silverShell.add(collarMesh);

  const ventCapsuleGeo = registry.trackGeometry(new THREE.CapsuleGeometry(0.011, 0.098, 4, 8));
  ventCapsuleGeo.rotateZ(Math.PI / 2);

  const topFrameVents = populateVentMesh(
    "TopFrameVents",
    ventCapsuleGeo,
    materials.ventSlot,
    KURO_3D_GRILLE_LAYOUT.topVents,
  );
  const leftFrameVents = populateVentMesh(
    "LeftFrameVents",
    ventCapsuleGeo,
    materials.ventSlot,
    KURO_3D_GRILLE_LAYOUT.leftVents,
  );
  const rightFrameVents = populateVentMesh(
    "RightFrameVents",
    ventCapsuleGeo,
    materials.ventSlot,
    KURO_3D_GRILLE_LAYOUT.rightVents,
  );
  silverShell.add(topFrameVents, leftFrameVents, rightFrameVents);

  // 2. DigitalDisplayBezel -> DigitalDisplay -> KuroEyesGroup + KuroSmileGroup
  const bezelShape = createRoundedRectShape(0.92, 0.64, 0.2);
  const bezelHole = createRoundedRectShape(0.81, 0.54, 0.155);
  bezelShape.holes.push(bezelHole);
  const bezelGeo = registry.trackGeometry(
    new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 6,
    }),
  );
  bezelGeo.center();
  const displayBezel = new THREE.Mesh(bezelGeo, materials.silverBezel);
  displayBezel.name = "DigitalDisplayBezel";
  displayBezel.position.set(0, 0.19, 0.545);
  bodyGroup.add(displayBezel);

  const digitalDisplay = new THREE.Group();
  digitalDisplay.name = "DigitalDisplay";
  displayBezel.add(digitalDisplay);

  const faceShape = createRoundedRectShape(0.83, 0.56, 0.155);
  const faceGeo = registry.trackGeometry(
    new THREE.ExtrudeGeometry(faceShape, {
      depth: 0.09,
      bevelEnabled: false,
      curveSegments: 6,
    }),
  );
  faceGeo.center();
  const faceScreenMesh = new THREE.Mesh(faceGeo, materials.darkRecess);
  faceScreenMesh.position.set(0, 0, -0.018);
  digitalDisplay.add(faceScreenMesh);

  const eyesGroup = new THREE.Group();
  eyesGroup.name = "KuroEyesGroup";
  eyesGroup.position.set(0, 0.068, 0.044);
  digitalDisplay.add(eyesGroup);

  const eyeCoreGeo = registry.trackGeometry(new THREE.SphereGeometry(0.088, 16, 12));
  eyeCoreGeo.scale(1.04, 1.0, 0.3);
  const eyeCatchGeo = registry.trackGeometry(new THREE.SphereGeometry(0.022, 8, 8));
  eyeCatchGeo.scale(1.1, 0.9, 0.4);
  const eyeGlowGeo = registry.trackGeometry(new THREE.PlaneGeometry(0.32, 0.32));

  const createEyePivot = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.2, 0, 0);

    const glowPlane = new THREE.Mesh(eyeGlowGeo, materials.eyeGlow);
    glowPlane.position.set(0, 0, -0.008);
    pivot.add(glowPlane);

    const eyeMesh = new THREE.Mesh(eyeCoreGeo, materials.eyeMaterial);
    pivot.add(eyeMesh);

    const catchlight = new THREE.Mesh(eyeCatchGeo, materials.eyeCatchlight);
    catchlight.position.set(0.028, 0.03, 0.024);
    pivot.add(catchlight);

    return pivot;
  };

  const leftEyePivot = createEyePivot(-1);
  const rightEyePivot = createEyePivot(1);
  eyesGroup.add(leftEyePivot, rightEyePivot);

  const smileGroup = new THREE.Group();
  smileGroup.name = "KuroSmileGroup";
  smileGroup.position.set(0, -0.145, 0.038);
  digitalDisplay.add(smileGroup);

  const smileCurve = new THREE.CatmullRomCurve3(buildSmileCurvePoints(1, 1));
  const smileTubeGeo = registry.trackGeometry(new THREE.TubeGeometry(smileCurve, 56, 0.0158, 8, false));
  const smileTubeMesh = new THREE.Mesh(smileTubeGeo, materials.smileMaterial);
  smileGroup.add(smileTubeMesh);

  // 3. LowerStatusPanel + 7 EQ bars + 2 CoralControls
  const lowerStatusPanel = new THREE.Group();
  lowerStatusPanel.name = "LowerStatusPanel";
  bodyGroup.add(lowerStatusPanel);

  const stripShape = createRoundedRectShape(0.46, 0.14, 0.065);
  const stripGeo = registry.trackGeometry(
    new THREE.ExtrudeGeometry(stripShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 6,
    }),
  );
  stripGeo.center();
  const stripMesh = new THREE.Mesh(stripGeo, materials.darkRecess);
  stripMesh.position.set(0, -0.455, 0.525);
  lowerStatusPanel.add(stripMesh);

  const eqBarGeo = registry.trackGeometry(new THREE.BoxGeometry(0.022, 0.064, 0.018));
  const eqCount = 7;
  const eqBarsMesh = new THREE.InstancedMesh(eqBarGeo, materials.eyeMaterial, eqCount);
  const eqBarBasePositions: Array<{ x: number; y: number; z: number; baseScale: number }> = [];
  const eqBaseWeights = [0.38, 0.68, 0.96, 1.0, 0.88, 0.62, 0.36];

  for (let i = 0; i < eqCount; i++) {
    const x = (i - (eqCount - 1) / 2) * 0.046;
    const y = -0.455;
    const z = 0.554;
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
  lowerStatusPanel.add(eqBarsMesh);

  const coralControls = new THREE.Group();
  coralControls.name = "CoralControls";
  bodyGroup.add(coralControls);

  const btnBezelGeo = registry.trackGeometry(new THREE.CylinderGeometry(0.052, 0.058, 0.032, 12));
  btnBezelGeo.rotateX(Math.PI / 2);
  const btnCapGeo = registry.trackGeometry(new THREE.SphereGeometry(0.042, 12, 10));
  btnCapGeo.scale(1, 1, 0.62);

  const btnBezels = new THREE.InstancedMesh(btnBezelGeo, materials.slateMetal, 2);
  const btnCaps = new THREE.InstancedMesh(btnCapGeo, materials.coralButton, 2);

  ([-1, 1] as const).forEach((side, i) => {
    dummy.position.set(side * 0.365, -0.46, 0.478);
    dummy.rotation.set(0, side * 0.42, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    btnBezels.setMatrixAt(i, dummy.matrix);

    dummy.position.set(side * 0.371, -0.46, 0.492);
    dummy.rotation.set(0, side * 0.42, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    btnCaps.setMatrixAt(i, dummy.matrix);
  });
  btnBezels.instanceMatrix.needsUpdate = true;
  btnCaps.instanceMatrix.needsUpdate = true;
  btnBezels.computeBoundingSphere();
  btnCaps.computeBoundingSphere();
  coralControls.add(btnBezels, btnCaps);

  // 4. KuroHeadsetGroup (navy band + beveled cat points + cobalt earcups + cream cushions)
  const headsetGroup = new THREE.Group();
  headsetGroup.name = "KuroHeadsetGroup";
  micPivot.add(headsetGroup);

  const bandRadiusX = 0.885;
  const bandRadiusY = 0.845;
  const bandCenterY = 0.13;
  const bandTubeRadius = 0.072;
  const bandPoints: THREE.Vector3[] = [];
  const bandSegments = 22;
  for (let i = 0; i <= bandSegments; i++) {
    const a = -Math.PI * 0.06 + (i / bandSegments) * Math.PI * 1.12;
    const x = Math.cos(a) * bandRadiusX;
    const y = bandCenterY + Math.sin(a) * bandRadiusY;
    bandPoints.push(new THREE.Vector3(x, y, -0.02));
  }
  const bandCurve = new THREE.CatmullRomCurve3(bandPoints);
  const bandGeo = registry.trackGeometry(new THREE.TubeGeometry(bandCurve, 28, bandTubeRadius, 8, false));
  bandGeo.scale(1.0, 1.0, 1.85);
  const bandMesh = new THREE.Mesh(bandGeo, materials.navyBand);
  headsetGroup.add(bandMesh);

  const catOuterShape = createCatPointShape();
  const catEarGeo = registry.trackGeometry(
    new THREE.ExtrudeGeometry(catOuterShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.022,
      bevelSegments: 2,
      curveSegments: 6,
    }),
  );
  // Center X and Z only, and anchor min.y at 0 so the base sits strictly inside the outer
  // half of the headband tube and never protrudes beneath the headband underside.
  catEarGeo.computeBoundingBox();
  if (catEarGeo.boundingBox) {
    catEarGeo.translate(
      -(catEarGeo.boundingBox.min.x + catEarGeo.boundingBox.max.x) / 2,
      -catEarGeo.boundingBox.min.y,
      -(catEarGeo.boundingBox.min.z + catEarGeo.boundingBox.max.z) / 2,
    );
  }

  const catInnerShape = createCatPointShape();
  const catInnerGeo = registry.trackGeometry(
    new THREE.ExtrudeGeometry(catInnerShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.007,
      bevelSegments: 1,
      curveSegments: 5,
    }),
  );
  catInnerGeo.scale(0.54, 0.54, 1.0);
  catInnerGeo.computeBoundingBox();
  if (catInnerGeo.boundingBox) {
    catInnerGeo.translate(
      -(catInnerGeo.boundingBox.min.x + catInnerGeo.boundingBox.max.x) / 2,
      -catInnerGeo.boundingBox.min.y,
      -(catInnerGeo.boundingBox.min.z + catInnerGeo.boundingBox.max.z) / 2,
    );
  }

  const catOuterEars = new THREE.InstancedMesh(catEarGeo, materials.navyBand, 2);
  const catInnerEars = new THREE.InstancedMesh(catInnerGeo, materials.darkRecess, 2);

  const earTheta = Math.PI * 0.305;
  const earBaseX = Math.cos(earTheta) * bandRadiusX;
  const earBaseY = bandCenterY + Math.sin(earTheta) * bandRadiusY;
  const rawNormalX = bandRadiusY * Math.cos(earTheta);
  const rawNormalY = bandRadiusX * Math.sin(earTheta);
  const normalLen = Math.hypot(rawNormalX, rawNormalY) || 1;
  const earNx = rawNormalX / normalLen;
  const earNy = rawNormalY / normalLen;
  const earTiltZ = Math.atan2(earNx, earNy);

  ([-1, 1] as const).forEach((side, i) => {
    const outerSeat = 0.012;
    dummy.position.set(
      side * (earBaseX + earNx * outerSeat),
      earBaseY + earNy * outerSeat,
      -0.02,
    );
    dummy.rotation.set(0, side * 0.06, -side * earTiltZ);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    catOuterEars.setMatrixAt(i, dummy.matrix);

    const innerSeat = 0.056;
    dummy.position.set(
      side * (earBaseX + earNx * innerSeat),
      earBaseY + earNy * innerSeat,
      0.044,
    );
    dummy.rotation.set(0, side * 0.06, -side * earTiltZ);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    catInnerEars.setMatrixAt(i, dummy.matrix);
  });
  catOuterEars.instanceMatrix.needsUpdate = true;
  catInnerEars.instanceMatrix.needsUpdate = true;
  catOuterEars.computeBoundingSphere();
  catInnerEars.computeBoundingSphere();
  headsetGroup.add(catOuterEars, catInnerEars);

  const earcupProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.275),
    new THREE.Vector2(0.15, 0.268),
    new THREE.Vector2(0.255, 0.235),
    new THREE.Vector2(0.325, 0.16),
    new THREE.Vector2(0.345, 0.055),
    new THREE.Vector2(0.332, -0.045),
    new THREE.Vector2(0.25, -0.08),
    new THREE.Vector2(0.0, -0.08),
  ];
  const earcupShellGeo = registry.trackGeometry(new THREE.LatheGeometry(earcupProfile, 18));
  earcupShellGeo.scale(0.92, 1.0, 1.18);

  const cushionGeo = registry.trackGeometry(new THREE.TorusGeometry(0.245, 0.085, 10, 20));
  cushionGeo.scale(0.84, 1.15, 0.86);

  const cyanRimGeo = registry.trackGeometry(new THREE.TorusGeometry(0.275, 0.015, 6, 20));
  cyanRimGeo.scale(0.9, 1.15, 1.0);

  const pivotCapGeo = registry.trackGeometry(new THREE.CylinderGeometry(0.064, 0.07, 0.055, 12));

  const cushionsInst = new THREE.InstancedMesh(cushionGeo, materials.creamCushion, 2);
  const domesInst = new THREE.InstancedMesh(earcupShellGeo, materials.cobaltEarcup, 2);
  const rimsInst = new THREE.InstancedMesh(cyanRimGeo, materials.smileMaterial, 2);
  const pivotsInst = new THREE.InstancedMesh(pivotCapGeo, materials.slateMetal, 2);

  const cupParent = new THREE.Object3D();
  const cupChild = new THREE.Object3D();
  cupParent.add(cupChild);

  ([-1, 1] as const).forEach((side, i) => {
    cupParent.position.set(side * 0.825, 0.075, -0.005);
    cupParent.rotation.set(0, -side * 0.14, 0);
    cupParent.updateMatrixWorld(true);

    cupChild.position.set(-side * 0.078, 0, 0);
    cupChild.rotation.set(0, Math.PI / 2, 0);
    cupChild.updateMatrixWorld(true);
    cushionsInst.setMatrixAt(i, cupChild.matrixWorld);

    cupChild.position.set(side * 0.012, 0, 0);
    cupChild.rotation.set(0, 0, -side * (Math.PI / 2));
    cupChild.updateMatrixWorld(true);
    domesInst.setMatrixAt(i, cupChild.matrixWorld);

    cupChild.position.set(side * 0.165, 0, 0);
    cupChild.rotation.set(0, Math.PI / 2, 0);
    cupChild.updateMatrixWorld(true);
    rimsInst.setMatrixAt(i, cupChild.matrixWorld);

    cupChild.position.set(side * 0.27, 0, 0);
    cupChild.rotation.set(0, 0, Math.PI / 2);
    cupChild.updateMatrixWorld(true);
    pivotsInst.setMatrixAt(i, cupChild.matrixWorld);
  });

  [cushionsInst, domesInst, rimsInst, pivotsInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    headsetGroup.add(m);
  });

  // 5. KuroYokeGroup
  const yokeGroup = new THREE.Group();
  yokeGroup.name = "KuroYokeGroup";
  micPivot.add(yokeGroup);

  const yokeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.77, -0.25, -0.01),
    new THREE.Vector3(-0.77, -0.58, -0.01),
    new THREE.Vector3(-0.62, -0.84, -0.01),
    new THREE.Vector3(-0.34, -0.96, -0.01),
    new THREE.Vector3(0.0, -0.985, -0.01),
    new THREE.Vector3(0.34, -0.96, -0.01),
    new THREE.Vector3(0.62, -0.84, -0.01),
    new THREE.Vector3(0.77, -0.58, -0.01),
    new THREE.Vector3(0.77, -0.25, -0.01),
  ]);
  const yokeTubeGeo = registry.trackGeometry(new THREE.TubeGeometry(yokeCurve, 24, 0.048, 8, false));
  const yokeMesh = new THREE.Mesh(yokeTubeGeo, materials.slateMetal);
  yokeGroup.add(yokeMesh);

  const bossGeo = registry.trackGeometry(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 12));
  bossGeo.rotateZ(Math.PI / 2);
  const bossesInst = new THREE.InstancedMesh(bossGeo, materials.silverBezel, 2);
  ([-1, 1] as const).forEach((side, i) => {
    dummy.position.set(side * 0.72, -0.255, -0.01);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bossesInst.setMatrixAt(i, dummy.matrix);
  });
  bossesInst.instanceMatrix.needsUpdate = true;
  bossesInst.computeBoundingSphere();
  yokeGroup.add(bossesInst);

  const stemGeo = registry.trackGeometry(new THREE.CylinderGeometry(0.088, 0.105, 0.15, 14));
  const stemMesh = new THREE.Mesh(stemGeo, materials.slateMetal);
  stemMesh.position.set(0, -1.06, -0.01);
  yokeGroup.add(stemMesh);

  // 6. KuroHaloGroup
  const haloGroup = new THREE.Group();
  haloGroup.name = "KuroHaloGroup";
  haloGroup.position.set(0, -1.24, -0.02);
  micPivot.add(haloGroup);

  const haloRingGeo = registry.trackGeometry(new THREE.TorusGeometry(0.56, 0.032, 10, 32));
  const haloRingMesh = new THREE.Mesh(haloRingGeo, materials.haloMaterial);
  haloRingMesh.rotation.x = Math.PI * 0.455;
  haloGroup.add(haloRingMesh);

  const haloGlowDiscGeo = registry.trackGeometry(new THREE.PlaneGeometry(1.9, 0.76));
  const haloGlowDisc = new THREE.Mesh(haloGlowDiscGeo, materials.haloUnderGlow);
  haloGlowDisc.position.set(0, 0.02, -0.18);
  haloGroup.add(haloGlowDisc);

  const contactShadowGeo = registry.trackGeometry(new THREE.PlaneGeometry(2.15, 0.78));
  const contactShadowMesh = new THREE.Mesh(contactShadowGeo, materials.contactShadow);
  contactShadowMesh.position.set(0, -0.18, -0.1);
  haloGroup.add(contactShadowMesh);

  return {
    root,
    micPivot,
    bodyGroup,
    silverShell,
    topFrameVents,
    leftFrameVents,
    rightFrameVents,
    displayBezel,
    digitalDisplay,
    lowerStatusPanel,
    coralControls,
    headsetGroup,
    yokeGroup,
    haloGroup,
    eyesGroup,
    leftEyePivot,
    rightEyePivot,
    smileGroup,
    eqBarsMesh,
    eqBarBasePositions,
    materials,
    materialCount: registry.getCounts().materials,
    resourceCounts: () => registry.getCounts(),
    dispose: () => registry.disposeAll(),
  };
}
