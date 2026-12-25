import type { ShowcaseBeat, ShowcaseCaption } from "@/lib/showcase/meet-kuro-showcase";
import type {
  ShowcaseTurnWeights,
  ShowcaseVoiceEnergies,
} from "@/lib/showcase/master-timeline";

export interface ShowcaseSceneProps {
  t: number;
  p: number;
  beat: ShowcaseBeat;
  activeSpeaker: ShowcaseCaption["speaker"];
  /** Smoothed 100ms triangular per-speaker RMS voice energies (0..1) for calm lip-sync */
  voiceEnergies?: ShowcaseVoiceEnergies;
  /** C1-smooth 0..1 turn activity weights (0.32s in / 0.42s out) for zero-twitch body/head/gestures */
  turnWeights?: ShowcaseTurnWeights;
  uid: string;
  /** When true, ShowcaseStage composites the real Three.js 3D Fluffy Plush Kuro over the SVG scene */
  hideKuroActor?: boolean;
  /** When true, SpaceScene omits the 3 astronaut hosts so ShowcaseStage composites ONLY the hosts via PixelArtCanvas */
  omitSpaceHosts?: boolean;
}
