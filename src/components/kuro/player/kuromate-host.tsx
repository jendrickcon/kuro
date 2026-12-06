import type { CSSProperties } from "react";
import type { Host } from "@contracts/episode.schema";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import type { CameraAnchor, StudioSeat } from "@/lib/experience/editorial-shot-selector";
import type { SpeechFrameSample } from "@/lib/experience/speech-visemes";
import {
  resolveKuromateVisualIdentityKey,
  type StudioArtStyle,
  type StudioCastStyle,
} from "@/lib/experience/studio-style";

export type KuromateHostState =
  | "idle"
  | "speaking"
  | "captioning"
  | "listening"
  | "reacting"
  | "paused"
  | "complete";

export type KuromateSizeVariant = "closeup" | "standard" | "compact" | "docked";
export type KuromateLayoutMode = "stage" | "cell";
export type KuromateCellVariant = "solo" | "split-2" | "split-3" | "stacked-2" | "stacked-3";

const IDLE_REST_SPEECH: SpeechFrameSample = {
  viseme: "rest",
  energy: 0.06,
  headBobY: 0,
  headTiltDeg: 0,
  gestureAmount: 0,
  earBounceDeg: 0,
  eyebrowState: "neutral",
};

export interface KuromateHostProps {
  host: Host;
  hostIndex?: number;
  state: KuromateHostState;
  lookDirection: "left" | "right" | "center";
  studioSeat: StudioSeat;
  cameraAnchor: CameraAnchor;
  hostCount: 2 | 3;
  sizeVariant?: KuromateSizeVariant;
  layoutMode?: KuromateLayoutMode;
  cellVariant?: KuromateCellVariant;
  isAudioOwner?: boolean;
  isOffCamera?: boolean;
  castStyle?: StudioCastStyle;
  artStyle?: StudioArtStyle;
  displayName?: string;
  speechSample?: SpeechFrameSample;
  elapsedSec?: number;
  defsUid?: string;
  reducedMotion?: boolean;
  hideFigureSvg?: boolean;
}

/**
 * Outer Kuromate host wrapper preserving semantic host identity, seat ownership, audio-energy
 * lighting, accessible naming, and names-only floating pills while delegating character artwork
 * to the composed SVG `KuromateCharacterSvg` system.
 */
export function KuromateHost({
  host,
  hostIndex = 0,
  state,
  lookDirection,
  studioSeat,
  cameraAnchor,
  hostCount,
  sizeVariant = hostCount === 3 ? "compact" : "standard",
  layoutMode = "stage",
  cellVariant,
  isAudioOwner = state === "speaking",
  isOffCamera = false,
  castStyle = "classic",
  artStyle = "editorial-vector",
  displayName,
  speechSample = IDLE_REST_SPEECH,
  elapsedSec = 0,
  defsUid,
  reducedMotion = false,
  hideFigureSvg = false,
}: KuromateHostProps) {
  const accentStyle = { "--kuromate-accent": host.accentColor } as CSSProperties;
  const isActivelyTalking = isAudioOwner && (state === "speaking" || state === "captioning");
  const resolvedLabel = (displayName ?? host.name).trim() || host.name;
  const visualIdentityKey = resolveKuromateVisualIdentityKey(host, hostIndex);

  return (
    <div
      data-kuro-slot="kuromate-renderer"
      data-host-id={host.id}
      data-kuromate-identity={visualIdentityKey}
      data-studio-seat={studioSeat}
      data-camera-anchor={cameraAnchor}
      data-seat={studioSeat}
      data-role={host.role}
      data-look={lookDirection}
      data-state={state}
      data-host-count={hostCount}
      data-size-variant={sizeVariant}
      data-layout-mode={layoutMode}
      data-cell-variant={cellVariant}
      data-audio-owner={isAudioOwner ? "true" : "false"}
      data-off-camera={isOffCamera ? "true" : "false"}
      aria-hidden={isOffCamera ? "true" : undefined}
      data-cast-style={castStyle}
      data-art-style={artStyle}
      className="kuromate-seat"
      style={accentStyle}
    >
      <div className="kuromate-figure">
        <div aria-hidden="true" className="kuromate-stage-light" />
        <div aria-hidden="true" className="kuromate-desk-shadow" />

        <div aria-hidden="true" className="kuromate-body">
          <div
            className={`kuromate-svg-figure ${
              hideFigureSvg ? "kuromate-svg-figure--pixel-hidden" : ""
            }`}
          >
            {hideFigureSvg ? null : (
              <KuromateCharacterSvg
                host={host}
                hostIndex={hostIndex}
                castStyle={castStyle}
                artStyle={artStyle}
                speech={speechSample}
                isSpeaking={isActivelyTalking}
                lookDirection={lookDirection}
                elapsedSec={elapsedSec}
                seatSide={studioSeat}
                defsUid={defsUid}
                reducedMotion={reducedMotion}
              />
            )}
          </div>
        </div>

        <div aria-hidden="true" className="kuromate-mic">
          <div className="kuromate-mic-head">
            <span className="kuromate-mic-grille" />
            <span className="kuromate-mic-led" />
          </div>
          <div className="kuromate-mic-neck" />
          <div className="kuromate-mic-boom" />
        </div>
      </div>

      <div
        data-kuro-floating-name="true"
        className={`kuromate-floating-label ${
          isActivelyTalking ? "kuromate-floating-label--active" : ""
        }`}
      >
        <span
          aria-hidden="true"
          className={`kuromate-label-dot ${
            isActivelyTalking ? "kuromate-label-dot--speaking" : ""
          }`}
        />
        <span className="truncate">{resolvedLabel}</span>
      </div>
    </div>
  );
}
