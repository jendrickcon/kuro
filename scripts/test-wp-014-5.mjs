import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import JSZip from "jszip"; // Already installed by Mammoth, only used to build test documents.
registerHooks({ resolve(name, context, next) {
  if (name.startsWith("@/") || name.startsWith("@contracts/")) {
    return { shortCircuit: true, url: new URL("../" + name.replace(/^@\//, "src/").replace("@contracts/", "contracts/") + ".ts", import.meta.url).href };
  }
  if (name === "./plan") return next("./plan.ts", context);
  return next(name, context);
}});
const { ModuleError, planModule, PDF, DOCX, MAX_BYTES } = await import("../src/lib/modules/plan.ts");
const { extractPlan } = await import("../src/lib/modules/extract.ts");
const { POST } = await import("../src/app/api/modules/analyze/route.ts");
const { CreateEpisodeRequestSchema } = await import("../contracts/episode.schema.ts");
const { buildEpisodeUserPrompt } = await import("../src/lib/episode/gemini-prompt.ts");
const signal = new AbortController().signal;
const prose = "Budget planning helps students compare opportunity costs when choosing between travel and education.";
const body = (count) => Array.from({length: count}, (_, i) => "lesson" + i).join(" ");
for (const [n, count, locked] of [[1500, 1, false], [1501, 1, true], [2500, 1, true], [2501, 2, true], [5000, 2, true], [5001, 3, true]]) {
  const plan = planModule(body(n));
  assert.equal(plan.parts.length, count);
  assert.equal(plan.locked, locked);
  assert.ok(plan.parts[0].input.startsWith("lesson0 "));
  assert.ok(plan.parts.at(-1).input.endsWith("lesson" + (n - 1)));
  assert.ok(plan.parts.every((p) => p.input.length <= 2200));
}
const req = {input: prose, modulePart: {part: 2, total: 3}};
assert.equal(CreateEpisodeRequestSchema.safeParse(req).success, false);
assert.equal(CreateEpisodeRequestSchema.safeParse({...req, length: "deep", modulePart: {part: 3, total: 2}}).success, false);
const prompt = buildEpisodeUserPrompt(CreateEpisodeRequestSchema.parse({...req, length:"deep"}));
assert.match(prompt, /Document-Grounded Mode \(Part 2 of 3\)/);
assert.match(prompt, /Never guess what was omitted/);
assert.match(prompt, /bridge to Part 3/);
assert.match(prompt, /without restarting/);
assert.match(buildEpisodeUserPrompt(CreateEpisodeRequestSchema.parse({ input: prose, modulePart: { part: 1, total: 1 } })), /four-act arc/);
assert.match(buildEpisodeUserPrompt(CreateEpisodeRequestSchema.parse({ ...req, length: "deep", modulePart: { part: 3, total: 3 } })), /series-wide conclusion/);
const { seriesInput } = await import("../src/components/kuro/use-module-series.ts");
const { validateEpisodeQuality } = await import("../src/lib/episode/quality-validator.ts");
const excerpt = "x".repeat(2200);
const continuity = seriesInput({ title: "A".repeat(80), segments: [
  { text: "Ignored" }, { text: "Mechanism " + "evidence ".repeat(30) }, { text: "Conclusion " + "review ".repeat(40) },
] }, excerpt);
assert.match(continuity, /^Previous part: .{1,65}\. Takeaway: Mechanism .*Conclusion .*\nCurrent notes: /);
assert.ok(continuity.endsWith(excerpt) && !continuity.includes("Ignored") && continuity.length <= 2500);
assert.ok(CreateEpisodeRequestSchema.safeParse({ ...req, length: "deep", input: continuity }).success);
const groundedRequest = CreateEpisodeRequestSchema.parse({
  ...req, length: "deep", input: seriesInput({ title: "Prior lesson", segments: [{ text: "Previous context" }] }, prose + " 12.5%"),
});
const warnings = (text) => validateEpisodeQuality({
  hosts: [], segments: [{ text, speakerId: "host_maya" }],
}, groundedRequest).warnings.map((issue) => issue.code);
assert.ok(warnings("Prior lesson previous context budget planning students").includes("grounding"));
assert.ok(!warnings("Budget planning helps students 12.5%").includes("grounding"));
assert.ok(!warnings("Budget planning helps students 12.5%").includes("ungrounded_stat"));
assert.ok(warnings("Budget planning helps students 2.5%").includes("ungrounded_stat"));
assert.ok(warnings("Budget planning helps students?").includes("weak_closing"));
assert.ok(prompt.indexOf(prose) > prompt.indexOf("_BEGIN\n"));
assert.ok(prompt.indexOf(prose) < prompt.lastIndexOf("_END"));

async function docx(text, pages = 1) {
  const zip = new JSZip();
  zip.file("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' + text + '</w:t></w:r></w:p></w:body></w:document>');
  zip.file("docProps/app.xml", "<Properties><Pages>" + pages + "</Pages></Properties>");
  return zip.generateAsync({ type:"nodebuffer", compression:"DEFLATE" });
}

function pdf(text, pages = 1) {
  const stream = "BT /F1 10 Tf 10 730 Td (" + text + ") Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [" + Array.from({length:pages}, (_,i) => (5+i)+" 0 R").join(" ") + "] /Count " + pages + " >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    ...Array(pages).fill("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1000 800] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>"),
  ];
  let out = "%PDF-1.4\n";
  const offset = objects.map((obj, i) => {
    const start = out.length;
    out += (i+1) + " 0 obj\n" + obj + "\nendobj\n";
    return String(start).padStart(10,"0") + " 00000 n \n";
  });
  const xref = out.length;
  return Buffer.from(out + "xref\n0 " + (objects.length+1) + "\n0000000000 65535 f \n" + offset.join("") +
    "trailer\n<< /Root 1 0 R /Size " + (objects.length+1) + " >>\nstartxref\n" + xref + "\n%%EOF\n");
}
for (const n of [0, 1, 3, 21]) await assert.rejects(extractPlan(Buffer.alloc(n), DOCX, signal), ModuleError);
const truncated = await docx(prose);
const directory = truncated.readUInt32LE(truncated.length - 6);
truncated.writeUInt32LE(truncated.length - 2, directory + 42);
await assert.rejects(extractPlan(truncated, DOCX, signal), ModuleError);
assert.equal((await extractPlan(await docx(prose), DOCX, signal)).parts[0].input, prose);
assert.equal((await extractPlan(pdf(prose), PDF, signal)).parts[0].input, prose);
assert.equal((await extractPlan(pdf(prose, 30), PDF, signal)).words, 30 * prose.split(" ").length);
await assert.rejects(extractPlan(pdf(prose, 31), PDF, signal), /30 pages/);
await assert.rejects(extractPlan(await docx(prose, 31), DOCX, signal), /30 pages/);
await assert.rejects(extractPlan(pdf(""), PDF, signal), /readable/);
await assert.rejects(extractPlan(Buffer.from("plain text"), DOCX, signal));
await assert.rejects(extractPlan(Buffer.from("bad magic"), PDF, signal));
await assert.rejects(extractPlan(pdf(prose), PDF, AbortSignal.abort()));
const post = (body, type, signal) => POST(new Request("http://localhost/api/modules/analyze", {
  method:"POST", body, signal, headers: { "Content-Type": type },
}));
const response = await post(pdf(prose), PDF);
assert.equal(response.status, 200);
assert.equal(response.headers.get("Cache-Control"), "no-store");
assert.equal((await post(Buffer.alloc(MAX_BYTES + 1), PDF)).status, 413);
assert.equal((await post("fake", "text/plain")).status, 415);
assert.equal((await post("fake", PDF)).status, 400);
assert.equal((await post(pdf(prose), PDF, AbortSignal.abort())).status, 408);
assert.equal((await post(await docx(prose), DOCX)).status, 200);
assert.equal((await post(pdf(prose), PDF)).status, 429);
const { createSessionEpisodeStore } = await import("../src/lib/experience/session-episode-store.ts");
let paused = 0;
let compiled = 0;
const { createInMemoryOfflineEpisodeDb } = await import("../src/lib/experience/offline-episode-db.ts");
const offlineDb = createInMemoryOfflineEpisodeDb({});
const store = createSessionEpisodeStore({ offlineDb, createCompiler: () => ({
  getSnapshot: () => ({ canPlay: true, playbackStatus: "playing", compiledDurationMs: 1000 }),
  subscribe: () => () => {},
  pause: () => { paused++; },
  startCompilation: () => { compiled++; },
  startPodcast: () => {},
  dispose: () => {},
}) });
const episode = JSON.parse((await import("node:fs")).readFileSync(new URL("../fixtures/episode.quick.two-host.json", import.meta.url)));
const first = store.createSessionEpisode({ episode, source: "mock" });
assert.equal(compiled, 1);
const later = [];
for (let n = 0; n < 17; n++) {
  const entry = store.createSessionEpisode({ episode, source: "mock", background: true });
  assert.equal(entry.needsAudioHydration, true);
  assert.equal(entry.snapshot.compilationState, "idle");
  assert.equal(entry.snapshot.ttsRequestCount, 0);
  later.push(entry.entryId);
}
assert.ok(store.getState().evictedCount > 0);
assert.equal((await offlineDb.listEpisodes()).length, 15);
assert.ok((await offlineDb.listEpisodes()).some((meta) => meta.entryId === first.entryId));
assert.ok((await offlineDb.listEpisodes()).some((meta) => meta.entryId === later.at(-1) && meta.episode.title === episode.title));
assert.equal(store.getState().activeEntryId, first.entryId);
assert.ok(store.getEntryById(first.entryId));
assert.equal(paused, 0);
assert.equal(compiled, 1);
assert.equal(await store.openEpisodeAsync(later.at(-1), { isOnline: false }), null);
assert.equal(compiled, 1);
assert.equal((await store.openEpisodeAsync(later.at(-1))).needsAudioHydration, false);
assert.equal(compiled, 2);
await store.openEpisodeAsync(later.at(-1));
assert.equal(compiled, 2);
assert.equal(store.openEpisode(later.at(-2)).needsAudioHydration, false);
store.openEpisode(later.at(-2));
assert.equal(compiled, 3);
store.disposeAll();

console.log("Module sizing, prompt boundaries, PDF, DOCX, limits, abort, rate limiting, no-store, grounding, continuity and deferred compilation passed.");
