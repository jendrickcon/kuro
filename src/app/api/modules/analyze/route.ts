import { createSlidingWindowRateLimiter, extractClientIp } from "@/lib/security/rate-limit";
import { DOCX, MAX_BYTES, ModuleError, PDF } from "@/lib/modules/plan";
import { extractPlan } from "@/lib/modules/extract";

export const runtime = "nodejs";
export const maxDuration = 60;
const limiter = createSlidingWindowRateLimiter({ maxRequests: 6, windowMs: 60_000 });
const headers = { "Cache-Control": "no-store" };
const tooLarge = "Use a file of 4 MB or less.";

async function readUpload(request: Request, signal: AbortSignal) {
  const reader = request.body?.getReader();
  if (!reader) throw new ModuleError("Select a file to upload.");
  const stop = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", stop, { once: true });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        stop();
        throw new ModuleError(tooLarge);
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks, size);
  } finally {
    signal.removeEventListener("abort", stop);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const rate = limiter.check(extractClientIp(request));
  if (!rate.allowed) return Response.json({ error: "Too many uploads. Please wait a minute." },
    { status: 429, headers: { ...headers, "Retry-After": String(rate.retryAfterSeconds) } });
  const format = request.headers.get("content-type")?.split(";")[0].trim();
  if (format !== PDF && format !== DOCX) return Response.json({ error: "Choose a PDF or DOCX." }, { status: 415, headers });
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return Response.json({ error: tooLarge }, { status: 413, headers });
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]);
  try {
    const data = await readUpload(request, signal);
    return Response.json(await extractPlan(data, format, signal), { headers });
  } catch (err) {
    if (signal.aborted) return Response.json({ error: "Upload interrupted. Please retry." }, { status: 408, headers });
    const error = err instanceof ModuleError ? err.message : "Cannot read this file. Check for a password or try another copy.";
    return Response.json({ error }, { status: error === tooLarge ? 413 : 400, headers });
  }
}
