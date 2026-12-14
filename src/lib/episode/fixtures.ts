import { EpisodeSchema, type Episode } from "@contracts/episode.schema";
import detailedThreeHostRaw from "@fixtures/episode.detailed.three-host.json";
import showcaseRaw from "@fixtures/episode.meet-kuro.json";
import quickTwoHostRaw from "@fixtures/episode.quick.two-host.json";

export const QUICK_TWO_HOST_FIXTURE: Episode = EpisodeSchema.parse(quickTwoHostRaw);
export const DETAILED_THREE_HOST_FIXTURE: Episode = EpisodeSchema.parse(detailedThreeHostRaw);

/** Returns a validated mock fixture clone matching the requested host count. */
export function getFixtureByHostCount(hostCount: 2 | 3): Episode {
  const source = hostCount === 3 ? DETAILED_THREE_HOST_FIXTURE : QUICK_TWO_HOST_FIXTURE;
  return structuredClone(source);
}

const showcase = EpisodeSchema.parse(showcaseRaw);
export const SHOWCASE_ID = showcase.id;
export const SHOWCASE_AUDIO = "/meet-kuro-v1.mp3";
const seconds = Math.round(showcase.segments.reduce((sum, turn) => sum + (turn.durationMs ?? 0), 0) / 1000);
export const SHOWCASE_DURATION = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The prerecorded showcase stays separate from editable test fixtures. */
export function getSampleEpisode(): Episode {
  return structuredClone(showcase);
}
