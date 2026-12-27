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
