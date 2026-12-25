import React from "react";
import {
  CEILING_Y_BOT,
  CEILING_Y_TOP,
  OPENING_CENTER_Z,
  OPENING_HALF_D,
  OPENING_HALF_W,
  ceilingPolyPts,
  computeCeilingActorsState,
  computeCeilingGeometry,
  computeCeilingSkyState,
  projectCeilingPoint,
  projectCeilingPolygon,
  resolveCeilingOpenerCamera,
  type CeilingHostRiseState,
} from "@/lib/showcase/ceiling-opener";
import {
  SHOWCASE_PALETTE,
  clamp,
  lerp,
  rangeProgress,
  seededRand,
  smoothstep,
} from "@/lib/showcase/meet-kuro-showcase";

/**
 * Renders the 4-layer parallax sky (L0 sunlit blue -> dusk -> navy -> black,
 * L1 far cloud banks, L2 mid rushing clouds, L3 near cloud streaks + edge speed lines,
 * warm solar lens glare, twinkling stars, and pixel dither).
 */
export const CeilingOpenerSkyBackdrop: React.FC<{
  t: number;
  uid: string;
}> = ({ t, uid }) => {
  const sky = computeCeilingSkyState(t);

  return (
    <g>
      <defs>
        <linearGradient id={`co-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sky.skyTopHex} />
          <stop offset="56%" stopColor={sky.skyMidHex} />
          <stop offset="100%" stopColor={sky.skyHorizonHex} />
        </linearGradient>
        <radialGradient id={`co-sun-${uid}`} cx="50%" cy="22%" r="48%">
          <stop offset="0%" stopColor="#FFFDF2" stopOpacity="0.95" />
          <stop offset="28%" stopColor="#FFE8A8" stopOpacity="0.58" />
          <stop offset="65%" stopColor="#8BD8FF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`co-neb-${uid}`} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#4FE3F0" stopOpacity="0.18" />
          <stop offset="58%" stopColor="#5D48C8" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#060814" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* L0: Full Atmospheric Sky Gradient (Blue -> Dusk -> Navy -> Deep Space) */}
      <rect x="-40" y="-40" width="440" height="720" fill={`url(#co-sky-${uid})`} />
      {sky.starOpacity > 0.02 && (
        <rect
          x="-40"
          y="-40"
          width="440"
          height="720"
          fill={`url(#co-neb-${uid})`}
          opacity={sky.starOpacity.toFixed(2)}
        />
      )}

      {/* L1: Far Cloud Banks (scale 1.0 -> 1.6, gentle vertical parallax) */}
      {sky.L1.opacity > 0.02 && (
        <g
          opacity={sky.L1.opacity.toFixed(2)}
          transform={`translate(180 ${(190 + sky.L1.y).toFixed(1)}) scale(${sky.L1.scale.toFixed(3)}) translate(-180 -190)`}
        >
          <g fill="#E6F4FF" opacity="0.68">
            <ellipse cx="92" cy="184" rx="76" ry="26" />
            <ellipse cx="144" cy="176" rx="54" ry="24" />
            <ellipse cx="268" cy="196" rx="82" ry="28" />
            <ellipse cx="222" cy="188" rx="48" ry="20" />
            <ellipse cx="180" cy="248" rx="94" ry="24" />
          </g>
          <g fill="#FFFFFF" opacity="0.58">
            <ellipse cx="100" cy="178" rx="56" ry="18" />
            <ellipse cx="256" cy="190" rx="58" ry="19" />
            <ellipse cx="176" cy="242" rx="68" ry="15" />
          </g>
        </g>
      )}

      {/* L2: Mid Soft Fluffy Clouds Rushing Past (~2x L1 speed, scale 1.0 -> 2.2) */}
      {sky.L2.opacity > 0.02 && (
        <g
          opacity={sky.L2.opacity.toFixed(2)}
          transform={`translate(180 ${(210 + sky.L2.y).toFixed(1)}) scale(${sky.L2.scale.toFixed(3)}) translate(-180 -210)`}
        >
          <g fill="#FFFFFF" opacity="0.86">
            <ellipse cx="64" cy="146" rx="58" ry="24" />
            <ellipse cx="98" cy="138" rx="36" ry="20" />
            <ellipse cx="294" cy="166" rx="64" ry="26" />
            <ellipse cx="258" cy="158" rx="40" ry="20" />
            <ellipse cx="178" cy="108" rx="52" ry="18" />
            <ellipse cx="122" cy="254" rx="62" ry="22" />
            <ellipse cx="246" cy="272" rx="58" ry="21" />
          </g>
          <g fill="#C9E3FA" opacity="0.46">
            <ellipse cx="66" cy="156" rx="48" ry="12" />
            <ellipse cx="292" cy="176" rx="54" ry="13" />
            <ellipse cx="122" cy="264" rx="48" ry="10" />
          </g>
        </g>
      )}

      {/* L3: Near Cloud Streaks & High-Speed Edge Wind Lines (Fastest: scale 1.0 -> 3.0) */}
      {sky.L3.opacity > 0.02 && (
        <g opacity={sky.L3.opacity.toFixed(2)}>
          {/* Soft fast cloud wisps whipping past outer frame edges */}
          <g
            transform={`translate(180 ${(240 + sky.L3.y * 0.45).toFixed(1)}) scale(${lerp(1.0, 2.35, sky.rise).toFixed(3)}) translate(-180 -240)`}
          >
            <ellipse cx="24" cy="140" rx="22" ry="64" fill="#FFFFFF" opacity="0.42" />
            <ellipse cx="336" cy="168" rx="24" ry="72" fill="#FFFFFF" opacity="0.42" />
            <ellipse cx="42" cy="340" rx="18" ry="56" fill="#EBF8FF" opacity="0.34" />
            <ellipse cx="318" cy="312" rx="19" ry="58" fill="#EBF8FF" opacity="0.34" />
          </g>
          {/* Crisp radial-vertical speed lines hugging the left & right edges */}
          {[18, 36, 52, 308, 324, 342].map((sx, si) => {
            const scrollY = (((si * 137 + t * 540) % 720) - 60);
            const len = 48 + (si % 3) * 28;
            return (
              <line
                key={sx}
                x1={sx}
                y1={scrollY.toFixed(1)}
                x2={sx}
                y2={(scrollY + len).toFixed(1)}
                stroke="#FFFFFF"
                strokeWidth={si % 2 === 0 ? "2" : "1.2"}
                strokeLinecap="round"
                opacity="0.52"
              />
            );
          })}
        </g>
      )}

      {/* Warm Sun Lens Glare & Subtle Flare Rings Near Zenith When Opening Widens */}
      {sky.sunGlareOpacity > 0.02 && (
        <g opacity={sky.sunGlareOpacity.toFixed(2)} pointerEvents="none">
          <rect x="0" y="0" width="360" height="420" fill={`url(#co-sun-${uid})`} />
          <circle cx="180" cy="128" r="24" fill="#FFFDF5" opacity="0.62" />
          <circle cx="180" cy="128" r="46" fill="none" stroke="#FFEBB5" strokeWidth="1.5" opacity="0.4" />
          <circle cx="204" cy="212" r="14" fill="#9EE8FF" opacity="0.22" />
          <circle cx="162" cy="276" r="20" fill="#FFE6A3" opacity="0.18" />
        </g>
      )}

      {/* Twinkling Starfield Fading In Across 45.6..46.6s */}
      {sky.starOpacity > 0.01 && (
        <g shapeRendering="crispEdges" opacity={sky.starOpacity.toFixed(2)}>
          {Array.from({ length: 48 }, (_, i) => {
            const sx = Math.round((seededRand(i * 17 + 3) * 352) / 4) * 4;
            const depth = 0.55 + (i % 3) * 0.35;
            const sy =
              Math.round(
                ((((seededRand(i * 29 + 11) * 620 + sky.rise * 180 * depth) % 640) + 640) % 640) / 4
              ) * 4;
            const sz = i % 9 === 0 ? 6 : i % 3 === 0 ? 4 : 2;
            const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 7.5 + i * 1.9));
            const col =
              i % 6 === 0
                ? SHOWCASE_PALETTE.cyan
                : i % 5 === 0
                  ? SHOWCASE_PALETTE.gold
                  : "#FAF7F2";
            return (
              <rect
                key={i}
                x={sx}
                y={sy}
                width={sz}
                height={sz}
                fill={col}
                opacity={tw.toFixed(2)}
              />
            );
          })}
        </g>
      )}

      {/* Subtle Checkerboard Pixel Dither Sweep In Final 0.4s (46.2..46.6s) */}
      {sky.ditherOpacity > 0.02 && (
        <g shapeRendering="crispEdges" opacity={(sky.ditherOpacity * 0.28).toFixed(2)} pointerEvents="none">
          {Array.from({ length: 18 }, (_, i) => {
            const bx = ((i * 53) % 30) * 12;
            const by = ((i * 37) % 52) * 12;
            return <rect key={i} x={bx} y={by} width="12" height="12" fill="#0B0F26" />;
          })}
        </g>
      )}
    </g>
  );
};

/**
 * Renders the true 3D perspective ceiling grid, 0.25m-thick stationary opening walls,
 * 0.25m-thick sliding hatch halves (sliding APART along X, NEVER rotating!),
 * bright top highlight edges, dark gap seam, dust puffs, drifting acoustic chips,
 * and volumetric sunlight shaft pouring into the room.
 */
export const CeilingOpener3DStructure: React.FC<{
  t: number;
  uid: string;
}> = ({ t, uid }) => {
  const cam = resolveCeilingOpenerCamera(t);
  // Once camera has ascended completely above the 3.0m ceiling slab, skip rendering ceiling geometry
  if (cam.camY >= CEILING_Y_TOP + 0.04) return null;

  const geom = computeCeilingGeometry(t);
  const sky = computeCeilingSkyState(t);

  // Volumetric light shaft polygon connecting the open skylight slit down into the room
  const zNear = OPENING_CENTER_Z - OPENING_HALF_D;
  const zFar = OPENING_CENTER_Z + OPENING_HALF_D;
  const gapHalfX = Math.max(0.04, Math.min(OPENING_HALF_W, geom.slideM));
  const shaftTopL = projectCeilingPoint(-gapHalfX, CEILING_Y_TOP, zFar, cam);
  const shaftTopR = projectCeilingPoint(gapHalfX, CEILING_Y_TOP, zFar, cam);
  const shaftBotR = projectCeilingPoint(gapHalfX * 2.1, 0.2, zFar + 0.8, cam);
  const shaftBotL = projectCeilingPoint(-gapHalfX * 2.1, 0.2, zFar + 0.8, cam);

  return (
    <g>
      <defs>
        <linearGradient id={`co-shaft-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFDF2" stopOpacity="0.88" />
          <stop offset="48%" stopColor="#C4EBFF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#8FD8FF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`co-slab-wall-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A69374" />
          <stop offset="42%" stopColor="#7E6B50" />
          <stop offset="100%" stopColor="#5C4D38" />
        </linearGradient>
        <linearGradient id={`co-tile-shade-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9DEC8" />
          <stop offset="100%" stopColor="#D7C8AC" />
        </linearGradient>
      </defs>

      {/* Volumetric Sunlit Shaft Pouring Down Through Opening Into Room */}
      {sky.lightShaftOpacity > 0.01 && shaftTopL && shaftTopR && shaftBotR && shaftBotL && (
        <polygon
          points={ceilingPolyPts([shaftTopL, shaftTopR, shaftBotR, shaftBotL])}
          fill={`url(#co-shaft-${uid})`}
          opacity={sky.lightShaftOpacity.toFixed(2)}
          pointerEvents="none"
        />
      )}

      {/* Stationary 0.25m-Thick Inner Walls Framing the Ceiling Opening (Far, Near, Left, Right) */}
      {geom.openingRimFaces.map((face) => {
        const pts = projectCeilingPolygon(face.quad, cam);
        if (pts.length < 3) return null;
        const hlA = projectCeilingPoint(
          face.highlightEdge[0].x,
          face.highlightEdge[0].y,
          face.highlightEdge[0].z,
          cam
        );
        const hlB = projectCeilingPoint(
          face.highlightEdge[1].x,
          face.highlightEdge[1].y,
          face.highlightEdge[1].z,
          cam
        );
        const wallFill =
          face.kind === "far"
            ? "#847257"
            : face.kind === "near"
              ? "#6E5D46"
              : face.kind === "left"
                ? "#938063"
                : "#77664D";
        return (
          <g key={face.id}>
            <polygon
              points={ceilingPolyPts(pts)}
              fill={wallFill}
              stroke="#4B3E2D"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Soft inner shadow band near bottom lip */}
            <polygon
              points={ceilingPolyPts(pts)}
              fill={`url(#co-slab-wall-${uid})`}
              opacity="0.45"
            />
            {/* Bright sunlit sky rim along the Y=3.0m top edge */}
            {hlA && hlB && (
              <line
                x1={hlA.x.toFixed(1)}
                y1={hlA.y.toFixed(1)}
                x2={hlB.x.toFixed(1)}
                y2={hlB.y.toFixed(1)}
                stroke="#FFF7DE"
                strokeWidth="1.8"
                opacity="0.88"
              />
            )}
          </g>
        );
      })}

      {/* Two 0.25m-Thick Sliding Hatch Halves (Slide Linearly Along ±X — NEVER Rotate!) */}
      {geom.hatches.map((hatch) => {
        const innerPts = projectCeilingPolygon(hatch.innerThicknessFace, cam);
        const bottomPts = projectCeilingPolygon(hatch.bottomFace, cam);
        const hlA = projectCeilingPoint(
          hatch.highlightEdge[0].x,
          hatch.highlightEdge[0].y,
          hatch.highlightEdge[0].z,
          cam
        );
        const hlB = projectCeilingPoint(
          hatch.highlightEdge[1].x,
          hatch.highlightEdge[1].y,
          hatch.highlightEdge[1].z,
          cam
        );

        // Acoustic tile seam line across the hatch bottom face (divides into 2 tiles along Z)
        const seamL = projectCeilingPoint(
          Math.min(hatch.innerX, hatch.outerX),
          CEILING_Y_BOT + 0.01,
          OPENING_CENTER_Z,
          cam
        );
        const seamR = projectCeilingPoint(
          Math.max(hatch.innerX, hatch.outerX),
          CEILING_Y_BOT + 0.01,
          OPENING_CENTER_Z,
          cam
        );

        return (
          <g key={`hatch-${hatch.side}`}>
            {/* 0.25m Thick Vertical Inner Slab Face Facing the Sky Opening */}
            {innerPts.length >= 3 && (
              <polygon
                points={ceilingPolyPts(innerPts)}
                fill={hatch.side < 0 ? "#7E6C52" : "#6F5E46"}
                stroke="#433626"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            )}
            {/* Bright Sky Highlight Edge Along Top Inner Lip of Sliding Hatch */}
            {hlA && hlB && (
              <line
                x1={hlA.x.toFixed(1)}
                y1={hlA.y.toFixed(1)}
                x2={hlB.x.toFixed(1)}
                y2={hlB.y.toFixed(1)}
                stroke="#FFF9E6"
                strokeWidth="2.1"
                opacity="0.95"
              />
            )}
            {/* Lit Acoustic Bottom Face of Sliding Hatch */}
            {bottomPts.length >= 3 && (
              <g>
                <polygon
                  points={ceilingPolyPts(bottomPts)}
                  fill="#E4D7BE"
                  stroke="#B4A184"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                {seamL && seamR && (
                  <line
                    x1={seamL.x.toFixed(1)}
                    y1={seamL.y.toFixed(1)}
                    x2={seamR.x.toFixed(1)}
                    y2={seamR.y.toFixed(1)}
                    stroke="#BDA98B"
                    strokeWidth="1.15"
                  />
                )}
              </g>
            )}
          </g>
        );
      })}

      {/* Static 3D Perspective Acoustic Ceiling Tiles & 4 Recessed Fluorescent Light Panels */}
      {geom.staticTiles.map((tile) => {
        const pts = projectCeilingPolygon(tile.bottomFace, cam);
        if (pts.length < 3) return null;

        // Recessed inner light diffuser quad inset cleanly by 0.14m inside light panel tiles
        let diffuserPts: ReturnType<typeof projectCeilingPolygon> = [];
        if (tile.isLightPanel) {
          const mx = 0.12;
          const mz = 0.14;
          diffuserPts = projectCeilingPolygon(
            [
              { x: tile.x0 + mx, y: CEILING_Y_BOT + 0.008, z: tile.z0 + mz },
              { x: tile.x1 - mx, y: CEILING_Y_BOT + 0.008, z: tile.z0 + mz },
              { x: tile.x1 - mx, y: CEILING_Y_BOT + 0.008, z: tile.z1 - mz },
              { x: tile.x0 + mx, y: CEILING_Y_BOT + 0.008, z: tile.z1 - mz },
            ],
            cam
          );
        }

        return (
          <g key={tile.id}>
            <polygon
              points={ceilingPolyPts(pts)}
              fill={`url(#co-tile-shade-${uid})`}
              stroke="#B8A689"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {diffuserPts.length >= 3 && (
              <polygon
                points={ceilingPolyPts(diffuserPts)}
                fill="#FFFDF2"
                stroke="#CFC0A2"
                strokeWidth="1.2"
              />
            )}
          </g>
        );
      })}

      {/* Dark Mechanical Rim & Floating Dust Puffs + Drifting Acoustic Chips Along the Parting Gap */}
      {geom.dustPuffOpacity > 0.02 && (
        <g opacity={geom.dustPuffOpacity.toFixed(2)} pointerEvents="none">
          {Array.from({ length: 12 }, (_, i) => {
            const side = i % 2 === 0 ? -1 : 1;
            const zPos = lerp(zNear + 0.12, zFar - 0.12, (i * 0.19) % 1);
            const driftUp = Math.max(0, t - 47.04) * (0.35 + (i % 3) * 0.22);
            const xPos =
              side * Math.min(OPENING_HALF_W, geom.slideM) +
              (seededRand(i * 11 + 5) - 0.5) * 0.24;
            const yPos = CEILING_Y_BOT - 0.06 + driftUp;
            const pt = projectCeilingPoint(xPos, yPos, zPos, cam);
            if (!pt) return null;
            const r = clamp(pt.pxPerMeter * (i % 3 === 0 ? 0.035 : 0.018), 1.4, 7.5);
            return i % 3 === 0 ? (
              <circle
                key={`dust-${i}`}
                cx={pt.x.toFixed(1)}
                cy={pt.y.toFixed(1)}
                r={r.toFixed(1)}
                fill="#F4EBD9"
                opacity="0.52"
              />
            ) : (
              <rect
                key={`chip-${i}`}
                x={(pt.x - r * 0.6).toFixed(1)}
                y={(pt.y - r * 0.4).toFixed(1)}
                width={(r * 1.2).toFixed(1)}
                height={(r * 0.8).toFixed(1)}
                fill="#D6C6AA"
                transform={`rotate(${(i * 41 + t * 90).toFixed(0)} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`}
                opacity="0.72"
              />
            );
          })}
        </g>
      )}
    </g>
  );
};

/**
 * Renders one rising host seen foreshortened from BELOW (bigger boots/legs nearer the bottom,
 * tapered upper torso and smaller helmeted head above!), with astronaut suit + sparkle burst
 * popping cleanly on at ~45.6s!
 */
const ForeshortenedRisingHost: React.FC<{
  host: CeilingHostRiseState;
  t: number;
}> = ({ host, t }) => {
  if (!host.projected || host.airborneP <= 0.04) return null;

  const { x, y, pxPerMeter } = host.projected;
  const s = clamp(pxPerMeter / 170, 0.36, 1.35);
  const astro = host.astroSuitP;
  const sparkle = host.astroSparkleP;
  const bob = Math.sin(t * 7.5 + (host.actorKey === "maya" ? 0 : host.actorKey === "leo" ? 1.8 : 3.4)) * 3;

  const accentColor =
    host.actorKey === "maya"
      ? "#3B82F6"
      : host.actorKey === "leo"
        ? "#F59E0B"
        : "#22C55E";
  const casualJacket =
    host.actorKey === "maya"
      ? "#3B7CF0"
      : host.actorKey === "leo"
        ? "#E65F43"
        : "#2E9E6E";
  const hairColor =
    host.actorKey === "maya"
      ? "#231E30"
      : host.actorKey === "leo"
        ? "#4C2E1F"
        : "#1F262E";
  const skinColor =
    host.actorKey === "maya"
      ? "#F3C39B"
      : host.actorKey === "leo"
        ? "#D4956A"
        : "#F6CEB2";

  return (
    <g transform={`translate(${x.toFixed(1)} ${(y + bob).toFixed(1)}) scale(${s.toFixed(3)})`}>
      {/* Subtle upward propulsion air-ring trails beneath boots */}
      <ellipse
        cx="0"
        cy="36"
        rx="26"
        ry="7"
        fill="none"
        stroke={astro > 0.3 ? SHOWCASE_PALETTE.cyan : "#FFFFFF"}
        strokeWidth="2"
        opacity={(0.36 + astro * 0.25).toFixed(2)}
      />

      {/* UPPER HEAD & GLASS HELMET (Foreshortened Smaller Above Torso!) */}
      <g transform="translate(0 -38) scale(0.84)">
        <circle cx="0" cy="0" r="14" fill={skinColor} />
        {/* Hair cap peeking under helmet */}
        <path d="M -13 -3 Q -11 -17 0 -17 Q 11 -17 13 -3 Q 6 -9 -6 -9 Z" fill={hairColor} />
        {/* Excited upward-gazing eyes & open grin */}
        <circle cx="-4.5" cy="-2" r="1.8" fill="#1C1917" />
        <circle cx="4.5" cy="-2" r="1.8" fill="#1C1917" />
        <path d="M -4 4 Q 0 8.5 4 4" fill="none" stroke="#6B3424" strokeWidth="1.8" strokeLinecap="round" />

        {/* Astronaut Clear Bubble Helmet + Collar Ring Popping On at ~45.6s */}
        {astro > 0.05 && (
          <g opacity={astro.toFixed(2)} transform={`scale(${lerp(0.65, 1.0, astro).toFixed(3)})`}>
            <circle
              cx="0"
              cy="0"
              r="18.5"
              fill="none"
              stroke="#1E293B"
              strokeWidth="4.6"
              opacity="0.72"
            />
            <circle
              cx="0"
              cy="0"
              r="18.5"
              fill="#A5F3FC"
              fillOpacity="0.24"
              stroke="#F8FAFC"
              strokeWidth="2.6"
            />
            <path d="M -11 -9 Q -5 -15 3 -13" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.88" />
            <rect x="-13" y="13" width="26" height="5.5" rx="2.7" fill={accentColor} stroke="#1E293B" strokeWidth="1.5" />
          </g>
        )}
      </g>

      {/* FORESHORTENED TORSO & REACHING ARMS */}
      <g>
        {/* Left & Right Arms Reaching Heroically Upward (Dark Contour Under White Sleeves For Cloud Contrast!) */}
        <path
          d="M -17 -14 C -26 -24, -27 -34, -22 -42"
          fill="none"
          stroke="#1E293B"
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <path
          d="M 17 -14 C 26 -24, 27 -34, 22 -42"
          fill="none"
          stroke="#1E293B"
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <path
          d="M -17 -14 C -26 -24, -27 -34, -22 -42"
          fill="none"
          stroke={astro > 0.45 ? "#F8FAFC" : casualJacket}
          strokeWidth="8.5"
          strokeLinecap="round"
        />
        <path
          d="M 17 -14 C 26 -24, 27 -34, 22 -42"
          fill="none"
          stroke={astro > 0.45 ? "#F8FAFC" : casualJacket}
          strokeWidth="8.5"
          strokeLinecap="round"
        />
        <circle cx="-22" cy="-43" r="5" fill={astro > 0.45 ? accentColor : skinColor} stroke="#1E293B" strokeWidth="1.8" />
        <circle cx="22" cy="-43" r="5" fill={astro > 0.45 ? accentColor : skinColor} stroke="#1E293B" strokeWidth="1.8" />

        {/* Tapered Torso (Narrower at Shoulders, Wider Toward Hips = True Bottom-Up Foreshortening!) */}
        <polygon
          points="-15,-22 15,-22 21,6 -21,6"
          fill={astro > 0.45 ? "#F1F5F9" : casualJacket}
          stroke="#1E293B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Chest Control Pack / Accent Stripe When Astronaut Suit Pops On */}
        {astro > 0.25 && (
          <g opacity={astro.toFixed(2)}>
            <rect x="-10" y="-14" width="20" height="12" rx="2.5" fill="#CBD5E1" stroke="#334155" strokeWidth="1.3" />
            <circle cx="-4.5" cy="-8" r="2.1" fill={accentColor} />
            <circle cx="2" cy="-8" r="1.8" fill={SHOWCASE_PALETTE.cyan} />
            <rect x="6" y="-10" width="2.2" height="4" rx="0.8" fill="#EF4444" />
            <rect x="-20" y="1" width="40" height="5" rx="2" fill={accentColor} />
          </g>
        )}
      </g>

      {/* BIGGER FORESHORTENED LEGS & OVERSIZED BOOTS CLOSEST TO THE CAMERA BELOW! */}
      <g>
        {/* Left Leg + Oversized Boot Sole Seen From Below */}
        <polygon
          points="-18,5 -3,5 -6,27 -24,27"
          fill={astro > 0.45 ? "#E2E8F0" : "#2D3748"}
          stroke="#1E293B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <ellipse
          cx="-15"
          cy="30"
          rx="12.5"
          ry="8.5"
          fill={astro > 0.45 ? accentColor : "#1E293B"}
          stroke="#0F172A"
          strokeWidth="2"
        />
        <ellipse cx="-15" cy="31" rx="8.5" ry="4.8" fill={astro > 0.45 ? "#F8FAFC" : "#475569"} opacity="0.55" />

        {/* Right Leg + Oversized Boot Sole Seen From Below */}
        <polygon
          points="3,5 18,5 24,27 6,27"
          fill={astro > 0.45 ? "#E2E8F0" : "#2D3748"}
          stroke="#1E293B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <ellipse
          cx="15"
          cy="30"
          rx="12.5"
          ry="8.5"
          fill={astro > 0.45 ? accentColor : "#1E293B"}
          stroke="#0F172A"
          strokeWidth="2"
        />
        <ellipse cx="15" cy="31" rx="8.5" ry="4.8" fill={astro > 0.45 ? "#F8FAFC" : "#475569"} opacity="0.55" />
      </g>

      {/* Astronaut Suit Pop-On Star Sparkle Burst at ~45.6s! */}
      {sparkle > 0.04 && (
        <g opacity={sparkle.toFixed(2)} pointerEvents="none">
          <circle
            cx="0"
            cy="-6"
            r={(22 + (1 - sparkle) * 28).toFixed(1)}
            fill="none"
            stroke={SHOWCASE_PALETTE.gold}
            strokeWidth="2.4"
          />
          {Array.from({ length: 8 }, (_, si) => {
            const ang = (si / 8) * Math.PI * 2 + t * 2.5;
            const dist = 24 + sparkle * 18;
            const sx = Math.cos(ang) * dist;
            const sy = -6 + Math.sin(ang) * dist;
            return (
              <polygon
                key={si}
                points={`${sx.toFixed(1)},${(sy - 5).toFixed(1)} ${(sx + 2).toFixed(1)},${(sy - 1.5).toFixed(1)} ${(sx + 5).toFixed(1)},${sy.toFixed(1)} ${(sx + 2).toFixed(1)},${(sy + 1.5).toFixed(1)} ${sx.toFixed(1)},${(sy + 5).toFixed(1)} ${(sx - 2).toFixed(1)},${(sy + 1.5).toFixed(1)} ${(sx - 5).toFixed(1)},${sy.toFixed(1)} ${(sx - 2).toFixed(1)},${(sy - 1.5).toFixed(1)}`}
                fill={si % 2 === 0 ? SHOWCASE_PALETTE.gold : SHOWCASE_PALETTE.cyan}
              />
            );
          })}
        </g>
      )}
    </g>
  );
};

/**
 * Full Continuous 3D Perspective Ceiling Opener Transition Compositor (45.0–46.6s):
 * - Shares ONE continuous pinhole camera with classroom.tsx (zero jump at 45.0s!)
 * - Renders 4-layer parallax sky -> darkening dusk/navy/stars -> live descending classroom ->
 *   thick 0.25m sliding ceiling tiles -> foreshortened rising hosts popping into astronaut suits ->
 *   3-step nearest-neighbor SVG pixelation across the final 0.4s (46.2–46.6s) -> clean Pixel Space handoff!
 */
export const CeilingOpenerTransitionLayer: React.FC<{
  t: number;
  progress: number;
  prevLayer: React.ReactNode;
  nextLayer: React.ReactNode;
  uid: string;
}> = ({ t, prevLayer, nextLayer, uid }) => {
  const cam = resolveCeilingOpenerCamera(t);
  const actors = computeCeilingActorsState(t, cam);

  const roomOpacity = clamp(1 - rangeProgress(t, 48.35, 48.78), 0, 1);

  // Smooth 0.58s atmospheric dissolve into Space's matching deep starry lower sky (49.02..49.60s)
  // — zero abrupt filter snap or background color jump!
  const spaceBlend = smoothstep(rangeProgress(t, 49.02, 49.6));

  return (
    <g>
      <g transform={`rotate(${cam.rollDeg.toFixed(2)} 180 320)`}>
        {/* 1. 4-Layer Parallax Sky + Sun Glare + Darkening Navy + Twinkling Stars */}
        <CeilingOpenerSkyBackdrop t={t} uid={uid} />

        {/* 2. Live Classroom Room Descending Below as Camera Pitches to +82° */}
        {roomOpacity > 0.01 && (
          <g opacity={roomOpacity.toFixed(3)}>{prevLayer}</g>
        )}

        {/* 3. True 3D 0.25m-Thick Sliding Ceiling Tiles & Opening Rim Walls */}
        <CeilingOpener3DStructure t={t} uid={uid} />

        {/* 4. Rising Foreshortened Hosts -> Pop into Astronaut Suits -> Fly Cleanly OFF TOP */}
        {t >= 48.02 && !actors.allHostsExitedTop && (
          <g>
            {actors.hosts.map((host) =>
              host.exitedTop ? null : (
                <ForeshortenedRisingHost key={host.actorKey} host={host} t={t} />
              )
            )}
          </g>
        )}
      </g>

      {/* 5. Silky Cross-Dissolve Into Space's Matching Empty Starry Lower Cosmos */}
      {spaceBlend > 0.005 && (
        <g opacity={spaceBlend.toFixed(3)}>{nextLayer}</g>
      )}
    </g>
  );
};
