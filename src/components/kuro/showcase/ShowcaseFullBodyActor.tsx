import React from "react";
import type { ShowcaseActorKey } from "@/lib/showcase/meet-kuro-showcase";
import { ArticulatedCharacter } from "./ArticulatedCharacter";
import type { CharacterAction } from "@/lib/showcase/character-rig";
import type {
  KuroAction,
  KuroFaceExpression,
  KuroRenderStyle,
} from "@/lib/showcase/kuro-rig";
import { KuroRigActor } from "./KuroRigActor";
import { KuroMotionTrail } from "./KuroMotionTrail";

export type FullBodyPoseMode = "walk" | "run" | "sit" | "stand" | "float" | "hop";

export type FullBodyStyleMode =
  | "editorial"
  | "paper"
  | "risograph"
  | "pixel"
  | "clay"
  | "sketch"
  | "noir";

export interface ShowcaseFullBodyActorProps {
  actorKey: Exclude<ShowcaseActorKey, "kuro">;
  x: number;
  y: number;
  scale: number;
  t: number;
  mode: FullBodyPoseMode;
  phase?: number;
  styleMode?: FullBodyStyleMode;
  accessory?: "none" | "bag" | "phone" | "astro" | "noirCoat" | "tote";
  facing?: 1 | -1;
  isSpeaking?: boolean;
  variant?: number;
  happySmile?: boolean;
  groundSpeed?: number;
}

const MODE_TO_ACTION: Record<FullBodyPoseMode, CharacterAction> = {
  walk: "walk_stroll",
  run: "run_chase",
  sit: "sit_bench",
  stand: "stand_idle",
  float: "zero_g_float",
  hop: "clay_hop",
};

/**
 * Legacy compatibility wrapper delegating directly to the foot-locked two-bone IK
 * `ArticulatedCharacter` rig so zero sine-angle leg code remains anywhere in the codebase.
 */
export const ShowcaseFullBodyActor: React.FC<ShowcaseFullBodyActorProps> = ({
  actorKey,
  x,
  y,
  scale,
  t,
  mode,
  phase = 0,
  styleMode = "editorial",
  accessory = "none",
  facing = 1,
  isSpeaking = false,
  variant = 0,
  happySmile = false,
  groundSpeed,
}) => {
  const mappedCast =
    accessory === "astro"
      ? "astro"
      : accessory === "noirCoat" || styleMode === "noir"
        ? "noir"
        : "classic";
  const mappedAccessory =
    accessory === "bag" || accessory === "tote"
      ? accessory
      : accessory === "phone"
        ? "backPhone"
        : "none";

  return (
    <ArticulatedCharacter
      actorKey={actorKey}
      x={x}
      y={y}
      scale={scale}
      t={t}
      action={MODE_TO_ACTION[mode]}
      phase={phase}
      styleMode={styleMode}
      cast={mappedCast}
      facing={facing}
      isSpeaking={isSpeaking}
      accessory={mappedAccessory}
      variant={variant}
      happyOverride={happySmile}
      groundSpeed={groundSpeed}
    />
  );
};

export interface ShowcaseKuroActorProps {
  x: number;
  y: number;
  scale: number;
  t: number;
  mode?: "idle" | "fly" | "wave";
  /** Rich multi-angle choreographed action (overrides legacy mode) */
  action?: KuroAction;
  /** Optional 0..1 local beat progress */
  localP?: number;
  /** Explicit 3D yaw angle in degrees (-180..180) */
  yawDeg?: number;
  /** Explicit 3D pitch angle in degrees (-42..42) */
  pitchDeg?: number;
  rotation?: number;
  /** Explicit facial expression (overrides starryEyes) */
  expression?: KuroFaceExpression;
  eyeLookX?: number;
  eyeLookY?: number;
  /** Render material style (defaults to tactile fluffy "plush") */
  renderStyle?: KuroRenderStyle;
  showTrail?: boolean;
  /** Optional custom volumetric fading trail target & width */
  trailLength?: number;
  trailTailX?: number;
  trailTailY?: number;
  trailCtrlX?: number;
  trailCtrlY?: number;
  trailWidth?: number;
  trailWaveAmp?: number;
  noir?: boolean;
  pixelArt?: boolean;
  starryEyes?: boolean;
}

/**
 * Renders the upgraded multi-angle 3D-projected fluffy KuroRigActor inside any
 * showcase SVG scene, paired with our volumetric tapered alpha-fading KuroMotionTrail.
 */
export const ShowcaseKuroActor: React.FC<ShowcaseKuroActorProps> = ({
  x,
  y,
  scale,
  t,
  mode = "idle",
  action,
  localP = 0,
  yawDeg,
  pitchDeg,
  rotation,
  expression,
  eyeLookX,
  eyeLookY,
  renderStyle,
  showTrail = false,
  trailLength = 148,
  trailTailX,
  trailTailY,
  trailCtrlX,
  trailCtrlY,
  trailWidth = 8.8,
  trailWaveAmp = 9,
  noir = false,
  pixelArt = false,
  starryEyes = false,
}) => {
  const resolvedStyle: KuroRenderStyle =
    renderStyle ?? (noir ? "noir" : pixelArt ? "pixel" : "plush");
  const resolvedAction: KuroAction =
    action ??
    (mode === "fly"
      ? "zip_cruise"
      : mode === "wave"
        ? "wave_celebrate"
        : "idle_hover");
  const resolvedExpression: KuroFaceExpression | undefined =
    expression ?? (starryEyes ? "starry" : undefined);

  const tx = trailTailX ?? x - trailLength;
  const ty = trailTailY ?? y + 6;

  return (
    <g>
      {showTrail && (
        <KuroMotionTrail
          headX={x - 6}
          headY={y + 2}
          tailX={tx}
          tailY={ty}
          ctrlX={trailCtrlX}
          ctrlY={trailCtrlY}
          t={t}
          maxHalfWidth={trailWidth * Math.max(0.65, scale)}
          waveAmp={trailWaveAmp}
          renderStyle={resolvedStyle}
          includeNotes={!noir}
        />
      )}

      <KuroRigActor
        x={x}
        y={y}
        scale={scale}
        t={t}
        action={resolvedAction}
        localP={localP}
        yawDeg={yawDeg}
        pitchDeg={pitchDeg}
        rollDeg={rotation}
        expression={resolvedExpression}
        eyeLookX={eyeLookX}
        eyeLookY={eyeLookY}
        renderStyle={resolvedStyle}
      />
    </g>
  );
};
