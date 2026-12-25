import type React from "react";
import type { ShowcaseSceneId } from "@/lib/showcase/meet-kuro-showcase";
import type { ShowcaseSceneProps } from "./types";
import { StudioScene } from "./studio";
import { TrainScene } from "./train";
import { AisleScene } from "./aisle";
import { NeighborhoodScene } from "./neighborhood";
import { ClassroomScene } from "./classroom";
import { SpaceScene } from "./space";
import { ForestScene } from "./forest";
import { SketchbookScene } from "./sketchbook";
import { NoirScene } from "./noir";
import { LockupScene } from "./lockup";

export const SHOWCASE_SCENE_REGISTRY: Record<
  ShowcaseSceneId,
  React.FC<ShowcaseSceneProps>
> = {
  studio: StudioScene,
  train: TrainScene,
  aisle: AisleScene,
  neighborhood: NeighborhoodScene,
  classroom: ClassroomScene,
  space: SpaceScene,
  forest: ForestScene,
  sketchbook: SketchbookScene,
  noir: NoirScene,
  lockup: LockupScene,
};
