import {
  CreateEpisodeRequestSchema,
  CreateEpisodeResponseSchema,
} from "@contracts/episode.schema";
import {
  EPISODE_ROUTE_BUDGET_MS,
  generateGeminiEpisode,
  resolveGenerationMode,
} from "@/lib/episode/gemini-service";
import { createMockEpisode } from "@/lib/episode/mock-service";
import {
  createSlidingWindowRateLimiter,
  EPISODES_DAILY_LIMIT_WINDOW_MS,
  EPISODES_MAX_BODY_BYTES,
  EPISODES_RATE_LIMIT_MAX,
  EPISODES_RATE_LIMIT_WINDOW_MS,
  extractClientIp,
  readBoundedRequestBody,
  resolveDailyEpisodeLimit,
  resolveRequestId,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const episodesRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: EPISODES_RATE_LIMIT_MAX,
  windowMs: EPISODES_RATE_LIMIT_WINDOW_MS,
});

const episodesDailyLimiter = createSlidingWindowRateLimiter({
  maxRequests: resolveDailyEpisodeLimit(),
  windowMs: EPISODES_DAILY_LIMIT_WINDOW_MS,
});

function buildHeaders(
  requestId: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "X-Kuro-Request-Id": requestId,
    ...extra,
  };
}

function errorResponse(
  status: number,
  code: "INVALID_INPUT" | "RATE_LIMITED" | "INTERNAL_ERROR",
  message: string,
  retryable: boolean,
  requestId: string,
  extraHeaders: Record<string, string> = {},
) {
  return Response.json(
    CreateEpisodeResponseSchema.parse({
      ok: false,
      error: {
        code,
        message,
        retryable,
      },
    }),
    {
      status,
      headers: buildHeaders(requestId, extraHeaders),
    },
  );
}

/** Handles episode script generation with per-IP rate limiting, bounded payload reading, and safe logging. */
export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  const clientIp = extractClientIp(request);

  const rate = episodesRateLimiter.check(clientIp);
  if (!rate.allowed) {
    console.warn(
      "[kuro/episodes]",
      JSON.stringify({
        requestId,
        httpStatus: 429,
        code: "RATE_LIMITED",
        retryAfterSeconds: rate.retryAfterSeconds,
      }),
    );
    return errorResponse(
      429,
      "RATE_LIMITED",
      `Too many episode generation requests. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
      true,
      requestId,
      {
        "Retry-After": String(rate.retryAfterSeconds),
        "X-RateLimit-Limit": String(rate.limit),
        "X-RateLimit-Remaining": "0",
      },
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType && !contentType.includes("application/json")) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Request Content-Type must be application/json.",
      false,
      requestId,
    );
  }

  const bodyResult = await readBoundedRequestBody(request, EPISODES_MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    if (bodyResult.reason === "too_large") {
      return errorResponse(
        413,
        "INVALID_INPUT",
        "Request payload exceeds maximum allowed size.",
        false,
        requestId,
      );
    }
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Request body could not be read.",
      false,
      requestId,
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyResult.text);
  } catch {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Request body must be valid JSON.",
      false,
      requestId,
    );
  }

  const parsed = CreateEpisodeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Enter 10 to 2,500 characters and choose a valid tone, length, and host count (2 or 3).",
      false,
      requestId,
    );
  }

  try {
    if (resolveGenerationMode(process.env) === "mock") {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const episode = createMockEpisode(parsed.data);
      console.info(
        "[kuro/episodes]",
        JSON.stringify({
          requestId,
          httpStatus: 200,
          mode: "mock",
          hostCount: episode.hosts.length,
          segmentCount: episode.segments.length,
        }),
      );
      return Response.json(
        CreateEpisodeResponseSchema.parse({
          ok: true,
          episode,
        }),
        {
          status: 200,
          headers: buildHeaders(requestId, {
            "X-Kuro-Fallback-Used": "true",
            "X-RateLimit-Limit": String(rate.limit),
            "X-RateLimit-Remaining": String(rate.remaining),
          }),
        },
      );
    }

    const dailyRate = episodesDailyLimiter.check(clientIp);
    if (!dailyRate.allowed) {
      console.warn(
        "[kuro/episodes]",
        JSON.stringify({
          requestId,
          httpStatus: 429,
          code: "RATE_LIMITED",
          scope: "daily",
          retryAfterSeconds: dailyRate.retryAfterSeconds,
        }),
      );
      return errorResponse(
        429,
        "RATE_LIMITED",
        "Hi there! You've hit today's 3-episode limit for this early Kuro preview. Come back tomorrow to create more!",
        false,
        requestId,
        {
          "Retry-After": String(dailyRate.retryAfterSeconds),
          "X-RateLimit-Limit": String(dailyRate.limit),
          "X-RateLimit-Remaining": "0",
          "X-Kuro-Limit-Scope": "daily",
        },
      );
    }

    const result = await generateGeminiEpisode(parsed.data, {
      signal: request.signal,
      deadlineAtMs: Date.now() + EPISODE_ROUTE_BUDGET_MS,
    });
    console.info(
      "[kuro/episodes]",
      JSON.stringify({
        requestId,
        httpStatus: result.httpStatus,
        provider: result.meta.provider ?? "gemini",
        requestedModel: result.meta.requestedModel,
        resolvedModel: result.meta.resolvedModel,
        fallbackUsed: result.meta.fallbackUsed,
        emergencyFallbackUsed: Boolean(result.meta.emergencyFallbackUsed),
        providerAttempts: result.meta.providerAttempts,
        repairAttempts: result.meta.repairAttempts,
        latencyMs: result.meta.latencyMs,
        ...(result.meta.qualityWarnings?.length
          ? { qualityWarnings: result.meta.qualityWarnings }
          : {}),
      }),
    );

    return Response.json(result.response, {
      status: result.httpStatus,
      headers: buildHeaders(requestId, {
        "X-Kuro-Fallback-Used": result.meta.fallbackUsed ? "true" : "false",
        "X-RateLimit-Limit": String(rate.limit),
        "X-RateLimit-Remaining": String(rate.remaining),
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.name : "UnexpectedError";
    console.error(
      "[kuro/episodes]",
      JSON.stringify({
        requestId,
        httpStatus: 500,
        code: "INTERNAL_ERROR",
        errorType: message,
      }),
    );
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Episode generation encountered an unexpected error. Please retry.",
      true,
      requestId,
    );
  }
}
