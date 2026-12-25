import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";

registerHooks({
  resolve(name, context, next) {
    const relative = name.replace(/^@\//, "src/").replace(/^@contracts\//, "contracts/");
    if (relative !== name) {
      for (const candidate of [relative + ".ts", relative + ".tsx", relative]) {
        const target = new URL("../" + candidate, import.meta.url);
        if (existsSync(target)) {
          return { url: target.href, shortCircuit: true };
        }
      }
    }
    if ((name.startsWith("./") || name.startsWith("../")) && context.parentURL) {
      for (const ext of ["", ".ts", ".tsx"]) {
        const target = new URL(name + ext, context.parentURL);
        if (existsSync(target) && !target.pathname.endsWith("/")) {
          return { url: target.href, shortCircuit: true };
        }
      }
    }
    return next(name, context);
  },
});

const { EpisodeSchema } = await import("@contracts/episode.schema");
const {
  createMeetKuroSampleEpisode,
  resolveMeetKuroFrame: frame,
  MEET_KURO_BEATS: beats,
  MEET_KURO_DURATION_MS,
  MEET_KURO_MP4_URL,
  MEET_KURO_POSTER_URL,
  getShowcaseCaptionAtMs,
  parseTiming,
  DEFAULT_SHOWCASE_TIMING: timing,
} = await import("@/lib/experience/meet-kuro-showcase");
const { CLAY_STYLE_CAST_CYCLES } = await import("@/lib/showcase/space-forest-sketch");
const { MEET_KURO_BEATS: videoBeats } = await import("@/lib/showcase/meet-kuro-showcase");

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

// 1. Episode schema & brand rules
const episode = EpisodeSchema.parse(createMeetKuroSampleEpisode());
assert.equal(episode.id, "ep_sample_meet_kuro_v1");
assert.equal(episode.length, "deep");
assert.equal(episode.tone, "playful");
assert.deepEqual(
  episode.hosts.map((h) => h.name),
  ["Maya", "Leo", "Sam"],
);
assert.equal(episode.segments.length, 26);
assert.ok(episode.segments.filter((s) => s.visualCue.type !== "none").length <= 4);
for (const [i, segment] of episode.segments.entries()) {
  if (i && segment.visualCue.type !== "none") {
    assert.equal(episode.segments[i - 1].visualCue.type, "none");
  }
}
const allText = episode.segments.map((s) => s.text).join(" ");
assert.doesNotMatch(
  allText,
  /Kuro AI|KuroCast|Klaro|Kurzgesagt|Notes\s*·\s*PDF\s*·\s*URL|explainer|learner|skeptic/i,
);
assert.equal(MEET_KURO_DURATION_MS, 93_000);
assert.equal(MEET_KURO_MP4_URL, "/showcase/meet-kuro.mp4");
assert.equal(MEET_KURO_POSTER_URL, "/showcase/meet-kuro-poster.jpg");

// 2. Pre-rendered MP4 & poster integrity
const mp4Path = new URL("../public/showcase/meet-kuro.mp4", import.meta.url);
const posterPath = new URL("../public/showcase/meet-kuro-poster.jpg", import.meta.url);
assert.ok(existsSync(mp4Path), "public/showcase/meet-kuro.mp4 must exist");
const mp4Bytes = readFileSync(mp4Path);
assert.ok(
  mp4Bytes.length > 500_000 && mp4Bytes.length <= 15 * 1024 * 1024,
  `Expected MP4 between 500KB and 15MB, got ${mp4Bytes.length}B`,
);
assert.equal(
  mp4Bytes.subarray(4, 8).toString("ascii"),
  "ftyp",
  "public/showcase/meet-kuro.mp4 must be a valid ISO BMFF MP4 (ftyp box)",
);
assert.ok(existsSync(posterPath), "public/showcase/meet-kuro-poster.jpg must exist");
assert.ok(statSync(posterPath).size > 5_000, "Poster JPG must be non-trivial");

// 3. Do NOT precache multi-MB MP4 in public/sw.js
const swSrc = read("public/sw.js");
assert.ok(!swSrc.includes("meet-kuro.mp4"), "sw.js must not precache multi-MB meet-kuro.mp4");

// 4. Cast & art-style parity checks across ported showcase
const articulated = read("src/components/kuro/showcase/ArticulatedCharacter.tsx");
const studioScene = read("src/components/kuro/showcase/scenes/studio.tsx");
const meetStage = read("src/components/kuro/showcase/meet-kuro-stage.tsx");
const playerSrc = read("src/components/kuro/player/episode-player.tsx");
const showcaseStage = read("src/components/kuro/showcase/ShowcaseStage.tsx");
assert.ok(
  articulated.includes("resolveNoirSignaturePin"),
  "ArticulatedCharacter must use production resolveNoirSignaturePin",
);
assert.ok(
  !articulated.includes("#EF4444") && !articulated.includes("#ef4444"),
  "ArticulatedCharacter must not use red #EF4444 Noir pins",
);
assert.ok(
  articulated.includes("SKETCHBOOK_PALETTE.hlCyan") &&
    articulated.includes("SKETCHBOOK_PALETTE.hlYellow"),
  "Sketchbook pastel highlighter washes must be applied",
);
assert.ok(
  CLAY_STYLE_CAST_CYCLES.some(
    (entry) => entry.style === "Editorial Vector" && entry.cast === "Noir",
  ),
  "CLAY_STYLE_CAST_CYCLES must map Noir cast to Editorial Vector",
);
const noirBeat = videoBeats.find((b) => b.id === "c6");
assert.ok(
  noirBeat?.captions.some((c) => c.text.includes("Storm outside")),
  "Noir c6 caption must say 'Storm outside…'",
);
assert.ok(
  studioScene.includes("StudioPanoramicRoom") &&
    studioScene.includes("KuromateCharacterSvg") &&
    studioScene.includes("StudioDeskOverlay"),
  "Act 1 studio.tsx must reuse production StudioPanoramicRoom, KuromateCharacterSvg & StudioDeskOverlay",
);
assert.ok(
  !studioScene.includes("StudioBackdropStage") && !showcaseStage.includes("remotion"),
  "No legacy AI Studio or remotion imports",
);

// 5. Player wiring: <video>, captions sync, instant MP4 download, fallback & no banned imports
assert.ok(meetStage.includes("<video") && meetStage.includes("MEET_KURO_MP4_URL"));
assert.ok(meetStage.includes("ShowcaseStage") && meetStage.includes("showCaptionOverlay={false}"));
assert.ok(playerSrc.includes("/showcase/meet-kuro.mp4") && playerSrc.includes("showcase-player-caption"));
assert.ok(getShowcaseCaptionAtMs(52_600)?.text.includes("Synced captions"));
assert.ok(getShowcaseCaptionAtMs(76_200)?.speaker === "Leo");

// 6. Frame & timing helpers
assert.equal(new Set(beats.map((b) => b.art)).size, 6);
assert.equal(new Set(beats.map((b) => b.cast)).size, 5);
assert.equal(frame(0).beat.scene, "studio");
assert.equal(frame(52_000).beat.scene, "space");
assert.equal(frame(60_000).beat.scene, "forest");
assert.equal(frame(76_500).beat.scene, "noir");
assert.equal(frame(95_000).time, 93_000);
assert.equal(frame(-1).index, 0);
const doubled = parseTiming({ boundariesMs: timing.boundariesMs.map((n) => 2 * n) });
assert.equal(frame(104_000, doubled).beat.scene, "space");
for (const bad of [
  null,
  {},
  timing.boundariesMs,
  { boundariesMs: [0, 1] },
  { boundariesMs: timing.boundariesMs.map(() => 0) },
]) {
  assert.equal(parseTiming(bad), undefined);
}

// 7. Zero remotion / motion / framer-motion imports in showcase
const checkedFiles = [
  "src/components/kuro/showcase/ArticulatedCharacter.tsx",
  "src/components/kuro/showcase/ShowcaseStage.tsx",
  "src/components/kuro/showcase/meet-kuro-stage.tsx",
  "src/components/kuro/showcase/use-showcase-playback.ts",
  "src/components/kuro/showcase/KuroShowcase3D.tsx",
];
for (const file of checkedFiles) {
  assert.doesNotMatch(
    read(file),
    /from\s+["'](remotion|motion|framer-motion)/,
    `Forbidden import in ${file}`,
  );
}

// 8. Dependency counts unchanged (10 runtime / 9 dev)
const pkg = JSON.parse(read("package.json"));
assertRuntimeDependencies(pkg);
assert.equal(Object.keys(pkg.dependencies).length, 10);
assert.equal(Object.keys(pkg.devDependencies).length, 9);

console.log(
  `Meet Kuro WP-012.9 passed: 26 turns, 93s timeline, MP4 ${(mp4Bytes.length / 1024 / 1024).toFixed(2)} MB, poster OK, all 6 parity fixes, <video> + fallback wiring, and 10/9 deps.`,
);
