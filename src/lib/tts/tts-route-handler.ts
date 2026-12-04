import {
  generateSegmentTts,
  type GenerateSegmentTtsOptions,
} from "@/lib/tts/gemini-tts-service";
import {
  createSlidingWindowRateLimiter,
  extractClientIp,
  readBoundedRequestBody,
  resolveRequestId,
  type SlidingWindowRateLimiter,
  TTS_MAX_BODY_BYTES_CAP,
  TTS_RATE_LIMIT_MAX,
  TTS_RATE_LIMIT_WINDOW_MS,
} from "@/lib/security/rate-limit";
import { sanitizeRetryAfterSeconds } from "@/lib/tts/retry-after";
import {
  GenerateTtsFailureSchema,
  GenerateTtsRequestSchema,
  TTS_MAX_REQUEST_BODY_BYTES,
} from "@/lib/tts/tts-contract";

export interface HandleTtsPostOptions extends GenerateSegmentTtsOptions {
  rateLimiter?: SlidingWindowRateLimiter;
}

const defaultTtsRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: TTS_RATE_LIMIT_MAX,
  windowMs: TTS_RATE_LIMIT_WINDOW_MS,
});

const EFFECTIVE_TTS_MAX_BODY_BYTES = Math.min(
  TTS_MAX_REQUEST_BODY_BYTES,
  TTS_MAX_BODY_BYTES_CAP,
);
export const TTS_ROUTE_BUDGET_MS = 50_000;

function buildBaseFailureHeaders(
  requestId: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "X-Kuro-Request-Id": requestId,
    "X-Kuro-TTS-Fallback-Used": "false",
    "X-Kuro-TTS-Retry-Used": "false",
    "X-Kuro-TTS-Quota-Class": "none",
    "X-Kuro-TTS-Hosted-State": "hosted_unavailable",
    ...extra,
  };
}

function invalidTtsInputResponse(message: string, requestId: string): Response {
  const payload = GenerateTtsFailureSchema.parse({
    ok: false,
    error: {
      code: "INVALID_TTS_INPUT",
      message,
      retryable: false,
      hostedState: "hosted_unavailable",
    },
  });
  return Response.json(payload, {
    status: 400,
    headers: buildBaseFailureHeaders(requestId),
  });
}

function rateLimitedTtsResponse(
  requestId: string,
  limit: number,
  retryAfterSeconds: number,
): Response {
  const payload = GenerateTtsFailureSchema.parse({
    ok: false,
    error: {
      code: "TTS_RATE_LIMITED",
      message: `Too many speech synthesis requests. Please wait ${retryAfterSeconds} seconds and try again.`,
      retryable: true,
      quotaClass: "short_cooldown",
      hostedState: "hosted_unavailable",
    },
  });
  return Response.json(payload, {
    status: 429,
    headers: buildBaseFailureHeaders(requestId, {
      "X-Kuro-TTS-Quota-Class": "short_cooldown",
      "X-Kuro-TTS-Retry-After": String(retryAfterSeconds),
      "Retry-After": String(retryAfterSeconds),
      "X-RateLimit-Limit": String(limit),
      "X-RateLimit-Remaining": "0",
    }),
  });
}

/** Handles single-segment Kuromate TTS synthesis with rate limiting, strict request validation, and safe response metadata. */
export async function handleTtsPost(
  request: Request,
  options: HandleTtsPostOptions = {},
): Promise<Response> {
  const requestId = resolveRequestId(request, options.requestId);
  const clientIp = extractClientIp(request);
  const limiter = options.rateLimiter ?? defaultTtsRateLimiter;

  const rate = limiter.check(clientIp);
  if (!rate.allowed) {
    console.warn(
      "[kuro/tts]",
      JSON.stringify({
        requestId,
        httpStatus: 429,
        code: "TTS_RATE_LIMITED",
        retryAfterSeconds: rate.retryAfterSeconds,
      }),
    );
    return rateLimitedTtsResponse(requestId, rate.limit, rate.retryAfterSeconds);
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return invalidTtsInputResponse("Request Content-Type must be application/json.", requestId);
  }

  const boundedBody = await readBoundedRequestBody(request, EFFECTIVE_TTS_MAX_BODY_BYTES);
  if (!boundedBody.ok) {
    if (boundedBody.reason === "too_large") {
      return invalidTtsInputResponse("Request payload exceeds maximum allowed size.", requestId);
    }
    return invalidTtsInputResponse("Unable to read request body.", requestId);
  }

  let body: unknown;
  try {
    body = JSON.parse(boundedBody.text);
  } catch {
    return invalidTtsInputResponse("Request body must be valid JSON.", requestId);
  }

  const parsed = GenerateTtsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return invalidTtsInputResponse(
      "Provide a valid segmentId, speakerId, approved Kuromate role, and 1 to 320 characters of text.",
      requestId,
    );
  }

  let result: Awaited<ReturnType<typeof generateSegmentTts>>;
  try {
    result = await generateSegmentTts(parsed.data, {
      ...options,
      requestId,
      signal: options.signal ?? request.signal,
      deadlineAtMs: options.deadlineAtMs ?? Date.now() + TTS_ROUTE_BUDGET_MS,
    });
  } catch (error) {
    const errorType = error instanceof Error ? error.name : "UnexpectedError";
    console.error(
      "[kuro/tts]",
      JSON.stringify({
        requestId,
        httpStatus: 500,
        code: "INTERNAL_ERROR",
        errorType,
      }),
    );
    const payload = GenerateTtsFailureSchema.parse({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Speech synthesis encountered an unexpected error. Please retry.",
        retryable: true,
        hostedState: "hosted_unavailable",
      },
    });
    return Response.json(payload, {
      status: 500,
      headers: buildBaseFailureHeaders(requestId),
    });
  }

  // Log only sanitized, non-secret telemetry to server runtime logs.
  console.info(
    "[kuro/tts]",
    JSON.stringify({
      requestId,
      httpStatus: result.httpStatus,
      ...result.meta,
    }),
  );

  const sanitizedRetryAfter = sanitizeRetryAfterSeconds(
    result.ok
      ? result.meta.retryAfterSeconds
      : (result.retryAfterSeconds ?? result.meta.retryAfterSeconds),
  );
  const retryAfterHeaders: Record<string, string> =
    sanitizedRetryAfter !== undefined
      ? { "X-Kuro-TTS-Retry-After": String(sanitizedRetryAfter) }
      : {};

  if (!result.ok) {
    return Response.json(result.response, {
      status: result.httpStatus,
      headers: {
        "Cache-Control": "no-store",
        "X-Kuro-Request-Id": requestId,
        "X-Kuro-TTS-Retry-Used": String(Boolean(result.meta.retryUsed)),
        "X-Kuro-TTS-Fallback-Used": String(result.meta.fallbackUsed),
        "X-Kuro-TTS-Quota-Class": result.meta.quotaClass,
        "X-Kuro-TTS-Hosted-State": result.meta.hostedState,
        "X-Kuro-TTS-Profile": result.meta.profileId,
        "X-Kuro-TTS-Identity": result.meta.identityProfileId,
        "X-Kuro-Provider-Attempts": String(result.meta.providerAttempts),
        ...retryAfterHeaders,
        ...(sanitizedRetryAfter !== undefined
          ? { "Retry-After": String(sanitizedRetryAfter) }
          : {}),
      },
    });
  }

  const headers: Record<string, string> = {
    "Content-Type": result.audio.mimeType,
    "Content-Length": String(result.audio.byteLength),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Kuro-Request-Id": requestId,
    "X-Kuro-Segment-Id": parsed.data.segmentId,
    "X-Kuro-Speaker-Id": parsed.data.speakerId,
    "X-Kuro-Profile-Id": result.profile.profileId,
    "X-Kuro-TTS-Profile": result.profile.profileId,
    "X-Kuro-TTS-Identity": result.profile.identityProfileId,
    "X-Kuro-TTS-Retry-Used": String(Boolean(result.meta.retryUsed)),
    "X-Kuro-TTS-Hosted-State": result.meta.hostedState,
    "X-Kuro-Audio-Bytes": String(result.audio.byteLength),
    "X-Kuro-Audio-Container": result.audio.container,
    "X-Kuro-TTS-Fallback-Used": String(result.meta.fallbackUsed),
    "X-Kuro-TTS-Quota-Class": result.meta.quotaClass,
    "X-Kuro-Provider-Attempts": String(result.meta.providerAttempts),
    ...retryAfterHeaders,
  };
  if (result.audio.durationMs !== undefined) {
    headers["X-Kuro-Audio-Duration-Ms"] = String(result.audio.durationMs);
  }

  return new Response(new Uint8Array(result.audioBytes), {
    status: 200,
    headers,
  });
}
