import React from "react";
import {
  SHOWCASE_PALETTE,
  snapToGrid,
  type ShowcaseActorKey,
} from "@/lib/showcase/meet-kuro-showcase";
import {
  CHARACTER_PROPORTIONS,
  getActorLegMetrics,
  getDefaultRigView,
  solveBlendedCharacterPose,
  type CharacterAction,
  type LimbJoint,
  type RigView,
} from "@/lib/showcase/character-rig";
import { SKETCHBOOK_PALETTE } from "@/components/kuro/studio/art-style-defs";
import {
  resolveKuromatePalette,
  resolveNoirSignaturePin,
} from "@/components/kuro/player/kuromate-character-svg";
import { quantizeArtStyleTime } from "@/lib/experience/art-style-motion";

const SKETCH_INK_SOFT = "#4B4457";
import type {
  CanonicalKuromateKey,
  StudioArtStyle,
  StudioCastStyle,
} from "@/lib/experience/studio-style";

export type ArticulatedStyle =
  | "editorial"
  | "paper"
  | "risograph"
  | "pixel"
  | "clay"
  | "sketch"
  | "noir";

export type ArticulatedCast =
  | "classic"
  | "astro"
  | "dog"
  | "cat"
  | "bunny"
  | "noir";

export interface ArticulatedCharacterProps {
  actorKey: Exclude<ShowcaseActorKey, "kuro">;
  x: number;
  y: number;
  scale: number;
  t: number;
  action: CharacterAction;
  /** Anatomical camera view: 'side' for profile walk/run, 'front' for facing camera, 'threeQuarter' for turns */
  view?: RigView;
  phase?: number;
  localP?: number;
  styleMode?: ArticulatedStyle;
  cast?: ArticulatedCast;
  facing?: 1 | -1;
  isSpeaking?: boolean;
  /** Isolated 0..1 smoothed audio RMS voice energy for lockstep lip-sync (when supplied, <0.09 closes mouth) */
  voiceEnergy?: number;
  /** Monotonic world travel distance (px) for zero-spin foot-locked running/walking stride */
  worldDistancePx?: number;
  accessory?: "none" | "bag" | "tote" | "backPhone" | "bothPhone" | "poleAndPhone" | "glasses";
  variant?: number;
  happyOverride?: boolean;
  /** Optional SVG filter id (e.g. claymation sculpt or sketchbook ink) */
  filterId?: string;
  /** Optional world ground speed (px/s) for exact zero-slide foot-locked IK */
  groundSpeed?: number;
  /** Optional explicit normalized gait cycle phase (0..1) for pose checks */
  cyclePhaseOverride?: number;
  /** Optional explicit head turn in degrees (e.g., passing passengers reacting) */
  headTurnDeg?: number;
  /** Optional 0..1 white phone screen flare intensity during b3 flicker */
  phoneFlare?: number;
  /** Optional local-rig X coordinate of a vertical railing pole to clutch with the left hand */
  poleTargetLocalX?: number;
  /** Optional pupil gaze offset X/Y in rig units (e.g. student watching Kuro fly off right!) */
  eyeLookX?: number;
  eyeLookY?: number;
  /** Optional explicit surprised expression override (e.g. Kuro popping out of phone) */
  surprisedOverride?: boolean;
  /** Keep continuous 60fps motion (bypasses retro stepped FPS & pixel-grid position snapping) */
  smoothMotion?: boolean;
  /** Optional hand-drawn sketching utensil held in gesturing right hand during sketch_draw */
  sketchTool?: "none" | "pencil" | "marker";
  /** Optional previous action to smoothly blend from (prevents 1-frame hand/arm blinks!) */
  blendFromAction?: CharacterAction;
  /** 0..1 blend progress from blendFromAction -> action */
  actionBlend?: number;
}

interface RigPalette {
  skin: string;
  skinShadow: string;
  cheek: string;
  hair: string;
  hairHi: string;
  coat: string;
  coatShadow: string;
  coatRim: string;
  inner: string;
  accent: string;
  pants: string;
  pantsShadow: string;
  cuff: string;
  shoe: string;
  sole: string;
  pinColor: string;
}

/**
 * Variant 0 = Hero Student from Reference Image 2 (image_45922fdb.png):
 * Teal hoodie + yellow kangaroo pocket + black cuffed trousers + dark white-soled sneakers + backpack straps + duck badge!
 * Variants 1..3 = Background seated/walking commuters.
 */
const COMMUTER_PALETTES: RigPalette[] = [
  {
    skin: "#F6C596",
    skinShadow: "#DF9F6B",
    cheek: "#F08C7E",
    hair: "#1E2233",
    hairHi: "#343C57",
    coat: "#36959C",
    coatShadow: "#267278",
    coatRim: "#65B6BC",
    inner: "#DCEEF0",
    accent: "#E8B743",
    pants: "#222530",
    pantsShadow: "#171922",
    cuff: "#2F3443",
    shoe: "#262A36",
    sole: "#F5F4F0",
    pinColor: "#4FE3F0",
  },
  {
    skin: "#DFAA84",
    skinShadow: "#BF855E",
    cheek: "#D97C6E",
    hair: "#3B271D",
    hairHi: "#614232",
    coat: "#57705A",
    coatShadow: "#3B4F3E",
    coatRim: "#7A997D",
    inner: "#FAF4E8",
    accent: "#F2B649",
    pants: "#2E3442",
    pantsShadow: "#1D212B",
    cuff: "#3C4456",
    shoe: "#28262B",
    sole: "#E5DFD3",
    pinColor: "#F5B942",
  },
  {
    skin: "#F6D1B6",
    skinShadow: "#DCAC8B",
    cheek: "#F09195",
    hair: "#1E2233",
    hairHi: "#3A4261",
    coat: "#854D59",
    coatShadow: "#5C323B",
    coatRim: "#AD6A78",
    inner: "#FAF7F2",
    accent: "#6FA8DC",
    pants: "#292E3B",
    pantsShadow: "#1A1E28",
    cuff: "#383F52",
    shoe: "#F7F3EC",
    sole: "#4C4742",
    pinColor: "#FF6B4A",
  },
  {
    skin: "#C98D63",
    skinShadow: "#A96E47",
    cheek: "#C46B58",
    hair: "#1B1716",
    hairHi: "#3D3431",
    coat: "#BA7944",
    coatShadow: "#8C582D",
    coatRim: "#D99862",
    inner: "#262B38",
    accent: "#FAF3E4",
    pants: "#283144",
    pantsShadow: "#19202E",
    cuff: "#39455E",
    shoe: "#222026",
    sole: "#D8D1C5",
    pinColor: "#3FAE6A",
  },
];

function mapToStudioArtStyle(styleMode: ArticulatedStyle): StudioArtStyle {
  switch (styleMode) {
    case "paper":
      return "paper-cutout";
    case "risograph":
      return "risograph";
    case "pixel":
      return "pixel-art";
    case "clay":
      return "claymation";
    case "sketch":
      return "sketchbook";
    default:
      return "editorial-vector";
  }
}

function mapToStudioCastStyle(
  styleMode: ArticulatedStyle,
  cast: ArticulatedCast
): StudioCastStyle {
  if (styleMode === "noir" || cast === "noir") return "noir";
  if (cast === "dog" || cast === "cat" || cast === "bunny") return "pets";
  if (cast === "astro") return "astro";
  return "classic";
}

function resolveRigPalette(
  actorKey: Exclude<ShowcaseActorKey, "kuro">,
  styleMode: ArticulatedStyle,
  cast: ArticulatedCast,
  variant = 0
): RigPalette {
  const pinColor =
    actorKey === "maya" || actorKey === "leo" || actorKey === "sam"
      ? resolveNoirSignaturePin(actorKey)
      : SHOWCASE_PALETTE.cyan;

  const isRiso = styleMode === "risograph";

  // Canonical hosts (Maya, Leo, Sam) pull directly from main-repo `resolveKuromatePalette`!
  if (actorKey === "maya" || actorKey === "leo" || actorKey === "sam") {
    const studioArt = mapToStudioArtStyle(styleMode);
    const studioCast = mapToStudioCastStyle(styleMode, cast);
    const kp = resolveKuromatePalette(
      actorKey as CanonicalKuromateKey,
      studioCast,
      studioArt
    );

    if (cast === "astro") {
      return {
        skin: kp.skin,
        skinShadow: kp.skinShadow,
        cheek: kp.cheek,
        hair: kp.hair,
        hairHi: kp.hairHi,
        coat: kp.outfitMain,
        coatShadow: kp.outfitShadow,
        coatRim: kp.outfitLight,
        inner: kp.tieOrTrim,
        accent: kp.outfitAccent,
        pants: kp.outfitMain,
        pantsShadow: kp.outfitShadow,
        cuff: kp.tieOrTrim,
        shoe: kp.outfitAccent,
        sole: kp.shirt,
        pinColor: kp.accentPin,
      };
    }

    const isNoirMode = styleMode === "noir" || cast === "noir";
    const isSketchMode = styleMode === "sketch";
    const isPetPaw = cast === "dog" || cast === "cat" || cast === "bunny";

    const pants = isNoirMode
      ? "#171A22"
      : isSketchMode
        ? SKETCHBOOK_PALETTE.paperShade
        : isRiso
          ? "#191D4D"
          : actorKey === "maya"
            ? "#252E45"
            : actorKey === "leo"
              ? "#2F3647"
              : "#293040";
    const pantsShadow = isNoirMode
      ? "#0E1016"
      : isSketchMode
        ? "#D7CEBC"
        : isRiso
          ? "#0F1233"
          : "#181E2E";
    const cuff = isNoirMode
      ? "#252936"
      : isSketchMode
        ? SKETCHBOOK_PALETTE.paper
        : isRiso
          ? "#252B6B"
          : "#35405A";

    return {
      skin: kp.skin,
      skinShadow: kp.skinShadow,
      cheek: kp.cheek,
      hair: kp.hair,
      hairHi: kp.hairHi,
      coat: kp.outfitMain,
      coatShadow: kp.outfitShadow,
      coatRim: kp.outfitLight,
      inner: kp.shirt,
      accent: kp.outfitAccent,
      pants,
      pantsShadow,
      cuff,
      shoe: isPetPaw
        ? kp.skin
        : isSketchMode
          ? SKETCHBOOK_PALETTE.paper
          : isNoirMode
            ? "#111319"
            : kp.outfitAccent,
      sole: isPetPaw
        ? kp.skinShadow
        : isSketchMode
          ? SKETCHBOOK_PALETTE.ink
          : isNoirMode
            ? "#4B5263"
            : "#FAF7F2",
      pinColor: isNoirMode ? pinColor : kp.accentPin || pinColor,
    };
  }

  // Commuter / Hero Student palettes
  if (styleMode === "noir" || cast === "noir") {
    return {
      skin: "#E8EBF0",
      skinShadow: "#7A8191",
      cheek: "#94A3B8",
      hair: "#151821",
      hairHi: "#3C4252",
      coat: "#222631",
      coatShadow: "#13161E",
      coatRim: "#6B7487",
      inner: "#F1F5F9",
      accent: "#11131A",
      pants: "#171A22",
      pantsShadow: "#0E1016",
      cuff: "#252936",
      shoe: "#111319",
      sole: "#4B5263",
      pinColor,
    };
  }

  if (styleMode === "sketch") {
    const hl = SKETCHBOOK_PALETTE.hlCyan;
    return {
      skin: SKETCHBOOK_PALETTE.paper,
      skinShadow: SKETCHBOOK_PALETTE.paperShade,
      cheek: SKETCHBOOK_PALETTE.hlCoral,
      hair: SKETCHBOOK_PALETTE.ink,
      hairHi: SKETCH_INK_SOFT,
      coat: SKETCHBOOK_PALETTE.paper,
      coatShadow: SKETCHBOOK_PALETTE.paperShade,
      coatRim: hl,
      inner: SKETCHBOOK_PALETTE.paper,
      accent: hl,
      pants: SKETCHBOOK_PALETTE.paperShade,
      pantsShadow: "#D7CEBC",
      cuff: SKETCHBOOK_PALETTE.paper,
      shoe: SKETCHBOOK_PALETTE.paper,
      sole: SKETCHBOOK_PALETTE.ink,
      pinColor: hl,
    };
  }

  const base = COMMUTER_PALETTES[Math.abs(variant) % COMMUTER_PALETTES.length];
  if (isRiso) {
    const risoCoats = [
      { coat: "#2B7A78", coatShadow: "#1B5254", coatRim: "#4DA8A5", accent: "#FFB829" },
      { coat: "#FFB829", coatShadow: "#D48E10", coatRim: "#FFD375", accent: "#191D4D" },
      { coat: "#2B439E", coatShadow: "#191D4D", coatRim: "#526CD1", accent: "#FF5238" },
      { coat: "#FF5238", coatShadow: "#C7321C", coatRim: "#FF8673", accent: "#FAF3E3" },
    ];
    const rc = risoCoats[Math.abs(variant) % risoCoats.length];
    return {
      ...base,
      hair: "#191D4D",
      hairHi: "#3E56B0",
      coat: rc.coat,
      coatShadow: rc.coatShadow,
      coatRim: rc.coatRim,
      accent: rc.accent,
      pants: "#191D4D",
      pantsShadow: "#0F1233",
      cuff: "#262C6E",
    };
  }
  return base;
}

/**
 * Full-body articulated 2D animated character rig driven by `solveCharacterPose`.
 * Features:
 * - Straight soft-locked standing legs (2.5° knee, zero crouch!)
 * - Tapered angular flat/soft-shaded polygon limbs + big simple hands + accent sneakers
 * - Distinct per-character proportions (Student ~6.7, Leo ~6.3, Maya ~6.0, Sam ~5.7 heads)
 * - Exact Student design matching Reference Image 2 (teal hoodie, yellow pocket, black cuffed trousers,
 *   dark white-soled sneakers, backpack straps, swinging round white-duck badge, NO earphones!)
 * Feet are anchored cleanly at local y = 0.
 */
export const ArticulatedCharacter: React.FC<ArticulatedCharacterProps> = ({
  actorKey,
  x,
  y,
  scale,
  t,
  action,
  view,
  phase = 0,
  localP = 0,
  styleMode = "editorial",
  cast = "classic",
  facing = 1,
  isSpeaking = false,
  voiceEnergy,
  worldDistancePx,
  accessory = "none",
  variant = 0,
  happyOverride = false,
  filterId,
  groundSpeed,
  cyclePhaseOverride,
  headTurnDeg,
  phoneFlare = 0,
  poleTargetLocalX = 27.6,
  eyeLookX = 0,
  eyeLookY = 0,
  surprisedOverride = false,
  smoothMotion = false,
  sketchTool = "none",
  blendFromAction,
  actionBlend,
}) => {
  const studioArt = mapToStudioArtStyle(styleMode);
  // Quantize motion time for stepped retro/handmade styles unless smoothMotion is requested (60fps Space!)
  const effectiveT = smoothMotion ? t : quantizeArtStyleTime(t, studioArt);

  const effectiveSpeaking =
    voiceEnergy !== undefined ? isSpeaking && voiceEnergy >= 0.09 : isSpeaking;
  const pose = solveBlendedCharacterPose({
    action,
    blendFromAction,
    actionBlend,
    actorKey,
    t: effectiveT,
    phase,
    localP,
    isSpeaking: effectiveSpeaking,
    groundSpeed,
    worldDistancePx,
    actorScale: scale,
    cyclePhaseOverride,
    headTurnDeg,
  });
  const p = resolveRigPalette(actorKey, styleMode, cast, variant);
  const prop = CHARACTER_PROPORTIONS[actorKey];
  const legMetrics = getActorLegMetrics(actorKey);
  const resolvedView: RigView = view ?? getDefaultRigView(action, localP);
  const isSideView = resolvedView === "side";
  const isThreeQuarter = resolvedView === "threeQuarter";

  const isPixel = styleMode === "pixel";
  const isSketch = styleMode === "sketch";
  const isRiso = styleMode === "risograph";
  const isNoir = styleMode === "noir" || cast === "noir";
  const isHeroStudent = actorKey === "stu" && variant === 0;
  const isPoleAndPhone =
    !isSideView &&
    (accessory === "poleAndPhone" || action === "stand_phone_pole");
  const isTwoHandPhone =
    !isSideView &&
    !isPoleAndPhone &&
    (action === "stand_phone_both" ||
      action === "stand_phone_flicker" ||
      accessory === "bothPhone");

  // Standing front-view actions keep shoes 100% friction-pinned to floor (0px slide!) while hipX shifts pelvis/thighs/torso
  const isStandingGrounded =
    !isSideView &&
    (action === "stand_idle" ||
      action === "stand_phone_both" ||
      action === "stand_phone_flicker" ||
      action === "stand_phone_pole" ||
      action === "stand_phone_react" ||
      action === "point_explain" ||
      action === "noir_brace" ||
      action === "sketch_draw");

  const pelvisX = isStandingGrounded ? pose.hipX : 0;
  const rootOffsetX = isStandingGrounded ? 0 : pose.hipX;
  const snapPx = isPixel && !smoothMotion;
  const px = snapPx ? snapToGrid(x + rootOffsetX * scale, 2) : x + rootOffsetX * scale;
  const py = snapPx ? snapToGrid(y + pose.hipY * scale, 2) : y + pose.hipY * scale;

  // Derived vertical rig landmarks so EVERY character's soles sit at exact y = 0!
  const hipY = legMetrics.hipAnchorY;
  const shoulderY = hipY - prop.torsoLen + 3;
  const neckY = shoulderY - 5;
  const headY = neckY - prop.headRy + 0.6;
  const armUpperLen = 14.5 * prop.armScale;
  const armLowerLen = 13.8 * prop.armScale;

  // Unified single-rule outline discipline per art style:
  const outline = isSketch
    ? SKETCHBOOK_PALETTE.ink
    : isPixel
      ? "#0E101C"
      : isRiso
        ? "#191D4D"
        : "none";
  const outlineW = isSketch ? 1.75 : isPixel ? 1.8 : isRiso ? 1.35 : 0;
  const limbOutline = isSketch || isPixel || isRiso ? outline : "none";
  const limbOutlineW = isSketch ? 1.65 : isPixel ? 1.6 : isRiso ? 1.25 : 0;

  // Natural blinking & expressive speech visemes
  const blinkCycle = (t + phase * 1.17) % 4.1;
  const isBlinking = blinkCycle > 3.96 && blinkCycle < 4.1 && pose.expression !== "surprised";
  const talkPulse = effectiveSpeaking
    ? voiceEnergy !== undefined
      ? Math.min(1, Math.max(0.16, voiceEnergy))
      : Math.abs(Math.sin(t * 14 + phase))
    : 0;
  const isSurprised = surprisedOverride || pose.expression === "surprised";
  const isHappy = happyOverride || pose.expression === "happy";

  /**
   * Two distinct shoe geometries:
   * - "side": sleek profile sneaker/boot/paw pointing +X (for side/threeQuarter walking & running)
   * - "front": rounded toe-toward-camera sneaker/boot/paw with horizontal laces & vulcanized sole
   */
  const renderShoe = (
    shoeView: "front" | "side",
    sideSign: -1 | 1,
    isPaw: boolean,
    isAstro: boolean
  ) => {
    if (shoeView === "front") {
      if (isPaw) {
        return (
          <g transform={`translate(${(sideSign * 0.4).toFixed(1)} -0.6)`}>
            <ellipse cx="0" cy="1.8" rx="5.2" ry="3.7" fill={p.shoe} />
            <line x1="-1.8" y1="0.2" x2="-1.8" y2="4.4" stroke={p.sole} strokeWidth="1" />
            <line x1="1.8" y1="0.2" x2="1.8" y2="4.4" stroke={p.sole} strokeWidth="1" />
          </g>
        );
      }
      if (isAstro) {
        return (
          <g transform={`translate(${(sideSign * 0.5).toFixed(1)} -3.6)`}>
            <rect x="-6.2" y="0" width="12.4" height="7.4" rx="3.5" fill={p.shoe} />
            <rect x="-6.4" y="5.0" width="12.8" height="2.4" rx="1.1" fill={p.sole} />
          </g>
        );
      }
      // Crisp rounded front-facing sneaker (toes pointing toward camera, slight natural outward splay)
      return (
        <g transform={`translate(${(sideSign * 0.6).toFixed(1)} -2.0)`}>
          <path
            d="M -3.8 0.2 L 3.8 0.2 Q 5.2 2.0 5.0 4.8 Q 0 5.7 -5.0 4.8 Q -5.2 2.0 -3.8 0.2 Z"
            fill={p.shoe}
          />
          {/* Rounded white vulcanized front sole & toe bumper */}
          <path
            d="M -5.1 3.7 Q 0 4.3 5.1 3.7 L 5.0 5.2 Q 0 5.8 -5.0 5.2 Z"
            fill={p.sole}
            stroke="none"
          />
          {/* Crisp horizontal front laces across tongue */}
          <line x1="-2.1" y1="1.1" x2="2.1" y2="1.1" stroke={p.sole} strokeWidth="1.05" strokeLinecap="round" />
          <line x1="-2.4" y1="2.3" x2="2.4" y2="2.3" stroke={p.sole} strokeWidth="1.05" strokeLinecap="round" />
        </g>
      );
    }

    // Side-profile shoe pointing +X
    if (isPaw) {
      return (
        <g transform="translate(0 -0.5)">
          <ellipse cx="1.5" cy="1.8" rx="6.4" ry="3.8" fill={p.shoe} />
          <line x1="1" y1="-0.5" x2="1" y2="4.5" stroke={p.sole} strokeWidth="1" />
          <line x1="4.2" y1="0" x2="4.2" y2="4.5" stroke={p.sole} strokeWidth="1" />
        </g>
      );
    }
    if (isAstro) {
      return (
        <g transform="translate(0 -3.6)">
          <rect x="-6.0" y="0" width="14.6" height="7.4" rx="3.1" fill={p.shoe} />
          <rect x="-6.2" y="5.0" width="15.2" height="2.4" rx="1" fill={p.sole} />
        </g>
      );
    }
    return (
      <g transform="translate(0 -2.0)">
        <path
          d="M -4.2 0.2 L 4.8 0.2 L 9.8 2.4 Q 11.2 3.1 10.8 5.5 L -5.0 5.5 Z"
          fill={p.shoe}
        />
        <rect x="-5.2" y="3.8" width="16.2" height="1.75" rx="0.85" fill={p.sole} stroke="none" />
        <line x1="2.4" y1="0.8" x2="4.8" y2="1.8" stroke={p.sole} strokeWidth="1.05" strokeLinecap="round" />
        <line x1="4.5" y1="1.6" x2="6.9" y2="2.5" stroke={p.sole} strokeWidth="1.05" strokeLinecap="round" />
      </g>
    );
  };

  /**
   * Front-view seated bench legs (for seated train commuters facing the camera):
   * Short foreshortened thighs pointing toward camera (~34% of l1), knees neatly together,
   * vertical shins dropping down, flat front-view shoes planted cleanly — ZERO sideways swing!
   */
  const renderSeatedFrontLegs = () => {
    const isPaw = cast === "dog" || cast === "cat" || cast === "bunny";
    const isAstro = cast === "astro";
    const thighDrop = legMetrics.l1 * 0.38;
    const kneeSpacing = 5.6;
    const hipOff = prop.waistHalfW * 0.44;
    const kneeY = hipY + thighDrop;
    const ankleY = -4.2;

    const renderSeatedSide = (sideSign: -1 | 1) => {
      const hx = sideSign * hipOff;
      const kx = sideSign * kneeSpacing;
      return (
        <g stroke={limbOutline} strokeWidth={limbOutlineW}>
          {/* Foreshortened short rounded thigh projecting toward camera */}
          <path
            d={`M ${(hx - 4.4).toFixed(1)} ${(hipY - 1.5).toFixed(1)} L ${(hx + 4.4).toFixed(1)} ${(hipY - 1.5).toFixed(1)} L ${(kx + 4.5).toFixed(1)} ${(kneeY + 1.5).toFixed(1)} Q ${kx.toFixed(1)} ${(kneeY + 4.4).toFixed(1)} ${(kx - 4.5).toFixed(1)} ${(kneeY + 1.5).toFixed(1)} Z`}
            fill={p.pantsShadow}
          />
          {/* Rounded knee cap highlight facing forward */}
          <ellipse cx={kx.toFixed(1)} cy={(kneeY + 0.8).toFixed(1)} rx="4.4" ry="3.8" fill={p.pants} />
          {/* Vertical tapered shin descending cleanly from knee */}
          <path
            d={`M ${(kx - 3.7).toFixed(1)} ${(kneeY + 0.5).toFixed(1)} L ${(kx + 3.7).toFixed(1)} ${(kneeY + 0.5).toFixed(1)} L ${(kx + 2.8).toFixed(1)} ${(ankleY - 0.8).toFixed(1)} L ${(kx - 2.8).toFixed(1)} ${(ankleY - 0.8).toFixed(1)} Z`}
            fill={p.pants}
          />
          {!isPaw && !isAstro && (
            <rect
              x={(kx - 3.3).toFixed(1)}
              y={(ankleY - 3.6).toFixed(1)}
              width="6.6"
              height="2.8"
              rx="0.9"
              fill={p.cuff}
              stroke="none"
            />
          )}
          {/* Flat front-view shoe resting calmly on train floor */}
          <g transform={`translate(${kx.toFixed(1)} ${ankleY.toFixed(2)})`}>
            {renderShoe("front", sideSign, isPaw, isAstro)}
          </g>
        </g>
      );
    };

    return (
      <g>
        {renderSeatedSide(-1)}
        {renderSeatedSide(1)}
      </g>
    );
  };

  /** Tapered angular leg with rounded joint caps, cuff, and view-matched sneaker */
  const renderLeg = (
    hipOffsetX: number,
    joint: LimbJoint,
    isBack: boolean,
    shoeView: "front" | "side",
    sideSign: -1 | 1
  ) => {
    const col = isBack ? p.pantsShadow : p.pants;
    const isPaw = cast === "dog" || cast === "cat" || cast === "bunny";
    const isAstro = cast === "astro";
    // For grounded front-view standing, apply exact IK angles so feet stay mathematically pinned (0.00px slide!)
    // while thighs pivot smoothly under the swaying pelvis.
    const allowFullFrontFlex =
      isStandingGrounded ||
      action === "zero_g_float" ||
      action === "clay_hop" ||
      action === "bunny_surprise";
    const upperDeg =
      shoeView === "front" && !allowFullFrontFlex ? joint.upperDeg * 0.22 : joint.upperDeg;
    const lowerDeg =
      shoeView === "front" && !allowFullFrontFlex
        ? Math.min(joint.lowerDeg, 3.5) * 0.25
        : joint.lowerDeg;
    const footRot =
      shoeView === "front" ? -(upperDeg + lowerDeg) : (joint.footDeg ?? 0);
    const l1 = legMetrics.l1;
    const l2 = legMetrics.l2;
    const thighTopW = isAstro ? 6.0 : 4.8;
    const thighBotW = isAstro ? 5.0 : 3.7;
    const shinBotW = isAstro ? 4.2 : 2.8;

    return (
      <g
        transform={`translate(${hipOffsetX.toFixed(1)} ${hipY.toFixed(2)}) rotate(${upperDeg.toFixed(1)})`}
        stroke={limbOutline}
        strokeWidth={limbOutlineW}
      >
        {/* Tapered angular thigh (fuller pressurized volume for astronaut suits!) */}
        <path
          d={`M ${-thighTopW} -2.2 Q 0 -5.2 ${thighTopW} -2.2 L ${thighBotW} ${(l1 + 1.2).toFixed(2)} Q 0 ${(l1 + 3.6).toFixed(2)} ${-thighBotW} ${(l1 + 1.2).toFixed(2)} Z`}
          fill={col}
        />
        {/* Knee -> Tapered Angular Shin */}
        <g transform={`translate(0 ${l1.toFixed(2)}) rotate(${lowerDeg.toFixed(1)})`}>
          <path
            d={`M ${-thighBotW} -1.5 Q 0 -3.6 ${thighBotW} -1.5 L ${shinBotW} ${(l2 - 0.8).toFixed(2)} L ${-shinBotW} ${(l2 - 0.8).toFixed(2)} Z`}
            fill={col}
          />
          {isAstro && (
            <rect
              x={(-thighBotW + 0.3).toFixed(1)}
              y="-2.0"
              width={((thighBotW - 0.3) * 2).toFixed(1)}
              height="3.2"
              rx="1.2"
              fill={p.cuff}
              stroke="none"
            />
          )}
          {isSketch && <circle cx="0" cy="-0.4" r="3.4" fill={col} stroke="none" />}
          {!isPaw && !isAstro && (
            <rect
              x="-3.4"
              y={(l2 - 3.6).toFixed(2)}
              width="6.8"
              height="2.9"
              rx="0.9"
              fill={p.cuff}
              stroke="none"
            />
          )}
          <g transform={`translate(0 ${l2.toFixed(2)}) rotate(${footRot.toFixed(1)})`}>
            {renderShoe(shoeView, sideSign, isPaw, isAstro)}
          </g>
        </g>
        {/* Loose diagonal graphite pencil shading on rough-sketched legs */}
        {isSketch && (
          <g stroke={SKETCH_INK_SOFT} strokeWidth="0.72" opacity="0.46">
            <line x1="-2.2" y1="3.5" x2="2.8" y2="6.2" />
            <line x1="-2.4" y1="9.2" x2="2.6" y2="12.0" />
            <line x1="-2.0" y1="15.0" x2="2.4" y2="17.6" />
          </g>
        )}
      </g>
    );
  };

  /** Tapered angular arm with big simple mitten/rounded hand (fuller pressurized sleeves for astro!) */
  const renderArm = (
    shoulderXPos: number,
    joint: LimbJoint,
    isBack: boolean,
    withBackPhone = false
  ) => {
    const isAstro = cast === "astro";
    const col = isBack ? p.coatShadow : p.coat;
    const phoneCounterRot = -(joint.upperDeg + joint.lowerDeg) - 8;
    const uLen = armUpperLen;
    const lLen = armLowerLen;
    const uTopW = isAstro ? 5.9 : 4.3;
    const uBotW = isAstro ? 5.1 : 3.4;
    const lTopW = isAstro ? 5.1 : 3.5;
    const lBotW = isAstro ? 4.3 : 2.7;
    return (
      <g
        transform={`translate(${shoulderXPos.toFixed(1)} ${shoulderY.toFixed(1)}) rotate(${joint.upperDeg.toFixed(1)})`}
        stroke={limbOutline}
        strokeWidth={limbOutlineW}
        strokeLinejoin="round"
      >
        <path
          d={`M ${-uTopW} -1.4 Q 0 ${isAstro ? -4.8 : -3.8} ${uTopW} -1.4 L ${uBotW} ${(uLen + 1.0).toFixed(1)} Q 0 ${(uLen + 3.2).toFixed(1)} ${-uBotW} ${(uLen + 1.0).toFixed(1)} Z`}
          fill={col}
        />
        {isAstro && (
          <rect
            x={(-uTopW + 0.5).toFixed(1)}
            y="2.4"
            width={((uTopW - 0.5) * 2).toFixed(1)}
            height="2.8"
            rx="1.2"
            fill={p.accent}
            stroke="none"
          />
        )}
        <g transform={`translate(0 ${uLen.toFixed(1)}) rotate(${joint.lowerDeg.toFixed(1)})`}>
          <path
            d={`M ${-lTopW} -1.4 Q 0 ${isAstro ? -3.8 : -3.2} ${lTopW} -1.4 L ${lBotW} ${(lLen - 0.6).toFixed(1)} L ${-lBotW} ${(lLen - 0.6).toFixed(1)} Z`}
            fill={col}
          />
          {isSketch && <circle cx="0" cy="-0.4" r="3.1" fill={col} stroke="none" />}
          <rect
            x={isAstro ? (-lBotW - 0.4).toFixed(1) : "-3.1"}
            y={(lLen - (isAstro ? 3.2 : 2.6)).toFixed(1)}
            width={isAstro ? ((lBotW + 0.4) * 2).toFixed(1) : "6.2"}
            height={isAstro ? "2.9" : "2.2"}
            rx="1.1"
            fill={isAstro ? p.accent : isHeroStudent ? p.coatShadow : p.inner}
            opacity={isAstro ? "1" : "0.88"}
            stroke="none"
          />
          <g transform={`translate(0 ${(lLen + (isAstro ? 2.4 : 2.0)).toFixed(1)})`}>
            {isSketch && !isBack && sketchTool !== "none" && shoulderXPos > 0 ? (
              /* Properly Layered Hand Grip: palm behind -> diagonal pencil/marker through hand -> curled fingers & thumb IN FRONT! */
              <g>
                {/* Back palm cupping tool */}
                <ellipse cx="-0.4" cy="0.6" rx="4.3" ry="4.0" fill={cast === "astro" ? p.coatShadow : p.skin} />
                {/* Angled pencil or highlighter passing cleanly THROUGH the closed grip (arm is raised ~155°, so rotate(144) points tip UP & INWARD!) */}
                <g transform="translate(0.4 0.3) rotate(144)" stroke={SKETCHBOOK_PALETTE.ink} strokeWidth="1.05">
                  {sketchTool === "pencil" ? (
                    <>
                      {/* Wooden hexagonal yellow pencil body extending past both sides of fist */}
                      <rect x="-1.65" y="-17.5" width="3.3" height="22.5" rx="0.6" fill={SKETCHBOOK_PALETTE.hlYellow} />
                      <line x1="0" y1="-17.2" x2="0" y2="4.4" stroke={SKETCH_INK_SOFT} strokeWidth="0.45" opacity="0.45" />
                      {/* Sharpened wood cone + dark graphite point */}
                      <polygon points="-1.65,-17.5 1.65,-17.5 0,-22.2" fill={SKETCHBOOK_PALETTE.paper} />
                      <polygon points="-0.65,-20.3 0.65,-20.3 0,-22.2" fill={SKETCHBOOK_PALETTE.ink} stroke="none" />
                      {/* Silver ferrule + pink eraser sticking out heel of hand */}
                      <rect x="-1.65" y="4.6" width="3.3" height="1.9" fill="#CBD5E1" />
                      <rect x="-1.65" y="6.4" width="3.3" height="2.4" rx="0.7" fill={SKETCHBOOK_PALETTE.hlCoral} />
                    </>
                  ) : (
                    <>
                      {/* Chunky cyan chisel highlighter passing cleanly through fist */}
                      <rect x="-2.15" y="-14.5" width="4.3" height="19.5" rx="1.1" fill={SKETCHBOOK_PALETTE.hlCyan} />
                      <rect x="-2.15" y="2.2" width="4.3" height="2.8" rx="0.8" fill={SKETCHBOOK_PALETTE.ink} opacity="0.22" stroke="none" />
                      <polygon points="-1.65,-14.5 1.65,-14.5 1.15,-18.0 -1.65,-17.1" fill={SKETCHBOOK_PALETTE.hlYellow} />
                    </>
                  )}
                </g>
                {/* Curled front fingers & opposing thumb overlapping IN FRONT of shaft so host truly holds it! */}
                <g fill={cast === "astro" ? p.coatShadow : p.skin} stroke={SKETCHBOOK_PALETTE.ink} strokeWidth="0.9">
                  <rect x="-1.0" y="-2.2" width="4.6" height="1.75" rx="0.85" transform="rotate(-14 1.3 -1.3)" />
                  <rect x="-0.8" y="-0.3" width="4.8" height="1.75" rx="0.85" transform="rotate(-12 1.6 0.6)" />
                  <rect x="-1.0" y="1.5" width="4.3" height="1.65" rx="0.8" transform="rotate(-10 1.2 2.3)" />
                  <ellipse cx="-2.4" cy="-0.4" rx="2.0" ry="2.7" transform="rotate(24 -2.4 -0.4)" />
                </g>
              </g>
            ) : (
              <>
                <ellipse
                  cx="0"
                  cy="0.5"
                  rx={isAstro ? "5.2" : "4.4"}
                  ry={isAstro ? "4.8" : "4.1"}
                  fill={isAstro ? p.coatShadow : p.skin}
                />
                <ellipse
                  cx={isBack ? (isAstro ? 3.8 : 3.2) : isAstro ? -3.8 : -3.2}
                  cy="-0.8"
                  rx={isAstro ? "2.3" : "1.9"}
                  ry={isAstro ? "2.8" : "2.5"}
                  fill={isAstro ? p.coatShadow : p.skin}
                />
              </>
            )}
          </g>
          {withBackPhone && (
            <g transform={`translate(-1 ${(lLen + 2).toFixed(1)}) rotate(${phoneCounterRot.toFixed(1)})`} stroke="none">
              <rect x="-7.2" y="-13.5" width="14.4" height="27" rx="3" fill="#1B202C" />
              <rect x="-5.4" y="-11.4" width="5.4" height="8.2" rx="1.7" fill="#0F121B" />
              <circle cx="-2.7" cy="-9.1" r="1.45" fill="#46536E" />
              <circle cx="-2.7" cy="-5.4" r="1.45" fill="#46536E" />
            </g>
          )}
        </g>
      </g>
    );
  };

  /**
   * Two-Handed Chest Phone Grip (front view) with exact anatomically accurate back-to-front layering:
   * 1. PalmBack L & R (behind the phone, thumbs hidden on screen side!)
   * 2. Phone back body (clean chassis + camera bump — ZERO hand drawn on the back face!)
   * 3. FingersOverEdge L & R (4 compact fingertips wrapping ONLY over the phone's side edges!)
   */
  const renderTwoHandedPhoneForeground = () => {
    const phoneCx = 0;
    const phoneCy = shoulderY + prop.torsoLen * 0.45 + pose.phonePopY;
    const tipDeg = pose.phoneTipDeg;
    const elbowDrop = shoulderY + prop.torsoLen * 0.48;

    return (
      <g>
        {/* Left & Right Sleeves Reaching Inward to Hold Phone */}
        <path
          d={`M ${(-prop.shoulderHalfW + 1).toFixed(1)} ${(shoulderY + 2).toFixed(1)} Q ${(-prop.shoulderHalfW - 5.2).toFixed(1)} ${(elbowDrop + 3).toFixed(1)} -5.2 ${(phoneCy + 2.6).toFixed(1)}`}
          fill="none"
          stroke={p.coat}
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <path
          d={`M ${(-prop.shoulderHalfW + 1).toFixed(1)} ${(shoulderY + 4).toFixed(1)} Q ${(-prop.shoulderHalfW - 4.0).toFixed(1)} ${(elbowDrop + 5).toFixed(1)} -4.8 ${(phoneCy + 4.3).toFixed(1)}`}
          fill="none"
          stroke={p.coatShadow}
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d={`M ${(prop.shoulderHalfW - 1).toFixed(1)} ${(shoulderY + 2).toFixed(1)} Q ${(prop.shoulderHalfW + 5.2).toFixed(1)} ${(elbowDrop + 3).toFixed(1)} 5.2 ${(phoneCy + 2.6).toFixed(1)}`}
          fill="none"
          stroke={p.coat}
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <path
          d={`M ${(prop.shoulderHalfW - 1).toFixed(1)} ${(shoulderY + 4).toFixed(1)} Q ${(prop.shoulderHalfW + 4.0).toFixed(1)} ${(elbowDrop + 5).toFixed(1)} 4.8 ${(phoneCy + 4.3).toFixed(1)}`}
          fill="none"
          stroke={p.coatShadow}
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.45"
        />

        <g transform={`translate(${phoneCx} ${phoneCy.toFixed(2)}) rotate(${tipDeg.toFixed(1)})`}>
          {/* Soft upward screen light glow from screen side (behind phone) */}
          <path
            d="M -3.5 -5.2 L -11 -22 Q 0 -25 11 -22 L 3.5 -5.2 Z"
            fill={phoneFlare > 0.08 ? "#E8FCFF" : "#FFF3C8"}
            opacity={(phoneFlare > 0.08 ? 0.24 + phoneFlare * 0.22 : 0.16).toFixed(2)}
          />
          <ellipse
            cx="0"
            cy="-5.6"
            rx={phoneFlare > 0.08 ? 6.5 + phoneFlare * 3 : 5}
            ry={phoneFlare > 0.08 ? 3.5 + phoneFlare * 1.8 : 2.6}
            fill={phoneFlare > 0.08 ? "#FFFFFF" : "#FFF6D6"}
            opacity={(phoneFlare > 0.08 ? 0.3 + phoneFlare * 0.24 : 0.18).toFixed(2)}
          />

          {/* LAYER 1 (BACK): Phone Body (upper half & camera module clearly visible above hands!) */}
          <g>
            <rect x="-3.4" y="-5.2" width="6.8" height="10.4" rx="1.45" fill="#262C40" />
            <rect x="-2.9" y="-4.9" width="5.8" height="0.9" rx="0.45" fill="#525E80" opacity="0.7" />
            <rect x="-2.5" y="-4.3" width="2.4" height="3.0" rx="0.7" fill="#171B28" />
            <circle cx="-1.65" cy="-3.4" r="0.52" fill="#5B6B91" />
            <circle cx="-1.65" cy="-2.0" r="0.52" fill="#5B6B91" />
            <circle cx="-0.65" cy="-2.7" r="0.3" fill="#B5C2E0" />
          </g>

          {/* LAYER 2 (FRONT): Backs of Both Hands Wrapping Across Lower Phone Back (thumbs hidden on screen side!) */}
          <g>
            {/* Left-side back of hand */}
            <path
              d="M -5.4 0.8 Q -5.4 0.1 -3.6 0.2 L -1.0 0.5 Q -0.4 0.7 -0.4 2.6 Q -0.4 4.5 -1.3 4.7 L -4.1 4.6 Q -5.4 4.4 -5.4 2.8 Z"
              fill={p.skin}
            />
            <path
              d="M -4.9 3.6 Q -3.2 4.5 -0.9 4.2"
              fill="none"
              stroke={p.skinShadow}
              strokeWidth="0.6"
              strokeLinecap="round"
              opacity="0.55"
            />
            {[1.25, 2.35, 3.45].map((ky, i) => (
              <line key={`l-${i}`} x1="-2.2" y1={ky} x2="-0.55" y2={ky} stroke={p.skinShadow} strokeWidth="0.36" opacity="0.6" />
            ))}
            {/* Right-side back of hand */}
            <path
              d="M 5.4 0.8 Q 5.4 0.1 3.6 0.2 L 1.0 0.5 Q 0.4 0.7 0.4 2.6 Q 0.4 4.5 1.3 4.7 L 4.1 4.6 Q 5.4 4.4 5.4 2.8 Z"
              fill={p.skin}
            />
            <path
              d="M 4.9 3.6 Q 3.2 4.5 0.9 4.2"
              fill="none"
              stroke={p.skinShadow}
              strokeWidth="0.6"
              strokeLinecap="round"
              opacity="0.55"
            />
            {[1.25, 2.35, 3.45].map((ky, i) => (
              <line key={`r-${i}`} x1="0.55" y1={ky} x2="2.2" y2={ky} stroke={p.skinShadow} strokeWidth="0.36" opacity="0.6" />
            ))}
          </g>
        </g>
      </g>
    );
  };

  /**
   * One-Handed Phone Grip (Right Hand, viewer's LEFT):
   * Because the viewer faces the BACK of the phone (screen faces the student),
   * the BACK OF THE HAND (dorsum + knuckles + fingers wrapping around the right edge)
   * is visible in front of the lower phone back, while the camera module stays clear above
   * and the thumb stays hidden on the screen side!
   */
  const renderOneHandPhoneForeground = () => {
    const phoneCx = -2.0;
    const phoneCy = shoulderY + prop.torsoLen * 0.44 + pose.phonePopY;
    const tipDeg = pose.phoneTipDeg;
    const elbowDrop = shoulderY + prop.torsoLen * 0.47;

    return (
      <g>
        {/* Right Arm (viewer's LEFT -X) curving smoothly inward to hold the smartphone in ONE hand */}
        <path
          d={`M ${(-prop.shoulderHalfW + 1).toFixed(1)} ${(shoulderY + 2).toFixed(1)} Q ${(-prop.shoulderHalfW - 5.2).toFixed(1)} ${(elbowDrop + 3).toFixed(1)} ${(phoneCx - 4.4).toFixed(1)} ${(phoneCy + 2.5).toFixed(1)}`}
          fill="none"
          stroke={p.coat}
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <path
          d={`M ${(-prop.shoulderHalfW + 1).toFixed(1)} ${(shoulderY + 4).toFixed(1)} Q ${(-prop.shoulderHalfW - 4.0).toFixed(1)} ${(elbowDrop + 5).toFixed(1)} ${(phoneCx - 4.0).toFixed(1)} ${(phoneCy + 4.3).toFixed(1)}`}
          fill="none"
          stroke={p.coatShadow}
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* Sleeve Cuff */}
        <rect
          x={(phoneCx - 8.1).toFixed(1)}
          y={(phoneCy - 0.5).toFixed(1)}
          width="3.2"
          height="6.2"
          rx="1.4"
          fill={p.coatShadow}
          transform={`rotate(12 ${(phoneCx - 6.5).toFixed(1)} ${(phoneCy + 2.6).toFixed(1)})`}
        />

        {/* Smartphone Held One-Handed — Back of Hand Visible Over Lower Back of Phone */}
        <g transform={`translate(${phoneCx.toFixed(1)} ${phoneCy.toFixed(2)}) rotate(${tipDeg.toFixed(1)})`}>
          {/* Soft upward screen light glow from screen side */}
          <path
            d="M -3.5 -5.2 L -11 -22 Q 0 -25 11 -22 L 3.5 -5.2 Z"
            fill={phoneFlare > 0.08 ? "#E8FCFF" : "#FFF3C8"}
            opacity={(phoneFlare > 0.08 ? 0.24 + phoneFlare * 0.22 : 0.16).toFixed(2)}
          />
          <ellipse
            cx="0"
            cy="-5.6"
            rx={phoneFlare > 0.08 ? 6.5 + phoneFlare * 3 : 5}
            ry={phoneFlare > 0.08 ? 3.5 + phoneFlare * 1.8 : 2.6}
            fill={phoneFlare > 0.08 ? "#FFFFFF" : "#FFF6D6"}
            opacity={(phoneFlare > 0.08 ? 0.3 + phoneFlare * 0.24 : 0.18).toFixed(2)}
          />

          {/* LAYER 1 (BACK): Phone Body (upper half & camera lenses completely clear above hand!) */}
          <rect x="-3.4" y="-5.2" width="6.8" height="10.4" rx="1.45" fill="#262C40" />
          <rect x="-2.9" y="-4.9" width="5.8" height="0.9" rx="0.45" fill="#525E80" opacity="0.7" />
          <rect x="-2.5" y="-4.3" width="2.4" height="3.0" rx="0.7" fill="#171B28" />
          <circle cx="-1.65" cy="-3.4" r="0.52" fill="#5B6B91" />
          <circle cx="-1.65" cy="-2.0" r="0.52" fill="#5B6B91" />
          <circle cx="-0.65" cy="-2.7" r="0.3" fill="#B5C2E0" />

          {/* LAYER 2 (FRONT): Soft Hand Contact Shadow on Phone Back */}
          <path
            d="M -3.4 0.3 L 2.2 0.3 Q 3.4 0.5 3.4 2.7 Q 3.4 4.9 2.0 5.1 L -3.4 5.1 Z"
            fill="#121622"
            opacity="0.28"
          />

          {/* LAYER 3 (FRONT): Back of Right Hand (Dorsum + Knuckles + Curled Fingers Wrapping Right Edge) */}
          <g>
            {/* Main dorsum / back of hand emerging from wrist across lower-left & center of phone back */}
            <path
              d="M -5.1 0.8 Q -5.0 -0.1 -3.0 -0.1 L 1.6 0.0 Q 2.6 0.1 2.6 2.3 Q 2.6 4.7 1.4 4.8 L -3.4 4.7 Q -5.1 4.6 -5.1 2.8 Z"
              fill={p.skin}
            />
            {/* Warm subtle top highlight along back of hand */}
            <path
              d="M -3.8 0.55 Q -1.2 0.25 1.1 0.55"
              fill="none"
              stroke="#FFF2E2"
              strokeWidth="0.55"
              strokeLinecap="round"
              opacity="0.45"
            />
            {/* Soft underside dorsum contour shade */}
            <path
              d="M -4.4 4.05 Q -1.5 4.7 1.6 4.35"
              fill="none"
              stroke={p.skinShadow}
              strokeWidth="0.65"
              strokeLinecap="round"
              opacity="0.5"
            />
            {/* 4 Sculpted Fingers Extending Across Lower-Right Back & Curling Over Phone's Right Edge */}
            {[
              { y: -0.12, w: 2.55 },
              { y: 1.08, w: 2.78 },
              { y: 2.28, w: 2.72 },
              { y: 3.48, w: 2.42 },
            ].map((f, i) => (
              <g key={i}>
                <rect
                  x="1.15"
                  y={f.y}
                  width={f.w}
                  height="1.08"
                  rx="0.54"
                  fill={p.skin}
                  stroke={p.skinShadow}
                  strokeWidth="0.22"
                />
                {/* Knuckle crease subtly separating back of hand into 4 fingers */}
                <line
                  x1="0.85"
                  y1={(f.y + 1.08).toFixed(2)}
                  x2="2.6"
                  y2={(f.y + 1.08).toFixed(2)}
                  stroke={p.skinShadow}
                  strokeWidth="0.34"
                  opacity="0.55"
                />
              </g>
            ))}
          </g>
        </g>
      </g>
    );
  };

  /**
   * Left Arm (viewer's RIGHT +X) Reaching Out and Clutching the Fixed Vertical Railing Pole!
   * Anatomically correct grip: the palm presses against the BACK of the pole (hidden behind it!),
   * the sleeve & wrist stop cleanly at the pole's inner left edge, and ONLY the 4 curled fingers
   * wrap across the front cylinder of the yellow pole!
   */
  const renderPoleClutchLeftArm = () => {
    const rad = (pose.torsoDeg * Math.PI) / 180;
    const localShX = (prop.shoulderHalfW - 1.0) * pose.breathScale;
    const localShY = shoulderY + 1.8 - hipY;
    const shX = pelvisX + localShX * Math.cos(rad) - localShY * Math.sin(rad);
    const shY = hipY + localShX * Math.sin(rad) + localShY * Math.cos(rad);

    // Fixed pole anchor in floor-anchored local rig coordinates (pole half-width ~2.02u)
    const handX = poleTargetLocalX;
    const handY = shoulderY + 9.8 - pose.hipY;

    // Natural slight downward elbow sag between shoulder and pole's inner left edge
    const elbowX = shX + (handX - 2.4 - shX) * 0.5;
    const elbowY = Math.max(shY, handY) + 7.4;

    return (
      <g>
        {/* Teal Hoodie Sleeve & Forearm Stopping Cleanly at the Inner Left Edge of the Pole (Behind Pole!) */}
        <path
          d={`M ${shX.toFixed(2)} ${shY.toFixed(2)} Q ${elbowX.toFixed(2)} ${elbowY.toFixed(2)} ${(handX - 2.6).toFixed(2)} ${(handY + 0.5).toFixed(2)}`}
          fill="none"
          stroke={p.coat}
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        {/* Soft Underside Sleeve Shadow */}
        <path
          d={`M ${shX.toFixed(2)} ${(shY + 2.0).toFixed(2)} Q ${elbowX.toFixed(2)} ${(elbowY + 2.2).toFixed(2)} ${(handX - 2.7).toFixed(2)} ${(handY + 2.2).toFixed(2)}`}
          fill="none"
          stroke={p.coatShadow}
          strokeWidth="2.3"
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* Hoodie Wrist Cuff Stopping Cleanly Left of the Pole Cylinder */}
        <rect
          x={(handX - 6.1).toFixed(2)}
          y={(handY - 2.8).toFixed(2)}
          width="3.2"
          height="6.4"
          rx="1.4"
          fill={p.coatShadow}
          transform={`rotate(-12 ${(handX - 4.5).toFixed(2)} ${(handY + 0.4).toFixed(2)})`}
        />
        {/* ONLY 4 Curled Fingers Wrapping Across the Front of the Vertical Yellow Pole (ZERO Palm in Front!) */}
        <g transform={`translate(${handX.toFixed(2)} ${handY.toFixed(2)})`}>
          {/* Soft finger contact shadow cast onto the yellow pole */}
          <rect x="-1.95" y="-2.6" width="4.1" height="5.9" rx="1.2" fill="#6E4B00" opacity="0.22" />
          {/* 4 sculpted curled fingers hugging the front cylinder of the pole */}
          {[
            { y: -2.95, w: 3.9 },
            { y: -1.45, w: 4.15 },
            { y: 0.05, w: 4.1 },
            { y: 1.55, w: 3.75 },
          ].map((f, i) => (
            <g key={i}>
              <rect
                x="-1.9"
                y={f.y}
                width={f.w}
                height="1.36"
                rx="0.68"
                fill={p.skin}
                stroke={p.skinShadow}
                strokeWidth="0.26"
              />
              {/* Subtle knuckle highlight along curved pole front */}
              <line
                x1="-0.9"
                y1={(f.y + 0.38).toFixed(2)}
                x2={(f.w - 2.6).toFixed(2)}
                y2={(f.y + 0.38).toFixed(2)}
                stroke="#FFF2E2"
                strokeWidth="0.32"
                strokeLinecap="round"
                opacity="0.42"
              />
            </g>
          ))}
        </g>
      </g>
    );
  };

  /**
   * True Side-Profile Head facing +X (zero mixed front-face on side runner!):
   * Profile nose bump on +X, single ear behind midline, swept back hair / Maya trailing ponytail,
   * Sam's profile glasses lens + temple arm, single eye & brow on +X face half, profile smile/talk.
   */
  const renderSideHead = () => {
    const rx = prop.headRx * 0.94;
    const ry = prop.headRy;
    return (
      <g
        transform={`translate(0.8 ${headY.toFixed(1)}) rotate(${pose.headDeg.toFixed(1)})`}
        stroke={outline}
        strokeWidth={outlineW}
      >
        {/* Trailing Ponytail / Animal Ears Behind Profile Head */}
        <g transform={`rotate(${(pose.hairLagDeg * 0.65).toFixed(1)})`}>
          {cast === "dog" && (
            <g transform={`rotate(${(18 + pose.earTwitchDeg).toFixed(1)} -4.5 -3)`}>
              <ellipse cx="-4.5" cy="4.2" rx="5.0" ry="11.2" fill={p.hair} />
              <ellipse cx="-4.1" cy="4.8" rx="2.6" ry="7.2" fill={p.skin} opacity="0.52" stroke="none" />
            </g>
          )}
          {cast === "cat" && (
            <g transform={`rotate(${(pose.earTwitchDeg * 0.6).toFixed(1)} -3 -10)`}>
              <path d="M -8 -6 Q -6.5 -19 -3.2 -19 Q 0 -17 2 -10 Z" fill={p.hair} />
              <path d="M -6 -8 Q -5 -15 -3.4 -15 Q -1.5 -14 0.4 -10 Z" fill="#FFA6B2" stroke="none" />
            </g>
          )}
          {cast === "bunny" && (
            <g transform={`rotate(${(-14 + pose.earTwitchDeg).toFixed(1)} -3 -11)`}>
              <ellipse cx="-4.2" cy="-22" rx="4.2" ry="12.8" fill={p.skin} />
              <ellipse cx="-3.6" cy="-21" rx="2.0" ry="8.6" fill="#F896A8" stroke="none" />
            </g>
          )}
          {actorKey === "maya" && (cast === "classic" || cast === "astro" || cast === "noir") && (
            <>
              <path
                d={`M -9.5 -4.5 Q ${(-21 + pose.hairLagDeg * 0.14).toFixed(1)} -2.5 ${(-22.5 + pose.hairLagDeg * 0.18).toFixed(1)} 6.8 Q ${(-15 + pose.hairLagDeg * 0.1).toFixed(1)} 7.2 -10.5 0.5 Z`}
                fill={p.hair}
              />
              <circle cx="-10.2" cy="-4.2" r="2.4" fill={p.accent} />
            </>
          )}
        </g>

        {/* Profile Skull & Jaw Silhouette with Subtle +X Nose Bump */}
        <path
          d={`M -2 ${(-ry).toFixed(1)} C ${(rx * 0.85).toFixed(1)} ${(-ry).toFixed(1)} ${(rx + 0.4).toFixed(1)} -4.5 ${(rx + 0.5).toFixed(1)} -1.0 L ${(rx + 2.4).toFixed(1)} 1.5 Q ${(rx + 0.6).toFixed(1)} 2.7 ${(rx - 0.1).toFixed(1)} 3.6 C ${(rx - 0.4).toFixed(1)} ${(ry * 0.85).toFixed(1)} 3.2 ${(ry + 0.8).toFixed(1)} -2.2 ${(ry + 0.5).toFixed(1)} C ${(-rx).toFixed(1)} ${(ry * 0.72).toFixed(1)} ${(-rx - 0.6).toFixed(1)} ${(-ry * 0.65).toFixed(1)} -2 ${(-ry).toFixed(1)} Z`}
          fill={p.skin}
        />

        {/* Soft Back-of-Jaw Shading */}
        <path
          d={`M -2 ${(-ry).toFixed(1)} C ${(-rx - 0.5).toFixed(1)} ${(-ry * 0.6).toFixed(1)} ${(-rx - 0.4).toFixed(1)} ${(ry * 0.7).toFixed(1)} -2.2 ${(ry + 0.5).toFixed(1)} Q -5.8 0 -2 ${(-ry).toFixed(1)} Z`}
          fill={p.skinShadow}
          opacity={isNoir ? "0.85" : "0.24"}
        />

        {/* Profile Hair Cap Sweeping Back (-X) with Character Silhouette */}
        {cast !== "dog" && cast !== "cat" && (
          <>
            {actorKey === "maya" && (
              <>
                <path
                  d={`M -11.6 3.5 C -12.6 -7.2 -6.4 -13.2 3.2 -12.4 C 8.8 -11.8 11.4 -7.6 10.6 -4.0 C 5.8 -6.0 0.8 -5.2 -2.6 -1.4 C -4.6 1.0 -6.4 4.2 -11.6 3.5 Z`}
                  fill={p.hair}
                />
                <rect x="2.2" y="-8.4" width="4.4" height="1.9" rx="0.9" fill={p.accent} transform="rotate(14 4.4 -7.5)" />
              </>
            )}
            {actorKey === "leo" && (
              <>
                <path
                  d={`M -11.6 3.2 C -12.8 -7.8 -6.6 -13.6 3.6 -12.8 C 9.4 -12.2 12.2 -8.2 11.2 -4.8 C 6.6 -7.2 1.2 -6.2 -2.5 -2.2 C -4.8 0.4 -6.6 4.0 -11.6 3.2 Z`}
                  fill={p.hair}
                />
                <path d="M -5.5 -12.2 Q 1.5 -19.5 8.2 -11.2 Q 12.2 -14.8 12.6 -7.8 Z" fill={p.hair} />
              </>
            )}
            {actorKey === "sam" && (
              <path
                d={`M -11.5 3.6 C -12.8 -7.4 -6.4 -13.2 3.4 -12.4 C 9.0 -11.8 11.4 -7.6 10.4 -4.2 C 5.4 -6.2 0.2 -5.4 -2.8 -1.6 C -5.0 1.2 -6.8 4.4 -11.5 3.6 Z`}
                fill={p.hair}
              />
            )}
            {actorKey === "stu" && (
              <>
                <path
                  d={`M -12.0 3.5 C -13.4 -7.8 -6.8 -13.8 3.6 -12.8 C 9.6 -12.0 12.2 -7.6 11.0 -3.8 C 6.4 -6.4 0.8 -5.4 -2.8 -1.4 C -5.2 1.4 -7.0 4.4 -12.0 3.5 Z`}
                  fill={p.hair}
                />
                <path d="M -6.2 -9.4 Q 1 -12.2 7.2 -8.8" fill="none" stroke={p.hairHi} strokeWidth="1.25" strokeLinecap="round" opacity="0.55" />
              </>
            )}
          </>
        )}

        {/* Single Profile Ear Slightly Behind Midline */}
        {cast !== "dog" && (
          <g>
            <circle cx="-3.0" cy="1.6" r="2.7" fill={p.skin} />
            <path d="M -3.5 0.5 Q -2.2 1.6 -3.5 2.7" fill="none" stroke={p.skinShadow} strokeWidth="0.9" strokeLinecap="round" />
          </g>
        )}

        {/* Rosy Cheek on Front (+X) Face */}
        {!isNoir && <ellipse cx="5.2" cy="3.6" rx="2.3" ry="1.35" fill={p.cheek} opacity={isSketch ? "0.62" : "0.44"} stroke="none" />}

        {/* Single Profile Brow & Eye on +X Face Half */}
        <path
          d={isSurprised ? "M 3.4 -5.8 Q 6.0 -7.6 8.6 -5.4" : "M 3.6 -4.5 Q 6.0 -5.4 8.6 -4.3"}
          fill="none"
          stroke={isNoir ? "#11131A" : p.hair}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {isBlinking ? (
          <path d="M 4.4 -0.4 Q 6.4 1.2 8.4 -0.4" fill="none" stroke="#1E1B24" strokeWidth="1.5" strokeLinecap="round" />
        ) : (
          <g stroke="none">
            <ellipse cx="6.6" cy="-0.6" rx="1.6" ry={isSurprised ? "2.05" : "1.8"} fill="#1E1B24" />
            <circle cx="7.2" cy="-1.2" r="0.62" fill="#FFFFFF" />
          </g>
        )}

        {/* Sam's Profile Glasses (Front Lens + Side Temple Arm to Ear!) */}
        {(actorKey === "sam" || accessory === "glasses") && cast !== "bunny" && (
          <g fill="none" stroke={isNoir ? "#11131A" : "#22202B"} strokeWidth="1.3">
            <rect x="4.0" y="-3.5" width="5.4" height="5.2" rx="1.8" />
            <line x1="-2.2" y1="-0.8" x2="4.0" y2="-0.8" />
          </g>
        )}

        {/* Profile Mouth on +X Edge */}
        {isSurprised ? (
          <ellipse cx="8.2" cy="5.2" rx="1.9" ry="2.7" fill="#6F232C" />
        ) : effectiveSpeaking ? (
          <path
            d={`M 5.4 4.8 Q 8.0 ${(5.2 + talkPulse * 3.0).toFixed(1)} 9.8 4.8 Q 7.8 4.4 5.4 4.8 Z`}
            fill="#7C2D36"
          />
        ) : isHappy ? (
          <path d="M 5.2 4.8 Q 7.8 6.8 9.8 4.6" fill="none" stroke="#8C4235" strokeWidth="1.45" strokeLinecap="round" />
        ) : (
          <path d="M 5.8 5.0 Q 7.8 5.9 9.5 4.9" fill="none" stroke="#8C4235" strokeWidth="1.3" strokeLinecap="round" />
        )}

        {/* Astro Helmet in Profile */}
        {cast === "astro" && (
          <g>
            <circle cx="0" cy="-0.5" r="16.0" fill="#A5F3FC" fillOpacity="0.14" stroke="#FAF7F2" strokeWidth="2.2" />
            <path d="M -8 -9 Q 0 -13 7 -9" fill="none" stroke="#FFFFFF" strokeWidth="2.0" strokeLinecap="round" opacity="0.76" />
            <rect x="-10" y="11" width="20" height="4.2" rx="2.1" fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
          </g>
        )}

        {/* Noir Fedora in Profile */}
        {isNoir && (
          <g transform="translate(0 -8)">
            <path d="M -10.5 0 L -7.8 -10 Q 1 -13 8.5 -9.5 L 11 0 Z" fill="#151821" />
            <rect x="-10" y="-3" width="20.5" height="2.8" fill={actorKey === "sam" ? p.pinColor : "#2B3140"} />
            <ellipse cx="1.2" cy="0.5" rx="17.5" ry="3.3" fill="#11131A" stroke="#475569" strokeWidth="0.8" />
          </g>
        )}
      </g>
    );
  };

  /** Front / Three-Quarter Head */
  const renderFrontHead = (featureShiftX = 0) => (
    <g
      transform={`translate(0 ${headY.toFixed(1)}) rotate(${pose.headDeg.toFixed(1)})`}
      stroke={outline}
      strokeWidth={outlineW}
    >
      {/* Back Hair / Cat Ears / Dog Ears / Bunny Ears */}
      <g transform={`rotate(${(pose.hairLagDeg * 0.45).toFixed(1)})`}>
        {cast === "dog" && (
          <>
            <g transform={`rotate(${(14 + pose.earTwitchDeg).toFixed(1)} -13.5 -4)`}>
              <ellipse cx="-13.5" cy="4.2" rx="5.4" ry="11.6" fill={p.hair} />
              <ellipse cx="-13.1" cy="5.2" rx="2.8" ry="7.4" fill={p.skin} opacity="0.52" stroke="none" />
            </g>
            <g transform={`rotate(${(-14 - pose.earTwitchDeg).toFixed(1)} 13.5 -4)`}>
              <ellipse cx="13.5" cy="4.2" rx="5.4" ry="11.6" fill={p.hair} />
              <ellipse cx="13.1" cy="5.2" rx="2.8" ry="7.4" fill={p.skin} opacity="0.52" stroke="none" />
            </g>
          </>
        )}

        {cast === "cat" && (
          <>
            <g transform={`rotate(${(pose.earTwitchDeg * 0.6).toFixed(1)} -9 -10)`}>
              <path d="M -12.4 -6 Q -11.4 -20.5 -8.8 -20.5 Q -5.6 -18.5 -2 -12 Z" fill={p.skin} />
              <path d="M -10.5 -8 Q -9.6 -16.8 -8.5 -16.8 Q -6.6 -15.5 -4.2 -12 Z" fill="#FF879A" stroke="none" />
            </g>
            <g transform={`rotate(${(-pose.earTwitchDeg * 0.6).toFixed(1)} 9 -10)`}>
              <path d="M 12.4 -6 Q 11.4 -20.5 8.8 -20.5 Q 5.6 -18.5 2 -12 Z" fill={p.skin} />
              <path d="M 10.5 -8 Q 9.6 -16.8 8.5 -16.8 Q 6.6 -15.5 4.2 -12 Z" fill="#FF879A" stroke="none" />
            </g>
          </>
        )}

        {cast === "bunny" && (
          <>
            {/* Sculpted plush claymation bunny ears rooted directly into the creamy-oat fur head */}
            <g transform={`rotate(${(-11 + pose.earTwitchDeg).toFixed(1)} -6.2 -10)`}>
              <ellipse cx="-6.2" cy="-22.5" rx="5.0" ry="13.8" fill={p.skin} />
              <ellipse cx="-5.6" cy="-21.5" rx="2.6" ry="9.4" fill="#F896A8" stroke="none" />
            </g>
            <g transform={`rotate(${(13 - pose.earTwitchDeg).toFixed(1)} 6.2 -10)`}>
              <ellipse cx="6.2" cy="-22.5" rx="5.0" ry="13.8" fill={p.skin} />
              <ellipse cx="5.6" cy="-21.5" rx="2.6" ry="9.4" fill="#F896A8" stroke="none" />
            </g>
          </>
        )}

        {(cast === "classic" || cast === "astro" || cast === "noir") && (
          <>
            {actorKey === "maya" && (
              <>
                <ellipse
                  cx="-13.8"
                  cy="-1"
                  rx="6.2"
                  ry="10.2"
                  fill={p.hair}
                  transform={`rotate(${(18 + pose.hairLagDeg).toFixed(1)} -13.8 -2)`}
                />
                <circle cx="-11.5" cy="-6.8" r="2.5" fill={p.accent} />
                <ellipse cx="0" cy="-2.2" rx={prop.headRx + 1.4} ry={prop.headRy + 1.6} fill={p.hair} />
              </>
            )}
            {actorKey === "leo" && (
              <>
                <ellipse cx="0" cy="-2.6" rx={prop.headRx + 1.3} ry={prop.headRy + 1.4} fill={p.hair} />
                <path d="M -8.5 -12 Q -3.5 -20 2 -12.5 Q 7.5 -18.5 11.2 -10 Z" fill={p.hair} />
              </>
            )}
            {actorKey === "sam" && (
              <ellipse cx="0" cy="-2.4" rx={prop.headRx + 1.2} ry={prop.headRy + 1.4} fill={p.hair} />
            )}
            {actorKey === "stu" && (
              <path
                d={`M -12.5 -1.5 Q -15.5 -6 -13.2 -11.5 Q -7 -16.5 2 -15.5 Q 11.5 -14.2 13.4 -6.5 Q 14.2 0 11.8 4 L -11.8 4 Z`}
                fill={p.hair}
              />
            )}
          </>
        )}
      </g>

      {/* Human Ears (Omitted on full sculpted clay animals: Dog & Bunny!) */}
      {cast !== "dog" && cast !== "bunny" && (
        <>
          <circle cx={-(prop.headRx + 0.4)} cy="1.2" r="2.7" fill={p.skin} />
          {featureShiftX < 2.2 && <circle cx={prop.headRx + 0.4} cy="1.2" r="2.7" fill={p.skinShadow} />}
        </>
      )}

      {/* Sculpted Face */}
      <ellipse cx="0" cy="0.5" rx={prop.headRx} ry={prop.headRy} fill={p.skin} />

      {/* Soft Tonal Side Shadow */}
      <path
        d={
          isNoir
            ? `M 0 ${-prop.headRy} A ${prop.headRx} ${prop.headRy} 0 0 1 0 ${prop.headRy + 1} Z`
            : `M 2.8 ${-prop.headRy + 0.6} A ${prop.headRx} ${prop.headRy} 0 0 1 2.8 ${prop.headRy + 0.5} A 8.8 ${prop.headRy} 0 0 0 2.8 ${-prop.headRy + 0.6} Z`
        }
        fill={p.skinShadow}
        opacity={isNoir ? "0.86" : "0.26"}
      />

      {/* Facial Features Group (shifted slightly for 3/4 turns) */}
      <g transform={`translate(${featureShiftX.toFixed(1)} 0)`}>
        {cast === "cat" && (
          <g stroke="none">
            {/* 3 subtle tabby forehead stripes matching production kuromate-character-svg */}
            <path d="M -4.2 -11.4 Q -3.6 -8.4 -3.2 -6.2" fill="none" stroke="#C85A14" strokeWidth="1.45" strokeLinecap="round" opacity="0.88" />
            <path d="M 0 -12.0 L 0 -5.9" fill="none" stroke="#C85A14" strokeWidth="1.55" strokeLinecap="round" opacity="0.9" />
            <path d="M 4.2 -11.4 Q 3.6 -8.4 3.2 -6.2" fill="none" stroke="#C85A14" strokeWidth="1.45" strokeLinecap="round" opacity="0.88" />
            {/* Soft cream muzzle/cheeks */}
            <ellipse cx="0" cy="4.4" rx="6.4" ry="4.2" fill="#FFF8F0" opacity="0.94" />
            <ellipse cx="-3.1" cy="3.8" rx="3.4" ry="2.5" fill="#FFF8F0" opacity="0.96" />
            <ellipse cx="3.1" cy="3.8" rx="3.4" ry="2.5" fill="#FFF8F0" opacity="0.96" />
            <g stroke="#9A6842" strokeWidth="0.95" strokeLinecap="round" opacity="0.72">
              <line x1="-13.2" y1="2.8" x2="-7.6" y2="3.2" />
              <line x1="-13.2" y1="5.4" x2="-7.6" y2="5.0" />
              <line x1="13.2" y1="2.8" x2="7.6" y2="3.2" />
              <line x1="13.2" y1="5.4" x2="7.6" y2="5.0" />
            </g>
          </g>
        )}

        {cast === "dog" && (
          <g stroke="none">
            <ellipse cx="0" cy="4.4" rx="6.6" ry="4.6" fill="#FCE6BD" />
            <ellipse cx="0" cy="2.1" rx="2.65" ry="1.85" fill="#1E1B24" />
            <ellipse cx="-0.7" cy="1.5" rx="0.8" ry="0.45" fill="#FFFFFF" opacity="0.42" />
          </g>
        )}

        {cast === "bunny" && (
          <g stroke="none">
            {/* Sculpted warm creamy-oat bunny forehead tuft, cream muzzle cheeks & whiskers */}
            <path d="M -3.5 -9.5 Q 0 -14.2 3.2 -9.4 Q 1.2 -11.0 -1.2 -10.8 Z" fill={p.skin} />
            <ellipse cx="-2.9" cy="3.7" rx="4.1" ry="3.1" fill="#FFFBF5" opacity="0.94" />
            <ellipse cx="2.9" cy="3.7" rx="4.1" ry="3.1" fill="#FFFBF5" opacity="0.94" />
            <g stroke="#A69786" strokeWidth="0.95" strokeLinecap="round" opacity="0.78">
              <line x1="-12.5" y1="2.6" x2="-7.2" y2="3.2" />
              <line x1="-12.2" y1="5.2" x2="-7.2" y2="4.9" />
              <line x1="12.5" y1="2.6" x2="7.2" y2="3.2" />
              <line x1="12.2" y1="5.2" x2="7.2" y2="4.9" />
            </g>
          </g>
        )}

        {!isNoir && (
          <g stroke="none">
            <ellipse cx="-6.6" cy="3.5" rx="2.4" ry="1.4" fill={isSketch ? "#EFA499" : p.cheek} opacity={isSketch ? "0.62" : "0.42"} />
            <ellipse cx="6.6" cy="3.5" rx="2.4" ry="1.4" fill={isSketch ? "#EFA499" : p.cheek} opacity={isSketch ? "0.62" : "0.42"} />
          </g>
        )}

        {cast !== "dog" && cast !== "cat" && cast !== "bunny" && (
          <>
            {actorKey === "maya" && (
              <>
                <path d="M -11.6 -2.2 C -8.5 -12.5 8.5 -12.5 11.6 -2.2 C 5.4 -6.8 -4.5 -7.2 -11.6 -2.2 Z" fill={p.hair} />
                <rect x="4" y="-8.4" width="4.8" height="2.0" rx="1" fill={p.accent} transform="rotate(14 6.5 -7.5)" />
              </>
            )}
            {actorKey === "leo" && (
              <path d="M -11.5 -3 C -7 -12.5 7 -12.5 11.5 -3 C 5.5 -7.8 -4.5 -7.8 -11.5 -3 Z" fill={p.hair} />
            )}
            {actorKey === "sam" && (
              <path d="M -11.6 -2.8 C -7.4 -12.5 7.4 -12.5 11.6 -3 C 3.8 -7 -2.8 -6.6 -11.6 -2.8 Z" fill={p.hair} />
            )}
            {actorKey === "stu" && (
              <>
                <path
                  d="M -11.8 -1.8 C -10 -12.8 8.5 -13.2 11.6 -2.2 C 9.4 -5.2 6.8 -7.2 5.4 -4.6 C 2 -6.2 -5.5 -5.8 -11.8 -1.8 Z"
                  fill={p.hair}
                />
                <path d="M -7.5 -9.5 Q -1 -12.2 6.2 -9.0" fill="none" stroke={p.hairHi} strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
              </>
            )}
          </>
        )}

        {/* Eyebrows */}
        <path
          d={isSurprised ? "M -6.8 -5.8 Q -4.2 -7.8 -1.8 -5.6" : "M -6.4 -4.5 Q -4.2 -5.4 -1.8 -4.5"}
          fill="none"
          stroke={isNoir ? "#11131A" : p.hair}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d={isSurprised ? "M 1.8 -5.6 Q 4.2 -7.8 6.8 -5.8" : "M 1.8 -4.5 Q 4.2 -5.4 6.4 -4.5"}
          fill="none"
          stroke={isNoir ? "#11131A" : p.hair}
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Eyes (stroke="none" prevents outlineWidth from bloating Sketchbook eyes into hollow black buttons!) */}
        {isBlinking ? (
          <>
            <path d="M -6.4 -0.4 Q -4.2 1.2 -2.0 -0.4" fill="none" stroke="#1E1B24" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 2.0 -0.4 Q 4.2 1.2 6.4 -0.4" fill="none" stroke="#1E1B24" strokeWidth="1.5" strokeLinecap="round" />
          </>
        ) : (
          <g stroke="none" transform={eyeLookX !== 0 || eyeLookY !== 0 ? `translate(${eyeLookX.toFixed(2)} ${eyeLookY.toFixed(2)})` : undefined}>
            <circle cx="-4.2" cy="-0.6" r={isSurprised ? "2.1" : "1.8"} fill="#1E1B24" />
            <circle cx="-3.6" cy="-1.25" r="0.68" fill="#FFFFFF" />
            <circle cx="4.2" cy="-0.6" r={isSurprised ? "2.1" : "1.8"} fill="#1E1B24" />
            <circle cx="4.8" cy="-1.25" r="0.68" fill="#FFFFFF" />
          </g>
        )}

        {/* Glasses */}
        {(actorKey === "sam" || accessory === "glasses") && cast !== "bunny" && (
          <g fill="none" stroke={isNoir ? "#11131A" : "#22202B"} strokeWidth="1.3">
            <rect x="-8.0" y="-3.6" width="6.6" height="5.4" rx="2.0" />
            <rect x="1.4" y="-3.6" width="6.6" height="5.4" rx="2.0" />
            <line x1="-1.4" y1="-0.9" x2="1.4" y2="-0.9" />
          </g>
        )}

        {/* Nose */}
        {cast === "cat" || cast === "bunny" ? (
          <ellipse cx="0" cy="2.3" rx="2.05" ry="1.35" fill={cast === "cat" ? "#FF879A" : "#F896A8"} stroke="none" />
        ) : cast !== "dog" ? (
          <path d="M -0.4 0.9 Q 0.8 1.8 -0.2 2.5" fill="none" stroke={p.skinShadow} strokeWidth="1.0" strokeLinecap="round" />
        ) : null}

        {/* Mouth */}
        {isSurprised ? (
          <ellipse cx="0" cy="5.4" rx="2.5" ry="3.3" fill="#6F232C" stroke="none" />
        ) : effectiveSpeaking ? (
          <g stroke="none">
            <path
              d={`M -3.5 4.6 Q 0 ${(5.2 + talkPulse * 3.4).toFixed(1)} 3.5 4.6 Q 0 ${(4.6 - talkPulse * 0.4).toFixed(1)} -3.5 4.6 Z`}
              fill="#7C2D36"
            />
            {talkPulse > 0.35 && (
              <path d="M -2.3 4.8 L 2.3 4.8" stroke="#FAF7F2" strokeWidth="1.0" strokeLinecap="round" />
            )}
          </g>
        ) : cast === "dog" ? (
          <path d="M -3.2 4.8 Q 0 6.8 3.2 4.8" fill="none" stroke="#5A3921" strokeWidth="1.25" strokeLinecap="round" />
        ) : cast === "cat" || cast === "bunny" ? (
          <path d="M -3.0 4.6 Q -1.5 6.0 0 4.3 Q 1.5 6.0 3.0 4.6" fill="none" stroke="#7A4C3C" strokeWidth="1.15" strokeLinecap="round" />
        ) : isHappy ? (
          <path d="M -3.8 4.4 Q 0 7.6 3.8 4.4" fill="none" stroke="#8C4235" strokeWidth="1.5" strokeLinecap="round" />
        ) : (
          <path d="M -2.6 4.8 Q 0 6.2 2.6 4.8" fill="none" stroke="#8C4235" strokeWidth="1.35" strokeLinecap="round" />
        )}
      </g>

      {/* Astro Helmet (Slightly roomier clear bubble visor matching chunky space suit!) */}
      {cast === "astro" && (
        <g>
          <circle cx="0" cy="-0.5" r="17.2" fill="#A5F3FC" fillOpacity="0.16" stroke="#FAF7F2" strokeWidth="2.6" />
          <path d="M -10.5 -8.5 Q -3.5 -13.2 5 -10.5" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.82" />
          <rect x="-12" y="11.2" width="24" height="4.8" rx="2.4" fill="#CBD5E1" stroke="#334155" strokeWidth="1.2" />
        </g>
      )}

      {/* Noir Fedora */}
      {isNoir && (
        <g transform="translate(0 -8)">
          <path d="M -10 -3 Q 0 -14 10 -3" fill="none" stroke="#CBD5E1" strokeWidth="1.5" opacity="0.65" />
          <path d="M -11 0 L -8.2 -10 Q 0 -13 8.2 -10 L 11 0 Z" fill="#151821" />
          <rect x="-10.5" y="-3" width="21" height="2.8" fill={actorKey === "sam" ? p.pinColor : "#2B3140"} />
          <polygon points="6.5,-2.8 11,-8.5 9.2,-1.8" fill={actorKey === "maya" ? p.pinColor : "#CBD5E1"} />
          <ellipse cx="0" cy="0.5" rx="18" ry="3.5" fill="#11131A" stroke="#475569" strokeWidth="0.8" />
        </g>
      )}
    </g>
  );

  /** True Side-Profile Torso (~58% of front width, clear chest on +X and back on -X) */
  const renderSideTorso = () => {
    const chestX = prop.shoulderHalfW * 0.62;
    const backX = -prop.shoulderHalfW * 0.56;
    const waistF = prop.waistHalfW * 0.62;
    const waistB = -prop.waistHalfW * 0.54;
    return (
      <g stroke={outline} strokeWidth={outlineW}>
        {isNoir ? (
          <>
            <path
              d={`M ${backX.toFixed(1)} ${shoulderY - 1} Q 0 ${shoulderY - 5} ${chestX.toFixed(1)} ${shoulderY - 1} Q ${(chestX + 1.8).toFixed(1)} ${(shoulderY + prop.torsoLen * 0.45).toFixed(1)} ${(waistF + 4 + pose.coatSwayDeg * 0.3).toFixed(1)} ${(hipY + 14).toFixed(1)} Q 0 ${(hipY + 17).toFixed(1)} ${(waistB - 5 + pose.coatSwayDeg * 0.35).toFixed(1)} ${(hipY + 14).toFixed(1)} Z`}
              fill={p.coat}
            />
            <path
              d={`M ${(chestX - 2.5).toFixed(1)} ${shoulderY} L ${(chestX + 0.8).toFixed(1)} ${shoulderY + 15} L ${(chestX - 3.6).toFixed(1)} ${shoulderY + 13} Z`}
              fill={p.inner}
            />
            <rect x={waistB - 2} y={hipY - 6} width={waistF - waistB + 4} height="4" rx="1.2" fill="#11131A" />
          </>
        ) : (
          <>
            {/* Tapered side-profile torso with natural chest curve (+X) & back contour (-X) */}
            <path
              d={`M ${backX.toFixed(1)} ${shoulderY} Q 0 ${shoulderY - 4.8} ${chestX.toFixed(1)} ${shoulderY} Q ${(chestX + 2.0).toFixed(1)} ${(shoulderY + prop.torsoLen * 0.38).toFixed(1)} ${(waistF + 1.2).toFixed(1)} ${(hipY + 2.4).toFixed(1)} Q 0 ${(hipY + 5.0).toFixed(1)} ${(waistB - 1.2).toFixed(1)} ${(hipY + 2.4).toFixed(1)} Q ${(backX - 0.8).toFixed(1)} ${(shoulderY + prop.torsoLen * 0.45).toFixed(1)} ${backX.toFixed(1)} ${shoulderY} Z`}
              fill={p.coat}
            />
            {/* Back-edge shading to read depth cleanly */}
            <path
              d={`M ${backX.toFixed(1)} ${shoulderY} Q -1.5 ${shoulderY - 2} -1.0 ${shoulderY + 2} L -1.5 ${(hipY + 4.2).toFixed(1)} Q ${(waistB * 0.7).toFixed(1)} ${(hipY + 4).toFixed(1)} ${(waistB - 1.2).toFixed(1)} ${(hipY + 2.4).toFixed(1)} Z`}
              fill={p.coatShadow}
              opacity={isSketch ? "0.22" : "0.34"}
            />
            {/* Front chest highlight */}
            {!isSketch && (
              <path
                d={`M ${(chestX - 0.8).toFixed(1)} ${(shoulderY + 3).toFixed(1)} Q ${(chestX + 0.8).toFixed(1)} ${(shoulderY + prop.torsoLen * 0.4).toFixed(1)} ${(waistF - 0.4).toFixed(1)} ${(hipY - 1).toFixed(1)}`}
                fill="none"
                stroke={p.coatRim}
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.55"
              />
            )}

            {/* Side-Profile Outfit Signature Details */}
            {cast === "astro" ? (
              <>
                <rect x="0.5" y={shoulderY + 7} width="7.2" height="10.5" rx="2" fill="#1E293B" />
                <circle cx="4.8" cy={shoulderY + 12} r="1.8" fill={p.accent} />
                <rect x={waistB - 1} y={hipY - 5} width={waistF - waistB + 2.5} height="4.0" rx="1.2" fill={p.accent} />
              </>
            ) : actorKey === "maya" ? (
              <>
                {/* Maya Cobalt Hoodie cream stripe + hood fold on back + coral chest drawstring */}
                <rect x={waistB - 1} y={hipY - 11} width={waistF - waistB + 2.4} height="5.0" fill={p.inner} opacity="0.94" />
                <path d={`M ${(backX - 1.5).toFixed(1)} ${(shoulderY - 1).toFixed(1)} Q -5 ${(shoulderY + 5).toFixed(1)} 2 ${(shoulderY + 2).toFixed(1)}`} fill="none" stroke={p.coatShadow} strokeWidth="3.2" strokeLinecap="round" />
                <line x1={(chestX - 1.2).toFixed(1)} y1={shoulderY + 3} x2={(chestX + 0.2).toFixed(1)} y2={shoulderY + 13} stroke={p.accent} strokeWidth="1.5" strokeLinecap="round" />
              </>
            ) : actorKey === "leo" ? (
              <>
                {/* Leo Varsity Jacket front cream tee edge + pocket accent */}
                <path d={`M ${(chestX - 3.2).toFixed(1)} ${shoulderY - 1} L ${(chestX + 0.8).toFixed(1)} ${shoulderY + 1} L ${(waistF + 0.8).toFixed(1)} ${hipY + 2} L ${(waistF - 2.6).toFixed(1)} ${hipY + 2} Z`} fill={p.inner} />
                <circle cx="3.2" cy={shoulderY + 10.5} r="2.4" fill={p.accent} />
              </>
            ) : actorKey === "sam" && cast === "bunny" ? (
              /* Cozy rounded cream knit scarf/collar for Claymation Bunny Sam (no stiff lanyard badge!) */
              <path d={`M -8.6 ${(shoulderY + 0.5).toFixed(1)} Q 0 ${(shoulderY + 7.2).toFixed(1)} 8.6 ${(shoulderY + 0.5).toFixed(1)}`} fill="none" stroke="#FAF7F2" strokeWidth="3.6" strokeLinecap="round" />
            ) : actorKey === "sam" ? (
              <>
                {/* Sam Emerald Sweater white collar peek + chest lanyard */}
                <polygon points={`1,${shoulderY - 1.5} ${(chestX + 0.4).toFixed(1)},${shoulderY - 0.5} ${(chestX - 1.2).toFixed(1)},${shoulderY + 8.5}`} fill={p.inner} />
                <line x1="2.2" y1={shoulderY + 1} x2="5.4" y2={shoulderY + 16} stroke={p.inner} strokeWidth="1.4" />
                <rect x="3.5" y={shoulderY + 16} width="4.4" height="6.2" rx="1.2" fill={p.inner} />
              </>
            ) : isHeroStudent ? (
              <>
                <path d={`M ${(backX - 1.5).toFixed(1)} ${shoulderY - 1} Q -4 ${shoulderY + 5} 4 ${shoulderY + 2}`} fill="none" stroke={p.coatRim} strokeWidth="3.2" strokeLinecap="round" />
                <path d={`M 0 ${(hipY - 9.8).toFixed(1)} L ${(waistF + 1.2).toFixed(1)} ${(hipY - 9.2).toFixed(1)} L ${(waistF + 1.4).toFixed(1)} ${(hipY - 1.2).toFixed(1)} L 0 ${(hipY - 0.4).toFixed(1)} Z`} fill={p.accent} />
                <path d={`M -1.5 ${shoulderY - 1} Q 2.5 ${shoulderY + 11} 1.5 ${hipY - 6}`} fill="none" stroke="#464C5C" strokeWidth="3.0" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d={`M ${backX.toFixed(1)} ${shoulderY} Q 0 ${shoulderY + 6} ${chestX.toFixed(1)} ${shoulderY + 1} L ${(chestX - 0.4).toFixed(1)} ${shoulderY + 8} Q 0 ${shoulderY + 11} ${backX.toFixed(1)} ${shoulderY + 7} Z`} fill={p.accent} />
                <path
                  d={`M ${(backX + 1).toFixed(1)} ${shoulderY + 6} L ${(backX - 5 + pose.scarfLagDeg * 0.25).toFixed(1)} ${shoulderY + 21} L ${(backX - 1 + pose.scarfLagDeg * 0.2).toFixed(1)} ${shoulderY + 22} L ${(backX + 4).toFixed(1)} ${shoulderY + 7} Z`}
                  fill={p.accent}
                />
              </>
            )}
          </>
        )}
      </g>
    );
  };

  /** Front / Three-Quarter Torso (chunkier pressurized volume for Space astronauts!) */
  const renderFrontTorso = (widthScale = 1) => {
    const astroBoost = cast === "astro" ? 1.15 : 1;
    const sw = prop.shoulderHalfW * widthScale * astroBoost;
    const ww = prop.waistHalfW * widthScale * astroBoost;
    return (
      <g stroke={outline} strokeWidth={outlineW}>
        {isNoir ? (
          <>
            <path
              d={`M ${-sw.toFixed(1)} ${shoulderY - 1} Q 0 ${shoulderY - 5} ${sw.toFixed(1)} ${shoulderY - 1} L ${(ww + 5 + pose.coatSwayDeg * 0.35).toFixed(1)} ${(hipY + 14).toFixed(1)} Q 0 ${(hipY + 17).toFixed(1)} ${(-ww - 5 + pose.coatSwayDeg * 0.35).toFixed(1)} ${(hipY + 14).toFixed(1)} Z`}
              fill={p.coat}
            />
            <path
              d={`M ${-sw.toFixed(1)} ${shoulderY - 1} L ${(-ww - 4).toFixed(1)} ${hipY + 13}`}
              fill="none"
              stroke={p.coatRim}
              strokeWidth="1.6"
              opacity="0.65"
            />
            <polygon points={`-6,${shoulderY - 2} 6,${shoulderY - 2} 0,${shoulderY + 17}`} fill={p.inner} />
            {actorKey === "sam" ? (
              <polygon
                points={`-4.6,${shoulderY + 3} 4.6,${shoulderY + 3} 0,${shoulderY + 6.5} -4.6,${shoulderY + 10} 4.6,${shoulderY + 10} 0,${shoulderY + 6.5}`}
                fill={p.pinColor}
              />
            ) : (
              <polygon
                points={`-1.8,${shoulderY + 2} 1.8,${shoulderY + 2} 2.6,${shoulderY + 16} 0,${shoulderY + 19.5} -2.6,${shoulderY + 16}`}
                fill={actorKey === "leo" ? p.pinColor : "#11131A"}
              />
            )}
            <rect x={-ww - 2} y={hipY - 6} width={(ww + 2) * 2} height="4.2" rx="1.4" fill="#11131A" />
            {actorKey === "maya" && (
              <circle cx="7" cy={shoulderY + 12} r="3.1" fill={p.pinColor} stroke="#FAF7F2" strokeWidth="0.9" />
            )}
          </>
        ) : (
          <>
            <path
              d={
                cast === "dog" || cast === "cat" || cast === "bunny" || isSketch
                  ? `M ${(-sw + 1.5).toFixed(1)} ${(shoulderY + 1.8).toFixed(1)} Q ${(-sw - 1.6).toFixed(1)} ${(shoulderY - 2.6).toFixed(1)} 0 ${(shoulderY - 4.8).toFixed(1)} Q ${(sw + 1.6).toFixed(1)} ${(shoulderY - 2.6).toFixed(1)} ${(sw - 1.5).toFixed(1)} ${(shoulderY + 1.8).toFixed(1)} C ${(sw + 1.4).toFixed(1)} ${(shoulderY + 11).toFixed(1)} ${(ww + 2.8).toFixed(1)} ${(hipY - 2).toFixed(1)} ${(ww + 0.8).toFixed(1)} ${(hipY + 2.8).toFixed(1)} Q 0 ${(hipY + 6.2).toFixed(1)} ${(-ww - 0.8).toFixed(1)} ${(hipY + 2.8).toFixed(1)} C ${(-ww - 2.8).toFixed(1)} ${(hipY - 2).toFixed(1)} ${(-sw - 1.4).toFixed(1)} ${(shoulderY + 11).toFixed(1)} ${(-sw + 1.5).toFixed(1)} ${(shoulderY + 1.8).toFixed(1)} Z`
                  : `M ${-sw.toFixed(1)} ${shoulderY} Q 0 ${shoulderY - 5.5} ${sw.toFixed(1)} ${shoulderY} L ${(ww + 1.8).toFixed(1)} ${(hipY + 2.5).toFixed(1)} Q 0 ${(hipY + 5.5).toFixed(1)} ${(-ww - 1.8).toFixed(1)} ${(hipY + 2.5).toFixed(1)} Z`
              }
              fill={p.coat}
            />
            {isSketch && !isNoir && (
              /* Production Sketchbook pastel highlighter wash on torso */
              <path
                d={`M ${(-sw + 2).toFixed(1)} ${(shoulderY + 2).toFixed(1)} L ${(sw - 2).toFixed(1)} ${(shoulderY + 0.5).toFixed(1)} L ${(ww - 1).toFixed(1)} ${(hipY + 1.5).toFixed(1)} L ${(-ww + 1).toFixed(1)} ${(hipY + 2.5).toFixed(1)} Z`}
                fill={actorKey === "maya" ? SKETCHBOOK_PALETTE.hlCyan : actorKey === "leo" ? SKETCHBOOK_PALETTE.hlYellow : "#B8EBD4"}
                opacity="0.58"
                stroke="none"
              />
            )}
            <path
              d={`M 1.5 ${shoulderY - 2.5} Q ${(sw * 0.6).toFixed(1)} ${shoulderY - 2} ${sw.toFixed(1)} ${shoulderY} L ${(ww + 1.8).toFixed(1)} ${(hipY + 2.5).toFixed(1)} Q ${(ww * 0.55).toFixed(1)} ${(hipY + 4).toFixed(1)} 1.5 ${(hipY + 4.2).toFixed(1)} Z`}
              fill={p.coatShadow}
              opacity={isSketch ? "0.18" : "0.34"}
            />
            {!isSketch ? (
              <path
                d={`M ${(-sw + 1.2).toFixed(1)} ${(shoulderY + 3).toFixed(1)} L ${(-ww - 0.5).toFixed(1)} ${(hipY - 1).toFixed(1)}`}
                fill="none"
                stroke={p.coatRim}
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.52"
              />
            ) : (
              /* Loose rough-sketched diagonal graphite cross-hatching & double-pencil overdraw on torso */
              <g stroke={SKETCH_INK_SOFT} strokeLinecap="round" opacity="0.48">
                <line x1={(sw * 0.15).toFixed(1)} y1={(shoulderY + 4).toFixed(1)} x2={(sw * 0.85).toFixed(1)} y2={(shoulderY + 9).toFixed(1)} strokeWidth="0.8" />
                <line x1={(sw * 0.1).toFixed(1)} y1={(shoulderY + 9.5).toFixed(1)} x2={(sw * 0.88).toFixed(1)} y2={(shoulderY + 15).toFixed(1)} strokeWidth="0.8" />
                <line x1={(sw * 0.15).toFixed(1)} y1={(shoulderY + 15.5).toFixed(1)} x2={(ww * 0.95).toFixed(1)} y2={(shoulderY + 21).toFixed(1)} strokeWidth="0.8" />
                <line x1={(sw * 0.25).toFixed(1)} y1={(shoulderY + 21.5).toFixed(1)} x2={(ww * 0.95).toFixed(1)} y2={(hipY + 1).toFixed(1)} strokeWidth="0.75" />
                {/* Loose overshot graphite construction lines */}
                <path
                  d={`M ${(-sw - 1.5).toFixed(1)} ${(shoulderY - 0.8).toFixed(1)} Q 0 ${(shoulderY - 6.8).toFixed(1)} ${(sw + 1.8).toFixed(1)} ${(shoulderY + 0.8).toFixed(1)}`}
                  fill="none"
                  strokeWidth="0.75"
                  strokeDasharray="7 3"
                  opacity="0.55"
                />
                <line x1={(-ww - 2.6).toFixed(1)} y1={(hipY + 3.4).toFixed(1)} x2={(ww + 2.6).toFixed(1)} y2={(hipY + 2.1).toFixed(1)} strokeWidth="0.75" opacity="0.55" />
              </g>
            )}

            {cast === "astro" ? (
              <>
                <rect x="-8.4" y={shoulderY + 6.5} width="16.8" height="12.5" rx="2.6" fill="#1E293B" />
                <circle cx="-3.4" cy={shoulderY + 12.8} r="2.4" fill={p.accent} />
                <rect x="1.6" y={shoulderY + 10.2} width="5.2" height="2.2" fill={p.inner} />
                <rect x="1.6" y={shoulderY + 14.0} width="5.2" height="2.2" fill={p.pinColor} />
                <rect x={-ww - 1.4} y={hipY - 5.5} width={(ww + 1.4) * 2} height="4.8" rx="1.6" fill={p.accent} />
              </>
            ) : actorKey === "maya" ? (
              <>
                <rect x={-ww - 1.2} y={hipY - 11} width={(ww + 1.2) * 2} height="5.2" fill={p.inner} opacity="0.94" />
                <path d={`M -8.5 ${shoulderY - 1} Q 0 ${shoulderY + 7} 8.5 ${shoulderY - 1}`} fill="none" stroke={p.inner} strokeWidth="2.6" strokeLinecap="round" />
                <line x1="-3.2" y1={shoulderY + 3} x2="-3.2" y2={shoulderY + 14} stroke={p.accent} strokeWidth="1.5" strokeLinecap="round" />
                <line x1="3.2" y1={shoulderY + 3} x2="3.2" y2={shoulderY + 14} stroke={p.accent} strokeWidth="1.5" strokeLinecap="round" />
              </>
            ) : actorKey === "leo" ? (
              <>
                <rect x="-5.4" y={shoulderY - 1.5} width="10.8" height={prop.torsoLen + 1} fill={p.inner} />
                <line x1="-5.4" y1={shoulderY - 1} x2="-5.4" y2={hipY + 2} stroke={p.coatShadow} strokeWidth="1.3" />
                <line x1="5.4" y1={shoulderY - 1} x2="5.4" y2={hipY + 2} stroke={p.coatShadow} strokeWidth="1.3" />
                <circle cx={Math.min(9.8, sw - 4.2)} cy={shoulderY + 11} r="2.7" fill={p.accent} />
              </>
            ) : actorKey === "sam" && cast === "bunny" ? (
              /* Cozy rounded cream knit scarf/collar for Claymation Bunny Sam (no stiff lanyard badge!) */
              <g>
                <path d={`M -9.2 ${(shoulderY + 0.5).toFixed(1)} Q 0 ${(shoulderY + 7.8).toFixed(1)} 9.2 ${(shoulderY + 0.5).toFixed(1)}`} fill="none" stroke="#FAF7F2" strokeWidth="4.2" strokeLinecap="round" />
                <path d={`M -6.2 ${(shoulderY + 3.2).toFixed(1)} Q 0 ${(shoulderY + 6.4).toFixed(1)} 6.2 ${(shoulderY + 3.2).toFixed(1)}`} fill="none" stroke="#E6EFEA" strokeWidth="1.1" strokeLinecap="round" strokeDasharray="2 2.4" />
              </g>
            ) : actorKey === "sam" ? (
              <>
                <polygon points={`-6.2,${shoulderY - 1.5} 6.2,${shoulderY - 1.5} 0,${shoulderY + 9.5}`} fill={p.inner} />
                <line x1="-3.8" y1={shoulderY} x2="0" y2={shoulderY + 18} stroke={p.inner} strokeWidth="1.5" />
                <line x1="3.8" y1={shoulderY} x2="0" y2={shoulderY + 18} stroke={p.inner} strokeWidth="1.5" />
                <rect x="-3.2" y={shoulderY + 18} width="6.4" height="7.4" rx="1.4" fill={p.inner} />
                <circle cx="0" cy={shoulderY + 21.5} r="1.5" fill={p.accent} />
              </>
            ) : isHeroStudent ? (
              <>
                <path
                  d={`M -9.2 ${shoulderY - 2.5} Q 0 ${shoulderY + 5.8} 9.2 ${shoulderY - 2.5} L 8.2 ${shoulderY - 5.2} Q 0 ${shoulderY - 1.2} -8.2 ${shoulderY - 5.2} Z`}
                  fill={p.coatRim}
                />
                <line x1="-2.8" y1={shoulderY + 2.5} x2="-3.1" y2={shoulderY + 10.5} stroke={p.inner} strokeWidth="1.3" strokeLinecap="round" />
                <line x1="2.8" y1={shoulderY + 2.5} x2="3.1" y2={shoulderY + 10.5} stroke={p.inner} strokeWidth="1.3" strokeLinecap="round" />
                <path
                  d={`M -6.8 ${(hipY - 10.2).toFixed(1)} L 6.8 ${(hipY - 10.2).toFixed(1)} L 9.4 ${(hipY - 1.4).toFixed(1)} Q 0 ${(hipY + 0.8).toFixed(1)} -9.4 ${(hipY - 1.4).toFixed(1)} Z`}
                  fill={p.accent}
                />
                <line x1="-6.6" y1={hipY - 10.2} x2="6.6" y2={hipY - 10.2} stroke="#C79222" strokeWidth="1.0" opacity="0.7" />
                <rect x={-ww - 1.2} y={hipY + 0.5} width={(ww + 1.2) * 2} height="3.2" rx="1.2" fill={p.coatShadow} opacity="0.75" />
                {/* Contoured Padded Backpack Straps Wrapping Cleanly Over Shoulders & Hugging Hoodie Sides */}
                <g>
                  {/* Left Shoulder Strap */}
                  <path
                    d={`M -11.2 ${shoulderY - 1.4} C -10.0 ${shoulderY + 8.5} -10.5 ${hipY - 11.2} -12.3 ${hipY - 5.2} L -12.3 ${hipY - 2.0} C -9.2 ${hipY - 7.8} -7.4 ${shoulderY + 9.5} -8.4 ${shoulderY - 1.4} Z`}
                    fill="#3E4556"
                  />
                  {/* Subtle stitched seam + plastic strap adjuster buckle on left strap */}
                  <path
                    d={`M -9.8 ${shoulderY + 0.4} C -8.8 ${shoulderY + 9.2} -9.5 ${hipY - 10.2} -11.6 ${hipY - 4.4}`}
                    fill="none"
                    stroke="#636D82"
                    strokeWidth="0.65"
                    strokeDasharray="1.8 1.4"
                    opacity="0.7"
                  />
                  <rect x="-11.3" y={(hipY - 11.4).toFixed(1)} width="3.3" height="2.0" rx="0.55" fill="#252A36" stroke="#6E788E" strokeWidth="0.35" />

                  {/* Right Shoulder Strap */}
                  <path
                    d={`M 11.2 ${shoulderY - 1.4} C 10.0 ${shoulderY + 8.5} 10.5 ${hipY - 11.2} 12.3 ${hipY - 5.2} L 12.3 ${hipY - 2.0} C 9.2 ${hipY - 7.8} 7.4 ${shoulderY + 9.5} 8.4 ${shoulderY - 1.4} Z`}
                    fill="#3E4556"
                  />
                  {/* Subtle stitched seam + adjuster buckle on right strap */}
                  <path
                    d={`M 9.8 ${shoulderY + 0.4} C 8.8 ${shoulderY + 9.2} 9.5 ${hipY - 10.2} 11.6 ${hipY - 4.4}`}
                    fill="none"
                    stroke="#636D82"
                    strokeWidth="0.65"
                    strokeDasharray="1.8 1.4"
                    opacity="0.7"
                  />
                  <rect x="8.0" y={(hipY - 11.4).toFixed(1)} width="3.3" height="2.0" rx="0.55" fill="#252A36" stroke="#6E788E" strokeWidth="0.35" />
                </g>

                {/* Smaller Embroidered Duck Chest Patch Nudged Left Cleanly Inside the Right Strap */}
                <g transform={`translate(5.7 ${(shoulderY + 7.2).toFixed(1)}) rotate(${pose.badgeLagDeg.toFixed(1)} 0 -2.6)`} stroke="none">
                  <circle cx="0" cy="0" r="2.8" fill="#23304A" stroke="#7A92BA" strokeWidth="0.55" />
                  <ellipse cx="0.22" cy="0.78" rx="1.55" ry="0.98" fill="#FAF7F2" />
                  <circle cx="-0.55" cy="-0.58" r="0.92" fill="#FAF7F2" />
                  <polygon points="-1.35,-0.62 -2.28,-0.22 -1.28,0.12" fill="#F29B38" />
                  <circle cx="-0.8" cy="-0.68" r="0.27" fill="#181722" />
                </g>
              </>
            ) : (
              <>
                <path d={`M -10 ${shoulderY - 1} Q 0 ${shoulderY + 5} 10 ${shoulderY - 1} L 9 ${shoulderY + 8} Q 0 ${shoulderY + 12} -9 ${shoulderY + 8} Z`} fill={p.accent} />
                <path
                  d={`M 3 ${shoulderY + 7} L ${(8.5 + pose.scarfLagDeg * 0.25).toFixed(1)} ${shoulderY + 23} L ${(3 + pose.scarfLagDeg * 0.2).toFixed(1)} ${shoulderY + 24} L -1 ${shoulderY + 8} Z`}
                  fill={p.accent}
                />
              </>
            )}
          </>
        )}
      </g>
    );
  };

  /** Back Accessories (Tail, Jetpack, Backpack, Tote) anchored cleanly to back edge */
  const renderBackAccessories = (backOffsetX: number) => (
    <>
      {cast === "cat" && (
        <path
          d={`M ${backOffsetX.toFixed(1)} ${hipY} Q ${(backOffsetX - 15 + pose.tailWagDeg * 0.4).toFixed(1)} ${(hipY - 10).toFixed(1)} ${(backOffsetX - 11 + pose.tailWagDeg * 0.65).toFixed(1)} ${(hipY - 24).toFixed(1)}`}
          fill="none"
          stroke={p.hair}
          strokeWidth="5.6"
          strokeLinecap="round"
        />
      )}
      {cast === "bunny" && (
        <circle cx={backOffsetX - 2} cy={hipY - 1} r="5.6" fill="#FAF7F2" stroke="#D8CFC4" strokeWidth="1" />
      )}
      {cast === "astro" && (
        <g transform={`translate(${(backOffsetX - 6).toFixed(1)} ${(shoulderY + 2).toFixed(1)})`}>
          <rect x="0" y="0" width="10.5" height="25" rx="4" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.4" />
          <circle cx="5.2" cy="26" r="2.8" fill={SHOWCASE_PALETTE.cyan} opacity="0.7" />
        </g>
      )}
      {(accessory === "bag" || isHeroStudent) &&
        (isHeroStudent && !isSideView ? (
          /* Clean front silhouette: front backpack straps alone read naturally without bulky protruding bag wings */
          null
        ) : (
          <g transform={`translate(${(backOffsetX - 4.5).toFixed(1)} ${(shoulderY + 2 + pose.coatSwayDeg * 0.2).toFixed(1)})`}>
            <rect
              x="0"
              y="0"
              width={isHeroStudent ? "10.5" : "11"}
              height="24"
              rx="4.4"
              fill={isHeroStudent ? "#353B4B" : p.accent}
              stroke={outline}
              strokeWidth={outlineW}
            />
            {isHeroStudent ? (
              <>
                <rect x="1.5" y="11" width="7.5" height="9.5" rx="2.2" fill="#2A303E" />
                <line x1="2" y1="12.2" x2="8.5" y2="12.2" stroke="#7A86A0" strokeWidth="0.9" />
                <rect x="3" y="3.5" width="4.5" height="2.8" rx="1" fill="#C98D4B" opacity="0.85" />
              </>
            ) : (
              <>
                <rect x="2" y="10" width="7" height="8.5" rx="2" fill="#000000" opacity="0.16" />
                <rect x="2" y="3.5" width="7" height="3" rx="1.4" fill="#FAF7F2" opacity="0.6" />
              </>
            )}
          </g>
        ))}
      {accessory === "tote" && (
        <g transform={`translate(${(backOffsetX - 4).toFixed(1)} ${(hipY - 8 + pose.coatSwayDeg * 0.3).toFixed(1)})`}>
          <path d="M 3 -9 Q 8 -18 13 -9" fill="none" stroke="#E8DEC9" strokeWidth="1.8" />
          <rect x="0" y="-9" width="16" height="20" rx="3" fill="#FAF3E3" stroke="#191D4D" strokeWidth="1.4" />
          <rect x="3.5" y="-3" width="9" height="5" rx="1.2" fill={p.accent} />
        </g>
      )}
    </>
  );

  /**
   * Main-repo tightly anchored neck seated deeply behind chin & collar with per-style treatments:
   * - astro-collar: metallic silver/slate collar ring
   * - sketch-hatch: diagonal graphite hatching lines
   * - riso-dots: 45-degree halftone ink dots
   * - robot-ribs: twin metallic rib bars
   */
  const renderNeck = (width: number) => {
    const halfW = width * 0.5;
    const ny = neckY - 4.0;
    const nh = 10.6;
    return (
      <g>
        <rect
          x={(-halfW).toFixed(1)}
          y={ny.toFixed(1)}
          width={width.toFixed(1)}
          height={nh.toFixed(1)}
          rx={(halfW * 0.85).toFixed(1)}
          fill={p.skinShadow}
          stroke={outline}
          strokeWidth={outlineW > 0 ? outlineW * 0.75 : 0}
        />
        {/* Cast chin occlusion shadow right under jawline */}
        <ellipse
          cx="0"
          cy={(ny + 2.2).toFixed(1)}
          rx={(halfW * 0.9).toFixed(1)}
          ry="1.8"
          fill="#1B1418"
          opacity={isSketch ? "0.14" : "0.18"}
        />
        {isSketch && (
          <g stroke={SKETCH_INK_SOFT} strokeWidth="0.65" opacity="0.62">
            <line x1={(-halfW + 0.8).toFixed(1)} y1={(ny + 2.5).toFixed(1)} x2={(halfW - 0.8).toFixed(1)} y2={(ny + 5.2).toFixed(1)} />
            <line x1={(-halfW + 0.8).toFixed(1)} y1={(ny + 5.0).toFixed(1)} x2={(halfW - 0.8).toFixed(1)} y2={(ny + 7.7).toFixed(1)} />
          </g>
        )}
        {isRiso && (
          <g fill="#191D4D" opacity="0.34">
            <circle cx="-1.6" cy={(ny + 3.4).toFixed(1)} r="0.65" />
            <circle cx="1.4" cy={(ny + 4.4).toFixed(1)} r="0.65" />
            <circle cx="-0.4" cy={(ny + 6.4).toFixed(1)} r="0.65" />
          </g>
        )}
        {cast === "astro" && (
          <g>
            <rect
              x={(-halfW - 3.0).toFixed(1)}
              y={(shoulderY - 3.6).toFixed(1)}
              width={(width + 6.0).toFixed(1)}
              height="4.0"
              rx="2.0"
              fill="#CBD5E1"
              stroke="#334155"
              strokeWidth="0.9"
            />
            <line
              x1={(-halfW - 1.5).toFixed(1)}
              y1={(shoulderY - 2.3).toFixed(1)}
              x2={(halfW + 1.5).toFixed(1)}
              y2={(shoulderY - 2.3).toFixed(1)}
              stroke="#FFFFFF"
              strokeWidth="0.9"
              opacity="0.7"
            />
          </g>
        )}
      </g>
    );
  };

  const hipHalfSpacing = prop.waistHalfW * (cast === "astro" ? 0.48 : 0.44);
  const shoulderX = prop.shoulderHalfW * (cast === "astro" ? 1.13 : 1) - 0.8;
  const spineTransform = `translate(${pelvisX.toFixed(2)} ${hipY.toFixed(2)}) rotate(${pose.torsoDeg.toFixed(1)}) scale(${pose.breathScale.toFixed(4)} 1) translate(0 ${(-hipY).toFixed(2)})`;

  return (
    <g
      filter={filterId ? `url(#${filterId})` : undefined}
      transform={`translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${pose.rootRotDeg.toFixed(1)}) scale(${(scale * facing * pose.scaleX).toFixed(4)} ${(scale * pose.scaleY).toFixed(4)})`}
    >
      {/* Dynamic Ground Contact Shadow (anchored directly beneath the planted shoes!) */}
      {pose.shadowScale > 0.02 && (
        <ellipse
          cx="0"
          cy={(-pose.hipY + 1.5).toFixed(1)}
          rx={((isSideView ? 14 : 15.5) * pose.shadowScale).toFixed(1)}
          ry={(3.8 * pose.shadowScale).toFixed(1)}
          fill="#0F0B0A"
          opacity={(0.24 * pose.shadowScale).toFixed(2)}
        />
      )}

      {/* Optional Risograph 2px Misregistered Spot-Ink Ghost */}
      {styleMode === "risograph" && (
        <g transform="translate(2.2 1.6)" opacity="0.22" fill="#FF5238">
          <ellipse cx="0" cy={headY} rx={isSideView ? prop.headRx * 0.9 : prop.headRx + 1} ry={prop.headRy + 1} />
          <rect
            x={isSideView ? -prop.shoulderHalfW * 0.56 : -prop.shoulderHalfW}
            y={shoulderY - 2}
            width={isSideView ? prop.shoulderHalfW * 1.18 : prop.shoulderHalfW * 2}
            height={prop.torsoLen}
            rx="8"
          />
        </g>
      )}

      {isSideView ? (
        /* TRUE SIDE-PROFILE DRAW ORDER: far arm -> far leg -> back props -> side torso -> side neck -> side head -> near leg -> near arm */
        <>
          <g transform={spineTransform}>
            {renderArm(-1.6 + pose.torsoTwistX * 0.5, pose.leftArm, true, false)}
          </g>
          {renderLeg(-1.2, pose.leftLeg, true, "side", -1)}
          <g transform={spineTransform}>
            {renderBackAccessories(-prop.shoulderHalfW * 0.56)}
            {renderSideTorso()}
            {renderNeck(6.2)}
            {renderSideHead()}
          </g>
          {renderLeg(1.2, pose.rightLeg, false, "side", 1)}
          <g transform={spineTransform}>
            {renderArm(1.6 - pose.torsoTwistX * 0.5, pose.rightArm, false, accessory === "backPhone")}
          </g>
        </>
      ) : isThreeQuarter ? (
        /* THREE-QUARTER TURN VIEW (used smoothly when Sam turns from side walk into front wave) */
        <>
          {renderBackAccessories(-prop.shoulderHalfW * 0.8)}
          {renderLeg(-hipHalfSpacing * 0.65, pose.leftLeg, true, "side", -1)}
          {renderLeg(hipHalfSpacing * 0.65, pose.rightLeg, false, "side", 1)}
          <g transform={spineTransform}>
            {renderArm(-shoulderX * 0.78 + pose.torsoTwistX * 0.5, pose.leftArm, true, false)}
            {renderFrontTorso(0.82)}
            {renderNeck(6.8)}
            {renderFrontHead(2.6)}
            {renderArm(shoulderX * 0.78 - pose.torsoTwistX * 0.5, pose.rightArm, false, accessory === "backPhone")}
          </g>
        </>
      ) : (
        /* FRONT VIEW: front legs (friction-pinned shoes!) + front shoes + swaying pelvis/torso + optional pole clutch */
        <>
          <g transform={pelvisX !== 0 ? `translate(${pelvisX.toFixed(2)} 0)` : undefined}>
            {renderBackAccessories(-prop.shoulderHalfW)}
          </g>
          {action === "sit_bench" ? (
            renderSeatedFrontLegs()
          ) : (
            <>
              {renderLeg(-hipHalfSpacing + pelvisX, pose.leftLeg, false, "front", -1)}
              {renderLeg(hipHalfSpacing + pelvisX, pose.rightLeg, false, "front", 1)}
            </>
          )}
          <g transform={spineTransform}>
            {renderFrontTorso(1)}
            {!isTwoHandPhone && !isPoleAndPhone && renderArm(-shoulderX, pose.leftArm, false, false)}
            {!isTwoHandPhone && !isPoleAndPhone && renderArm(shoulderX, pose.rightArm, false, accessory === "backPhone")}
            {renderNeck(7.2)}
            {renderFrontHead(0)}
            {isTwoHandPhone && renderTwoHandedPhoneForeground()}
            {isPoleAndPhone && renderOneHandPhoneForeground()}
          </g>
          {isPoleAndPhone && renderPoleClutchLeftArm()}
        </>
      )}
    </g>
  );
};
