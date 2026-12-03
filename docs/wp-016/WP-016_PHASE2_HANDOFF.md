# WP-016 Phase 2 — Reliability, Security Headers, Rate Limiting, Playback Clock & Error Pages

**Branch:** `feat/wp-016-reliability-hardening` (branched from `origin/main` at `baf9b48`)
**Reference Phase 1 Audit:** PR #12 (`audit/wp-016-reliability-recovery-plan`, left untouched)
**Dependencies Added:** None (`dependencies: 6`, `devDependencies: 9`)

## 1. Delivered Changes

### A. HTTP Security Headers & CSP (`next.config.ts`)
- Exported `buildSecurityHeaders(isProd, isHostedHttps)` and wired `async headers()` across `"/:path*"` with 7 headers:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `Content-Security-Policy`: `default-src 'self'`, `script-src 'self' 'unsafe-inline'` in production (retains `'unsafe-eval'` only in non-production dev builds), `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self' data:`, `media-src 'self' blob:`, `connect-src 'self' blob:`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, plus `upgrade-insecure-requests` when running production hosted HTTPS (`VERCEL === "1"`).

### B. Server-Side Rate Limiting & Route Hardening
- **`src/lib/security/rate-limit.ts`**:
  - Implemented `createSlidingWindowRateLimiter` with bounded key tracking (`MAX_TRACKED_KEYS = 2_000`) and constants:
    - Episodes: `EPISODES_MAX_BODY_BYTES = 24 * 1024`, `EPISODES_RATE_LIMIT_MAX = 15`, `EPISODES_RATE_LIMIT_WINDOW_MS = 300_000` (5 min).
    - TTS: `TTS_MAX_BODY_BYTES_CAP = 8 * 1024` (effective limit keeps `Math.min(TTS_MAX_REQUEST_BODY_BYTES, TTS_MAX_BODY_BYTES_CAP) = 4_096`), `TTS_RATE_LIMIT_MAX = 90`, `TTS_RATE_LIMIT_WINDOW_MS = 300_000` (5 min).
  - Implemented `extractClientIp`, `resolveRequestId`, and streaming `readBoundedRequestBody`.
- **`src/app/api/episodes/route.ts`**:
  - Exported `runtime = "nodejs"` and `maxDuration = 30`.
  - Applied per-IP sliding-window rate limiting returning `429 RATE_LIMITED` + `Retry-After` + `X-RateLimit-*` headers.
  - Enforced `24 KiB` bounded request reading returning `413 INVALID_INPUT` for oversized payloads, `Cache-Control: no-store`, `X-Kuro-Request-Id`, `try/catch` returning safe `500 INTERNAL_ERROR` without stack leaks, and structured non-secret logging.
- **`src/lib/tts/tts-route-handler.ts`** (paired with `src/app/api/tts/route.ts`):
  - Enforced per-IP sliding-window rate limiting (`90 / 5 min`) returning `429 TTS_RATE_LIMITED` (`quotaClass: "short_cooldown"`) with `Retry-After`, `X-Kuro-TTS-Retry-After`, `Cache-Control: no-store`, and `X-Kuro-Request-Id`.
  - Switched body reading to streaming `readBoundedRequestBody(..., 4096)` returning `400 INVALID_TTS_INPUT` for oversized bodies and added `try/catch` safe `500 INTERNAL_ERROR`.

### C. Branded Dark-Studio Error & Not-Found Pages
- Created `src/app/not-found.tsx`, `src/app/error.tsx`, and `src/app/global-error.tsx` matching Kuro's dark-studio tokens (`#18120e` / `#211914`), strict **Kuro** + **"More voices. Clearer ideas."** branding, `min-h-11` (`>= 44px`) touch targets, opaque `error.digest` display only, zero raw `error.stack` leakage, zero `transition-all`, and zero forbidden product naming.

### D. Compiled Playback Clock Integration
- **`src/lib/experience/compiled-playback.ts`**:
  - Added `buildCompiledEpisodeManifest` (contiguous ready-batch lookup using cumulative `timelineOffsetMs: 0` with bounded caching) and `resolveCompiledSubtitleCue` (clean inter-turn padding fallback).
- **`src/components/kuro/player/episode-player.tsx`**:
  - Integrated `compiledManifest`, `compiledFrame`, `resolvedActiveSegmentIndex`, `currentSegment`, `activeCue`, `effectiveIsSpeaking`, and `effectiveIsInPadding` so compiled audio playback drives captions, active turn highlighting, editorial shots, and `--kuro-audio-energy` strictly from compiled timeline timestamps while keeping `NO AUDIO, NO ADVANCE`, Sample Preview, and scrub-from-end replay unchanged.

### E. Verification Suite (`scripts/test-wp-016.mjs` + `package.json`)
- Registered `"test:wp-016": "node scripts/test-wp-016.mjs"` with 8 deterministic checks covering dependency budgets, CSP/security header matrix, sliding-window rate limiting & IP sanitization, streaming bounded body reads, `/api/episodes` `413`/`429`, `/api/tts` `400`/`429`, error/404 page guardrails, and multi-batch `buildCompiledEpisodeManifest` + `EpisodePlayer` integration.

## 2. Verification & Local Production QA Results

All deterministic suites and build checks passed on `feat/wp-016-reliability-hardening` (live-quota `test:generation` and `test:tts` skipped to preserve API quota):
- `npm run typecheck` — PASS (0 errors)
- `npm run lint` — PASS (0 errors, 0 warnings)
- `npm run test:wp-016` — PASS (8/8 checks)
- `npm run test:compiled-playback` — PASS (23/23)
- `npm run test:audio-queue` — PASS
- `npm run test:wav` — PASS (21/21)
- `npm run test:schema` — PASS (11/11)
- `npm run test:experience` — PASS (24/24)
- `npm run test:wp-012-6` — PASS (50/50)
- `npm run test:wp-012-7` — PASS
- `npm run test:wp-012-8`, `test:wp-012-8:create-studio`, `test:wp-012-8:mascot-parity`, `test:wp-012-8:slice3` — PASS
- `npm run test:mascot-home` — PASS (27/27)
- `npm run test:hero-interaction` — PASS (29/29)
- `npm run build` (`next build`) — PASS
- `git diff --check` — PASS

Local production QA (`next start -p 3081` + Chrome CDP, `/api/episodes` & `/api/tts` intercepted with synthetic 24 kHz PCM WAV audio):
- `GET /` verified all 7 security headers with production CSP omitting `'unsafe-eval'` and permitting `blob:` `media-src`, `connect-src`, and `worker-src`.
- `POST /api/episodes` (>24 KiB payload) returned HTTP `413` with `cache-control: no-store`, `x-kuro-request-id`, and schema-compliant `INVALID_INPUT` JSON.
- `/#home` rendered the procedural 3D WebGL mascot canvas (`480x435`) cleanly with zero CSP or uncaught page errors.
- `/#create`, `/#episodes`, Sample Preview (`#player`), and full 9-turn compiled `blob:` WAV playback (`#player`, `"Pause playback"` active, `"Download Audio (.wav)"` and `"Download transcript (.txt)"` enabled) all passed with zero CSP or console errors.
- `/nonexistent-route-check` returned HTTP `404` and rendered the branded dark-studio 404 card cleanly at `1280x800` and `360x800` with `>= 44px` touch targets and zero horizontal overflow.
