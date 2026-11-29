# Observability and security plan

Use Vercel structured logs initially. Correlate script requests, segments and recovery from a random server-generated request ID. Log route, sanitized status category, model family, fallback and repair flags, attempt count, latency, retry window, host/turn counts and aggregate queue completion. Exclude credentials, headers, pasted text, raw provider data, audio and user identifiers. Defer external telemetry until the team needs durable traces or alerting.

| Defense | Verification |
| --- | --- |
| Keep secrets server-side | Inspect client imports, repository and production static output using redacted scans. Record pass counts without printing values. |
| Limit body size and provider cost | Verify validation rejects unapproved fields before provider invocation and bounded reads stop at the configured ceiling. Validate anonymous abuse controls with mocked application tests only. |
| Keep generated content inert | Verify schema bounds, escaped text rendering and strict visual templates. Preserve provider allowlists and reject arbitrary overrides. |
| Prevent unnecessary caching | Confirm no-store response behavior across script outcomes and audio responses. Review nosniff and other deployment headers with the owner. |
| Review cross-origin exposure | Check intended same-origin usage, absence of broad CORS, and whether credentialed routes are added before introducing CSRF controls. |
| Check dependencies | Review locked dependency advisories through the authorized registry, record reachable impact, and request approval for upgrades. |

Escalate any exposed key, raw sensitive logging, unexpected billable usage, or contract-breaking finding directly to Jendrick. Rotate confirmed exposed credentials and scope remediation separately. Keep live probes within owner-approved quota.
