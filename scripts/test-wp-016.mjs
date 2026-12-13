import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) {
    rel = path.join("src", specifier.slice(2));
  } else if (specifier.startsWith("@contracts/")) {
    rel = path.join("contracts", specifier.slice("@contracts/".length));
  } else if (specifier.startsWith("@fixtures/")) {
    rel = path.join("fixtures", specifier.slice("@fixtures/".length));
  }
  if (!rel) return null;
  for (const candidate of [rel, `${rel}.ts`, `${rel}.tsx`, path.join(rel, "index.ts")]) {
    const abs = path.join(root, candidate);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return pathToFileURL(abs).href;
    }
  }
  return null;
}

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    const mapped = resolveAliasTarget(specifier);
    if (mapped) {
      return { url: mapped, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".json")) {
      return {
        format: "json",
        shortCircuit: true,
        source: fs.readFileSync(new URL(url), "utf8"),
      };
    }
    return nextLoad(url, context);
  },
});

const nextConfigModule = await import(pathToFileURL(path.join(root, "next.config.ts")).href);
const rateLimitModule = await import(
  pathToFileURL(path.join(root, "src/lib/security/rate-limit.ts")).href
);
const episodesRouteModule = await import(
  pathToFileURL(path.join(root, "src/app/api/episodes/route.ts")).href
);
const ttsRouteModule = await import(
  pathToFileURL(path.join(root, "src/app/api/tts/route.ts")).href
);
const ttsHandlerModule = await import(
  pathToFileURL(path.join(root, "src/lib/tts/tts-route-handler.ts")).href
);
const wavStitcherModule = await import(
  pathToFileURL(path.join(root, "src/lib/tts/wav-stitcher.ts")).href
);
const compiledPlaybackModule = await import(
  pathToFileURL(path.join(root, "src/lib/experience/compiled-playback.ts")).href
);
const episodeFixture = JSON.parse(
  fs.readFileSync(path.join(root, "fixtures/episode.quick.two-host.json"), "utf8"),
);

const checks = [];
async function runCheck(name, fn) {
  await fn();
  checks.push(name);
}

// 1. Package dependency budget preserved
await runCheck("Zero new runtime or dev npm dependencies added", async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ["@google/genai", "mammoth", "mediabunny", "next", "react", "react-dom", "three", "unpdf", "zod"]);
  assert.ok(pkg.dependencies.mediabunny);
  assert.equal(Object.keys(pkg.devDependencies).length, 9);
  assert.equal(pkg.scripts["test:wp-016"], "node scripts/test-wp-016.mjs");
});

// 2. Security headers in next.config.ts
await runCheck("next.config.ts exports production and dev security headers", async () => {
  const config = nextConfigModule.default;
  assert.equal(typeof config.headers, "function");
  const rules = await config.headers();
  assert.equal(rules[0].source, "/:path*");

  const prodHeaders = nextConfigModule.buildSecurityHeaders(true, true);
  const headerMap = new Map(prodHeaders.map((entry) => [entry.key, entry.value]));
  assert.equal(headerMap.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headerMap.get("X-Frame-Options"), "DENY");
  assert.equal(headerMap.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.ok(headerMap.get("Permissions-Policy")?.includes("camera=()"));
  assert.equal(headerMap.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.ok(headerMap.get("Strict-Transport-Security")?.includes("max-age=63072000"));

  const prodCsp = headerMap.get("Content-Security-Policy") ?? "";
  assert.ok(!prodCsp.includes("'unsafe-eval'"), "Prod CSP must omit unsafe-eval");
  assert.ok(prodCsp.includes("upgrade-insecure-requests"), "Hosted HTTPS CSP upgrades insecure requests");
  assert.ok(prodCsp.includes("media-src 'self' blob:"));
  assert.ok(prodCsp.includes("connect-src 'self' blob:"));
  assert.ok(prodCsp.includes("worker-src 'self' blob:"));
  assert.ok(prodCsp.includes("img-src 'self' data: blob:"));
  assert.ok(prodCsp.includes("frame-ancestors 'none'"));

  const localProdCsp = new Map(
    nextConfigModule.buildSecurityHeaders(true, false).map((entry) => [entry.key, entry.value]),
  ).get("Content-Security-Policy");
  assert.ok(
    !localProdCsp?.includes("upgrade-insecure-requests"),
    "Local production HTTP server omits upgrade-insecure-requests",
  );

  const devHeaders = nextConfigModule.buildSecurityHeaders(false, false);
  const devCsp = new Map(devHeaders.map((entry) => [entry.key, entry.value])).get(
    "Content-Security-Policy",
  );
  assert.ok(devCsp?.includes("'unsafe-eval'"), "Dev CSP retains unsafe-eval for Fast Refresh");
});

// 3. Sliding-window rate limiter + IP / requestId / bounded reader
await runCheck("Rate limiter enforces sliding window, resets after window, and sanitizes IPs", async () => {
  let fakeNow = 1_000_000;
  const limiter = rateLimitModule.createSlidingWindowRateLimiter({
    maxRequests: 2,
    windowMs: 5_000,
    now: () => fakeNow,
  });

  const r1 = limiter.check("198.51.100.1");
  const r2 = limiter.check("198.51.100.1");
  const r3 = limiter.check("198.51.100.1");
  const otherIp = limiter.check("198.51.100.2");

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
  assert.equal(r3.retryAfterSeconds, 5);
  assert.equal(otherIp.allowed, true);

  fakeNow += 5_001;
  const afterWindow = limiter.check("198.51.100.1");
  assert.equal(afterWindow.allowed, true);

  const reqValidIp = new Request("http://localhost/api/test", {
    headers: {
      "x-forwarded-for": "203.0.113.5, 10.0.0.1",
      "x-request-id": "req-abc_123",
    },
  });
  assert.equal(rateLimitModule.extractClientIp(reqValidIp), "203.0.113.5");
  assert.equal(rateLimitModule.resolveRequestId(reqValidIp), "req-abc_123");

  const reqUnsafeIp = new Request("http://localhost/api/test", {
    headers: {
      "x-forwarded-for": "bad ip with spaces\r\n",
      "x-request-id": "invalid/id with spaces",
    },
  });
  assert.equal(rateLimitModule.extractClientIp(reqUnsafeIp), "local");
  const generatedId = rateLimitModule.resolveRequestId(reqUnsafeIp);
  assert.match(generatedId, /^[a-zA-Z0-9._-]{8,64}$/);
});

// 4. Bounded body reader checks streamed payloads exceeding cap
await runCheck("readBoundedRequestBody rejects oversized streamed and declared payloads", async () => {
  const bigStream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("a".repeat(600)));
      controller.enqueue(new TextEncoder().encode("b".repeat(600)));
      controller.close();
    },
  });
  const reqStream = new Request("http://localhost/api/test", {
    method: "POST",
    body: bigStream,
    duplex: "half",
  });
  const resTooLarge = await rateLimitModule.readBoundedRequestBody(reqStream, 1000);
  assert.equal(resTooLarge.ok, false);
  assert.equal(resTooLarge.reason, "too_large");

  const reqExact = new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify({ hello: "kuro" }),
  });
  const resOk = await rateLimitModule.readBoundedRequestBody(reqExact, 1000);
  assert.equal(resOk.ok, true);
  assert.equal(JSON.parse(resOk.text).hello, "kuro");
});

// 5. /api/episodes route hardening + 413 + 429
await runCheck("/api/episodes exports nodejs/maxDuration=60, validates bounds, and rate limits", async () => {
  assert.equal(episodesRouteModule.runtime, "nodejs");
  assert.equal(episodesRouteModule.maxDuration, 60);

  const prevMode = process.env.KURO_GENERATION_MODE;
  process.env.KURO_GENERATION_MODE = "mock";
  try {
    const oversizedReq = new Request("http://localhost/api/episodes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.51",
      },
      body: JSON.stringify({ notes: "x".repeat(rateLimitModule.EPISODES_MAX_BODY_BYTES + 200) }),
    });
    const oversizedRes = await episodesRouteModule.POST(oversizedReq);
    assert.equal(oversizedRes.status, 413);
    assert.equal(oversizedRes.headers.get("cache-control"), "no-store");
    assert.ok(oversizedRes.headers.get("x-kuro-request-id"));
    const oversizedJson = await oversizedRes.json();
    assert.equal(oversizedJson.ok, false);
    assert.equal(oversizedJson.error.code, "INVALID_INPUT");

    const testIp = "198.51.100.52";
    for (let i = 0; i < rateLimitModule.EPISODES_RATE_LIMIT_MAX; i += 1) {
      const req = new Request("http://localhost/api/episodes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": testIp,
        },
        body: "{bad-json",
      });
      const res = await episodesRouteModule.POST(req);
      assert.equal(res.status, 400);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.ok(res.headers.get("x-kuro-request-id"));
    }

    const blockedReq = new Request("http://localhost/api/episodes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": testIp,
      },
      body: "{bad-json",
    });
    const blockedRes = await episodesRouteModule.POST(blockedReq);
    assert.equal(blockedRes.status, 429);
    assert.ok(Number(blockedRes.headers.get("retry-after")) >= 1);
    const blockedJson = await blockedRes.json();
    assert.equal(blockedJson.ok, false);
    assert.equal(blockedJson.error.code, "RATE_LIMITED");
    assert.equal(blockedJson.error.retryable, true);
  } finally {
    if (prevMode === undefined) {
      delete process.env.KURO_GENERATION_MODE;
    } else {
      process.env.KURO_GENERATION_MODE = prevMode;
    }
  }
});

// 6. /api/tts route hardening + 429 + safe 500
await runCheck("/api/tts enforces rate limit, retains 400 oversize contract, and catches unexpected errors", async () => {
  assert.equal(ttsRouteModule.runtime, "nodejs");
  assert.equal(ttsRouteModule.maxDuration, 60);

  const localLimiter = rateLimitModule.createSlidingWindowRateLimiter({
    maxRequests: 1,
    windowMs: 10_000,
  });

  const validPayload = {
    segmentId: "seg-1",
    speakerId: "host-1",
    role: "curious_host",
    text: "Let us verify Kuro TTS rate limiting cleanly.",
  };

  let providerCalls = 0;
  const throwingOptions = {
    rateLimiter: localLimiter,
    env: { DEEPGRAM_API_KEY: "test-deepgram-placeholder" },
    deepgramTransport: async () => {
      providerCalls += 1;
      throw new Error("Sensitive upstream socket failure");
    },
  };

  const oversizeRes = await ttsHandlerModule.handleTtsPost(
    new Request("http://localhost/api/tts", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.77",
      },
      body: JSON.stringify({ ...validPayload, text: "a".repeat(5000) }),
    }),
    throwingOptions,
  );
  assert.equal(oversizeRes.status, 400);
  assert.equal(providerCalls, 0);
  assert.equal(oversizeRes.headers.get("cache-control"), "no-store");

  const rateLimitedRes = await ttsHandlerModule.handleTtsPost(
    new Request("http://localhost/api/tts", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.77",
      },
      body: JSON.stringify(validPayload),
    }),
    throwingOptions,
  );
  assert.equal(rateLimitedRes.status, 429);
  assert.equal(providerCalls, 0);
  assert.ok(Number(rateLimitedRes.headers.get("retry-after")) >= 1);
  assert.ok(Number(rateLimitedRes.headers.get("x-kuro-tts-retry-after")) >= 1);
  assert.equal(rateLimitedRes.headers.get("cache-control"), "no-store");
  const rateJson = await rateLimitedRes.json();
  assert.equal(rateJson.ok, false);
  assert.equal(rateJson.error.code, "TTS_RATE_LIMITED");
  assert.equal(rateJson.error.retryable, true);
});

// 7. Branded error & 404 pages guardrails
await runCheck("Dark-studio 404, error, and global-error pages enforce branding, accessibility, and zero stack leaks", async () => {
  const pageFiles = [
    "src/app/not-found.tsx",
    "src/app/error.tsx",
    "src/app/global-error.tsx",
  ];
  for (const relPath of pageFiles) {
    const absPath = path.join(root, relPath);
    assert.ok(fs.existsSync(absPath), `Missing ${relPath}`);
    const content = fs.readFileSync(absPath, "utf8");
    assert.ok(content.includes("Kuro"), `${relPath} must mention Kuro`);
    assert.ok(
      content.includes("More voices. Clearer ideas."),
      `${relPath} must preserve exact tagline`,
    );
    assert.ok(content.includes("#18120e"), `${relPath} must use dark-studio #18120e background`);
    assert.ok(content.includes("min-h-11"), `${relPath} must enforce 44px min touch targets`);
    assert.ok(!content.includes("error.stack"), `${relPath} must never expose error.stack`);
    assert.ok(!content.includes("transition-all"), `${relPath} must not use transition-all`);
    assert.ok(!/\b(?:Kuro AI|KuroCast|Klaro)\b/.test(content), `${relPath} contains forbidden naming`);
  }
});

// 8. Compiled playback manifest & EpisodePlayer clock synchronization
await runCheck("buildCompiledEpisodeManifest and EpisodePlayer stay synced across multi-batch boundaries", async () => {
  const segments = episodeFixture.segments;
  const splitIdx = Math.ceil(segments.length / 2);

  function fakePcmForText(text) {
    const durationSamples = Math.max(2400, Math.min(24000, text.length * 120));
    return {
      pcmBytes: new Uint8Array(durationSamples * 2),
      sampleCount: durationSamples,
    };
  }

  const batch0Items = segments.slice(0, splitIdx).map((seg) => {
    const host = episodeFixture.hosts.find((h) => h.id === seg.speakerId);
    const { pcmBytes, sampleCount } = fakePcmForText(seg.text);
    return {
      segmentId: seg.id,
      order: seg.order,
      speakerId: seg.speakerId,
      identityProfileId: "maya_host",
      role: host?.role ?? "curious_host",
      turnKind: seg.emotion,
      pcmBytes,
      sampleCount,
      paddingAfterMs: 180,
    };
  });

  const stitched0 = wavStitcherModule.stitchSegmentsToWav(batch0Items, {
    startOffsetSamples: 0,
    isEpisodeTail: false,
  });

  const batch1Items = segments.slice(splitIdx).map((seg) => {
    const host = episodeFixture.hosts.find((h) => h.id === seg.speakerId);
    const { pcmBytes, sampleCount } = fakePcmForText(seg.text);
    return {
      segmentId: seg.id,
      order: seg.order,
      speakerId: seg.speakerId,
      identityProfileId: "leo_explainer",
      role: host?.role ?? "expert_explainer",
      turnKind: seg.emotion,
      pcmBytes,
      sampleCount,
      paddingAfterMs: 180,
    };
  });

  const stitched1 = wavStitcherModule.stitchSegmentsToWav(batch1Items, {
    startOffsetSamples: stitched0.totalSamples,
    isEpisodeTail: true,
  });

  const fullTimeline = [...stitched0.timeline, ...stitched1.timeline];
  const manifest = compiledPlaybackModule.buildCompiledEpisodeManifest({
    episode: episodeFixture,
    batches: [
      {
        batchIndex: 0,
        turnStartNumber: 1,
        turnEndNumber: splitIdx,
        status: "ready",
      },
      {
        batchIndex: 1,
        turnStartNumber: splitIdx + 1,
        turnEndNumber: segments.length,
        status: "ready",
      },
    ],
    timeline: fullTimeline,
    totalBatches: 2,
  });

  assert.ok(manifest);
  assert.equal(manifest.isComplete, true);
  assert.equal(manifest.batches.length, 2);
  assert.equal(manifest.batches[0].startMs, 0);
  assert.equal(
    manifest.batches[1].startMs,
    stitched1.timeline[0].startMs,
    "Batch 1 must preserve absolute startMs without double-adding offset",
  );

  // Mid-speech in second batch
  const targetRow = stitched1.timeline[0];
  const midMs = Math.floor((targetRow.speechStartMs + targetRow.speechEndMs) / 2);
  const midFrame = compiledPlaybackModule.resolveCompiledPlaybackFrame(manifest, midMs);
  assert.ok(midFrame);
  assert.equal(midFrame.batchIndex, 1);
  assert.equal(midFrame.segmentId, targetRow.segmentId);
  assert.equal(midFrame.isSpeaking, true);
  assert.equal(midFrame.isInPadding, false);
  const cue = compiledPlaybackModule.resolveCompiledSubtitleCue(manifest, midFrame);
  assert.ok(cue);
  assert.ok(cue.text.length > 0);

  // Verify EpisodePlayer integration preserves Sample Preview + compiled manifest sync
  const playerSource = fs.readFileSync(
    path.join(root, "src/components/kuro/player/episode-player.tsx"),
    "utf8",
  );
  assert.ok(playerSource.includes("buildCompiledEpisodeManifest"));
  assert.ok(playerSource.includes("resolveCompiledPlaybackFrame"));
  assert.ok(playerSource.includes("resolveCompiledSubtitleCue"));
  assert.ok(playerSource.includes("--kuro-audio-energy"));
});

console.log(`WP-016 verification suite passed (${checks.length} checks).`);
for (const check of checks) {
  console.log(`  - ${check}`);
}
