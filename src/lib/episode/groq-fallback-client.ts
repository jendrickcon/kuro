import {
  GeminiProviderError,
  type GeminiTextRequest,
  type GeminiTextTransport,
} from "@/lib/episode/gemini-client";

export const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";

export const PRIMARY_GROQ_FALLBACK_MODEL = "openai/gpt-oss-120b";

/** Server-side allowlist for emergency Groq script failover only. */
export const ALLOWED_GROQ_FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
] as const;

export type AllowedGroqFallbackModel =
  (typeof ALLOWED_GROQ_FALLBACK_MODELS)[number];

export const GROQ_REQUEST_TIMEOUT_MS = 24_000;

export type GroqTextRequest = GeminiTextRequest;
export type GroqTextTransport = GeminiTextTransport;

const GROQ_SAFETY_REJECTION_PATTERN =
  /\b(safety|prohibited_content|content_filter|content_policy|moderation|harm_category)\b/i;
const GROQ_SERVICE_UNAVAILABLE_PATTERN =
  /\b(service_unavailable|overloaded|capacity|temporarily unavailable)\b/i;

export function isAllowedGroqFallbackModel(
  value: string,
): value is AllowedGroqFallbackModel {
  return (ALLOWED_GROQ_FALLBACK_MODELS as readonly string[]).includes(value);
}

export function resolveGroqFallbackModel(
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.GROQ_FALLBACK_MODEL?.trim();
  return configured && configured.length > 0
    ? configured
    : PRIMARY_GROQ_FALLBACK_MODEL;
}

/** Validates optional GROQ_FALLBACK_MODEL against the server allowlist before any network call. */
export function resolveValidatedGroqFallbackModel(
  env: Record<string, string | undefined> = process.env,
  explicitModel?: string,
): AllowedGroqFallbackModel {
  const candidate = explicitModel?.trim() || resolveGroqFallbackModel(env);
  if (!isAllowedGroqFallbackModel(candidate)) {
    throw new GeminiProviderError(
      "unsupported_model",
      "Configured backup AI model is not supported on this server. Edit your notes or try the sample episode.",
      false,
    );
  }
  return candidate;
}

/** Strips optional reasoning `<think>...</think>` tags and markdown JSON fences safely. */
export function stripReasoningAndCodeFences(rawText: string): string {
  const withoutThink = rawText
    .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, "")
    .trim();
  const multiLineFenced = /^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i.exec(
    withoutThink,
  );
  if (multiLineFenced) {
    return multiLineFenced[1].trim();
  }
  const singleLineFenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(
    withoutThink,
  );
  return singleLineFenced ? singleLineFenced[1].trim() : withoutThink;
}

function readErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const rec = error as Record<string, unknown>;
  if (typeof rec.status === "number") return rec.status;
  if (typeof rec.statusCode === "number") return rec.statusCode;
  return undefined;
}

function readErrorName(error: unknown): string {
  if (typeof error !== "object" || error === null) return "";
  const rec = error as Record<string, unknown>;
  return typeof rec.name === "string" ? rec.name : "";
}

function readErrorSignalText(error: unknown): string {
  if (typeof error !== "object" || error === null) return "";
  const rec = error as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof rec.code === "string") parts.push(rec.code);
  if (typeof rec.message === "string") parts.push(rec.message);
  if (typeof rec.body === "string") parts.push(rec.body);
  if (typeof rec.status === "string") parts.push(rec.status);
  if (typeof rec.cause === "object" && rec.cause !== null) {
    const cause = rec.cause as Record<string, unknown>;
    if (typeof cause.code === "string") parts.push(cause.code);
    if (typeof cause.message === "string") parts.push(cause.message);
  }
  return parts.join(" ");
}

/** Classifies Groq HTTP/network errors safely with zero raw payload or API key leaks. */
export function classifyGroqError(error: unknown): GeminiProviderError {
  if (error instanceof GeminiProviderError) {
    return error;
  }

  const name = readErrorName(error);
  const status = readErrorStatus(error);
  const signalText = readErrorSignalText(error);

  if (
    name === "AbortError" ||
    name === "RequestAbortedError" ||
    name === "RequestTimeoutError" ||
    status === 408 ||
    status === 504
  ) {
    return new GeminiProviderError(
      "timeout",
      "The AI script service took too long to generate the conversation. Please try again.",
      true,
    );
  }

  if (status === 429) {
    return new GeminiProviderError(
      "rate_limited",
      "The AI script service is temporarily busy. Please wait a moment and try again.",
      true,
    );
  }

  if (status === 401 || status === 403) {
    return new GeminiProviderError(
      "auth_error",
      "Server AI credentials could not be verified. Edit your topic or try the sample episode.",
      false,
    );
  }

  if (GROQ_SAFETY_REJECTION_PATTERN.test(signalText)) {
    return new GeminiProviderError(
      "safety_blocked",
      "This topic could not be processed due to content safety limits. Edit your input or try the sample episode.",
      false,
    );
  }

  if (status === 503 || GROQ_SERVICE_UNAVAILABLE_PATTERN.test(signalText)) {
    return new GeminiProviderError(
      "service_unavailable",
      "Live script generation is currently experiencing high demand. Please try again or open the sample episode.",
      true,
    );
  }

  if (
    name === "TypeError" ||
    name === "FetchError" ||
    name === "APIConnectionError" ||
    name === "ConnectionError" ||
    (typeof status === "number" && status >= 500) ||
    status === 400 ||
    status === 404
  ) {
    return new GeminiProviderError(
      "unavailable",
      "Live script generation is currently unavailable. Please try again or open the sample episode.",
      true,
    );
  }

  return new GeminiProviderError(
    "internal",
    "Unexpected script generation error. Your input is preserved—please try again.",
    true,
  );
}

interface GroqChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: unknown;
    };
    finish_reason?: unknown;
  }>;
}

/**
 * Creates a zero-dependency server-only emergency script transport using built-in `fetch`
 * against Groq's OpenAI-compatible Chat Completions endpoint.
 */
export function createGroqFallbackTransport(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): GroqTextTransport {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new GeminiProviderError(
      "missing_key",
      "Backup script generation is not configured on this server.",
      false,
    );
  }

  return async (request: GroqTextRequest): Promise<string> => {
    if (!isAllowedGroqFallbackModel(request.model)) {
      throw new GeminiProviderError(
        "unsupported_model",
        "Configured backup AI model is not supported on this server. Edit your notes or try the sample episode.",
        false,
      );
    }

    if (request.signal?.aborted) {
      throw new GeminiProviderError("cancelled", "Request was cancelled.", false);
    }

    const controller = new AbortController();
    let timedOut = false;
    let callerAborted = false;
    const onCallerAbort = () => {
      callerAborted = true;
      controller.abort();
    };
    request.signal?.addEventListener("abort", onCallerAbort, { once: true });
    if (request.signal?.aborted) {
      request.signal.removeEventListener("abort", onCallerAbort);
      throw new GeminiProviderError("cancelled", "Request was cancelled.", false);
    }
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, request.timeoutMs);

    const postCompletion = async (useJsonObjectFallback: boolean): Promise<Response> => {
      const responseFormat = useJsonObjectFallback
        ? { type: "json_object" as const }
        : {
            type: "json_schema" as const,
            json_schema: {
              name: "kuro_episode",
              strict: false,
              schema: request.jsonSchema,
            },
          };

      return fetchImpl(GROQ_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${trimmedKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: request.model,
          temperature: 0.5,
          max_completion_tokens: 8192,
          messages: [
            { role: "system", content: request.systemInstruction },
            { role: "user", content: request.userPrompt },
          ],
          response_format: responseFormat,
        }),
      });
    };

    try {
      let response = await postCompletion(false);

      // If Groq rejects the json_schema response_format with HTTP 400 (non-safety), fall back once to json_object.
      if (response.status === 400) {
        const snippet = (await response.text().catch(() => "")).slice(0, 1024);
        if (GROQ_SAFETY_REJECTION_PATTERN.test(snippet)) {
          throw classifyGroqError({ status: 400, message: snippet });
        }
        if (callerAborted) {
          throw new GeminiProviderError("cancelled", "Request was cancelled.", false);
        }
        if (timedOut) {
          throw new GeminiProviderError(
            "timeout",
            "The AI script service took too long to generate the conversation. Please try again.",
            true,
          );
        }
        response = await postCompletion(true);
      }

      if (!response.ok) {
        const snippet = (await response.text().catch(() => "")).slice(0, 1024);
        throw classifyGroqError({ status: response.status, message: snippet });
      }

      let payload: GroqChatCompletionResponse;
      try {
        payload = (await response.json()) as GroqChatCompletionResponse;
      } catch {
        throw new GeminiProviderError(
          "empty_response",
          "Backup AI returned an unreadable response. Please try again.",
          true,
        );
      }

      const firstChoice = Array.isArray(payload?.choices) ? payload.choices[0] : undefined;
      if (firstChoice?.finish_reason === "content_filter") {
        throw new GeminiProviderError(
          "safety_blocked",
          "This topic could not be processed due to content safety limits. Edit your input or try the sample episode.",
          false,
        );
      }

      const rawContent =
        typeof firstChoice?.message?.content === "string"
          ? firstChoice.message.content.trim()
          : "";
      if (!rawContent) {
        throw new GeminiProviderError(
          "empty_response",
          "Backup AI returned an empty response. Please try again.",
          true,
        );
      }

      return rawContent;
    } catch (error) {
      if (callerAborted) {
        throw new GeminiProviderError("cancelled", "Request was cancelled.", false);
      }
      if (timedOut) {
        throw new GeminiProviderError(
          "timeout",
          "The AI script service took too long to generate the conversation. Please try again.",
          true,
        );
      }
      throw classifyGroqError(error);
    } finally {
      clearTimeout(timer);
      request.signal?.removeEventListener("abort", onCallerAbort);
    }
  };
}
