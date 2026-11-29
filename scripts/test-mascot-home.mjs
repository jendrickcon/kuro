// WP-012.6 Home mascot logic — gaze + speech-bubble controller.
// Pure functions only: no DOM, no timers, no network, no storage.
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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
const gazeMod = await import("@/lib/experience/mascot-interaction");
const msgs = await import("@/lib/experience/mascot-messages");

const RECT = { left: 100, top: 200, width: 200, height: 400 };
const CX = 200;
const CY = 400;

// ---------------- gaze geometry ----------------

check("G01 centre point yields zero gaze", () => {
  const g = gazeMod.toMascotGaze({ clientX: CX, clientY: CY }, RECT);
  eq(g, { x: 0, y: 0 }, "gaze");
});

check("G02 right edge clamps to +1, left edge to -1", () => {
  const right = gazeMod.toMascotGaze({ clientX: RECT.left + RECT.width, clientY: CY }, RECT);
  const left = gazeMod.toMascotGaze({ clientX: RECT.left, clientY: CY }, RECT);
  eq(right.x, 1, "right");
  eq(left.x, -1, "left");
});

check("G03 points far outside the box clamp instead of extrapolating", () => {
  const far = gazeMod.toMascotGaze({ clientX: 99999, clientY: -99999 }, RECT);
  eq(far.x, 1, "x clamps");
  eq(far.y, -1, "y clamps");
});

check("G04 degenerate rect does not divide by zero", () => {
  const g = gazeMod.toMascotGaze({ clientX: 5, clientY: 5 }, { left: 0, top: 0, width: 0, height: 0 });
  if (!Number.isFinite(g.x) || !Number.isFinite(g.y)) throw new Error(`non-finite gaze ${JSON.stringify(g)}`);
  eq(g, { x: 0, y: 0 }, "centred");
});

check("G05 limited rotation respects the documented degrees", () => {
  const rot = gazeMod.toLimitedRotation({ x: 1, y: 1 });
  eq(rot.yawDeg, gazeMod.MASCOT_YAW_LIMIT_DEG, "yaw");
  eq(rot.pitchDeg, gazeMod.MASCOT_PITCH_LIMIT_DEG, "pitch");
});

check("G06 gaze CSS vars are finite deg / unit values", () => {
  const vars = gazeMod.toGazeCssVars({ x: 0.5, y: -0.5 });
  if (!/^-?\d+(\.\d+)?deg$/.test(vars["--kuro-mascot-yaw"])) throw new Error("yaw var");
  if (!/^-?\d+(\.\d+)?deg$/.test(vars["--kuro-mascot-pitch"])) throw new Error("pitch var");
  if (!/^-?\d+(\.\d+)?$/.test(vars["--kuro-mascot-gaze-x"])) throw new Error("gaze-x var");
});

check("G07 throttle limits emission to the configured rate", () => {
  const throttle = gazeMod.createGazeThrottle(30);
  eq(throttle.shouldEmit(0), true, "first");
  eq(throttle.shouldEmit(10), false, "< 33ms");
  eq(throttle.shouldEmit(34), true, ">= 33ms");
  throttle.reset();
  eq(throttle.shouldEmit(35), true, "after reset");
});

check("G08 touch drag ignores mostly-vertical movement (scroll safety)", () => {
  const state = { active: true, startX: 100, startY: 100 };
  const vertical = gazeMod.resolveTouchDrag(state, { clientX: 104, clientY: 180 });
  eq(vertical.engage, false, "vertical is a scroll");
  const horizontal = gazeMod.resolveTouchDrag(state, { clientX: 170, clientY: 104 });
  eq(horizontal.engage, true, "horizontal drag engages");
});

check("G09 touch drag ignores sub-threshold jitter", () => {
  const state = { active: true, startX: 100, startY: 100 };
  const tiny = gazeMod.resolveTouchDrag(state, { clientX: 102, clientY: 101 });
  eq(tiny.engage, false, "below threshold");
});

check("G10 inactive touch drag never engages", () => {
  const state = { active: false, startX: 0, startY: 0 };
  const g = gazeMod.resolveTouchDrag(state, { clientX: 500, clientY: 0 });
  eq(g.engage, false, "inactive");
});

check("G11 reduced motion disables mascot motion", () => {
  eq(
    gazeMod.shouldDisableMascotMotion({ prefersReducedMotion: true, hardwareConcurrency: 8 }),
    true,
    "reduced motion",
  );
});

check("G12 low-power device disables mascot motion", () => {
  eq(
    gazeMod.shouldDisableMascotMotion({ prefersReducedMotion: false, hardwareConcurrency: 2 }),
    true,
    "2 cores",
  );
  eq(
    gazeMod.shouldDisableMascotMotion({ prefersReducedMotion: false, hardwareConcurrency: 8 }),
    false,
    "8 cores",
  );
});

check("G13 save-data disables mascot motion", () => {
  eq(
    gazeMod.shouldDisableMascotMotion({ prefersReducedMotion: false, saveData: true, hardwareConcurrency: 8 }),
    true,
    "save data",
  );
});

// ---------------- message controller ----------------

check("M01 initial state shows the first idle message", () => {
  const s = msgs.createMascotMessageState();
  eq(s.state, "idle", "state");
  eq(msgs.getCurrentMascotMessage(s), msgs.MASCOT_MESSAGES.idle[0], "message");
});

check("M02 no message pool mentions the sample episode", () => {
  for (const [state, pool] of Object.entries(msgs.MASCOT_MESSAGES)) {
    for (const line of pool) {
      if (/sample/i.test(line)) throw new Error(`sample copy in ${state}: ${line}`);
    }
  }
});

check("M03 every pool is non-empty with short, non-blank lines", () => {
  for (const [state, pool] of Object.entries(msgs.MASCOT_MESSAGES)) {
    if (pool.length === 0) throw new Error(`empty pool: ${state}`);
    for (const line of pool) {
      if (line.trim().length === 0) throw new Error(`blank line in ${state}`);
      if (line.length > 90) throw new Error(`line too long for a 2-line bubble in ${state}: ${line}`);
    }
  }
});

check("M04 rotation never repeats the current message", () => {
  let s = msgs.createMascotMessageState("idle");
  let previous = msgs.getCurrentMascotMessage(s);
  for (let i = 1; i <= 6; i += 1) {
    s = msgs.nextMascotMessage(s, i * 10000);
    const current = msgs.getCurrentMascotMessage(s);
    if (current === previous) throw new Error(`repeat at step ${i}`);
    previous = current;
  }
});

check("M05 rotation is not due before the interval", () => {
  const s = msgs.nextMascotMessage(msgs.createMascotMessageState("idle"), 7000);
  eq(msgs.isRotationDue(s, 7100), false, "early");
  eq(msgs.isRotationDue(s, 7000 + msgs.MASCOT_ROTATION_INTERVAL_MS), true, "due");
});

check("M06 timer pause preserves remaining time (no catch-up burst)", () => {
  let timer = msgs.createMascotTimerState(7000);
  timer = msgs.startMascotTimer(timer, 0);
  timer = msgs.pauseMascotTimer(timer, 2000);
  eq(timer.running, false, "paused");
  eq(timer.remainingMs, 5000, "remaining preserved");
  timer = msgs.startMascotTimer(timer, 60000);
  eq(timer.running, true, "resumed");
  eq(timer.remainingMs, 5000, "still 5s left after a long hide");
});

check("M07 hidden visibility pauses, visible resumes", () => {
  let timer = msgs.startMascotTimer(msgs.createMascotTimerState(), 0);
  timer = msgs.applyVisibilityChange(timer, true, 1000);
  eq(timer.running, false, "hidden pauses");
  timer = msgs.applyVisibilityChange(timer, false, 90000);
  eq(timer.running, true, "visible resumes");
  if (timer.remainingMs >= msgs.MASCOT_ROTATION_INTERVAL_MS) throw new Error("remaining should have shrunk");
});

check("M08 pause without a start is a safe no-op", () => {
  const timer = msgs.pauseMascotTimer(msgs.createMascotTimerState(), 5000);
  eq(timer.running, false, "still stopped");
  eq(timer.remainingMs, msgs.MASCOT_ROTATION_INTERVAL_MS, "interval untouched");
});

check("M09 tap is throttled within the window and allowed after", () => {
  const s = msgs.nextMascotMessage(msgs.createMascotMessageState("idle"), 10000);
  eq(msgs.canTapAdvance(s, 10000 + msgs.MASCOT_TAP_THROTTLE_MS - 1), false, "throttled");
  eq(msgs.canTapAdvance(s, 10000 + msgs.MASCOT_TAP_THROTTLE_MS), true, "allowed");
});

check("M10 switching state restarts the pool", () => {
  let s = msgs.createMascotMessageState("idle");
  s = msgs.nextMascotMessage(s, 1000);
  s = msgs.setMascotState(s, "error", 2000);
  eq(s.state, "error", "state");
  eq(s.index, 0, "index reset");
  eq(msgs.getCurrentMascotMessage(s), msgs.MASCOT_MESSAGES.error[0], "error copy");
});

check("M11 switching to the same state is a no-op", () => {
  const s = msgs.createMascotMessageState("idle");
  eq(msgs.setMascotState(s, "idle", 500), s, "same object");
});

check("M12 unknown state falls back to the idle pool", () => {
  const pool = msgs.getMascotPool("probe");
  eq(pool, msgs.MASCOT_MESSAGES.idle, "fallback pool");
});

check("M13 getMascotPool returns a usable pool for every state", () => {
  for (const state of ["idle", "greeting", "listening", "ready", "preparing", "error"]) {
    const pool = msgs.getMascotPool(state);
    if (pool.length === 0) throw new Error(`no pool for ${state}`);
  }
});

check("M14 index wraps cleanly across many rotations", () => {
  let s = msgs.createMascotMessageState("idle");
  const poolLen = msgs.MASCOT_MESSAGES.idle.length;
  for (let i = 0; i < poolLen * 3; i += 1) s = msgs.nextMascotMessage(s, i * 1000);
  if (s.index < 0 || s.index >= poolLen) throw new Error(`index out of range: ${s.index}`);
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  for (const f of failures) console.error(`${f.name}: ${f.err.stack}`);
  process.exit(1);
}
