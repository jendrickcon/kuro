// WP-012.6 final patch — full-hero interaction field tests.
// Pure geometry/easing only: no DOM, no timers, no network.
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) rel = path.join("src", specifier.slice(2));
  else if (specifier.startsWith("@contracts/")) rel = path.join("contracts", specifier.slice("@contracts/".length));
  else if (specifier.startsWith("@fixtures/")) rel = path.join("fixtures", specifier.slice("@fixtures/".length));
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

const hero = await import("@/lib/experience/mascot-interaction");

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.log(`FAIL ${name}: ${err.message}`);
  }
}

function eq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${label}: expected ${b}, got ${a}`);
}

const HERO = { left: 100, top: 100, width: 1000, height: 600 };
const CENTER = { clientX: 600, clientY: 400 };

check("H01 hero centre normalizes to zero", () => {
  eq(hero.normalizeHeroPoint(CENTER, HERO), { x: 0, y: 0 }, "field");
});

check("H02 hero edges normalize to exactly +/-1", () => {
  const left = hero.normalizeHeroPoint({ clientX: 100, clientY: 400 }, HERO);
  const right = hero.normalizeHeroPoint({ clientX: 1100, clientY: 400 }, HERO);
  eq(left.x, -1, "left");
  eq(right.x, 1, "right");
});

check("H03 points outside the hero clamp instead of extrapolating", () => {
  const far = hero.normalizeHeroPoint({ clientX: -5000, clientY: 99999 }, HERO);
  eq(far.x, -1, "x clamps");
  eq(far.y, 1, "y clamps");
});

check("H04 a zero-size hero yields a centred field (no NaN)", () => {
  const f = hero.normalizeHeroPoint({ clientX: 10, clientY: 10 }, { left: 0, top: 0, width: 0, height: 0 });
  eq(f, { x: 0, y: 0 }, "centred");
});

check("H05 body rotation stays within the documented +/-7deg and +/-4deg", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 1 });
  eq(v["--kuro-hero-body-rot"], "7.000deg", "max yaw");
  eq(v["--kuro-hero-body-tilt"], "-4.000deg", "max pitch");
  const neg = hero.heroFieldToCssVars({ x: -1, y: -1 });
  eq(neg["--kuro-hero-body-rot"], "-7.000deg", "min yaw");
});

check("H06 body translation never exceeds 5px", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 1 });
  const shift = Math.abs(parseFloat(v["--kuro-hero-body-shift-x"]));
  const shiftY = Math.abs(parseFloat(v["--kuro-hero-body-shift-y"]));
  if (shift > 5) throw new Error(`shift ${shift} > 5px`);
  if (shiftY > 5) throw new Error(`shiftY ${shiftY} > 5px`);
});

check("H07 eye bases move slightly and pupil/highlight travel further horizontally", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 1 });
  eq(v["--kuro-hero-eye-x"], "2.50px", "eye base x");
  eq(v["--kuro-hero-eye-y"], "1.60px", "eye base y");
  eq(v["--kuro-hero-pupil-x"], "5.50px", "pupil x");
  eq(v["--kuro-hero-pupil-y"], "3.40px", "pupil y");
  if (Math.abs(parseFloat(v["--kuro-hero-eye-x"])) > 3) throw new Error("eye base exceeds 3px");
  if (Math.abs(parseFloat(v["--kuro-hero-pupil-x"])) > 6) throw new Error("pupil exceeds 6px");
  if (Math.abs(parseFloat(v["--kuro-hero-pupil-y"])) > Math.abs(parseFloat(v["--kuro-hero-pupil-x"])) * 0.75) {
    throw new Error("pupil vertical travel exceeds 75% of horizontal travel");
  }
});

check("H08 headset parallax stays subtle (<=3px) and ring counter-moves", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 0 });
  const hs = Math.abs(parseFloat(v["--kuro-hero-headset-x"]));
  const ring = parseFloat(v["--kuro-hero-ring-x"]);
  if (hs > 3) throw new Error(`headset shift ${hs} too large`);
  if (ring >= 0) throw new Error("ring should counter-parallax (negative)");
  const bubble = Math.abs(parseFloat(v["--kuro-hero-bubble-x"]));
  if (bubble > 2) throw new Error(`bubble shift ${bubble} > 2px`);
});

check("H09 eyes-only mode removes every body/headset/ring transform", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 1 }, { eyesOnly: true });
  eq(v["--kuro-hero-body-rot"], "0.000deg", "no body rotation");
  eq(v["--kuro-hero-body-shift-x"], "0.00px", "no body shift");
  eq(v["--kuro-hero-headset-x"], "0.00px", "no headset shift");
  eq(v["--kuro-hero-ring-x"], "0.00px", "no ring shift");
  // Eyes still respond.
  eq(v["--kuro-hero-eye-x"], "2.50px", "eye bases still track");
  eq(v["--kuro-hero-pupil-x"], "5.50px", "pupils still track");
});

check("H10 neutral vars are all zero (reduced motion / first paint)", () => {
  const v = hero.neutralHeroVars();
  for (const [key, value] of Object.entries(v)) {
    if (key === "--kuro-hero-x" || key === "--kuro-hero-y") {
      eq(value, "0.0000", key);
      continue;
    }
    if (!/^(0|-0)(\.0+)?(deg|px)$/.test(value)) throw new Error(`${key} not neutral: ${value}`);
  }
});

check("H11 easing moves toward the target without overshoot", () => {
  const eased = hero.easeHeroField({ x: 0, y: 0 }, { x: 1, y: 1 });
  if (!(eased.x > 0 && eased.x < 1)) throw new Error(`overshoot or no movement: ${eased.x}`);
  eq(eased.x, eased.y, "symmetric easing");
});

check("H12 easing converges to the target", () => {
  let f = { x: 0, y: 0 };
  for (let i = 0; i < 200; i += 1) f = hero.easeHeroField(f, { x: 1, y: -1 });
  if (Math.abs(f.x - 1) > 0.01 || Math.abs(f.y + 1) > 0.01) throw new Error(`did not converge: ${JSON.stringify(f)}`);
});

check("H13 settled detection releases the rAF loop at rest", () => {
  eq(hero.isHeroFieldSettled({ x: 0, y: 0 }), true, "rest is settled");
  eq(hero.isHeroFieldSettled({ x: 0.5, y: 0 }), false, "deflected is not settled");
});

check("H13a first idle pointer sample starts with a damped step and keeps easing", () => {
  const previousDocument = globalThis.document;
  const previousRequestFrame = globalThis.requestAnimationFrame;
  const previousCancelFrame = globalThis.cancelAnimationFrame;
  const listeners = new Map();
  const values = new Map();
  const frames = [];
  let nextFrameId = 1;
  const field = {
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name) => listeners.delete(name),
    getBoundingClientRect: () => HERO,
  };
  const surface = {
    style: { setProperty: (key, value) => values.set(key, value) },
    addEventListener() {},
    removeEventListener() {},
  };

  try {
    globalThis.document = {
      hidden: false,
      addEventListener() {},
      removeEventListener() {},
    };
    globalThis.requestAnimationFrame = (callback) => {
      const id = nextFrameId++;
      frames.push({ id, callback });
      return id;
    };
    globalThis.cancelAnimationFrame = () => {};

    const handle = hero.attachHeroInteraction({ field, surface, hasFinePointer: true });
    const pointerMove = listeners.get("pointermove");
    pointerMove({ pointerType: "mouse", clientX: 1100, clientY: 400 });
    eq(values.get("--kuro-hero-x"), "0.1400", "first eased step");
    eq(handle.framesWritten(), 2, "initial + immediate frame writes");

    pointerMove({ pointerType: "mouse", clientX: 900, clientY: 400 });
    eq(values.get("--kuro-hero-x"), "0.1400", "later samples do not snap");
    frames.shift().callback();
    eq(values.get("--kuro-hero-x"), "0.2044", "animation frame continues toward latest target");
    handle.dispose();
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousRequestFrame === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = previousRequestFrame;
    if (previousCancelFrame === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = previousCancelFrame;
  }
});

check("H14 ranges are exported and within the approved caps", () => {
  const r = hero.HERO_TRANSFORM_RANGES;
  eq(r.bodyYawDeg, 7, "yaw");
  eq(r.bodyPitchDeg, 4, "pitch");
  eq(r.bodyShiftPx, 5, "shift");
  eq(r.eyeXPx <= 3, true, "eye base x stays within 3px");
  eq(r.eyeYPx <= r.eyeXPx * 0.75, true, "eye base y stays proportionate");
  eq(r.pupilXPx >= 4 && r.pupilXPx <= 6, true, "pupil x stays within 4-6px");
  eq(r.pupilYPx <= r.pupilXPx * 0.75, true, "pupil y stays proportionate");
  eq(r.headsetShiftPx <= 3, true, "headset subtle");
  eq(r.ringShiftPx <= 4, true, "ring subtle");
  eq(r.bubbleShiftPx <= 2, true, "bubble subtle");
});

check("H15 touch return window is in the approved 500-800ms band", () => {
  if (hero.TOUCH_RETURN_MS < 500 || hero.TOUCH_RETURN_MS > 800) {
    throw new Error(`TOUCH_RETURN_MS out of band: ${hero.TOUCH_RETURN_MS}`);
  }
});

check("H16 every emitted custom property is a finite CSS value", () => {
  const v = hero.heroFieldToCssVars({ x: 0.37, y: -0.62 });
  for (const [key, value] of Object.entries(v)) {
    if (typeof value !== "string" || value.trim() === "" || /NaN|Infinity/.test(value)) {
      throw new Error(`${key} invalid: ${value}`);
    }
  }
});

check("H17 interaction source never calls preventDefault (scroll safety)", () => {
  const src = fs.readFileSync(path.join(root, "src/lib/experience/mascot-interaction.ts"), "utf8");
  if (/preventDefault\s*\(/.test(src)) throw new Error("preventDefault found: touch scrolling could break");
});

check("H18 interaction source contains no React state or storage usage", () => {
  const src = fs.readFileSync(path.join(root, "src/lib/experience/mascot-interaction.ts"), "utf8");
  for (const bad of ["useState", "setState", "localStorage", "sessionStorage", "indexedDB"]) {
    if (src.includes(bad)) throw new Error(`${bad} found in the interaction module`);
  }
});

check("H19 hidden-tab handling is wired (visibilitychange listener)", () => {
  const src = fs.readFileSync(path.join(root, "src/lib/experience/mascot-interaction.ts"), "utf8");
  if (!src.includes("visibilitychange")) throw new Error("no visibilitychange handler");
  if (!src.includes("document.hidden")) throw new Error("does not check document.hidden");
});

check("H20 Home uses the hero field across the whole hero, not just the mascot", () => {
  const src = fs.readFileSync(path.join(root, "src/components/kuro/home-screen.tsx"), "utf8");
  if (!/field:\s*hero/.test(src)) throw new Error("interaction field is not the hero element");
  if (/field:\s*mascot/.test(src)) throw new Error("interaction field is limited to the mascot");
});

check("H21 Home never sets React state from a pointer handler", () => {
  const src = fs.readFileSync(path.join(root, "src/components/kuro/home-screen.tsx"), "utf8");
  if (/onPointerMove|onMouseMove/.test(src)) {
    throw new Error("React pointer handlers present: would rerender per sample");
  }
  if (!src.includes("attachHeroInteraction")) throw new Error("hero interaction not attached");
});

check("H22 no three.js in interaction module and no banned 3D/animation wrappers in package.json", () => {
  const src = fs.readFileSync(path.join(root, "src/lib/experience/mascot-interaction.ts"), "utf8");
  for (const bad of ["three", "THREE", "getContext(\"webgl", "getContext('webgl", "canvas"]) {
    if (src.includes(bad)) throw new Error(`${bad} found`);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assertRuntimeDependencies(pkg);
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const banned of [
    "@react-three/fiber",
    "@react-three/drei",
    "motion",
    "framer-motion",
    "animejs",
    "express",
  ]) {
    if (deps[banned]) throw new Error(`unapproved dependency added: ${banned}`);
  }
});

check("H23 face tier is strictly smaller than the body tier", () => {
  const r = hero.HERO_TRANSFORM_RANGES;
  if (!(r.faceYawDeg < r.bodyYawDeg)) throw new Error("face yaw must be < body yaw");
  if (!(r.facePitchDeg < r.bodyPitchDeg)) throw new Error("face pitch must be < body pitch");
  if (!(r.faceShiftPx < r.bodyShiftPx)) throw new Error("face shift must be < body shift");
});

check("H24 face tier stays within the brief's 1-4px / 0.5-2deg guidance", () => {
  const r = hero.HERO_TRANSFORM_RANGES;
  if (r.faceShiftPx < 1 || r.faceShiftPx > 4) throw new Error(`faceShiftPx out of range: ${r.faceShiftPx}`);
  if (r.faceYawDeg < 0.5 || r.faceYawDeg > 2) throw new Error(`faceYawDeg out of range: ${r.faceYawDeg}`);
});

check("H25 face variables are emitted and bounded at full deflection", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 1 });
  const rot = parseFloat(v["--kuro-hero-face-rot"]);
  const x = parseFloat(v["--kuro-hero-face-x"]);
  if (Math.abs(rot) > 2) throw new Error(`face rotation ${rot} exceeds 2deg`);
  if (Math.abs(x) > 4) throw new Error(`face shift ${x} exceeds 4px`);
});

check("H26 face freezes in eyes-only (low power) mode", () => {
  const v = hero.heroFieldToCssVars({ x: 1, y: 1 }, { eyesOnly: true });
  eq(v["--kuro-hero-face-rot"], "0.000deg", "no face rotation");
  eq(v["--kuro-hero-face-x"], "0.00px", "no face shift");
});

check("H27 the face group exists in the mascot SVG and wraps the eyes", () => {
  const src = fs.readFileSync(path.join(root, "src/components/kuro/kuro-mascot-ident.tsx"), "utf8");
  if (!src.includes('data-mascot-part="face"')) throw new Error("no face group in the SVG");
  const faceIdx = src.indexOf('data-mascot-part="face"');
  const eyesIdx = src.indexOf('data-mascot-part="eyes"');
  if (eyesIdx < faceIdx) throw new Error("eyes are not nested inside the face group");
});

check("H28 CSS transforms the face group with the face variables", () => {
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  if (!/\.kuro-mascot-face\s*\{/.test(css)) throw new Error("no .kuro-mascot-face rule");
  if (!css.includes("--kuro-hero-face-rot")) throw new Error("face rule does not use its rotation var");
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  for (const f of failures) console.error(`${f.name}: ${f.err.stack}`);
  process.exit(1);
}
