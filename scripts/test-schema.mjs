import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CreateEpisodeRequestSchema,
  CreateEpisodeResponseSchema,
  EpisodeSchema,
} from "../contracts/episode.schema.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));

let passed = 0;
function check(condition, label) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`PASS: ${label}`);
}

const quick = EpisodeSchema.safeParse(loadJson("fixtures/episode.quick.two-host.json"));
check(quick.success, "valid quick two-host fixture passes");

const detailed = EpisodeSchema.safeParse(loadJson("fixtures/episode.detailed.three-host.json"));
check(detailed.success, "valid detailed three-host fixture passes");

const invalidHost = EpisodeSchema.safeParse(loadJson("fixtures/invalid/invalid-host-count.json"));
check(!invalidHost.success, "invalid host count fails");

const invalidSpeaker = EpisodeSchema.safeParse(loadJson("fixtures/invalid/invalid-speaker-reference.json"));
check(!invalidSpeaker.success, "invalid speaker reference fails");

const invalidVisual = EpisodeSchema.safeParse(loadJson("fixtures/invalid/invalid-visual-cue.json"));
check(!invalidVisual.success, "invalid visual cue fails");

check(!CreateEpisodeRequestSchema.safeParse({ input: "123456789" }).success, "9-character input fails");
check(CreateEpisodeRequestSchema.safeParse({ input: "1234567890" }).success, "10-character input passes");
check(CreateEpisodeRequestSchema.safeParse({ input: "a".repeat(2500) }).success, "2,500-character input passes");
check(!CreateEpisodeRequestSchema.safeParse({ input: "a".repeat(2501) }).success, "2,501-character input fails");
check(!CreateEpisodeRequestSchema.safeParse({ input: "Valid topic text", hostCount: 4 }).success, "hostCount 4 fails");

if (quick.success) {
  check(
    CreateEpisodeResponseSchema.safeParse({ ok: true, episode: quick.data }).success,
    "success response envelope passes",
  );

  // WP-016.5 Deep Dive length (16-20 turns, max 4 non-consecutive meaningful visuals)
  const deepBaseSegments = Array.from({ length: 18 }, (_, i) => {
    const src = quick.data.segments[i % quick.data.segments.length];
    const hasVisual = i === 1 || i === 5 || i === 9 || i === 13;
    return {
      ...src,
      id: `seg_${String(i + 1).padStart(2, "0")}`,
      order: i,
      visualCue: hasVisual
        ? { type: "fact-card", title: `Key point ${i + 1}`, value: "3–4 min", explanation: "Concise study checkpoint for commuters." }
        : { type: "none" },
    };
  });
  check(
    EpisodeSchema.safeParse({
      ...quick.data,
      length: "deep",
      segments: deepBaseSegments,
    }).success,
    "valid 18-turn deep episode with 4 non-consecutive visuals passes",
  );
  check(
    !EpisodeSchema.safeParse({
      ...quick.data,
      length: "deep",
      segments: deepBaseSegments.slice(0, 15),
    }).success,
    "15-turn deep episode fails lower bound",
  );
  check(
    !EpisodeSchema.safeParse({
      ...quick.data,
      length: "deep",
      segments: [
        ...deepBaseSegments,
        { ...deepBaseSegments[0], id: "seg_19", order: 18, visualCue: { type: "none" } },
        { ...deepBaseSegments[1], id: "seg_20", order: 19, visualCue: { type: "none" } },
        { ...deepBaseSegments[2], id: "seg_21", order: 20, visualCue: { type: "none" } },
      ],
    }).success,
    "21-turn deep episode fails upper bound",
  );
}

check(
  CreateEpisodeRequestSchema.safeParse({
    input: "Explain spaced repetition for exam prep",
    tone: "casual",
    length: "deep",
    hostCount: 3,
  }).success,
  "deep request option passes schema validation",
);

console.log(`Schema checks passed: ${passed}`);
