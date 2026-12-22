"use client";

import { useId } from "react";
import type { Host, Tone } from "@contracts/episode.schema";
import {
  RISO_PALETTE,
  SKETCHBOOK_PALETTE,
  StageArtStyleDefsRoot,
} from "@/components/kuro/studio/art-style-defs";
import {
  computeAstroZeroGravityMotion,
  computeClaymationJitter,
  quantizeArtStyleTime,
} from "@/lib/experience/art-style-motion";
import type { LookDirection, SpeechFrameSample, VisemeShape } from "@/lib/experience/speech-visemes";
import {
  normalizeStudioCastStyle,
  resolveKuromateVisualIdentityKey,
  type KuromateVisualIdentityKey,
  type StudioArtStyle,
  type StudioCastStyle,
} from "@/lib/experience/studio-style";

export type KuromateVisualIdentity = {
  identity: KuromateVisualIdentityKey;
  primary: string;
  secondary: string;
  accent: string;
  silhouetteVariant: string;
  outfitMotif: string;
  crestVariant: string;
};

export type CastStyleTreatment = {
  id: StudioCastStyle;
  headAccessory: string;
  faceAccessory: string;
  collarTreatment: string;
  earTreatment: string;
  outfitTreatment: string;
};

export type ArtStyleTreatment = {
  id: StudioArtStyle;
  fillMode: string;
  outlineMode: string;
  textureMode: string;
  shadowMode: string;
  motionMode: string;
};

export interface KuromatePalette {
  skin: string;
  skinShadow: string;
  muzzle: string;
  cheek: string;
  hair: string;
  hairHi: string;
  outfitMain: string;
  outfitShadow: string;
  outfitLight: string;
  outfitAccent: string;
  shirt: string;
  tieOrTrim: string;
  accentPin: string;
  eyeColor: string;
  rimLight: string;
  risoPlateA: string;
  risoPlateB: string;
}

const IDENTITY_METADATA: Readonly<Record<KuromateVisualIdentityKey, Omit<KuromateVisualIdentity, "identity">>> =
  Object.freeze({
    maya: {
      primary: "#346FD1",
      secondary: "#68A4FF",
      accent: "#38BDF8",
      silhouetteVariant: "rounded-bob-clip",
      outfitMotif: "collar-stripe-tunic",
      crestVariant: "coral-pin",
    },
    leo: {
      primary: "#F08C1F",
      secondary: "#FBBF24",
      accent: "#F59E0B",
      silhouetteVariant: "spiky-crest",
      outfitMotif: "varsity-jacket-badge",
      crestVariant: "emblem-initial",
    },
    sam: {
      primary: "#168564",
      secondary: "#34D399",
      accent: "#6EE7B7",
      silhouetteVariant: "tall-parted-crop",
      outfitMotif: "layered-vest-pocket",
      crestVariant: "emerald-tab",
    },
    guest: {
      primary: "#6D28D9",
      secondary: "#A78BFA",
      accent: "#C4B5FD",
      silhouetteVariant: "swept-crescent-crop",
      outfitMotif: "chevron-studio-jacket",
      crestVariant: "diamond-badge",
    },
  });

export type PetSpecies = "dog" | "cat" | "bunny";

export function resolvePetSpecies(hostKey: KuromateVisualIdentityKey): PetSpecies {
  if (hostKey === "maya") return "dog";
  if (hostKey === "leo") return "cat";
  return "bunny";
}

const CAST_STYLE_TREATMENTS: Readonly<Record<StudioCastStyle, CastStyleTreatment>> = Object.freeze({
  classic: {
    id: "classic",
    headAccessory: "signature-hair-and-clip",
    faceAccessory: "cheek-blush",
    collarTreatment: "streetwear-collar",
    earTreatment: "studio-ears",
    outfitTreatment: "canonical-streetwear",
  },
  scholar: {
    id: "scholar",
    headAccessory: "hair-parting",
    faceAccessory: "eyeglasses-per-host",
    collarTreatment: "academy-tie-bow",
    earTreatment: "studio-ears",
    outfitTreatment: "tailored-academy-blazer",
  },
  noir: {
    id: "noir",
    headAccessory: "tilted-fedora-brim",
    faceAccessory: "dramatic-half-shadow",
    collarTreatment: "trench-lapel",
    earTreatment: "clean-ears-under-brim",
    outfitTreatment: "monochrome-detective-suit",
  },
  pets: {
    id: "pets",
    headAccessory: "species-ears-dog-cat-bunny",
    faceAccessory: "muzzle-whiskers-and-tufts",
    collarTreatment: "cozy-studio-knit-layers",
    earTreatment: "expressive-pet-ears",
    outfitTreatment: "host-signature-pet-wear",
  },
  robot: {
    id: "robot",
    headAccessory: "springy-studio-antenna",
    faceAccessory: "luminous-visor-screen",
    collarTreatment: "segmented-chassis-neck",
    earTreatment: "host-colored-ear-dials",
    outfitTreatment: "brushed-mini-bot-chassis",
  },
  astro: {
    id: "astro",
    headAccessory: "tinted-glass-space-helmet",
    faceAccessory: "curved-glass-specular-arc",
    collarTreatment: "ribbed-metallic-neck-seal",
    earTreatment: "helmet-comm-pods",
    outfitTreatment: "zero-g-spacesuit-and-badge",
  },
});

const ART_STYLE_TREATMENTS: Readonly<Record<StudioArtStyle, ArtStyleTreatment>> = Object.freeze({
  "editorial-vector": {
    id: "editorial-vector",
    fillMode: "clean-geometric-two-tone",
    outlineMode: "lineless-with-rim",
    textureMode: "smooth",
    shadowMode: "soft-key-shadow",
    motionMode: "continuous-12hz",
  },
  risograph: {
    id: "risograph",
    fillMode: "spot-ink-plate",
    outlineMode: "misregistered-offset",
    textureMode: "45deg-halftone-grain",
    shadowMode: "halftone-dot-screen",
    motionMode: "stepped-10hz",
  },
  "paper-cutout": {
    id: "paper-cutout",
    fillMode: "layered-cardstock",
    outlineMode: "deckle-and-highlight-edge",
    textureMode: "organic-fiber-crease",
    shadowMode: "multi-plane-drop-shadow",
    motionMode: "stepped-10hz",
  },
  "pixel-art": {
    id: "pixel-art",
    fillMode: "aliased-cel-bands",
    outlineMode: "crisp-ink-outline",
    textureMode: "nearest-neighbor-grid",
    shadowMode: "hard-cel-half",
    motionMode: "quantized-9fps",
  },
  claymation: {
    id: "claymation",
    fillMode: "plump-plasticine",
    outlineMode: "soft-pinched-edge",
    textureMode: "thumbprint-matte-grain",
    shadowMode: "sculpted-inner-ao",
    motionMode: "quantized-8fps-jitter",
  },
  sketchbook: {
    id: "sketchbook",
    fillMode: "paper-ink-wash",
    outlineMode: "hand-inked-contour",
    textureMode: "dot-grid-and-marker-sweep",
    shadowMode: "diagonal-pen-hatch",
    motionMode: "stepped-10hz",
  },
});

export function resolveKuromateVisualIdentity(
  host: (Pick<Host, "id" | "name"> & { voiceId?: string }) | string | null | undefined,
  index = 0,
): KuromateVisualIdentity {
  const key = resolveKuromateVisualIdentityKey(host, index);
  return { identity: key, ...IDENTITY_METADATA[key] };
}

export function resolveCastStyleTreatment(castStyle: StudioCastStyle): CastStyleTreatment {
  const normalized = normalizeStudioCastStyle(castStyle);
  return CAST_STYLE_TREATMENTS[normalized] ?? CAST_STYLE_TREATMENTS.classic;
}

export function resolveArtStyleTreatment(artStyle: StudioArtStyle): ArtStyleTreatment {
  return ART_STYLE_TREATMENTS[artStyle] ?? ART_STYLE_TREATMENTS["editorial-vector"];
}

export function resolveNoirSignaturePin(hostKey: KuromateVisualIdentityKey): string {
  if (hostKey === "maya") return "#3B82F6";
  if (hostKey === "leo") return "#F59E0B";
  if (hostKey === "sam") return "#10B981";
  return "#C084FC";
}

export function resolveKuromatePalette(
  hostKey: KuromateVisualIdentityKey,
  castStyle: StudioCastStyle,
  artStyle: StudioArtStyle,
): KuromatePalette {
  const effectiveCast = normalizeStudioCastStyle(castStyle);
  const isRiso = artStyle === "risograph";
  const isSketch = artStyle === "sketchbook";
  const noirPin = resolveNoirSignaturePin(hostKey);

  if (isSketch) {
    if (effectiveCast === "noir") {
      return {
        skin: "#EFEFF2",
        skinShadow: "#D1D5DB",
        muzzle: "#F8FAFC",
        cheek: "#D4D4D8",
        hair: "#231F2B",
        hairHi: "#4B5563",
        outfitMain: "#E5E3DD",
        outfitShadow: "#B8B4AA",
        outfitLight: "#F3F2EE",
        outfitAccent: noirPin,
        shirt: "#FAF9F5",
        tieOrTrim: "#231F2B",
        accentPin: noirPin,
        eyeColor: "#1E1B24",
        rimLight: "#231F2B",
        risoPlateA: "#CBD5E1",
        risoPlateB: noirPin,
      };
    }

    const markerMain =
      hostKey === "maya"
        ? "#A5E8F7"
        : hostKey === "leo"
          ? "#F9E28B"
          : hostKey === "sam"
            ? "#B8EBD4"
            : "#DDD2FA";
    const markerAccent =
      hostKey === "maya"
        ? "#F7B5A3"
        : hostKey === "leo"
          ? "#A5E8F7"
          : hostKey === "sam"
            ? "#F9E28B"
            : "#D8CEEA";
    return {
      skin: effectiveCast === "pets" ? "#FAF6EB" : effectiveCast === "robot" ? "#EFE8D8" : "#F8F2E2",
      skinShadow: "#E4DBC6",
      muzzle: effectiveCast === "robot" ? "#231F2B" : "#FCF9F0",
      cheek: "#EFA499",
      hair: "#231F2B",
      hairHi: markerMain,
      outfitMain:
        effectiveCast === "astro"
          ? "#FCF9F0"
          : hostKey === "maya"
            ? "#F6F0E2"
            : hostKey === "leo"
              ? "#F1E9D7"
              : "#F4EEE0",
      outfitShadow: "#D5CCB8",
      outfitLight: "#FCF9F0",
      outfitAccent: markerAccent,
      shirt: effectiveCast === "robot" ? "#231F2B" : "#FCF9F0",
      tieOrTrim: "#231F2B",
      accentPin: markerAccent,
      eyeColor: effectiveCast === "robot" ? markerMain : "#1E1B24",
      rimLight: "#231F2B",
      risoPlateA: markerMain,
      risoPlateB: markerAccent,
    };
  }

  if (isRiso) {
    if (effectiveCast === "noir") {
      return {
        skin: "#E5DDD0",
        skinShadow: "#B8B0A4",
        muzzle: "#F3EBDC",
        cheek: RISO_PALETTE.coral,
        hair: RISO_PALETTE.indigo,
        hairHi: "#373F6E",
        outfitMain: RISO_PALETTE.indigo,
        outfitShadow: "#0B0D1F",
        outfitLight: "#C7BFB2",
        outfitAccent: noirPin,
        shirt: "#F3EBDC",
        tieOrTrim: RISO_PALETTE.indigo,
        accentPin: noirPin,
        eyeColor: RISO_PALETTE.indigo,
        rimLight: noirPin,
        risoPlateA: noirPin,
        risoPlateB: RISO_PALETTE.cobaltSoft,
      };
    }

    if (effectiveCast === "robot") {
      const accentByHost =
        hostKey === "maya"
          ? RISO_PALETTE.cobaltMid
          : hostKey === "leo"
            ? RISO_PALETTE.coral
            : hostKey === "sam"
              ? RISO_PALETTE.tealMid
              : "#5340B8";
      const glowByHost =
        hostKey === "maya"
          ? "#67E8F9"
          : hostKey === "leo"
            ? RISO_PALETTE.marigold
            : "#6EE7B7";
      return {
        skin: RISO_PALETTE.paperLight,
        skinShadow: "#D8CFC0",
        muzzle: RISO_PALETTE.indigo,
        cheek: RISO_PALETTE.coral,
        hair: accentByHost,
        hairHi: glowByHost,
        outfitMain: "#E8DFCF",
        outfitShadow: "#C6BBA8",
        outfitLight: RISO_PALETTE.paperLight,
        outfitAccent: accentByHost,
        shirt: RISO_PALETTE.indigo,
        tieOrTrim: accentByHost,
        accentPin: glowByHost,
        eyeColor: glowByHost,
        rimLight: RISO_PALETTE.marigold,
        risoPlateA: accentByHost,
        risoPlateB: RISO_PALETTE.marigold,
      };
    }

    if (effectiveCast === "astro") {
      const stripe =
        hostKey === "maya"
          ? RISO_PALETTE.cobaltMid
          : hostKey === "leo"
            ? RISO_PALETTE.coral
            : hostKey === "sam"
              ? RISO_PALETTE.tealMid
              : "#5340B8";
      return {
        skin: hostKey === "maya" ? "#F2C69B" : hostKey === "leo" ? "#E8AE7B" : "#F5D2B0",
        skinShadow: hostKey === "maya" ? "#D99F6C" : hostKey === "leo" ? "#C78754" : "#DBA87F",
        muzzle: RISO_PALETTE.paperLight,
        cheek: RISO_PALETTE.coral,
        hair: RISO_PALETTE.indigo,
        hairHi: stripe,
        outfitMain: RISO_PALETTE.paperLight,
        outfitShadow: "#D5CCB8",
        outfitLight: "#FFFDF8",
        outfitAccent: stripe,
        shirt: RISO_PALETTE.indigo,
        tieOrTrim: stripe,
        accentPin: RISO_PALETTE.marigold,
        eyeColor: RISO_PALETTE.indigo,
        rimLight: RISO_PALETTE.cobaltSoft,
        risoPlateA: stripe,
        risoPlateB: RISO_PALETTE.marigold,
      };
    }

    if (hostKey === "maya") {
      return {
        skin: effectiveCast === "pets" ? RISO_PALETTE.marigold : "#F2C69B",
        skinShadow: effectiveCast === "pets" ? "#DE9B1B" : "#D99F6C",
        muzzle: RISO_PALETTE.paperLight,
        cheek: RISO_PALETTE.coral,
        hair: effectiveCast === "pets" ? "#C97E18" : RISO_PALETTE.indigo,
        hairHi: RISO_PALETTE.cobaltSoft,
        outfitMain: RISO_PALETTE.cobaltMid,
        outfitShadow: RISO_PALETTE.cobaltDeep,
        outfitLight: RISO_PALETTE.marigold,
        outfitAccent: RISO_PALETTE.coral,
        shirt: RISO_PALETTE.paperLight,
        tieOrTrim: RISO_PALETTE.coral,
        accentPin: RISO_PALETTE.marigold,
        eyeColor: RISO_PALETTE.indigo,
        rimLight: RISO_PALETTE.marigold,
        risoPlateA: RISO_PALETTE.coral,
        risoPlateB: RISO_PALETTE.marigold,
      };
    }

    if (hostKey === "leo") {
      return {
        skin: effectiveCast === "pets" ? RISO_PALETTE.coral : "#E8AE7B",
        skinShadow: effectiveCast === "pets" ? "#D43822" : "#C78754",
        muzzle: RISO_PALETTE.paperLight,
        cheek: RISO_PALETTE.coral,
        hair: RISO_PALETTE.indigo,
        hairHi: RISO_PALETTE.coral,
        outfitMain: RISO_PALETTE.coral,
        outfitShadow: "#C9321C",
        outfitLight: RISO_PALETTE.marigold,
        outfitAccent: RISO_PALETTE.cobaltMid,
        shirt: RISO_PALETTE.indigo,
        tieOrTrim: RISO_PALETTE.marigold,
        accentPin: RISO_PALETTE.cobaltSoft,
        eyeColor: RISO_PALETTE.indigo,
        rimLight: RISO_PALETTE.marigold,
        risoPlateA: RISO_PALETTE.cobaltSoft,
        risoPlateB: RISO_PALETTE.marigold,
      };
    }

    if (hostKey === "guest") {
      return {
        skin: effectiveCast === "pets" ? RISO_PALETTE.paperLight : "#EDD5BE",
        skinShadow: effectiveCast === "pets" ? "#D3C8E0" : "#C9A88C",
        muzzle: RISO_PALETTE.paperLight,
        cheek: RISO_PALETTE.coral,
        hair: RISO_PALETTE.indigo,
        hairHi: RISO_PALETTE.cobaltSoft,
        outfitMain: "#5340B8",
        outfitShadow: "#352682",
        outfitLight: RISO_PALETTE.paperLight,
        outfitAccent: RISO_PALETTE.marigold,
        shirt: RISO_PALETTE.paperLight,
        tieOrTrim: RISO_PALETTE.coral,
        accentPin: RISO_PALETTE.marigold,
        eyeColor: RISO_PALETTE.indigo,
        rimLight: RISO_PALETTE.cobaltSoft,
        risoPlateA: RISO_PALETTE.coral,
        risoPlateB: RISO_PALETTE.cobaltSoft,
      };
    }

    return {
      skin: effectiveCast === "pets" ? RISO_PALETTE.paperLight : "#F5D2B0",
      skinShadow: effectiveCast === "pets" ? "#D5CEBE" : "#DBA87F",
      muzzle: "#FFFDF7",
      cheek: RISO_PALETTE.coral,
      hair: RISO_PALETTE.indigo,
      hairHi: RISO_PALETTE.tealMid,
      outfitMain: RISO_PALETTE.tealMid,
      outfitShadow: RISO_PALETTE.tealDeep,
      outfitLight: RISO_PALETTE.paperLight,
      outfitAccent: RISO_PALETTE.marigold,
      shirt: RISO_PALETTE.paperLight,
      tieOrTrim: RISO_PALETTE.cobaltMid,
      accentPin: RISO_PALETTE.coral,
      eyeColor: RISO_PALETTE.indigo,
      rimLight: RISO_PALETTE.coral,
      risoPlateA: RISO_PALETTE.cobaltSoft,
      risoPlateB: RISO_PALETTE.coral,
    };
  }

  if (effectiveCast === "noir") {
    return {
      skin: hostKey === "leo" ? "#D1D1D8" : hostKey === "maya" ? "#E2E2E8" : "#ECECF0",
      skinShadow: "#A5A5B0",
      muzzle: "#F4F4F8",
      cheek: "#BDBDC7",
      hair: "#15151B",
      hairHi: "#3A3A46",
      outfitMain: hostKey === "leo" ? "#26262E" : hostKey === "maya" ? "#1E1E25" : "#22222A",
      outfitShadow: "#121217",
      outfitLight: "#52525E",
      outfitAccent: "#3F3F49",
      shirt: "#F4F4F8",
      tieOrTrim: "#15151B",
      accentPin: noirPin,
      eyeColor: "#111116",
      rimLight: "#F4F4F8",
      risoPlateA: "#52525B",
      risoPlateB: noirPin,
    };
  }

  if (effectiveCast === "scholar") {
    if (hostKey === "maya") {
      return {
        skin: "#F4C29F",
        skinShadow: "#E2A47E",
        muzzle: "#FAF4EB",
        cheek: "#F07A86",
        hair: "#242B47",
        hairHi: "#404E7A",
        outfitMain: "#1E3A6E",
        outfitShadow: "#13264A",
        outfitLight: "#DCE6F5",
        outfitAccent: "#38BDF8",
        shirt: "#FAF7F2",
        tieOrTrim: "#1E3A6E",
        accentPin: "#FBBF24",
        eyeColor: "#191A2B",
        rimLight: "#93C5FD",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    if (hostKey === "leo") {
      return {
        skin: "#E1A47A",
        skinShadow: "#C8875D",
        muzzle: "#FAF4EB",
        cheek: "#E67969",
        hair: "#3E261C",
        hairHi: "#664030",
        outfitMain: "#8A243B",
        outfitShadow: "#5E1526",
        outfitLight: "#F5D7DC",
        outfitAccent: "#F43F5E",
        shirt: "#FAF7F2",
        tieOrTrim: "#8A243B",
        accentPin: "#FBBF24",
        eyeColor: "#1B1618",
        rimLight: "#FDA4AF",
        risoPlateA: "#2B439E",
        risoPlateB: "#FFBE3B",
      };
    }
    if (hostKey === "guest") {
      return {
        skin: "#ECC7AE",
        skinShadow: "#CE9E82",
        muzzle: "#FAF4EB",
        cheek: "#DF8498",
        hair: "#2A2444",
        hairHi: "#4E437A",
        outfitMain: "#374151",
        outfitShadow: "#1F2937",
        outfitLight: "#E5E7EB",
        outfitAccent: "#9CA3AF",
        shirt: "#FAF7F2",
        tieOrTrim: "#4B5563",
        accentPin: "#D1D5DB",
        eyeColor: "#19172B",
        rimLight: "#D1D5DB",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    return {
      skin: "#F7D3BA",
      skinShadow: "#E3B698",
      muzzle: "#FAF4EB",
      cheek: "#ED8989",
      hair: "#1E332E",
      hairHi: "#365B52",
      outfitMain: "#1B5E4B",
      outfitShadow: "#114033",
      outfitLight: "#DCE6E0",
      outfitAccent: "#10B981",
      shirt: "#FAF7F2",
      tieOrTrim: "#10B981",
      accentPin: "#F5B749",
      eyeColor: "#142220",
      rimLight: "#6EE7B7",
      risoPlateA: "#2B439E",
      risoPlateB: "#FF5238",
    };
  }

  if (effectiveCast === "pets") {
    // Maya = Dog, Leo = Cat, Sam & Guest = Bunny
    if (hostKey === "maya") {
      return {
        skin: "#EAB468",
        skinShadow: "#D2954B",
        muzzle: "#FCE6BD",
        cheek: "#F28787",
        hair: "#C7833B",
        hairHi: "#F2C683",
        outfitMain: "#2D63B8",
        outfitShadow: "#1F478A",
        outfitLight: "#60A5FA",
        outfitAccent: "#F472B6",
        shirt: "#FAF4E8",
        tieOrTrim: "#23509A",
        accentPin: "#7DD3FC",
        eyeColor: "#1B1628",
        rimLight: "#93C5FD",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    if (hostKey === "leo") {
      return {
        skin: "#F28B30",
        skinShadow: "#D86D1E",
        muzzle: "#FFF8F0",
        cheek: "#FF879A",
        hair: "#C85A14",
        hairHi: "#FFA954",
        outfitMain: "#C2522B",
        outfitShadow: "#9A3B1B",
        outfitLight: "#E59836",
        outfitAccent: "#FDE68A",
        shirt: "#1F2430",
        tieOrTrim: "#F59E0B",
        accentPin: "#FBBF24",
        eyeColor: "#18152E",
        rimLight: "#FCD34D",
        risoPlateA: "#2B439E",
        risoPlateB: "#FFBE3B",
      };
    }
    if (hostKey === "guest") {
      return {
        skin: "#E5DDF5",
        skinShadow: "#C8BAE4",
        muzzle: "#FAF7FF",
        cheek: "#F48FB1",
        hair: "#B6A4D8",
        hairHi: "#F5F0FF",
        outfitMain: "#6D28D9",
        outfitShadow: "#4C1D95",
        outfitLight: "#DDD6FE",
        outfitAccent: "#FDE68A",
        shirt: "#FAF7F2",
        tieOrTrim: "#7C3AED",
        accentPin: "#C4B5FD",
        eyeColor: "#191628",
        rimLight: "#DDD6FE",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    // Sam = Bunny
    return {
      skin: "#EDE4D8",
      skinShadow: "#D3C4B2",
      muzzle: "#FFFBF5",
      cheek: "#F896A8",
      hair: "#C4B4A0",
      hairHi: "#FFFDF9",
      outfitMain: "#168564",
      outfitShadow: "#0E6148",
      outfitLight: "#E6EFEA",
      outfitAccent: "#34D399",
      shirt: "#FAF7F2",
      tieOrTrim: "#10B981",
      accentPin: "#FBBF24",
      eyeColor: "#161B26",
      rimLight: "#6EE7B7",
      risoPlateA: "#2B439E",
      risoPlateB: "#FFBE3B",
    };
  }

  if (effectiveCast === "robot") {
    if (hostKey === "maya") {
      return {
        skin: "#EAE5DC",
        skinShadow: "#C8C1B4",
        muzzle: "#0F172A",
        cheek: "#38BDF8",
        hair: "#346FD1",
        hairHi: "#7DD3FC",
        outfitMain: "#DFD9CE",
        outfitShadow: "#B6AEA0",
        outfitLight: "#FAF7F2",
        outfitAccent: "#38BDF8",
        shirt: "#161E31",
        tieOrTrim: "#346FD1",
        accentPin: "#38E8FF",
        eyeColor: "#38E8FF",
        rimLight: "#7DD3FC",
        risoPlateA: "#2B439E",
        risoPlateB: "#38BDF8",
      };
    }
    if (hostKey === "leo") {
      return {
        skin: "#EDE6DA",
        skinShadow: "#C9BFB0",
        muzzle: "#17141F",
        cheek: "#FBBF24",
        hair: "#E87A1E",
        hairHi: "#FDE68A",
        outfitMain: "#E3DBD0",
        outfitShadow: "#B8AEA0",
        outfitLight: "#FAF7F2",
        outfitAccent: "#F59E0B",
        shirt: "#1D1724",
        tieOrTrim: "#D97706",
        accentPin: "#FCD34D",
        eyeColor: "#FCD34D",
        rimLight: "#FDE68A",
        risoPlateA: "#FF5238",
        risoPlateB: "#FFBE3B",
      };
    }
    if (hostKey === "guest") {
      return {
        skin: "#E7E4F0",
        skinShadow: "#C0BACF",
        muzzle: "#161126",
        cheek: "#C4B5FD",
        hair: "#7C3AED",
        hairHi: "#DDD6FE",
        outfitMain: "#DDD9EA",
        outfitShadow: "#B1AAC7",
        outfitLight: "#FAF8FF",
        outfitAccent: "#A78BFA",
        shirt: "#1D1533",
        tieOrTrim: "#6D28D9",
        accentPin: "#C4B5FD",
        eyeColor: "#C4B5FD",
        rimLight: "#DDD6FE",
        risoPlateA: "#5340B8",
        risoPlateB: "#FF5238",
      };
    }
    return {
      skin: "#E4E8E5",
      skinShadow: "#BDC7C1",
      muzzle: "#0F1D1A",
      cheek: "#34D399",
      hair: "#168564",
      hairHi: "#6EE7B7",
      outfitMain: "#D8DFDC",
      outfitShadow: "#A9B6B0",
      outfitLight: "#F4FAF7",
      outfitAccent: "#34D399",
      shirt: "#10211D",
      tieOrTrim: "#168564",
      accentPin: "#6EE7B7",
      eyeColor: "#6EE7B7",
      rimLight: "#A7F3D0",
      risoPlateA: "#0E6148",
      risoPlateB: "#34D399",
    };
  }

  if (effectiveCast === "astro") {
    if (hostKey === "maya") {
      return {
        skin: "#F4C29F",
        skinShadow: "#E2A47E",
        muzzle: "#FAF4EB",
        cheek: "#F07B84",
        hair: "#252E52",
        hairHi: "#44548C",
        outfitMain: "#EDEAE4",
        outfitShadow: "#C6C1B8",
        outfitLight: "#FFFFFF",
        outfitAccent: "#2563EB",
        shirt: "#334155",
        tieOrTrim: "#38BDF8",
        accentPin: "#FF6B4A",
        eyeColor: "#191B2E",
        rimLight: "#93C5FD",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    if (hostKey === "leo") {
      return {
        skin: "#E1A47A",
        skinShadow: "#C7865B",
        muzzle: "#FAF4EB",
        cheek: "#E67969",
        hair: "#3B241A",
        hairHi: "#66402F",
        outfitMain: "#EFEBE4",
        outfitShadow: "#C8C1B6",
        outfitLight: "#FFFFFF",
        outfitAccent: "#EA580C",
        shirt: "#334155",
        tieOrTrim: "#FBBF24",
        accentPin: "#38BDF8",
        eyeColor: "#1B1726",
        rimLight: "#FCD34D",
        risoPlateA: "#2B439E",
        risoPlateB: "#FFBE3B",
      };
    }
    if (hostKey === "guest") {
      return {
        skin: "#E8C6B0",
        skinShadow: "#C9A188",
        muzzle: "#FAF4EB",
        cheek: "#E682A5",
        hair: "#2C2348",
        hairHi: "#5A498F",
        outfitMain: "#ECE9F2",
        outfitShadow: "#C2BDD0",
        outfitLight: "#FFFFFF",
        outfitAccent: "#7C3AED",
        shirt: "#334155",
        tieOrTrim: "#C4B5FD",
        accentPin: "#FBBF24",
        eyeColor: "#191628",
        rimLight: "#DDD6FE",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    return {
      skin: "#F7D3BA",
      skinShadow: "#E2B597",
      muzzle: "#FAF4EB",
      cheek: "#EC8888",
      hair: "#1E3530",
      hairHi: "#376057",
      outfitMain: "#EAECE9",
      outfitShadow: "#BFC6BE",
      outfitLight: "#FFFFFF",
      outfitAccent: "#059669",
      shirt: "#334155",
      tieOrTrim: "#34D399",
      accentPin: "#FBBF24",
      eyeColor: "#152322",
      rimLight: "#6EE7B7",
      risoPlateA: "#2B439E",
      risoPlateB: "#FF5238",
    };
  }

  // CLASSIC
  if (hostKey === "maya") {
    return {
      skin: "#F4C29F",
      skinShadow: "#E2A47E",
      muzzle: "#FAF4EB",
      cheek: "#F07B84",
      hair: "#252E52",
      hairHi: "#44548C",
      outfitMain: "#346FD1",
      outfitShadow: "#2452A3",
      outfitLight: "#68A4FF",
      outfitAccent: "#F472B6",
      shirt: "#FAF7F2",
      tieOrTrim: "#93C5FD",
      accentPin: "#FF6B6B",
      eyeColor: "#191B2E",
      rimLight: "#7DD3FC",
      risoPlateA: "#2B439E",
      risoPlateB: "#FF5238",
    };
  }
  if (hostKey === "leo") {
    return {
      skin: "#E1A47A",
      skinShadow: "#C7865B",
      muzzle: "#FAF4EB",
      cheek: "#E67969",
      hair: "#3B241A",
      hairHi: "#66402F",
      outfitMain: "#F08C1F",
      outfitShadow: "#C96E0E",
      outfitLight: "#FAF2E3",
      outfitAccent: "#FBBF24",
      shirt: "#23253D",
      tieOrTrim: "#FDE68A",
      accentPin: "#F59E0B",
      eyeColor: "#1B1726",
      rimLight: "#FCD34D",
      risoPlateA: "#2B439E",
      risoPlateB: "#FFBE3B",
    };
  }
  if (hostKey === "guest") {
    return {
      skin: "#E8C6B0",
      skinShadow: "#C9A188",
      muzzle: "#FAF4EB",
      cheek: "#E682A5",
      hair: "#2C2348",
      hairHi: "#5A498F",
      outfitMain: "#6D28D9",
      outfitShadow: "#4C1D95",
      outfitLight: "#C4B5FD",
      outfitAccent: "#A78BFA",
      shirt: "#FAF7F2",
      tieOrTrim: "#DDD6FE",
      accentPin: "#C4B5FD",
      eyeColor: "#191628",
      rimLight: "#DDD6FE",
      risoPlateA: "#2B439E",
      risoPlateB: "#FF5238",
    };
  }
  return {
    skin: "#F7D3BA",
    skinShadow: "#E2B597",
    muzzle: "#FAF4EB",
    cheek: "#EC8888",
    hair: "#1E3530",
    hairHi: "#376057",
    outfitMain: "#168564",
    outfitShadow: "#0E6148",
    outfitLight: "#F4ECE0",
    outfitAccent: "#34D399",
    shirt: "#F4ECE0",
    tieOrTrim: "#10B981",
    accentPin: "#6EE7B7",
    eyeColor: "#152322",
    rimLight: "#6EE7B7",
    risoPlateA: "#2B439E",
    risoPlateB: "#FF5238",
  };
}

function isHostBlinking(hostKey: KuromateVisualIdentityKey, steppedSec: number, reducedMotion: boolean): boolean {
  if (reducedMotion) return false;
  const period = hostKey === "maya" ? 4.3 : hostKey === "leo" ? 3.7 : hostKey === "sam" ? 5.1 : 4.7;
  const phaseOffset = hostKey === "maya" ? 0.6 : hostKey === "leo" ? 2.1 : hostKey === "sam" ? 3.4 : 1.5;
  const cycle = (steppedSec + phaseOffset) % period;
  return cycle > period - 0.14;
}

export interface KuromateCharacterSvgProps {
  host: Pick<Host, "id" | "name" | "accentColor"> & { voiceId?: string };
  hostIndex?: number;
  castStyle: StudioCastStyle;
  artStyle: StudioArtStyle;
  speech: SpeechFrameSample;
  isSpeaking: boolean;
  lookDirection: LookDirection;
  elapsedSec: number;
  seatSide?: "left" | "center" | "right";
  showDeskEdge?: boolean;
  defsUid?: string;
  tone?: Tone;
  reducedMotion?: boolean;
  disableTurbulence?: boolean;
  embedded?: boolean;
  embeddedBox?: { x: number; y: number; width: number; height: number };
  className?: string;
}

export function KuromateCharacterSvg({
  host,
  hostIndex = 0,
  castStyle,
  artStyle,
  speech,
  isSpeaking,
  lookDirection,
  elapsedSec,
  seatSide = "center",
  showDeskEdge = false,
  defsUid,
  tone = "casual",
  reducedMotion = false,
  disableTurbulence = false,
  embedded = false,
  embeddedBox,
  className = "h-full w-full",
}: KuromateCharacterSvgProps) {
  const localRawId = useId();
  const clipUid = `${localRawId.replace(/:/g, "")}c`;
  const resolvedDefsUid = defsUid ?? `${localRawId.replace(/:/g, "")}d`;

  const identity = resolveKuromateVisualIdentity(host, hostIndex);
  const hostKey = identity.identity;
  const effectiveCast = normalizeStudioCastStyle(castStyle);
  const isPets = effectiveCast === "pets";
  const petSpecies = isPets ? resolvePetSpecies(hostKey) : null;
  const isDog = petSpecies === "dog";
  const isCat = petSpecies === "cat";
  const isBunny = petSpecies === "bunny";
  const isRobot = effectiveCast === "robot";
  const isAstro = effectiveCast === "astro";
  const p = resolveKuromatePalette(hostKey, effectiveCast, artStyle);
  const steppedSec = quantizeArtStyleTime(elapsedSec, artStyle);
  const hostSeed = hostKey === "maya" ? 1 : hostKey === "leo" ? 2 : hostKey === "sam" ? 3 : 4;
  const clayJitter =
    artStyle === "claymation"
      ? computeClaymationJitter(steppedSec, hostSeed, reducedMotion)
      : { dx: 0, dy: 0, rotDeg: 0 };
  const astroMotion = isAstro
    ? computeAstroZeroGravityMotion(steppedSec, hostIndex, reducedMotion)
    : { floatY: 0, rollDeg: 0 };

  const isRiso = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isClay = artStyle === "claymation";
  const isPixel = artStyle === "pixel-art";
  const isSketch = artStyle === "sketchbook";
  const isEditorial = artStyle === "editorial-vector";
  const isNoir = effectiveCast === "noir";

  const useSketchInkFilter = isSketch && !reducedMotion && !disableTurbulence;
  const pxOutline =
    isPixel && !reducedMotion
      ? `url(#px-cel-outline-${resolvedDefsUid})`
      : useSketchInkFilter
        ? `url(#sketch-ink-${resolvedDefsUid})`
        : undefined;
  const surfaceSm = reducedMotion
    ? undefined
    : isPixel
      ? pxOutline
      : isSketch
        ? pxOutline
        : isPaper
          ? `url(#paper-sm-${resolvedDefsUid})`
          : isClay
            ? `url(#clay-sculpt-sm-${resolvedDefsUid})`
            : undefined;
  const surfaceMd = reducedMotion
    ? undefined
    : isPixel
      ? pxOutline
      : isSketch
        ? pxOutline
        : isPaper
          ? `url(#paper-md-${resolvedDefsUid})`
          : isClay
            ? `url(#clay-sculpt-${resolvedDefsUid})`
            : undefined;

  const shapeStroke = isSketch
    ? "#231F2B"
    : isPaper
      ? "rgba(255,250,240,0.44)"
      : isPixel && reducedMotion
        ? "#111014"
        : "none";
  const shapeStrokeW = isSketch ? 2.4 : isPaper ? 1.2 : isPixel && reducedMotion ? 2.5 : 0;
  const sketchHighlightColor = isNoir
    ? "#D4D4D8"
    : hostKey === "maya"
      ? SKETCHBOOK_PALETTE.hlCyan
      : hostKey === "leo"
        ? SKETCHBOOK_PALETTE.hlYellow
        : SKETCHBOOK_PALETTE.hlCoral;

  const clayPlump = isClay ? 3.2 : 0;
  const headRx =
    (isCat
      ? 52
      : isDog
        ? 50
        : isBunny
          ? 48
          : isRobot
            ? 50
            : hostKey === "leo"
              ? 47
              : hostKey === "maya"
                ? 45
                : hostKey === "guest"
                  ? 46
                  : 43) + clayPlump;
  const headRy =
    (isCat
      ? 46
      : isDog
        ? 49
        : isBunny
          ? 48
          : isRobot
            ? 48
            : hostKey === "sam"
              ? 53
              : hostKey === "maya"
                ? 50
                : 49) +
    clayPlump * 0.8;
  const headCx = 130;
  const headCy = 136;

  const eyeShiftX = lookDirection === "left" ? -4.2 : lookDirection === "right" ? 4.2 : 0;
  const eyeShiftY = speech.eyebrowState === "raised" ? -1.0 : 0;
  const blinking = isHostBlinking(hostKey, steppedSec, reducedMotion);
  const isBigLaugh =
    tone !== "serious" &&
    ((speech.viseme === "grin-laugh" && speech.energy > 0.5) ||
      (tone === "playful" && speech.eyebrowState === "happy" && isSpeaking && speech.energy > 0.58));

  const HEAD_BASE_OFFSET_Y = 8.5;
  const bobY = reducedMotion ? 0 : speech.headBobY * 0.9;
  const headOffsetY = HEAD_BASE_OFFSET_Y + bobY + clayJitter.dy;
  const tiltDeg = reducedMotion ? 0 : speech.headTiltDeg;
  const smoothMotion = !reducedMotion && !isPixel && !isClay;
  const smoothSvgTransition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
  const headTransform = `translate(${clayJitter.dx.toFixed(2)}, ${headOffsetY.toFixed(2)}) rotate(${(tiltDeg + clayJitter.rotDeg).toFixed(2)} ${headCx} ${headCy + 44})`;
  const headCssStyle = smoothMotion
    ? {
        transform: `translate(${clayJitter.dx.toFixed(2)}px, ${headOffsetY.toFixed(2)}px) rotate(${(tiltDeg + clayJitter.rotDeg).toFixed(2)}deg)`,
        transformOrigin: `${headCx}px ${headCy + 44}px`,
        transformBox: "view-box" as const,
        transition: smoothSvgTransition,
      }
    : undefined;
  const astroTransform =
    isAstro && !reducedMotion
      ? `translate(0, ${astroMotion.floatY.toFixed(2)}) rotate(${astroMotion.rollDeg.toFixed(2)} 130 220)`
      : undefined;
  const astroCssStyle =
    isAstro && smoothMotion
      ? {
          transform: `translate(0px, ${astroMotion.floatY.toFixed(2)}px) rotate(${astroMotion.rollDeg.toFixed(2)}deg)`,
          transformOrigin: "130px 220px",
          transformBox: "view-box" as const,
          transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        }
      : undefined;

  const emphasizeRightHand = seatSide !== "right";
  const activeGesture = reducedMotion ? 0 : speech.gestureAmount;
  const primaryLift = isSpeaking ? -activeGesture * 8 : 0;
  const primaryRot = isSpeaking ? activeGesture * 6 : 0;
  const leftHandLift = !emphasizeRightHand ? primaryLift : 0;
  const rightHandLift = emphasizeRightHand ? primaryLift : 0;
  const leftHandRot = !emphasizeRightHand ? -primaryRot : 0;
  const rightHandRot = emphasizeRightHand ? primaryRot : 0;

  const renderPaperFold = (x: number, y1: number, y2: number, opacity = 0.45) =>
    isPaper ? (
      <g pointerEvents="none" opacity={opacity}>
        <line x1={x - 0.8} y1={y1} x2={x - 0.8} y2={y2} stroke="#FFFFFF" strokeWidth="1.4" />
        <line x1={x + 0.8} y1={y1} x2={x + 0.8} y2={y2} stroke="#140D07" strokeWidth="1.4" />
      </g>
    ) : null;

  const renderCatTail = () => {
    if (!isCat) return null;
    const tailWag = reducedMotion ? 0 : Math.sin(steppedSec * (isSpeaking ? 4.2 : 2.1)) * 5.5;
    return (
      <g transform={`rotate(${tailWag.toFixed(2)} 190 278)`} filter={surfaceMd}>
        {isRiso && (
          <path
            d="M192 292 C214 274 214 234 232 214"
            transform="translate(2.2, -1.8)"
            fill="none"
            stroke={p.risoPlateA}
            strokeWidth="19"
            strokeLinecap="round"
            opacity="0.72"
          />
        )}
        {isSketch && (
          <path
            d="M192 292 C214 274 214 234 232 214"
            fill="none"
            stroke="#231F2B"
            strokeWidth="25"
            strokeLinecap="round"
          />
        )}
        <path
          d="M192 292 C214 274 214 234 232 214"
          fill="none"
          stroke={p.skin}
          strokeWidth={isClay ? 23 : 19}
          strokeLinecap="round"
        />
        <path
          d="M222 227 C226 221 229 217 232 214"
          fill="none"
          stroke={isSketch ? "#231F2B" : p.muzzle}
          strokeWidth={isClay ? 23 : 19}
          strokeLinecap="round"
          opacity={isSketch ? 0.25 : 1}
        />
      </g>
    );
  };

  const renderOutfit = () => {
    const torsoPath = isAstro
      ? "M44 324 C46 244 74 200 108 196 L152 196 C186 200 214 244 216 324 Z"
      : "M46 316 C48 242 74 202 108 198 L152 198 C186 202 212 242 214 316 Z";
    return (
      <g>
        {isRiso && (
          <path d={torsoPath} transform="translate(2.4, -2)" fill={p.risoPlateA} opacity="0.68" />
        )}
        <g filter={surfaceMd}>
          <path d={torsoPath} fill={p.outfitMain} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            <rect
              x={isPaper ? 130 : 140}
              y="196"
              width="90"
              height="126"
              fill={p.outfitShadow}
              opacity={isPaper ? "0.3" : isRiso ? "0.34" : isClay ? "0.26" : "0.45"}
            />
            {isPaper && (
              <>
                <rect x="44" y="196" width="86" height="126" fill="#FFFFFF" opacity="0.08" />
                {renderPaperFold(130, 198, 316, 0.52)}
              </>
            )}
            {isEditorial && (
              <path
                d="M52 308 C54 246 78 208 108 202"
                fill="none"
                stroke={p.rimLight}
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.38"
              />
            )}
            {isClay && (
              <>
                <ellipse cx="96" cy="240" rx="44" ry="34" fill={`url(#clay-hi-${resolvedDefsUid})`} />
                <ellipse cx="144" cy="308" rx="64" ry="18" fill={`url(#clay-bounce-${resolvedDefsUid})`} />
              </>
            )}
            {isRiso && (
              <rect
                x="128"
                y="196"
                width="92"
                height="126"
                fill={`url(#riso-dots-heavy-${resolvedDefsUid})`}
                opacity="0.78"
              />
            )}
            {isPaper && (
              <>
                <rect x="44" y="196" width="172" height="126" fill={`url(#paper-crinkle-${resolvedDefsUid})`} />
                <rect x="44" y="196" width="172" height="126" fill={`url(#paper-grain-${resolvedDefsUid})`} />
              </>
            )}
            {isClay && (
              <rect x="44" y="196" width="172" height="126" fill={`url(#clay-grain-${resolvedDefsUid})`} />
            )}
          </g>
        </g>

        {isCat && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            <path d="M44 316 C46 250 64 216 90 204 L98 250 L88 316 Z" fill={p.outfitLight} />
            <path d="M216 316 C214 250 196 216 170 204 L162 250 L172 316 Z" fill={p.outfitLight} />
            <path d="M52 270 L94 264 L92 274 L50 280 Z" fill={p.outfitAccent} />
            <path d="M208 270 L166 264 L168 274 L210 280 Z" fill={p.outfitAccent} />
            <polygon points="102,198 158,198 142,316 118,316" fill={p.shirt} />
            <path d="M92 200 L118 264 L118 316 L106 316 L106 264 L82 206 Z" fill={p.tieOrTrim} />
            <path d="M168 200 L142 264 L142 316 L154 316 L154 264 L178 206 Z" fill={p.tieOrTrim} />
            <circle cx="112" cy="276" r="3.8" fill={p.outfitAccent} />
            <circle cx="112" cy="296" r="3.8" fill={p.outfitAccent} />
            <rect x="150" y="246" width="16" height="16" rx={isPixel ? 0 : 4} fill={p.outfitAccent} />
          </g>
        )}

        {isBunny && (
          <g>
            <g clipPath={`url(#torso-clip-${clipUid})`}>
              {[70, 88, 106, 124, 142, 160, 178, 194].map((rx) => (
                <line
                  key={rx}
                  x1={rx}
                  y1="216"
                  x2={rx}
                  y2="316"
                  stroke={p.outfitShadow}
                  strokeWidth={isClay ? 5 : 3.5}
                  opacity="0.65"
                />
              ))}
            </g>
            <g filter={surfaceSm}>
              <path
                d="M90 196 Q130 214 170 196 C176 212 170 226 156 232 Q130 238 104 232 C90 226 84 212 90 196 Z"
                fill={p.shirt}
              />
              <path
                d="M80 218 Q130 244 180 218 C186 234 178 250 162 256 Q130 266 98 256 C82 250 74 234 80 218 Z"
                fill={p.outfitLight}
              />
              <path d="M96 246 L124 252 L118 312 L88 308 Z" fill={p.outfitLight} />
              <line x1="93" y1="272" x2="121" y2="276" stroke={p.outfitAccent} strokeWidth="5.5" />
              <line x1="91" y1="290" x2="119" y2="294" stroke={p.outfitAccent} strokeWidth="5.5" />
              <circle cx="158" cy="274" r="6.5" fill={p.accentPin} />
            </g>
          </g>
        )}

        {isDog && (
          <g>
            <path
              d="M72 268 Q84 282 88 308 M188 268 Q176 282 172 308"
              fill="none"
              stroke={p.outfitShadow}
              strokeWidth={isClay ? 6 : 4.5}
              strokeLinecap="round"
              opacity="0.72"
            />
            <g filter={surfaceMd}>
              <path
                d="M86 196 Q130 218 174 196 C180 216 174 236 158 242 Q130 250 102 242 C86 236 80 216 86 196 Z"
                fill={p.outfitMain}
              />
              {[98, 108, 118, 130, 142, 152, 162].map((rx) => (
                <line
                  key={rx}
                  x1={rx}
                  y1="208"
                  x2={rx}
                  y2="236"
                  stroke={p.outfitShadow}
                  strokeWidth={isClay ? 4 : 3.2}
                  strokeLinecap="round"
                  opacity="0.78"
                />
              ))}
            </g>
          </g>
        )}

        {isRobot && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            {/* Host-colored shoulder pauldrons & chassis seams */}
            <path d="M46 254 C54 222 76 204 102 200 L96 246 L46 266 Z" fill={p.tieOrTrim} />
            <path d="M214 254 C206 222 184 204 158 200 L164 246 L214 266 Z" fill={p.tieOrTrim} />
            <path d="M96 202 L164 202 L156 220 L104 220 Z" fill={p.outfitShadow} opacity="0.65" />
            <line x1="74" y1="274" x2="186" y2="274" stroke={p.outfitShadow} strokeWidth="2.4" opacity="0.6" />
            {/* Recessed chest audio EQ status panel */}
            <rect
              x="102"
              y="232"
              width="56"
              height="32"
              rx={isPixel ? 0 : 9}
              fill={p.shirt}
              stroke={isSketch ? shapeStroke : p.outfitLight}
              strokeWidth={isSketch ? 2.2 : 2}
            />
            <rect
              x="114"
              y={isSpeaking ? 242 : 249}
              width="6"
              height={isSpeaking ? 15 : 8}
              rx={isPixel ? 0 : 3}
              fill={p.accentPin}
            />
            <rect
              x="127"
              y={isSpeaking ? 238 : 246}
              width="6"
              height={isSpeaking ? 19 : 11}
              rx={isPixel ? 0 : 3}
              fill={p.eyeColor}
            />
            <rect
              x="140"
              y={isSpeaking ? 244 : 250}
              width="6"
              height={isSpeaking ? 13 : 7}
              rx={isPixel ? 0 : 3}
              fill={p.outfitAccent}
            />
          </g>
        )}

        {isAstro && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            {/* Host-colored spacesuit shoulder stripes */}
            <path d="M52 260 C62 224 82 204 106 198 L112 226 L68 272 Z" fill={p.outfitAccent} />
            <path d="M208 260 C198 224 178 204 154 198 L148 226 L192 272 Z" fill={p.outfitAccent} />
            <line x1="66" y1="258" x2="108" y2="212" stroke={p.tieOrTrim} strokeWidth="4.5" />
            <line x1="194" y1="258" x2="152" y2="212" stroke={p.tieOrTrim} strokeWidth="4.5" />
            {/* Chest life-support control module */}
            <rect
              x="108"
              y="236"
              width="44"
              height="34"
              rx={isPixel ? 0 : 7}
              fill={p.outfitLight}
              stroke={isSketch ? shapeStroke : p.outfitShadow}
              strokeWidth="2.4"
            />
            <rect x="114" y="243" width="18" height="8" rx="2.5" fill={p.shirt} />
            <circle cx="141" cy="247" r="3.8" fill={p.accentPin} />
            <rect x="115" y="257" width="8" height="6" rx="2" fill={p.outfitAccent} />
            <rect x="126" y="257" width="8" height="6" rx="2" fill={p.tieOrTrim} />
            <rect x="137" y="257" width="8" height="6" rx="2" fill={p.accentPin} />
            {/* Circular mission badge patch on chest */}
            <circle cx="172" cy="248" r="10.5" fill={p.outfitAccent} stroke={p.outfitLight} strokeWidth="2.2" />
            <polygon points="172,241 174.5,247 180,247.5 175.5,251 177,256 172,253 167,256 168.5,251 164,247.5 169.5,247" fill={p.accentPin} />
            {/* Spacesuit waist belt tucked smoothly near desk */}
            <rect x="52" y="294" width="156" height="14" rx="4" fill={p.shirt} opacity="0.88" />
            <rect x="118" y="292" width="24" height="18" rx="4" fill={p.tieOrTrim} />
          </g>
        )}

        {effectiveCast === "classic" && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            {hostKey === "maya" && (
              <>
                <path d="M104 198 L128 224 L112 234 L94 208 Z" fill={p.shirt} />
                <path d="M156 198 L132 224 L148 234 L166 208 Z" fill={p.shirt} />
                <rect x="46" y="256" width="168" height="14" fill={p.outfitLight} />
                <rect x="46" y="274" width="168" height="6" fill={p.shirt} opacity="0.88" />
              </>
            )}

            {hostKey === "leo" && (
              <>
                <path d="M44 316 C46 248 64 214 90 202 L98 250 L88 316 Z" fill={p.outfitLight} />
                <path d="M216 316 C214 248 196 214 170 202 L162 250 L172 316 Z" fill={p.outfitLight} />
                <polygon points="106,198 154,198 160,316 100,316" fill={p.shirt} />
                <rect x="112" y="210" width={isClay ? 6 : 4.5} height="46" rx="3" fill={p.outfitLight} />
                <rect x="143.5" y="210" width={isClay ? 6 : 4.5} height="46" rx="3" fill={p.outfitLight} />
                <circle cx="164" cy="242" r="9.5" fill={p.outfitShadow} />
                <polygon points="164,235 170,247 158,247" fill={p.tieOrTrim} />
              </>
            )}

            {hostKey === "sam" && (
              <>
                <polygon points="104,198 156,198 148,316 112,316" fill={p.outfitLight} />
                <path d="M104 198 L120 264 L120 316" fill="none" stroke={p.outfitShadow} strokeWidth="6" />
                <path d="M156 198 L140 264 L140 316" fill="none" stroke={p.outfitShadow} strokeWidth="6" />
                <path d="M110 198 L130 250 L150 198" fill="none" stroke={p.tieOrTrim} strokeWidth="3.8" />
                <rect x="119" y="248" width="22" height="28" rx={isClay ? 7 : 4} fill="#FAF7F2" />
                <rect x="123" y="253" width="14" height="5" rx="1.5" fill={p.tieOrTrim} />
                <rect x="123" y="263" width="10" height="3" rx="1" fill="#94A3B8" />
              </>
            )}

            {hostKey === "guest" && (
              <>
                <path d="M98 202 L130 246 L162 202" fill="none" stroke={p.outfitLight} strokeWidth="8" strokeLinejoin="round" />
                <polygon points="130,250 140,262 130,274 120,262" fill={p.accentPin} />
              </>
            )}
          </g>
        )}

        {effectiveCast === "noir" && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            {hostKey === "leo" && (
              <g stroke="#52525E" strokeWidth="1.4" opacity="0.65">
                {[70, 84, 98, 162, 176, 190].map((x) => (
                  <line key={x} x1={x} y1="202" x2={x} y2="316" />
                ))}
              </g>
            )}
            <polygon points="106,198 154,198 130,276" fill={p.shirt} />
            {hostKey === "sam" ? (
              <g>
                <polygon points="114,209 130,217 114,225" fill="#121217" />
                <polygon points="146,209 130,217 146,225" fill="#121217" />
                <circle cx="130" cy="217" r="4" fill={p.accentPin} />
              </g>
            ) : (
              <g>
                <polygon points="124,204 136,204 139,266 130,276 121,266" fill="#121217" />
                <rect x="122" y="236" width="16" height="3.5" rx="1.5" fill={p.accentPin} />
              </g>
            )}
            <g filter={surfaceSm}>
              <path d="M104 198 L84 232 L100 240 L90 256 L126 282 L108 198 Z" fill="#32323B" />
              <path d="M156 198 L176 232 L160 240 L170 256 L134 282 L152 198 Z" fill="#32323B" />
              {hostKey === "maya" && <circle cx="160" cy="239" r="4.2" fill={p.accentPin} />}
            </g>
          </g>
        )}

        {effectiveCast === "scholar" && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            <polygon points="102,198 158,198 152,316 108,316" fill={p.outfitLight} />
            <polygon points="108,198 152,198 130,242" fill={p.shirt} />
            {hostKey === "maya" ? (
              <g>
                <path d="M120 214 L110 242 L126 237 L130 222 L134 237 L150 242 L140 214 Z" fill={p.tieOrTrim} />
                <circle cx="130" cy="217" r="4.8" fill={p.accentPin} />
              </g>
            ) : (
              <g>
                <polygon points="124,205 136,205 139,258 130,268 121,258" fill={p.tieOrTrim} />
                <line x1="123" y1="224" x2="137" y2="217" stroke={p.accentPin} strokeWidth="3" />
                <line x1="122" y1="241" x2="138" y2="234" stroke={p.accentPin} strokeWidth="3" />
              </g>
            )}
            <g filter={surfaceSm}>
              <path d="M102 198 L82 232 L98 240 L90 256 L122 292 L106 198 Z" fill={p.outfitMain} stroke={p.outfitLight} strokeWidth="2.4" />
              <path d="M158 198 L178 232 L162 240 L170 256 L138 292 L154 198 Z" fill={p.outfitMain} stroke={p.outfitLight} strokeWidth="2.4" />
              <path d="M156 248 L172 248 L172 260 Q164 268 156 260 Z" fill={p.accentPin} />
              <rect x="162.5" y="251" width="3" height="11" rx="1" fill={p.outfitShadow} />
            </g>
          </g>
        )}
      </g>
    );
  };

  const renderDeskHands = () => {
    const isPaw = isPets;
    const handFill = isPaw
      ? p.muzzle
      : isRobot
        ? p.skin
        : isAstro
          ? p.outfitLight
          : p.skin;
    const toeLine = p.skinShadow;

    const renderSingleHand = (cx: number, liftY: number, rotDeg: number, side: "left" | "right") => (
      <g
        transform={
          smoothMotion
            ? undefined
            : `translate(0, ${liftY.toFixed(2)}) rotate(${rotDeg.toFixed(2)} ${cx} 308)`
        }
        style={
          smoothMotion
            ? {
                transform: `translate(0px, ${liftY.toFixed(2)}px) rotate(${rotDeg.toFixed(2)}deg)`,
                transformOrigin: `${cx}px 308px`,
                transformBox: "view-box",
                transition: smoothSvgTransition,
              }
            : undefined
        }
        filter={surfaceSm}
      >
        {isRiso && (
          <path
            d={`M${cx - 22} 316 C${cx - 22} 292 ${cx - 12} 284 ${cx} 284 C${cx + 12} 284 ${cx + 22} 292 ${cx + 22} 316 Z`}
            transform="translate(2, -1.5)"
            fill={p.risoPlateA}
            opacity="0.65"
          />
        )}
        {isPaw ? (
          <g>
            <path
              d={`M${cx - (isClay ? 24 : 22)} 316 C${cx - (isClay ? 24 : 22)} 290 ${cx - 13} 283 ${cx} 283 C${cx + 13} 283 ${cx + (isClay ? 24 : 22)} 290 ${cx + (isClay ? 24 : 22)} 316 Z`}
              fill={handFill}
              stroke={shapeStroke}
              strokeWidth={shapeStrokeW}
            />
            <line x1={cx - 7.5} y1="302" x2={cx - 7.5} y2="315" stroke={toeLine} strokeWidth="3.2" strokeLinecap="round" opacity="0.72" />
            <line x1={cx + 7.5} y1="302" x2={cx + 7.5} y2="315" stroke={toeLine} strokeWidth="3.2" strokeLinecap="round" opacity="0.72" />
          </g>
        ) : (
          <g>
            <rect
              x={cx - 23}
              y="302"
              width="46"
              height="14"
              rx={isClay ? 8 : 6}
              fill={
                isSketch
                  ? p.outfitMain
                  : isRobot || isAstro
                    ? p.tieOrTrim
                    : effectiveCast === "classic" && hostKey === "leo"
                      ? p.outfitLight
                      : p.outfitShadow
              }
              stroke={isSketch ? shapeStroke : "none"}
              strokeWidth={isSketch ? 2.6 : 0}
            />
            <path
              d={`M${cx - (isClay ? 22 : 20)} 316 C${cx - (isClay ? 22 : 20)} 292 ${cx - 11} 286 ${cx} 286 C${cx + 11} 286 ${cx + (isClay ? 22 : 20)} 292 ${cx + (isClay ? 22 : 20)} 316 Z`}
              fill={handFill}
              stroke={shapeStroke}
              strokeWidth={shapeStrokeW}
            />
            <circle cx={side === "left" ? cx + 15 : cx - 15} cy="307" r="7.5" fill={p.skinShadow} opacity="0.65" />
          </g>
        )}
      </g>
    );

    return (
      <g>
        {renderSingleHand(86, leftHandLift, leftHandRot, "left")}
        {renderSingleHand(174, rightHandLift, rightHandRot, "right")}
      </g>
    );
  };

  const renderBackCrown = () => {
    if (isDog) {
      const bounce = reducedMotion ? 0 : speech.earBounceDeg;
      const leftRot = -4 - bounce;
      const rightRot = 4 + bounce;
      return (
        <g filter={surfaceMd}>
          <g
            transform={smoothMotion ? undefined : `rotate(${leftRot.toFixed(2)} 86 116)`}
            style={
              smoothMotion
                ? {
                    transform: `rotate(${leftRot.toFixed(2)}deg)`,
                    transformOrigin: "86px 116px",
                    transformBox: "view-box",
                    transition: smoothSvgTransition,
                  }
                : undefined
            }
          >
            {isRiso && (
              <path d="M90 102 C62 108 50 144 62 174 C70 190 88 184 92 162 Z" transform="translate(2.2, -1.8)" fill={p.risoPlateA} opacity="0.7" />
            )}
            <path d="M90 102 C62 108 50 144 62 174 C70 190 88 184 92 162 Z" fill={p.hair} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          </g>
          <g
            transform={smoothMotion ? undefined : `rotate(${rightRot.toFixed(2)} 174 116)`}
            style={
              smoothMotion
                ? {
                    transform: `rotate(${rightRot.toFixed(2)}deg)`,
                    transformOrigin: "174px 116px",
                    transformBox: "view-box",
                    transition: smoothSvgTransition,
                  }
                : undefined
            }
          >
            {isRiso && (
              <path d="M170 102 C198 108 210 144 198 174 C190 190 172 184 168 162 Z" transform="translate(-2.2, 1.8)" fill={p.risoPlateB} opacity="0.7" />
            )}
            <path d="M170 102 C198 108 210 144 198 174 C190 190 172 184 168 162 Z" fill={p.hair} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          </g>
        </g>
      );
    }

    if (isBunny) {
      const bounce = reducedMotion ? 0 : speech.earBounceDeg * 0.7;
      const leftRot = -5 - bounce * 0.45;
      const rightRot = 17 + bounce;
      return (
        <g filter={surfaceMd}>
          {/* Upright left bunny ear */}
          <g
            transform={smoothMotion ? undefined : `rotate(${leftRot.toFixed(2)} 106 96)`}
            style={
              smoothMotion
                ? {
                    transform: `rotate(${leftRot.toFixed(2)}deg)`,
                    transformOrigin: "106px 96px",
                    transformBox: "view-box",
                    transition: smoothSvgTransition,
                  }
                : undefined
            }
          >
            {isRiso && (
              <path d="M96 98 C86 58 92 24 108 24 C122 24 124 58 118 96 Z" transform="translate(2.2, -1.8)" fill={p.risoPlateA} opacity="0.72" />
            )}
            <path d="M96 98 C86 58 92 24 108 24 C122 24 124 58 118 96 Z" fill={p.skin} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
            <path d="M101 88 C95 60 99 36 108 36 C116 36 117 60 113 88 Z" fill="#F8A1AC" opacity={isSketch ? 0.55 : 0.92} />
          </g>
          {/* Playfully tilted right bunny ear */}
          <g
            transform={smoothMotion ? undefined : `rotate(${rightRot.toFixed(2)} 152 96)`}
            style={
              smoothMotion
                ? {
                    transform: `rotate(${rightRot.toFixed(2)}deg)`,
                    transformOrigin: "152px 96px",
                    transformBox: "view-box",
                    transition: smoothSvgTransition,
                  }
                : undefined
            }
          >
            {isRiso && (
              <path d="M142 96 C136 58 138 24 152 24 C168 24 174 58 164 98 Z" transform="translate(-2.2, 1.8)" fill={p.risoPlateB} opacity="0.72" />
            )}
            <path d="M142 96 C136 58 138 24 152 24 C168 24 174 58 164 98 Z" fill={p.skinShadow} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
            <path d="M147 88 C143 60 144 36 152 36 C161 36 165 60 159 88 Z" fill="#F8A1AC" opacity={isSketch ? 0.55 : 0.92} />
          </g>
        </g>
      );
    }

    if (isRobot) {
      const antSway = reducedMotion ? 0 : speech.earBounceDeg * 1.35 + Math.sin(steppedSec * (isSpeaking ? 5.2 : 2.2)) * 2.2;
      return (
        <g>
          {/* Springy top studio antenna */}
          <g
            transform={smoothMotion ? undefined : `rotate(${antSway.toFixed(2)} 130 86)`}
            style={
              smoothMotion
                ? {
                    transform: `rotate(${antSway.toFixed(2)}deg)`,
                    transformOrigin: "130px 86px",
                    transformBox: "view-box",
                    transition: smoothSvgTransition,
                  }
                : undefined
            }
            filter={surfaceSm}
          >
            <rect x="118" y="79" width="24" height="9" rx="4.5" fill={p.hair} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
            <line x1="130" y1="81" x2="130" y2="54" stroke={isSketch ? "#231F2B" : p.outfitShadow} strokeWidth={isClay ? 6 : 4.5} strokeLinecap="round" />
            <circle cx="130" cy="49" r={isClay ? 9.5 : 8} fill={p.accentPin} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
            <circle cx="127.5" cy="46.5" r="2.6" fill="#FFFFFF" opacity="0.72" />
          </g>
          {/* Host-colored side ear-dials */}
          <g filter={surfaceSm}>
            <rect x="66" y="114" width="16" height="40" rx={isPixel ? 0 : 8} fill={p.hair} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
            <rect x="70" y="122" width="5" height="24" rx="2.5" fill={p.accentPin} opacity="0.88" />
            <rect x="178" y="114" width="16" height="40" rx={isPixel ? 0 : 8} fill={p.hair} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
            <rect x="185" y="122" width="5" height="24" rx="2.5" fill={p.accentPin} opacity="0.88" />
          </g>
        </g>
      );
    }

    const astroHelmetBack = isAstro ? (
      <g filter={surfaceMd}>
        {isRiso && (
          <ellipse cx={headCx + 2.4} cy={headCy - 4} rx="65" ry="63" fill={p.risoPlateA} opacity="0.62" />
        )}
        {/* Side helmet comm pods */}
        <rect x="59" y="120" width="14" height="30" rx={isPixel ? 0 : 6} fill={p.outfitAccent} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
        <rect x="187" y="120" width="14" height="30" rx={isPixel ? 0 : 6} fill={p.outfitAccent} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
        <circle cx="66" cy="135" r="3.2" fill={p.accentPin} />
        <circle cx="194" cy="135" r="3.2" fill={p.accentPin} />
        {/* Outer white retro-modern space helmet shell + dark inner liner */}
        <ellipse cx={headCx} cy={headCy - 3} rx="65" ry="63" fill={p.outfitMain} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
        <ellipse cx={headCx} cy={headCy - 2} rx="57" ry="54" fill={isSketch ? "#E9E3D3" : "#1C2436"} opacity={isSketch ? 0.72 : 0.92} />
      </g>
    ) : null;

    if (hostKey === "maya" && !isCat) {
      return (
        <g>
          {astroHelmetBack}
          <g filter={surfaceMd}>
            {isRiso && (
              <path
                d="M78 118 C72 146 72 172 82 188 C92 192 98 182 100 166 L160 166 C162 182 168 192 178 188 C188 172 188 146 182 118 C176 80 156 68 130 68 C104 68 84 80 78 118 Z"
                transform="translate(2.4, -2)"
                fill={p.risoPlateA}
                opacity="0.72"
              />
            )}
            <path
              d="M78 118 C72 146 72 172 82 188 C92 192 98 182 100 166 L160 166 C162 182 168 192 178 188 C188 172 188 146 182 118 C176 80 156 68 130 68 C104 68 84 80 78 118 Z"
              fill={p.hair}
              stroke={shapeStroke}
              strokeWidth={shapeStrokeW}
            />
          </g>
        </g>
      );
    }
    return astroHelmetBack;
  };

  const renderStudioHeadphones = () => {
    if (!isCat && !isDog) return null;
    const bandColor = isSketch ? "#231F2B" : isRiso ? RISO_PALETTE.indigo : "#46467C";
    const cupOuter = isSketch ? "#EFE7D6" : isRiso ? RISO_PALETTE.coral : "#5A5A9E";
    const cupInner = isSketch ? "#231F2B" : isRiso ? RISO_PALETTE.indigo : "#232248";
    return (
      <g filter={surfaceSm}>
        <path d="M74 142 C72 68 188 68 186 142" fill="none" stroke={bandColor} strokeWidth={isClay ? 11 : 8.5} strokeLinecap="round" />
        <rect x="64" y="122" width={isClay ? 18 : 16} height="36" rx="9" fill={cupOuter} stroke={isSketch ? shapeStroke : "none"} strokeWidth={isSketch ? 2.8 : 0} />
        <rect x="74" y="126" width="9" height="28" rx="4.5" fill={cupInner} />
        <rect x={isClay ? 178 : 180} y="122" width={isClay ? 18 : 16} height="36" rx="9" fill={cupOuter} stroke={isSketch ? shapeStroke : "none"} strokeWidth={isSketch ? 2.8 : 0} />
        <rect x="177" y="126" width="9" height="28" rx="4.5" fill={cupInner} />
      </g>
    );
  };

  const renderFrontCrown = () => {
    if (isCat) {
      return (
        <g filter={surfaceMd}>
          {isRiso && (
            <path d="M84 110 L76 68 Q78 58 88 64 L118 86 Z" transform="translate(2.2, -1.8)" fill={p.risoPlateA} opacity="0.72" />
          )}
          <path d="M84 110 L76 68 Q78 58 88 64 L118 86 Z" fill={p.skin} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          <path d="M88 102 L83 74 Q84 70 89 73 L108 88 Z" fill="#F8A1AC" />
          <path d="M176 110 L184 68 Q182 58 172 64 L142 86 Z" fill={p.skinShadow} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          <path d="M172 102 L177 74 Q176 70 171 73 L152 88 Z" fill="#F8A1AC" />
          {renderStudioHeadphones()}
        </g>
      );
    }

    if (isDog) {
      return (
        <g>
          <path d="M118 88 Q128 74 136 86 Q144 76 148 90 Q132 94 118 88 Z" fill={p.hair} stroke={isSketch ? shapeStroke : "none"} strokeWidth={isSketch ? 2.6 : 0} />
          {renderStudioHeadphones()}
        </g>
      );
    }

    if (isBunny) {
      return (
        <g>
          <path d="M119 92 Q128 79 134 90 Q140 82 144 93 Q130 96 119 92 Z" fill={p.skin} stroke={isSketch ? shapeStroke : "none"} strokeWidth={isSketch ? 2.2 : 0} />
        </g>
      );
    }

    if (isRobot) {
      return null;
    }

    const humanHair = (
      <g filter={surfaceMd}>
        {hostKey === "maya" && (
          <>
            <path
              d="M82 122 C82 82 104 70 132 70 C160 70 178 84 178 122 C166 102 150 98 134 100 C112 102 96 112 82 122 Z"
              fill={p.hair}
              stroke={shapeStroke}
              strokeWidth={shapeStrokeW}
            />
            {isEditorial && (
              <path d="M104 86 Q132 76 156 88" fill="none" stroke={p.hairHi} strokeWidth="4" strokeLinecap="round" opacity="0.72" />
            )}
            {!isNoir && (
              <rect x="152" y="98" width="16" height="5.5" rx="2.75" transform="rotate(22 160 100)" fill={p.accentPin} />
            )}
          </>
        )}

        {hostKey === "leo" && (
          <>
            <path
              d="M80 128 C76 92 94 72 122 72 C126 56 144 56 141 71 C154 60 166 68 158 80 C174 84 184 100 180 128 C170 106 152 98 134 100 C114 102 94 108 80 128 Z"
              fill={p.hair}
              stroke={shapeStroke}
              strokeWidth={shapeStrokeW}
            />
            {isEditorial && (
              <path d="M102 88 Q128 76 152 88" fill="none" stroke={p.hairHi} strokeWidth="3.8" strokeLinecap="round" opacity="0.68" />
            )}
          </>
        )}

        {(hostKey === "sam" || hostKey === "guest") && (
          <>
            <path
              d={
                hostKey === "guest"
                  ? "M84 124 C84 82 108 66 136 68 C162 70 176 90 174 124 C162 102 146 96 126 98 C108 100 94 110 84 124 Z"
                  : "M86 124 C84 86 102 68 132 68 C162 68 176 86 174 124 C164 102 150 96 124 96 C106 96 96 106 86 124 Z"
              }
              fill={p.hair}
              stroke={shapeStroke}
              strokeWidth={shapeStrokeW}
            />
            {isEditorial && (
              <path d="M100 90 Q128 76 156 86" fill="none" stroke={p.hairHi} strokeWidth="3.4" strokeLinecap="round" opacity="0.65" />
            )}
          </>
        )}
      </g>
    );

    if (isAstro) {
      return (
        <g>
          {humanHair}
          {/* Curved tinted glass visor dome with crisp white specular arc & rim reflection */}
          <g pointerEvents="none">
            <ellipse
              cx={headCx}
              cy={headCy - 2}
              rx="57"
              ry="54"
              fill={isSketch ? "rgba(165, 232, 247, 0.14)" : "rgba(147, 217, 255, 0.16)"}
              stroke={isSketch ? "#231F2B" : "rgba(186, 230, 253, 0.62)"}
              strokeWidth={isSketch ? 2.4 : 2.6}
            />
            <path
              d="M89 114 Q100 88 128 86"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={isPixel ? 4 : 5.2}
              strokeLinecap="round"
              opacity={isSketch ? 0.55 : 0.72}
            />
            <circle cx="84" cy="126" r="2.6" fill="#FFFFFF" opacity="0.62" />
            <path
              d="M150 176 Q172 167 179 146"
              fill="none"
              stroke={p.tieOrTrim}
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.46"
            />
          </g>
        </g>
      );
    }

    if (!isNoir) return humanHair;

    const hatTilt = hostKey === "leo" ? -7 : hostKey === "maya" ? 6 : -4;
    return (
      <g>
        {humanHair}
        <g transform={`rotate(${hatTilt} 130 88)`} filter={surfaceMd}>
          {isRiso && <ellipse cx="132.4" cy="92" rx="66" ry="13" fill={p.risoPlateA} opacity="0.7" />}
          <path d="M88 92 L98 52 Q130 44 162 52 L172 92 Z" fill="#16161C" stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          <path d="M90 83 Q130 91 170 83 L172 92 Q130 100 88 92 Z" fill={hostKey === "maya" ? "#A1A1AA" : "#3F3F48"} />
          <ellipse cx="130" cy="94" rx="66" ry="13" fill="#202028" stroke={shapeStroke} strokeWidth={shapeStrokeW} />
          <polygon points="156,85 169,72 165,87" fill={p.accentPin} />
        </g>
      </g>
    );
  };

  const renderMinimalistEyes = () => {
    const leftX = (isRobot ? 113 : 110) + eyeShiftX * (isRobot ? 0.72 : 1);
    const rightX = (isRobot ? 147 : 150) + eyeShiftX * (isRobot ? 0.72 : 1);
    const eyeY = (isRobot ? 131 : 135) + eyeShiftY;

    if (isRobot) {
      return (
        <g>
          {/* Twin cute glowing cheek LED pips */}
          <circle cx="99" cy="144" r="2.8" fill={p.cheek} opacity="0.7" />
          <circle cx="161" cy="144" r="2.8" fill={p.cheek} opacity="0.7" />
          {isBigLaugh ? (
            <>
              <path d={`M${leftX - 8} ${eyeY + 3} Q${leftX} ${eyeY - 7} ${leftX + 8} ${eyeY + 3}`} fill="none" stroke={p.eyeColor} strokeWidth="4" strokeLinecap="round" />
              <path d={`M${rightX - 8} ${eyeY + 3} Q${rightX} ${eyeY - 7} ${rightX + 8} ${eyeY + 3}`} fill="none" stroke={p.eyeColor} strokeWidth="4" strokeLinecap="round" />
            </>
          ) : blinking ? (
            <>
              <rect x={leftX - 8} y={eyeY - 1.5} width="16" height="3.2" rx="1.6" fill={p.eyeColor} />
              <rect x={rightX - 8} y={eyeY - 1.5} width="16" height="3.2" rx="1.6" fill={p.eyeColor} />
            </>
          ) : (
            <>
              <rect x={leftX - 6.5} y={eyeY - 9} width="13" height="17" rx={isPixel ? 0 : 6.5} fill={p.eyeColor} />
              <rect x={rightX - 6.5} y={eyeY - 9} width="13" height="17" rx={isPixel ? 0 : 6.5} fill={p.eyeColor} />
              {!isPixel && (
                <>
                  <circle cx={leftX - 2} cy={eyeY - 3.5} r="2.3" fill="#FFFFFF" opacity="0.9" />
                  <circle cx={rightX - 2} cy={eyeY - 3.5} r="2.3" fill="#FFFFFF" opacity="0.9" />
                </>
              )}
            </>
          )}
        </g>
      );
    }

    const browRaise =
      tone === "serious"
        ? speech.eyebrowState === "raised"
          ? -2.2
          : speech.eyebrowState === "thoughtful"
            ? 1.4
            : 0.4
        : speech.eyebrowState === "raised"
          ? -4.5
          : speech.eyebrowState === "happy"
            ? -3.8
            : speech.eyebrowState === "thoughtful"
              ? -1.5
              : 0;
    const browColor = isDog ? p.muzzle : isBunny ? p.skinShadow : p.hair;
    const isSerious = tone === "serious";
    const isPlayful = tone === "playful";

    return (
      <g filter={surfaceSm} data-kuromate-tone={tone}>
        <g
          transform={smoothMotion ? undefined : `translate(0, ${browRaise})`}
          style={
            smoothMotion
              ? {
                  transform: `translateY(${browRaise}px)`,
                  transition: smoothSvgTransition,
                }
              : undefined
          }
        >
          {isDog ? (
            <>
              <ellipse cx={leftX - 1} cy={119} rx="6.5" ry="3.6" fill={p.muzzle} />
              <ellipse cx={rightX + 1} cy={119} rx="6.5" ry="3.6" fill={p.muzzle} />
            </>
          ) : (
            <>
              <path
                d={
                  isSerious
                    ? `M${leftX - 10} 118 L${leftX + 9} 122`
                    : speech.eyebrowState === "thoughtful"
                      ? `M${leftX - 10} 119 Q${leftX} 115 ${leftX + 9} 121`
                      : `M${leftX - 10} 120 Q${leftX} 115 ${leftX + 9} 119`
                }
                fill="none"
                stroke={browColor}
                strokeWidth={hostKey === "leo" ? 4.4 : 3.6}
                strokeLinecap="round"
              />
              <path
                d={
                  isSerious
                    ? `M${rightX - 9} 122 L${rightX + 10} 118`
                    : speech.eyebrowState === "thoughtful"
                      ? `M${rightX - 9} 117 Q${rightX} 113 ${rightX + 10} 118`
                      : `M${rightX - 9} 119 Q${rightX} 115 ${rightX + 10} 120`
                }
                fill="none"
                stroke={browColor}
                strokeWidth={hostKey === "leo" ? 4.4 : 3.6}
                strokeLinecap="round"
              />
            </>
          )}
        </g>

        {isBigLaugh ? (
          <>
            <path d={`M${leftX - 7.5} ${eyeY + 3} Q${leftX} ${eyeY - 7} ${leftX + 7.5} ${eyeY + 3}`} fill="none" stroke={p.eyeColor} strokeWidth="3.8" strokeLinecap="round" />
            <path d={`M${rightX - 7.5} ${eyeY + 3} Q${rightX} ${eyeY - 7} ${rightX + 7.5} ${eyeY + 3}`} fill="none" stroke={p.eyeColor} strokeWidth="3.8" strokeLinecap="round" />
          </>
        ) : blinking ? (
          <>
            <path d={`M${leftX - 7} ${eyeY + 1} Q${leftX} ${eyeY + 5} ${leftX + 7} ${eyeY + 1}`} fill="none" stroke={p.eyeColor} strokeWidth="3.4" strokeLinecap="round" />
            <path d={`M${rightX - 7} ${eyeY + 1} Q${rightX} ${eyeY + 5} ${rightX + 7} ${eyeY + 1}`} fill="none" stroke={p.eyeColor} strokeWidth="3.4" strokeLinecap="round" />
          </>
        ) : isSerious ? (
          <>
            <rect x={leftX - 4.6} y={eyeY - 5.2} width="9.2" height="11.2" rx="4.2" fill={p.eyeColor} />
            <rect x={rightX - 4.6} y={eyeY - 5.2} width="9.2" height="11.2" rx="4.2" fill={p.eyeColor} />
            <line x1={leftX - 6} y1={eyeY - 5.2} x2={leftX + 6} y2={eyeY - 4.2} stroke={p.eyeColor} strokeWidth="2.1" strokeLinecap="round" />
            <line x1={rightX - 6} y1={eyeY - 4.2} x2={rightX + 6} y2={eyeY - 5.2} stroke={p.eyeColor} strokeWidth="2.1" strokeLinecap="round" />
          </>
        ) : isPlayful ? (
          <>
            <rect x={leftX - 4.8} y={eyeY - 7.8} width="9.6" height="15.6" rx="4.8" fill={p.eyeColor} />
            <rect x={rightX - 4.8} y={eyeY - 7.8} width="9.6" height="15.6" rx="4.8" fill={p.eyeColor} />
            <circle cx={leftX - 1.6} cy={eyeY - 3.6} r="2.0" fill="#FFFFFF" opacity="0.94" />
            <circle cx={rightX - 1.6} cy={eyeY - 3.6} r="2.0" fill="#FFFFFF" opacity="0.94" />
          </>
        ) : (
          <>
            <rect x={leftX - 4.4} y={eyeY - 7} width="8.8" height="14" rx="4.4" fill={p.eyeColor} />
            <rect x={rightX - 4.4} y={eyeY - 7} width="8.8" height="14" rx="4.4" fill={p.eyeColor} />
          </>
        )}
      </g>
    );
  };

  const renderScholarEyewear = () => {
    if (effectiveCast !== "scholar") return null;
    return (
      <g filter={surfaceSm}>
        {hostKey === "maya" && (
          <g>
            <circle cx="110" cy="135" r="14.5" fill="rgba(255,252,244,0.22)" stroke="#6B3C22" strokeWidth="3" />
            <circle cx="150" cy="135" r="14.5" fill="rgba(255,252,244,0.22)" stroke="#6B3C22" strokeWidth="3" />
            <path d="M124.5 134 Q130 130 135.5 134" fill="none" stroke="#6B3C22" strokeWidth="2.8" />
          </g>
        )}
        {hostKey === "leo" && (
          <g>
            <rect x="95" y="124" width="30" height="20" rx="5" fill="rgba(255,252,244,0.18)" stroke="#64748B" strokeWidth="1.5" />
            <rect x="135" y="124" width="30" height="20" rx="5" fill="rgba(255,252,244,0.18)" stroke="#64748B" strokeWidth="1.5" />
            <path d="M94 126 Q110 121 125 125 L135 125 Q150 121 166 126" fill="none" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
        {(hostKey === "sam" || hostKey === "guest") && (
          <g fill="rgba(255,252,244,0.18)" stroke="#D4A359" strokeWidth="2.2">
            <rect x="96" y="125" width="28" height="19" rx="7" />
            <rect x="136" y="125" width="28" height="19" rx="7" />
            <line x1="124" y1="133" x2="136" y2="133" />
          </g>
        )}
      </g>
    );
  };

  const renderFacialMarkings = () => {
    if (isRobot) return null;
    if (isCat) {
      return (
        <g>
          <path d="M124 148 Q130 146 136 148 L130 155 Z" fill="#F47E96" />
          <g stroke={isRiso ? RISO_PALETTE.paperLight : "#FDE6C9"} strokeWidth="2.6" strokeLinecap="round" opacity="0.92">
            <line x1="94" y1="150" x2="66" y2="146" />
            <line x1="93" y1="157" x2="64" y2="157" />
            <line x1="95" y1="164" x2="70" y2="168" />
            <line x1="166" y1="150" x2="194" y2="146" />
            <line x1="167" y1="157" x2="196" y2="157" />
            <line x1="165" y1="164" x2="190" y2="168" />
          </g>
        </g>
      );
    }
    if (isDog) {
      return (
        <g>
          <ellipse cx="130" cy="154" rx="22" ry="18" fill={p.muzzle} />
          <rect x="119" y="141" width="22" height="14" rx="7" fill={p.eyeColor} />
          <ellipse cx="126" cy="145" rx="4" ry="2" fill="#FFFFFF" opacity="0.35" />
        </g>
      );
    }
    if (isBunny) {
      return (
        <g>
          {/* Soft cream bunny cheek tufts */}
          <ellipse cx="118" cy="157" rx="13" ry="10.5" fill={p.muzzle} />
          <ellipse cx="142" cy="157" rx="13" ry="10.5" fill={p.muzzle} />
          <ellipse cx="97" cy="150" rx="8" ry="4.5" fill={p.cheek} opacity="0.48" />
          <ellipse cx="163" cy="150" rx="8" ry="4.5" fill={p.cheek} opacity="0.48" />
          {/* Cute tiny pink bunny nose */}
          <path d="M125 147 Q130 144.5 135 147 L130 153 Z" fill="#F47E96" />
        </g>
      );
    }
    return (
      <g>
        {!isNoir && (
          <>
            <ellipse cx="98" cy="149" rx="7.5" ry="4" fill={p.cheek} opacity="0.42" />
            <ellipse cx="162" cy="149" rx="7.5" ry="4" fill={p.cheek} opacity="0.42" />
          </>
        )}
        <rect x="127.5" y="138" width="5" height="11" rx="2.5" fill={p.skinShadow} opacity="0.88" />
      </g>
    );
  };

  const renderVisemeMouth = (viseme: VisemeShape) => {
    const my = isRobot ? 148 : isDog ? 162 : isCat ? 159 : isBunny ? 160 : 162;
    const isDynamicOpen =
      viseme === "open-ah" ||
      viseme === "wide-ee" ||
      viseme === "round-oo" ||
      viseme === "grin-laugh";
    const clampedEnergy = Number.isFinite(speech.energy) ? Math.max(0, Math.min(1, speech.energy)) : 0;
    const mouthScaleY =
      isDynamicOpen && !reducedMotion ? Number((0.88 + clampedEnergy * 0.22).toFixed(3)) : 1;
    const mouthScaleTransform =
      mouthScaleY === 1
        ? undefined
        : `translate(130 ${(my - 1).toFixed(2)}) scale(1 ${mouthScaleY}) translate(-130 ${-(my - 1).toFixed(2)})`;

    if (isRobot) {
      const led = p.eyeColor;
      return (
        <g
          data-kuromate-viseme={viseme}
          data-mouth-scale-y={mouthScaleY}
          transform={mouthScaleTransform}
        >
          {viseme === "rest" && (
            <path d={`M118 ${my} Q130 ${my + 7} 142 ${my}`} fill="none" stroke={led} strokeWidth="3.2" strokeLinecap="round" />
          )}
          {viseme === "closed-m" && <rect x="117" y={my} width="26" height="3.6" rx="1.8" fill={led} />}
          {viseme === "open-ah" && (
            <g>
              <rect x="119" y={my - 2} width="22" height="12" rx="6" fill="none" stroke={led} strokeWidth="3" />
              <rect x="124" y={my + 2} width="12" height="4" rx="2" fill={p.accentPin} />
            </g>
          )}
          {viseme === "wide-ee" && (
            <g fill={led}>
              <rect x="113" y={my - 1} width="7" height="7" rx="2.5" />
              <rect x="123" y={my - 3} width="14" height="10" rx="3.5" />
              <rect x="140" y={my - 1} width="7" height="7" rx="2.5" />
            </g>
          )}
          {viseme === "round-oo" && (
            <circle cx="130" cy={my + 3.5} r="6.5" fill="none" stroke={led} strokeWidth="3.2" />
          )}
          {viseme === "f-v" && (
            <g>
              <rect x="115" y={my - 1} width="30" height="4.2" rx="1.6" fill={led} />
              <rect x="120" y={my + 4.4} width="20" height="2.6" rx="1.3" fill={p.accentPin} opacity="0.88" />
            </g>
          )}
          {viseme === "th-l" && (
            <g>
              <rect x="116" y={my - 2} width="28" height="10" rx="5" fill="none" stroke={led} strokeWidth="2.8" />
              <rect x="123" y={my + 2.2} width="14" height="3.2" rx="1.6" fill={p.accentPin} />
            </g>
          )}
          {viseme === "ch-sh" && (
            <g>
              <rect x="121" y={my - 2} width="18" height="11" rx="3.2" fill="none" stroke={led} strokeWidth="2.8" />
              <rect x="125" y={my + 2.5} width="10" height="2.6" rx="1.2" fill={led} opacity="0.9" />
            </g>
          )}
          {viseme === "grin-laugh" && (
            <path d={`M114 ${my - 1} L146 ${my - 1} Q144 ${my + 13} 130 ${my + 13} Q116 ${my + 13} 114 ${my - 1} Z`} fill={led} />
          )}
        </g>
      );
    }

    const mouthDark = isNoir ? "#18181F" : "#4E1C30";
    const tongueFill = isNoir ? "#71717A" : "#FF6E88";
    const teethFill = "#FFFDF9";
    const lipStroke = isCat || isBunny ? "#D47284" : isDog ? p.skinShadow : p.eyeColor;

    return (
      <g
        filter={surfaceSm}
        data-kuromate-viseme={viseme}
        data-mouth-scale-y={mouthScaleY}
        transform={mouthScaleTransform}
      >
        {viseme === "rest" &&
          (isCat || isBunny ? (
            <path d={`M118 ${my + 1} Q124 ${my + 7} 130 ${my + 1} Q136 ${my + 7} 142 ${my + 1}`} fill="none" stroke={lipStroke} strokeWidth="3.2" strokeLinecap="round" />
          ) : (
            <path
              d={hostKey === "sam" ? `M120 ${my + 1} Q130 ${my + 6} 140 ${my + 1}` : `M118 ${my} Q130 ${my + 9} 142 ${my}`}
              fill="none"
              stroke={lipStroke}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          ))}
        {viseme === "closed-m" && <rect x="118" y={my} width="24" height="4" rx="2" fill={lipStroke} />}
        {viseme === "open-ah" && (
          <g>
            <path d={`M118 ${my - 1} Q130 ${my - 3} 142 ${my - 1} C143 ${my + 13} 137 ${my + 18} 130 ${my + 18} C123 ${my + 18} 117 ${my + 13} 118 ${my - 1} Z`} fill={mouthDark} />
            <path d={`M121 ${my - 0.5} Q130 ${my - 2} 139 ${my - 0.5} L138 ${my + 3.5} Q130 ${my + 4.5} 122 ${my + 3.5} Z`} fill={teethFill} />
            <path d={`M123 ${my + 13} Q130 ${my + 8} 137 ${my + 13} Q130 ${my + 18} 123 ${my + 13} Z`} fill={tongueFill} />
          </g>
        )}
        {viseme === "wide-ee" && (
          <g>
            <path d={`M114 ${my} Q130 ${my - 2} 146 ${my} Q144 ${my + 11.5} 130 ${my + 11.5} Q116 ${my + 11.5} 114 ${my} Z`} fill={mouthDark} />
            <path d={`M117 ${my + 0.5} Q130 ${my - 1} 143 ${my + 0.5} L141 ${my + 5.2} L119 ${my + 5.2} Z`} fill={teethFill} />
            <ellipse cx="130" cy={my + 9.2} rx="6.5" ry="2.2" fill={tongueFill} />
          </g>
        )}
        {viseme === "round-oo" && (
          <g>
            <ellipse cx="130" cy={my + 6} rx="8" ry="9" fill={mouthDark} />
            <ellipse cx="130" cy={my + 11} rx="4.2" ry="2.4" fill={tongueFill} />
          </g>
        )}
        {viseme === "f-v" && (
          <g>
            <path d={`M116 ${my + 1} Q130 ${my + 2.5} 144 ${my + 1} Q142 ${my + 9} 130 ${my + 9.2} Q118 ${my + 9} 116 ${my + 1} Z`} fill={mouthDark} />
            <path d={`M118 ${my + 0.4} Q130 ${my - 0.5} 142 ${my + 0.4} L141 ${my + 4.8} Q130 ${my + 5.6} 119 ${my + 4.8} Z`} fill={teethFill} />
            <path d={`M119 ${my + 6.4} Q130 ${my + 9.8} 141 ${my + 6.4}`} fill="none" stroke={lipStroke} strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {viseme === "th-l" && (
          <g>
            <path d={`M116 ${my} Q130 ${my - 1.5} 144 ${my} Q143 ${my + 10.5} 130 ${my + 10.5} Q117 ${my + 10.5} 116 ${my} Z`} fill={mouthDark} />
            <path d={`M119 ${my + 0.2} Q130 ${my - 0.8} 141 ${my + 0.2} L140 ${my + 3.4} L120 ${my + 3.4} Z`} fill={teethFill} />
            <ellipse cx="130" cy={my + 6.6} rx="6.6" ry="3.2" fill={tongueFill} />
          </g>
        )}
        {viseme === "ch-sh" && (
          <g>
            <rect x="120.5" y={my - 1} width="19" height="12.5" rx="4.5" fill={mouthDark} />
            <rect x="123" y={my + 0.8} width="14" height="3.2" rx="1.2" fill={teethFill} />
            <ellipse cx="130" cy={my + 8.6} rx="4.5" ry="2.2" fill={tongueFill} />
          </g>
        )}
        {viseme === "grin-laugh" && (
          <g>
            <path d={`M112 ${my - 2} Q130 ${my - 4} 148 ${my - 2} C148 ${my + 14} 139 ${my + 21} 130 ${my + 21} C121 ${my + 21} 112 ${my + 14} 112 ${my - 2} Z`} fill={mouthDark} />
            <path d={`M115 ${my - 1} Q130 ${my - 2.5} 145 ${my - 1} L143 ${my + 5} Q130 ${my + 6} 117 ${my + 5} Z`} fill={teethFill} />
            <path d={`M120 ${my + 14} Q130 ${my + 8.5} 140 ${my + 14} Q130 ${my + 21} 120 ${my + 14} Z`} fill={tongueFill} />
          </g>
        )}
      </g>
    );
  };

  const innerContent = (
    <>
      <defs>
        <clipPath id={`head-clip-${clipUid}`}>
          {isRobot ? (
            <rect x="80" y="86" width="100" height="94" rx={isPixel ? 12 : 34} />
          ) : (
            <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} />
          )}
        </clipPath>
        <clipPath id={`torso-clip-${clipUid}`}>
          <path
            d={
              isAstro
                ? "M44 324 C46 244 74 200 108 196 L152 196 C186 200 214 244 216 324 Z"
                : "M46 316 C48 242 74 202 108 198 L152 198 C186 202 212 242 214 316 Z"
            }
          />
        </clipPath>
      </defs>

      <g shapeRendering={isPixel ? "crispEdges" : undefined}>
        <g
          transform={isAstro && !smoothMotion ? astroTransform : undefined}
          style={astroCssStyle}
        >
          {/* Sketchbook: Single Light Translucent Marker Highlighter Sweep Behind Host */}
          {isSketch && (
            <g pointerEvents="none" opacity={isSpeaking ? 0.36 : 0.22}>
              <path d="M42 104 L218 94 L212 138 L36 148 Z" fill={sketchHighlightColor} />
            </g>
          )}

          <g filter={pxOutline}>{renderCatTail()}</g>
          <g filter={pxOutline}>
            {renderOutfit()}
            {/* Lower torso skirt extension prevents any visible gap above desk on peak bob */}
            <g aria-hidden="true" data-kuromate-skirt-anchor="true">
              <rect x="46" y="314" width="168" height="22" fill={p.outfitMain} />
              <rect
                x={isPaper ? 130 : 140}
                y="314"
                width="74"
                height="22"
                fill={p.outfitShadow}
                opacity={isPaper ? "0.3" : isRiso ? "0.34" : isClay ? "0.26" : "0.45"}
              />
            </g>
            {isSketch && (
              <g clipPath={`url(#torso-clip-${clipUid})`} pointerEvents="none">
                <path
                  d="M132 196 L208 202 L214 314 L126 314 Z"
                  fill={`url(#sketch-crosshatch-${resolvedDefsUid})`}
                  opacity="0.72"
                />
              </g>
            )}
          </g>

          {/* Tighter shorter neck deeply anchored behind chin & collar */}
          <g filter={surfaceSm}>
            <rect
              x="116"
              y="172"
              width="28"
              height="36"
              rx="8"
              fill={isRobot ? p.shirt : p.skinShadow}
              stroke={shapeStroke}
              strokeWidth={isSketch ? 2.4 : shapeStrokeW}
            />
            {isRobot && (
              <>
                <rect x="114" y="186" width="32" height="4.5" rx="2" fill={p.outfitShadow} />
                <rect x="114" y="194" width="32" height="4.5" rx="2" fill={p.outfitShadow} />
              </>
            )}
            {isSketch && (
              <rect
                x="116"
                y="172"
                width="28"
                height="36"
                rx="8"
                fill={`url(#sketch-hatch-${resolvedDefsUid})`}
                opacity="0.72"
              />
            )}
            {isRiso && (
              <rect x="116" y="172" width="28" height="36" rx="8" fill={`url(#riso-dots-heavy-${resolvedDefsUid})`} opacity="0.62" />
            )}
          </g>

          {/* Astro ribbed metallic neck-seal collar ring */}
          {isAstro && (
            <g filter={surfaceSm}>
              <rect
                x="92"
                y="188"
                width="76"
                height="16"
                rx={isPixel ? 0 : 8}
                fill={p.shirt}
                stroke={shapeStroke}
                strokeWidth={shapeStrokeW}
              />
              <line x1="98" y1="194" x2="162" y2="194" stroke={p.outfitLight} strokeWidth="2.2" opacity="0.48" />
              <rect x="98" y="191" width="9" height="10" rx="2.5" fill={p.accentPin} />
              <rect x="153" y="191" width="9" height="10" rx="2.5" fill={p.accentPin} />
            </g>
          )}

          <g transform={smoothMotion ? undefined : headTransform} style={headCssStyle}>
            <g filter={pxOutline}>{renderBackCrown()}</g>

            {isRiso && (
              isRobot ? (
                <rect x="82.4" y="84" width="100" height="94" rx="34" fill={p.risoPlateA} opacity="0.72" />
              ) : (
                <ellipse cx={headCx + 2.4} cy={headCy - 2} rx={headRx} ry={headRy} fill={p.risoPlateA} opacity="0.72" />
              )
            )}

            {!isPets && !isRobot && (
              <g filter={surfaceSm}>
                <circle
                  cx={headCx - headRx + 2}
                  cy={headCy + 6}
                  r={isClay ? 12 : 10.5}
                  fill={p.skin}
                  stroke={shapeStroke}
                  strokeWidth={shapeStrokeW}
                />
                <circle cx={headCx - headRx + 3} cy={headCy + 6} r="5.2" fill={p.skinShadow} opacity="0.65" />
                <circle
                  cx={headCx + headRx - 2}
                  cy={headCy + 6}
                  r={isClay ? 12 : 10.5}
                  fill={p.skinShadow}
                  stroke={shapeStroke}
                  strokeWidth={shapeStrokeW}
                />
              </g>
            )}

            <g filter={surfaceMd}>
              {isRobot ? (
                <rect
                  x="80"
                  y="86"
                  width="100"
                  height="94"
                  rx={isPixel ? 12 : 34}
                  fill={p.skin}
                  stroke={shapeStroke}
                  strokeWidth={shapeStrokeW}
                />
              ) : (
                <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} fill={p.skin} stroke={shapeStroke} strokeWidth={shapeStrokeW} />
              )}

              <g clipPath={`url(#head-clip-${clipUid})`}>
                {isCat && (
                  <>
                    <path d="M74 82 L134 82 L124 148 L74 148 Z" fill={p.skinShadow} opacity={isPixel ? "0.95" : "0.55"} />
                    <path d="M78 164 C84 146 104 144 118 144 L122 122 Q130 112 138 122 L142 144 C156 144 176 146 182 164 L184 190 L76 190 Z" fill={p.muzzle} />
                  </>
                )}

                {!isNoir && (
                  <rect
                    x={headCx + 4}
                    y={headCy - headRy - 4}
                    width={headRx + 10}
                    height={headRy * 2 + 8}
                    fill={p.skinShadow}
                    opacity={isPixel ? (isCat ? "0.3" : "0.72") : isCat ? "0.14" : isRiso ? "0.26" : isClay ? "0.22" : "0.34"}
                  />
                )}

                {isEditorial && (
                  <path
                    d={`M${headCx - headRx + 4} ${headCy - 12} A${headRx - 3} ${headRy - 3} 0 0 0 ${headCx - headRx + 14} ${headCy + 32}`}
                    fill="none"
                    stroke={p.rimLight}
                    strokeWidth="3.6"
                    strokeLinecap="round"
                    opacity="0.48"
                  />
                )}

                {isClay && (
                  <>
                    <ellipse cx={headCx - 16} cy={headCy - 18} rx="34" ry="28" fill={`url(#clay-hi-${resolvedDefsUid})`} />
                    <ellipse cx={headCx + 6} cy={headCy + 36} rx="32" ry="14" fill={`url(#clay-bounce-${resolvedDefsUid})`} />
                    <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} fill={`url(#clay-grain-${resolvedDefsUid})`} />
                  </>
                )}

                {isRiso && (
                  <rect x={headCx + 2} y={headCy - headRy - 4} width={headRx + 10} height={headRy * 2 + 8} fill={`url(#riso-dots-${resolvedDefsUid})`} opacity="0.82" />
                )}

                {isSketch && (
                  <rect
                    x={headCx + 2}
                    y={headCy - headRy - 4}
                    width={headRx + 12}
                    height={headRy * 2 + 8}
                    fill={`url(#sketch-crosshatch-${resolvedDefsUid})`}
                    opacity="0.76"
                  />
                )}

                {isPaper && (
                  <>
                    <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} fill={`url(#paper-crinkle-${resolvedDefsUid})`} />
                    <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} fill={`url(#paper-grain-${resolvedDefsUid})`} />
                  </>
                )}
              </g>

              {/* Robot recessed dark glowing visor screen */}
              {isRobot && (
                <g>
                  <rect
                    x="91"
                    y="107"
                    width="78"
                    height="58"
                    rx={isPixel ? 6 : 20}
                    fill={p.muzzle}
                    stroke={isSketch ? shapeStroke : p.hair}
                    strokeWidth={isSketch ? 2.4 : 2.5}
                  />
                  {!isPixel && (
                    <path
                      d="M104 113 Q130 109 156 113"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      opacity="0.22"
                    />
                  )}
                </g>
              )}
            </g>

            {renderMinimalistEyes()}
            {renderFacialMarkings()}
            {renderVisemeMouth(speech.viseme)}

            {isNoir && (
              <g clipPath={`url(#head-clip-${clipUid})`} pointerEvents="none">
                <polygon points={`${headCx + 6},72 204,72 204,202 ${headCx - 22},202`} fill="#09090E" opacity="0.48" />
                {isRiso && (
                  <polygon points={`${headCx + 6},72 204,72 204,202 ${headCx - 22},202`} fill={`url(#riso-dots-heavy-${resolvedDefsUid})`} opacity="0.72" />
                )}
              </g>
            )}

            {renderScholarEyewear()}
            <g filter={pxOutline}>{renderFrontCrown()}</g>
          </g>

          <g filter={pxOutline}>{renderDeskHands()}</g>
        </g>

        {showDeskEdge && (
          <g filter={isClay && !reducedMotion ? `url(#clay-sculpt-sm-${resolvedDefsUid})` : undefined}>
            <rect
              x="10"
              y="309"
              width="240"
              height="11"
              rx={isPixel ? 0 : isClay ? 6 : 4}
              fill={isRiso ? RISO_PALETTE.coral : isNoir ? "#27272E" : "#9E5338"}
              stroke={isPixel ? "#111014" : "none"}
              strokeWidth={isPixel ? 3.5 : 0}
            />
            <rect
              x="10"
              y="309"
              width="240"
              height="3"
              rx={isPixel ? 0 : 1.5}
              fill={isRiso ? RISO_PALETTE.marigold : isNoir ? "#52525E" : "#D47A53"}
              opacity={isPixel ? 1 : 0.8}
            />
          </g>
        )}
      </g>
    </>
  );

  if (embedded) {
    if (embeddedBox) {
      return (
        <svg
          x={embeddedBox.x}
          y={embeddedBox.y}
          width={embeddedBox.width}
          height={embeddedBox.height}
          viewBox="0 0 260 320"
          preserveAspectRatio="xMidYMax meet"
          overflow="visible"
          aria-hidden="true"
        >
          {innerContent}
        </svg>
      );
    }
    return <g>{innerContent}</g>;
  }

  return (
    <span className="relative block h-full w-full" aria-hidden="true">
      {!defsUid ? (
        <StageArtStyleDefsRoot
          uid={resolvedDefsUid}
          artStyle={artStyle}
          isNoir={isNoir}
          reducedMotion={reducedMotion}
        />
      ) : null}
      <svg
        viewBox="0 0 260 320"
        preserveAspectRatio="xMidYMax meet"
        overflow="visible"
        aria-hidden="true"
        data-kuromate-svg={hostKey}
        data-cast-style={effectiveCast}
        data-pet-species={petSpecies ?? undefined}
        data-art-style={artStyle}
        data-kuromate-tone={tone}
        className={className}
      >
        {innerContent}
      </svg>
    </span>
  );
}
