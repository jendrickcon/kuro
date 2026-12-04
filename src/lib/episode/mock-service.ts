import {
  EpisodeSchema,
  type CreateEpisodeRequest,
  type DialogueSegment,
  type Episode,
} from "@contracts/episode.schema";
import { resolveActiveHostNames } from "@contracts/episode.schema";
import { validateEpisodeQuality } from "@/lib/episode/quality-validator";
import { getFixtureByHostCount } from "@/lib/episode/fixtures";

const TARGET_SEGMENTS_BY_LENGTH = {
  quick: 9,
  detailed: 13,
  deep: 18,
} as const;

function alignMockSegmentsToLength(
  base: Episode,
  targetLength: CreateEpisodeRequest["length"],
): DialogueSegment[] {
  if (base.length === targetLength) {
    return base.segments;
  }

  const targetCount = TARGET_SEGMENTS_BY_LENGTH[targetLength];
  const segments: DialogueSegment[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    const template = base.segments[i % base.segments.length];
    const isExtended = i >= base.segments.length;
    segments.push({
      ...template,
      id: `seg_${String(i + 1).padStart(2, "0")}`,
      order: i,
      visualCue: isExtended ? { type: "none" } : template.visualCue,
    });
  }
  return segments;
}

/**
 * Builds a schema-valid mock episode for WP-004 without calling external AI or TTS.
 * Supports all 3 EpisodeLength options (`quick`, `detailed`, `deep`) while preserving
 * exact baseline fixture segments when lengths match.
 */
export function createMockEpisode(request: CreateEpisodeRequest): Episode {
  const base = getFixtureByHostCount(request.hostCount);
  const names = resolveActiveHostNames(request.hostNames, request.hostCount);
  const sourceTerms = [...new Set(request.input.match(/[\p{L}\p{N}]{5,}/gu) ?? [])].slice(0, 2);
  const distinctPhrases = ["careful comparison", "small real-world choice", "evidence in context", "cause and consequence", "a useful counterexample", "the practical implication", "a clear definition", "the broader pattern", "one important boundary", "a concrete application", "the central mechanism", "a final connection", "the key assumption", "a different perspective", "the strongest clue", "the overall result", "a meaningful distinction", "the lasting lesson"];
  const alignedSegments = alignMockSegmentsToLength(base, request.length).map((segment, i) => {
    const hostIndex = i % request.hostCount;
    const ordered = i === 0
      ? "Let’s unpack this idea by starting with the central question and what it helps explain."
      : i === TARGET_SEGMENTS_BY_LENGTH[request.length] - 1
        ? "The key takeaway is to connect the evidence with the concept before applying it elsewhere."
        : `${i % 2 ? "Here’s" : "Consider"} ${distinctPhrases[i % distinctPhrases.length]} ${i + 1}: ${sourceTerms.join(" ")} helps reveal a clue, and the next step shows why it matters.`;
    const text = request.tone === "playful" ? ordered.replace("Here’s", "Plot twist:").replace("Consider", "Imagine") : ordered;
    const callout = i === 2 ? ` ${names[hostIndex === 0 ? "leo" : "maya"]}, does that connect the pieces?` : "";
    return { ...segment, speakerId: ["host_maya", "host_leo", "host_sam"][hostIndex], text: `${text}${callout}`.slice(0, 320) };
  });
  const episode = EpisodeSchema.parse({
    ...base,
    topic: request.input,
    tone: request.tone,
    length: request.length,
    hosts: base.hosts.map((host, index) => ({
      ...host,
      id: ["host_maya", "host_leo", "host_sam"][index],
      name: names[index === 0 ? "maya" : index === 1 ? "leo" : "sam"],
      voiceId: ["kuromate_maya_v1", "kuromate_leo_v1", "kuromate_sam_v1"][index],
      avatarId: host.avatarId,
    })),
    segments: alignedSegments,
    status: "mock",
    createdAt: new Date().toISOString(),
  });
  const quality = validateEpisodeQuality(episode, request);
  if (quality.issues.length) throw new Error("Mock episode failed deterministic quality validation: " + quality.issues.map((issue) => issue.code).join(", "));
  return episode;
}
