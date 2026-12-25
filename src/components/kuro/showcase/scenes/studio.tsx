import React from "react";
import {
  SHOWCASE_PALETTE,
  clamp,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";
import {
  computePreviewSpeechCadence,
  type SpeechFrameSample,
} from "@/lib/experience/speech-visemes";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import { StageArtStyleDefsRoot } from "@/components/kuro/studio/art-style-defs";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { DimensionalCrack } from "../DimensionalCrack";
import {
  VOICE_SPEAKING_THRESHOLD,
  type ShowcaseTurnWeights,
  type ShowcaseVoiceEnergies,
} from "@/lib/showcase/master-timeline";
import type { ShowcaseSceneProps } from "./types";

interface StudioBaseProps {
  t: number;
  hostCount: 2 | 3;
  activeSpeaker: "" | "Maya" | "Leo" | "Sam" | "Kuro";
  voiceEnergies?: ShowcaseVoiceEnergies;
  turnWeights?: ShowcaseTurnWeights;
  showWavingKuro?: boolean;
  /** Startled reaction during the glitch & Kuro pop-in (10s–15s) */
  alertLevel?: number;
  /** Lightweight high-contrast mode when rendered tiny inside the commuter's phone */
  mini?: boolean;
}

/**
 * Shared studio broadcast base: reuses production StudioPanoramicRoom (classic-studio, editorial-vector)
 * and real KuromateCharacter busts (Maya, Leo, optional Sam) with expressive gaze tracking,
 * reactive moods, studio dust motes, and glowing desk microphones.
 */
export const StudioBroadcastBase: React.FC<StudioBaseProps> = ({
  t,
  hostCount,
  activeSpeaker,
  voiceEnergies,
  turnWeights,
  showWavingKuro = false,
  alertLevel = 0,
  mini = false,
}) => {
  const hosts: Array<{
    key: "maya" | "leo" | "sam";
    name: "Maya" | "Leo" | "Sam";
    x: number;
    seat: "left" | "center" | "right";
    accent: string;
  }> =
    hostCount === 3
      ? [
          { key: "maya", name: "Maya", x: 12, seat: "left", accent: "#6CA2FF" },
          { key: "leo", name: "Leo", x: 112, seat: "center", accent: "#F5B942" },
          { key: "sam", name: "Sam", x: 212, seat: "right", accent: "#5CD98E" },
        ]
      : [
          { key: "maya", name: "Maya", x: 26, seat: "left", accent: "#6CA2FF" },
          { key: "leo", name: "Leo", x: 194, seat: "right", accent: "#F5B942" },
        ];

  const hostScale = hostCount === 3 ? 0.52 : 0.55;

  if (mini) {
    // Crisp high-contrast studio broadcast designed to read clearly inside a tiny phone screen
    return (
      <g>
        <rect width="360" height="640" fill="#1C193E" />
        {/* Acoustic panels */}
        <rect x="28" y="130" width="44" height="230" rx="8" fill="#2A265A" />
        <rect x="86" y="150" width="38" height="210" rx="8" fill="#252150" />
        <rect x="236" y="150" width="38" height="210" rx="8" fill="#252150" />
        <rect x="288" y="130" width="44" height="230" rx="8" fill="#2A265A" />
        {/* Glowing ON AIR */}
        <rect x="122" y="64" width="116" height="40" rx="10" fill={SHOWCASE_PALETTE.coral} />
        <text
          x="180"
          y="91"
          fill="#FAF7F2"
          fontSize="20"
          fontWeight="900"
          textAnchor="middle"
          fontFamily="system-ui, sans-serif"
        >
          ON AIR
        </text>
        {/* Warm studio spotlight */}
        <ellipse cx="180" cy="340" rx="160" ry="110" fill="#F5B942" opacity="0.12" />
        {/* Crisp iconic host silhouettes */}
        {hosts.map((h) => {
          const cx = h.x + 260 * hostScale * 0.5;
          const bob = Math.sin(t * 4 + (h.key === "maya" ? 0 : 1.7)) * 4;
          return (
            <g key={h.key} transform={`translate(${cx} ${(392 + bob).toFixed(1)})`}>
              <rect x="-40" y="-12" width="80" height="76" rx="26" fill={h.accent} />
              <circle cx="0" cy="-42" r="34" fill="#F4C29F" />
              <path d="M -34 -46 C -26 -82 26 -82 34 -46 C 14 -60 -14 -60 -34 -46 Z" fill="#1F2438" />
              <circle cx="-12" cy="-42" r="4.5" fill="#1B1926" />
              <circle cx="12" cy="-42" r="4.5" fill="#1B1926" />
            </g>
          );
        })}
        {/* Desk */}
        <rect x="0" y="454" width="360" height="186" fill="#2B1F27" />
        <rect x="0" y="454" width="360" height="14" fill="#C46B48" />
        {showWavingKuro && (
          <ShowcaseKuroActor x={180} y={288} scale={1.15} t={t} mode="wave" starryEyes />
        )}
      </g>
    );
  }

  const studioDefsUid = `act1-studio-${hostCount}`;
  const studioCrop = getVisualRoomCrop();

  return (
    <g>
      {/* Full Overscan Bleed Behind Studio Stage So Panning Never Shows Edge Gaps */}
      <rect x="-80" y="-40" width="520" height="720" fill="#181426" />

      {/* Real Production 540x960 Classic Studio Stage mapped onto 360x640 showcase stage */}
      <svg
        x="0"
        y="0"
        width="360"
        height="640"
        viewBox="0 0 540 960"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <StageArtStyleDefsRoot
          uid={studioDefsUid}
          artStyle="editorial-vector"
          isNoir={false}
          reducedMotion={false}
          disableTurbulence
        />

        <StudioPanoramicRoom
          backdrop="classic-studio"
          artStyle="editorial-vector"
          castStyle="classic"
          crop={studioCrop}
          cameraMode="wide"
          defsUid={studioDefsUid}
          reducedMotion={false}
          disableTurbulence
          embedded
          embeddedBox={{ x: 0, y: 0, width: 540, height: 960 }}
        />

        {/* Warm Atmospheric Overhead Key-Light Cone */}
        <polygon
          points="30,0 510,0 600,690 -60,690"
          fill="#FFE3B3"
          opacity="0.04"
        />

        {/* Gentle Floating Studio Dust Motes */}
        {Array.from({ length: 12 }, (_, i) => {
          const mx = (seededRand(i * 7 + 1) * 510 + Math.sin(t * 0.45 + i) * 20 + 540) % 540;
          const my = 120 + seededRand(i * 11 + 3) * 510 + Math.cos(t * 0.55 + i * 1.4) * 14;
          const mr = 1.4 + seededRand(i * 17) * 2.2;
          return (
            <circle
              key={i}
              cx={mx.toFixed(1)}
              cy={my.toFixed(1)}
              r={mr.toFixed(1)}
              fill="#FFF3D6"
              opacity={(0.14 + 0.14 * Math.sin(t * 1.8 + i * 2)).toFixed(2)}
            />
          );
        })}

        {/* Real Production KuromateCharacterSvg Hosts seated flush behind the mahogany desk */}
        {hosts.map((h, idx) => {
          const rmsEnergy = voiceEnergies ? voiceEnergies[h.key] : undefined;
          const turnWeight = turnWeights
            ? turnWeights[h.key]
            : activeSpeaker === h.name
              ? 1
              : 0;
          const mouthActive =
            rmsEnergy !== undefined
              ? rmsEnergy >= VOICE_SPEAKING_THRESHOLD
              : activeSpeaker === h.name;
          const isShocked = alertLevel > 0.25;
          // Sample mouth energy at a calm ~6 Hz conversational cadence (never 50 Hz jitter!)
          const smoothEnergy = !mouthActive
            ? 0
            : rmsEnergy !== undefined
              ? rmsEnergy
              : computePreviewSpeechCadence(t, isShocked ? "reacting" : "explaining");
          const syllableTick = Math.floor(t * 4.2);
          const quantizedViseme: SpeechFrameSample["viseme"] = !mouthActive
            ? "rest"
            : smoothEnergy > 0.55
              ? syllableTick % 3 === 0
                ? "wide-ee"
                : "open-ah"
              : smoothEnergy > 0.28
                ? syllableTick % 2 === 0
                  ? "wide-ee"
                  : "round-oo"
                : syllableTick % 2 === 0
                  ? "round-oo"
                  : "closed-m";
          // Body/head/lean/gestures/eyebrows driven strictly by smooth C1 turnWeight (ZERO twitch!)
          const speech: SpeechFrameSample = {
            viseme: quantizedViseme,
            energy: smoothEnergy,
            headBobY: turnWeight * (-0.5 - Math.sin(t * 1.9) * 0.75),
            headTiltDeg: turnWeight * Math.sin(t * 1.45) * 1.2,
            gestureAmount: turnWeight * 0.42,
            earBounceDeg: turnWeight * Math.sin(t * 2.1) * 1.2,
            eyebrowState: isShocked ? "raised" : turnWeight > 0.35 ? "happy" : "neutral",
          };
          const figH = hostCount === 3 ? 236 : 284;
          const figW = (figH * 260) / 320;
          const cx =
            hostCount === 3
              ? idx === 0
                ? 112
                : idx === 1
                  ? 270
                  : 428
              : idx === 0
                ? 154
                : 386;
          const leanX =
            alertLevel > 0
              ? (h.seat === "left" ? -1 : h.seat === "right" ? 1 : 0) * alertLevel * 15
              : (h.seat === "left" ? 1 : h.seat === "right" ? -1 : 0) * turnWeight * 2.2;
          const leanRot =
            alertLevel > 0
              ? (h.seat === "left" ? -4.5 : h.seat === "right" ? 4.5 : 0) * alertLevel
              : turnWeight * Math.sin(t * 1.65) * 0.55;
          const shockHopY = isShocked
            ? -Math.sin(clamp((alertLevel - 0.25) / 0.4, 0, 1) * Math.PI) * 8.2
            : 0;
          const lookDir: "left" | "right" | "center" =
            alertLevel > 0.1 || activeSpeaker === "Kuro"
              ? h.seat === "left"
                ? "right"
                : h.seat === "right"
                  ? "left"
                  : "center"
              : activeSpeaker === "Maya"
                ? h.key === "maya"
                  ? "right"
                  : "left"
                : activeSpeaker === "Leo"
                  ? h.key === "leo"
                    ? "left"
                    : "right"
                  : h.seat === "left"
                    ? "right"
                    : h.seat === "right"
                      ? "left"
                      : "center";

          const hostY = 750 - figH + shockHopY;
          return (
            <g
              key={h.key}
              transform={`translate(${leanX.toFixed(1)} 0) rotate(${leanRot.toFixed(1)} ${cx} ${750})`}
            >
              <KuromateCharacterSvg
                host={{
                  id: `showcase_${h.key}`,
                  name: h.name,
                  accentColor: h.accent,
                  voiceId: `kuromate_${h.key}_v1`,
                }}
                hostIndex={idx}
                castStyle="classic"
                artStyle="editorial-vector"
                speech={speech}
                isSpeaking={mouthActive}
                lookDirection={lookDir}
                elapsedSec={t}
                seatSide={h.seat}
                defsUid={studioDefsUid}
                tone="casual"
                reducedMotion={false}
                disableTurbulence
                embedded
                embeddedBox={{
                  x: cx - figW / 2,
                  y: hostY,
                  width: figW,
                  height: figH,
                }}
              />
            </g>
          );
        })}

        {/* Real Production Mahogany Desk Apron + Vertical Wood Slats */}
        <rect x="0" y="798" width="540" height="164" fill="#4B2230" />
        <g opacity="0.22">
          {Array.from({ length: 18 }, (_, i) => (
            <rect
              key={`slat-${i}`}
              x={i * 30 + 6}
              y="804"
              width="3"
              height="156"
              rx="1.5"
              fill="#2A111A"
            />
          ))}
        </g>

        {/* Real Production Studio Desk Overlay (mahogany desk, boom mics, mugs, full-size center laptop) */}
        <StudioDeskOverlay
          artStyle="editorial-vector"
          castStyle="classic"
          mode={hostCount === 3 ? "wide-3" : "wide"}
          isSpeakingLeft={
            voiceEnergies
              ? voiceEnergies.maya >= VOICE_SPEAKING_THRESHOLD
              : activeSpeaker === "Maya"
          }
          isSpeakingRight={
            voiceEnergies
              ? voiceEnergies.leo >= VOICE_SPEAKING_THRESHOLD
              : activeSpeaker === "Leo"
          }
          defsUid={studioDefsUid}
          reducedMotion={false}
          disableTurbulence
          embedded
          embeddedBox={{ x: 0, y: 644, width: 540, height: 162 }}
        />
      </svg>

      {showWavingKuro && (
        <ShowcaseKuroActor x={180} y={294} scale={0.95} t={t} mode="wave" starryEyes />
      )}
    </g>
  );
};

export const StudioScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  turnWeights,
  uid,
  hideKuroActor = false,
}) => {
  const monitorAppear = smoothstep(rangeProgress(t, 6.0, 6.55));
  const grow = smoothstep(rangeProgress(t, 6.2, 9.6));
  const glitchAmount = rangeProgress(t, 10.0, 13.0);
  const kuroPop = smoothstep(rangeProgress(t, 11.5, 12.2));
  const breakP = rangeProgress(t, 13.0, 15.6);
  const kuroSurge = smoothstep(rangeProgress(t, 13.0, 14.5));
  const suckBackP = smoothstep(rangeProgress(t, 14.85, 16.52));
  const alertLevel = clamp(rangeProgress(t, 10.1, 11.6), 0, 1);

  // Progressive dimensional crack: tiny fracture (10.45-11.0s) -> branching rift (11.0-11.55s)
  // -> open portal for emergence (11.35-12.5s) -> stays pulsing -> widens & sucks Kuro back in (14.75-16.55s) -> snaps shut (16.55-16.82s)
  const crackGrow = smoothstep(rangeProgress(t, 10.45, 11.55));
  const crackClose = smoothstep(rangeProgress(t, 16.52, 16.82));
  const crackP = clamp(crackGrow * (1 - crackClose), 0, 1);
  const emergePortal = smoothstep(rangeProgress(t, 11.3, 11.95));
  const midPortalCalm = smoothstep(rangeProgress(t, 12.5, 13.6));
  const suckPortalOpen = smoothstep(rangeProgress(t, 14.7, 15.35));
  const suckPortalShut = smoothstep(rangeProgress(t, 16.38, 16.72));
  const portalOpen = clamp(
    (emergePortal * (1 - midPortalCalm * 0.48) + suckPortalOpen * 0.56) * (1 - suckPortalShut),
    0,
    1
  );

  // Stepped 2–3 frame holds (~12 holds/sec) for authentic digital glitch slicing at 13s–16.6s!
  const holdIdx = Math.floor(t * 11.5);
  const isBreaking = t >= 13.0;
  const sliceCount = 6;
  const sliceHeight = 164 / sliceCount;

  const barData = [
    { label: "M", h: 30, val: "0.7h" },
    { label: "T", h: 42, val: "1.0h" },
    { label: "W", h: 54, val: "1.3h" },
    { label: "Th", h: 66, val: "1.7h" },
    { label: "F", h: 78, val: "2.1h" },
  ];

  const barCoords = barData.map((d, i) => {
    const barDelay = smoothstep(rangeProgress(t, 6.25 + i * 0.28, 8.65 + i * 0.22));
    const jitter = glitchAmount
      ? Math.sin(holdIdx * 1.9 + i * 2.3) * glitchAmount * 0.72
      : 0;
    const barH = Math.max(4, d.h * 0.94 * barDelay * (1 + jitter));
    const x = 96 + i * 36;
    return { ...d, barDelay, barH, x, cx: x + 11, topY: 326 - barH };
  });

  const renderBars = (dx: number, fill: string, opacity: number, showDecor = false) =>
    barCoords.map((b, i) => (
      <g key={`${fill}-${i}`}>
        <rect
          x={(b.x + dx).toFixed(1)}
          y={b.topY.toFixed(1)}
          width="22"
          height={b.barH.toFixed(1)}
          rx="4"
          fill={fill}
          opacity={opacity}
        />
        {showDecor && b.barH > 8 && (
          <>
            <rect
              x={(b.x + dx + 3).toFixed(1)}
              y={(b.topY + 2).toFixed(1)}
              width="16"
              height="2.4"
              rx="1.2"
              fill="#FFF8DF"
              opacity={(0.65 * opacity).toFixed(2)}
            />
            {b.barDelay > 0.55 && glitchAmount < 0.35 && (
              <text
                x={(b.cx + dx).toFixed(1)}
                y={(b.topY - 15.5).toFixed(1)}
                fill="#E2E8F0"
                fontSize="6.4"
                fontWeight="700"
                textAnchor="middle"
                fontFamily="system-ui, sans-serif"
                opacity={clamp((b.barDelay - 0.55) * 2.2, 0, 0.92).toFixed(2)}
              >
                {b.val}
              </text>
            )}
          </>
        )}
      </g>
    ));

  const splinePath = `M ${barCoords[0].cx} ${(barCoords[0].topY - 6).toFixed(1)} C ${barCoords[0].cx + 16} ${(barCoords[0].topY - 12).toFixed(1)} ${barCoords[1].cx - 16} ${(barCoords[1].topY - 4).toFixed(1)} ${barCoords[1].cx} ${(barCoords[1].topY - 8).toFixed(1)} S ${barCoords[2].cx - 12} ${(barCoords[2].topY - 6).toFixed(1)} ${barCoords[2].cx} ${(barCoords[2].topY - 9).toFixed(1)} S ${barCoords[3].cx - 12} ${(barCoords[3].topY - 6).toFixed(1)} ${barCoords[3].cx} ${(barCoords[3].topY - 10).toFixed(1)} S ${barCoords[4].cx - 12} ${(barCoords[4].topY - 9).toFixed(1)} ${barCoords[4].cx} ${(barCoords[4].topY - 11).toFixed(1)}`;
  const areaPath = `${splinePath} L ${barCoords[4].cx} 326 L ${barCoords[0].cx} 326 Z`;

  const renderMonitorContent = (rgbTint?: "red" | "cyan") => (
    <g>
      {/* Crisp Frosted Dark-Glass Broadcast Monitor Frame */}
      <rect
        x="76"
        y="190"
        width="208"
        height="156"
        rx="15"
        fill={
          rgbTint === "red"
            ? "#FF3B5C"
            : rgbTint === "cyan"
              ? "#38E8FF"
              : `url(#studio-card-bg-${uid})`
        }
        fillOpacity={rgbTint ? "0.28" : "0.94"}
        stroke={
          rgbTint === "red"
            ? "#FF3B5C"
            : rgbTint === "cyan"
              ? "#38E8FF"
              : "#4FE3F0"
        }
        strokeOpacity={rgbTint ? "0.65" : "0.34"}
        strokeWidth="1.5"
      />
      {/* Top specular glass rim & subtle corner accent ticks */}
      {!rgbTint && (
        <>
          <line
            x1="90"
            y1="191.5"
            x2="270"
            y2="191.5"
            stroke="#FFFFFF"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
          <rect
            x="84"
            y="198"
            width="192"
            height="28"
            rx="8"
            fill="#1B2340"
            fillOpacity="0.72"
          />
        </>
      )}

      {/* Header Row: Live Pulse Dot + Title + Animated Total Counter */}
      <circle
        cx="94"
        cy="208"
        r="3.0"
        fill={rgbTint === "cyan" ? "#38E8FF" : SHOWCASE_PALETTE.coral}
      />
      <text
        x="101"
        y="211"
        fill={rgbTint === "red" ? "#FF6B81" : rgbTint === "cyan" ? "#7DF4FF" : "#FAF7F2"}
        fontSize="7.8"
        fontWeight="900"
        letterSpacing="0.55"
        fontFamily="system-ui, sans-serif"
      >
        STUDENT COMMUTE
      </text>
      <text
        x="269"
        y="211.5"
        fill={rgbTint === "red" ? "#FF6B81" : rgbTint === "cyan" ? "#7DF4FF" : SHOWCASE_PALETTE.gold}
        fontSize="9.4"
        fontWeight="900"
        textAnchor="end"
        fontFamily="system-ui, sans-serif"
      >
        {(6.8 * grow).toFixed(1)}h/wk
      </text>

      {/* Secondary Broadcast Sub-Metric Strip + Live Mini Equalizer */}
      {!rgbTint && (
        <g>
          <text
            x="92"
            y="221.5"
            fill="#94A3B8"
            fontSize="6.1"
            fontWeight="700"
            letterSpacing="0.35"
            fontFamily="system-ui, sans-serif"
          >
            AUDIO PODCAST STUDY TIME
          </text>
          {/* Live mini equalizer bars */}
          {[0, 1, 2, 3, 4].map((ei) => {
            const eh = 3 + (0.5 + 0.5 * Math.sin(t * 9.5 + ei * 1.45)) * 5.2;
            return (
              <rect
                key={ei}
                x={244 + ei * 4.5}
                y={(222 - eh).toFixed(1)}
                width="2.4"
                height={eh.toFixed(1)}
                rx="1.2"
                fill={ei % 2 === 0 ? SHOWCASE_PALETTE.cyan : SHOWCASE_PALETTE.gold}
                opacity="0.88"
              />
            );
          })}
        </g>
      )}

      {/* Subtle Horizontal Gridlines + Y-axis Baseline */}
      {!rgbTint &&
        [248, 274, 300, 326].map((gy, gi) => (
          <line
            key={gy}
            x1="88"
            y1={gy}
            x2="272"
            y2={gy}
            stroke="#FAF7F2"
            strokeOpacity={gi === 3 ? "0.22" : "0.08"}
            strokeDasharray={gi === 3 ? undefined : "3 3"}
            strokeWidth="1"
          />
        ))}

      {/* Soft Translucent Cyan Area Wash Behind Trend Curve */}
      {!rgbTint && grow > 0.2 && glitchAmount < 0.65 && (
        <path
          d={areaPath}
          fill={`url(#studio-area-grad-${uid})`}
          opacity={clamp((grow - 0.2) * 1.25, 0, 0.72).toFixed(2)}
        />
      )}

      {/* RGB Split Ghost Bars when Glitching (10–13s) */}
      {!rgbTint && glitchAmount > 0 && renderBars(-glitchAmount * 5.5, "#FF3B5C", 0.76)}
      {!rgbTint && glitchAmount > 0 && renderBars(glitchAmount * 5.5, "#38E8FF", 0.76)}

      {/* Primary Gradient Editorial Bars */}
      {renderBars(
        0,
        rgbTint === "red"
          ? "#FF3B5C"
          : rgbTint === "cyan"
            ? "#38E8FF"
            : glitchAmount > 0
              ? "#FAF7F2"
              : `url(#studio-bar-grad-${uid})`,
        rgbTint ? 0.62 : glitchAmount > 0 ? 0.78 : 1,
        !rgbTint
      )}

      {/* Smooth Glowing Cyan Trend Spline + Crisp Data Nodes */}
      {!rgbTint && grow > 0.22 && glitchAmount < 0.7 && (
        <g opacity={clamp((grow - 0.22) * 1.35, 0, 0.95).toFixed(2)}>
          <path
            d={splinePath}
            fill="none"
            stroke={SHOWCASE_PALETTE.cyan}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {barCoords.map((b, idx) => (
            <g key={`dot-${idx}`}>
              <circle
                cx={b.cx}
                cy={(b.topY - (6 + idx)).toFixed(1)}
                r="3.3"
                fill={SHOWCASE_PALETTE.cyan}
                opacity="0.34"
              />
              <circle
                cx={b.cx}
                cy={(b.topY - (6 + idx)).toFixed(1)}
                r="1.9"
                fill="#FFFFFF"
                stroke={SHOWCASE_PALETTE.cyan}
                strokeWidth="1.1"
              />
            </g>
          ))}
        </g>
      )}

      {/* Weekday Axis Labels + Bottom Insight Callout */}
      {!rgbTint &&
        barCoords.map((b) => (
          <text
            key={b.label}
            x={b.cx}
            y="338"
            fill="#94A3B8"
            fontSize="7.2"
            fontWeight="800"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
          >
            {b.label}
          </text>
        ))}

      {/* Electric Glitch Cracks & Scanlines (10s–15s) */}
      {!rgbTint && glitchAmount > 0 && (
        <g>
          <path
            d={`M 180 228 L ${168 + (seededRand(holdIdx * 7) - 0.5) * 12} 262 L 190 284 L 172 324`}
            fill="none"
            stroke={SHOWCASE_PALETTE.cyan}
            strokeWidth="2.3"
            opacity={glitchAmount}
          />
          {Array.from({ length: 20 }, (_, idx) => (
            <rect
              key={idx}
              x="78"
              y={194 + idx * 7.4}
              width="204"
              height="1.6"
              fill="#000000"
              opacity="0.32"
            />
          ))}
        </g>
      )}
    </g>
  );

  return (
    <g>
      <defs>
        <linearGradient id={`studio-card-bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#131A30" />
          <stop offset="100%" stopColor="#0B1020" />
        </linearGradient>
        <linearGradient id={`studio-bar-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="55%" stopColor="#F5B942" />
          <stop offset="100%" stopColor="#E07A38" />
        </linearGradient>
        <linearGradient id={`studio-area-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4FE3F0" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#4FE3F0" stopOpacity="0.0" />
        </linearGradient>
        {Array.from({ length: sliceCount }, (_, si) => (
          <clipPath key={si} id={`mon-slice-${uid}-${si}`}>
            <rect
              x="64"
              y={188 + si * sliceHeight}
              width="232"
              height={sliceHeight + 0.5}
            />
          </clipPath>
        ))}
      </defs>

      <StudioBroadcastBase
        t={t}
        hostCount={2}
        activeSpeaker={activeSpeaker}
        voiceEnergies={voiceEnergies}
        turnWeights={turnWeights}
        alertLevel={alertLevel}
      />

      {/* Sleek Frosted Translucent Visual Monitor (6s–13s intact, 13s–15s stepped horizontal glitch break!) */}
      {t >= 6 && !isBreaking && (
        <g
          opacity={monitorAppear}
          transform={`translate(0 ${(Math.sin(t * 2.2) * 2.2).toFixed(1)}) scale(${(0.88 + monitorAppear * 0.12).toFixed(3)})`}
          style={{ transformOrigin: "180px 268px" }}
        >
          {glitchAmount > 0 && (
            <rect
              x="72"
              y="186"
              width="216"
              height="164"
              rx="18"
              fill="none"
              stroke={SHOWCASE_PALETTE.cyan}
              strokeWidth="2.5"
              opacity={(glitchAmount * (0.45 + 0.4 * Math.sin(holdIdx * 2.7))).toFixed(2)}
            />
          )}
          {renderMonitorContent()}
        </g>
      )}

      {/* 13s–15s: STEPPED 2–3 FRAME HOLD HORIZONTAL SLICE GLITCH + RGB SPLIT + PIXEL DISSOLVE */}
      {isBreaking && breakP < 0.96 && (
        <g>
          {Array.from({ length: sliceCount }, (_, si) => {
            const r1 = seededRand(holdIdx * 13 + si * 7 + 1);
            const r2 = seededRand(holdIdx * 17 + si * 11 + 3);
            // Stepped horizontal displacement snaps cleanly per 2-3 frame hold (NO smooth slide!)
            const dir = si % 2 === 0 ? -1 : 1;
            const snapDx = dir * (8 + r1 * 48) * (0.35 + breakP * 1.15);
            const snapDy = (r2 - 0.5) * 8 * breakP;
            // Dissolve individual slices progressively as Kuro bursts through
            const sliceAlive = r2 > breakP * 0.72;
            if (!sliceAlive) return null;
            const rgbSplit = 4 + breakP * 12;

            return (
              <g key={si}>
                {/* Red Chromatic Ghost Strip */}
                <g
                  transform={`translate(${(snapDx - rgbSplit).toFixed(1)} ${snapDy.toFixed(1)})`}
                  opacity={(0.65 * (1 - breakP * 0.65)).toFixed(2)}
                >
                  <g clipPath={`url(#mon-slice-${uid}-${si})`}>
                    {renderMonitorContent("red")}
                  </g>
                </g>
                {/* Cyan Chromatic Ghost Strip */}
                <g
                  transform={`translate(${(snapDx + rgbSplit).toFixed(1)} ${snapDy.toFixed(1)})`}
                  opacity={(0.65 * (1 - breakP * 0.65)).toFixed(2)}
                >
                  <g clipPath={`url(#mon-slice-${uid}-${si})`}>
                    {renderMonitorContent("cyan")}
                  </g>
                </g>
                {/* Primary Displaced Monitor Slice */}
                <g
                  transform={`translate(${snapDx.toFixed(1)} ${snapDy.toFixed(1)})`}
                  opacity={(1 - breakP * 0.55).toFixed(2)}
                >
                  <g clipPath={`url(#mon-slice-${uid}-${si})`}>
                    {renderMonitorContent()}
                  </g>
                </g>
              </g>
            );
          })}

          {/* Flashing Stepped Horizontal Scanline Tears Across Monitor Zone */}
          {Array.from({ length: 10 }, (_, li) => {
            const ry = 200 + seededRand(holdIdx * 29 + li * 5) * 165;
            const rw = 65 + seededRand(holdIdx * 19 + li * 3) * 185;
            const rx = 50 + seededRand(holdIdx * 11 + li * 9) * 90;
            const col =
              li % 3 === 0
                ? SHOWCASE_PALETTE.cyan
                : li % 3 === 1
                  ? "#FF3B5C"
                  : "#FAF7F2";
            return (
              <rect
                key={`tear-${li}`}
                x={rx.toFixed(1)}
                y={ry.toFixed(1)}
                width={rw.toFixed(1)}
                height={li % 2 === 0 ? "3.2" : "1.8"}
                fill={col}
                opacity={(0.78 * (1 - breakP * 0.4)).toFixed(2)}
              />
            );
          })}

          {/* Stepped Pixel-Block Dissolve Shards Exploding Around Kuro */}
          {Array.from({ length: 18 }, (_, bi) => {
            const ang = seededRand(bi * 17 + 4) * Math.PI * 2;
            const stepRad = (18 + Math.floor(breakP * 8) * 18) * (0.6 + seededRand(bi * 7) * 0.85);
            const bx = 180 + Math.cos(ang) * stepRad;
            const by = 280 + Math.sin(ang) * stepRad * 0.78;
            const bSize = 4 + Math.floor(seededRand(holdIdx + bi * 13) * 8);
            const bCol =
              bi % 4 === 0
                ? SHOWCASE_PALETTE.cyan
                : bi % 4 === 1
                  ? "#FF3B5C"
                  : bi % 4 === 2
                    ? SHOWCASE_PALETTE.gold
                    : "#1A2238";
            return (
              <rect
                key={`px-${bi}`}
                x={(bx - bSize / 2).toFixed(1)}
                y={(by - bSize / 2).toFixed(1)}
                width={bSize}
                height={bSize}
                fill={bCol}
                opacity={(0.9 * (1 - breakP * 0.5)).toFixed(2)}
              />
            );
          })}
        </g>
      )}

      {/* Progressive Dimensional Crack Behind Kuro (10.45s–16.82s: small crack -> big rift -> portal -> suck-back -> snaps shut!) */}
      {crackP > 0.005 && (
        <DimensionalCrack
          cx={180}
          cy={274}
          scale={1.06}
          crackP={crackP}
          portalOpen={portalOpen}
          suckInP={suckBackP}
          t={t}
          uid={`studio-${uid}`}
        />
      )}

      {/* Kuro Pops Out of the Crack (11.5s) and Gets Sucked Back Into It (14.85–16.52s)! */}
      {t >= 11.5 && t < 16.62 && (
        <g>
          {/* Expanding Pop Starburst Ring on Initial Emergence */}
          {t < 12.7 && (
            <g opacity={clamp(1 - (t - 11.5) / 1.15, 0, 1)}>
              <circle
                cx="180"
                cy="274"
                r={(18 + (t - 11.5) * 115).toFixed(1)}
                fill="none"
                stroke={SHOWCASE_PALETTE.cyan}
                strokeWidth="3.5"
              />
              <circle
                cx="180"
                cy="274"
                r={(10 + (t - 11.5) * 84).toFixed(1)}
                fill="none"
                stroke={SHOWCASE_PALETTE.gold}
                strokeWidth="2.2"
              />
              {Array.from({ length: 10 }, (_, i) => {
                const ang = (i / 10) * Math.PI * 2 + 0.25;
                const d = 16 + (t - 11.5) * 105;
                return (
                  <circle
                    key={i}
                    cx={(180 + Math.cos(ang) * d).toFixed(1)}
                    cy={(274 + Math.sin(ang) * d).toFixed(1)}
                    r={i % 2 === 0 ? 4.0 : 2.6}
                    fill={i % 2 === 0 ? SHOWCASE_PALETTE.gold : SHOWCASE_PALETTE.cyan}
                  />
                );
              })}
            </g>
          )}

          {!hideKuroActor && (
            <ShowcaseKuroActor
              x={180}
              y={(288 - kuroSurge * 20 + Math.sin(t * 5) * 4) * (1 - suckBackP) + 274 * suckBackP}
              scale={Math.max(0.02, (0.18 + kuroPop * 0.72 + kuroSurge * 0.42) * (1 - suckBackP * 0.96))}
              t={t}
              action={t < 12.65 ? "squeeze_pop" : "wave_celebrate"}
              localP={rangeProgress(t, 11.5, 12.65)}
              expression={suckBackP > 0.25 ? "excited" : t >= 11.85 ? "starry" : "excited"}
              renderStyle="plush"
            />
          )}
        </g>
      )}
    </g>
  );
};

/**
 * Full-screen stepped RGB glitch overlay rendered ABOVE 3D Kuro (z-15) during Studio a4 (12.85–17.0s)
 * spanning the entire 360x640 viewport (top dark wall, mid studio, hosts, desk, and lower skirt!)
 * so Kuro genuinely sits behind a true full-screen broadcast glitch before fading to black.
 */
export const StudioForegroundGlitchOverlay: React.FC<{ t: number }> = ({ t }) => {
  if (t < 12.85 || t > 17.05) return null;

  const holdIdx = Math.floor(t * 11.5);
  const rampIn = smoothstep(rangeProgress(t, 12.9, 13.42));
  const rampOut = 1 - smoothstep(rangeProgress(t, 16.35, 16.75));
  const intensity = clamp(rampIn * rampOut, 0, 1);
  const fadeToBlack = smoothstep(rangeProgress(t, 16.55, 17.0));

  return (
    <g pointerEvents="none">
      {intensity > 0.02 && (
        <g opacity={intensity.toFixed(3)}>
          {/* Full-Height Chromatic Screen Edge Fringes (0..640) */}
          <rect x="0" y="0" width="5" height="640" fill="#FF3B5C" opacity="0.28" />
          <rect x="355" y="0" width="5" height="640" fill={SHOWCASE_PALETTE.cyan} opacity="0.3" />
          <rect
            x="0"
            y="0"
            width="360"
            height="640"
            fill={holdIdx % 2 === 0 ? SHOWCASE_PALETTE.cyan : "#FF3B5C"}
            opacity="0.045"
          />

          {/* Full-Screen Translucent RGB Chromatic Shift Bands Covering Top Wall, Center, Hosts & Lower Desk (0..640!) */}
          {Array.from({ length: 9 }, (_, bi) => {
            const ry = 18 + bi * 68 + (seededRand(holdIdx * 23 + bi * 9) - 0.5) * 26;
            const bh = 14 + seededRand(holdIdx * 11 + bi * 5) * 26;
            const shift = (seededRand(holdIdx * 7 + bi * 13) - 0.5) * 34;
            return (
              <g key={`fg-band-${bi}`}>
                <rect
                  x={(shift - 12).toFixed(1)}
                  y={ry.toFixed(1)}
                  width="384"
                  height={bh.toFixed(1)}
                  fill="#FF3B5C"
                  opacity="0.14"
                />
                <rect
                  x={(shift + 12).toFixed(1)}
                  y={ry.toFixed(1)}
                  width="384"
                  height={bh.toFixed(1)}
                  fill={SHOWCASE_PALETTE.cyan}
                  opacity="0.16"
                />
              </g>
            );
          })}

          {/* Full-Screen Stepped Chromatic Horizontal Tear Bars Spanning y = 12..628 */}
          {Array.from({ length: 24 }, (_, i) => {
            const r1 = seededRand(holdIdx * 31 + i * 11 + 5);
            const r2 = seededRand(holdIdx * 17 + i * 7 + 2);
            const y = 12 + i * 26.5 + (r1 - 0.5) * 16;
            const w = 110 + r2 * 255;
            const x = -14 + seededRand(holdIdx * 13 + i * 19) * (388 - w);
            const h = i % 5 === 0 ? 5.6 : i % 2 === 0 ? 3.0 : 1.7;
            const fill =
              i % 3 === 0
                ? SHOWCASE_PALETTE.cyan
                : i % 3 === 1
                  ? "#FF3B5C"
                  : "#FAF7F2";
            return (
              <rect
                key={`fg-tear-${i}`}
                x={x.toFixed(1)}
                y={y.toFixed(1)}
                width={w.toFixed(1)}
                height={h}
                fill={fill}
                opacity={(0.42 + r1 * 0.38).toFixed(2)}
              />
            );
          })}

          {/* Full-Screen Stepped Pixel Glitch Shards Scattered Across 0..360 x 14..626 */}
          {Array.from({ length: 26 }, (_, pi) => {
            const px = 8 + seededRand(holdIdx * 29 + pi * 13) * 340;
            const py = 14 + seededRand(holdIdx * 19 + pi * 17) * 610;
            const sz = 4 + Math.floor(seededRand(holdIdx * 7 + pi * 3) * 10);
            const col =
              pi % 4 === 0
                ? SHOWCASE_PALETTE.cyan
                : pi % 4 === 1
                  ? "#FF3B5C"
                  : pi % 4 === 2
                    ? SHOWCASE_PALETTE.gold
                    : "#FAF7F2";
            return (
              <rect
                key={`fg-px-${pi}`}
                x={px.toFixed(1)}
                y={py.toFixed(1)}
                width={sz}
                height={Math.max(2, Math.floor(sz * 0.6))}
                fill={col}
                opacity="0.76"
              />
            );
          })}

          {/* Full-Screen CRT Scanlines Across Entire 0..640 Viewport */}
          {Array.from({ length: 64 }, (_, si) => (
            <rect
              key={`fg-scan-${si}`}
              x="0"
              y={si * 10}
              width="360"
              height="1.6"
              fill="#05070F"
              opacity="0.22"
            />
          ))}
        </g>
      )}

      {/* Smooth Fade to Black Into Train Scene (16.55–17.0s) */}
      {fadeToBlack > 0.005 && (
        <rect width="360" height="640" fill="#0B0A0D" opacity={fadeToBlack.toFixed(3)} />
      )}
    </g>
  );
};

