import type { CSSProperties } from "react";
import type { Host } from "@contracts/episode.schema";
import { CastAccessoryOverlay } from "@/components/kuro/studio/studio-portrait-stage";
import type { CameraAnchor, StudioSeat } from "@/lib/experience/editorial-shot-selector";
import type { StudioArtStyle, StudioCastStyle } from "@/lib/experience/studio-style";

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

export interface KuromateHostProps {
  host: Host;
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
}

/**
 * 2.5D/3D Kuromate character renderer driven dynamically by `episode.hosts[]` + `StudioStyleConfig`.
 * Exposes `data-kuro-slot="kuromate-renderer"` with stable studio seat (`data-studio-seat`),
 * camera framing (`data-camera-anchor`), selected cast accessories, audio-energy motion hooks,
 * and floating names-only labels.
 */
export function KuromateHost({
  host,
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
}: KuromateHostProps) {
  const accentStyle = { "--kuromate-accent": host.accentColor } as CSSProperties;
  const isActivelyTalking = isAudioOwner && (state === "speaking" || state === "captioning");
  const resolvedLabel = (displayName ?? host.name).trim() || host.name;
  const accessorySize =
    sizeVariant === "closeup"
      ? "lg"
      : sizeVariant === "compact" || sizeVariant === "docked"
        ? "sm"
        : "md";

  return (
    <div
      data-kuro-slot="kuromate-renderer"
      data-host-id={host.id}
      data-kuromate-identity={host.name.toLowerCase()}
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
      className="kuromate-seat"
      style={accentStyle}
    >
      <div className="kuromate-figure">
        <div aria-hidden="true" className="kuromate-stage-light" />
        <div aria-hidden="true" className="kuromate-desk-shadow" />

        <div aria-hidden="true" className="kuromate-body">
          <div className={`kuromate-crest ${castStyle !== "classic" ? "opacity-0" : ""}`}>
            <span className="kuromate-crest-a" />
            <span className="kuromate-crest-b" />
          </div>

          <div className="relative z-[3] flex flex-col items-center">
            <div
              className={`kuromate-head ${
                artStyle === "risograph"
                  ? "kuro-studio-host-head"
                  : artStyle === "paper-cutout"
                    ? "shadow-[0_5px_0_rgba(0,0,0,0.34),inset_-4px_-5px_10px_rgba(15,23,42,0.25)]"
                    : ""
              }`}
            >
              <span className="kuromate-head-highlight" />
              <span className="kuromate-rim-sheen" />
              <div className="kuromate-eyes">
                <span className="kuromate-eye kuromate-eye--left" />
                <span className="kuromate-eye kuromate-eye--right" />
              </div>
              <div className="kuromate-mouth">
                <span className="kuromate-wave-bar" />
                <span className="kuromate-wave-bar" />
                <span className="kuromate-wave-bar" />
              </div>
            </div>

            {castStyle !== "classic" ? (
              <div
                className={`pointer-events-none absolute inset-0 z-10 ${
                  castStyle === "scholar" ? "-translate-y-1" : ""
                }`}
              >
                <CastAccessoryOverlay
                  castStyle={castStyle}
                  accent={host.accentColor}
                  earColor={host.accentColor}
                  size={accessorySize}
                />
              </div>
            ) : null}
          </div>

          <div className="kuromate-torso-wrap">
            <span className="kuromate-arm kuromate-arm--left">
              <span className="kuromate-hand" />
            </span>
            <div
              className={`kuromate-torso ${
                artStyle === "paper-cutout"
                  ? "shadow-[0_4px_0_rgba(0,0,0,0.28)]"
                  : ""
              }`}
            >
              <span className="kuromate-collar" />
              <span className="kuromate-badge" />
            </div>
            <span className="kuromate-arm kuromate-arm--right">
              <span className="kuromate-hand" />
            </span>
          </div>

          <div className="kuromate-lower" />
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
