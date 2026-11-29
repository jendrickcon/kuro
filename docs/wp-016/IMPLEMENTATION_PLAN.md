# Phase 2 implementation plan for owner review

1. Add owner-approved deadline, cancellation and size budgets to existing handlers. Verify status and response shape compatibility. Roll back the handler and retain telemetry if upstream compatibility breaks.
2. Add consistent safe error classification and correlation IDs while preserving existing API fields. Bind retry actions to current validated state. Reuse provider behavior and keep the existing fallback order.
3. Map the [recovery design](ERROR_UX_SPEC.md) to the merged WP-012.5 seams after WP-013 visual integration. Preserve the five screens and get Lucky’s review on presentation. Stage preparation, player boundary and session recovery independently.
4. Run contract, worker-state, browser and Preview checks. Resolve any deadline/bandwidth mismatch before release. Report unknown hosted properties as pending. Release after the owner verifies the target commit and has a rollback target.
5. Revisit durable observability, adaptive budgets and additional diagnostics after the hackathon if runtime evidence warrants them.

Decisions for Jendrick: route deadline budgets, production cost controls, support-code policy, the exact scope of 404/500 integration, and permission for bounded live checks. Phase 1 contains the proposed design and static demo only.
