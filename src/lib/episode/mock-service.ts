import {
  EpisodeSchema,
  type CreateEpisodeRequest,
  type DialogueSegment,
  type Episode,
} from "@contracts/episode.schema";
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
  const alignedSegments = alignMockSegmentsToLength(base, request.length);
  return EpisodeSchema.parse({
    ...base,
    topic: request.input,
    tone: request.tone,
    length: request.length,
    segments: alignedSegments,
    status: "mock",
    createdAt: new Date().toISOString(),
  });
}
