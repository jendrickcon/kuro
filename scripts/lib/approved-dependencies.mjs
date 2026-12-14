import assert from "node:assert/strict";

/**
 * Approved runtime npm dependencies for Kuro (`package.json#dependencies`).
 * Locked by Owner approval across WP-012.7, WP-016.5 Slice 2B, and WP-013B Parity Pass:
 * adding/removing a runtime dependency requires updating this single shared allowlist.
 */
export const APPROVED_RUNTIME_DEPENDENCIES = Object.freeze([
  "@google/genai",
  "lucide-react",
  "mammoth",
  "mediabunny",
  "next",
  "react",
  "react-dom",
  "three",
  "unpdf",
  "zod",
]);

export const APPROVED_DEV_DEPENDENCY_COUNT = 9;

export const BANNED_PACKAGES = Object.freeze([
  "motion",
  "framer-motion",
  "@react-three/fiber",
  "@react-three/drei",
  "animejs",
  "express",
  "dotenv",
  "vite",
  "mp4-muxer",
  "ffmpeg.wasm",
  "@ffmpeg/ffmpeg",
  "mp4box",
  "remotion",
]);

/**
 * Validates that `pkg.dependencies` matches `APPROVED_RUNTIME_DEPENDENCIES` exactly,
 * `pkg.devDependencies` matches the locked count, and no banned packages appear anywhere.
 * Returns `true` when valid (and throws an AssertionError if invalid).
 */
export function assertRuntimeDependencies(pkg) {
  assert.ok(pkg && typeof pkg === "object", "package.json must parse to an object");

  const actualRuntime = Object.keys(pkg.dependencies ?? {}).sort();
  const expectedRuntime = [...APPROVED_RUNTIME_DEPENDENCIES].sort();
  assert.deepEqual(
    actualRuntime,
    expectedRuntime,
    `Runtime dependencies must equal [${expectedRuntime.join(", ")}], got [${actualRuntime.join(", ")}]`,
  );

  for (const [name, version] of Object.entries({ "lucide-react": "1.88.0", mammoth: "1.13.1", unpdf: "3.1.0" })) {
    assert.equal(pkg.dependencies[name], version, name + " must use the approved exact pin");
  }

  const devDeps = Object.keys(pkg.devDependencies ?? {});
  assert.equal(
    devDeps.length,
    APPROVED_DEV_DEPENDENCY_COUNT,
    `devDependencies count must equal ${APPROVED_DEV_DEPENDENCY_COUNT}, got ${devDeps.length}`,
  );

  const blocks = [
    pkg.dependencies ?? {},
    pkg.devDependencies ?? {},
    pkg.optionalDependencies ?? {},
    pkg.peerDependencies ?? {},
  ];

  for (const banned of BANNED_PACKAGES) {
    for (const block of blocks) {
      assert.equal(
        Boolean(block[banned]),
        false,
        `Banned package "${banned}" must not appear in package.json`,
      );
    }
  }

  return true;
}
