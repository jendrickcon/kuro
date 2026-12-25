import type { ShowcaseBeat, ShowcaseCaption } from "@/lib/showcase/meet-kuro-showcase";
import type { ShowcaseVoiceEnergies } from "@/lib/showcase/master-timeline";

export interface ShowcaseSceneProps {
  t: number;
  p: number;
  beat: ShowcaseBeat;
  activeSpeaker: ShowcaseCaption["speaker"];
  /** Isolated 20ms per-speaker RMS voice energies (0..1) for exact lip-sync */
  voiceEnergies?: ShowcaseVoiceEnergies;
  uid: string;
  /** When true, ShowcaseStage composites the real Three.js 3D Fluffy Plush Kuro over the SVG scene */
  hideKuroActor?: boolean;
  /** When true, SpaceScene omits the 3 astronaut hosts so ShowcaseStage composites ONLY the hosts via PixelArtCanvas */
  omitSpaceHosts?: boolean;
}
