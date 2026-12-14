# WP-016.7 • JR • 14 December 2026

## Review scope

Installable Kuro manifest and icons, production-only registration and a same-origin shell cache. The worker stages static resources before updating the saved home page. API, non-GET, range and cross-origin requests stay outside the cache. Existing IndexedDB ownership and the Save offline action are unchanged.

## Checks

- Node 24 production build, lint, typecheck and `node scripts/test-wp-016-7.mjs`.
- Chrome against the production server installed the worker and cached 35 resources. Closed the original tab, disabled networking in the browser context, then opened /#episodes in a fresh tab. The navigation came from the service worker, the offline Episodes screen rendered and the API fetch failed as expected.

- Combined JR build, separate Chrome process restart. Saved a 269.75-second synthetic Deep Dive through Kuro's IndexedDB adapter, completely closed Chrome and reopened the same isolated profile offline. The service worker served the app. Playback advanced from 0:01 to 0:03 and made zero API requests.

## Limits and owner check

The first visit needs connectivity. Browser eviction or clearing site data can remove offline content. Verify a real saved episode on an installed phone after fully quitting the browser and enabling airplane mode. The desktop restart used synthetic PCM and browser offline mode. No API response or user document is cached by the worker.
