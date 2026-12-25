// Deliberately manual. This command can spend provider credits.
import { mkdir, writeFile, rename } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { registerHooks } from "node:module";
registerHooks({ resolve(name, context, next) {
  const relative = name.replace(/^@\//,"src/").replace(/^@contracts\//,"contracts/");
  if (relative !== name) return { url: new URL("../" + relative + ".ts",import.meta.url).href, shortCircuit:true };
  return next(name,context);
} });
if (process.env.CI || !process.argv.includes("--confirm-paid-tts")) {
  throw new Error("Local voice bake only. Read public/showcase/README.md before confirming paid synthesis.");
}
const { createMeetKuroSampleEpisode } = await import("@/lib/experience/meet-kuro-showcase");
const { GenerateTtsRequestSchema } = await import("@/lib/tts/tts-contract");
const { generateSegmentTts } = await import("@/lib/tts/gemini-tts-service");
const { stitchSegmentsToWav, parseWavBuffer } = await import("@/lib/tts/wav-stitcher");
const episode = createMeetKuroSampleEpisode();
const parts = [];
for (const segment of episode.segments) {
  const host = episode.hosts.find(h=>h.id===segment.speakerId);
  const voiceIdentityId = "kuromate_" + host.name.toLowerCase() + "_v1";
  const request = GenerateTtsRequestSchema.parse({
    segmentId:segment.id, speakerId:host.id, hostName:host.name, role:host.role, voiceIdentityId, text:segment.text,
  });
  if (parts.length) await delay(1200);
  const result = await generateSegmentTts(request);
  if (!result.ok) throw new Error("Stopped at " + segment.id + " (HTTP " + result.httpStatus + "). Check provider settings and quota.");
  const {pcmBytes} = parseWavBuffer(result.audioBytes);
  parts.push({ segmentId:segment.id, order:segment.order, speakerId:host.id, role:host.role,
    identityProfileId:voiceIdentityId, turnKind:segment.emotion, pcmBytes });
  console.log("Prepared",segment.id,host.name);
}
const mix = stitchSegmentsToWav(parts);
const boundariesMs = [...mix.timeline.map(t=>t.startMs), mix.totalDurationMs];
const dir = new URL("../public/showcase/",import.meta.url);
await mkdir(dir,{recursive:true});
for (const [file, data] of [["meet-kuro.wav",mix.wavBytes],["meet-kuro-timing.json",JSON.stringify({boundariesMs},null,2)+"\n"]]) {
  await writeFile(new URL(file+".tmp",dir),data);
  await rename(new URL(file+".tmp",dir),new URL(file,dir));
}
console.log("Prepared all turns and their boundaries in public/showcase.",mix.totalDurationMs,"ms");
