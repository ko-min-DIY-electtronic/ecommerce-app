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

## Verification

Re-run the committed checks with `node --test`, `npx tsc --noEmit` and
`git diff --check`. Run `npx expo-doctor` and `npx expo export --platform android`
to check the Expo environment and production JS bundle. No ESLint configuration
or local ESLint installation was present. No new dependencies were added.

Additional local checks used an isolated React test renderer with real search
screens, TanStack Query and fixture API responses. Both grids showed 20, 40
then 47 unique rows, and both tap targets routed to the product code. With
all 47 rows mounted in the fixture, changing one price, discount and image
rendered one card instead of 47. Starting a page fetch re-rendered zero of
20 unchanged cards (previously 20). Appending 20 rows rendered 20 cards
(previously 40). These are controlled render counts, not device frame rates.

A three-step input sequence at 100 ms intervals issued one request. At 400 ms
intervals it issued three. The shorter delay can increase requests for slow
input. The screen checks also covered a late response after cancellation,
expired results with failed refresh and retry, an empty cache hit, clear,
unmount, and submitting a name, category or both from the tab.

### Android timing method

Use one temporary Expo Go SDK 54 project on a read-only Pixel 4 Android 13
emulator. Keep Home's route and the search tab intact. Home's `/search`
resolved to `(tabs)/search` in the fixture. Back returned from the test
screen to the tab and then Home. Exercise the live screen separately in
the fixture, since its typing delay does not apply to explicit tab submissions.

Mount the baseline live screen and catalog hook from `295be5f` and the updated
ones from `d911221` in alternation. Use distinct keys with identical 47-row
responses, a simulated 60 ms transport and local fallback images. Trigger an
input state change, measure to the request and to the first product card's
`onLayout`, clear and repeat the query. Wait for layout before advancing.
Reverse the order each round. Discard the warm-up pair and take medians over
six runs per version. Separate-process exploratory runs had high variance
and one missed layout under a fixed cutoff, so use the paired measurements.
The emulator numbers measure this fixture only. Production network latency,
physical-device performance and Play update installation remain unverified.

| Median in ms | Baseline | Updated |
| --- | ---: | ---: |
| Input to first request, uncached | 579.5 | 399 |
| Input to first card layout, uncached | 1444 | 1475 |
| Input to first card layout, cached | 1249 | 377.5 |

Both versions made six initial requests and zero repeat requests in the six
measured pairs. The cache hit avoids the old timer. Starting requests earlier
did not demonstrate a first-layout speedup on misses. Uncached layout took
1052–1802 ms before and 880–2263 ms after, so avoid extrapolating to users.

Expo Doctor passed 18/18 checks. The Android export produced a Hermes bundle.
TypeScript and whitespace checks passed at all three stages. Node tests passed
7/7 at 4.1 and 4.2, then 11/11 at 4.3 on Node 22.23.1.
