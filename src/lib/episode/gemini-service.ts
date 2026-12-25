import { randomUUID } from "node:crypto";
import {
  CreateEpisodeResponseSchema,
  EpisodeSchema,
  type CreateEpisodeFailure,
  type CreateEpisodeRequest,
  type CreateEpisodeSuccess,
  type Episode,
} from "@contracts/episode.schema";
import {
  ALLOWED_GEMINI_FALLBACK_MODELS,
  ALLOWED_GEMINI_TEXT_MODELS,
  createGeminiTransport,
  FALLBACK_GEMINI_TEXT_MODEL,
  GEMINI_REQUEST_TIMEOUT_MS,
  GeminiProviderError,
  isCapacityFallbackEligible,
  PRIMARY_GEMINI_TEXT_MODEL,
  type AllowedGeminiFallbackModel,
  type AllowedGeminiTextModel,
  type GeminiTextTransport,
} from "@/lib/episode/gemini-client";
import {
  buildEpisodeSystemInstruction,
  buildEpisodeUserPrompt,
  buildGeminiEpisodeJsonSchema,
  buildRepairPrompt,
  createStudyMaterialBoundary,
  type ValidationIssueSummary,
} from "@/lib/episode/gemini-prompt";
import {
  classifyGroqError,
  createGroqFallbackTransport,
  GROQ_REQUEST_TIMEOUT_MS,
  resolveValidatedGroqFallbackModel,
  stripReasoningAndCodeFences,
  type AllowedGroqFallbackModel,
  type GroqTextTransport,
} from "@/lib/episode/groq-fallback-client";
import { validateEpisodeQuality } from "@/lib/episode/quality-validator";
import { resolveActiveHostNames } from "@contracts/episode.schema";
import { resolveEpisodeVoiceIdentities } from "@/lib/tts/kuromate-identity-ids";

export type GenerationMode = "live" | "mock";

export const MAX_MODEL_CHOICES = 2;
export const MAX_MODEL_SWITCHES = 1;
export const MAX_REPAIR_ATTEMPTS = 1;
export const MAX_PROVIDER_ATTEMPTS = 3;

const HOST_ACCENTS = ["#2563EB", "#D97706", "#059669"] as const;

export interface GenerateEpisodeMeta {
  requestedModel: string;
  resolvedModel: string;
  fallbackUsed: boolean;
  providerAttempts: number;
  repairAttempts: number;
  latencyMs: number;
  provider?: "gemini" | "groq";
  emergencyFallbackUsed?: boolean;
  qualityWarnings?: string[];
}

export interface GenerateEpisodeResult {
  httpStatus: number;
  response: CreateEpisodeSuccess | CreateEpisodeFailure;
  meta: GenerateEpisodeMeta;
}

export interface GenerateGeminiEpisodeOptions {
  apiKey?: string;
  model?: string;
  fallbackModel?: string;
  groqApiKey?: string;
  groqModel?: string;
  env?: Record<string, string | undefined>;
  timeoutMs?: number;
  transport?: GeminiTextTransport;
  groqTransport?: GroqTextTransport;
  signal?: AbortSignal;
  deadlineAtMs?: number;
  now?: () => number;
}

export const EPISODE_ROUTE_BUDGET_MS = 52_000;
export const EPISODE_MIN_ATTEMPT_BUDGET_MS = 4_500;

export interface ValidatedModelPlan {
  requestedModel: AllowedGeminiTextModel;
  fallbackModel: AllowedGeminiFallbackModel | null;
}

/** Uses explicit KURO_GENERATION_MODE=mock when set; defaults safely to live mode. */
export function resolveGenerationMode(
  env: Record<string, string | undefined> = process.env,
): GenerationMode {
  return env.KURO_GENERATION_MODE?.trim().toLowerCase() === "mock" ? "mock" : "live";
}

export function isAllowedGeminiTextModel(value: string): value is AllowedGeminiTextModel {
  return (ALLOWED_GEMINI_TEXT_MODELS as readonly string[]).includes(value);
}

export function isAllowedGeminiFallbackModel(value: string): value is AllowedGeminiFallbackModel {
  return (ALLOWED_GEMINI_FALLBACK_MODELS as readonly string[]).includes(value);
}

export function resolveGeminiModel(
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.GEMINI_TEXT_MODEL?.trim();
  return configured && configured.length > 0 ? configured : PRIMARY_GEMINI_TEXT_MODEL;
}

export function resolveGeminiFallbackModel(
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.GEMINI_FALLBACK_MODEL?.trim();
  return configured && configured.length > 0 ? configured : FALLBACK_GEMINI_TEXT_MODEL;
}

/** Enforces server-side model allowlists before any provider request runs. */
export function resolveValidatedModelPlan(
  env: Record<string, string | undefined> = process.env,
  options: Pick<GenerateGeminiEpisodeOptions, "model" | "fallbackModel"> = {},
): ValidatedModelPlan {
  const requestedModel = options.model?.trim() || resolveGeminiModel(env);
  if (!isAllowedGeminiTextModel(requestedModel)) {
    throw new GeminiProviderError(
      "unsupported_model",
      "Configured AI script model is not supported on this server. Edit your notes or try the sample episode.",
      false,
    );
  }

  const configuredFallback = options.fallbackModel?.trim() || resolveGeminiFallbackModel(env);
  if (!isAllowedGeminiFallbackModel(configuredFallback)) {
    throw new GeminiProviderError(
      "unsupported_model",
      "Configured fallback AI model is not supported on this server. Edit your notes or try the sample episode.",
      false,
    );
  }

  return {
    requestedModel,
    fallbackModel: configuredFallback === requestedModel ? null : configuredFallback,
  };
}

function parseJsonObjectSafe(rawText: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(stripReasoningAndCodeFences(rawText)) };
  } catch {
    return { ok: false };
  }
}

function normalizeVisualCue(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return raw;
  }

  const cue = raw as Record<string, unknown>;
  switch (cue.type) {
    case "none":
      return { type: "none" };
    case "comparison":
      return { type: "comparison", title: cue.title, left: cue.left, right: cue.right };
    case "timeline":
      return { type: "timeline", title: cue.title, points: cue.points };
    case "process":
      return { type: "process", title: cue.title, steps: cue.steps };
    case "fact-card":
      return {
        type: "fact-card",
        title: cue.title,
        value: cue.value,
        explanation: cue.explanation,
      };
    default:
      return raw;
  }
}

/** Merges Gemini draft fields with server-controlled metadata and host palette tokens. */
export function assembleEpisodeCandidate(
  rawDraft: unknown,
  request: CreateEpisodeRequest,
): Record<string, unknown> | null {
  if (typeof rawDraft !== "object" || rawDraft === null || Array.isArray(rawDraft)) {
    return null;
  }

  const draft = rawDraft as Record<string, unknown>;
  const rawHosts = Array.isArray(draft.hosts) ? draft.hosts : [];

  const CANONICAL_VOICE_IDS = [
    "kuromate_maya_v1",
    "kuromate_leo_v1",
    "kuromate_sam_v1",
  ] as const;

  const canonicalAssigned: ((typeof CANONICAL_VOICE_IDS)[number] | null)[] = rawHosts.map(
    () => null,
  );
  const usedCanonicalVoices = new Set<string>();

  // Pass 1: Explicit canonical match by requested voiceId, id, or name (prevents Maya/Leo swaps).
  rawHosts.forEach((item, idx) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return;
    const hostObj = item as Record<string, unknown>;
    const normalizedId = typeof hostObj.id === "string" ? hostObj.id.trim().toLowerCase() : "";
    const normalizedName = typeof hostObj.name === "string" ? hostObj.name.trim().toLowerCase() : "";
    const normalizedVoiceId =
      typeof hostObj.voiceId === "string" ? hostObj.voiceId.trim().toLowerCase() : "";

    let matched: (typeof CANONICAL_VOICE_IDS)[number] | null = null;
    if (
      normalizedVoiceId === "kuromate_maya_v1" ||
      normalizedId.includes("maya") ||
      normalizedName.includes("maya")
    ) {
      matched = "kuromate_maya_v1";
    } else if (
      normalizedVoiceId === "kuromate_leo_v1" ||
      normalizedId.includes("leo") ||
      normalizedName.includes("leo")
    ) {
      matched = "kuromate_leo_v1";
    } else if (
      normalizedVoiceId === "kuromate_sam_v1" ||
      normalizedId.includes("sam") ||
      normalizedName.includes("sam")
    ) {
      matched = "kuromate_sam_v1";
    }

    if (matched && !usedCanonicalVoices.has(matched)) {
      canonicalAssigned[idx] = matched;
      usedCanonicalVoices.add(matched);
    }
  });

  // Pass 2: Role-based canonical match for hosts without canonical names (explainer->Maya, learner->Leo).
  rawHosts.forEach((item, idx) => {
    if (canonicalAssigned[idx] || typeof item !== "object" || item === null || Array.isArray(item)) {
      return;
    }
    const hostObj = item as Record<string, unknown>;
    const role = typeof hostObj.role === "string" ? hostObj.role.trim().toLowerCase() : "";
    let matched: (typeof CANONICAL_VOICE_IDS)[number] | null = null;
    if (role === "explainer" && !usedCanonicalVoices.has("kuromate_maya_v1")) {
      matched = "kuromate_maya_v1";
    } else if (role === "learner" && !usedCanonicalVoices.has("kuromate_leo_v1")) {
      matched = "kuromate_leo_v1";
    } else if (
      (role === "skeptic" || role === "storyteller" || role === "specialist" || role === "moderator") &&
      !usedCanonicalVoices.has("kuromate_sam_v1")
    ) {
      matched = "kuromate_sam_v1";
    }

    if (matched) {
      canonicalAssigned[idx] = matched;
      usedCanonicalVoices.add(matched);
    }
  });

  // Pass 3: Seat-order canonical fill for standard 2-3 host drafts (zero random guest/whisper voices).
  rawHosts.forEach((item, idx) => {
    if (canonicalAssigned[idx] || typeof item !== "object" || item === null || Array.isArray(item)) {
      return;
    }
    const remaining = CANONICAL_VOICE_IDS.find((voiceId) => !usedCanonicalVoices.has(voiceId));
    if (remaining) {
      canonicalAssigned[idx] = remaining;
      usedCanonicalVoices.add(remaining);
    }
  });

  const overflowInputs = rawHosts
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null && !Array.isArray(item),
    )
    .map((hostObj, idx) => ({
      id: typeof hostObj.id === "string" && hostObj.id.trim() ? hostObj.id.trim() : `host_${idx + 1}`,
      name: typeof hostObj.name === "string" ? hostObj.name : "",
      voiceId: typeof hostObj.voiceId === "string" ? hostObj.voiceId : undefined,
      avatarId: typeof hostObj.avatarId === "string" ? hostObj.avatarId : undefined,
    }));
  const overflowIdentities =
    rawHosts.length > CANONICAL_VOICE_IDS.length
      ? resolveEpisodeVoiceIdentities(overflowInputs)
      : null;

  const resolvedNames = resolveActiveHostNames(request.hostNames, request.hostCount);
  const seatIds = ["host_maya", "host_leo", "host_sam"];
  const seatKeys = ["maya", "leo", "sam"] as const;
  const sourceIdToSeat = new Map<string, string>();
  rawHosts.forEach((item, idx) => {
    if (typeof item === "object" && item !== null && !Array.isArray(item)) {
      const sourceId = (item as Record<string, unknown>).id;
      const identityIndex = Math.max(0, CANONICAL_VOICE_IDS.indexOf(canonicalAssigned[idx] ?? CANONICAL_VOICE_IDS[idx]));
      if (typeof sourceId === "string") sourceIdToSeat.set(sourceId, seatIds[identityIndex]);
    }
  });
  const enrichedHosts = rawHosts.map((item, idx) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return item;
    }
    const hostObj = item as Record<string, unknown>;
    const hostId = seatIds[idx];
    const lockedVoice = canonicalAssigned[idx] ?? CANONICAL_VOICE_IDS[idx] ?? null;
    const stableVoiceId =
      lockedVoice ??
      overflowIdentities?.get(hostId) ??
      `kuromate_guest_0${Math.min(3, idx + 1)}_v1`;
    const identityIndex = Math.max(0, CANONICAL_VOICE_IDS.indexOf(lockedVoice ?? CANONICAL_VOICE_IDS[idx]));
    const role = identityIndex === 0 ? "explainer" : identityIndex === 1 ? "learner" : (typeof hostObj.role === "string" ? hostObj.role : "skeptic");
    const resolvedName = resolvedNames[seatKeys[identityIndex]];
    return {
      id: seatIds[identityIndex],
      name: resolvedName,
      role,
      voiceId: stableVoiceId,
      accentColor: HOST_ACCENTS[identityIndex],
      avatarId: `avatar_${role}_0${identityIndex + 1}`,
    };
  });

  const normalizedSegments = Array.isArray(draft.segments)
    ? draft.segments.map((item) => {
        if (typeof item !== "object" || item === null || Array.isArray(item)) {
          return item;
        }
        const segObj = item as Record<string, unknown>;
        return {
          ...segObj,
          speakerId: sourceIdToSeat.get(String(segObj.speakerId)) ?? segObj.speakerId,
          visualCue: normalizeVisualCue(segObj.visualCue),
        };
      })
    : draft.segments;

  return {
    id: `ep_gen_${randomUUID().replace(/-/g, "").slice(0, 12)}`,
    title: draft.title,
    topic: request.input,
    tone: request.tone,
    length: request.length,
    status: "ready",
    hosts: enrichedHosts,
    segments: normalizedSegments,
    createdAt: new Date().toISOString(),
  };
}

function failureResult(
  httpStatus: number,
  code: CreateEpisodeFailure["error"]["code"],
  message: string,
  retryable: boolean,
  meta: GenerateEpisodeMeta,
): GenerateEpisodeResult {
  const parsed = CreateEpisodeResponseSchema.parse({
    ok: false,
    error: { code, message, retryable },
  }) as CreateEpisodeFailure;
  return { httpStatus, response: parsed, meta };
}

function mapProviderFailure(
  error: GeminiProviderError,
  meta: GenerateEpisodeMeta,
): GenerateEpisodeResult {
  if (error.kind === "rate_limited") {
    return failureResult(429, "RATE_LIMITED", error.message, error.retryable, meta);
  }
  if (error.kind === "timeout") {
    return failureResult(504, "SCRIPT_GENERATION_FAILED", error.message, error.retryable, meta);
  }
  if (error.kind === "missing_key" || error.kind === "unsupported_model") {
    return failureResult(503, "SCRIPT_GENERATION_FAILED", error.message, false, meta);
  }
  if (error.kind === "auth_error" || error.kind === "safety_blocked") {
    return failureResult(502, "SCRIPT_GENERATION_FAILED", error.message, false, meta);
  }
  if (
    error.kind === "service_unavailable" ||
    error.kind === "unavailable" ||
    error.kind === "empty_response"
  ) {
    return failureResult(502, "SCRIPT_GENERATION_FAILED", error.message, error.retryable, meta);
  }
  return failureResult(500, "INTERNAL_ERROR", error.message, error.retryable, meta);
}

function evaluateStructuredEpisodeOutput(
  rawText: string,
  request: CreateEpisodeRequest,
  repairsUsedForProvider: number,
):
  | { ok: true; episode: Episode; qualityWarnings: string[] }
  | { ok: false; issues: ValidationIssueSummary[] } {
  const parsedJson = parseJsonObjectSafe(rawText);
  if (!parsedJson.ok) {
    return {
      ok: false,
      issues: [{ path: "json", message: "Response was not valid JSON." }],
    };
  }

  const candidate = assembleEpisodeCandidate(parsedJson.value, request);
  const checked = EpisodeSchema.safeParse(candidate);
  const quality = checked.success ? validateEpisodeQuality(checked.data, request) : null;
  if (
    checked.success &&
    checked.data.hosts.length === request.hostCount &&
    quality &&
    quality.hardFailures.length === 0 &&
    (quality.issues.length === 0 || repairsUsedForProvider >= MAX_REPAIR_ATTEMPTS)
  ) {
    return {
      ok: true,
      episode: checked.data,
      qualityWarnings: quality.warnings.map((issue) => issue.code),
    };
  }

  if (checked.success) {
    const issues: ValidationIssueSummary[] = [];
    if (checked.data.hosts.length !== request.hostCount) {
      issues.push({
        path: "hosts",
        message: `Expected exactly ${request.hostCount} hosts, got ${checked.data.hosts.length}.`,
      });
    }
    if (quality && quality.issues.length > 0) {
      issues.push(
        ...quality.issues.map((issue) => ({ path: issue.code, message: issue.message })),
      );
    }
    return { ok: false, issues };
  }

  return {
    ok: false,
    issues: checked.error.issues.map((issue) => ({
      path: issue.path.join(".") || "episode",
      message: issue.message,
    })),
  };
}

/**
 * Generates and Zod-validates one structured multi-Kuromate script via Gemini with
 * allowlisted model selection, bounded capacity fallback (max 1 switch), max 1 schema repair,
 * and optional zero-dependency Groq emergency failover strictly when both Gemini models hit
 * transient capacity errors (503 / 429 / timeout).
 */
export async function generateGeminiEpisode(
  request: CreateEpisodeRequest,
  options: GenerateGeminiEpisodeOptions = {},
): Promise<GenerateEpisodeResult> {
  const startedAt = Date.now();
  const env = options.env ?? process.env;
  const rawRequestedModel = options.model?.trim() || resolveGeminiModel(env);
  const timeoutMs = options.timeoutMs ?? GEMINI_REQUEST_TIMEOUT_MS;

  let plan: ValidatedModelPlan;
  let groqFallbackModel: AllowedGroqFallbackModel;
  try {
    plan = resolveValidatedModelPlan(env, options);
    groqFallbackModel = resolveValidatedGroqFallbackModel(env, options.groqModel);
  } catch (err) {
    const providerErr =
      err instanceof GeminiProviderError
        ? err
        : new GeminiProviderError("unsupported_model", "Unsupported AI model configuration.", false);
    return mapProviderFailure(providerErr, {
      requestedModel: rawRequestedModel,
      resolvedModel: rawRequestedModel,
      fallbackUsed: false,
      providerAttempts: 0,
      repairAttempts: 0,
      latencyMs: Date.now() - startedAt,
      provider: "gemini",
      emergencyFallbackUsed: false,
    });
  }

  const apiKey = options.apiKey !== undefined ? options.apiKey.trim() : (env.GEMINI_API_KEY?.trim() ?? "");

  if (!apiKey && !options.transport) {
    return failureResult(
      503,
      "SCRIPT_GENERATION_FAILED",
      "Live Gemini script generation is not configured on this server. Edit your notes or try the sample episode.",
      false,
      {
        requestedModel: plan.requestedModel,
        resolvedModel: plan.requestedModel,
        fallbackUsed: false,
        providerAttempts: 0,
        repairAttempts: 0,
        latencyMs: Date.now() - startedAt,
        provider: "gemini",
        emergencyFallbackUsed: false,
      },
    );
  }

  let transport: GeminiTextTransport;
  try {
    transport = options.transport ?? createGeminiTransport(apiKey);
  } catch (err) {
    const providerErr =
      err instanceof GeminiProviderError
        ? err
        : new GeminiProviderError("internal", "Unable to initialize script generator.", true);
    return mapProviderFailure(providerErr, {
      requestedModel: plan.requestedModel,
      resolvedModel: plan.requestedModel,
      fallbackUsed: false,
      providerAttempts: 0,
      repairAttempts: 0,
      latencyMs: Date.now() - startedAt,
      provider: "gemini",
      emergencyFallbackUsed: false,
    });
  }

  const boundary = createStudyMaterialBoundary();
  const roster = resolveActiveHostNames(request.hostNames, request.hostCount);
  const seats = [
    { id: "host_maya", name: roster.maya, role: "explainer" },
    { id: "host_leo", name: roster.leo, role: "learner" },
    { id: "host_sam", name: roster.sam, allowedRoles: ["skeptic", "storyteller", "specialist", "moderator"] },
  ];
  const systemInstruction = buildEpisodeSystemInstruction(boundary) +
    "\nLocked active roster: " + JSON.stringify(seats.slice(0, request.hostCount));
  const firstAttemptMs = request.length === "deep" ? 28_000 : 24_000;
  const jsonSchema = buildGeminiEpisodeJsonSchema(request);

  let activeModel: string = plan.requestedModel;
  let activeProvider: "gemini" | "groq" = "gemini";
  let fallbackUsed = false;
  let emergencyFallbackUsed = false;
  let providerAttempts = 0;
  let repairAttempts = 0;
  let needsRepair = false;
  let lastRaw = "";
  let lastIssues: ValidationIssueSummary[] = [];
  let qualityWarnings: string[] = [];

  const currentMeta = (): GenerateEpisodeMeta => ({
    requestedModel: plan.requestedModel,
    resolvedModel: activeModel,
    fallbackUsed,
    providerAttempts,
    repairAttempts,
    latencyMs: Date.now() - startedAt,
    provider: activeProvider,
    emergencyFallbackUsed,
    ...(qualityWarnings.length ? { qualityWarnings } : {}),
  });

  const groqApiKey =
    options.groqApiKey !== undefined
      ? options.groqApiKey.trim()
      : (env.GROQ_API_KEY?.trim() ?? "");

  const runGroqEmergencyFallback = async (): Promise<GenerateEpisodeResult | null> => {
    if (!groqApiKey && !options.groqTransport) {
      return null;
    }
    if (options.signal?.aborted) {
      return failureResult(499, "SCRIPT_GENERATION_FAILED", "Episode generation was cancelled.", false, currentMeta());
    }
    const initialRemainingMs =
      options.deadlineAtMs === undefined
        ? Number.POSITIVE_INFINITY
        : options.deadlineAtMs - (options.now?.() ?? Date.now());
    if (initialRemainingMs < EPISODE_MIN_ATTEMPT_BUDGET_MS) {
      return null;
    }

    let groqTransport: GroqTextTransport;
    try {
      groqTransport = options.groqTransport ?? createGroqFallbackTransport(groqApiKey);
    } catch (err) {
      return mapProviderFailure(classifyGroqError(err), currentMeta());
    }

    activeProvider = "groq";
    activeModel = groqFallbackModel;
    fallbackUsed = true;
    emergencyFallbackUsed = true;

    let groqAttempts = 0;
    let groqRepairs = 0;
    let groqNeedsRepair = false;
    let groqLastRaw = "";
    let groqLastIssues: ValidationIssueSummary[] = [];
    const maxGroqAttempts = 1 + MAX_REPAIR_ATTEMPTS;

    while (groqAttempts < maxGroqAttempts) {
      if (options.signal?.aborted) {
        return failureResult(499, "SCRIPT_GENERATION_FAILED", "Episode generation was cancelled.", false, currentMeta());
      }
      const remainingMs =
        options.deadlineAtMs === undefined
          ? Number.POSITIVE_INFINITY
          : options.deadlineAtMs - (options.now?.() ?? Date.now());
      if (remainingMs < EPISODE_MIN_ATTEMPT_BUDGET_MS) {
        return failureResult(504, "SCRIPT_GENERATION_FAILED", "Episode generation timed out. Please try again.", true, currentMeta());
      }

      const perAttemptTimeout = Math.min(GROQ_REQUEST_TIMEOUT_MS, remainingMs, timeoutMs);
      const userPrompt = groqNeedsRepair
        ? buildRepairPrompt(request, groqLastRaw, groqLastIssues, boundary)
        : buildEpisodeUserPrompt(request, boundary);

      groqAttempts += 1;
      providerAttempts += 1;

      try {
        const rawText = await groqTransport({
          model: groqFallbackModel,
          systemInstruction,
          userPrompt,
          jsonSchema,
          timeoutMs: perAttemptTimeout,
          signal: options.signal,
        });

        groqLastRaw = rawText;
        const evaluation = evaluateStructuredEpisodeOutput(rawText, request, groqRepairs);
        if (evaluation.ok) {
          qualityWarnings = evaluation.qualityWarnings;
          const success = CreateEpisodeResponseSchema.parse({
            ok: true,
            episode: evaluation.episode,
          }) as CreateEpisodeSuccess;
          return {
            httpStatus: 200,
            response: success,
            meta: currentMeta(),
          };
        }

        groqLastIssues = evaluation.issues;
        if (groqRepairs < MAX_REPAIR_ATTEMPTS) {
          const afterCallRemaining =
            options.deadlineAtMs === undefined
              ? Number.POSITIVE_INFINITY
              : options.deadlineAtMs - (options.now?.() ?? Date.now());
          if (afterCallRemaining < EPISODE_MIN_ATTEMPT_BUDGET_MS) {
            return failureResult(504, "SCRIPT_GENERATION_FAILED", "Episode generation timed out. Please try again.", true, currentMeta());
          }
          groqRepairs += 1;
          repairAttempts += 1;
          groqNeedsRepair = true;
          continue;
        }

        return failureResult(
          502,
          "INVALID_OUTPUT",
          "Generated script could not pass Kuro episode validation after one repair attempt. Please try again or adjust your input.",
          true,
          currentMeta(),
        );
      } catch (err) {
        const groqErr = classifyGroqError(err);
        if (groqErr.kind === "cancelled" || options.signal?.aborted) {
          return failureResult(499, "SCRIPT_GENERATION_FAILED", "Episode generation was cancelled.", false, currentMeta());
        }
        if (groqErr.kind === "empty_response" && groqRepairs < MAX_REPAIR_ATTEMPTS) {
          groqRepairs += 1;
          repairAttempts += 1;
          groqNeedsRepair = true;
          groqLastRaw = "";
          groqLastIssues = [{ path: "response", message: "Previous response was empty." }];
          continue;
        }
        return mapProviderFailure(groqErr, currentMeta());
      }
    }

    return failureResult(
      502,
      "SCRIPT_GENERATION_FAILED",
      "Generated script exceeded maximum generation attempts. Please try again.",
      true,
      currentMeta(),
    );
  };

  while (providerAttempts < MAX_PROVIDER_ATTEMPTS) {
    if (options.signal?.aborted) return failureResult(499, "SCRIPT_GENERATION_FAILED", "Episode generation was cancelled.", false, currentMeta());
    const remainingMs = options.deadlineAtMs === undefined ? Number.POSITIVE_INFINITY : options.deadlineAtMs - (options.now?.() ?? Date.now());
    if (remainingMs < EPISODE_MIN_ATTEMPT_BUDGET_MS) return failureResult(504, "SCRIPT_GENERATION_FAILED", "Episode generation timed out. Please try again.", true, currentMeta());
    const perAttemptTimeout = Math.min(providerAttempts === 0 ? firstAttemptMs : 20_000, remainingMs, timeoutMs);
    const userPrompt = needsRepair
      ? buildRepairPrompt(request, lastRaw, lastIssues, boundary)
      : buildEpisodeUserPrompt(request, boundary);

    providerAttempts += 1;

    try {
      const rawText = await transport({
        model: activeModel,
        systemInstruction,
        userPrompt,
        jsonSchema,
        timeoutMs: perAttemptTimeout,
        signal: options.signal,
      });

      lastRaw = rawText;
      const evaluation = evaluateStructuredEpisodeOutput(rawText, request, repairAttempts);
      if (evaluation.ok) {
        qualityWarnings = evaluation.qualityWarnings;
        const success = CreateEpisodeResponseSchema.parse({
          ok: true,
          episode: evaluation.episode,
        }) as CreateEpisodeSuccess;
        return {
          httpStatus: 200,
          response: success,
          meta: currentMeta(),
        };
      }

      lastIssues = evaluation.issues;

      if (repairAttempts < MAX_REPAIR_ATTEMPTS && providerAttempts < MAX_PROVIDER_ATTEMPTS) {
        const afterCallRemaining = options.deadlineAtMs === undefined ? Number.POSITIVE_INFINITY : options.deadlineAtMs - (options.now?.() ?? Date.now());
        if (afterCallRemaining < EPISODE_MIN_ATTEMPT_BUDGET_MS) return failureResult(504, "SCRIPT_GENERATION_FAILED", "Episode generation timed out. Please try again.", true, currentMeta());
        repairAttempts += 1;
        needsRepair = true;
        continue;
      }

      return failureResult(
        502,
        "INVALID_OUTPUT",
        "Generated script could not pass Kuro episode validation after one repair attempt. Please try again or adjust your input.",
        true,
        currentMeta(),
      );
    } catch (err) {
      const providerErr =
        err instanceof GeminiProviderError
          ? err
          : new GeminiProviderError(
              "internal",
              "Unexpected script generation failure. Please try again.",
              true,
            );

      if (providerErr.kind === "cancelled" || options.signal?.aborted) return failureResult(499, "SCRIPT_GENERATION_FAILED", "Episode generation was cancelled.", false, currentMeta());

      if (providerErr.kind === "empty_response") {
        if (repairAttempts < MAX_REPAIR_ATTEMPTS && providerAttempts < MAX_PROVIDER_ATTEMPTS) {
          repairAttempts += 1;
          needsRepair = true;
          lastRaw = "";
          lastIssues = [{ path: "response", message: "Previous response was empty." }];
          continue;
        }
        return mapProviderFailure(providerErr, currentMeta());
      }

      if (
        isCapacityFallbackEligible(providerErr.kind) &&
        !fallbackUsed &&
        plan.fallbackModel !== null &&
        providerAttempts < MAX_PROVIDER_ATTEMPTS
      ) {
        fallbackUsed = true;
        activeModel = plan.fallbackModel;
        needsRepair = false;
        lastRaw = "";
        lastIssues = [];
        continue;
      }

      if (
        isCapacityFallbackEligible(providerErr.kind) &&
        (fallbackUsed || plan.fallbackModel === null)
      ) {
        const groqResult = await runGroqEmergencyFallback();
        if (groqResult) {
          return groqResult;
        }
      }

      return mapProviderFailure(providerErr, currentMeta());
    }
  }

  return failureResult(
    502,
    "SCRIPT_GENERATION_FAILED",
    "Generated script exceeded maximum generation attempts. Please try again.",
    true,
    currentMeta(),
  );
}
