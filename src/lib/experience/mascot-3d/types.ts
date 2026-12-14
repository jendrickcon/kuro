export type KuroMascotState =
  | "idle"
  | "listening"
  | "preparing"
  | "ready"
  | "recovery";

export type KuroFinishMode = "plush" | "studio";

export type KuroEyeExpression =
  | "normal"
  | "squint"
  | "dizzy"
  | "starry"
  | "happy"
  | "sleepy";

export type LoadingStageId = 1 | 2 | 3 | 4 | 5 | 6;

export interface KuroInteractionTarget {
  x: number;
  y: number;
  active: boolean;
}

export interface KuroMascotTelemetry {
  fps: number;
  triangles: number;
  drawCalls: number;
  mode: "webgl" | "software-webgl" | "svg-fallback";
}

export interface KuroMascotViewProps {
  state: KuroMascotState;
  finishMode?: KuroFinishMode;
  eyeExpressionOverride?: KuroEyeExpression;
  interactionTarget?: KuroInteractionTarget;
  reducedMotion: boolean;
  lowPowerMode: boolean;
  onMascotTap?: () => void;
  className?: string;
}
