# Phase 9.10 — Independent guest delivery and payment checks

Approved scope (2026-12-29): mobile app, website and API. Leave registered checkout,
the dashboard switches, guest authentication, pay-to-courier pricing and the original theme intact.

1. 9.10.1: Add authenticated GET /api/v1/guest/checkout/zones and /payment-methods
   (same prefix). Only the first reads delivery areas. Only the second reads switches.
   Retain /options for previous clients. Test against an isolated database, including
   missing, malformed and disabled switches, paused checkout and rejected guest access.
2. 9.10.2: Use zones for address selection and review, including the web quote handler.
   Fetch payment choices at Step 3 and show cause-specific Burmese messages with retry and
   a dialer link to the existing shop number. Preserve drafts. Check both before submission.
   Return to payment selection for definite payment rejection. Keep pending attempts recoverable.
3. 9.10.3: Exercise the switch matrix, independent failures, retries, stale selections,
   phone handling, zone changes and pending recovery using mock data. Check Android export,
   TypeScript, web lint/build and regressions. Test and commit each phase per affected repo.

Publish the API before releasing either client in a later rollout. No live transactions,
switch creation, production deploy, push or local network/credential changes in this work.
