import { randomUUID } from "node:crypto";

export const EPISODES_MAX_BODY_BYTES = 24 * 1024;
export const EPISODES_RATE_LIMIT_MAX = 15;
export const EPISODES_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
export const EPISODES_DAILY_LIMIT_MAX_DEFAULT = 3;
export const EPISODES_DAILY_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export function resolveDailyEpisodeLimit(
  env: Readonly<Record<string, string | undefined>> = process.env,
): number {
  const raw = env.KURO_DAILY_EPISODE_LIMIT?.trim();
  if (!raw) return EPISODES_DAILY_LIMIT_MAX_DEFAULT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return EPISODES_DAILY_LIMIT_MAX_DEFAULT;
  }
  return parsed;
}

export const TTS_MAX_BODY_BYTES_CAP = 8 * 1024;
export const TTS_RATE_LIMIT_MAX = 90;
export const TTS_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

const SAFE_IP_PATTERN = /^[a-zA-Z0-9.:_-]{1,64}$/;
const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;
const MAX_TRACKED_KEYS = 2_000;

export interface SlidingWindowRateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  now?: () => number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
}

export interface SlidingWindowRateLimiter {
  check: (key: string) => RateLimitCheckResult;
  reset: () => void;
}

export type BoundedBodyReadResult =
  | {
      ok: true;
      text: string;
      byteLength: number;
    }
  | {
      ok: false;
      reason: "too_large" | "read_error";
    };

/**
 * Extracts a bounded, sanitized client IP identifier for in-memory rate limiting.
 * Never logs raw headers or allows arbitrary unvalidated strings as map keys.
 */
export function extractClientIp(request: Request): string {
  const candidates = [
    request.headers.get("x-vercel-forwarded-for"),
    request.headers.get("x-forwarded-for"),
    request.headers.get("x-real-ip"),
  ];

  for (const headerValue of candidates) {
    if (!headerValue) continue;
    const firstSegment = headerValue.split(",")[0]?.trim();
    if (firstSegment && SAFE_IP_PATTERN.test(firstSegment)) {
      return firstSegment;
    }
  }

  return "local";
}

/**
 * Resolves a safe correlation request ID from `x-request-id` or generates a UUID.
 */
export function resolveRequestId(request: Request, explicitRequestId?: string): string {
  const override = explicitRequestId?.trim();
  if (override && SAFE_REQUEST_ID_PATTERN.test(override)) {
    return override;
  }

  const headerId = request.headers.get("x-request-id")?.trim();
  if (headerId && SAFE_REQUEST_ID_PATTERN.test(headerId)) {
    return headerId;
  }

  return randomUUID();
}

/**
 * Creates an in-memory per-key sliding-window rate limiter with bounded bucket growth.
 */
export function createSlidingWindowRateLimiter(
  options: SlidingWindowRateLimiterOptions,
): SlidingWindowRateLimiter {
  const maxRequests = Math.max(1, Math.floor(options.maxRequests));
  const windowMs = Math.max(1_000, Math.floor(options.windowMs));
  const getNow = options.now ?? (() => Date.now());
  const buckets = new Map<string, number[]>();

  function pruneExpired(nowMs: number) {
    const cutoff = nowMs - windowMs;
    for (const [entryKey, timestamps] of buckets) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        buckets.delete(entryKey);
      } else if (fresh.length !== timestamps.length) {
        buckets.set(entryKey, fresh);
      }
    }
  }

  return {
    check(rawKey: string): RateLimitCheckResult {
      const key = rawKey.trim() || "local";
      const nowMs = getNow();
      const cutoff = nowMs - windowMs;

      if (buckets.size >= MAX_TRACKED_KEYS) {
        pruneExpired(nowMs);
        if (buckets.size >= MAX_TRACKED_KEYS && !buckets.has(key)) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
      }

      const existing = buckets.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        const oldestActive = active[0] ?? nowMs;
        const resetAtMs = oldestActive + windowMs;
        const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
        buckets.set(key, active);
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          retryAfterSeconds,
          resetAtMs,
        };
      }

      active.push(nowMs);
      buckets.set(key, active);
      const resetAtMs = (active[0] ?? nowMs) + windowMs;

      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSeconds: 0,
        resetAtMs,
      };
    },

    reset() {
      buckets.clear();
    },
  };
}

/**
 * Reads a request body as UTF-8 while enforcing a strict maximum byte ceiling before JSON parsing.
 */
export async function readBoundedRequestBody(
  request: Request,
  maxBytes: number,
): Promise<BoundedBodyReadResult> {
  const limit = Math.max(1, Math.floor(maxBytes));
  const rawContentLength = request.headers.get("content-length");
  if (rawContentLength !== null) {
    const declaredLength = Number(rawContentLength);
    if (Number.isFinite(declaredLength) && declaredLength > limit) {
      return { ok: false, reason: "too_large" };
    }
  }

  if (request.body && typeof request.body.getReader === "function") {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;

        totalBytes += value.byteLength;
        if (totalBytes > limit) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, reason: "too_large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, reason: "read_error" };
    }

    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const text = new TextDecoder("utf-8", { fatal: false }).decode(combined);
    return { ok: true, text, byteLength: totalBytes };
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, reason: "read_error" };
  }

  const byteLength = Buffer.byteLength(text, "utf8");
  if (byteLength > limit) {
    return { ok: false, reason: "too_large" };
  }

  return { ok: true, text, byteLength };
}
