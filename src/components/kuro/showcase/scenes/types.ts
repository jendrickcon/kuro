import type { ShowcaseBeat, ShowcaseCaption } from "@/lib/showcase/meet-kuro-showcase";

export interface ShowcaseSceneProps {
  t: number;
  p: number;
  beat: ShowcaseBeat;
  activeSpeaker: ShowcaseCaption["speaker"];
  uid: string;
  /** When true, ShowcaseStage composites the real Three.js 3D Fluffy Plush Kuro over the SVG scene */
  hideKuroActor?: boolean;
  /** When true, SpaceScene omits the 3 astronaut hosts so ShowcaseStage composites ONLY the hosts via PixelArtCanvas */
  omitSpaceHosts?: boolean;
}
