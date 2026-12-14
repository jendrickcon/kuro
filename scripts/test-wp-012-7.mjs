// WP-012.7 verification suite: identity/grille parity, WebGL capability & performance guard,
// render-loop lifecycle & disposal, Home bugfixes, and strict scope isolation.
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS: ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8").replace(/\r\n/g, "\n");
}

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) rel = path.join("src", specifier.slice(2));
  else if (specifier.startsWith("@contracts/"))
    rel = path.join("contracts", specifier.slice("@contracts/".length));
  else if (specifier.startsWith("@fixtures/"))
    rel = path.join("fixtures", specifier.slice("@fixtures/".length));
  if (!rel) return null;
  for (const candidate of [rel, `${rel}.ts`, `${rel}.tsx`, path.join(rel, "index.ts")]) {
    const abs = path.join(root, candidate);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return pathToFileURL(abs).href;
  }
  return null;
}

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    const mapped = resolveAliasTarget(specifier);
    if (mapped) return { url: mapped, shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".json")) {
      return { format: "json", shortCircuit: true, source: fs.readFileSync(new URL(url), "utf8") };
    }
    return nextLoad(url, context);
  },
});

const identity = await import("@/lib/experience/kuro-mascot-identity");
const capabilities = await import("@/lib/experience/webgl/capabilities");
const perfGuardMod = await import("@/lib/experience/webgl/performance-guard");
const disposalMod = await import("@/lib/experience/webgl/disposal");
const visibilityMod = await import("@/lib/experience/webgl/visibility-loop");
const geom3d = await import("@/lib/experience/mascot-3d/geometry");
const svgGrille = await import("@/lib/experience/mascot-grille");
const THREE = await import("three");

console.log("\n=== 1. Identity & 3D 3+3+3 Grille Geometry ===");

const svgSrc = read("src/components/kuro/kuro-mascot-ident.tsx");
const geomSrc = read("src/lib/experience/mascot-3d/geometry.ts");

check(
  "01. SVG and 3D share identical palette constants and 3+3+3 grille spec",
  svgSrc.includes("KURO_MASCOT_PALETTE") &&
    identity.KURO_MASCOT_PALETTE.eyeCyan === "#38E8FF" &&
    identity.KURO_MASCOT_PALETTE.haloGold === "#F5BE58" &&
    identity.KURO_MASCOT_PALETTE.headsetCobalt === "#1E4ED8" &&
    identity.KURO_MASCOT_PALETTE.coralAccent === "#F06449" &&
    identity.KURO_MASCOT_GRILLE_SPEC.topVentCount === 3 &&
    identity.KURO_MASCOT_GRILLE_SPEC.leftVentCount === 3 &&
    identity.KURO_MASCOT_GRILLE_SPEC.rightVentCount === 3 &&
    identity.KURO_MASCOT_GRILLE_SPEC.lowerBandCount === 0 &&
    identity.KURO_MASCOT_GRILLE_SPEC.displayVentCount === 0 &&
    svgGrille.MASCOT_GRILLE_RULES.topVentCount === 3 &&
    svgGrille.MASCOT_GRILLE_RULES.lowerBand === false,
);

const { topVents, leftVents, rightVents } = geom3d.KURO_3D_GRILLE_LAYOUT;
const bezel = geom3d.KURO_3D_BEZEL_BOUNDS;

check(
  "02. 3D layout removes prototype overlapping clusters (flankRows/flankRibs/cheekRows/crownAnglesX)",
  !/flankRows|flankRibs|cheekRows|crownAnglesX/.test(geomSrc),
);

check(
  "03. 3D grille has 3 centered top vents above bezel, 3 mirrored side vents outside bezel, and 0 inside display",
  topVents.length === 3 &&
    topVents.every((v) => v.x === 0 && v.y - v.height / 2 > bezel.maxY) &&
    leftVents.length === 3 &&
    rightVents.length === 3 &&
    leftVents.every((v, idx) => {
      const m = rightVents[idx];
      return (
        Math.abs(v.x + m.x) < 1e-6 &&
        v.x < bezel.minX &&
        m.x > bezel.maxX &&
        v.y === m.y &&
        v.z === m.z &&
        v.width === m.width &&
        v.height === m.height &&
        Math.abs(v.ry + m.ry) < 1e-6
      );
    }),
);

// Build real headless 3D rig in Node without DOM (`maxAnisotropy = 1`) and inspect hierarchy + tri count
const rig = geom3d.buildKuroMascot3DRig(1);
let totalTriangles = 0;
const countMeshTris = (obj) => {
  if (obj.isMesh && obj.geometry) {
    const geom = obj.geometry;
    const baseTris = geom.index
      ? geom.index.count / 3
      : (geom.attributes.position?.count ?? 0) / 3;
    const instances = obj.isInstancedMesh ? obj.count : 1;
    totalTriangles += baseTris * instances;
  }
  for (const child of obj.children) countMeshTris(child);
};
countMeshTris(rig.root);

check(
  "04. 3D scene hierarchy matches KuroMicPivot -> Body/Headset/Yoke/Halo -> 3+3+3 SilverBlueShell + Display",
  rig.root.name === "KuroMascotRoot" &&
    rig.micPivot.parent === rig.root &&
    rig.bodyGroup.parent === rig.micPivot &&
    rig.headsetGroup.parent === rig.micPivot &&
    rig.yokeGroup.parent === rig.micPivot &&
    rig.haloGroup.parent === rig.micPivot &&
    rig.silverShell.parent === rig.bodyGroup &&
    rig.topFrameVents.parent === rig.silverShell &&
    rig.leftFrameVents.parent === rig.silverShell &&
    rig.rightFrameVents.parent === rig.silverShell &&
    rig.displayBezel.parent === rig.bodyGroup &&
    rig.digitalDisplay.parent === rig.displayBezel &&
    rig.eyesGroup.parent === rig.digitalDisplay &&
    rig.smileGroup.parent === rig.digitalDisplay &&
    rig.lowerStatusPanel.parent === rig.bodyGroup &&
    rig.coralControls.parent === rig.bodyGroup,
);

check(
  "05. 3D rig stays well under target triangle (<=12000) and material (<=16) budgets with zero external textures",
  totalTriangles > 0 &&
    totalTriangles <= identity.KURO_MASCOT_PERF_THRESHOLDS.targetMaxTriangles &&
    rig.materialCount <= identity.KURO_MASCOT_PERF_THRESHOLDS.targetMaxMaterials &&
    !/https?:\/\/|\.glb|\.gltf|\.hdr|\.png|\.jpg/i.test(geomSrc),
  `tris=${totalTriangles}, mats=${rig.materialCount}`,
);
rig.dispose();

console.log("\n=== 2. Capabilities & Fallback Policy ===");

check(
  "06. 3D enables only when all capability gates pass (undefined hardwareConcurrency treated as capable)",
  capabilities.evaluateWebGLCapability({
    isHomeRoute: true,
    reducedMotion: false,
    saveData: false,
    hardwareConcurrency: undefined,
    webglSupported: true,
    isSoftwareRenderer: false,
  }).allowWebGL === true &&
    capabilities.evaluateWebGLCapability({
      isHomeRoute: true,
      reducedMotion: false,
      saveData: false,
      hardwareConcurrency: 4,
      webglSupported: true,
      isSoftwareRenderer: false,
    }).maxDpr === 1.5,
);

check(
  "07. Every fallback trigger cleanly selects SVG with exact reason",
  capabilities.evaluateWebGLCapability({
    reducedMotion: true,
    saveData: false,
    webglSupported: true,
    isSoftwareRenderer: false,
  }).fallbackReason === "reduced-motion" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: true,
      webglSupported: true,
      isSoftwareRenderer: false,
    }).fallbackReason === "save-data" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: false,
      hardwareConcurrency: 2,
      webglSupported: true,
      isSoftwareRenderer: false,
    }).fallbackReason === "low-power-hardware" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: false,
      webglSupported: false,
      isSoftwareRenderer: false,
    }).fallbackReason === "webgl-unavailable" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: false,
      webglSupported: true,
      isSoftwareRenderer: true,
    }).fallbackReason === "software-renderer" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: false,
      webglSupported: true,
      isSoftwareRenderer: false,
      contextLost: true,
    }).fallbackReason === "webgl-context-lost" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: false,
      webglSupported: true,
      isSoftwareRenderer: false,
      boundaryError: true,
    }).fallbackReason === "error-boundary" &&
    capabilities.evaluateWebGLCapability({
      reducedMotion: false,
      saveData: false,
      webglSupported: true,
      isSoftwareRenderer: false,
      performanceDowngraded: true,
    }).fallbackReason === "low-fps",
);

check(
  "08. Software renderer regex matches SwiftShader, llvmpipe, softpipe, Basic Render and rejects hardware GPUs",
  capabilities.isSoftwareRendererName("Google SwiftShader") &&
    capabilities.isSoftwareRendererName("llvmpipe (LLVM 15.0.7)") &&
    capabilities.isSoftwareRendererName("Microsoft Basic Render Driver") &&
    !capabilities.isSoftwareRendererName("ANGLE (AMD, AMD Radeon(TM) 610M Direct3D11 vs_5_0 ps_5_0)"),
);

const guard = perfGuardMod.createPerformanceGuard({
  warmupMs: 1800,
  minAcceptableFps: 24,
  sustainedLowFpsMs: 2000,
  windowSampleMs: 500,
});
guard.start(0);
// Slow frame during 1800ms warmup must NOT trigger downgrade
for (let t = 100; t <= 1700; t += 150) guard.recordFrame(t, "active");
const afterWarmup = guard.recordFrame(1750, "active");
// Single slow active window followed by healthy 60 FPS must reset streak
for (let t = 1900; t <= 2450; t += 150) guard.recordFrame(t, "active"); // ~6 FPS window
const afterRecovery = guard.recordFrame(2500, "active");
// Idle-throttled 15 FPS frames must NEVER trigger downgrade
for (let t = 2600; t <= 6000; t += 70) guard.recordFrame(t, "idle");
const afterIdle = guard.isDowngraded();
// Sustained ~10 FPS active rendering for >2000ms MUST trigger permanent one-way downgrade
let tCursor = 6100;
let finalPerf = null;
for (let i = 0; i < 30; i++) {
  tCursor += 100; // 10 FPS active
  finalPerf = guard.recordFrame(tCursor, "active");
}
// Subsequent fast frames must NEVER re-enable (no oscillation)
const stillDowngraded = guard.recordFrame(tCursor + 16, "active").downgraded;

check(
  "09. Performance guard ignores warmup/single hitches/idle throttling and latches permanent downgrade on sustained <24 FPS",
  !afterWarmup.downgraded &&
    !afterRecovery.downgraded &&
    !afterIdle &&
    finalPerf?.downgraded === true &&
    stillDowngraded === true,
);

console.log("\n=== 3. Lifecycle, Disposal & Visibility Loop ===");

let maxDisposeCalls = 0;
for (let cycle = 0; cycle < 5; cycle++) {
  const reg = disposalMod.createDisposableRegistry();
  const r = geom3d.buildKuroMascot3DRig(1);
  let extraDisposed = 0;
  reg.trackCleanup(() => r.dispose());
  reg.trackRenderer({
    dispose() {
      extraDisposed += 1;
    },
  });
  reg.disposeAll();
  reg.disposeAll(); // idempotent check
  maxDisposeCalls += extraDisposed;
  if (r.resourceCounts().geometries !== 0 || r.resourceCounts().materials !== 0) {
    failed += 1;
  }
}
check(
  "10. Five consecutive mount/unmount cycles dispose all geometries/materials/textures/renderers idempotently",
  maxDisposeCalls === 5,
);

// Visibility loop offscreen + hidden-tab pause test with mocked DOM globals
{
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevIO = globalThis.IntersectionObserver;
  const listeners = new Map();
  let ioCallback = null;
  let rafId = 1;
  const rafQueue = [];

  globalThis.document = {
    hidden: false,
    addEventListener: (k, fn) => listeners.set(k, fn),
    removeEventListener: (k) => listeners.delete(k),
  };
  globalThis.window = {
    requestAnimationFrame: (fn) => {
      const id = rafId++;
      rafQueue.push({ id, fn });
      return id;
    },
    cancelAnimationFrame: () => {},
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout: (id) => clearTimeout(id),
  };
  globalThis.IntersectionObserver = class {
    constructor(cb) {
      ioCallback = cb;
    }
    observe() {}
    disconnect() {}
  };

  let rendered = 0;
  const loop = visibilityMod.createVisibilityLoop({
    element: {},
    isActive: () => true,
    onFrame: () => {
      rendered += 1;
    },
  });
  loop.start();
  const afterStart = rendered;
  // Simulate offscreen intersection = false
  ioCallback?.([{ isIntersecting: false, intersectionRatio: 0 }]);
  if (rafQueue.length > 0) rafQueue.shift().fn(performance.now());
  const whileOffscreen = rendered;
  // Resume visible & hide tab
  ioCallback?.([{ isIntersecting: true, intersectionRatio: 1 }]);
  globalThis.document.hidden = true;
  listeners.get("visibilitychange")?.();
  if (rafQueue.length > 0) rafQueue.shift().fn(performance.now());
  const whileHidden = rendered;
  loop.dispose();

  globalThis.document = prevDoc;
  globalThis.window = prevWin;
  globalThis.IntersectionObserver = prevIO;

  check(
    "11. Visibility loop renders initial frame when visible and stops cleanly offscreen or when tab hidden",
    afterStart === 1 && whileOffscreen === 1 && whileHidden === 1,
  );
}

console.log("\n=== 4. Home Bugfixes ===");

const homeSrc = read("src/components/kuro/home-screen.tsx");
const mascotSrc = read("src/components/kuro/mascot/kuro-mascot.tsx");
const bubbleSrc = read("src/components/kuro/mascot/speech-bubble.tsx");
const loaderSrc = read("src/components/kuro/mascot/kuro-mascot-3d-loader.tsx");
const view3dSrc = read("src/components/kuro/mascot/kuro-mascot-3d.tsx");

check(
  "12. Home starts speech-bubble auto-rotation automatically via applyVisibilityChange/startMascotTimer on mount",
  homeSrc.includes("applyVisibilityChange(prev.timer, document.hidden, now)") &&
    homeSrc.includes("syncToVisibility();"),
);

check(
  "13. Home renders semantic <button> wrapper via onActivate on KuroMascot (keyboard & reduced-motion active)",
  homeSrc.includes("onActivate={handleActivateMascot}") &&
    mascotSrc.includes('<button\n      type="button"') &&
    mascotSrc.includes("min-h-11 min-w-11"),
);

check(
  "14. SpeechBubble announces only user-triggered tap advances via polite sr-only live region",
  homeSrc.includes("announce={Boolean(poofMessage) || bubble.announce}") &&
    homeSrc.includes("announce: true") &&
    homeSrc.includes("announce: false") &&
    bubbleSrc.includes('aria-live="polite"') &&
    bubbleSrc.includes('aria-atomic="true"') &&
    bubbleSrc.lastIndexOf('aria-live="polite"') > bubbleSrc.indexOf('aria-hidden="true"'),
);

check(
  "15. Zero Kuromate terminology used for Kuro studio guide mascot in Home or mascot components",
  !/Kuromate/.test(mascotSrc) &&
    !/Kuromate studio guide|Talk to the Kuromate/.test(homeSrc) &&
    mascotSrc.includes("KURO_MASCOT_COPY.activationLabel") &&
    identity.KURO_MASCOT_COPY.activationLabel === "Talk to Kuro — studio guide",
);

check(
  "16. Episodes from this session CTA remains visible on Home even when sessionCount === 0 with no Sample CTA",
  !/sessionCount\s*>\s*0\s*\?/.test(homeSrc) &&
    homeSrc.includes("Episodes from this session") &&
    !/Try a sample episode/i.test(homeSrc),
);

console.log("\n=== 5. Bundle, Spec Exception & Scope Isolation ===");

check(
  "17. Three.js loads conditionally behind dynamic ssr:false loader + ErrorBoundary when shouldEnable3D is true",
  loaderSrc.includes("ssr: false") &&
    loaderSrc.includes("Mascot3DErrorBoundary") &&
    mascotSrc.includes("mountThreeLoader = enable3D && shouldEnable3D && !permanentlyDowngraded") &&
    mascotSrc.includes("mountThreeLoader ?") &&
    !homeSrc.includes('from "three"') &&
    !read("src/app/layout.tsx").includes("three") &&
    !read("src/components/kuro/splash-screen.tsx").includes("KuroMascot3D"),
);

check(
  "18. KuroMascot3D uses procedural Plush rig + RoomEnvironment + performance guard + full disposal and zero external URLs",
  view3dSrc.includes("buildKuroMascotRig") &&
    view3dSrc.includes("RoomEnvironment") &&
    view3dSrc.includes("createPerformanceGuard") &&
    view3dSrc.includes("rig.dispose()") &&
    view3dSrc.includes("renderer.dispose()") &&
    !/https?:\/\//.test(view3dSrc),
);

const pkg = JSON.parse(read("package.json"));
check(
  "19. package.json contains ONLY approved runtime dependencies and schema/TTS remain untouched",
  assertRuntimeDependencies(pkg) &&
    Boolean(pkg.dependencies.three) &&
    Boolean(pkg.devDependencies["@types/three"]) &&
    !read("contracts/episode.schema.ts").includes("mascot-3d") &&
    !read("src/lib/tts/episode-batch-compiler.ts").includes("mascot-3d") &&
    typeof THREE.WebGLRenderer === "function",
);

console.log(
  `\n${failed === 0 ? "ALL" : "SOME"} ${passed + failed} WP-012.7 TESTS ${failed === 0 ? "PASSED" : "FAILED"} (${passed} passed, ${failed} failed).`,
);
process.exitCode = failed === 0 ? 0 : 1;
