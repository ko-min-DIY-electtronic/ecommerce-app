# Product detail and stock validation — 2026-12-27

Approved on feat/next-play-update at 7e2ceea. Mobile only. Preserve identity,
EAS, API contracts, guest/session behavior, order history, payment recovery
and pricing rules. No wishlist, server changes, push, release or real purchases.

1. Cache detail by exact product code for 60 s, retain for 10 min, retry
   network failure once, guard late responses. Add pull refresh, skeleton,
   retry and unavailable states, virtualized images and scoped subscriptions.
   Test cold/warm loads, expiry, errors, rapid changes and 0/1/10/50 images.
2. Add selected quantity to existing quantity. Show combined price tiers and
   totals. Fetch live stock on every accepted add or cart increment. Recheck
   changes on consent. Update once under session and revision guards. Minus
   stays local. Test double taps, partial, tier, session and storage behavior.
3. Revalidate every distinct code on checkout entry and again before submission,
   four concurrent reads at most. Block unverified cases without mutation.
   Recheck changed quantities, removals, prices and weights on consent.
   Preserve pending payments, recalculate delivery and require final review.
   Test 1/10/20/100, failure, cancellation, races, COD and KBZPay with mocks.

Before each separate commit run node --test, TypeScript, JSX and whitespace
checks, plus screen fixtures and five alternating Android samples against the
prior implementation. Finish with Expo Doctor and Android export. Record results,
limits and API counts. Client validation cannot reserve stock or replace
server-side verification of totals.

### 8.1 verification

59/59 tests, TypeScript, selected JS/JSX transpilation and diff checks passed.
Screen fixture covered skeleton, retry, cached 404 and 0/1/10/50 images.
Headless Android Pixel 4, Expo Go, stubbed router and image views, 100 ms
mock GET. Five alternating warm revisits with 50 images after one warmup pair.
Median mount to gallery layout 1148 → 290 ms, GETs per revisit 1 → 0.
Image views rendered within 520 ms of layout 50 → 2. These measurements
include emulator scheduling, not download or image decoding time.

### 8.2 verification

64/64 tests, TypeScript, selected JS/JSX and diff checks passed. React screen
fixture verified 2 + 5 at the 900 MMK tier (6,300 MMK), rapid double press,
and one read for plus, none for minus. Verified guest restore and login.
Same Android setup, five alternating direct presses of the actual add handlers
after warmup, adding 5 to an empty cart, mock 40 ms GET. Median handler time
159 → 76 ms, stock GETs 0 → 1. Real latency depends on the network.
The initial harness set quantity before mount effects settled. Reran after
waiting for the screen to mount and verified the resulting cart each time.

### 8.3 verification

72/72 Node tests, TypeScript, selected JS/JSX transpilation, whitespace
checks and production Android export passed. The first batch test caught
unchanged items losing reference identity after removals. Fixed and retested.
Screen tests used the actual Cart and Step 4 with mocked navigation and
services. Covered cancel, retry, no automatic POST, changed prices, valid
address → Step 2, changed shipping → Step 1, pending order recovery and
no rerender of the product gallery for unrelated cart edits.

Same Android emulator, real validation and guarded submission functions,
mock GETs delayed 15 ms, no real orders. One warmup and five alternating pairs
per size. Times exclude screen rendering and buyer actions. The prior flow
did no live product checks and the other services were immediate mocks.

| Lines | Previous total ms | Entry ms | Final check and submit ms | New total ms | Stock GETs | Peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | 33 | 34 | 68 | 2 | 1 |
| 10 | 0 | 101 | 98 | 199 | 20 | 4 |
| 20 | 1 | 167 | 167 | 334 | 40 | 4 |
| 100 | 1 | 813 | 800 | 1615 | 200 | 4 |

Medians computed independently. Two live passes cost additional time and
requests. Retries and consent require another pass. Invalid or unreachable
items keep checkout blocked until a complete check succeeds. No API, Expo
identity, signing, dependency or lockfile changes. Local Expo config resolved
Komin-DIY Store, com.diykomin.store, 1.0.1, SDK 54.0.0.

Expo Doctor reached 17/18 on verbose retry (schema and SDK checks passed).
The last repeat was 16/18. React Native Directory returned an unexpected
server response throughout and the Expo SDK check was intermittent, with
a bundled native module fetch warning. Offline expo install --check reported
up to date, with reduced reliability. Recheck online before release.
