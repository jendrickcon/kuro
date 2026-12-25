import React from "react";
import {
  SHOWCASE_PALETTE,
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";
import { easeOutBack } from "@/lib/showcase/character-rig";
import {
  TRAIN_BAND,
  TRAIN_DEPTH_LANES,
  TRAIN_WALL,
  ceilingPanel,
  computeTrainShot1Camera,
  doorFloorMat,
  easeInOutCubic,
  floorSeam,
  perspectiveFloorBandY,
  windowFloorSpill,
} from "@/lib/showcase/train-car-geometry";
import { ArtStyleDefs } from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { DimensionalCrack } from "../DimensionalCrack";
import { StudioBroadcastBase } from "./studio";
import { TrainWindowScenery } from "./TrainWindowScenery";
import {
  TrainBenchUnit,
  TrainDoorRouteSign,
  TrainMaterialDefs,
  TrainNearPlanePole,
  TrainOverheadHandrail,
} from "./TrainInteriorParts";
import type { ShowcaseSceneProps } from "./types";

/**
 * Enclosed Commuter Train Sequence (b1–b3: 16–24s; d1–d2: 68–76s).
 * Exact 3-beat pre-chase storyboard:
 * - Beat b1 (16.0–20.0s) — Student Shot: Wide full-body establishing shot slowly zooming IN toward student & phone.
 * - Beat b2 (20.0–23.0s) — Phone Focus POV Scene: First-person view of student's hand holding phone over angled train
 *   floor & sneakers with live podcast episode playing -> glitches (20.7–21.5s) -> Kuro squeezes right OUT of the
 *   phone screen (21.5–23.0s, golden ring pops LAST!).
 * - Beat b3 (23.0–24.0s) — Half-Body Student Cut: Waist-up shot of the student looking wide-eyed & surprised as Kuro
 *   launches from the phone and zips off the RIGHT edge with his sparkle trail (final beat before the chase!).
 * - Return Beat d1 (68.0–71.0s): First-person phone return showing all 3 hosts + waving Kuro.
 * - Return Beat d2 (71.0–76.0s): Calm wide full-body mirror of 16.0s with student smiling & nodding.
 */
export const TrainScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  uid,
  hideKuroActor = false,
}) => {
  const isReturn = t >= 80.5;
  const isPhoneBurstPov = !isReturn && t >= 22 && t < 25;
  const isReturnPovShot = isReturn && t >= 80.5 && t < 83.5;
  const isAnyPovShot = isPhoneBurstPov || isReturnPovShot;
  const isHalfBodySurprise = !isReturn && t >= 25 && t < 26;

  const railClack = Math.sin(t * 6.2) * 0.85;
  const railSway = Math.sin(t * 2.15) * 2.2;

  // =========================================================================
  // BEAT b2 (22–25s) PHONE FOCUS POV + KURO EMERGENCE & RETURN BEAT d1 (80.5–83.5s)
  // =========================================================================
  if (isAnyPovShot) {
    const handSwayX = Math.sin(t * 2.3) * 3.8;
    const handSwayY = Math.cos(t * 4.6) * 2.0 + railClack * 1.1;
    const sunBandSlide = (t * 95) % 440;

    // 22–25s Phone Progressive Crack & Glitch -> Kuro Squeezes Out of the Phone Screen!
    const inPovGlitch = isPhoneBurstPov && t >= 22.35 && t < 23.75;
    const inPovEmerge = isPhoneBurstPov && t >= 23.35 && t < 25.0;
    const glitchHoldT = Math.floor(t * 9) / 9; // crisp 2–3 frame holds!
    const glitchLevel = inPovGlitch
      ? clamp(rangeProgress(glitchHoldT, 22.35, 23.4), 0.25, 1)
      : 0;
    const rgbSplitPx = inPovGlitch
      ? (2.6 + seededRand(Math.floor(glitchHoldT * 100) + 11) * 5.4) * glitchLevel
      : 0;
    const glitchShakeX = inPovGlitch
      ? (seededRand(Math.floor(glitchHoldT * 90) + 3) - 0.5) * 7.5 * glitchLevel
      : 0;
    const glitchShakeY = inPovGlitch
      ? (seededRand(Math.floor(glitchHoldT * 90) + 19) - 0.5) * 5.2 * glitchLevel
      : 0;

    // Progressive crack matching Studio's DimensionalCrack: small crack -> wider branches -> glowing portal -> closes behind Kuro
    const phoneCrackP = isPhoneBurstPov
      ? clamp(
          smoothstep(rangeProgress(t, 22.4, 23.45)) *
            (1 - smoothstep(rangeProgress(t, 24.55, 24.95)) * 0.72),
          0,
          1
        )
      : 0;
    const phonePortalOpen = isPhoneBurstPov
      ? clamp(
          smoothstep(rangeProgress(t, 23.2, 23.75)) *
            (1 - smoothstep(rangeProgress(t, 24.45, 24.9)) * 0.8),
          0,
          1
        )
      : 0;

    // Kuro squeezes out head-first (23.35 -> 24.65s), golden ring clears LAST (24.2..24.6s), hovers playfully (24.6..25.0s)
    const emergeP = inPovEmerge ? rangeProgress(t, 23.35, 24.65) : 0;
    const emergeEased = easeOutBack(clamp(emergeP, 0, 1), 1.18);
    const kuroPovScale = inPovEmerge ? lerp(0.14, 0.94, clamp(emergeEased, 0, 1.06)) : 0;
    const squeezePulse = inPovEmerge ? Math.sin(clamp(emergeP, 0, 1) * Math.PI) : 0;
    const kuroStretchX = 1 - squeezePulse * 0.2;
    const kuroStretchY = 1 + squeezePulse * 0.24;
    const hoverBob = t >= 24.5 ? Math.sin((t - 24.5) * 8) * 4.5 : 0;
    const kuroPovX = 180 + Math.sin(emergeP * Math.PI * 2) * 3.5;
    const kuroPovY = inPovEmerge
      ? lerp(282, 214, smoothstep(clamp(emergeP, 0, 1))) + hoverBob
      : 282;
    // Portal clip opens lower half & golden ring LAST!
    const povPortalBottomY = inPovEmerge
      ? lerp(282, 360, smoothstep(rangeProgress(t, 24.15, 24.58)))
      : 282;
    const ringPopBurst =
      isPhoneBurstPov && t >= 24.25 && t < 24.72
        ? Math.sin(rangeProgress(t, 24.25, 24.72) * Math.PI)
        : 0;

    // Gentle POV push-in as Kuro pops toward camera
    const povZoom = isPhoneBurstPov
      ? 1.0 + smoothstep(rangeProgress(t, 22.0, 24.6)) * 0.08
      : 1.0;

    return (
      <g>
        <ArtStyleDefs uid={`tr-pov-${uid}`} artStyle="paper-cutout" />
        <defs>
          <linearGradient id={`pov-floor-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6E7582" />
            <stop offset="48%" stopColor="#858D9B" />
            <stop offset="100%" stopColor="#5C6370" />
          </linearGradient>
          <radialGradient id={`pov-screen-spill-${uid}`} cx="50%" cy="46%" r="54%">
            <stop
              offset="0%"
              stopColor={inPovGlitch || inPovEmerge ? SHOWCASE_PALETTE.cyan : "#A8EEF5"}
              stopOpacity={inPovGlitch || inPovEmerge ? "0.42" : "0.22"}
            />
            <stop offset="100%" stopColor={SHOWCASE_PALETTE.cyan} stopOpacity="0" />
          </radialGradient>
          <clipPath id={`pov-screen-clip-${uid}`}>
            <rect x="98" y="138" width="164" height="292" rx="18" />
          </clipPath>
          <clipPath id={`pov-kuro-portal-${uid}`}>
            <rect x="40" y="60" width="280" height={Math.max(10, povPortalBottomY - 60).toFixed(1)} />
          </clipPath>
        </defs>

        <rect x="-40" y="-40" width="440" height="720" fill="#5A616E" />
        <g transform={`translate(180 320) scale(${povZoom.toFixed(4)}) translate(-180 -320)`}>
          {/* Angled Train Floor, Door Threshold & Student's Sneakers */}
          <g transform={`translate(${(-handSwayX * 0.35).toFixed(1)} ${(-handSwayY * 0.35).toFixed(1)})`}>
            <rect x="-40" y="-20" width="440" height="680" fill={`url(#pov-floor-${uid})`} />
            {[-20, 60, 140, 220, 300, 380].map((fx, i) => (
              <line
                key={i}
                x1={fx}
                y1="660"
                x2={180 + (fx - 180) * 0.58}
                y2="0"
                stroke="#464C59"
                strokeWidth="1.4"
                opacity="0.32"
              />
            ))}
            <polygon points="-40,18 400,-18 400,56 -40,94" fill="#AEB6C4" />
            <polygon points="-40,94 400,56 400,118 -40,158" fill="#4B515E" />
            {Array.from({ length: 12 }, (_, di) => (
              <circle key={di} cx={14 + di * 30} cy={124 - di * 3.1} r="3.2" fill="#353A45" opacity="0.72" />
            ))}
            <polygon
              points={`${sunBandSlide - 220},0 ${sunBandSlide - 90},0 ${sunBandSlide - 260},640 ${sunBandSlide - 390},640`}
              fill="#FFE2A8"
              opacity="0.16"
            />
            {Array.from({ length: 24 }, (_, i) => (
              <circle
                key={i}
                cx={(seededRand(i * 17 + 3) * 360).toFixed(1)}
                cy={(155 + seededRand(i * 23 + 9) * 465).toFixed(1)}
                r="1.5"
                fill="#393F4A"
                opacity="0.28"
              />
            ))}
            {/* Stylized Top-Down Low-Top Sneakers Seen From First-Person POV */}
            <g opacity="0.96">
              {[
                { cx: 82, cy: 590, rot: -11, flip: 1 },
                { cx: 278, cy: 598, rot: 10, flip: -1 },
              ].map((sh, si) => (
                <g
                  key={si}
                  transform={`translate(${sh.cx} ${sh.cy}) rotate(${sh.rot}) scale(${sh.flip} 1)`}
                >
                  {/* Soft floor contact shadow directly under sneaker sole */}
                  <ellipse cx="2" cy="12" rx="34" ry="44" fill="#171922" opacity="0.28" />
                  {/* White vulcanized rubber outsole rim (asymmetric natural sneaker last) */}
                  <path
                    d="M -22 52 C -26 24 -30 -8 -23 -32 C -17 -48 12 -49 21 -33 C 28 -16 25 22 22 52 Z"
                    fill="#F4F2EC"
                    stroke="#CFD3DC"
                    strokeWidth="1.2"
                  />
                  {/* Dark charcoal canvas sneaker upper */}
                  <path
                    d="M -18.5 50 C -22 24 -25 -5 -19 -26 C -14 -40 9 -41 16.5 -27 C 22 -12 20 22 18.5 50 Z"
                    fill="#272C3A"
                  />
                  {/* Classic rounded rubber toe cap + subtle toe-bumper groove */}
                  <path
                    d="M -19.5 -21 C -15 -42 11 -43 17.5 -22 Q -1 -14 -19.5 -21 Z"
                    fill="#FAF8F3"
                  />
                  <path
                    d="M -16.5 -28 C -10 -38 8 -38 14.5 -28"
                    fill="none"
                    stroke="#D6DAE4"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                  {/* Center stitched sneaker tongue */}
                  <path
                    d="M -11 -16 Q -1 -20 9 -16 L 11 26 L -12 26 Z"
                    fill="#1D2230"
                  />
                  {/* Eyestay canvas panels + subtle stitching */}
                  <path
                    d="M -17 -14 L -9 -14 L -10 24 L -18 24 Z"
                    fill="#32384A"
                    opacity="0.72"
                  />
                  <path
                    d="M 15 -14 L 7 -14 L 9 24 L 17 24 Z"
                    fill="#32384A"
                    opacity="0.72"
                  />
                  {/* Criss-cross white shoelaces + tiny metallic eyelets */}
                  {[-10, -1, 8, 17].map((ly, li) => (
                    <g key={li}>
                      <circle cx="-11.5" cy={ly} r="1.4" fill="#94A3B8" />
                      <circle cx="9.5" cy={ly} r="1.4" fill="#94A3B8" />
                      <line
                        x1="-11"
                        y1={ly}
                        x2="9"
                        y2={ly + 4.5}
                        stroke="#F8F7F4"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                      />
                      <line
                        x1="9"
                        y1={ly}
                        x2="-11"
                        y2={ly + 4.5}
                        stroke="#E7E5DF"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                      />
                    </g>
                  ))}
                  {/* Cute tied sneaker lace bow loops at top of tongue */}
                  <path
                    d="M -1 22 C -12 16 -14 28 -2 24 C 10 28 11 16 -1 22 Z"
                    fill="none"
                    stroke="#FAF8F3"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  {/* Padded ankle collar + dark trouser cuff edge at bottom of frame */}
                  <ellipse cx="-1" cy="40" rx="15" ry="12" fill="#171A24" />
                  <path
                    d="M -18 38 Q -1 30 16 38 L 19 60 L -20 60 Z"
                    fill="#212636"
                  />
                </g>
              ))}
            </g>
          </g>

          <rect width="360" height="640" fill={`url(#pov-screen-spill-${uid})`} />

          {/* Student's Right Hand Holding the Phone (Left Hand is on the Train Rail Off-Frame!) */}
          <g
            transform={`translate(${(handSwayX + glitchShakeX).toFixed(1)} ${(handSwayY + glitchShakeY).toFixed(1)}) rotate(${(railSway * 0.45).toFixed(2)} 180 320)`}
          >
            <rect x="96" y="142" width="184" height="316" rx="28" fill="#141822" opacity="0.28" />
            {/* Fingers curling around left edge + right sleeve & palm */}
            <g>
              <rect x="75" y="256" width="22" height="24" rx="11" fill="#DFAA7B" />
              <rect x="73" y="286" width="24" height="25" rx="12" fill="#E6B284" />
              <rect x="76" y="317" width="22" height="23" rx="11" fill="#DDA677" />
              <rect x="81" y="345" width="18" height="20" rx="9" fill="#D59D6E" />
              <path d="M 396 660 L 318 394 L 248 430 L 296 660 Z" fill="#328E95" />
              <path d="M 358 660 L 304 416 L 248 430 L 296 660 Z" fill="#257076" opacity="0.52" />
              <path d="M 322 404 L 250 440 L 258 458 L 328 422 Z" fill="#22666B" />
              <ellipse cx="268" cy="366" rx="25" ry="48" fill="#EBB687" />
              <ellipse cx="262" cy="396" rx="28" ry="26" fill="#E2AA7B" />
            </g>

            {/* Phone Bezel & Display */}
            <rect x="88" y="126" width="184" height="316" rx="26" fill="#1D2230" />
            <rect x="93" y="131" width="174" height="306" rx="22" fill="#0B0E17" />
            <g clipPath={`url(#pov-screen-clip-${uid})`}>
              {/* Live Kuro Podcast Broadcast Playing Inside Phone Screen */}
              <g transform={`translate(${(98 + (inPovGlitch ? rgbSplitPx * 0.45 : 0)).toFixed(1)} 138) scale(0.4556)`}>
                <StudioBroadcastBase
                  t={inPovGlitch ? glitchHoldT : t}
                  hostCount={isReturnPovShot ? 3 : 2}
                  activeSpeaker={activeSpeaker}
                  showWavingKuro={isReturnPovShot && !hideKuroActor}
                  alertLevel={inPovGlitch ? glitchLevel : inPovEmerge ? 0.55 : 0}
                />
              </g>

              {/* Player Scrubber Bar */}
              <g>
                <rect x="98" y="380" width="164" height="50" fill="#131015" opacity="0.92" />
                <rect x="110" y="392" width="140" height="3.5" rx="1.75" fill="#2E2A33" />
                <rect
                  x="110"
                  y="392"
                  width={isReturnPovShot ? "124" : "58"}
                  height="3.5"
                  rx="1.75"
                  fill={SHOWCASE_PALETTE.brandCoral}
                />
                <circle cx={isReturnPovShot ? "234" : "168"} cy="393.75" r="3.5" fill="#FAF7F2" />
                <circle cx="180" cy="412" r="8.5" fill={SHOWCASE_PALETTE.brandCoral} />
                <rect x="177" y="408.5" width="2.2" height="7" rx="1" fill="#FAF7F2" />
                <rect x="180.8" y="408.5" width="2.2" height="7" rx="1" fill="#FAF7F2" />
                <text x="248" y="415" fill="#A89A8B" fontSize="6.8" fontWeight="700" fontFamily="monospace" textAnchor="end">
                  {isReturnPovShot ? "01:14" : "00:21"}
                </text>
              </g>

              {/* 20.65–21.5s RGB Chromatic Split Glitch Tears on Phone Screen! */}
              {inPovGlitch && (
                <g pointerEvents="none">
                  <rect
                    x={(98 - rgbSplitPx).toFixed(1)}
                    y="138"
                    width="164"
                    height="292"
                    fill="#FF3B5C"
                    opacity={(0.24 * glitchLevel).toFixed(2)}
                  />
                  <rect
                    x={(98 + rgbSplitPx).toFixed(1)}
                    y="138"
                    width="164"
                    height="292"
                    fill={SHOWCASE_PALETTE.cyan}
                    opacity={(0.26 * glitchLevel).toFixed(2)}
                  />
                  {[0, 1, 2, 3, 4, 5].map((gi) => {
                    const gy = 166 + gi * 36 + ((Math.floor(glitchHoldT * 18) * 19 + gi * 13) % 18);
                    const gx = 98 + (gi % 2 === 0 ? -rgbSplitPx * 1.4 : rgbSplitPx * 1.4);
                    return (
                      <rect
                        key={gi}
                        x={gx.toFixed(1)}
                        y={gy.toFixed(1)}
                        width="164"
                        height={gi % 2 === 0 ? "5" : "2.6"}
                        fill={gi % 2 === 0 ? SHOWCASE_PALETTE.cyan : "#FF3B5C"}
                        opacity={(0.75 * glitchLevel).toFixed(2)}
                      />
                    );
                  })}
                </g>
              )}

              {/* Shared Progressive Dimensional Crack Matching Studio! */}
              {phoneCrackP > 0.005 && (
                <DimensionalCrack
                  cx={180}
                  cy={268}
                  scale={0.78}
                  crackP={phoneCrackP}
                  portalOpen={phonePortalOpen}
                  t={t}
                  uid={`phone-${uid}`}
                />
              )}

              {/* Screen Glass Specular Reflection */}
              <polygon points="106,138 158,138 98,274 98,216" fill="#FFFFFF" opacity="0.09" />
            </g>

            {/* Dynamic Island & Home Bar */}
            <rect x="158" y="144" width="44" height="9" rx="4.5" fill="#07080D" />
            <rect x="152" y="421" width="56" height="3.5" rx="1.75" fill="#FAF7F2" opacity="0.45" />

            {/* Right Thumb Resting Over Right Phone Edge */}
            <g>
              <path d="M 288 330 Q 262 320 248 340 Q 243 358 264 372 L 290 364 Z" fill="#F2BE8E" />
              <ellipse cx="260" cy="346" rx="5.5" ry="7" fill="#FDE4CE" opacity="0.62" />
            </g>

            {/* 21.45–23.0s: KURO SQUEEZES RIGHT OUT OF THE PHONE SCREEN TOWARD VIEWER (RING POPS LAST!) */}
            {inPovEmerge && kuroPovScale > 0.04 && (
              <g>
                {/* Glowing Cyan/White Portal Opening on the Phone Glass */}
                <g opacity={(Math.sin(clamp(emergeP, 0, 1) * Math.PI) * 0.92 + 0.16).toFixed(2)}>
                  <ellipse
                    cx="180"
                    cy="284"
                    rx={(24 + emergeP * 38).toFixed(1)}
                    ry={(9 + Math.sin(clamp(emergeP, 0, 1) * Math.PI) * 14).toFixed(1)}
                    fill={SHOWCASE_PALETTE.cyan}
                    opacity="0.48"
                  />
                  <ellipse
                    cx="180"
                    cy="284"
                    rx={(14 + emergeP * 24).toFixed(1)}
                    ry={(4.5 + Math.sin(clamp(emergeP, 0, 1) * Math.PI) * 7.5).toFixed(1)}
                    fill="#FFFFFF"
                    opacity="0.94"
                  />
                </g>

                {/* Kuro Emerging Out of the Phone Screen (Head/Body First, Golden Ring Pops Out LAST!) */}
                {!hideKuroActor && (
                  <g clipPath={`url(#pov-kuro-portal-${uid})`}>
                    <g
                      transform={`translate(${kuroPovX.toFixed(1)} ${kuroPovY.toFixed(1)}) scale(${kuroStretchX.toFixed(3)} ${kuroStretchY.toFixed(3)}) translate(${(-kuroPovX).toFixed(1)} ${(-kuroPovY).toFixed(1)})`}
                    >
                      <ShowcaseKuroActor
                        x={kuroPovX}
                        y={kuroPovY}
                        scale={kuroPovScale}
                        t={t}
                        action={t >= 24.55 ? "wave_celebrate" : "squeeze_pop"}
                        localP={emergeP}
                        expression={t >= 24.55 ? "starry" : "excited"}
                        renderStyle="plush"
                        showTrail={false}
                      />
                    </g>
                  </g>
                )}

                {/* Golden Ring-Pop Sparkle Burst right as Kuro's Ring Clears the Phone Glass! */}
                {ringPopBurst > 0.05 && (
                  <g opacity={ringPopBurst.toFixed(2)} pointerEvents="none">
                    <ellipse
                      cx="180"
                      cy="282"
                      rx={(26 + (1 - ringPopBurst) * 34).toFixed(1)}
                      ry={(10 + (1 - ringPopBurst) * 16).toFixed(1)}
                      fill="none"
                      stroke={SHOWCASE_PALETTE.gold}
                      strokeWidth="2.8"
                    />
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((si) => {
                      const ang = (si / 8) * Math.PI * 2 + 0.2;
                      const dist = 24 + (1 - ringPopBurst) * 42;
                      return (
                        <circle
                          key={si}
                          cx={(180 + Math.cos(ang) * dist).toFixed(1)}
                          cy={(272 + Math.sin(ang) * dist * 0.72).toFixed(1)}
                          r="2.8"
                          fill={si % 2 === 0 ? SHOWCASE_PALETTE.gold : SHOWCASE_PALETTE.cyan}
                        />
                      );
                    })}
                  </g>
                )}
              </g>
            )}
          </g>
        </g>

        {/* Authentic Paper Cardstock Grain */}
        <rect
          width="360"
          height="640"
          fill={`url(#paper-grain-tr-pov-${uid})`}
          opacity="0.22"
          pointerEvents="none"
        />
      </g>
    );
  }

  // =========================================================================
  // ENCLOSED COMMUTER CAR:
  // - Beat b1 (16–20s): Wide Establishing -> Slowly Zooming In on Student
  // - Beat b3 (23–24s): Half-Body Student Surprised as Kuro Jumps Off-Screen Right!
  // - Return Beat d2 (71–76s): Calm Wide Full-Body Return Mirroring 16.0s
  // =========================================================================
  const sceneryScrollPx = t * 115;
  const doorLeftX = 68;
  const doorW = TRAIN_WALL.doorWidth; // 166 px (0.76 H)
  const doorRightX = doorLeftX + doorW; // 234 px
  const doorTopY = TRAIN_WALL.doorTop; // 96 px
  const doorH = TRAIN_WALL.doorHeight; // 250 px (1.15 H)
  const railY = TRAIN_WALL.railY; // 89 px — vertical poles END cleanly here!
  const leftPoleX = 52;
  const rightPoleX = 248;

  // Student stands at revised standing lane feetY = 356 (~87% of 250px door height!)
  const stuX = 186;
  const stuFeetY = TRAIN_DEPTH_LANES.studentDoorFeetY; // 356
  const stuScale = 2.08;
  // Exact phone center in stage coordinates (matching ArticulatedCharacter one-hand phone anchor)
  const phoneStageX = stuX - 9.5; // 176.5
  const phoneStageY = isHalfBodySurprise ? stuFeetY - 150 : stuFeetY - 144; // 206 during surprise lift, 212 calm

  // --- CAMERA CHOREOGRAPHY PER BEAT ---
  let cameraTransform: string;
  if (!isReturn && t < 22) {
    // SHOT 1 (18.0–22.0s): Wide full-body establishing shot slowly zooming IN toward student & phone!
    const shot1 = computeTrainShot1Camera(t, stuX, stuFeetY);
    cameraTransform = shot1.svgTransform;
  } else if (isHalfBodySurprise) {
    // BEAT b3 (25.0–26.0s): Half-body waist-up on the surprised student as Kuro launches off the RIGHT edge!
    const flyCamP = easeInOutCubic(rangeProgress(t, 25.15, 25.95));
    const zoom = 2.36;
    const focusX = 186 + flyCamP * 12;
    const focusY = 194;
    cameraTransform = `translate(180 320) scale(${zoom.toFixed(4)}) translate(${(-focusX).toFixed(2)} ${(-focusY).toFixed(2)})`;
  } else {
    // Return Beat d2 (83.5–88.5s): calm wide full-body framing matching 18.0s!
    const wideShot1 = computeTrainShot1Camera(18.0, stuX, stuFeetY);
    cameraTransform = wideShot1.svgTransform;
  }

  // --- BEAT b3 (25.0–26.0s): KURO JUMPS FROM STUDENT'S PHONE OFF THE RIGHT EDGE! ---
  const inFlyOff = isHalfBodySurprise;
  const flyRawP = inFlyOff ? rangeProgress(t, 25.0, 25.92) : 0;
  const flyP = easeInOutCubic(flyRawP);
  const kuroScale = inFlyOff ? lerp(0.56, 0.52, flyP) : 0;
  const kuroStretchX = 1 + Math.sin(flyRawP * Math.PI) * 0.12;
  const kuroStretchY = 1 - Math.sin(flyRawP * Math.PI) * 0.08;
  // Launches right from the student's phone (177, 196) and arcs swiftly off the RIGHT edge (316, 160)!
  const kuroX = inFlyOff ? lerp(phoneStageX + 2, 316, flyP) : phoneStageX;
  const kuroY = inFlyOff
    ? lerp(phoneStageY - 10, phoneStageY - 46, flyP) - Math.sin(flyP * Math.PI) * 18
    : phoneStageY;

  // Student gaze & surprised reaction across 18–22s, 25–26s, and 83.5–88.5s:
  const reactP = isHalfBodySurprise ? rangeProgress(t, 25.0, 26.0) : 0;
  const phoneFlare = isHalfBodySurprise
    ? Math.sin(clamp(rangeProgress(t, 25.0, 25.58), 0, 1) * Math.PI)
    : 0;
  const returnNod = isReturn ? Math.sin(t * 2.8) * 3.5 : 0;
  // At 25.0s student stares shocked at phone, then eyes & head whip RIGHT tracking Kuro off-screen!
  const followRightP = isHalfBodySurprise ? smoothstep(rangeProgress(t, 25.1, 25.75)) : 0;
  const studentEyeLookX = isHalfBodySurprise ? lerp(0.1, 2.4, followRightP) : -0.15;
  const studentEyeLookY = isHalfBodySurprise ? lerp(0.55, -0.75, followRightP) : 0.85;
  const studentHeadTurn = isReturn
    ? returnNod
    : isHalfBodySurprise
      ? lerp(-1.5, 10.5, followRightP)
      : 0;
  const studentSurprised = isHalfBodySurprise;

  const lightBandX = ((t * 145) % 620) - 180;

  return (
    <g>
      <ArtStyleDefs uid={`tr-door-${uid}`} artStyle="paper-cutout" />
      <TrainMaterialDefs uid={`tr-door-${uid}`} />
      <defs>
        <radialGradient id={`trd-phone-glow-${uid}`} cx="50%" cy="76%" r="58%">
          <stop
            offset="0%"
            stopColor={phoneFlare > 0.1 ? "#9AF5FF" : "#FFF6D1"}
            stopOpacity={phoneFlare > 0.1 ? (0.3 + phoneFlare * 0.28).toFixed(2) : "0.26"}
          />
          <stop offset="52%" stopColor="#9AF1FA" stopOpacity={isHalfBodySurprise ? "0.24" : "0.10"} />
          <stop offset="100%" stopColor="#D7F4F5" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`trd-win-band-${uid}`}>
          <rect x="-40" y="96" width="440" height="156" />
        </clipPath>
      </defs>

      {/* Overscan Enclosed Interior Base */}
      <rect x="-80" y="-260" width="520" height="960" fill="#B8C1CE" />

      {/* CAMERA TRANSFORM (Shot 1 Pan / Half-Body Burst / Full-Body Flinch & Return) */}
      <g transform={cameraTransform}>
        <g transform={`translate(0 ${railClack.toFixed(2)})`}>
          {/* =============================================================== */}
          {/* FAR PLANE (SUBTLE OPTICAL DEPTH-OF-FIELD BLUR: stdDeviation 0.85) */}
          {/* =============================================================== */}
          <g filter={`url(#tr-wall-dof-tr-door-${uid})`}>
            {/* LAYER 1: SHARED OUTSIDE-THE-TRAIN SUNSET SKYLINE (FULL VERTICAL BLEED PAST DOOR GLASS!) */}
            <g clipPath={`url(#trd-win-band-${uid})`}>
              <TrainWindowScenery
                uid={`trd-main-${uid}`}
                x={-40}
                y={96}
                width={440}
                height={156}
                scrollPx={sceneryScrollPx}
                showGlint={false}
              />
            </g>

            {/* LAYER 2: THIN CEILING COVE (y = 0..58 -> 9% OF STAGE!) WITH CONVERGING LIGHT PANELS */}
            <g>
              <rect x="-80" y="-120" width="520" height={TRAIN_BAND.ceilingBottom + 120} fill="#B8C1CE" />
              {[56, 180, 304].map((cx) => (
                <g key={cx}>
                  <polygon points={ceilingPanel(cx, 38, 180, -80)} fill="#9BA6B6" />
                  <polygon points={ceilingPanel(cx, 33, 180, -80)} fill="#FFECC4" />
                  <polygon points={ceilingPanel(cx, 25, 180, -80)} fill="#FFF8E2" />
                </g>
              ))}
              {[0, 118, 242, 360].map((sx) => {
                const k = (TRAIN_BAND.horizon - -80) / (TRAIN_BAND.horizon - TRAIN_BAND.ceilingBottom);
                const tx = TRAIN_BAND.vanishingX + (sx - TRAIN_BAND.vanishingX) * k;
                return (
                  <line
                    key={sx}
                    x1={sx}
                    y1={TRAIN_BAND.ceilingBottom}
                    x2={tx.toFixed(1)}
                    y2="-80"
                    stroke="#8D98A8"
                    strokeWidth="1.2"
                    opacity="0.55"
                  />
                );
              })}
              <rect x="-80" y={TRAIN_BAND.ceilingBottom - 3} width="520" height="4" fill="#9CA7B8" />
            </g>

            {/* LAYER 3: WALL PLANE (y = 58..346, PAPER-SM Z-DEPTH FILTER!) */}
            {/* Wall panels split cleanly around [doorLeftX, doorRightX] so door windows NEVER show white/grey strips! */}
            <g filter={`url(#paper-sm-tr-door-${uid})`}>
              {/* Left wall bay (left of door) */}
              <rect x="-40" y={TRAIN_WALL.ceiling} width={doorLeftX + 40} height={TRAIN_WALL.windowTop - TRAIN_WALL.ceiling} fill="#DCE2EA" />
              <rect x="-40" y={TRAIN_WALL.windowSill} width={doorLeftX + 40} height={TRAIN_WALL.wallBase - TRAIN_WALL.windowSill} fill="#DCE2EA" />
              <rect x="40" y={TRAIN_WALL.windowTop - 2} width={doorLeftX - 40} height={TRAIN_WALL.windowSill - TRAIN_WALL.windowTop + 4} fill="#DCE2EA" />
              {/* Door header strip ONLY down to doorTopY (96) — leaving full door glass (114..228) open to sunset sky! */}
              <rect x={doorLeftX} y={TRAIN_WALL.ceiling} width={doorW} height={doorTopY - TRAIN_WALL.ceiling} fill="#DCE2EA" />
              {/* Right wall bay (right of door) */}
              <rect x={doorRightX} y={TRAIN_WALL.ceiling} width={400 - doorRightX} height={TRAIN_WALL.windowTop - TRAIN_WALL.ceiling} fill="#DCE2EA" />
              <rect x={doorRightX} y={TRAIN_WALL.windowSill} width={400 - doorRightX} height={TRAIN_WALL.wallBase - TRAIN_WALL.windowSill} fill="#DCE2EA" />
              <rect x={doorRightX} y={TRAIN_WALL.windowTop - 2} width={262 - doorRightX} height={TRAIN_WALL.windowSill - TRAIN_WALL.windowTop + 4} fill="#DCE2EA" />

              {/* Left & Right Panoramic Window Dark Rubber Gaskets & Specular Glints */}
              {[
                { x: -120, w: 162 },
                { x: 262, w: 182 },
              ].map((win, wi) => (
                <g key={wi}>
                  <polygon
                    points={`${win.x + 28},${TRAIN_WALL.windowTop} ${win.x + 74},${TRAIN_WALL.windowTop} ${win.x + 16},${TRAIN_WALL.windowSill} ${win.x - 2},${TRAIN_WALL.windowSill}`}
                    fill="#FFFFFF"
                    opacity="0.16"
                  />
                  <rect
                    x={win.x}
                    y={TRAIN_WALL.windowTop}
                    width={win.w}
                    height={TRAIN_WALL.windowSill - TRAIN_WALL.windowTop}
                    rx="14"
                    fill="none"
                    stroke="#353B48"
                    strokeWidth="4.8"
                  />
                </g>
              ))}

              {/* SINGLE DARK CHARCOAL ORANGE-DOT LED ROUTE SIGN ABOVE DOUBLE DOOR HEADER */}
              <TrainDoorRouteSign x={doorLeftX + 12} width={doorW - 24} activeStopIdx={2} />

              {/* TWIN COOL-GREY SLIDING METRO DOORS (166x250 = 1.15 H) */}
              <g transform={`translate(${doorLeftX} 0)`}>
                <rect x="0" y={doorTopY - 3} width={doorW} height="22" fill="#9DA6B4" />
                <rect x="4" y={doorTopY} width={doorW - 8} height="18" fill={`url(#tr-door-steel-tr-door-${uid})`} />
                <rect x="0" y={doorTopY + 18} width="16" height="116" fill="#9DA6B4" />
                <rect x="4" y={doorTopY + 18} width="12" height="116" fill={`url(#tr-door-steel-tr-door-${uid})`} />
                <rect x="74" y={doorTopY + 18} width="18" height="116" fill={`url(#tr-door-steel-tr-door-${uid})`} />
                <rect x={doorW - 16} y={doorTopY + 18} width="16" height="116" fill="#9DA6B4" />
                <rect x={doorW - 16} y={doorTopY + 18} width="12" height="116" fill={`url(#tr-door-steel-tr-door-${uid})`} />
                <rect x="0" y={doorTopY + 132} width={doorW} height={doorH - 132} fill="#9DA6B4" />
                <rect x="4" y={doorTopY + 132} width={doorW - 8} height={doorH - 132} fill={`url(#tr-door-steel-tr-door-${uid})`} />
                <rect x={doorW * 0.5 - 3.5} y={doorTopY} width="7" height={doorH} fill="#323845" />
                <rect x={doorW * 0.5 - 0.8} y={doorTopY} width="1.6" height={doorH} fill="#1F232C" />
                <rect x="55" y={doorTopY + 148} width="9.5" height="26" rx="4.75" fill="#8992A2" />
                <rect x="57" y={doorTopY + 151} width="5.5" height="20" rx="2.75" fill="#A9B2C0" />
                <rect x={doorW - 64.5} y={doorTopY + 148} width="9.5" height="26" rx="4.75" fill="#8992A2" />
                <rect x={doorW - 62.5} y={doorTopY + 151} width="5.5" height="20" rx="2.75" fill="#A9B2C0" />
                <rect x="16" y={doorTopY + 18} width="58" height="114" rx="13" fill="none" stroke="#353B48" strokeWidth="4.2" />
                <rect x={doorW - 74} y={doorTopY + 18} width="58" height="114" rx="13" fill="none" stroke="#353B48" strokeWidth="4.2" />
                <polygon
                  points={`22,${doorTopY + 20} 46,${doorTopY + 20} 18,${doorTopY + 86} 18,${doorTopY + 62}`}
                  fill="#FFFFFF"
                  opacity="0.16"
                />
              </g>
            </g>
          </g>

          {/* LAYER 4: PERSPECTIVE METRO FLOOR (y = 346..640) */}
          <g>
            <rect
              x="-40"
              y={TRAIN_BAND.wallBase}
              width="440"
              height={TRAIN_BAND.floorBottom - TRAIN_BAND.wallBase + 30}
              fill={`url(#tr-floor-tr-door-${uid})`}
            />
            {[-40, 20, 80, 140, 200, 260, 320, 380].map((fx) => {
              const s = floorSeam(fx);
              return (
                <line
                  key={fx}
                  x1={s.x1}
                  y1={s.y1}
                  x2={s.x2.toFixed(1)}
                  y2={s.y2}
                  stroke="#4F5A6A"
                  strokeWidth="1.2"
                  opacity="0.44"
                />
              );
            })}
            {[0.12, 0.26, 0.42, 0.6, 0.8].map((r) => {
              const fy = perspectiveFloorBandY(r);
              return (
                <line
                  key={r}
                  x1="-40"
                  y1={fy.toFixed(1)}
                  x2="400"
                  y2={fy.toFixed(1)}
                  stroke="#4F5A6A"
                  strokeWidth="1.1"
                  opacity="0.34"
                />
              );
            })}
            <polygon points={windowFloorSpill(doorLeftX + 12, doorRightX - 12, 510)} fill="#FFE4AD" opacity="0.16" />
            <polygon points={windowFloorSpill(264, 380, 510)} fill="#FFE4AD" opacity="0.14" />
            <polygon points={doorFloorMat(doorLeftX + 4, doorRightX - 4, 396)} fill="#464D5B" />
            {Array.from({ length: 4 }, (_, r) =>
              Array.from({ length: 10 }, (_, c) => {
                const fy = 354 + r * 10.5;
                const k = (fy - TRAIN_BAND.horizon) / (TRAIN_BAND.wallBase - TRAIN_BAND.horizon);
                const baseX = doorLeftX + 12 + c * 15.5;
                const sx = TRAIN_BAND.vanishingX + (baseX - TRAIN_BAND.vanishingX) * k;
                return (
                  <ellipse
                    key={`${r}-${c}`}
                    cx={sx.toFixed(1)}
                    cy={fy.toFixed(1)}
                    rx={(2.2 * k).toFixed(1)}
                    ry={(1.0 * k).toFixed(1)}
                    fill="#313743"
                    opacity="0.72"
                  />
                );
              })
            )}
            <rect x="-40" y={TRAIN_BAND.wallBase - 2} width="440" height="4" fill="#525D6B" />
          </g>

          {/* DARK SOFT AMBIENT-OCCLUSION GRADIENTS AT WALL-CEILING & WALL-FLOOR CORNERS */}
          <rect x="-40" y={TRAIN_BAND.ceilingBottom} width="440" height="24" fill={`url(#tr-ao-ceil-tr-door-${uid})`} pointerEvents="none" />
          <rect x="-40" y={TRAIN_BAND.wallBase - 22} width="440" height="22" fill={`url(#tr-ao-wallbase-tr-door-${uid})`} pointerEvents="none" />
          <rect x="-40" y={TRAIN_BAND.wallBase} width="440" height="22" fill={`url(#tr-ao-floorbase-tr-door-${uid})`} pointerEvents="none" />

          {/* =============================================================== */}
          {/* NEAR PLANE (RAZOR SHARP!): CURVED STITCHED WOVEN SEATS, 3D POLES */}
          {/* WITH WALL BRACKETS & CAST SHADOWS, HANDRAIL & GRAB STRAPS        */}
          {/* =============================================================== */}
          <g filter={`url(#paper-md-tr-door-${uid})`}>
            <TrainBenchUnit x={-120} width={162} seatCount={4} uid={`tr-door-${uid}`} />
            <TrainBenchUnit x={262} width={138} seatCount={3} uid={`tr-door-${uid}`} />
          </g>

          {/* Unfiltered Razor-Sharp Metallic Overhead Handrail, Grab Straps & Vertical Poles */}
          <g>
            <TrainOverheadHandrail x={-40} width={440} uid={`tr-door-${uid}`} />

            {/* Swinging Golden-Yellow Triangular Grab Straps (y = 89 -> strapBottom = 135!) */}
            {[14, 286, 336].map((sx, idx) => (
              <g key={sx} transform={`translate(${sx} ${railY + 2}) rotate(${(railSway * 1.45 + idx * 0.9).toFixed(1)})`}>
                <rect x="-1.6" y="0" width="3.2" height="26" rx="1.5" fill="#D69A12" />
                <polygon
                  points="0,24 -9,44 9,44"
                  fill="none"
                  stroke="#F7C93B"
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            {/* 3D Near-Plane Vertical Poles (wall bracket + cast shadow + specular highlight, STOP AT railY = 89!) */}
            <TrainNearPlanePole
              wallScreenX={leftPoleX + 4}
              nearScreenXOverride={leftPoleX}
              uid={`tr-door-${uid}`}
            />
            <TrainNearPlanePole
              wallScreenX={rightPoleX - 6}
              nearScreenXOverride={rightPoleX}
              uid={`tr-door-${uid}`}
            />
          </g>

          {/* Moving Soft Warm Station / Tunnel Light Band Sweeping Across Interior */}
          <polygon
            points={`${lightBandX.toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(lightBandX + 74).toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(lightBandX + 18).toFixed(1)},${TRAIN_BAND.floorBottom} ${(lightBandX - 56).toFixed(1)},${TRAIN_BAND.floorBottom}`}
            fill="#FFF4D1"
            opacity="0.09"
            pointerEvents="none"
          />
          <polygon points="88,58 272,58 320,346 40,346" fill={`url(#tr-ceil-glow-tr-door-${uid})`} pointerEvents="none" />

          {/* LAYER 6: HERO STUDENT (SHARP NEAR PLANE, FEET AT y=356, BACK-OF-HAND PHONE + FINGERS-ONLY RAIL GRIP!) */}
          <g filter={`url(#paper-lg-tr-door-${uid})`}>
            <ArticulatedCharacter
              actorKey="stu"
              x={stuX}
              y={stuFeetY}
              scale={stuScale}
              t={t}
              action={isHalfBodySurprise ? "stand_phone_flicker" : "stand_phone_pole"}
              view="front"
              localP={reactP}
              styleMode="paper"
              accessory="poleAndPhone"
              poleTargetLocalX={(rightPoleX - stuX) / stuScale}
              variant={0}
              happyOverride={isReturn}
              surprisedOverride={studentSurprised}
              phoneFlare={phoneFlare}
              headTurnDeg={studentHeadTurn}
              eyeLookX={studentEyeLookX}
              eyeLookY={studentEyeLookY}
            />
          </g>

          {/* Soft Feathered Upward Screen Glow Cone Lighting Student's Chin & Hoodie Collar */}
          <ellipse
            cx={phoneStageX}
            cy={phoneStageY - 12}
            rx={phoneFlare > 0.1 ? 38 + phoneFlare * 16 : 30}
            ry={phoneFlare > 0.1 ? 34 + phoneFlare * 14 : 26}
            fill={`url(#trd-phone-glow-${uid})`}
            opacity={phoneFlare > 0.1 ? "0.96" : "0.62"}
            pointerEvents="none"
          />

          {/* BEAT b3 (23.0–24.0s): KURO JUMPS FROM STUDENT'S PHONE & ZIPS OFF THE RIGHT EDGE! */}
          {inFlyOff && kuroScale > 0.02 && (
            <g>
              {/* Volumetric Tapered Alpha-Fading Energy Trail Anchored Cleanly From the Phone Screen to Jumping Kuro */}
              <KuroMotionTrail
                headX={kuroX - 8}
                headY={kuroY + 2}
                tailX={phoneStageX}
                tailY={phoneStageY - 6}
                ctrlX={(phoneStageX + kuroX) * 0.5}
                ctrlY={Math.min(phoneStageY, kuroY) - 24}
                t={t}
                maxHalfWidth={9.2}
                renderStyle="plush"
                sparkleDensity={0.95}
                intensity={0.95 * (1 - flyP * 0.18)}
              />

              {/* Kuro Launching Joyfully in 3/4 Plush Profile Across the Frame Toward the Right Edge */}
              {!hideKuroActor && (
                <g
                  transform={`translate(${kuroX.toFixed(1)} ${kuroY.toFixed(1)}) scale(${kuroStretchX.toFixed(3)} ${kuroStretchY.toFixed(3)}) translate(${(-kuroX).toFixed(1)} ${(-kuroY).toFixed(1)})`}
                >
                  <ShowcaseKuroActor
                    x={kuroX}
                    y={kuroY}
                    scale={kuroScale}
                    t={t}
                    action="launch_burst"
                    localP={flyP}
                    yawDeg={lerp(12, 54, flyP)}
                    expression="excited"
                    renderStyle="plush"
                    showTrail={false}
                  />
                </g>
              )}
            </g>
          )}

          {/* Crisp Screen Flicker Spark Rays at 23.0–23.58s (b3: phone flickers as Kuro leaps off!) */}
          {isHalfBodySurprise && phoneFlare > 0.12 && (
            <g opacity={(phoneFlare * 0.85).toFixed(2)} pointerEvents="none">
              <rect x="-40" y="-40" width="440" height="720" fill="#E8FCFF" opacity={(phoneFlare * 0.08).toFixed(2)} />
              {[
                [-16, -18, -28, -28],
                [16, -18, 28, -28],
                [-20, -4, -34, -8],
                [20, -4, 34, -8],
                [0, -22, 0, -34],
              ].map(([x1, y1, x2, y2], idx) => (
                <line
                  key={idx}
                  x1={phoneStageX + x1}
                  y1={phoneStageY + y1}
                  x2={phoneStageX + x2}
                  y2={phoneStageY + y2}
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              ))}
            </g>
          )}
        </g>
      </g>

      {/* Authentic Paper Cardstock Grain */}
      <rect
        width="360"
        height="640"
        fill={`url(#paper-grain-tr-door-${uid})`}
        opacity="0.24"
        pointerEvents="none"
      />
    </g>
  );
};
