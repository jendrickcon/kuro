import React, { useId } from "react";
import {
  projectKuroRig3D,
  solveKuroPose,
  type KuroAction,
  type KuroFaceExpression,
  type KuroMouthStyle,
  type KuroRenderStyle,
  type KuroSolvedPose,
} from "@/lib/showcase/kuro-rig";

export interface KuroRigActorProps {
  x: number;
  y: number;
  scale: number;
  t: number;
  action?: KuroAction;
  localP?: number;
  /** Explicit 3D yaw override (-180..180 deg, + = right) */
  yawDeg?: number;
  /** Explicit 3D pitch override (-42..42 deg, + = nose down) */
  pitchDeg?: number;
  /** Additional roll/bank angle in degrees */
  rollDeg?: number;
  /** Explicit facial expression override */
  expression?: KuroFaceExpression;
  /** Optional eye gaze overrides (-1..1) */
  eyeLookX?: number;
  eyeLookY?: number;
  /** Visual material style ("plush" includes soft fluffy fur tufts & tactile subsurface warmth!) */
  renderStyle?: KuroRenderStyle;
  /** Optional pre-solved pose (if caller wants exact synchronization) */
  poseOverride?: KuroSolvedPose;
  /** Whether to show orbiting celebration sparkles & musical notes when action aura > 0.55 */
  showAuraSparks?: boolean;
}

interface KuroMaterialPalette {
  shellTop: string;
  shellMid: string;
  shellLow: string;
  shellDeep: string;
  furTuftLight: string;
  furTuftMid: string;
  navyTop: string;
  navyMid: string;
  navyDeep: string;
  cobaltTop: string;
  cobaltMid: string;
  cobaltDeep: string;
  creamPadTop: string;
  creamPadLow: string;
  cyanMain: string;
  cyanCore: string;
  goldLight: string;
  goldMid: string;
  goldDeep: string;
  coralTop: string;
  coralMid: string;
  yokeTop: string;
  yokeLow: string;
  blush: string;
  visorTop: string;
  visorDeep: string;
}

function resolvePalette(style: KuroRenderStyle): KuroMaterialPalette {
  if (style === "noir") {
    return {
      shellTop: "#F1F1F5",
      shellMid: "#CFD0D8",
      shellLow: "#9B9DA8",
      shellDeep: "#636570",
      furTuftLight: "#F5F5FA",
      furTuftMid: "#BEBFD0",
      navyTop: "#555764",
      navyMid: "#2D2E38",
      navyDeep: "#14151C",
      cobaltTop: "#777988",
      cobaltMid: "#434552",
      cobaltDeep: "#20222A",
      creamPadTop: "#E8E8EE",
      creamPadLow: "#A9ABB8",
      cyanMain: "#E8EEF7",
      cyanCore: "#FFFFFF",
      goldLight: "#F4F4F8",
      goldMid: "#C8C8D4",
      goldDeep: "#6E707C",
      coralTop: "#B6B8C4",
      coralMid: "#7D7F8C",
      yokeTop: "#DCDCE4",
      yokeLow: "#6D707D",
      blush: "#A8ABB8",
      visorTop: "#20222C",
      visorDeep: "#0B0C12",
    };
  }

  if (style === "studio") {
    return {
      shellTop: "#F6FAFF",
      shellMid: "#D8E5F4",
      shellLow: "#9CB4CE",
      shellDeep: "#5E7690",
      furTuftLight: "#F6FAFF",
      furTuftMid: "#D8E5F4",
      navyTop: "#32549C",
      navyMid: "#1B3062",
      navyDeep: "#0B1633",
      cobaltTop: "#6297FF",
      cobaltMid: "#265CEB",
      cobaltDeep: "#1536A2",
      creamPadTop: "#F7FAFF",
      creamPadLow: "#BACBE0",
      cyanMain: "#46F0FF",
      cyanCore: "#F2FEFF",
      goldLight: "#FFEA9F",
      goldMid: "#F5B841",
      goldDeep: "#B87016",
      coralTop: "#FF967A",
      coralMid: "#EA583A",
      yokeTop: "#E6EFF8",
      yokeLow: "#5E728A",
      blush: "#FF7E8A",
      visorTop: "#182744",
      visorDeep: "#080E1C",
    };
  }

  if (style === "sketch") {
    return {
      shellTop: "#FAF5E8",
      shellMid: "#F3EBDA",
      shellLow: "#E5DAC4",
      shellDeep: "#CFC2A8",
      furTuftLight: "#FAF5E8",
      furTuftMid: "#E8DEC9",
      navyTop: "#443E4E",
      navyMid: "#2A2532",
      navyDeep: "#1B1822",
      cobaltTop: "#7AE8F7",
      cobaltMid: "#4CCAE0",
      cobaltDeep: "#25202E",
      creamPadTop: "#FAF5E8",
      creamPadLow: "#DED4BF",
      cyanMain: "#5BE4F5",
      cyanCore: "#FAF5E8",
      goldLight: "#FFE766",
      goldMid: "#F2C93B",
      goldDeep: "#524938",
      coralTop: "#FF927A",
      coralMid: "#E86C54",
      yokeTop: "#EAE1CE",
      yokeLow: "#5E5766",
      blush: "#FF856D",
      visorTop: "#2A2533",
      visorDeep: "#1B1722",
    };
  }

  // Default warm tactile Fluffy Plush / Paper / Clay / Risograph palette
  return {
    shellTop: "#FFFBF2",
    shellMid: "#F3E7D2",
    shellLow: "#D4BFA1",
    shellDeep: "#9D8669",
    furTuftLight: "#FFF8EB",
    furTuftMid: "#E5D3B6",
    navyTop: "#314F92",
    navyMid: "#1B2E5C",
    navyDeep: "#0C1630",
    cobaltTop: "#5B91FF",
    cobaltMid: "#2558E4",
    cobaltDeep: "#1536A0",
    creamPadTop: "#FFF9EE",
    creamPadLow: "#C9B393",
    cyanMain: "#46F0FF",
    cyanCore: "#F2FEFF",
    goldLight: "#FFE89E",
    goldMid: "#F4B63F",
    goldDeep: "#A66312",
    coralTop: "#FF987D",
    coralMid: "#EB5A3C",
    yokeTop: "#EAE2D3",
    yokeLow: "#887A68",
    blush: "#FF7E82",
    visorTop: "#17243D",
    visorDeep: "#090F1D",
  };
}

// Pre-computed organic perimeter fluffy fur tuft specs around Kuro's rounded capsule (158, 151)
const CAPSULE_FUR_TUFTS: ReadonlyArray<{ x: number; y: number; r: number; ang: number }> = [
  // Top crown
  { x: 118, y: 65, r: 7.2, ang: -28 },
  { x: 136, y: 61, r: 7.5, ang: -12 },
  { x: 158, y: 60, r: 7.8, ang: 0 },
  { x: 180, y: 61, r: 7.5, ang: 12 },
  { x: 198, y: 65, r: 7.2, ang: 28 },
  // Left fluffy flank
  { x: 86, y: 88, r: 7.2, ang: -64 },
  { x: 82, y: 112, r: 7.5, ang: -84 },
  { x: 81, y: 138, r: 7.8, ang: -90 },
  { x: 82, y: 164, r: 7.6, ang: -95 },
  { x: 86, y: 190, r: 7.4, ang: -112 },
  { x: 96, y: 214, r: 7.4, ang: -135 },
  // Bottom plush belly
  { x: 116, y: 232, r: 7.5, ang: -158 },
  { x: 138, y: 239, r: 7.8, ang: -172 },
  { x: 158, y: 241, r: 8.0, ang: 180 },
  { x: 178, y: 239, r: 7.8, ang: 172 },
  { x: 200, y: 232, r: 7.5, ang: 158 },
  // Right fluffy flank
  { x: 220, y: 214, r: 7.4, ang: 135 },
  { x: 230, y: 190, r: 7.4, ang: 112 },
  { x: 234, y: 164, r: 7.6, ang: 95 },
  { x: 235, y: 138, r: 7.8, ang: 90 },
  { x: 234, y: 112, r: 7.5, ang: 84 },
  { x: 230, y: 88, r: 7.2, ang: 64 },
];

/**
 * Multi-angle 3D-projected, fluffy-plush articulated SVG Kuro rig.
 * Supports full 360° yaw (front -> 3/4 -> side -> rear 3/4 -> back),
 * ±42° pitch, 20 choreographed animations, 12 facial expressions,
 * 7 reactive mouth styles, independent cat-ear physics, and tactile plush fur!
 */
export const KuroRigActor: React.FC<KuroRigActorProps> = ({
  x,
  y,
  scale,
  t,
  action = "idle_hover",
  localP = 0,
  yawDeg,
  pitchDeg,
  rollDeg,
  expression,
  eyeLookX,
  eyeLookY,
  renderStyle = "plush",
  poseOverride,
  showAuraSparks = true,
}) => {
  const rawUid = useId();
  const uid = `krig-${rawUid.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const pose =
    poseOverride ??
    solveKuroPose({
      action,
      t,
      localP,
      yawDeg,
      pitchDeg,
      rollDeg,
      expression,
      eyeLookX,
      eyeLookY,
    });

  const proj = projectKuroRig3D(
    pose.yawDeg,
    pose.pitchDeg,
    pose.leftEarRotDeg,
    pose.rightEarRotDeg
  );

  const pal = resolvePalette(renderStyle);
  const isPixel = renderStyle === "pixel";
  const isSketch = renderStyle === "sketch";
  const isFluffy =
    renderStyle === "plush" || renderStyle === "paper" || renderStyle === "clay";

  const normScale = scale * 0.245;

  // Build dynamic animated mouth path in visor local coordinates (centered around x=158, y=151)
  const buildMouthPath = (style: KuroMouthStyle, amp: number): string => {
    const wave = Math.sin(t * 9.5) * 2.4 * amp;
    const wave2 = Math.cos(t * 7.8) * 1.9 * amp;
    switch (style) {
      case "wave_sing":
        return `M 118 147 Q 130 ${(165 + wave).toFixed(1)} 144 ${(153 - wave2 * 0.5).toFixed(1)} Q 158 ${(169 - wave).toFixed(1)} 172 ${(153 + wave2 * 0.5).toFixed(1)} Q 186 ${(165 + wave).toFixed(1)} 198 147`;
      case "grin":
        return `M 121 146 Q 158 ${(168 + wave * 0.6).toFixed(1)} 195 146`;
      case "smirk":
        return `M 126 151 Q 150 ${(159 + wave * 0.4).toFixed(1)} 178 153 Q 190 150 197 143`;
      case "hum":
        return `M 134 152 Q 146 ${(155 + wave * 0.3).toFixed(1)} 158 152 Q 170 ${(149 - wave * 0.3).toFixed(1)} 182 152`;
      case "wobble":
        return `M 122 152 Q 134 ${(144 + wave * 1.5).toFixed(1)} 146 153 Q 158 ${(162 - wave * 1.5).toFixed(1)} 170 151 Q 182 ${(144 + wave * 1.4).toFixed(1)} 194 153`;
      case "open_o":
        return ""; // rendered as glowing 'o' ellipse
      default:
        return `M 120 149 Q 132 ${(160 + wave * 0.55).toFixed(1)} 145 153 Q 158 ${(163 - wave * 0.55).toFixed(1)} 171 153 Q 184 ${(160 + wave * 0.55).toFixed(1)} 196 149`;
    }
  };

  const renderEye = (cx: number, side: -1 | 1) => {
    const cy = 126.5;
    const gx = pose.eyeLookX * 6.5;
    const gy = pose.eyeLookY * 4.5;
    const expr = pose.expression;

    // Explicit wink overrides one eye to a cheerful arc!
    if ((expr === "wink_left" && side === -1) || (expr === "wink_right" && side === 1)) {
      return (
        <path
          d={`M ${cx - 10.5} ${cy + 3} Q ${cx} ${cy - 11.5} ${cx + 10.5} ${cy + 3}`}
          fill="none"
          stroke={pal.cyanMain}
          strokeWidth="4.8"
          strokeLinecap="round"
        />
      );
    }

    if (expr === "happy") {
      return (
        <path
          d={`M ${cx - 11} ${cy + 4} Q ${cx} ${cy - 13} ${cx + 11} ${cy + 4}`}
          fill="none"
          stroke={pal.cyanMain}
          strokeWidth="4.8"
          strokeLinecap="round"
        />
      );
    }

    if (expr === "squint") {
      const d =
        side === -1
          ? `M ${cx - 9} ${cy - 8.5} L ${cx + 8} ${cy} L ${cx - 9} ${cy + 8.5}`
          : `M ${cx + 9} ${cy - 8.5} L ${cx - 8} ${cy} L ${cx + 9} ${cy + 8.5}`;
      return (
        <path
          d={d}
          fill="none"
          stroke={pal.cyanMain}
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    if (expr === "starry") {
      const rot = (side * Math.sin(t * 4.2) * 14).toFixed(1);
      const pulse = (1 + Math.sin(t * 9.2 + side) * 0.08).toFixed(3);
      return (
        <g transform={`translate(${(cx + gx * 0.45).toFixed(1)} ${(cy + gy * 0.45).toFixed(1)}) rotate(${rot}) scale(${pulse})`}>
          <path
            d="M 0 -14 C 1.8 -4.4 4.4 -1.8 14 0 C 4.4 1.8 1.8 4.4 0 14 C -1.8 4.4 -4.4 1.8 -14 0 C -4.4 -1.8 -1.8 -4.4 0 -14 Z"
            fill={pal.cyanMain}
          />
          <circle cx="0" cy="0" r="3.6" fill={pal.cyanCore} />
          <circle cx="6.2" cy="-6.2" r="1.8" fill={pal.cyanCore} opacity="0.88" />
        </g>
      );
    }

    if (expr === "dizzy") {
      const spin = ((side * t * 340) % 360).toFixed(1);
      return (
        <g transform={`translate(${cx} ${cy}) rotate(${spin})`}>
          <circle
            cx="0"
            cy="0"
            r="10.8"
            fill="none"
            stroke={pal.cyanMain}
            strokeWidth="2.7"
            strokeDasharray="17 5.5"
          />
          <circle
            cx="0"
            cy="0"
            r="5.2"
            fill="none"
            stroke={pal.cyanCore}
            strokeWidth="2.4"
            strokeDasharray="10 4"
          />
        </g>
      );
    }

    if (expr === "sleepy") {
      return (
        <g>
          <path
            d={`M ${cx - 10.5} ${cy + 1.5} Q ${cx} ${cy + 6.5} ${cx + 10.5} ${cy + 1.5}`}
            fill="none"
            stroke={pal.cyanMain}
            strokeWidth="4.4"
            strokeLinecap="round"
          />
          <line
            x1={cx - 8}
            y1={cy - 5}
            x2={cx + 8}
            y2={cy - 5}
            stroke={pal.cyanMain}
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>
      );
    }

    if (expr === "surprised") {
      return (
        <g transform={`translate(${(cx + gx * 0.4).toFixed(1)} ${(cy + gy * 0.4).toFixed(1)})`}>
          <circle cx="0" cy="0" r="12.6" fill={`url(#${uid}-eyeFill)`} stroke="#1CA2C7" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="5.4" fill="#0B162C" />
          <circle cx="3.8" cy="-4.2" r="3.2" fill={pal.cyanCore} />
          <circle cx="-3.6" cy="3.8" r="1.5" fill="#A5F8FF" />
          {/* Raised startled cyan brow */}
          <path
            d={`M -9 -17.5 Q 0 -21.5 9 -17.5`}
            fill="none"
            stroke={pal.cyanMain}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      );
    }

    // Blinking smooth vertical squash for normal / determined / excited / mischievous / open wink eye
    const blinkScaleY = Math.max(0.08, 1 - pose.blinkClosure * 0.92);
    const radiusY = expr === "excited" ? 12.2 : expr === "determined" ? 9.4 : 11.0;
    const radiusX = expr === "excited" ? 11.2 : 10.8;

    return (
      <g transform={`translate(${(cx + gx).toFixed(1)} ${(cy + gy).toFixed(1)}) scale(1 ${blinkScaleY.toFixed(3)})`}>
        <ellipse
          cx="0"
          cy="0"
          rx={radiusX}
          ry={radiusY}
          fill={`url(#${uid}-eyeFill)`}
          stroke="#1998BE"
          strokeWidth="1.5"
        />
        <circle cx="3.6" cy="-3.8" r="3.2" fill={pal.cyanCore} />
        <circle cx="-3.6" cy="3.5" r="1.5" fill="#9AF6FF" opacity="0.84" />
        {expr === "excited" && (
          <circle cx="-4.2" cy="-4.4" r="1.7" fill={pal.cyanCore} opacity="0.9" />
        )}
        {/* Sly teasing eyelid for mischievous expression */}
        {expr === "mischievous" && (
          <path
            d={
              side === -1
                ? "M -12 -11 L 12 -5 L 12 -14 L -12 -14 Z"
                : "M -12 -5 L 12 -11 L 12 -14 L -12 -14 Z"
            }
            fill={pal.visorTop}
          />
        )}
        {/* Focused angled cyber-brow for determined sprint expression */}
        {expr === "determined" && (
          <path
            d={side === -1 ? "M -11 -13 L 10 -8.5" : "M -10 -8.5 L 11 -13"}
            fill="none"
            stroke={pal.cyanCore}
            strokeWidth="3.0"
            strokeLinecap="round"
          />
        )}
      </g>
    );
  };

  /** Renders one 3D-projected cat ear (far or near) with soft fluffy rim tufts */
  const renderCatEar = (
    ear: typeof proj.leftEar,
    side: -1 | 1,
    keyPrefix: string
  ) => {
    const flip = side === -1 ? 1 : -1;
    return (
      <g
        key={`${keyPrefix}-ear`}
        transform={`translate(${ear.x.toFixed(1)} ${(ear.y + pose.headbandLagY).toFixed(1)}) rotate(${ear.rotDeg.toFixed(1)}) scale(${(ear.scaleX * flip).toFixed(3)} ${Math.abs(ear.scaleX).toFixed(3)})`}
      >
        {/* Soft dark-navy plush fuzz hugging outer ear contour */}
        {isFluffy && (
          <g fill={pal.navyMid} opacity="0.88">
            <circle cx="-13" cy="-8" r="3.4" />
            <circle cx="-10" cy="-20" r="3.2" />
            <circle cx="-2" cy="-27" r="3.4" />
            <circle cx="8" cy="-18" r="3.1" />
          </g>
        )}
        <path
          d="M -18 12 Q -28 -26 -2 -30 Q 15 -18 22 4 Z"
          fill={`url(#${uid}-navy)`}
          stroke={pal.cobaltTop}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Inner ear plush hollow */}
        <path d="M -9 6 Q -14 -15 -2 -17 Q 8 -10 13 2 Z" fill={pal.navyDeep} />
        {/* Specular highlight ridge */}
        <path
          d="M -18 -2 Q -20 -20 -6 -25"
          fill="none"
          stroke={pal.cobaltTop}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.58"
        />
      </g>
    );
  };

  /** Renders one 3D-projected cobalt & cream studio earcup (opens into circular side cup at ±80°!) */
  const renderEarcup = (
    cup: typeof proj.leftCup,
    side: -1 | 1,
    keyPrefix: string
  ) => {
    // How much of the circular outer earcup face is exposed (0 = edge-on front view, 1 = pure side view)
    const sideFaceMix = 1 - Math.abs(proj.cosYaw);
    const padOffsetX = -side * 12 * Math.abs(proj.cosYaw);
    const cupW = 30 + sideFaceMix * 24;
    const cupRx = isPixel ? 6 : 15 + sideFaceMix * 14;
    const cupH = 66;

    return (
      <g
        key={`${keyPrefix}-cup`}
        transform={`translate(${cup.x.toFixed(1)} ${cup.y.toFixed(1)}) scale(${cup.scaleX.toFixed(3)} ${cup.scaleY.toFixed(3)})`}
      >
        {/* Ambient shadow behind cushion */}
        <ellipse
          cx={(padOffsetX * 1.1).toFixed(1)}
          cy="2"
          rx={(cupW * 0.45).toFixed(1)}
          ry="31"
          fill="#0B1324"
          opacity="0.26"
        />
        {/* Cream Inner Cushion */}
        <rect
          x={(padOffsetX - 10).toFixed(1)}
          y="-29"
          width="20"
          height="58"
          rx="10"
          fill={`url(#${uid}-creamPad)`}
          stroke={pal.creamPadTop}
          strokeWidth="1.2"
        />
        {/* Sculpted Cobalt Outer Housing (expands smoothly into circular studio cup in side view!) */}
        <rect
          x={(-cupW * 0.5).toFixed(1)}
          y={(-cupH * 0.5).toFixed(1)}
          width={cupW.toFixed(1)}
          height={cupH}
          rx={cupRx.toFixed(1)}
          fill={`url(#${uid}-cup)`}
          stroke={pal.cobaltTop}
          strokeWidth="1.6"
        />
        {/* Coiled plush stitch / glossy concentric bezel visible in 3/4 & side profile! */}
        {sideFaceMix > 0.18 && (
          <g opacity={Math.min(1, sideFaceMix * 1.25).toFixed(2)}>
            <ellipse
              cx="0"
              cy="0"
              rx={(cupW * 0.34).toFixed(1)}
              ry="22"
              fill="none"
              stroke={pal.navyDeep}
              strokeWidth="2.2"
              opacity="0.45"
            />
            <ellipse
              cx="0"
              cy="0"
              rx={(cupW * 0.24).toFixed(1)}
              ry="15.5"
              fill="none"
              stroke={pal.cyanMain}
              strokeWidth="2.8"
              opacity="0.92"
            />
            <circle cx="0" cy="0" r={(3.2 + sideFaceMix * 2).toFixed(1)} fill={pal.cyanCore} opacity="0.88" />
          </g>
        )}
        {/* Vertical Glowing Cyan Accent Bar (front & 3/4 view) */}
        {sideFaceMix <= 0.45 && (
          <line
            x1="0"
            y1="-20"
            x2="0"
            y2="20"
            stroke={pal.cyanMain}
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity={(0.94 * (1 - sideFaceMix * 1.4)).toFixed(2)}
          />
        )}
        {/* Top Glossy Specular Highlight */}
        <path
          d={`M ${(-cupW * 0.28).toFixed(1)} -22 Q 0 -29 ${(cupW * 0.28).toFixed(1)} -22`}
          fill="none"
          stroke="#CFE2FF"
          strokeWidth="2.3"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
    );
  };

  // Determine exact back-to-front depth order for ears & earcups
  const farEar = proj.leftEar.depth <= proj.rightEar.depth ? { ear: proj.leftEar, side: -1 as const } : { ear: proj.rightEar, side: 1 as const };
  const nearEar = proj.leftEar.depth > proj.rightEar.depth ? { ear: proj.leftEar, side: -1 as const } : { ear: proj.rightEar, side: 1 as const };
  const farCup = proj.leftCup.depth <= proj.rightCup.depth ? { cup: proj.leftCup, side: -1 as const } : { cup: proj.rightCup, side: 1 as const };
  const nearCup = proj.leftCup.depth > proj.rightCup.depth ? { cup: proj.leftCup, side: -1 as const } : { cup: proj.rightCup, side: 1 as const };

  const mouthPath = buildMouthPath(pose.mouthStyle, pose.mouthAmplitude);
  const ringCy = 279.5 + pose.ringOffsetY;
  const ringCx = 158 + pose.ringOffsetX;
  const ringRx = 65 * pose.ringScale;
  const ringRy = proj.ringRy * pose.ringScale;

  // Dynamic headband anchor points connect directly to the projected earcups!
  const hbLeftX = Math.min(proj.leftCup.x, proj.rightCup.x);
  const hbRightX = Math.max(proj.leftCup.x, proj.rightCup.x);
  const hbTopY = 33 - Math.sin(proj.pitchRad) * 14 + pose.headbandLagY;

  return (
    <g
      transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${pose.rollDeg.toFixed(1)}) scale(${(normScale * pose.scaleX).toFixed(4)} ${(normScale * pose.scaleY).toFixed(4)})`}
      shapeRendering={isPixel ? "crispEdges" : undefined}
    >
      <g
        transform={`translate(${(-158 + pose.swayX).toFixed(1)} ${(-158 + pose.bobY).toFixed(1)})`}
        filter={isSketch ? `url(#${uid}-sketchInk)` : undefined}
      >
        <defs>
          {/* Warm / Yaw-Reactive 3D Sculpted Capsule Shell */}
          <linearGradient
            id={`${uid}-shell`}
            x1={`${(16 + proj.shadeBias * 40).toFixed(0)}%`}
            y1="6%"
            x2={`${(86 + proj.shadeBias * 25).toFixed(0)}%`}
            y2="94%"
          >
            <stop offset="0%" stopColor={pal.shellTop} />
            <stop offset="34%" stopColor={pal.shellMid} />
            <stop offset="74%" stopColor={pal.shellLow} />
            <stop offset="100%" stopColor={pal.shellDeep} />
          </linearGradient>

          {/* Soft Warm Subsurface Specular Sheen */}
          <radialGradient id={`${uid}-sheen`} cx={`${(34 - proj.sinYaw * 16).toFixed(0)}%`} cy="20%" r="52%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isFluffy ? "0.42" : "0.62"} />
            <stop offset="55%" stopColor={pal.shellTop} stopOpacity="0.14" />
            <stop offset="100%" stopColor={pal.shellTop} stopOpacity="0" />
          </radialGradient>

          {/* Cool Underside-Wrap Ambient Rim Light */}
          <radialGradient id={`${uid}-coolWrap`} cx="50%" cy="94%" r="54%">
            <stop offset="0%" stopColor={pal.cyanMain} stopOpacity="0.24" />
            <stop offset="58%" stopColor={pal.cobaltMid} stopOpacity="0.09" />
            <stop offset="100%" stopColor={pal.navyDeep} stopOpacity="0" />
          </radialGradient>

          {/* Sculpted Navy Headband & Cat Ears */}
          <linearGradient id={`${uid}-navy`} x1="12%" y1="4%" x2="88%" y2="96%">
            <stop offset="0%" stopColor={pal.navyTop} />
            <stop offset="48%" stopColor={pal.navyMid} />
            <stop offset="100%" stopColor={pal.navyDeep} />
          </linearGradient>

          {/* Cobalt Studio Earcups */}
          <linearGradient id={`${uid}-cup`} x1="14%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={pal.cobaltTop} />
            <stop offset="42%" stopColor={pal.cobaltMid} />
            <stop offset="100%" stopColor={pal.cobaltDeep} />
          </linearGradient>

          <linearGradient id={`${uid}-creamPad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pal.creamPadTop} />
            <stop offset="100%" stopColor={pal.creamPadLow} />
          </linearGradient>

          <linearGradient id={`${uid}-yoke`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pal.yokeTop} />
            <stop offset="55%" stopColor={pal.yokeLow} />
            <stop offset="100%" stopColor="#425061" />
          </linearGradient>

          <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pal.goldDeep} />
            <stop offset="32%" stopColor={pal.goldLight} />
            <stop offset="64%" stopColor={pal.goldMid} />
            <stop offset="100%" stopColor={pal.goldLight} />
          </linearGradient>

          <linearGradient id={`${uid}-visor`} x1="18%" y1="6%" x2="82%" y2="96%">
            <stop offset="0%" stopColor={pal.visorTop} />
            <stop offset="100%" stopColor={pal.visorDeep} />
          </linearGradient>

          <radialGradient id={`${uid}-eyeFill`} cx="36%" cy="32%" r="68%">
            <stop offset="0%" stopColor={pal.cyanCore} />
            <stop offset="48%" stopColor={pal.cyanMain} />
            <stop offset="100%" stopColor="#149FC9" />
          </radialGradient>

          <radialGradient id={`${uid}-eyeGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pal.cyanMain} stopOpacity="0.48" />
            <stop offset="65%" stopColor={pal.cyanMain} stopOpacity="0.12" />
            <stop offset="100%" stopColor={pal.cyanMain} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`${uid}-coralBtn`} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor={pal.coralTop} />
            <stop offset="58%" stopColor={pal.coralMid} />
            <stop offset="100%" stopColor="#9C2D18" />
          </radialGradient>

          {/* Clip path matching Kuro's 3D mic capsule silhouette so rotated visor/grilles wrap cleanly! */}
          <clipPath id={`${uid}-capsuleClip`}>
            <rect x="84" y="62" width="148" height="178" rx={isPixel ? 18 : 63} />
          </clipPath>

          {isSketch && (
            <>
              {/* Crisp rough graphite & charcoal-ink hand-drawn outline + wobble for Sketchbook Kuro */}
              <filter id={`${uid}-sketchInk`} x="-12%" y="-12%" width="124%" height="124%">
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.032"
                  numOctaves="2"
                  seed="17"
                  result="skNoise"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="skNoise"
                  scale="2.1"
                  xChannelSelector="R"
                  yChannelSelector="G"
                  result="skWobble"
                />
                <feMorphology in="skWobble" operator="dilate" radius="2.4" result="skExpand" />
                <feFlood floodColor="#1E1B24" floodOpacity="0.96" result="skInk" />
                <feComposite in="skInk" in2="skExpand" operator="in" result="skBorder" />
                <feOffset in="skBorder" dx="1.8" dy="-1.4" result="skGhost" />
                <feComponentTransfer in="skGhost" result="skGhostFade">
                  <feFuncA type="linear" slope="0.32" />
                </feComponentTransfer>
                <feMerge>
                  <feMergeNode in="skGhostFade" />
                  <feMergeNode in="skBorder" />
                  <feMergeNode in="skWobble" />
                </feMerge>
              </filter>
              <pattern
                id={`${uid}-sketchHatch`}
                width="12"
                height="12"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(36)"
              >
                <line x1="0" y1="0" x2="0" y2="12" stroke="#1E1B24" strokeWidth="2.2" opacity="0.38" />
                <line x1="6" y1="0" x2="6" y2="12" stroke="#4A4554" strokeWidth="1.2" opacity="0.22" />
              </pattern>
            </>
          )}
        </defs>

        {/* LAYER 1: FLOATING 3D-TILTED GOLDEN BASE RING (WITH VELOUR PLUSH SHEEN!) */}
        <g transform={`rotate(${pose.ringTiltDeg.toFixed(1)} ${ringCx.toFixed(1)} ${ringCy.toFixed(1)})`}>
          {/* Warm golden bounce aura */}
          <ellipse
            cx={ringCx.toFixed(1)}
            cy={(ringCy + 3).toFixed(1)}
            rx={(ringRx * 1.14).toFixed(1)}
            ry={(ringRy * 1.15).toFixed(1)}
            fill={pal.goldMid}
            opacity="0.16"
          />
          {/* Lower 3D torus underside thickness */}
          <ellipse
            cx={ringCx.toFixed(1)}
            cy={(ringCy + 3.2).toFixed(1)}
            rx={ringRx.toFixed(1)}
            ry={ringRy.toFixed(1)}
            fill="none"
            stroke={pal.goldDeep}
            strokeWidth={isFluffy ? "9.2" : "7.6"}
            opacity="0.88"
          />
          {/* Primary sculpted 3D golden torus */}
          <ellipse
            cx={ringCx.toFixed(1)}
            cy={ringCy.toFixed(1)}
            rx={ringRx.toFixed(1)}
            ry={ringRy.toFixed(1)}
            fill="none"
            stroke={`url(#${uid}-gold)`}
            strokeWidth={isFluffy ? "8.6" : "7.4"}
          />
          {/* Animated orbital highlight spark sliding around the spinning ring */}
          <circle
            cx={(ringCx + Math.cos(pose.ringSpinRad) * ringRx).toFixed(1)}
            cy={(ringCy + Math.sin(pose.ringSpinRad) * ringRy).toFixed(1)}
            r="3.2"
            fill="#FFFDF2"
            opacity="0.88"
          />
        </g>

        {/* LAYER 2: FAR EAR + FAR EARCUP (BEHIND CAPSULE AT 3/4 & SIDE ANGLES!) */}
        {renderCatEar(farEar.ear, farEar.side, "far")}
        {renderEarcup(farCup.cup, farCup.side, "far")}

        {/* LAYER 3: NAVY HEADBAND ARCH + U-YOKE MOUNT */}
        <g>
          {/* Headband arch connecting projected earcups */}
          <path
            d={`M ${hbLeftX.toFixed(1)} ${(142 + pose.headbandLagY).toFixed(1)} C ${(hbLeftX - 4).toFixed(1)} ${(hbTopY + 18).toFixed(1)}, ${(158 - (hbRightX - hbLeftX) * 0.34).toFixed(1)} ${hbTopY.toFixed(1)}, 158 ${hbTopY.toFixed(1)} C ${(158 + (hbRightX - hbLeftX) * 0.34).toFixed(1)} ${hbTopY.toFixed(1)}, ${(hbRightX + 4).toFixed(1)} ${(hbTopY + 18).toFixed(1)}, ${hbRightX.toFixed(1)} ${(142 + pose.headbandLagY).toFixed(1)}`}
            fill="none"
            stroke={`url(#${uid}-navy)`}
            strokeWidth={isFluffy ? "20.5" : "18.5"}
            strokeLinecap="round"
          />
          <path
            d={`M ${(158 - (hbRightX - hbLeftX) * 0.36).toFixed(1)} ${(hbTopY + 14).toFixed(1)} C ${(158 - (hbRightX - hbLeftX) * 0.16).toFixed(1)} ${(hbTopY + 2).toFixed(1)}, ${(158 + (hbRightX - hbLeftX) * 0.16).toFixed(1)} ${(hbTopY + 2).toFixed(1)}, ${(158 + (hbRightX - hbLeftX) * 0.36).toFixed(1)} ${(hbTopY + 14).toFixed(1)}`}
            fill="none"
            stroke={pal.cobaltTop}
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0.58"
          />

          {/* Metallic / Wrapped-Cord U-Yoke */}
          <path
            d={`M ${(74 + Math.abs(proj.sinYaw) * 18).toFixed(1)} 164 L ${(74 + Math.abs(proj.sinYaw) * 18).toFixed(1)} 206 C ${(74 + Math.abs(proj.sinYaw) * 18).toFixed(1)} 245, 112 258, 158 258 C 204 258, ${(242 - Math.abs(proj.sinYaw) * 18).toFixed(1)} 245, ${(242 - Math.abs(proj.sinYaw) * 18).toFixed(1)} 206 L ${(242 - Math.abs(proj.sinYaw) * 18).toFixed(1)} 164`}
            fill="none"
            stroke="#2B3646"
            strokeWidth="13.2"
            strokeLinecap="round"
          />
          <path
            d={`M ${(74 + Math.abs(proj.sinYaw) * 18).toFixed(1)} 164 L ${(74 + Math.abs(proj.sinYaw) * 18).toFixed(1)} 206 C ${(74 + Math.abs(proj.sinYaw) * 18).toFixed(1)} 245, 112 258, 158 258 C 204 258, ${(242 - Math.abs(proj.sinYaw) * 18).toFixed(1)} 245, ${(242 - Math.abs(proj.sinYaw) * 18).toFixed(1)} 206 L ${(242 - Math.abs(proj.sinYaw) * 18).toFixed(1)} 164`}
            fill="none"
            stroke={`url(#${uid}-yoke)`}
            strokeWidth="9.8"
            strokeLinecap="round"
          />
          {/* Pedestal Stem */}
          <rect
            x="146"
            y="254"
            width="24"
            height="16"
            rx="6.5"
            fill={`url(#${uid}-yoke)`}
            stroke="#3B495C"
            strokeWidth="1.5"
          />
        </g>

        {/* LAYER 4: SCULPTED FLUFFY PLUSH MICROPHONE CAPSULE BODY */}
        <g>
          {/* Soft Continuous Plush Fleece Perimeter hugging capsule silhouette */}
          {isFluffy && (
            <g opacity="0.9">
              {CAPSULE_FUR_TUFTS.map((tf, idx) => (
                <circle
                  key={idx}
                  cx={158 + (tf.x - 158) * 0.965}
                  cy={151 + (tf.y - 151) * 0.97}
                  r={tf.r * 0.58}
                  fill={`url(#${uid}-shell)`}
                />
              ))}
            </g>
          )}

          {/* Main Capsule Shell */}
          <rect
            x="84"
            y="62"
            width="148"
            height="178"
            rx={isPixel ? 18 : 63}
            fill={`url(#${uid}-shell)`}
            stroke={isSketch ? "#1E293B" : isFluffy ? pal.shellTop : pal.shellTop}
            strokeWidth={isSketch ? "3.2" : isFluffy ? "2.4" : "2.0"}
            strokeOpacity={isSketch ? "0.9" : isFluffy ? "0.42" : "0.75"}
          />
          <rect
            x="84"
            y="62"
            width="148"
            height="178"
            rx={isPixel ? 18 : 63}
            fill={`url(#${uid}-sheen)`}
          />
          <rect
            x="84"
            y="62"
            width="148"
            height="178"
            rx={isPixel ? 18 : 63}
            fill={`url(#${uid}-coolWrap)`}
          />

          {/* Subtle Tactile Crochet Knit Arcs on Fluffy Finish */}
          {isFluffy && (
            <g
              clipPath={`url(#${uid}-capsuleClip)`}
              fill="none"
              stroke={pal.shellDeep}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.16"
            >
              {[86, 106, 126, 146, 166, 198, 218].map((ky, row) => (
                <path
                  key={row}
                  d={`M 82 ${ky} Q 120 ${ky + 4} 158 ${ky + 2} Q 196 ${ky + 4} 234 ${ky}`}
                  strokeDasharray="6 7"
                />
              ))}
            </g>
          )}

          {/* ALL SURFACE FEATURES CLIPPED TO CAPSULE SILHOUETTE FOR TRUE 3D CYLINDER WRAP! */}
          <g clipPath={`url(#${uid}-capsuleClip)`}>
            {/* REAR ACOUSTIC SHELL & BACK GRILLE (visible when Kuro turns > 75° or barrel-rolls!) */}
            {proj.backShellVisible && proj.backGrilleScaleX > 0.05 && (
              <g
                transform={`translate(${(158 + proj.backGrilleShiftX).toFixed(1)} ${(151 - proj.visorShiftY * 0.45).toFixed(1)}) scale(${proj.backGrilleScaleX.toFixed(3)} 1) translate(-158 -151)`}
              >
                {/* Center plush knit seam down back of capsule */}
                <line
                  x1="158"
                  y1="66"
                  x2="158"
                  y2="236"
                  stroke={pal.shellDeep}
                  strokeWidth="2.4"
                  strokeDasharray="5 5"
                  opacity="0.34"
                />
                {/* Sculpted Rear Acoustic Vent Array (5 horizontal navy louvers) */}
                {[98, 113, 128, 143, 158].map((gy, idx) => {
                  const gw = idx === 2 ? 78 : idx === 1 || idx === 3 ? 70 : 54;
                  return (
                    <g key={gy}>
                      <rect
                        x={(158 - gw * 0.5).toFixed(1)}
                        y={gy}
                        width={gw}
                        height="6.2"
                        rx="3.1"
                        fill="#17243A"
                      />
                      <rect
                        x={(158 - gw * 0.5 + 4).toFixed(1)}
                        y={gy + 4.2}
                        width={gw - 8}
                        height="1.4"
                        rx="0.7"
                        fill={pal.shellTop}
                        opacity="0.32"
                      />
                    </g>
                  );
                })}
                {/* Rear Brand Patch Badge on Lower Back */}
                <rect
                  x="133"
                  y="196"
                  width="50"
                  height="18"
                  rx="9"
                  fill={pal.navyMid}
                  stroke={pal.goldMid}
                  strokeWidth="1.6"
                />
                <circle cx="148" cy="205" r="3.4" fill={pal.cyanMain} />
                <circle cx="158" cy="205" r="3.4" fill={pal.goldMid} />
                <circle cx="168" cy="205" r="3.4" fill={pal.coralMid} />
              </g>
            )}

            {/* FRONT SURFACE DETAILS (3 Top Vents, 4+4 Side Vents, Seam, EQ Strip, Coral Buttons, Visor!) */}
            {proj.frontFaceVisible && proj.visorScaleX > 0.05 && (
              <g
                transform={`translate(${(158 + proj.visorShiftX).toFixed(1)} ${(151 + proj.visorShiftY).toFixed(1)}) scale(${proj.visorScaleX.toFixed(3)} 1) translate(-158 -151)`}
              >
                {/* 3 Top Grille Vents */}
                {[
                  { x: 138, y: 71, h: 17, rot: -10 },
                  { x: 155, y: 69, h: 19, rot: 0 },
                  { x: 172, y: 71, h: 17, rot: 10 },
                ].map((v, i) => (
                  <g
                    key={`tv-${i}`}
                    transform={`rotate(${v.rot} ${v.x + 3.2} ${v.y + v.h * 0.5})`}
                  >
                    <rect x={v.x} y={v.y} width="6.4" height={v.h} rx="3.2" fill="#142138" />
                  </g>
                ))}

                {/* 4 Left + 4 Right Side Grille Vents */}
                {[108, 121, 134, 147].map((vy, idx) => (
                  <React.Fragment key={`sv-${idx}`}>
                    <rect x="88" y={vy} width="16" height="5.2" rx="2.6" fill="#17243A" />
                    <rect x="212" y={vy} width="16" height="5.2" rx="2.6" fill="#17243A" />
                  </React.Fragment>
                ))}

                {/* Mid Capsule Seam */}
                <line
                  x1="84"
                  y1="184"
                  x2="232"
                  y2="184"
                  stroke="#1B2840"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />

                {/* Recessed Cyan EQ Bar Strip */}
                <rect
                  x="130"
                  y="197"
                  width="56"
                  height="19"
                  rx="9.5"
                  fill="#0C1424"
                  stroke="#465872"
                  strokeWidth="1.4"
                />
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const wave =
                    0.35 +
                    0.65 * Math.abs(Math.sin(t * (4.4 + pose.eqEnergy * 2.5) + idx * 0.88));
                  const bh = Math.min(14, 3.2 + wave * 9.5 * pose.eqEnergy);
                  return (
                    <rect
                      key={idx}
                      x={140 + idx * 6.5}
                      y={(206.5 - bh * 0.5).toFixed(1)}
                      width="3.2"
                      height={bh.toFixed(1)}
                      rx="1.6"
                      fill={pal.cyanMain}
                    />
                  );
                })}

                {/* Twin Coral Lower Accent Buttons */}
                {[113, 203].map((bx) => (
                  <g key={`cb-${bx}`}>
                    <circle cx={bx} cy="206.5" r="7.2" fill="#465973" />
                    <circle cx={bx} cy="206.5" r="5.4" fill={`url(#${uid}-coralBtn)`} />
                    <circle cx={bx - 1.5} cy="204.8" r="1.4" fill="#FFD3C6" opacity="0.88" />
                  </g>
                ))}

                {/* RECESSED DARK OLED / EMBROIDERED FACE VISOR */}
                <rect
                  x="104"
                  y="95"
                  width="108"
                  height="80"
                  rx={isPixel ? 10 : 25}
                  fill="#090F1D"
                  opacity="0.34"
                />
                <rect
                  x="106"
                  y="97"
                  width="104"
                  height="76"
                  rx={isPixel ? 10 : 24}
                  fill={`url(#${uid}-visor)`}
                  stroke={pal.shellMid}
                  strokeWidth="3.2"
                />
                {/* Subtle Glass Specular Reflection Sweep */}
                <path
                  d="M 116 111 C 124 102, 148 100, 182 103"
                  fill="none"
                  stroke="#7AD9F5"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.24"
                />

                {/* Eye Halos + 12 Expressive Eyes */}
                <circle cx="136" cy="126.5" r="21" fill={`url(#${uid}-eyeGlow)`} />
                <circle cx="180" cy="126.5" r="21" fill={`url(#${uid}-eyeGlow)`} />
                {renderEye(136, -1)}
                {renderEye(180, 1)}

                {/* Warm Glowing Rosy Visor Blush Cheeks */}
                {pose.blushOpacity > 0.05 && (
                  <g opacity={(pose.blushOpacity * 0.58).toFixed(2)}>
                    <ellipse cx="122" cy="143" rx="8.5" ry="4.5" fill={pal.blush} />
                    <ellipse cx="194" cy="143" rx="8.5" ry="4.5" fill={pal.blush} />
                  </g>
                )}

                {/* Animated Wavy / Expressive Mouth */}
                {pose.mouthStyle === "open_o" ? (
                  <g>
                    <ellipse
                      cx="158"
                      cy="153"
                      rx="9.5"
                      ry="10.5"
                      fill="none"
                      stroke={pal.cyanMain}
                      strokeWidth="6.5"
                      opacity="0.22"
                    />
                    <ellipse
                      cx="158"
                      cy="153"
                      rx="8.2"
                      ry="9.2"
                      fill="#12304C"
                      stroke={pal.cyanMain}
                      strokeWidth="3.4"
                    />
                  </g>
                ) : (
                  <g>
                    <path
                      d={mouthPath}
                      fill="none"
                      stroke={pal.cyanMain}
                      strokeWidth="7.4"
                      strokeLinecap="round"
                      opacity="0.22"
                    />
                    <path
                      d={mouthPath}
                      fill="none"
                      stroke={pal.cyanMain}
                      strokeWidth="3.6"
                      strokeLinecap="round"
                    />
                  </g>
                )}
              </g>
            )}

            {/* Rough hand-drawn graphite cross-hatching & loose construction arcs on Sketchbook Kuro */}
            {isSketch && (
              <g pointerEvents="none">
                <path
                  d="M 186 64 L 234 64 L 234 242 L 154 242 Q 194 180 186 64 Z"
                  fill={`url(#${uid}-sketchHatch)`}
                  opacity="0.72"
                />
                <rect
                  x="86"
                  y="64"
                  width="144"
                  height="174"
                  rx="62"
                  fill="none"
                  stroke="#1E1B24"
                  strokeWidth="4.2"
                  strokeDasharray="36 7 22 5"
                  opacity="0.78"
                />
                <path
                  d="M 96 202 L 122 228 M 106 218 L 136 236 M 196 196 L 222 218"
                  stroke="#1E1B24"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  opacity="0.48"
                />
              </g>
            )}
          </g>
        </g>

        {/* LAYER 5: NEAR CAT EAR & NEAR STUDIO EARCUP (IN FRONT OF CAPSULE!) */}
        {renderCatEar(nearEar.ear, nearEar.side, "near")}
        {renderEarcup(nearCup.cup, nearCup.side, "near")}

        {/* LAYER 6: CELEBRATORY ORBITING SPARKLES & FLOATING MUSICAL NOTES (NO CLUNKY STICK ARM!) */}
        {showAuraSparks && pose.auraEnergy > 0.58 && (
          <g pointerEvents="none" opacity={Math.min(1, (pose.auraEnergy - 0.5) * 2).toFixed(2)}>
            {[0, 1, 2, 3].map((idx) => {
              const ang = t * 2.6 + (idx * Math.PI) / 2;
              const ox = 158 + Math.cos(ang) * 144;
              const oy = 148 + Math.sin(ang) * 112;
              const r = idx % 2 === 0 ? 7.5 : 5.2;
              return (
                <path
                  key={idx}
                  d={`M ${ox.toFixed(1)} ${(oy - r).toFixed(1)} Q ${(ox + r * 0.25).toFixed(1)} ${(oy - r * 0.25).toFixed(1)} ${(ox + r).toFixed(1)} ${oy.toFixed(1)} Q ${(ox + r * 0.25).toFixed(1)} ${(oy + r * 0.25).toFixed(1)} ${ox.toFixed(1)} ${(oy + r).toFixed(1)} Q ${(ox - r * 0.25).toFixed(1)} ${(oy + r * 0.25).toFixed(1)} ${(ox - r).toFixed(1)} ${oy.toFixed(1)} Q ${(ox - r * 0.25).toFixed(1)} ${(oy - r * 0.25).toFixed(1)} ${ox.toFixed(1)} ${(oy - r).toFixed(1)} Z`}
                  fill={idx % 2 === 0 ? pal.goldLight : pal.cyanMain}
                />
              );
            })}
            {pose.musicNoteEnergy > 0.55 && renderStyle !== "noir" && (
              <g>
                <text
                  x={(278 + Math.sin(t * 4.5) * 8).toFixed(1)}
                  y={(66 - Math.abs(Math.sin(t * 3.8)) * 16).toFixed(1)}
                  fill={pal.goldLight}
                  fontSize="28"
                  fontWeight="800"
                  opacity={(pose.musicNoteEnergy * 0.88).toFixed(2)}
                >
                  ♪
                </text>
                <text
                  x={(32 - Math.cos(t * 3.8) * 8).toFixed(1)}
                  y={(82 - Math.abs(Math.cos(t * 3.2)) * 14).toFixed(1)}
                  fill={pal.cyanMain}
                  fontSize="24"
                  fontWeight="800"
                  opacity={(pose.musicNoteEnergy * 0.78).toFixed(2)}
                >
                  ♫
                </text>
              </g>
            )}
          </g>
        )}
      </g>
    </g>
  );
};
