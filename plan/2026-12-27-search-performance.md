# Phase 4 search performance — 2026-12-27

Approved scope for `feat/next-play-update`, baseline `295be5f`. Preserve Home's
`/search` navigation and the Search tab's explicit name/category submission.
Keep the UI, API, app identity, signing, payments and release configuration unchanged.
No wishlist, search history, global code lookup, push, build submission or publication.

1. **4.1 Timing and reuse.** Measure the baseline first. Use the existing TanStack
   search key and one-minute freshness policy. Serve fresh matches (including empty
   results) immediately. Wait 300 ms after the last changed term for uncached live
   searches only. Cancel timers on edits, clear and unmount. Retain signal-based
   cancellation and isolate late responses. Verify expiry, A/B/A, retry and clear.
2. **4.2 Rendering.** Profile both result grids. Stabilize card props and list
   callbacks without changing product navigation, two columns or 20-item windows.
   Check unchanged cards, updated prices/images, both tap targets and 20/40/47 rows.
3. **4.3 Verification.** Exercise real query caching with fixtures, expiry, request
   races, blank input, categories, failures and pagination. Compare identical Android
   scenarios before and after, including first layout and request counts. Report
   emulator and fixture limitations separately from real device results.

Run node tests, TypeScript and diff checks before each separate commit. Use lint
if configured. Finish with Expo Doctor and Android export. Keep temporary test
instrumentation, bundles and device state outside the repository.
