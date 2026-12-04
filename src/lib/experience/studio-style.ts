import {
  INPUT_MAX_CHARS,
  INPUT_MIN_CHARS,
  type EpisodeLength,
  type Host,
  type Tone,
} from "@contracts/episode.schema";

export type StudioArtStyle = "editorial-vector" | "risograph" | "paper-cutout";
export type StudioBackdrop =
  | "classic-studio"
  | "classroom"
  | "forest"
  | "noir-lounge"
  | "observatory";
export type StudioCastStyle = "classic" | "cat" | "dog" | "noir" | "scholar";
export type StudioCameraPreview = "wide" | "focus" | "visual";
export type CanonicalKuromateKey = "maya" | "leo" | "sam";
export type KuromateDisplayNames = Partial<Record<CanonicalKuromateKey, string>>;

export interface StudioStyleConfig {
  artStyle: StudioArtStyle;
  backdrop: StudioBackdrop;
  castStyle: StudioCastStyle;
  displayNames: KuromateDisplayNames;
}

export interface StudioOptionMeta<T extends string> {
  value: T;
  label: string;
  hint: string;
}

export const KUROMATE_NAME_MAX_LENGTH = 20;

export const CANONICAL_KUROMATE_DEFAULTS: Readonly<Record<CanonicalKuromateKey, string>> =
  Object.freeze({
    maya: "Maya",
    leo: "Leo",
    sam: "Sam",
  });

export const STUDIO_ART_STYLE_OPTIONS: readonly StudioOptionMeta<StudioArtStyle>[] = Object.freeze([
  {
    value: "editorial-vector",
    label: "Editorial Vector",
    hint: "Crisp geometric studio silhouettes",
  },
  {
    value: "risograph",
    label: "Risograph",
    hint: "Ink-grain texture with print registration",
  },
  {
    value: "paper-cutout",
    label: "Paper Cutout",
    hint: "Layered cardstock planes & soft shadows",
  },
]);

export const STUDIO_BACKDROP_OPTIONS: readonly StudioOptionMeta<StudioBackdrop>[] = Object.freeze([
  {
    value: "classic-studio",
    label: "Classic Studio",
    hint: "Warm broadcast booth & overhead lamp",
  },
  {
    value: "classroom",
    label: "Classroom",
    hint: "Slate chalkboard & study hall warmth",
  },
  {
    value: "forest",
    label: "Forest",
    hint: "Deep canopy light & dusk evergreens",
  },
  {
    value: "noir-lounge",
    label: "Noir Lounge",
    hint: "Venetian shadow stripes & brass glow",
  },
  {
    value: "observatory",
    label: "Observatory",
    hint: "Night dome & quiet celestial starfield",
  },
]);

export const STUDIO_CAST_STYLE_OPTIONS: readonly StudioOptionMeta<StudioCastStyle>[] = Object.freeze([
  {
    value: "classic",
    label: "Classic",
    hint: "Clean rounded desk silhouettes",
  },
  {
    value: "cat",
    label: "Cat",
    hint: "Pointed ears & whiskered studio silhouette",
  },
  {
    value: "dog",
    label: "Dog",
    hint: "Floppy ear tabs & warm collar cuff",
  },
  {
    value: "noir",
    label: "Noir",
    hint: "Brimmed studio hat & collar silhouette",
  },
  {
    value: "scholar",
    label: "Scholar",
    hint: "Round glasses frames & collar lapel",
  },
]);

export const DEFAULT_STUDIO_STYLE_CONFIG: Readonly<StudioStyleConfig> = Object.freeze({
  artStyle: "editorial-vector",
  backdrop: "classic-studio",
  castStyle: "classic",
  displayNames: Object.freeze({}),
});

export function cloneStudioStyleConfig(
  config: StudioStyleConfig = DEFAULT_STUDIO_STYLE_CONFIG,
): StudioStyleConfig {
  return {
    artStyle: config.artStyle,
    backdrop: config.backdrop,
    castStyle: config.castStyle,
    displayNames: { ...config.displayNames },
  };
}

/**
 * Normalizes `voiceId` (`kuromate_maya_v1`, `kuromate_leo_v1`, `kuromate_sam_v1`),
 * host IDs (`host_maya`, `host_leo`, `host_sam`), host names, and fallback indices
 * into the canonical presentation-name key.
 */
export function resolveCanonicalKuromateKey(
  host: (Pick<Host, "id" | "name"> & { voiceId?: string }) | string,
  index = 0,
): CanonicalKuromateKey {
  const rawVoiceId = (typeof host === "string" ? "" : (host.voiceId ?? "")).trim().toLowerCase();
  const rawId = (typeof host === "string" ? host : host.id).trim().toLowerCase();
  const rawName = (typeof host === "string" ? "" : host.name).trim().toLowerCase();

  if (rawVoiceId === "kuromate_maya_v1" || rawVoiceId.includes("maya")) return "maya";
  if (rawVoiceId === "kuromate_leo_v1" || rawVoiceId.includes("leo")) return "leo";
  if (rawVoiceId === "kuromate_sam_v1" || rawVoiceId.includes("sam")) return "sam";

  if (rawId === "maya" || rawId === "host_maya" || rawId.includes("maya")) return "maya";
  if (rawId === "leo" || rawId === "host_leo" || rawId.includes("leo")) return "leo";
  if (rawId === "sam" || rawId === "host_sam" || rawId.includes("sam")) return "sam";

  if (rawName === "maya" || rawName.includes("maya")) return "maya";
  if (rawName === "leo" || rawName.includes("leo")) return "leo";
  if (rawName === "sam" || rawName.includes("sam")) return "sam";

  if (index === 0) return "maya";
  if (index === 1) return "leo";
  return "sam";
}

export function resolveKuromateDisplayName(
  host: Pick<Host, "id" | "name"> & { voiceId?: string },
  displayNames: KuromateDisplayNames | undefined,
  index = 0,
): string {
  const key = resolveCanonicalKuromateKey(host, index);
  const custom = displayNames?.[key]?.trim();
  if (custom && custom.length > 0) return custom;
  const hostName = host.name.trim();
  return hostName || CANONICAL_KUROMATE_DEFAULTS[key];
}

const VALID_DISPLAY_NAME_PATTERN = /^[\p{L}\p{N} '\u2019-]+$/u;

export interface KuromateNamesValidationResult {
  valid: boolean;
  errors: Partial<Record<CanonicalKuromateKey, string>>;
  firstError: string | null;
  resolvedNames: Record<CanonicalKuromateKey, string>;
}

/**
 * Validates optional presentation-only Kuromate names across the active cast (2 or 3 hosts).
 * Empty inputs fall back cleanly to `Maya`, `Leo`, `Sam`. Never truncates input values.
 */
export function validateKuromateDisplayNames(
  displayNames: KuromateDisplayNames | undefined,
  hostCount: 2 | 3,
): KuromateNamesValidationResult {
  const activeKeys: CanonicalKuromateKey[] = hostCount === 3 ? ["maya", "leo", "sam"] : ["maya", "leo"];
  const errors: Partial<Record<CanonicalKuromateKey, string>> = {};
  const resolvedNames: Record<CanonicalKuromateKey, string> = {
    maya: CANONICAL_KUROMATE_DEFAULTS.maya,
    leo: CANONICAL_KUROMATE_DEFAULTS.leo,
    sam: CANONICAL_KUROMATE_DEFAULTS.sam,
  };

  for (const key of activeKeys) {
    const raw = displayNames?.[key] ?? "";
    const trimmed = raw.trim();
    if (!trimmed) {
      resolvedNames[key] = CANONICAL_KUROMATE_DEFAULTS[key];
      continue;
    }
    if (trimmed.length > KUROMATE_NAME_MAX_LENGTH) {
      errors[key] =
        `Keep ${CANONICAL_KUROMATE_DEFAULTS[key]}'s custom name to ${KUROMATE_NAME_MAX_LENGTH} characters or fewer.`;
    } else if (!VALID_DISPLAY_NAME_PATTERN.test(trimmed)) {
      errors[key] = "Use letters, numbers, spaces, hyphens, or apostrophes.";
    }
    resolvedNames[key] = trimmed;
  }

  // Case-insensitive duplicate check across effective active names (including canonical defaults).
  const seenByLower = new Map<string, CanonicalKuromateKey[]>();
  for (const key of activeKeys) {
    const normalized = resolvedNames[key].trim().toLowerCase();
    const list = seenByLower.get(normalized) ?? [];
    list.push(key);
    seenByLower.set(normalized, list);
  }

  for (const [, keysWithSameName] of seenByLower) {
    if (keysWithSameName.length > 1) {
      for (const dupKey of keysWithSameName) {
        if (!errors[dupKey]) {
          errors[dupKey] = "Each Kuromate needs a distinct display name.";
        }
      }
    }
  }

  const firstErrorKey = activeKeys.find((key) => Boolean(errors[key]));
  return {
    valid: !firstErrorKey,
    errors,
    firstError: firstErrorKey ? (errors[firstErrorKey] ?? null) : null,
    resolvedNames,
  };
}

export interface CreateDraftReadinessInput {
  input: string;
  tone: Tone;
  hostCount: 2 | 3;
  length: EpisodeLength;
  displayNames: KuromateDisplayNames;
  fieldError?: string | null;
}

export interface CreateDraftReadinessResult {
  canSubmit: boolean;
  reason: string | null;
  namesValidation: KuromateNamesValidationResult;
}

export function validateCreateDraftReadiness(
  draft: CreateDraftReadinessInput,
): CreateDraftReadinessResult {
  const namesValidation = validateKuromateDisplayNames(draft.displayNames, draft.hostCount);
  const trimmedLen = draft.input.trim().length;

  if (trimmedLen === 0) {
    return {
      canSubmit: false,
      reason: "Add a study topic or question to continue.",
      namesValidation,
    };
  }
  if (trimmedLen < INPUT_MIN_CHARS) {
    return {
      canSubmit: false,
      reason: `Enter at least ${INPUT_MIN_CHARS} characters (${trimmedLen}/${INPUT_MIN_CHARS}).`,
      namesValidation,
    };
  }
  if (trimmedLen > INPUT_MAX_CHARS) {
    return {
      canSubmit: false,
      reason: `Shorten your topic to ${INPUT_MAX_CHARS.toLocaleString()} characters or fewer.`,
      namesValidation,
    };
  }
  if (draft.tone !== "casual" && draft.tone !== "serious" && draft.tone !== "playful") {
    return {
      canSubmit: false,
      reason: "Choose a valid tone.",
      namesValidation,
    };
  }
  if (draft.hostCount !== 2 && draft.hostCount !== 3) {
    return {
      canSubmit: false,
      reason: "Choose 2 or 3 Kuromates.",
      namesValidation,
    };
  }
  if (draft.length !== "quick" && draft.length !== "detailed" && draft.length !== "deep") {
    return {
      canSubmit: false,
      reason: "Choose Quick, Detailed, or Deep Dive length.",
      namesValidation,
    };
  }
  if (!namesValidation.valid) {
    return {
      canSubmit: false,
      reason: namesValidation.firstError ?? "Fix invalid Kuromate display names in Studio.",
      namesValidation,
    };
  }
  if (draft.fieldError) {
    return {
      canSubmit: false,
      reason: draft.fieldError,
      namesValidation,
    };
  }

  return {
    canSubmit: true,
    reason: null,
    namesValidation,
  };
}
