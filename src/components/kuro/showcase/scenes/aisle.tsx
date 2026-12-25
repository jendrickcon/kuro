import React from "react";
import {
  SHOWCASE_PALETTE,
  seededRand,
} from "@/lib/showcase/meet-kuro-showcase";
import {
  AISLE_DOOR_HEIGHT,
  AISLE_DOOR_WIDTH,
  AISLE_KURO_FEET_Y,
  AISLE_LEO_FEET_Y,
  AISLE_LEO_SCALE,
  AISLE_MAYA_FEET_Y,
  AISLE_MAYA_SCALE,
  AISLE_SEAT_BAY_WIDTH,
  CAR_BAY_WIDTH,
  CAR_END_BULKHEAD_WORLD_X,
  CAR_START_BULKHEAD_WORLD_X,
  computeChaseCamera,
  computePassengerReaction,
} from "@/lib/showcase/chase-camera";
import { computeAisleKuroChoreography } from "@/lib/showcase/kuro-showcase-director";
import {
  TRAIN_BAND,
  TRAIN_DEPTH_LANES,
  TRAIN_WALL,
  ceilingPanel,
  doorFloorMat,
  floorSeam,
  nearPlaneParallaxX,
  perspectiveFloorBandY,
  windowFloorSpill,
} from "@/lib/showcase/train-car-geometry";
import { ArtStyleDefs } from "@/components/kuro/studio/art-style-defs";
import { ArticulatedCharacter } from "../ArticulatedCharacter";
import { ShowcaseKuroActor } from "../ShowcaseFullBodyActor";
import { KuroMotionTrail } from "../KuroMotionTrail";
import { TrainWindowScenery } from "./TrainWindowScenery";
import { SeatedCommuter, StandingDoorCommuter } from "./TrainCommuters";
import {
  TrainBenchUnit,
  TrainDoorRouteSign,
  TrainMaterialDefs,
  TrainNearPlanePole,
  TrainOverheadHandrail,
} from "./TrainInteriorParts";
import type { ShowcaseSceneProps } from "./types";

interface DepthSortableItem {
  id: string;
  feetY: number;
  node: React.ReactNode;
}

/**
 * Enclosed Commuter Train Aisle Chase (b4–b5: 24–32s, Paper Cutout).
 * Built strictly on the revised Kuro Train Car Blueprint (`train-car-geometry.ts`) & 7-shot Chase Director:
 * - Revised depth lanes: wall/passengers (`354–356`, `1.05–1.06x`), far host Leo (`366`, `1.12x`),
 *   Kuro & Kuro's trail (`372`, `1.15x`), near host Maya (`378`, `1.19x`), near-camera max (`404`, `1.35x`).
 * - Visible floor capped strictly at <= 25% of frame height in EVERY directed shot!
 * - True `feetY` depth-sort (`items.sort((a, b) => a.feetY - b.feetY)`):
 *   passengers (354/356) -> Leo (366) -> Kuro's trail & Kuro (372) -> Maya (378) -> near-max lane (404),
 *   so Maya cleanly COVERS Kuro's streaming trail (and Kuro if passing behind her)!
 * - Far wall receives subtle optical Depth-of-Field blur; near-plane poles (wall bracket, cast shadow,
 *   specular highlight, 1.15x parallax), curved stitched woven seats, passengers, and hosts stay sharp!
 * - Strictly 1 dark orange-dot LED route display per door header max, ZERO signs in aisle walls!
 */
export const AisleScene: React.FC<ShowcaseSceneProps> = ({
  t,
  activeSpeaker,
  voiceEnergies,
  uid,
  hideKuroActor = false,
}) => {
  const cam = computeChaseCamera(t);
  const dir = cam.director;

  const strapBaseWhip = -14 * cam.sprintIntensity - dir.panSpeedBoost * 9;
  const strapOsc = Math.sin(t * 5.2) * (3.6 + cam.sprintIntensity * 4.0);

  // Align Bay 0 right after Left Car End Bulkhead (x = 56)
  const bayWorldOriginOffset = 56 - (CAR_BAY_WIDTH - AISLE_DOOR_WIDTH); // -498
  const firstBay = Math.floor((cam.camX - bayWorldOriginOffset - 260) / CAR_BAY_WIDTH);
  const visibleBays = [firstBay, firstBay + 1, firstBay + 2, firstBay + 3];
  const activeStopIdx = Math.min(4, Math.floor(cam.baysCovered * 1.8));

  const floorBackY = TRAIN_BAND.wallBase; // 346
  const doorTopY = TRAIN_WALL.doorTop; // 96
  const doorH = AISLE_DOOR_HEIGHT; // 250 (1.15 H!)
  const railY = TRAIN_WALL.railY; // 89 — poles END cleanly here!

  // 12-seat bay layout inside each 720px bay:
  const seatUnitW = 252;
  const seatUnit1X = 18;
  const centerPoleX = seatUnit1X + seatUnitW + 7; // 277
  const seatUnit2X = seatUnit1X + seatUnitW + 14; // 284
  const rightPoleX = seatUnit1X + AISLE_SEAT_BAY_WIDTH + 9; // 545
  const doorStartX = CAR_BAY_WIDTH - AISLE_DOOR_WIDTH; // 554..720 (166px)

  const seatSlotOffsets = [
    seatUnit1X + seatUnitW * (0.65 / 6),
    seatUnit1X + seatUnitW * (2.95 / 6),
    seatUnit1X + seatUnitW * (5.25 / 6),
    seatUnit2X + seatUnitW * (1.5 / 6),
    seatUnit2X + seatUnitW * (4.5 / 6),
  ];

  // 25.0–25.65s warm/cyan light sweep beam gliding left-to-right across the static opening car
  const sweepVisible = cam.lightSweepP > 0.01 && cam.lightSweepP < 0.99;
  const sweepX = -110 + cam.lightSweepP * 580;

  // Periodic moving station/tunnel light bands sweeping continuously across interior
  const tunnelLightPhase = (cam.camX * 1.45 + Math.max(0, t - 26) * 145) % 440;

  // Converging perspective floor seams & ceiling light panels anchored to world scroll
  const seamTile = 90;
  const seamModOffset = -((cam.camX % seamTile) + seamTile) % seamTile;
  const ceilTile = 120;
  const ceilModOffset = -((cam.camX % ceilTile) + ceilTile) % ceilTile;

  // Near-camera max lane (revised feetY = 404 -> 1.35x parallax!)
  const fgTile = 820;
  const fgOffset = -((cam.camera.foregroundParallaxPx % fgTile) + fgTile) % fgTile;
  const fgPoleScreenX = fgOffset + 640;

  // Car end bulkhead screen X coordinates
  const leftEndScreenX = CAR_START_BULKHEAD_WORLD_X - cam.camX;
  const rightEndScreenX = CAR_END_BULKHEAD_WORLD_X - cam.camX;

  // Subtle horizontal pan blur during fast director camera whip-pans
  const panBlurX = dir.panSpeedBoost > 0.22 ? (dir.panSpeedBoost - 0.22) * 3.4 : 0;

  /** Shared enclosed car-end bulkhead wall with metallic connecting gangway door */
  const renderCarEndBulkhead = (screenX: number, side: "left" | "right") => {
    const isLeft = side === "left";
    const x0 = isLeft ? screenX - 44 : screenX;
    return (
      <g transform={`translate(${x0.toFixed(1)} 0)`}>
        <rect x="0" y={TRAIN_BAND.ceilingBottom} width="102" height={floorBackY - TRAIN_BAND.ceilingBottom + 2} fill="#C6CFD9" />
        <rect x={isLeft ? "88" : "0"} y={TRAIN_BAND.ceilingBottom} width="14" height={floorBackY - TRAIN_BAND.ceilingBottom} fill="#9AA5B5" />
        <rect x="18" y={doorTopY} width="66" height={doorH} rx="3" fill="#A6B0BE" stroke="#6E7889" strokeWidth="2.4" />
        <rect x="33" y={doorTopY + 18} width="36" height="106" rx="9" fill="#323846" />
        <rect x="37" y={doorTopY + 22} width="28" height="98" rx="6" fill="#4C5568" />
        <rect x="42" y={doorTopY + 30} width="18" height="36" rx="3" fill="#FFE6B5" opacity="0.24" />
        <polygon points="39,118 52,118 37,172 37,154" fill="#FFFFFF" opacity="0.14" />
        <rect x="26" y={doorTopY + 144} width="50" height="6.5" rx="3" fill="#E3E8F0" stroke="#7A8496" strokeWidth="1" />
        <rect x="24" y={floorBackY - 16} width="54" height="5" rx="1.5" fill="#F4BE2A" opacity="0.88" />
        <rect x={isLeft ? "50" : "18"} y={TRAIN_WALL.routeSignTop + 2} width="34" height="16" rx="3" fill="#2E323D" />
        <text
          x={isLeft ? "67" : "35"}
          y={TRAIN_WALL.routeSignTop + 13}
          fill="#F5B862"
          fontSize="8.2"
          fontWeight="700"
          fontFamily="monospace"
          textAnchor="middle"
        >
          {isLeft ? "CAR 03" : "CAR 04"}
        </text>
        <polygon
          points={
            isLeft
              ? `100,${floorBackY} 0,${floorBackY} -60,640 16,640`
              : `0,${floorBackY} 102,${floorBackY} 180,640 86,640`
          }
          fill="#4A5463"
          opacity="0.34"
        />
      </g>
    );
  };

  // =========================================================================
  // BUILD UNIFIED DEPTH-SORTED SCENE ITEMS (STRICTLY SORTED BY feetY!)
  // Wall passengers (354..356) -> Far host Leo (366) -> Kuro & Trail (372)
  // -> Near host Maya (378) -> Near-camera max lane (404)
  // =========================================================================
  const depthItems: DepthSortableItem[] = [];

  // 1. Seated & Standing Passengers from all visible bays (feetY = 354 & 356!)
  visibleBays.forEach((bayIdx) => {
    const bayWorldX = bayIdx * CAR_BAY_WIDTH + bayWorldOriginOffset;
    const bayScreenX = bayWorldX - cam.camX;
    const standingPreset = Math.abs(bayIdx) % 2;
    const standingLocalX = standingPreset === 0 ? doorStartX + 94 : doorStartX + 40;
    const standReact = computePassengerReaction(
      bayWorldX + standingLocalX,
      cam.camX,
      cam.mayaScreenX,
      cam.kuroScreenX
    );
    const salarymanReact = computePassengerReaction(
      bayWorldX + seatSlotOffsets[0],
      cam.camX,
      cam.mayaScreenX,
      cam.kuroScreenX
    );
    const paperP = cam.sprintIntensity > 0.15 ? salarymanReact.paperDropP : 0;

    // Seated commuters (feetY = 354, scale ~1.05x wall!)
    seatSlotOffsets.forEach((slotX, si) => {
      const worldX = bayWorldX + slotX;
      const screenX = bayScreenX + slotX;
      if (screenX < -120 || screenX > 660) return;
      const commuterPreset = (Math.abs(bayIdx * 5) + si) % 6;
      const react = computePassengerReaction(worldX, cam.camX, cam.mayaScreenX, cam.kuroScreenX);
      depthItems.push({
        id: `seated-${bayIdx}-${si}`,
        feetY: TRAIN_DEPTH_LANES.seatedPassengerFeetY, // 354
        node: (
          <g key={`seated-${bayIdx}-${si}`} filter={`url(#paper-md-aisle-${uid})`}>
            <SeatedCommuter
              x={screenX}
              seatY={TRAIN_WALL.seatTop + 4}
              floorY={TRAIN_DEPTH_LANES.seatedPassengerFeetY}
              preset={commuterPreset}
              t={t}
              headTurnDeg={react.headTurnDeg}
              reactIntensity={react.reactIntensity}
              windGust={react.windGust}
              scale={1.86}
            />
          </g>
        ),
      });
    });

    // Fluttering dropped newspaper in wake of runners
    if (paperP > 0.02 && paperP < 0.99) {
      const px = bayScreenX + seatSlotOffsets[0] + 6 - paperP * 68;
      depthItems.push({
        id: `paper-${bayIdx}`,
        feetY: TRAIN_DEPTH_LANES.seatedPassengerFeetY + 1,
        node: (
          <g
            key={`paper-${bayIdx}`}
            transform={`translate(${px.toFixed(1)} ${(272 - Math.sin(paperP * Math.PI) * 44 + paperP * 36).toFixed(1)}) rotate(${(paperP * 210 - 18).toFixed(1)})`}
            opacity={(1 - Math.max(0, paperP - 0.72) * 3.5).toFixed(2)}
          >
            <rect x="-11" y="-14" width="22" height="28" rx="2" fill="#FAF5EA" stroke="#8C7B6B" strokeWidth="1.2" />
            <line x1="-7" y1="-8" x2="7" y2="-8" stroke="#2DAAB6" strokeWidth="2.4" />
            <line x1="-7" y1="-2" x2="6" y2="-2" stroke="#9C8B7A" strokeWidth="1.5" />
            <line x1="-7" y1="4" x2="7" y2="4" stroke="#9C8B7A" strokeWidth="1.5" />
          </g>
        ),
      });
    }

    // Standing door commuter (feetY = 356, exact blueprint "standing 1.06"!)
    const standScreenX = bayScreenX + standingLocalX;
    if (standScreenX > -120 && standScreenX < 660) {
      const nearRightPoleX = nearPlaneParallaxX(bayScreenX + rightPoleX, 1.15);
      depthItems.push({
        id: `standing-${bayIdx}`,
        feetY: TRAIN_DEPTH_LANES.standingDoorPassengerFeetY, // 356
        node: (
          <g key={`standing-${bayIdx}`} filter={`url(#paper-md-aisle-${uid})`}>
            <StandingDoorCommuter
              x={standScreenX}
              floorY={TRAIN_DEPTH_LANES.standingDoorPassengerFeetY}
              railY={railY}
              poleX={nearRightPoleX}
              preset={standingPreset}
              t={t}
              headTurnDeg={standReact.headTurnDeg}
              reactIntensity={standReact.reactIntensity}
              windGust={standReact.windGust}
              scale={1.96}
            />
          </g>
        ),
      });
    }
  });

  // 2. Far Host: Leo (feetY = 366 -> laneScale 1.120!)
  if (cam.leoVisible) {
    depthItems.push({
      id: "leo",
      feetY: AISLE_LEO_FEET_Y, // 366
      node: (
        <g key="leo" filter={`url(#paper-lg-aisle-${uid})`}>
          {/* Footstep dust puffs behind Leo */}
          {cam.leoGroundSpeed > 60 &&
            [0, 1].map((di) => {
              const p = (t * 4.2 + di * 0.45) % 1;
              const dx = cam.leoScreenX - 24 - p * 64;
              const dy = AISLE_LEO_FEET_Y - 5 - Math.sin(p * Math.PI) * 12;
              return (
                <circle
                  key={di}
                  cx={dx.toFixed(1)}
                  cy={dy.toFixed(1)}
                  r={(4.2 + p * 4.8).toFixed(1)}
                  fill="#FAF4E8"
                  opacity={((1 - p) * 0.36).toFixed(2)}
                />
              );
            })}
          <ArticulatedCharacter
            actorKey="leo"
            x={cam.leoScreenX}
            y={AISLE_LEO_FEET_Y}
            scale={AISLE_LEO_SCALE}
            t={t}
            action="run_chase"
            view="side"
            facing={1}
            phase={0.9}
            groundSpeed={cam.leoGroundSpeed}
            worldDistancePx={cam.leoWorldDistancePx}
            styleMode="paper"
            isSpeaking={activeSpeaker === "Leo" || (voiceEnergies ? voiceEnergies.leo >= 0.09 : false)}
            voiceEnergy={voiceEnergies?.leo}
          />
        </g>
      ),
    });
  }

  // 3. Kuro's Volumetric Tapered Alpha-Fading Trail (feetY = 372 — STRICTLY BETWEEN Leo 366 & Maya 378 so Maya COVERS it!)
  if ((cam.sprintIntensity > 0.08 || t >= 27.42) && cam.kuroOpacity > 0.05) {
    const trailIntensity = Math.max(0.32, cam.sprintIntensity * 0.96) * cam.kuroOpacity;
    const trailLen = 220 + cam.sprintIntensity * 95;
    depthItems.push({
      id: "kuro-trail",
      feetY: AISLE_KURO_FEET_Y, // 372
      node: (
        <g key="kuro-trail">
          <KuroMotionTrail
            headX={cam.kuroScreenX - 12}
            headY={cam.kuroScreenY + 2}
            tailX={cam.kuroScreenX - trailLen}
            tailY={cam.kuroScreenY + 14}
            ctrlX={cam.kuroScreenX - trailLen * 0.48}
            ctrlY={cam.kuroScreenY + Math.sin(t * 6.8) * 14}
            t={t}
            maxHalfWidth={9.5}
            renderStyle="plush"
            sparkleDensity={1.0}
            intensity={trailIntensity}
          />
        </g>
      ),
    });
  }

  // 4. Kuro Himself (hidden cleanly when real 3D Three.js Kuro overlay is active; smooth fallback otherwise!)
  if (!hideKuroActor && cam.kuroOpacity > 0.02) {
    const choreo = computeAisleKuroChoreography(t);
    depthItems.push({
      id: "kuro",
      feetY: AISLE_KURO_FEET_Y, // 372
      node: (
        <g
          key="kuro"
          filter={`url(#paper-lg-aisle-${uid})`}
          opacity={cam.kuroOpacity.toFixed(2)}
        >
          <ShowcaseKuroActor
            x={cam.kuroScreenX}
            y={cam.kuroScreenY}
            scale={0.98}
            t={t}
            action={choreo.action}
            localP={choreo.localP}
            expression={choreo.expression}
            yawDeg={choreo.yawDeg}
            pitchDeg={choreo.pitchDeg}
            rotation={choreo.rollDeg}
            renderStyle="plush"
            showTrail={false}
          />
        </g>
      ),
    });
  }

  // 5. Near Host: Maya (feetY = 378 -> laneScale 1.193, COVERS Kuro & Kuro's trail cleanly!)
  if (cam.mayaVisible) {
    depthItems.push({
      id: "maya",
      feetY: AISLE_MAYA_FEET_Y, // 378
      node: (
        <g key="maya" filter={`url(#paper-lg-aisle-${uid})`}>
          {cam.mayaGroundSpeed > 60 &&
            [0, 1].map((di) => {
              const p = (t * 4.5 + di * 0.5) % 1;
              const dx = cam.mayaScreenX - 24 - p * 66;
              const dy = AISLE_MAYA_FEET_Y - 5 - Math.sin(p * Math.PI) * 14;
              return (
                <circle
                  key={di}
                  cx={dx.toFixed(1)}
                  cy={dy.toFixed(1)}
                  r={(4.4 + p * 5.0).toFixed(1)}
                  fill="#FAF4E8"
                  opacity={((1 - p) * 0.38).toFixed(2)}
                />
              );
            })}
          <ArticulatedCharacter
            actorKey="maya"
            x={cam.mayaScreenX}
            y={AISLE_MAYA_FEET_Y}
            scale={AISLE_MAYA_SCALE}
            t={t}
            action="run_chase"
            view="side"
            facing={1}
            phase={2.8}
            groundSpeed={cam.mayaGroundSpeed}
            worldDistancePx={cam.mayaWorldDistancePx}
            styleMode="paper"
            isSpeaking={activeSpeaker === "Maya" || (voiceEnergies ? voiceEnergies.maya >= 0.09 : false)}
            voiceEnergy={voiceEnergies?.maya}
          />
        </g>
      ),
    });
  }

  // 6. Near-Camera Max Lane (revised feetY = 404 -> max laneScale 1.35!)
  if (cam.sprintIntensity > 0.06 && fgPoleScreenX > -40 && fgPoleScreenX < 420) {
    depthItems.push({
      id: "near-fg-pole",
      feetY: TRAIN_DEPTH_LANES.foregroundFeetY, // 404 (1.35 max!)
      node: (
        <g
          key="near-fg-pole"
          filter={`url(#tr-fg-blur-aisle-${uid})`}
          opacity={(0.55 * cam.sprintIntensity).toFixed(2)}
          pointerEvents="none"
        >
          <rect
            x={fgPoleScreenX.toFixed(1)}
            y="-220"
            width="13"
            height="860"
            fill={`url(#tr-pole-vert-aisle-${uid})`}
          />
        </g>
      ),
    });
  }

  // STRICT BACK-TO-FRONT DEPTH SORT BY feetY!
  depthItems.sort((a, b) => a.feetY - b.feetY);

  return (
    <g>
      <ArtStyleDefs uid={`aisle-${uid}`} artStyle="paper-cutout" />
      <TrainMaterialDefs uid={`aisle-${uid}`} panBlurX={panBlurX} />
      <defs>
        <linearGradient id={`ai-sweep-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4FE3F0" stopOpacity="0" />
          <stop offset="42%" stopColor="#7CF2F8" stopOpacity="0.28" />
          <stop offset="56%" stopColor="#FFF5D4" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#FFE6A8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`ai-ceil-vault-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94A0B2" />
          <stop offset="55%" stopColor="#B4BECD" />
          <stop offset="100%" stopColor="#C4CDD9" />
        </linearGradient>
        <clipPath id={`ai-win-band-${uid}`}>
          <rect x="-180" y="96" width="940" height="156" />
        </clipPath>
      </defs>

      {/* Full Overscan Vaulted Ceiling & Interior Base */}
      <rect x="-240" y="-280" width="1020" height="960" fill="#B4BECD" />

      {/* 7-SHOT CHASE DIRECTOR CAMERA + SUBTLE FOOTFALL HANDHELD SHAKE */}
      <g
        transform={`${dir.svgTransform} translate(${cam.shakeX.toFixed(2)} ${cam.shakeY.toFixed(2)})`}
        filter={panBlurX > 0.15 ? `url(#tr-pan-blur-aisle-${uid})` : undefined}
      >
        {/* ================================================================= */}
        {/* FAR PLANE: OUTSIDE SKYLINE, CEILING COVE & FAR WALL (SUBTLE DOF!) */}
        {/* ================================================================= */}
        <g filter={`url(#tr-wall-dof-aisle-${uid})`}>
          {/* LAYER 1: SHARED OUTSIDE-THE-TRAIN SUNSET SKYLINE */}
          <g clipPath={`url(#ai-win-band-${uid})`}>
            <TrainWindowScenery
              uid={`aisle-main-${uid}`}
              x={-180}
              y={96}
              width={940}
              height={156}
              scrollPx={cam.camera.backgroundParallaxPx}
              showGlint={false}
            />
          </g>

          {/* LAYER 2: ENCLOSED VAULTED CEILING COVE WITH CONVERGING PERSPECTIVE LIGHT PANELS */}
          <g>
            <rect x="-220" y="-260" width="980" height={TRAIN_BAND.ceilingBottom + 260} fill={`url(#ai-ceil-vault-${uid})`} />
            {/* Longitudinal Overhead Curved Roof Trim & HVAC Louver Grilles */}
            <rect x="-220" y="-110" width="980" height="6" fill="#8C97A8" opacity="0.55" />
            <rect x="-220" y="-24" width="980" height="4" fill="#9AA5B6" opacity="0.65" />
            {[-180, -60, 60, 180, 300, 420, 540, 660].map((cx) => {
              const px = cx + ceilModOffset;
              return (
                <g key={cx}>
                  <polygon points={ceilingPanel(px, 36, 180, -240)} fill="#98A3B4" />
                  <polygon points={ceilingPanel(px, 31, 180, -240)} fill="#FFECC4" />
                  <polygon points={ceilingPanel(px, 23, 180, -240)} fill="#FFF8E2" />
                </g>
              );
            })}
            {[-240, -120, 0, 120, 240, 360, 480, 600, 720].map((sx) => {
              const px = sx + ceilModOffset;
              const k = (TRAIN_BAND.horizon - -240) / (TRAIN_BAND.horizon - TRAIN_BAND.ceilingBottom);
              const tx = TRAIN_BAND.vanishingX + (px - TRAIN_BAND.vanishingX) * k;
              return (
                <line
                  key={sx}
                  x1={px.toFixed(1)}
                  y1={TRAIN_BAND.ceilingBottom}
                  x2={tx.toFixed(1)}
                  y2="-240"
                  stroke="#8692A3"
                  strokeWidth="1.25"
                  opacity="0.48"
                />
              );
            })}
            <rect x="-220" y={TRAIN_BAND.ceilingBottom - 3} width="980" height="4" fill="#9CA7B8" />
          </g>

          {/* LAYER 3: FAR WALL PANELS, PANORAMIC WINDOWS, DOUBLE DOORS & SINGLE DOOR ROUTE SIGN */}
          {visibleBays.map((bayIdx) => {
            const bayWorldX = bayIdx * CAR_BAY_WIDTH + bayWorldOriginOffset;
            const bayScreenX = bayWorldX - cam.camX;
            return (
              <g key={`wall-${bayIdx}`} transform={`translate(${bayScreenX.toFixed(1)} 0)`} filter={`url(#paper-sm-aisle-${uid})`}>
                {/* Upper Wall Header (58..122) & Lower Wall Panel (224..346) — ZERO AISLE-WALL SIGNS! */}
                <rect x="0" y={TRAIN_WALL.ceiling} width={doorStartX} height={TRAIN_WALL.windowTop - TRAIN_WALL.ceiling} fill="#DCE2EA" />
                <rect x="0" y={TRAIN_WALL.windowSill} width={doorStartX} height={floorBackY - TRAIN_WALL.windowSill} fill="#DCE2EA" />
                {/* Subtle Wall Seam Mouldings */}
                <line x1="277" y1={TRAIN_WALL.ceiling} x2="277" y2={floorBackY} stroke="#C2CBD7" strokeWidth="1.2" opacity="0.6" />
                {/* Left, Center & Right Window Pillars */}
                <rect x="0" y={TRAIN_WALL.windowTop - 2} width="24" height={TRAIN_WALL.windowSill - TRAIN_WALL.windowTop + 4} fill="#DCE2EA" />
                <rect x="266" y={TRAIN_WALL.windowTop - 2} width="24" height={TRAIN_WALL.windowSill - TRAIN_WALL.windowTop + 4} fill="#DCE2EA" />
                <rect x="532" y={TRAIN_WALL.windowTop - 2} width="22" height={TRAIN_WALL.windowSill - TRAIN_WALL.windowTop + 4} fill="#DCE2EA" />

                {/* Twin 6-Seat Panoramic Window Gaskets & Specular Glints (y = 122..224!) */}
                {[
                  { x: 24, w: 242 },
                  { x: 290, w: 242 },
                ].map((win, wi) => (
                  <g key={wi}>
                    <polygon
                      points={`${win.x + 30},${TRAIN_WALL.windowTop} ${win.x + 76},${TRAIN_WALL.windowTop} ${win.x + 18},${TRAIN_WALL.windowSill} ${win.x + 2},${TRAIN_WALL.windowSill}`}
                      fill="#FFFFFF"
                      opacity="0.16"
                    />
                    <polygon
                      points={`${win.x + 150},${TRAIN_WALL.windowTop} ${win.x + 178},${TRAIN_WALL.windowTop} ${win.x + 122},${TRAIN_WALL.windowSill} ${win.x + 104},${TRAIN_WALL.windowSill}`}
                      fill="#FFFFFF"
                      opacity="0.11"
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

                {/* UNIFIED SUBWAY DOUBLE DOOR (166x250 = 1.15 H) + AT MOST ONE ROUTE SIGN PER DOOR HEADER! */}
                <g transform={`translate(${doorStartX} 0)`}>
                  <rect x="0" y={TRAIN_WALL.ceiling} width={AISLE_DOOR_WIDTH} height={doorTopY - TRAIN_WALL.ceiling} fill="#DCE2EA" />

                  <TrainDoorRouteSign x={12} width={AISLE_DOOR_WIDTH - 24} activeStopIdx={activeStopIdx} />

                  <rect x="0" y={doorTopY - 3} width={AISLE_DOOR_WIDTH} height="22" fill="#9DA6B4" />
                  <rect x="4" y={doorTopY} width={AISLE_DOOR_WIDTH - 8} height="18" fill={`url(#tr-door-steel-aisle-${uid})`} />
                  <rect x="0" y={doorTopY + 18} width="16" height="116" fill="#9DA6B4" />
                  <rect x="4" y={doorTopY + 18} width="12" height="116" fill={`url(#tr-door-steel-aisle-${uid})`} />
                  <rect x="74" y={doorTopY + 18} width="18" height="116" fill={`url(#tr-door-steel-aisle-${uid})`} />
                  <rect x={AISLE_DOOR_WIDTH - 16} y={doorTopY + 18} width="16" height="116" fill="#9DA6B4" />
                  <rect x={AISLE_DOOR_WIDTH - 16} y={doorTopY + 18} width="12" height="116" fill={`url(#tr-door-steel-aisle-${uid})`} />
                  <rect x="0" y={doorTopY + 132} width={AISLE_DOOR_WIDTH} height={doorH - 132} fill="#9DA6B4" />
                  <rect x="4" y={doorTopY + 132} width={AISLE_DOOR_WIDTH - 8} height={doorH - 132} fill={`url(#tr-door-steel-aisle-${uid})`} />
                  <rect x={AISLE_DOOR_WIDTH * 0.5 - 3.5} y={doorTopY} width="7" height={doorH} fill="#323845" />
                  <rect x={AISLE_DOOR_WIDTH * 0.5 - 0.8} y={doorTopY} width="1.6" height={doorH} fill="#1F232C" />
                  <rect x="55" y={doorTopY + 148} width="9.5" height="26" rx="4.75" fill="#8992A2" />
                  <rect x="57" y={doorTopY + 151} width="5.5" height="20" rx="2.75" fill="#A9B2C0" />
                  <rect x={AISLE_DOOR_WIDTH - 64.5} y={doorTopY + 148} width="9.5" height="26" rx="4.75" fill="#8992A2" />
                  <rect x={AISLE_DOOR_WIDTH - 62.5} y={doorTopY + 151} width="5.5" height="20" rx="2.75" fill="#A9B2C0" />
                  <rect x="16" y={doorTopY + 18} width="58" height="114" rx="13" fill="none" stroke="#353B48" strokeWidth="4.2" />
                  <rect x={AISLE_DOOR_WIDTH - 74} y={doorTopY + 18} width="58" height="114" rx="13" fill="none" stroke="#353B48" strokeWidth="4.2" />
                  <polygon
                    points={`22,${doorTopY + 20} 46,${doorTopY + 20} 18,${doorTopY + 86} 18,${doorTopY + 62}`}
                    fill="#FFFFFF"
                    opacity="0.16"
                  />
                </g>
              </g>
            );
          })}

          {/* CAR END BULKHEAD WALLS WITH CONNECTING DOORS AT BOTH ENDS OF THE CHASE STRIP! */}
          {leftEndScreenX > -160 && leftEndScreenX < 620 && renderCarEndBulkhead(leftEndScreenX, "left")}
          {rightEndScreenX > -160 && rightEndScreenX < 660 && renderCarEndBulkhead(rightEndScreenX, "right")}
        </g>

        {/* ================================================================= */}
        {/* PERSPECTIVE METRO FLOOR (CAPPED STRICTLY AT <= 25% OF EVERY SHOT!) */}
        {/* ================================================================= */}
        <g>
          <rect
            x="-220"
            y={floorBackY}
            width="980"
            height={TRAIN_BAND.floorBottom - floorBackY + 40}
            fill={`url(#tr-floor-aisle-${uid})`}
          />
          {[-180, -90, 0, 90, 180, 270, 360, 450, 540, 630, 720].map((fx) => {
            const s = floorSeam(fx + seamModOffset);
            return (
              <line
                key={fx}
                x1={s.x1.toFixed(1)}
                y1={s.y1}
                x2={s.x2.toFixed(1)}
                y2={s.y2}
                stroke="#4F5A6A"
                strokeWidth="1.25"
                opacity="0.44"
              />
            );
          })}
          {[0.12, 0.26, 0.42, 0.6, 0.8].map((r) => {
            const fy = perspectiveFloorBandY(r);
            return (
              <line
                key={r}
                x1="-220"
                y1={fy.toFixed(1)}
                x2="760"
                y2={fy.toFixed(1)}
                stroke="#4F5A6A"
                strokeWidth="1.1"
                opacity="0.34"
              />
            );
          })}
          {/* Warm Sunset Window Light Spills & Door Mats */}
          {visibleBays.map((bayIdx) => {
            const bayWorldX = bayIdx * CAR_BAY_WIDTH + bayWorldOriginOffset;
            const bayScreenX = bayWorldX - cam.camX;
            return (
              <g key={`floor-bay-${bayIdx}`}>
                <polygon points={windowFloorSpill(24 + bayScreenX, 266 + bayScreenX, 515)} fill="#FFE4AD" opacity="0.14" />
                <polygon points={windowFloorSpill(290 + bayScreenX, 532 + bayScreenX, 515)} fill="#FFE4AD" opacity="0.14" />
                <polygon points={doorFloorMat(doorStartX + 4 + bayScreenX, CAR_BAY_WIDTH - 4 + bayScreenX, 396)} fill="#464D5B" />
              </g>
            );
          })}
          <rect x="-220" y={floorBackY - 2} width="1020" height="4" fill="#525D6B" />
        </g>

        {/* DARK SOFT AMBIENT-OCCLUSION GRADIENTS AT WALL-CEILING & WALL-FLOOR CORNERS */}
        <rect x="-220" y={TRAIN_BAND.ceilingBottom} width="1020" height="24" fill={`url(#tr-ao-ceil-aisle-${uid})`} pointerEvents="none" />
        <rect x="-220" y={floorBackY - 22} width="1020" height="22" fill={`url(#tr-ao-wallbase-aisle-${uid})`} pointerEvents="none" />
        <rect x="-220" y={floorBackY} width="1020" height="22" fill={`url(#tr-ao-floorbase-aisle-${uid})`} pointerEvents="none" />

        {/* ================================================================= */}
        {/* NEAR PLANE (RAZOR SHARP!): CURVED STITCHED WOVEN SEATS + 1.15x    */}
        {/* PARALLAX POLES (WALL BRACKETS, CAST SHADOWS, SPECULAR HIGHLIGHT)  */}
        {/* ================================================================= */}
        <g filter={`url(#paper-md-aisle-${uid})`}>
          {/* Upholstered 12-Seat Benches (Curved cushions, highlight/shadow, stitched seams, fabric weave, metal frame) */}
          {visibleBays.map((bayIdx) => {
            const bayWorldX = bayIdx * CAR_BAY_WIDTH + bayWorldOriginOffset;
            const bayScreenX = bayWorldX - cam.camX;
            return (
              <g key={`benches-${bayIdx}`} transform={`translate(${bayScreenX.toFixed(1)} 0)`}>
                <TrainBenchUnit x={seatUnit1X} width={seatUnitW} seatCount={6} uid={`aisle-${uid}`} />
                <TrainBenchUnit x={seatUnit2X} width={seatUnitW} seatCount={6} uid={`aisle-${uid}`} />
              </g>
            );
          })}

          {/* Continuous 3D Overhead Handrail at y = 89 with Cast Wall Shadow */}
          <TrainOverheadHandrail x={-220} width={1020} uid={`aisle-${uid}`} />

          {/* Near-Plane Vertical Poles (1.15x Parallax!) & Swinging Grab Straps */}
          {visibleBays.map((bayIdx) => {
            const bayWorldX = bayIdx * CAR_BAY_WIDTH + bayWorldOriginOffset;
            const bayScreenX = bayWorldX - cam.camX;
            return (
              <g key={`near-poles-${bayIdx}`}>
                {/* Swinging Grab Straps Moving in the 1.15x Near Handrail Plane (y = 89 -> 135) */}
                {[62, 126, 190, 244, 330, 394, 458, 514].map((sx, idx) => {
                  const strapNearX = nearPlaneParallaxX(bayScreenX + sx, 1.15);
                  if (strapNearX < -220 || strapNearX > 760) return null;
                  return (
                    <g
                      key={sx}
                      transform={`translate(${strapNearX.toFixed(1)} ${railY + 2}) rotate(${(strapBaseWhip + strapOsc + idx * 1.4).toFixed(1)})`}
                    >
                      <rect x="-1.6" y="0" width="3.2" height="26" rx="1.5" fill="#D69A12" />
                      <polygon
                        points="0,24 -9,44 9,44"
                        fill="none"
                        stroke="#F7C93B"
                        strokeWidth="3.2"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                })}

                {/* 3D Vertical Grab Poles with Wall Brackets, Cast Wall Shadows & 1.15x Parallax! */}
                {[12, centerPoleX, rightPoleX].map((px) => {
                  const wallX = bayScreenX + px;
                  if (wallX < -220 || wallX > 760) return null;
                  return (
                    <TrainNearPlanePole
                      key={px}
                      wallScreenX={wallX}
                      parallaxFactor={1.15}
                      uid={`aisle-${uid}`}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* MOVING STATION / TUNNEL LIGHT BANDS SWEEPING CONTINUOUSLY OVER INTERIOR */}
        <g opacity="0.11" pointerEvents="none">
          {[0, 220].map((off) => {
            const bx = 460 - ((tunnelLightPhase + off) % 440) - 80;
            return (
              <polygon
                key={off}
                points={`${bx.toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(bx + 68).toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(bx + 12).toFixed(1)},${TRAIN_BAND.floorBottom} ${(bx - 56).toFixed(1)},${TRAIN_BAND.floorBottom}`}
                fill="#FFF5D6"
              />
            );
          })}
        </g>

        {/* 25.0–25.65s Warm/Cyan Light Sweep Cueing Kuro's Look-Back & Takeoff! */}
        {sweepVisible && (
          <polygon
            points={`${(sweepX + 42).toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(sweepX + 168).toFixed(1)},${TRAIN_BAND.ceilingBottom} ${(sweepX + 90).toFixed(1)},640 ${(sweepX - 36).toFixed(1)},640`}
            fill={`url(#ai-sweep-${uid})`}
            pointerEvents="none"
          />
        )}

        {/* ================================================================= */}
        {/* UNIFIED DEPTH-SORTED ACTORS & KURO TRAIL (SORTED BY feetY!)       */}
        {/* Passengers (354/356) -> Leo (366) -> Kuro + Trail (372)           */}
        {/* -> Maya (378) -> Near-camera max lane (404)                       */}
        {/* ================================================================= */}
        <g>{depthItems.map((item) => item.node)}</g>
      </g>

      {/* SCREEN-SPACE FOREGROUND SPEED LINES (BOOSTED DURING FAST CAMERA PANS!) */}
      {(cam.sprintIntensity > 0.05 || dir.panSpeedBoost > 0.1) && (
        <g opacity={Math.min(0.62, cam.sprintIntensity * 0.34 + dir.panSpeedBoost * 0.44).toFixed(2)} pointerEvents="none">
          <g transform={`translate(${cam.speedLinesOffsetX.toFixed(1)} 0)`}>
            {[0, 240, 480].map((off) => (
              <g key={off} transform={`translate(${off} 0)`}>
                {[
                  { x: 12, y: 74, w: 72, h: 2.2, col: "#FAF7F2" },
                  { x: 118, y: 152, w: 96, h: 2.5, col: "#FFE6B8" },
                  { x: 46, y: 318, w: 80, h: 2.0, col: SHOWCASE_PALETTE.cyan },
                  { x: 162, y: 454, w: 92, h: 2.5, col: "#FAF7F2" },
                  { x: 24, y: 534, w: 110, h: 2.6, col: "#FFF3D1" },
                ].map((ln, idx) => (
                  <rect
                    key={`${off}-${idx}`}
                    x={ln.x + seededRand(idx * 17) * 14}
                    y={ln.y}
                    width={ln.w * (1 + dir.panSpeedBoost * 0.5)}
                    height={ln.h}
                    rx={ln.h / 2}
                    fill={ln.col}
                  />
                ))}
              </g>
            ))}
          </g>
        </g>
      )}

      {/* Authentic Paper Cardstock Grain */}
      <rect
        x="-50"
        y="-40"
        width="460"
        height="720"
        fill={`url(#paper-grain-aisle-${uid})`}
        opacity="0.24"
        pointerEvents="none"
      />
    </g>
  );
};
