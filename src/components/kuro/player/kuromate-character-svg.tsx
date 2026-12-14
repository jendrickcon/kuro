"use client";

import { useId } from "react";
import type { Host } from "@contracts/episode.schema";
import {
  RISO_PALETTE,
  SKETCHBOOK_PALETTE,
  StageArtStyleDefsRoot,
} from "@/components/kuro/studio/art-style-defs";
import { computeClaymationJitter, quantizeArtStyleTime } from "@/lib/experience/art-style-motion";
import type { LookDirection, SpeechFrameSample, VisemeShape } from "@/lib/experience/speech-visemes";
import {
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

const CAST_STYLE_TREATMENTS: Readonly<Record<StudioCastStyle, CastStyleTreatment>> = Object.freeze({
  classic: {
    id: "classic",
    headAccessory: "signature-hair-and-clip",
    faceAccessory: "cheek-blush",
    collarTreatment: "streetwear-collar",
    earTreatment: "studio-ears",
    outfitTreatment: "canonical-streetwear",
  },
  cat: {
    id: "cat",
    headAccessory: "pointed-ears-and-headphones",
    faceAccessory: "cat-nose-whiskers",
    collarTreatment: "hood-scarf-lapel",
    earTreatment: "inner-pink-cat-ears",
    outfitTreatment: "feline-studio-layers",
  },
  dog: {
    id: "dog",
    headAccessory: "floppy-ears-and-headphones",
    faceAccessory: "muzzle-and-brows",
    collarTreatment: "ribbed-turtleneck",
    earTreatment: "bouncing-floppy-ears",
    outfitTreatment: "knit-turtleneck",
  },
  noir: {
    id: "noir",
    headAccessory: "tilted-fedora-brim",
    faceAccessory: "dramatic-half-shadow",
    collarTreatment: "trench-lapel",
    earTreatment: "clean-ears-under-brim",
    outfitTreatment: "monochrome-detective-suit",
  },
  scholar: {
    id: "scholar",
    headAccessory: "hair-parting",
    faceAccessory: "eyeglasses-per-host",
    collarTreatment: "academy-tie-bow",
    earTreatment: "studio-ears",
    outfitTreatment: "tailored-academy-blazer",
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
  return CAST_STYLE_TREATMENTS[castStyle] ?? CAST_STYLE_TREATMENTS.classic;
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
  const isRiso = artStyle === "risograph";
  const isSketch = artStyle === "sketchbook";
  const noirPin = resolveNoirSignaturePin(hostKey);

  if (isSketch) {
    if (castStyle === "noir") {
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
      skin: castStyle === "cat" || castStyle === "dog" ? "#FAF6EB" : "#F8F2E2",
      skinShadow: "#E4DBC6",
      muzzle: "#FCF9F0",
      cheek: "#EFA499",
      hair: "#231F2B",
      hairHi: markerMain,
      outfitMain: hostKey === "maya" ? "#F6F0E2" : hostKey === "leo" ? "#F1E9D7" : "#F4EEE0",
      outfitShadow: "#D5CCB8",
      outfitLight: "#FCF9F0",
      outfitAccent: markerAccent,
      shirt: "#FCF9F0",
      tieOrTrim: "#231F2B",
      accentPin: markerAccent,
      eyeColor: "#1E1B24",
      rimLight: "#231F2B",
      risoPlateA: markerMain,
      risoPlateB: markerAccent,
    };
  }

  if (isRiso) {
    if (castStyle === "noir") {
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

    if (hostKey === "maya") {
      return {
        skin: castStyle === "cat" ? RISO_PALETTE.cobaltMid : castStyle === "dog" ? RISO_PALETTE.marigold : "#F2C69B",
        skinShadow: castStyle === "cat" ? RISO_PALETTE.cobaltDeep : castStyle === "dog" ? "#DE9B1B" : "#D99F6C",
        muzzle: RISO_PALETTE.paperLight,
        cheek: RISO_PALETTE.coral,
        hair: RISO_PALETTE.indigo,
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
        skin: castStyle === "cat" ? RISO_PALETTE.coral : castStyle === "dog" ? RISO_PALETTE.marigold : "#E8AE7B",
        skinShadow: castStyle === "cat" ? "#D43822" : castStyle === "dog" ? "#D99212" : "#C78754",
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
        skin: castStyle === "cat" ? "#6D4AFF" : "#EDD5BE",
        skinShadow: castStyle === "cat" ? "#4F31C6" : "#C9A88C",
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
      skin: castStyle === "cat" ? RISO_PALETTE.tealMid : castStyle === "dog" ? RISO_PALETTE.marigold : "#F5D2B0",
      skinShadow: castStyle === "cat" ? RISO_PALETTE.tealDeep : castStyle === "dog" ? "#D99A18" : "#DBA87F",
      muzzle: RISO_PALETTE.paperLight,
      cheek: RISO_PALETTE.coral,
      hair: RISO_PALETTE.indigo,
      hairHi: RISO_PALETTE.tealMid,
      outfitMain: RISO_PALETTE.marigold,
      outfitShadow: "#D69516",
      outfitLight: RISO_PALETTE.paperLight,
      outfitAccent: RISO_PALETTE.cobaltMid,
      shirt: RISO_PALETTE.paperLight,
      tieOrTrim: RISO_PALETTE.cobaltMid,
      accentPin: RISO_PALETTE.coral,
      eyeColor: RISO_PALETTE.indigo,
      rimLight: RISO_PALETTE.coral,
      risoPlateA: RISO_PALETTE.cobaltSoft,
      risoPlateB: RISO_PALETTE.coral,
    };
  }

  if (castStyle === "noir") {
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

  if (castStyle === "scholar") {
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

  if (castStyle === "cat") {
    if (hostKey === "maya") {
      return {
        skin: "#5C83CC",
        skinShadow: "#4265AA",
        muzzle: "#FFF7EE",
        cheek: "#FF8DA1",
        hair: "#3A5A98",
        hairHi: "#84A7E6",
        outfitMain: "#2563EB",
        outfitShadow: "#1D4ED8",
        outfitLight: "#60A5FA",
        outfitAccent: "#FB7185",
        shirt: "#FFF7EE",
        tieOrTrim: "#1E40AF",
        accentPin: "#38BDF8",
        eyeColor: "#18152E",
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
        hair: "#D46519",
        hairHi: "#FFA954",
        outfitMain: "#C2522B",
        outfitShadow: "#9A3B1B",
        outfitLight: "#D97706",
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
        skin: "#8B6CD6",
        skinShadow: "#694DB3",
        muzzle: "#FFF8F0",
        cheek: "#F48FB1",
        hair: "#5F42A6",
        hairHi: "#B39DF0",
        outfitMain: "#4C1D95",
        outfitShadow: "#35126B",
        outfitLight: "#7C3AED",
        outfitAccent: "#DDD6FE",
        shirt: "#FFF8F0",
        tieOrTrim: "#6D28D9",
        accentPin: "#C4B5FD",
        eyeColor: "#18152E",
        rimLight: "#DDD6FE",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    return {
      skin: "#3C9E82",
      skinShadow: "#2A7A63",
      muzzle: "#FFF8F0",
      cheek: "#F88DA0",
      hair: "#236954",
      hairHi: "#64C4A8",
      outfitMain: "#3B2848",
      outfitShadow: "#261930",
      outfitLight: "#5E9E82",
      outfitAccent: "#A7F3D0",
      shirt: "#2A2233",
      tieOrTrim: "#5E9E82",
      accentPin: "#FBBF24",
      eyeColor: "#141D26",
      rimLight: "#6EE7B7",
      risoPlateA: "#2B439E",
      risoPlateB: "#FF5238",
    };
  }

  if (castStyle === "dog") {
    if (hostKey === "maya") {
      return {
        skin: "#E8B166",
        skinShadow: "#D2954B",
        muzzle: "#FBE1AF",
        cheek: "#F28787",
        hair: "#C7833B",
        hairHi: "#F2C683",
        outfitMain: "#2D63B8",
        outfitShadow: "#1F478A",
        outfitLight: "#4B86E8",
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
        skin: "#EB9F3E",
        skinShadow: "#D48224",
        muzzle: "#F8CE7E",
        cheek: "#EB7B6A",
        hair: "#CC7C24",
        hairHi: "#F7BA63",
        outfitMain: "#B84D38",
        outfitShadow: "#913726",
        outfitLight: "#D4644C",
        outfitAccent: "#F59E0B",
        shirt: "#FAF4E8",
        tieOrTrim: "#9E3D2A",
        accentPin: "#FBBF24",
        eyeColor: "#1B1628",
        rimLight: "#FCD34D",
        risoPlateA: "#2B439E",
        risoPlateB: "#FF5238",
      };
    }
    if (hostKey === "guest") {
      return {
        skin: "#C6A4D4",
        skinShadow: "#A581B5",
        muzzle: "#F6E9FA",
        cheek: "#EC8BA4",
        hair: "#8B5E9C",
        hairHi: "#DFC4EA",
        outfitMain: "#6D28D9",
        outfitShadow: "#4C1D95",
        outfitLight: "#8B5CF6",
        outfitAccent: "#FDE68A",
        shirt: "#FAF4E8",
        tieOrTrim: "#5B21B6",
        accentPin: "#DDD6FE",
        eyeColor: "#191628",
        rimLight: "#DDD6FE",
        risoPlateA: "#2B439E",
        risoPlateB: "#FFBE3B",
      };
    }
    return {
      skin: "#D99C62",
      skinShadow: "#BD7E46",
      muzzle: "#F7D9B4",
      cheek: "#EA8885",
      hair: "#8D5A36",
      hairHi: "#B5784B",
      outfitMain: "#18785C",
      outfitShadow: "#105742",
      outfitLight: "#2AA07D",
      outfitAccent: "#FBBF24",
      shirt: "#FAF4E8",
      tieOrTrim: "#12634B",
      accentPin: "#6EE7B7",
      eyeColor: "#161B26",
      rimLight: "#6EE7B7",
      risoPlateA: "#2B439E",
      risoPlateB: "#FFBE3B",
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
  const p = resolveKuromatePalette(hostKey, castStyle, artStyle);
  const steppedSec = quantizeArtStyleTime(elapsedSec, artStyle);
  const hostSeed = hostKey === "maya" ? 1 : hostKey === "leo" ? 2 : hostKey === "sam" ? 3 : 4;
  const clayJitter =
    artStyle === "claymation"
      ? computeClaymationJitter(steppedSec, hostSeed, reducedMotion)
      : { dx: 0, dy: 0, rotDeg: 0 };

  const isRiso = artStyle === "risograph";
  const isPaper = artStyle === "paper-cutout";
  const isClay = artStyle === "claymation";
  const isPixel = artStyle === "pixel-art";
  const isSketch = artStyle === "sketchbook";
  const isEditorial = artStyle === "editorial-vector";
  const isNoir = castStyle === "noir";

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
    (castStyle === "cat"
      ? 52
      : castStyle === "dog"
        ? 50
        : hostKey === "leo"
          ? 47
          : hostKey === "maya"
            ? 45
            : hostKey === "guest"
              ? 46
              : 43) + clayPlump;
  const headRy =
    (castStyle === "cat"
      ? 46
      : castStyle === "dog"
        ? 49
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
  const isBigLaugh = speech.viseme === "grin-laugh" && speech.energy > 0.55;

  const bobY = reducedMotion ? 0 : speech.headBobY * 0.9;
  const tiltDeg = reducedMotion ? 0 : speech.headTiltDeg;
  const smoothMotion = !reducedMotion && !isPixel && !isClay;
  const smoothSvgTransition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
  const headTransform = `translate(${clayJitter.dx.toFixed(2)}, ${(bobY + clayJitter.dy).toFixed(2)}) rotate(${(tiltDeg + clayJitter.rotDeg).toFixed(2)} ${headCx} ${headCy + 46})`;
  const headCssStyle = smoothMotion
    ? {
        transform: `translate(${clayJitter.dx.toFixed(2)}px, ${(bobY + clayJitter.dy).toFixed(2)}px) rotate(${(tiltDeg + clayJitter.rotDeg).toFixed(2)}deg)`,
        transformOrigin: `${headCx}px ${headCy + 46}px`,
        transformBox: "view-box" as const,
        transition: smoothSvgTransition,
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
    if (castStyle !== "cat") return null;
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
    const torsoPath = "M46 316 C48 242 74 202 108 198 L152 198 C186 202 212 242 214 316 Z";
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

        {castStyle === "cat" && hostKey === "maya" && (
          <g clipPath={`url(#torso-clip-${clipUid})`}>
            <path d="M44 316 C46 254 62 222 86 210 L96 248 L88 316 Z" fill={p.outfitLight} />
            <path d="M216 316 C214 254 198 222 174 210 L164 248 L172 316 Z" fill={p.outfitLight} />
            <rect x="78" y="252" width="104" height="16" fill={p.outfitLight} opacity="0.55" />
            <path d="M90 278 L170 278 L178 316 L82 316 Z" fill={p.outfitShadow} />
            <rect x="106" y="286" width="22" height="12" rx={isPixel ? 0 : 4} fill={p.outfitAccent} />
            <rect x="132" y="286" width="22" height="12" rx={isPixel ? 0 : 4} fill={p.accentPin} />
            <g filter={surfaceSm}>
              <path
                d="M84 202 Q130 244 176 202 Q186 218 172 234 Q130 258 88 234 Q74 218 84 202 Z"
                fill={p.tieOrTrim}
              />
              <polygon points="104,202 156,202 130,234" fill={p.shirt} />
              <rect x="110" y="232" width={isClay ? 7 : 5.5} height="44" rx={isPixel ? 0 : 3.5} fill={p.outfitAccent} />
              <rect x="144.5" y="232" width={isClay ? 7 : 5.5} height="44" rx={isPixel ? 0 : 3.5} fill={p.outfitAccent} />
              <circle cx="112.8" cy="276" r="4" fill={p.shirt} />
              <circle cx="147.2" cy="276" r="4" fill={p.shirt} />
            </g>
          </g>
        )}

        {castStyle === "cat" && hostKey === "leo" && (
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

        {castStyle === "cat" && (hostKey === "sam" || hostKey === "guest") && (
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

        {castStyle === "dog" && (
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

        {castStyle === "classic" && (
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

        {castStyle === "noir" && (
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

        {castStyle === "scholar" && (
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
    const isPaw = castStyle === "cat" || castStyle === "dog";
    const handFill = isPaw ? p.muzzle : p.skin;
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
              fill={isSketch ? p.outfitMain : castStyle === "classic" && hostKey === "leo" ? p.outfitLight : p.outfitShadow}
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
    if (castStyle === "dog") {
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

    if (hostKey === "maya" && castStyle !== "cat") {
      return (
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
      );
    }
    return null;
  };

  const renderStudioHeadphones = () => {
    if (castStyle !== "cat" && castStyle !== "dog") return null;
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
    if (castStyle === "cat") {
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

    if (castStyle === "dog") {
      return (
        <g>
          <path d="M118 88 Q128 74 136 86 Q144 76 148 90 Q132 94 118 88 Z" fill={p.hair} stroke={isSketch ? shapeStroke : "none"} strokeWidth={isSketch ? 2.6 : 0} />
          {renderStudioHeadphones()}
        </g>
      );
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
            {castStyle !== "noir" && (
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

    if (castStyle !== "noir") return humanHair;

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
    const leftX = 110 + eyeShiftX;
    const rightX = 150 + eyeShiftX;
    const eyeY = 135 + eyeShiftY;

    const browRaise =
      speech.eyebrowState === "raised"
        ? -4.5
        : speech.eyebrowState === "happy"
          ? -3.5
          : speech.eyebrowState === "thoughtful"
            ? -1.5
            : 0;
    const browColor = castStyle === "dog" ? p.muzzle : p.hair;

    return (
      <g filter={surfaceSm}>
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
          {castStyle === "dog" ? (
            <>
              <ellipse cx={leftX - 1} cy={119} rx="6.5" ry="3.6" fill={p.muzzle} />
              <ellipse cx={rightX + 1} cy={119} rx="6.5" ry="3.6" fill={p.muzzle} />
            </>
          ) : (
            <>
              <path
                d={
                  speech.eyebrowState === "thoughtful"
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
                  speech.eyebrowState === "thoughtful"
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
    if (castStyle !== "scholar") return null;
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
    if (castStyle === "cat") {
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
    if (castStyle === "dog") {
      return (
        <g>
          <ellipse cx="130" cy="154" rx="22" ry="18" fill={p.muzzle} />
          <rect x="119" y="141" width="22" height="14" rx="7" fill={p.eyeColor} />
          <ellipse cx="126" cy="145" rx="4" ry="2" fill="#FFFFFF" opacity="0.35" />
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
    const my = castStyle === "dog" ? 162 : castStyle === "cat" ? 159 : 162;
    const mouthDark = isNoir ? "#18181F" : "#4E1C30";
    const tongueFill = isNoir ? "#71717A" : "#FF6E88";
    const teethFill = "#FFFDF9";
    const lipStroke = castStyle === "cat" ? "#D47284" : castStyle === "dog" ? p.skinShadow : p.eyeColor;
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

    return (
      <g
        filter={surfaceSm}
        data-kuromate-viseme={viseme}
        data-mouth-scale-y={mouthScaleY}
        transform={mouthScaleTransform}
      >
        {viseme === "rest" &&
          (castStyle === "cat" ? (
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
          <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} />
        </clipPath>
        <clipPath id={`torso-clip-${clipUid}`}>
          <path d="M46 316 C48 242 74 202 108 198 L152 198 C186 202 212 242 214 316 Z" />
        </clipPath>
      </defs>

      <g shapeRendering={isPixel ? "crispEdges" : undefined}>
        {/* Sketchbook: Single Light Translucent Marker Highlighter Sweep Behind Host */}
        {isSketch && (
          <g pointerEvents="none" opacity={isSpeaking ? 0.36 : 0.22}>
            <path d="M42 104 L218 94 L212 138 L36 148 Z" fill={sketchHighlightColor} />
          </g>
        )}

        <g filter={pxOutline}>{renderCatTail()}</g>
        <g filter={pxOutline}>
          {renderOutfit()}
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

        <g filter={surfaceSm}>
          <rect
            x="116"
            y="160"
            width="28"
            height="52"
            rx="8"
            fill={p.skinShadow}
            stroke={shapeStroke}
            strokeWidth={isSketch ? 2.4 : shapeStrokeW}
          />
          {isSketch && (
            <rect
              x="116"
              y="160"
              width="28"
              height="52"
              rx="8"
              fill={`url(#sketch-hatch-${resolvedDefsUid})`}
              opacity="0.72"
            />
          )}
          {isRiso && (
            <rect x="116" y="160" width="28" height="52" rx="8" fill={`url(#riso-dots-heavy-${resolvedDefsUid})`} opacity="0.62" />
          )}
        </g>

        <g transform={smoothMotion ? undefined : headTransform} style={headCssStyle}>
          <g filter={pxOutline}>{renderBackCrown()}</g>

          {isRiso && (
            <ellipse cx={headCx + 2.4} cy={headCy - 2} rx={headRx} ry={headRy} fill={p.risoPlateA} opacity="0.72" />
          )}

          {castStyle !== "cat" && castStyle !== "dog" && (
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
            <ellipse cx={headCx} cy={headCy} rx={headRx} ry={headRy} fill={p.skin} stroke={shapeStroke} strokeWidth={shapeStrokeW} />

            <g clipPath={`url(#head-clip-${clipUid})`}>
              {castStyle === "cat" && (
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
                  opacity={isPixel ? (castStyle === "cat" ? "0.3" : "0.72") : castStyle === "cat" ? "0.14" : isRiso ? "0.26" : isClay ? "0.22" : "0.34"}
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
        aria-hidden="true"
        data-kuromate-svg={hostKey}
        data-cast-style={castStyle}
        data-art-style={artStyle}
        className={className}
      >
        {innerContent}
      </svg>
    </span>
  );
}
