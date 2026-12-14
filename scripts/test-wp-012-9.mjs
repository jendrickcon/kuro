import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assertRuntimeDependencies } from "./lib/approved-dependencies.mjs";
import { registerHooks } from "node:module";
registerHooks({ resolve(name, context, next) {
  const relative = name.replace(/^@\//,"src/").replace(/^@contracts\//,"contracts/");
  if (relative !== name) return { url: new URL("../" + relative + ".ts",import.meta.url).href, shortCircuit:true };
  return next(name,context);
} });
const { EpisodeSchema } = await import("@contracts/episode.schema");
const { createMeetKuroSampleEpisode, resolveMeetKuroFrame: frame, MEET_KURO_BEATS: beats,
  parseTiming, DEFAULT_SHOWCASE_TIMING: timing } = await import("@/lib/experience/meet-kuro-showcase");
const read = file => readFileSync(new URL("../"+file, import.meta.url),"utf8");
const episode = EpisodeSchema.parse(createMeetKuroSampleEpisode());
assert.equal(episode.id,"ep_sample_meet_kuro_v1");
assert.equal(episode.length,"deep");
assert.equal(episode.tone,"playful");
assert.deepEqual(episode.hosts.map(h=>h.name),["Maya","Leo","Sam"]);
assert.equal(episode.segments.length,22);
assert.ok(episode.segments.filter(s=>s.visualCue.type!=="none").length<=4);
for (const [i,segment] of episode.segments.entries()) {
  if (i && segment.visualCue.type !== "none") assert.equal(episode.segments[i-1].visualCue.type,"none");
}
assert.doesNotMatch(episode.segments.map(s=>s.text).join(" "),/Kuro AI|KuroCast|Klaro|Kurzgesagt|explainer|learner|skeptic/i);
const scenes=read("src/components/kuro/showcase/meet-kuro-scenes.tsx");
const mascot=read("src/components/kuro/showcase/showcase-kuro-mascot.tsx");
assert.ok(mascot.includes("import { KuroMascotSvg }") && mascot.includes("enableParallax={false}") && mascot.includes("interactive={false}"));
assert.ok(scenes.includes("SHOWCASE_SCENE_REGISTRY"));
assert.equal(new Set(beats.map(b=>b.art)).size,6);
assert.equal(new Set(beats.map(b=>b.cast)).size,5);
assert.equal(new Set(beats.map(b=>b.transition)).size,10);
const cases = [
  [0,"studio","editorial-vector","classic"],[15000,"portal","editorial-vector","classic"],
  [19000,"train","paper-cutout","classic"],[25000,"walk","risograph","scholar"],
  [31500,"school","editorial-vector","scholar"],[38000,"space","pixel-art","cat"],
  [44000,"forest","claymation","dog"],[49000,"sketch","sketchbook","classic"],
  [53500,"noir","editorial-vector","noir"],[58000,"finale","editorial-vector","classic"],
];
for (const [t,id,art,cast] of cases) {
  const f=frame(t);
  assert.deepEqual([f.beat.scene,f.beat.art,f.beat.cast,f.sceneProgress],[id,art,cast,0]);
  assert.ok(scenes.includes(id+":"));
  if(t) assert.notEqual(frame(t-1).beat.scene,id);
}
assert.equal(frame(15000).beat.guide.eyeExpressionOverride,"happy");
assert.equal(frame(31500).name,"Sam");
assert.equal(frame(31500).beat.backdrop,"classroom");
assert.equal(frame(70000).time,68000);
assert.equal(frame(-1).index,0);
assert.equal(frame(68000).index,21);
assert.equal(frame(68000).sceneProgress,1);
for(const [i,t] of timing.boundariesMs.slice(0,-1).entries()) assert.equal(frame(t).index,i);
const doubled=parseTiming({boundariesMs:timing.boundariesMs.map(n=>2*n)});
assert.equal(frame(76000,doubled).beat.scene,"space");
for(const value of [null,{},timing.boundariesMs,{boundariesMs:[0,1]}, {boundariesMs:timing.boundariesMs.map(()=>0)}])
  assert.equal(parseTiming(value),undefined);
const pkg=JSON.parse(read("package.json"));
assertRuntimeDependencies(pkg);
assert.equal(Object.keys(pkg.dependencies).length,10);
assert.equal(Object.keys(pkg.devDependencies).length,9);
console.log("Meet Kuro passed schema, 22 turns, timing overrides, all ten scenes, mascot and dependency checks.");
