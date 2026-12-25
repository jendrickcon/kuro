"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { SharedMascotState } from "@/lib/experience/kuro-mascot-identity";
import type {
  KuroEyeExpression,
  KuroFinishMode,
  KuroMascotState,
} from "@/lib/experience/mascot-3d/types";

export interface KuroMascotSvgProps {
  state?: KuroMascotState | SharedMascotState;
  finishMode?: KuroFinishMode;
  variant?: "full" | "missing-silhouette";
  eyeExpressionOverride?: KuroEyeExpression;
  reducedMotion?: boolean;
  /** Enable subtle 2.5D cursor/hover depth parallax across Kuro's layers */
  enableParallax?: boolean;
  /** Enable cute elastic squish/bounce feedback on hover/click */
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
  testId?: string;
}

function normalizeSvgState(state: KuroMascotState | SharedMascotState): KuroMascotState {
  if (state === "greeting") return "idle";
  if (state === "error") return "recovery";
  return state;
}

const EYE_Y = 131.5;

/**
 * Reusable sculpted 2.5D animated inline SVG Kuro mascot scaling sharply from 56px to 340px+.
 * Features:
 * - Chibi rounded plush proportions, cozy oatmeal-cream shading, warm rosy cheek blushes inside recessed visor
 * - Separate SVG positioning `<g transform="translate(...)">` from inner CSS blink `<g className="kuro-25d-blink">`
 *   so CSS transform animations NEVER override SVG eye translation
 * - Exact geometry: 4 left, 4 right, 3 top curved dark-navy grille vents, soft cat ears, coral lower buttons, cyan EQ strip
 * - Zero-React-re-render 2.5D cursor parallax via CSS custom properties (`--kuro-px`, `--kuro-py`)
 */
export const KuroMascotSvg: React.FC<KuroMascotSvgProps> = ({
  state = "idle",
  finishMode = "plush",
  variant = "full",
  eyeExpressionOverride = "normal",
  reducedMotion = false,
  enableParallax = true,
  interactive = true,
  onClick,
  className = "w-full h-full",
  ariaLabel = "Kuro studio companion",
  testId = "kuro-mascot-25d-svg",
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const squishTimerRef = useRef<number | null>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [squishActive, setSquishActive] = useState(false);

  // Direct-DOM CSS custom property cursor parallax (0 React commits per pointermove frame).
  useEffect(() => {
    const el = wrapperRef.current;
    if (!enableParallax || reducedMotion || typeof window === "undefined") {
      if (el) {
        el.style.setProperty("--kuro-px", "0");
        el.style.setProperty("--kuro-py", "0");
      }
      return;
    }

    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) {
      if (el) {
        el.style.setProperty("--kuro-px", "0");
        el.style.setProperty("--kuro-py", "0");
      }
      return;
    }

    let rafId = 0;
    let pendingX = 0;
    let pendingY = 0;

    const flush = () => {
      rafId = 0;
      const node = wrapperRef.current;
      if (!node) return;
      node.style.setProperty("--kuro-px", pendingX.toFixed(3));
      node.style.setProperty("--kuro-py", pendingY.toFixed(3));
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (document.hidden) return;
      const node = wrapperRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      pendingX = Math.max(-1, Math.min(1, (e.clientX - cx) / 280));
      pendingY = Math.max(-1, Math.min(1, (e.clientY - cy) / 260));
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const resetParallax = () => {
      pendingX = 0;
      pendingY = 0;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      const node = wrapperRef.current;
      if (!node) return;
      node.style.setProperty("--kuro-px", "0");
      node.style.setProperty("--kuro-py", "0");
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", resetParallax);
    window.addEventListener("blur", resetParallax);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", resetParallax);
      window.removeEventListener("blur", resetParallax);
    };
  }, [enableParallax, reducedMotion]);

  useEffect(() => {
    return () => {
      if (squishTimerRef.current !== null) {
        window.clearTimeout(squishTimerRef.current);
      }
    };
  }, []);

  const triggerElasticSquish = () => {
    if (reducedMotion || !interactive) return;
    setSquishActive(true);
    if (squishTimerRef.current !== null) {
      window.clearTimeout(squishTimerRef.current);
    }
    squishTimerRef.current = window.setTimeout(() => {
      setSquishActive(false);
    }, 220);
  };

  const handleClick = () => {
    triggerElasticSquish();
    onClick?.();
  };

  const normalizedState = normalizeSvgState(state);
  const isPlush = finishMode === "plush";
  const effectiveEyes: KuroEyeExpression =
    eyeExpressionOverride !== "normal"
      ? eyeExpressionOverride
      : normalizedState === "ready"
        ? "starry"
        : "normal";

  const ringLayerStyle: React.CSSProperties | undefined = reducedMotion
    ? undefined
    : {
        transform:
          "translate(calc(var(--kuro-px, 0) * 1.8px), calc(var(--kuro-py, 0) * 1.1px))",
      };
  const rearLayerStyle: React.CSSProperties | undefined = reducedMotion
    ? undefined
    : {
        transform:
          "translate(calc(var(--kuro-px, 0) * -4.2px), calc(var(--kuro-py, 0) * -3px))",
      };
  const bodyLayerStyle: React.CSSProperties | undefined = reducedMotion
    ? undefined
    : {
        transform:
          "translate(calc(var(--kuro-px, 0) * 2.6px), calc(var(--kuro-py, 0) * 2px))",
      };
  const faceLayerStyle: React.CSSProperties | undefined = reducedMotion
    ? undefined
    : {
        transform:
          "translate(calc(var(--kuro-px, 0) * 7.2px), calc(var(--kuro-py, 0) * 5px))",
      };
  const cupLayerStyle: React.CSSProperties | undefined = reducedMotion
    ? undefined
    : {
        transform:
          "translate(calc(var(--kuro-px, 0) * 4.8px), calc(var(--kuro-py, 0) * 3.2px))",
      };

  const smilePath =
    normalizedState === "recovery"
      ? "M 122 157 Q 140 159 158 157 Q 176 155 194 157"
      : normalizedState === "ready"
        ? "M 116 151 Q 129 167 142 158 Q 158 171 174 158 Q 187 167 200 151"
        : normalizedState === "preparing"
          ? "M 120 156 Q 133 149 146 160 Q 158 166 170 160 Q 183 149 196 156"
          : "M 119 153 Q 132 164 145 157 Q 158 167 171 157 Q 184 164 197 153";

  const haloOpacity =
    normalizedState === "ready" ? 1 : normalizedState === "recovery" ? 0.68 : 0.94;

  const renderEye = (cx: number, side: -1 | 1) => {
    if (effectiveEyes === "squint") {
      const d =
        side === -1
          ? `M ${cx - 9} ${EYE_Y - 8.5} L ${cx + 8} ${EYE_Y} L ${cx - 9} ${EYE_Y + 8.5}`
          : `M ${cx + 9} ${EYE_Y - 8.5} L ${cx - 8} ${EYE_Y} L ${cx + 9} ${EYE_Y + 8.5}`;
      return (
        <path
          d={d}
          fill="none"
          stroke="#4BF2FF"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    if (effectiveEyes === "dizzy") {
      return (
        <g transform={`translate(${cx} ${EYE_Y})`}>
          <circle
            cx="0"
            cy="0"
            r="10.8"
            fill="none"
            stroke="#4BF2FF"
            strokeWidth="2.6"
            strokeDasharray="17 5"
          />
          <circle
            cx="0"
            cy="0"
            r="5"
            fill="none"
            stroke="#4BF2FF"
            strokeWidth="2.5"
          />
        </g>
      );
    }

    if (effectiveEyes === "starry") {
      return (
        <g transform={`translate(${cx} ${EYE_Y})`}>
          <path
            d="M 0 -14 C 1.8 -4.4 4.4 -1.8 14 0 C 4.4 1.8 1.8 4.4 0 14 C -1.8 4.4 -4.4 1.8 -14 0 C -4.4 -1.8 -1.8 -4.4 0 -14 Z"
            fill="#56F3FF"
          />
          <circle cx="0" cy="0" r="3.6" fill="#F4FEFF" />
        </g>
      );
    }

    if (effectiveEyes === "happy") {
      return (
        <path
          d={`M ${cx - 11} ${EYE_Y + 3.5} Q ${cx} ${EYE_Y - 13} ${cx + 11} ${EYE_Y + 3.5}`}
          fill="none"
          stroke="#56F3FF"
          strokeWidth="4.8"
          strokeLinecap="round"
        />
      );
    }

    if (effectiveEyes === "sleepy") {
      return (
        <path
          d={`M ${cx - 10.5} ${EYE_Y + 1.5} Q ${cx} ${EYE_Y + 6} ${cx + 10.5} ${EYE_Y + 1.5}`}
          fill="none"
          stroke="#4BF2FF"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
      );
    }

    // Separate SVG position <g> from inner animated blink <g> so CSS transform NEVER overrides translate!
    return (
      <g transform={`translate(${cx} ${EYE_Y})`} data-kuro-svg-eye={side === -1 ? "left" : "right"}>
        <g className={reducedMotion ? undefined : "kuro-25d-blink"}>
          <ellipse
            cx="0"
            cy="0"
            rx="10.5"
            ry="13"
            fill={`url(#${uid}-eyeFill)`}
            stroke="#24B7DF"
            strokeWidth="1.5"
          />
          <ellipse cx="0" cy="-2" rx="7.6" ry="8.5" fill="#7BF6FF" opacity="0.28" />
          <circle cx="3.8" cy="-4.8" r="3.4" fill="#FFFFFF" />
          <circle cx="-3.6" cy="4.4" r="1.55" fill="#C6FBFF" opacity="0.9" />
        </g>
      </g>
    );
  };

  const squishStyle: React.CSSProperties = {
    transform: squishActive
      ? "scale(1.09, 0.90)"
      : interactive && isHovered && !reducedMotion
        ? "scale(1.045, 0.97) translateY(-1.5px)"
        : "scale(1, 1)",
    transition: "transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)",
  };

  return (
    <div
      ref={wrapperRef}
      data-testid={testId}
      data-mascot-state={normalizedState}
      data-finish-mode={finishMode}
      data-mascot-variant={variant}
      onMouseEnter={() => interactive && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={interactive || onClick ? handleClick : undefined}
      className={`relative overflow-visible select-none ${
        onClick ? "cursor-pointer" : ""
      } ${className}`}
      style={squishStyle}
    >
      {variant === "missing-silhouette" ? (
        <svg
          viewBox="-16 -18 348 352"
          overflow="visible"
          role="img"
          aria-label={ariaLabel}
          data-kuro-missing-silhouette="true"
          className="w-full h-full block overflow-visible"
        >
          {/* Floating base ring silhouette */}
          <g style={ringLayerStyle}>
            <g className={reducedMotion ? undefined : "kuro-25d-ring-float"}>
              <ellipse
                cx="158"
                cy="279"
                rx="63"
                ry="15.5"
                fill="rgba(168, 162, 158, 0.14)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
              />
            </g>
          </g>

          {/* Dashed translucent grey Kuro silhouette + bold friendly "?" */}
          <g className={reducedMotion ? undefined : "kuro-25d-float"}>
            <g style={rearLayerStyle}>
              {/* Cat ears */}
              <path
                d="M 86 59 Q 72 20 100 15 Q 119 24 128 49 Z"
                fill="rgba(168, 162, 158, 0.22)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
                strokeLinejoin="round"
              />
              <path
                d="M 230 59 Q 244 20 216 15 Q 197 24 188 49 Z"
                fill="rgba(168, 162, 158, 0.22)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
                strokeLinejoin="round"
              />
              {/* Headband arch */}
              <path
                d="M 55 154 C 52 60, 100 34, 158 34 C 216 34, 264 60, 261 154"
                fill="none"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
              {/* U-yoke */}
              <path
                d="M 69 166 L 69 206 C 69 245, 110 258, 158 258 C 206 258, 247 245, 247 206 L 247 166"
                fill="none"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
            </g>

            {/* Body silhouette */}
            <g style={bodyLayerStyle}>
              <rect
                x="78"
                y="64"
                width="160"
                height="174"
                rx="70"
                fill="rgba(168, 162, 158, 0.22)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
              />
            </g>

            {/* Side earcups silhouette */}
            <g style={cupLayerStyle}>
              <rect
                x="38"
                y="107"
                width="30"
                height="66"
                rx="15"
                fill="rgba(168, 162, 158, 0.22)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
              />
              <rect
                x="248"
                y="107"
                width="30"
                height="66"
                rx="15"
                fill="rgba(168, 162, 158, 0.22)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
              />
            </g>

            {/* Face visor + bold "?" */}
            <g style={faceLayerStyle}>
              <rect
                x="100"
                y="100"
                width="116"
                height="76"
                rx="27"
                fill="rgba(120, 113, 108, 0.16)"
                stroke="rgba(214, 211, 209, 0.58)"
                strokeWidth="2.5"
                strokeDasharray="7 6"
              />
              <text
                x="158"
                y="153"
                textAnchor="middle"
                fill="rgba(231, 229, 228, 0.86)"
                fontSize="58"
                fontWeight="800"
                fontFamily="system-ui, -apple-system, sans-serif"
              >
                ?
              </text>
            </g>
          </g>
        </svg>
      ) : (
      <svg
        viewBox="-16 -18 348 352"
        overflow="visible"
        role="img"
        aria-label={ariaLabel}
        className="w-full h-full block overflow-visible"
      >
        <defs>
          {/* Warm Studio Back Keylight Aura */}
          <radialGradient id={`${uid}-backGlow`} cx="50%" cy="46%" r="52%">
            <stop offset="0%" stopColor="#F8C868" stopOpacity="0.24" />
            <stop offset="52%" stopColor="#D94B2B" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#141210" stopOpacity="0" />
          </radialGradient>

          {/* 2.5D Sculpted Chibi Capsule Shell: Cozy Oatmeal-Cream Plush vs Satin Studio */}
          <linearGradient id={`${uid}-shellMain`} x1="16%" y1="6%" x2="86%" y2="94%">
            <stop offset="0%" stopColor={isPlush ? "#FFFBF2" : "#F5FAFE"} />
            <stop offset="34%" stopColor={isPlush ? "#F7EBDA" : "#DAE6F4"} />
            <stop offset="72%" stopColor={isPlush ? "#DFCCB0" : "#A4BAD2"} />
            <stop offset="100%" stopColor={isPlush ? "#B49C7E" : "#6D849E"} />
          </linearGradient>

          {/* Cool Underside-Wrap Bounce Light across Bottom Rim */}
          <radialGradient id={`${uid}-coolWrap`} cx="50%" cy="94%" r="56%">
            <stop offset="0%" stopColor="#6CE2FA" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#3B6BE8" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
          </radialGradient>

          {/* Soft Warm Top-Left Specular Sheen on Capsule */}
          <radialGradient id={`${uid}-keySheen`} cx="30%" cy="18%" r="48%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isPlush ? "0.46" : "0.58"} />
            <stop offset="60%" stopColor="#FFF7E8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFF7E8" stopOpacity="0" />
          </radialGradient>

          {/* Soft Ambient Occlusion Shadow Beneath Navy Headband */}
          <linearGradient id={`${uid}-topAo`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#101A30" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#101A30" stopOpacity="0" />
          </linearGradient>

          {/* Sculpted Navy Cat-Ear Headband */}
          <linearGradient id={`${uid}-navyBand`} x1="12%" y1="4%" x2="88%" y2="96%">
            <stop offset="0%" stopColor="#315296" />
            <stop offset="44%" stopColor="#1D3366" />
            <stop offset="100%" stopColor="#0F1B3A" />
          </linearGradient>

          {/* Pillowy Cobalt Earcups with Bright Studio Rim Highlight */}
          <linearGradient id={`${uid}-cobaltCup`} x1="14%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#6398FF" />
            <stop offset="38%" stopColor="#2B62EE" />
            <stop offset="82%" stopColor="#1B3FB4" />
            <stop offset="100%" stopColor="#102775" />
          </linearGradient>

          {/* Soft Cream Inner Earcup Cushion */}
          <linearGradient id={`${uid}-creamPad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFBF0" />
            <stop offset="58%" stopColor="#ECE0CA" />
            <stop offset="100%" stopColor="#C8B496" />
          </linearGradient>

          {/* Brushed Metallic U-Yoke */}
          <linearGradient id={`${uid}-yokeMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E7EFF8" />
            <stop offset="36%" stopColor="#B1C4D9" />
            <stop offset="70%" stopColor="#7A90A8" />
            <stop offset="100%" stopColor="#4B5D73" />
          </linearGradient>

          {/* Luminous 3D Golden Base Halo Ring (Warm Gold Without Murky Brown Rim) */}
          <linearGradient id={`${uid}-goldRing`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5B43D" />
            <stop offset="28%" stopColor="#FFF0B3" />
            <stop offset="58%" stopColor="#F8C657" />
            <stop offset="84%" stopColor="#E49A28" />
            <stop offset="100%" stopColor="#FFEA9E" />
          </linearGradient>

          <linearGradient id={`${uid}-goldHighlight`} x1="10%" y1="0%" x2="90%" y2="0%">
            <stop offset="0%" stopColor="#FFF9DB" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#FFF9DB" stopOpacity="0.16" />
          </linearGradient>

          {/* Recessed Dark Face Visor with Subtle Glass Sheen */}
          <linearGradient id={`${uid}-visorBg`} x1="18%" y1="6%" x2="82%" y2="96%">
            <stop offset="0%" stopColor="#182744" />
            <stop offset="55%" stopColor="#101B30" />
            <stop offset="100%" stopColor="#09101E" />
          </linearGradient>

          {/* Luminous Cyan Eye Core & Radial Halo */}
          <radialGradient id={`${uid}-eyeFill`} cx="36%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#D2FDFF" />
            <stop offset="44%" stopColor="#49EEFF" />
            <stop offset="100%" stopColor="#1AB6E0" />
          </radialGradient>

          <radialGradient id={`${uid}-eyeGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#46EEFF" stopOpacity="0.52" />
            <stop offset="58%" stopColor="#38E8FF" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#38E8FF" stopOpacity="0" />
          </radialGradient>

          {/* Coral Accent Buttons */}
          <radialGradient id={`${uid}-coralBtn`} cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FFA28A" />
            <stop offset="55%" stopColor="#EF6244" />
            <stop offset="100%" stopColor="#B83920" />
          </radialGradient>

          {/* Soft Drop Shadow Under Floating Golden Ring */}
          <radialGradient id={`${uid}-floorShadow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#060504" stopOpacity="0.56" />
            <stop offset="64%" stopColor="#060504" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#060504" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Warm Keylight Halo Behind Mascot */}
        <circle cx="158" cy="154" r="144" fill={`url(#${uid}-backGlow)`} />

        {/* LAYER 1: Floating Luminous Golden Base Ring (Out-of-Phase Levitation) */}
        <g style={ringLayerStyle}>
          <ellipse
            cx="158"
            cy="305"
            rx="68"
            ry="13"
            fill={`url(#${uid}-floorShadow)`}
          />
          <g className={reducedMotion ? undefined : "kuro-25d-ring-float"}>
            <ellipse
              cx="158"
              cy="282"
              rx="75"
              ry="15"
              fill="#F8C868"
              opacity={haloOpacity * 0.2}
            />
            <ellipse
              cx="158"
              cy="281.5"
              rx="63"
              ry="15.5"
              fill="none"
              stroke="#E69A28"
              strokeWidth="6.8"
              opacity={haloOpacity * 0.45}
            />
            <ellipse
              cx="158"
              cy="279"
              rx="63"
              ry="15.5"
              fill="none"
              stroke={`url(#${uid}-goldRing)`}
              strokeWidth="6.6"
              opacity={haloOpacity}
            />
            <path
              d="M 105 272.5 C 128 265, 188 265, 211 272.5"
              fill="none"
              stroke={`url(#${uid}-goldHighlight)`}
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity={haloOpacity}
            />
          </g>
        </g>

        {/* Main Floating Kuro Body Assembly (Gentle Levitation Bob) */}
        <g className={reducedMotion ? undefined : "kuro-25d-float"}>
          {/* LAYER 2: Rear Headband, Softly Rounded Cat Ears & Brushed Metallic U-Yoke */}
          <g style={rearLayerStyle}>
            <g>
              {/* Left cat ear (softer, rounder chibi tips) */}
              <path
                d="M 86 59 Q 72 20 100 15 Q 119 24 128 49 Z"
                fill={`url(#${uid}-navyBand)`}
                stroke="#4A74CE"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M 95 52 Q 88 30 102 27 Q 113 33 119 48 Z"
                fill="#111F3D"
              />
              <path
                d="M 85 45 Q 82 28 97 21"
                fill="none"
                stroke="#76A4FF"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.62"
              />

              {/* Right cat ear */}
              <path
                d="M 230 59 Q 244 20 216 15 Q 197 24 188 49 Z"
                fill={`url(#${uid}-navyBand)`}
                stroke="#4A74CE"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M 221 52 Q 228 30 214 27 Q 203 33 197 48 Z"
                fill="#111F3D"
              />
              <path
                d="M 231 45 Q 234 28 219 21"
                fill="none"
                stroke="#76A4FF"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.52"
              />
            </g>

            {/* Navy Headband Arch */}
            <path
              d="M 55 154 C 52 60, 100 34, 158 34 C 216 34, 264 60, 261 154"
              fill="none"
              stroke={`url(#${uid}-navyBand)`}
              strokeWidth="19.5"
              strokeLinecap="round"
            />
            <path
              d="M 86 53 C 118 36, 198 36, 230 53"
              fill="none"
              stroke="#5A89EC"
              strokeWidth="3.6"
              strokeLinecap="round"
              opacity="0.65"
            />

            {/* Brushed Metallic U-Yoke + Pedestal Stem */}
            <path
              d="M 69 166 L 69 206 C 69 245, 110 258, 158 258 C 206 258, 247 245, 247 206 L 247 166"
              fill="none"
              stroke="#324052"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <path
              d="M 69 166 L 69 206 C 69 245, 110 258, 158 258 C 206 258, 247 245, 247 206 L 247 166"
              fill="none"
              stroke={`url(#${uid}-yokeMetal)`}
              strokeWidth="9.8"
              strokeLinecap="round"
            />
            <path
              d="M 80 214 C 92 242, 124 252, 158 252 C 192 252, 224 242, 236 214"
              fill="none"
              stroke="#F4F8FD"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.62"
            />
            <rect
              x="146"
              y="254"
              width="24"
              height="16"
              rx="6.5"
              fill={`url(#${uid}-yokeMetal)`}
              stroke="#46566B"
              strokeWidth="1.4"
            />
            <rect
              x="151"
              y="257"
              width="14"
              height="3.2"
              rx="1.6"
              fill="#F1F7FC"
              opacity="0.68"
            />
          </g>

          {/* LAYER 3: Plump Chibi Capsule Body, Exact 3T/4L/4R Grille Vents & Lower Console */}
          <g style={bodyLayerStyle}>
            <rect
              x="78"
              y="64"
              width="160"
              height="174"
              rx="70"
              fill={`url(#${uid}-shellMain)`}
              stroke={isPlush ? "#FFF9EE" : "#EAF3FC"}
              strokeWidth="2.4"
              strokeOpacity="0.78"
            />
            <rect
              x="78"
              y="64"
              width="160"
              height="174"
              rx="70"
              fill={`url(#${uid}-keySheen)`}
            />
            <rect
              x="78"
              y="64"
              width="160"
              height="174"
              rx="70"
              fill={`url(#${uid}-coolWrap)`}
            />
            <path
              d="M 100 76 C 122 63, 194 63, 216 76 C 194 87, 122 87, 100 76 Z"
              fill={`url(#${uid}-topAo)`}
            />

            {/* Cozy subtle plush stitch accent in plush finish */}
            {isPlush ? (
              <rect
                x="84"
                y="70"
                width="148"
                height="162"
                rx="64"
                fill="none"
                stroke="#CBB697"
                strokeWidth="1.3"
                strokeDasharray="4 6"
                opacity="0.45"
              />
            ) : null}

            {/* EXACT 3 TOP CURVED DARK-NAVY GRILLE VENTS */}
            <g>
              {[
                { x: 138, y: 72, h: 16, rot: -10 },
                { x: 155, y: 70, h: 18, rot: 0 },
                { x: 172, y: 72, h: 16, rot: 10 },
              ].map((v, i) => (
                <g
                  key={`top-vent-${i}`}
                  transform={`rotate(${v.rot} ${v.x + 3.2} ${v.y + v.h * 0.5})`}
                >
                  <rect
                    x={v.x}
                    y={v.y}
                    width="6.4"
                    height={v.h}
                    rx="3.2"
                    fill="#16243D"
                  />
                  <rect
                    x={v.x + 1.2}
                    y={v.y + 1.4}
                    width="2"
                    height={v.h - 4}
                    rx="1"
                    fill="#344E78"
                    opacity="0.55"
                  />
                </g>
              ))}
            </g>

            {/* EXACT 4 LEFT + 4 RIGHT CURVED DARK-NAVY GRILLE VENTS */}
            <g>
              {[
                { y: 112, w: 14.5, xL: 84, xR: 217.5, rot: -7 },
                { y: 125, w: 15.5, xL: 82.5, xR: 218, rot: -2 },
                { y: 138, w: 15.5, xL: 82.5, xR: 218, rot: 2 },
                { y: 151, w: 14, xL: 84.5, xR: 217.5, rot: 7 },
              ].map((row, idx) => (
                <React.Fragment key={`side-vent-${idx}`}>
                  <g transform={`rotate(${row.rot} ${row.xL + row.w * 0.5} ${row.y + 2.5})`}>
                    <rect
                      x={row.xL}
                      y={row.y}
                      width={row.w}
                      height="5"
                      rx="2.5"
                      fill="#18263E"
                    />
                    <rect
                      x={row.xL + 2}
                      y={row.y + 3.4}
                      width={row.w - 4}
                      height="1.1"
                      rx="0.55"
                      fill="#FFF8EB"
                      opacity="0.34"
                    />
                  </g>
                  <g transform={`rotate(${-row.rot} ${row.xR + row.w * 0.5} ${row.y + 2.5})`}>
                    <rect
                      x={row.xR}
                      y={row.y}
                      width={row.w}
                      height="5"
                      rx="2.5"
                      fill="#18263E"
                    />
                    <rect
                      x={row.xR + 2}
                      y={row.y + 3.4}
                      width={row.w - 4}
                      height="1.1"
                      rx="0.55"
                      fill="#FFF8EB"
                      opacity="0.3"
                    />
                  </g>
                </React.Fragment>
              ))}
            </g>

            {/* Gentle Recessed Plush Seam Divider */}
            <line
              x1="90"
              y1="187"
              x2="226"
              y2="187"
              stroke={isPlush ? "#8C785F" : "#354966"}
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity={isPlush ? "0.45" : "0.52"}
            />
            <line
              x1="94"
              y1="189.2"
              x2="222"
              y2="189.2"
              stroke="#FFF9EE"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.55"
            />

            {/* Recessed Cyan EQ Bar Strip */}
            <rect
              x="130"
              y="198.5"
              width="56"
              height="18.5"
              rx="9.25"
              fill="#0D1628"
              stroke="#4C607C"
              strokeWidth="1.3"
            />
            <g fill="#42EEFF">
              {[
                { x: 140, y: 205, h: 5.5, delay: "0s" },
                { x: 146.5, y: 202.5, h: 10.5, delay: "0.18s" },
                { x: 153, y: 201, h: 13, delay: "0.34s" },
                { x: 159.5, y: 202.5, h: 10.5, delay: "0.52s" },
                { x: 166, y: 204, h: 7.5, delay: "0.24s" },
                { x: 172.5, y: 205.5, h: 4.5, delay: "0.42s" },
              ].map((bar, idx) => (
                <rect
                  key={`eq-${idx}`}
                  x={bar.x}
                  y={bar.y}
                  width="3.2"
                  height={bar.h}
                  rx="1.6"
                  className={reducedMotion ? undefined : "kuro-25d-eq-bar"}
                  style={
                    reducedMotion
                      ? undefined
                      : { animationDelay: bar.delay }
                  }
                />
              ))}
            </g>

            {/* Twin Coral Lower Accent Buttons with Soft Bezels */}
            {[112, 204].map((bx) => (
              <g key={`coral-btn-${bx}`}>
                <circle cx={bx} cy="207.5" r="7.2" fill="#4D617D" />
                <circle cx={bx} cy="207.5" r="5.3" fill={`url(#${uid}-coralBtn)`} />
                <circle cx={bx - 1.6} cy="205.8" r="1.4" fill="#FFD8CC" opacity="0.9" />
              </g>
            ))}
          </g>

          {/* LAYER 4: Recessed Dark Face Visor + Glossy Luminous Cyan Eyes, Rosy Cheeks & Soundwave Smile */}
          <g style={faceLayerStyle}>
            <rect
              x="98"
              y="99"
              width="120"
              height="80"
              rx="29"
              fill="#090F1D"
              opacity="0.3"
            />
            <rect
              x="100"
              y="100"
              width="116"
              height="76"
              rx="27"
              fill={`url(#${uid}-visorBg)`}
              stroke={isPlush ? "#FAF0E0" : "#DCE8F4"}
              strokeWidth="3.2"
            />
            <path
              d="M 114 114 C 122 105, 146 103, 182 105"
              fill="none"
              stroke="#8AE2FA"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.22"
            />

            {/* Soft Rosy Cheek Blush Ovals Inside Visor Corners */}
            <ellipse cx="117" cy="149.5" rx="8.5" ry="4.4" fill="#FF8DA8" opacity="0.28" />
            <ellipse cx="199" cy="149.5" rx="8.5" ry="4.4" fill="#FF8DA8" opacity="0.28" />

            {/* Eye Glow Halos Centered Exactly Behind Both Eyes */}
            <circle cx="134" cy={EYE_Y} r="23" fill={`url(#${uid}-eyeGlow)`} />
            <circle cx="182" cy={EYE_Y} r="23" fill={`url(#${uid}-eyeGlow)`} />
            {renderEye(134, -1)}
            {renderEye(182, 1)}

            <g className={reducedMotion ? undefined : "kuro-25d-smile-pulse"}>
              <path
                d={smilePath}
                fill="none"
                stroke="#38E8FF"
                strokeWidth="7.4"
                strokeLinecap="round"
                opacity="0.24"
              />
              <path
                d={smilePath}
                fill="none"
                stroke="#58F3FF"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* LAYER 5: Pillowy Cobalt & Cream Studio Earcups (Foremost Parallax Layer) */}
          <g style={cupLayerStyle}>
            <rect
              x="66"
              y="112"
              width="18"
              height="58"
              rx="9"
              fill="#11192A"
              opacity="0.26"
            />
            <rect
              x="63"
              y="111"
              width="19.5"
              height="58"
              rx="9.75"
              fill={`url(#${uid}-creamPad)`}
              stroke="#FFFBF0"
              strokeWidth="1.2"
              strokeOpacity="0.72"
            />
            <rect
              x="38"
              y="107"
              width="30"
              height="66"
              rx="15"
              fill={`url(#${uid}-cobaltCup)`}
              stroke="#689BFF"
              strokeWidth="1.5"
              strokeOpacity="0.6"
            />
            <path
              d="M 44 120 C 43 112, 50 110, 56 112"
              fill="none"
              stroke="#CEE2FF"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.74"
            />
            <line
              x1="52.5"
              y1="120"
              x2="52.5"
              y2="160"
              stroke="#4CF2FF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.92"
            />

            <rect
              x="232"
              y="112"
              width="18"
              height="58"
              rx="9"
              fill="#11192A"
              opacity="0.26"
            />
            <rect
              x="233.5"
              y="111"
              width="19.5"
              height="58"
              rx="9.75"
              fill={`url(#${uid}-creamPad)`}
              stroke="#FFFBF0"
              strokeWidth="1.2"
              strokeOpacity="0.72"
            />
            <rect
              x="248"
              y="107"
              width="30"
              height="66"
              rx="15"
              fill={`url(#${uid}-cobaltCup)`}
              stroke="#689BFF"
              strokeWidth="1.5"
              strokeOpacity="0.6"
            />
            <path
              d="M 272 120 C 273 112, 266 110, 260 112"
              fill="none"
              stroke="#CEE2FF"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.66"
            />
            <line
              x1="263.5"
              y1="120"
              x2="263.5"
              y2="160"
              stroke="#4CF2FF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.92"
            />
          </g>
        </g>
      </svg>
      )}
    </div>
  );
};
