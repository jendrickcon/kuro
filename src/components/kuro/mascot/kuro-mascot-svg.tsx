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

/**
 * Reusable sculpted 2.5D animated inline SVG Kuro mascot scaling sharply from 56px to 340px+.
 * Features:
 * - Warm key-light + cool underside-wrap lighting, AO contact shadows, glossy earcup rims, brushed U-yoke, luminous 3D golden base ring
 * - Exact geometry: 4 left, 4 right, 3 top curved dark-navy grille vents, outward-angled cat ears, coral lower buttons, cyan EQ bar strip
 * - Zero-React-re-render 2.5D cursor parallax driven directly via CSS custom properties (`--kuro-px`, `--kuro-py`)
 * - Out-of-phase golden ring levitation, periodic blinks, breathing soundwave smile, pulsing EQ bars, elastic squish/bounce, overflow="visible" zero clipping
 */
export const KuroMascotSvg: React.FC<KuroMascotSvgProps> = ({
  state = "idle",
  finishMode = "plush",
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
      ? "M 122 153 Q 140 155 158 153 Q 176 151 194 153"
      : normalizedState === "ready"
        ? "M 116 147 Q 129 164 142 154 Q 158 168 174 154 Q 187 164 200 147"
        : normalizedState === "preparing"
          ? "M 119 152 Q 132 145 145 156 Q 158 163 171 156 Q 184 145 197 152"
          : "M 118 149 Q 131 161 144 153 Q 158 164 172 153 Q 185 161 198 149";

  const haloOpacity =
    normalizedState === "ready" ? 1 : normalizedState === "recovery" ? 0.68 : 0.92;

  const renderEye = (cx: number, side: -1 | 1) => {
    if (effectiveEyes === "squint") {
      const d =
        side === -1
          ? `M ${cx - 8.5} 119 L ${cx + 7.5} 127.5 L ${cx - 8.5} 136`
          : `M ${cx + 8.5} 119 L ${cx - 7.5} 127.5 L ${cx + 8.5} 136`;
      return (
        <path
          d={d}
          fill="none"
          stroke="#46F0FF"
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    if (effectiveEyes === "dizzy") {
      return (
        <g transform={`translate(${cx} 127.5)`}>
          <circle
            cx="0"
            cy="0"
            r="10.2"
            fill="none"
            stroke="#46F0FF"
            strokeWidth="2.5"
            strokeDasharray="16 5"
          />
          <circle
            cx="0"
            cy="0"
            r="4.8"
            fill="none"
            stroke="#46F0FF"
            strokeWidth="2.4"
          />
        </g>
      );
    }

    if (effectiveEyes === "starry") {
      return (
        <g transform={`translate(${cx} 127.5)`}>
          <path
            d="M 0 -13.5 C 1.5 -4.2 4.2 -1.5 13.5 0 C 4.2 1.5 1.5 4.2 0 13.5 C -1.5 4.2 -4.2 1.5 -13.5 0 C -4.2 -1.5 -1.5 -4.2 0 -13.5 Z"
            fill="#46F0FF"
          />
          <circle cx="0" cy="0" r="3.4" fill="#F0FDFF" />
        </g>
      );
    }

    if (effectiveEyes === "happy") {
      return (
        <path
          d={`M ${cx - 10.5} 131 Q ${cx} 114.5 ${cx + 10.5} 131`}
          fill="none"
          stroke="#46F0FF"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
      );
    }

    if (effectiveEyes === "sleepy") {
      return (
        <path
          d={`M ${cx - 10} 129 Q ${cx} 133 ${cx + 10} 129`}
          fill="none"
          stroke="#46F0FF"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      );
    }

    // Standard luminous cyan eyes with crisp catchlight + periodic natural blink
    return (
      <g
        transform={`translate(${cx} 127.5)`}
        className={reducedMotion ? undefined : "kuro-25d-blink"}
      >
        <circle
          cx="0"
          cy="0"
          r="10.8"
          fill={`url(#${uid}-eyeFill)`}
          stroke="#1998BE"
          strokeWidth="1.6"
        />
        <circle cx="3.6" cy="-3.8" r="3.1" fill="#F2FDFF" />
        <circle cx="-3.8" cy="3.6" r="1.45" fill="#9AF6FF" opacity="0.82" />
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
      onMouseEnter={() => interactive && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={interactive || onClick ? handleClick : undefined}
      className={`relative overflow-visible select-none ${
        onClick ? "cursor-pointer" : ""
      } ${className}`}
      style={squishStyle}
    >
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
            <stop offset="0%" stopColor="#F5BE58" stopOpacity="0.22" />
            <stop offset="52%" stopColor="#D94B2B" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#141210" stopOpacity="0" />
          </radialGradient>

          {/* 2.5D Sculpted Capsule Shell: Warm Top-Left Key Light + Rich Shadow Core */}
          <linearGradient id={`${uid}-shellMain`} x1="16%" y1="6%" x2="86%" y2="94%">
            <stop offset="0%" stopColor={isPlush ? "#FFF9EE" : "#F3F8FD"} />
            <stop offset="32%" stopColor={isPlush ? "#F2E6D1" : "#D4E2F1"} />
            <stop offset="72%" stopColor={isPlush ? "#D2BEA0" : "#98B0CA"} />
            <stop offset="100%" stopColor={isPlush ? "#9B866B" : "#5F758E"} />
          </linearGradient>

          {/* Cool Underside-Wrap Bounce Light across Bottom Rim */}
          <radialGradient id={`${uid}-coolWrap`} cx="50%" cy="94%" r="56%">
            <stop offset="0%" stopColor="#56D8F5" stopOpacity="0.24" />
            <stop offset="55%" stopColor="#3B6BE8" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
          </radialGradient>

          {/* Warm Top-Left Specular Sheen on Capsule */}
          <radialGradient id={`${uid}-keySheen`} cx="30%" cy="18%" r="48%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.52" />
            <stop offset="60%" stopColor="#FFF6E5" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#FFF6E5" stopOpacity="0" />
          </radialGradient>

          {/* Ambient Occlusion Shadow Beneath Navy Headband */}
          <linearGradient id={`${uid}-topAo`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0D1426" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#0D1426" stopOpacity="0" />
          </linearGradient>

          {/* Sculpted Navy Cat-Ear Headband */}
          <linearGradient id={`${uid}-navyBand`} x1="12%" y1="4%" x2="88%" y2="96%">
            <stop offset="0%" stopColor="#2B4785" />
            <stop offset="42%" stopColor="#192C58" />
            <stop offset="100%" stopColor="#0C1630" />
          </linearGradient>

          {/* Glossy Cobalt Earcups with Bright Studio Rim Highlight */}
          <linearGradient id={`${uid}-cobaltCup`} x1="14%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#568DFF" />
            <stop offset="38%" stopColor="#2458E6" />
            <stop offset="82%" stopColor="#1738A6" />
            <stop offset="100%" stopColor="#0D2166" />
          </linearGradient>

          {/* Cream Inner Earcup Cushion */}
          <linearGradient id={`${uid}-creamPad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF8EA" />
            <stop offset="58%" stopColor="#E6D5B8" />
            <stop offset="100%" stopColor="#B8A282" />
          </linearGradient>

          {/* Brushed Metallic U-Yoke */}
          <linearGradient id={`${uid}-yokeMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E3ECF5" />
            <stop offset="34%" stopColor="#A6BACF" />
            <stop offset="68%" stopColor="#6F849C" />
            <stop offset="100%" stopColor="#425266" />
          </linearGradient>

          {/* Luminous 3D-Shaded Golden Base Ring */}
          <linearGradient id={`${uid}-goldRing`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D68B22" />
            <stop offset="30%" stopColor="#FFE69A" />
            <stop offset="58%" stopColor="#F5B841" />
            <stop offset="84%" stopColor="#C4781A" />
            <stop offset="100%" stopColor="#FFE294" />
          </linearGradient>

          <linearGradient id={`${uid}-goldHighlight`} x1="10%" y1="0%" x2="90%" y2="0%">
            <stop offset="0%" stopColor="#FFF7D1" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#FFFBEB" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFF7D1" stopOpacity="0.1" />
          </linearGradient>

          {/* Recessed Dark Face Visor with Subtle Glass Sheen */}
          <linearGradient id={`${uid}-visorBg`} x1="18%" y1="6%" x2="82%" y2="96%">
            <stop offset="0%" stopColor="#16233C" />
            <stop offset="55%" stopColor="#0E1728" />
            <stop offset="100%" stopColor="#080E1A" />
          </linearGradient>

          {/* Luminous Cyan Eye Core & Radial Halo */}
          <radialGradient id={`${uid}-eyeFill`} cx="38%" cy="34%" r="68%">
            <stop offset="0%" stopColor="#A6F8FF" />
            <stop offset="48%" stopColor="#38E8FF" />
            <stop offset="100%" stopColor="#15A9D4" />
          </radialGradient>

          <radialGradient id={`${uid}-eyeGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38E8FF" stopOpacity="0.56" />
            <stop offset="58%" stopColor="#38E8FF" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#38E8FF" stopOpacity="0" />
          </radialGradient>

          {/* Coral Accent Buttons */}
          <radialGradient id={`${uid}-coralBtn`} cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FF977D" />
            <stop offset="55%" stopColor="#EB5B3D" />
            <stop offset="100%" stopColor="#AD331C" />
          </radialGradient>

          {/* Soft Drop Shadow Under Floating Golden Ring */}
          <radialGradient id={`${uid}-floorShadow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#060504" stopOpacity="0.62" />
            <stop offset="64%" stopColor="#060504" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#060504" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Warm Keylight Halo Behind Mascot */}
        <circle cx="158" cy="154" r="144" fill={`url(#${uid}-backGlow)`} />

        {/* LAYER 1: Floating 3D-Shaded Golden Base Ring (Out-of-Phase Levitation) */}
        <g style={ringLayerStyle}>
          <ellipse
            cx="158"
            cy="306"
            rx="68"
            ry="13"
            fill={`url(#${uid}-floorShadow)`}
          />
          <g className={reducedMotion ? undefined : "kuro-25d-ring-float"}>
            <ellipse
              cx="158"
              cy="283"
              rx="74"
              ry="14"
              fill="#F5BE58"
              opacity={haloOpacity * 0.16}
            />
            <ellipse
              cx="158"
              cy="282.5"
              rx="63"
              ry="15.5"
              fill="none"
              stroke="#8F5312"
              strokeWidth="7.5"
              opacity={haloOpacity * 0.9}
            />
            <ellipse
              cx="158"
              cy="279.5"
              rx="63"
              ry="15.5"
              fill="none"
              stroke={`url(#${uid}-goldRing)`}
              strokeWidth="7.2"
              opacity={haloOpacity}
            />
            <path
              d="M 105 273 C 128 265.5, 188 265.5, 211 273"
              fill="none"
              stroke={`url(#${uid}-goldHighlight)`}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity={haloOpacity}
            />
          </g>
        </g>

        {/* Main Floating Kuro Body Assembly (Gentle Levitation Bob) */}
        <g className={reducedMotion ? undefined : "kuro-25d-float"}>
          {/* LAYER 2: Rear Headband, Outward-Angled Cat Ears & Brushed Metallic U-Yoke */}
          <g style={rearLayerStyle}>
            <g>
              {/* Left cat ear */}
              <path
                d="M 88 57 Q 76 18 102 15 Q 119 28 128 48 Z"
                fill={`url(#${uid}-navyBand)`}
                stroke="#3C63B8"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M 96 51 Q 90 29 103 27 Q 113 35 119 47 Z"
                fill="#0A1326"
              />
              <path
                d="M 86 44 Q 84 26 98 20"
                fill="none"
                stroke="#5F8CE8"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.6"
              />

              {/* Right cat ear */}
              <path
                d="M 228 57 Q 240 18 214 15 Q 197 28 188 48 Z"
                fill={`url(#${uid}-navyBand)`}
                stroke="#3C63B8"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M 220 51 Q 226 29 213 27 Q 203 35 197 47 Z"
                fill="#0A1326"
              />
              <path
                d="M 230 44 Q 232 26 218 20"
                fill="none"
                stroke="#5F8CE8"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.48"
              />
            </g>

            {/* Navy Headband Arch */}
            <path
              d="M 59 152 C 56 60, 102 33, 158 33 C 214 33, 260 60, 257 152"
              fill="none"
              stroke={`url(#${uid}-navyBand)`}
              strokeWidth="19"
              strokeLinecap="round"
            />
            <path
              d="M 86 52 C 118 35, 198 35, 230 52"
              fill="none"
              stroke="#4D7BE0"
              strokeWidth="3.6"
              strokeLinecap="round"
              opacity="0.65"
            />

            {/* Brushed Metallic U-Yoke + Pedestal Stem */}
            <path
              d="M 73 166 L 73 206 C 73 245, 112 258, 158 258 C 204 258, 243 245, 243 206 L 243 166"
              fill="none"
              stroke="#2C3847"
              strokeWidth="13.5"
              strokeLinecap="round"
            />
            <path
              d="M 73 166 L 73 206 C 73 245, 112 258, 158 258 C 204 258, 243 245, 243 206 L 243 166"
              fill="none"
              stroke={`url(#${uid}-yokeMetal)`}
              strokeWidth="10.2"
              strokeLinecap="round"
            />
            <path
              d="M 84 214 C 95 242, 126 252, 158 252 C 190 252, 221 242, 232 214"
              fill="none"
              stroke="#F2F7FC"
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity="0.6"
            />
            <rect
              x="146"
              y="254"
              width="24"
              height="16"
              rx="6.5"
              fill={`url(#${uid}-yokeMetal)`}
              stroke="#3B495C"
              strokeWidth="1.5"
            />
            <rect
              x="151"
              y="257"
              width="14"
              height="3.2"
              rx="1.6"
              fill="#F1F7FC"
              opacity="0.65"
            />
          </g>

          {/* LAYER 3: Sculpted Cream-White Microphone Capsule Body, Exact 3T/4L/4R Grille Vents & Lower Console */}
          <g style={bodyLayerStyle}>
            <rect
              x="84"
              y="62"
              width="148"
              height="178"
              rx="63"
              fill={`url(#${uid}-shellMain)`}
              stroke={isPlush ? "#FFF9EE" : "#EAF3FC"}
              strokeWidth="2.4"
              strokeOpacity="0.72"
            />
            <rect
              x="84"
              y="62"
              width="148"
              height="178"
              rx="63"
              fill={`url(#${uid}-keySheen)`}
            />
            <rect
              x="84"
              y="62"
              width="148"
              height="178"
              rx="63"
              fill={`url(#${uid}-coolWrap)`}
            />
            <path
              d="M 102 74 C 122 61, 194 61, 214 74 C 194 86, 122 86, 102 74 Z"
              fill={`url(#${uid}-topAo)`}
            />

            {/* EXACT 3 TOP CURVED DARK-NAVY GRILLE VENTS */}
            <g>
              {[
                { x: 138, y: 71, h: 17, rot: -10 },
                { x: 155, y: 69, h: 19, rot: 0 },
                { x: 172, y: 71, h: 17, rot: 10 },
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
                    fill="#142138"
                  />
                  <rect
                    x={v.x + 1.2}
                    y={v.y + 1.4}
                    width="2"
                    height={v.h - 4}
                    rx="1"
                    fill="#2E456B"
                    opacity="0.55"
                  />
                </g>
              ))}
            </g>

            {/* EXACT 4 LEFT + 4 RIGHT CURVED DARK-NAVY GRILLE VENTS */}
            <g>
              {[
                { y: 108, w: 16, xL: 90, xR: 210, rot: -7 },
                { y: 121, w: 17.5, xL: 88.5, xR: 210, rot: -2 },
                { y: 134, w: 17.5, xL: 88.5, xR: 210, rot: 2 },
                { y: 147, w: 15.5, xL: 90.5, xR: 210, rot: 7 },
              ].map((row, idx) => (
                <React.Fragment key={`side-vent-${idx}`}>
                  <g transform={`rotate(${row.rot} ${row.xL + row.w * 0.5} ${row.y + 2.6})`}>
                    <rect
                      x={row.xL}
                      y={row.y}
                      width={row.w}
                      height="5.2"
                      rx="2.6"
                      fill="#17243A"
                    />
                    <rect
                      x={row.xL + 2}
                      y={row.y + 3.6}
                      width={row.w - 4}
                      height="1.2"
                      rx="0.6"
                      fill="#FFF8EB"
                      opacity="0.32"
                    />
                  </g>
                  <g transform={`rotate(${-row.rot} ${row.xR + row.w * 0.5} ${row.y + 2.6})`}>
                    <rect
                      x={row.xR}
                      y={row.y}
                      width={row.w}
                      height="5.2"
                      rx="2.6"
                      fill="#17243A"
                    />
                    <rect
                      x={row.xR + 2}
                      y={row.y + 3.6}
                      width={row.w - 4}
                      height="1.2"
                      rx="0.6"
                      fill="#FFF8EB"
                      opacity="0.28"
                    />
                  </g>
                </React.Fragment>
              ))}
            </g>

            {/* Subtle Seam Divider Between Upper Mic Capsule & Lower Console */}
            <line
              x1="89"
              y1="184"
              x2="227"
              y2="184"
              stroke="#1B2840"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <line
              x1="93"
              y1="186.8"
              x2="223"
              y2="186.8"
              stroke="#FFF8EA"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.45"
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
            <g fill="#38E8FF">
              {[
                { x: 140, y: 204, h: 5.5, delay: "0s" },
                { x: 146.5, y: 201.5, h: 10.5, delay: "0.18s" },
                { x: 153, y: 200, h: 13, delay: "0.34s" },
                { x: 159.5, y: 201.5, h: 10.5, delay: "0.52s" },
                { x: 166, y: 203, h: 7.5, delay: "0.24s" },
                { x: 172.5, y: 204.5, h: 4.5, delay: "0.42s" },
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

            {/* Twin Coral Lower Accent Buttons with Metallic Bezels */}
            {[113, 203].map((bx) => (
              <g key={`coral-btn-${bx}`}>
                <circle cx={bx} cy="206.5" r="7.2" fill="#465973" />
                <circle cx={bx} cy="206.5" r="5.3" fill={`url(#${uid}-coralBtn)`} />
                <circle cx={bx - 1.6} cy="204.8" r="1.4" fill="#FFD3C6" opacity="0.88" />
              </g>
            ))}
          </g>

          {/* LAYER 4: Recessed Dark Face Visor + Luminous Cyan Eyes & Breathing Soundwave Smile */}
          <g style={faceLayerStyle}>
            <rect
              x="104"
              y="96"
              width="108"
              height="80"
              rx="26"
              fill="#090F1D"
              opacity="0.34"
            />
            <rect
              x="106"
              y="97"
              width="104"
              height="76"
              rx="24"
              fill={`url(#${uid}-visorBg)`}
              stroke={isPlush ? "#F5E9D6" : "#D6E3F0"}
              strokeWidth="3.2"
            />
            <path
              d="M 116 112 C 122 103, 146 101, 178 103"
              fill="none"
              stroke="#7AD9F5"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.22"
            />

            <circle cx="136" cy="127.5" r="22" fill={`url(#${uid}-eyeGlow)`} />
            <circle cx="180" cy="127.5" r="22" fill={`url(#${uid}-eyeGlow)`} />
            {renderEye(136, -1)}
            {renderEye(180, 1)}

            <g className={reducedMotion ? undefined : "kuro-25d-smile-pulse"}>
              <path
                d={smilePath}
                fill="none"
                stroke="#38E8FF"
                strokeWidth="7.8"
                strokeLinecap="round"
                opacity="0.24"
              />
              <path
                d={smilePath}
                fill="none"
                stroke="#4AF0FF"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* LAYER 5: Front Sculpted Cobalt & Cream Studio Earcups (Foremost Parallax Layer) */}
          <g style={cupLayerStyle}>
            <rect
              x="71"
              y="112"
              width="18"
              height="58"
              rx="9"
              fill="#11192A"
              opacity="0.28"
            />
            <rect
              x="68"
              y="111"
              width="19"
              height="58"
              rx="9.5"
              fill={`url(#${uid}-creamPad)`}
              stroke="#FFF8EB"
              strokeWidth="1.2"
              strokeOpacity="0.65"
            />
            <rect
              x="43"
              y="107"
              width="30"
              height="66"
              rx="15"
              fill={`url(#${uid}-cobaltCup)`}
              stroke="#5D92FF"
              strokeWidth="1.5"
              strokeOpacity="0.55"
            />
            <path
              d="M 49 120 C 48 112, 55 110, 61 112"
              fill="none"
              stroke="#C5DCFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
            />
            <line
              x1="57.5"
              y1="120"
              x2="57.5"
              y2="160"
              stroke="#46F0FF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.92"
            />

            <rect
              x="227"
              y="112"
              width="18"
              height="58"
              rx="9"
              fill="#11192A"
              opacity="0.28"
            />
            <rect
              x="229"
              y="111"
              width="19"
              height="58"
              rx="9.5"
              fill={`url(#${uid}-creamPad)`}
              stroke="#FFF8EB"
              strokeWidth="1.2"
              strokeOpacity="0.65"
            />
            <rect
              x="243"
              y="107"
              width="30"
              height="66"
              rx="15"
              fill={`url(#${uid}-cobaltCup)`}
              stroke="#5D92FF"
              strokeWidth="1.5"
              strokeOpacity="0.55"
            />
            <path
              d="M 267 120 C 268 112, 261 110, 255 112"
              fill="none"
              stroke="#C5DCFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.64"
            />
            <line
              x1="258.5"
              y1="120"
              x2="258.5"
              y2="160"
              stroke="#46F0FF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.92"
            />
          </g>
        </g>
      </svg>
    </div>
  );
};
