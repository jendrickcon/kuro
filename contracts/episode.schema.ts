import { z } from "zod";

const nonEmptyTrimmed = (max: number) => z.string().trim().min(1).max(max);

export const INPUT_MIN_CHARS = 10;
export const INPUT_MAX_CHARS = 2500;

export const HostRoleSchema = z.enum(["explainer", "learner", "skeptic", "storyteller", "specialist", "moderator"]);
export type HostRole = z.infer<typeof HostRoleSchema>;

export const EmotionSchema = z.enum(["neutral", "curious", "explaining", "reacting"]);
export type Emotion = z.infer<typeof EmotionSchema>;

export const ToneSchema = z.enum(["casual", "serious", "playful"]);
export type Tone = z.infer<typeof ToneSchema>;

export const EpisodeLengthSchema = z.enum(["quick", "detailed", "deep"]);
export type EpisodeLength = z.infer<typeof EpisodeLengthSchema>;

export const EpisodeStatusSchema = z.enum(["mock", "generating", "ready", "failed"]);
export type EpisodeStatus = z.infer<typeof EpisodeStatusSchema>;

export const HostSchema = z.object({
  id: nonEmptyTrimmed(32).regex(/^[a-zA-Z0-9_-]+$/),
  name: nonEmptyTrimmed(20),
  role: HostRoleSchema,
  voiceId: nonEmptyTrimmed(64),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  avatarId: nonEmptyTrimmed(32).regex(/^[a-zA-Z0-9_-]+$/),
}).strict();
export type Host = z.infer<typeof HostSchema>;

export const ComparisonSideSchema = z.object({ label: nonEmptyTrimmed(24), value: nonEmptyTrimmed(60) }).strict();

export const ComparisonVisualCueSchema = z.object({
  type: z.literal("comparison"),
  title: nonEmptyTrimmed(48),
  left: ComparisonSideSchema,
  right: ComparisonSideSchema,
}).strict();

export const TimelinePointSchema = z.object({ label: nonEmptyTrimmed(20), description: nonEmptyTrimmed(70) }).strict();

export const TimelineVisualCueSchema = z.object({
  type: z.literal("timeline"),
  title: nonEmptyTrimmed(48),
  points: z.array(TimelinePointSchema).min(2).max(4),
}).strict();

export const ProcessStepSchema = z.object({ label: nonEmptyTrimmed(24), description: nonEmptyTrimmed(70) }).strict();

export const ProcessVisualCueSchema = z.object({
  type: z.literal("process"),
  title: nonEmptyTrimmed(48),
  steps: z.array(ProcessStepSchema).min(3).max(5),
}).strict();

export const FactCardVisualCueSchema = z.object({
  type: z.literal("fact-card"),
  title: nonEmptyTrimmed(40),
  value: nonEmptyTrimmed(24),
  explanation: nonEmptyTrimmed(110),
}).strict();

export const NoVisualCueSchema = z.object({ type: z.literal("none") }).strict();

export const VisualCueSchema = z.discriminatedUnion("type", [
  ComparisonVisualCueSchema,
  TimelineVisualCueSchema,
  ProcessVisualCueSchema,
  FactCardVisualCueSchema,
  NoVisualCueSchema,
]);
export type VisualCue = z.infer<typeof VisualCueSchema>;

export const AudioSegmentMetadataSchema = z.object({
  mimeType: nonEmptyTrimmed(64),
  container: nonEmptyTrimmed(32),
  codec: nonEmptyTrimmed(32).optional(),
  sampleRateHz: z.number().int().positive().optional(),
  bitDepth: z.number().int().positive().optional(),
  channels: z.number().int().min(1).max(2).optional(),
  byteLength: z.number().int().positive().optional(),
}).strict();
export type AudioSegmentMetadata = z.infer<typeof AudioSegmentMetadataSchema>;

export const CombinedAudioMetadataSchema = z.object({
  url: nonEmptyTrimmed(512),
  mimeType: nonEmptyTrimmed(64),
  durationMs: z.number().int().positive(),
  byteLength: z.number().int().positive(),
  stitchMethod: nonEmptyTrimmed(64),
}).strict();
export type CombinedAudioMetadata = z.infer<typeof CombinedAudioMetadataSchema>;

export const DialogueSegmentSchema = z.object({
  id: nonEmptyTrimmed(32).regex(/^[a-zA-Z0-9_-]+$/),
  order: z.number().int().nonnegative(),
  speakerId: nonEmptyTrimmed(32),
  text: nonEmptyTrimmed(320),
  emotion: EmotionSchema,
  visualCue: VisualCueSchema,
  audioUrl: nonEmptyTrimmed(512).optional(),
  durationMs: z.number().int().positive().max(120000).optional(),
  audioFormat: AudioSegmentMetadataSchema.optional(),
}).strict();
export type DialogueSegment = z.infer<typeof DialogueSegmentSchema>;

const isoDateTimeRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

const partFields = { part: z.number().int().min(1).max(3), total: z.number().int().min(1).max(3) };
const validPart = (value: { part: number; total: number }) => value.part <= value.total;
const ModulePartSchema = z.object(partFields).strict().refine(validPart);
const SeriesSchema = z.object({ id: z.string().uuid(), ...partFields }).strict().refine(validPart);

export const EpisodeSchema = z.object({
  series: SeriesSchema.optional(),
  id: nonEmptyTrimmed(64),
  title: nonEmptyTrimmed(80),
  topic: nonEmptyTrimmed(INPUT_MAX_CHARS),
  tone: ToneSchema,
  length: EpisodeLengthSchema,
  status: EpisodeStatusSchema,
  hosts: z.array(HostSchema).min(2).max(3),
  segments: z.array(DialogueSegmentSchema).min(8).max(26),
  combinedAudioUrl: nonEmptyTrimmed(512).optional(),
  combinedAudio: CombinedAudioMetadataSchema.optional(),
  transcriptUrl: nonEmptyTrimmed(512).optional(),
  createdAt: z.string().regex(isoDateTimeRegex, "Must be ISO-8601 datetime"),
}).strict().superRefine((ep, ctx) => {
  const hostIds = new Set<string>();
  ep.hosts.forEach((h, i) => {
    if (hostIds.has(h.id)) ctx.addIssue({ code: "custom", path: ["hosts", i, "id"], message: `Duplicate host id: ${h.id}` });
    hostIds.add(h.id);
  });

  // Existing downloads use 16–20 turns. Generation enforces the new range separately.
  const legacyDeep = ep.length === "deep" && ep.segments.length <= 20;
  const minSegs = ep.length === "quick" ? 8 : ep.length === "detailed" ? 12 : legacyDeep ? 16 : 22;
  const maxSegs = ep.length === "quick" ? 10 : ep.length === "detailed" ? 15 : legacyDeep ? 20 : 26;
  const maxVisuals = ep.length === "deep" ? 4 : 3;
  if (ep.segments.length < minSegs || ep.segments.length > maxSegs) {
    ctx.addIssue({ code: "custom", path: ["segments"], message: `${ep.length} episodes require ${minSegs}-${maxSegs} segments (got ${ep.segments.length})` });
  }

  const segIds = new Set<string>();
  const spokenHostIds = new Set<string>();
  let meaningfulVisuals = 0;

  ep.segments.forEach((seg, i) => {
    if (segIds.has(seg.id)) ctx.addIssue({ code: "custom", path: ["segments", i, "id"], message: `Duplicate segment id: ${seg.id}` });
    segIds.add(seg.id);

    if (seg.order !== i) ctx.addIssue({ code: "custom", path: ["segments", i, "order"], message: `Expected contiguous order ${i}, got ${seg.order}` });

    if (!hostIds.has(seg.speakerId)) {
      ctx.addIssue({ code: "custom", path: ["segments", i, "speakerId"], message: `Unknown speakerId: ${seg.speakerId}` });
    } else {
      spokenHostIds.add(seg.speakerId);
    }

    if (seg.visualCue.type !== "none") {
      meaningfulVisuals += 1;
      if (i > 0 && ep.segments[i - 1].visualCue.type !== "none") {
        ctx.addIssue({ code: "custom", path: ["segments", i, "visualCue"], message: "Consecutive meaningful visual cues are not allowed" });
      }
    }
  });

  if (meaningfulVisuals > maxVisuals) {
    ctx.addIssue({ code: "custom", path: ["segments"], message: `At most ${maxVisuals} meaningful visual cues allowed for ${ep.length} episodes (got ${meaningfulVisuals})` });
  }

  ep.hosts.forEach((h, i) => {
    if (!spokenHostIds.has(h.id)) ctx.addIssue({ code: "custom", path: ["hosts", i, "id"], message: `Host ${h.id} never speaks in segments` });
  });
});
export type Episode = z.infer<typeof EpisodeSchema>;

export const HostNamesInputSchema = z.object({
  maya: z.string().trim().max(20).optional(),
  leo: z.string().trim().max(20).optional(),
  sam: z.string().trim().max(20).optional(),
}).strict();
export type HostNamesInput = z.infer<typeof HostNamesInputSchema>;

const HOST_NAME_PATTERN = /^[\p{L}\p{N} '\u2019-]+$/u;
const DEFAULT_HOST_NAMES = { maya: "Maya", leo: "Leo", sam: "Sam" } as const;

export function resolveActiveHostNames(hostNames: HostNamesInput | undefined, hostCount: 2 | 3) {
  const keys = hostCount === 3 ? (["maya", "leo", "sam"] as const) : (["maya", "leo"] as const);
  const resolved = {
    maya: hostNames?.maya?.trim() || DEFAULT_HOST_NAMES.maya,
    leo: hostNames?.leo?.trim() || DEFAULT_HOST_NAMES.leo,
    sam: hostNames?.sam?.trim() || DEFAULT_HOST_NAMES.sam,
  };
  const names = keys.map((key) => resolved[key]);
  if (names.some((name) => name.length < 1 || name.length > 20 || !HOST_NAME_PATTERN.test(name))) {
    throw new Error("Use 1 to 20 letters, numbers, spaces, hyphens, or apostrophes for each Kuromate name.");
  }
  if (new Set(names.map((name) => name.toLocaleLowerCase("en-US"))).size !== names.length) {
    throw new Error("Each Kuromate needs a distinct spoken name.");
  }
  return resolved;
}

export const CreateEpisodeRequestSchema = z.object({
  input: z.string().trim().min(INPUT_MIN_CHARS).max(INPUT_MAX_CHARS),
  tone: ToneSchema.default("casual"),
  length: EpisodeLengthSchema.default("quick"),
  hostCount: z.union([z.literal(2), z.literal(3)]).default(2),
  hostNames: HostNamesInputSchema.optional(),
  modulePart: ModulePartSchema.optional(),
}).strict().superRefine((request, ctx) => {
  if (request.modulePart && request.modulePart.total > 1 && request.length !== "deep") {
    ctx.addIssue({ code: "custom", path: ["length"], message: "Series parts require Deep Dive." });
  }
  const names = request.hostNames ?? {};
  for (const [key, raw] of Object.entries(names)) {
    const value = raw?.trim();
    if (value && !HOST_NAME_PATTERN.test(value)) {
      ctx.addIssue({ code: "custom", path: ["hostNames", key], message: "Use letters, numbers, spaces, hyphens, or apostrophes." });
    }
  }
  try {
    resolveActiveHostNames(request.hostNames, request.hostCount);
  } catch (error) {
    ctx.addIssue({ code: "custom", path: ["hostNames"], message: error instanceof Error ? error.message : "Invalid Kuromate names." });
  }
});
export const EpisodeRequestSchema = CreateEpisodeRequestSchema;
export type CreateEpisodeRequest = z.infer<typeof CreateEpisodeRequestSchema>;

export const ErrorCodeSchema = z.enum([
  "INVALID_INPUT",
  "SCRIPT_GENERATION_FAILED",
  "SCRIPT_VALIDATION_FAILED",
  "INVALID_OUTPUT",
  "TTS_PARTIAL_FAILURE",
  "TTS_FAILED",
  "RATE_LIMITED",
  "AUDIO_STITCH_FAILED",
  "INTERNAL_ERROR",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const CreateEpisodeErrorSchema = z.object({
  code: ErrorCodeSchema,
  message: nonEmptyTrimmed(240),
  retryable: z.boolean(),
}).strict();
export type CreateEpisodeError = z.infer<typeof CreateEpisodeErrorSchema>;

export const CreateEpisodeSuccessSchema = z.object({ ok: z.literal(true), episode: EpisodeSchema }).strict();
export type CreateEpisodeSuccess = z.infer<typeof CreateEpisodeSuccessSchema>;

export const CreateEpisodeFailureSchema = z.object({
  ok: z.literal(false),
  error: CreateEpisodeErrorSchema,
  partialEpisode: EpisodeSchema.optional(),
}).strict();
export type CreateEpisodeFailure = z.infer<typeof CreateEpisodeFailureSchema>;

export const CreateEpisodeResponseSchema = z.discriminatedUnion("ok", [CreateEpisodeSuccessSchema, CreateEpisodeFailureSchema]);
export type CreateEpisodeResponse = z.infer<typeof CreateEpisodeResponseSchema>;
