# Order history, status and reorder — 2026-12-27

Approved mobile scope on feat/next-play-update, starting at 19b2aa2.
Keep app identity, signing, existing APIs, cart ownership and checkout/payment
semantics. No backend changes, wishlist, push, live orders or release.

## 7.1 — History and filters

Show all orders newest first, including pending and cancelled. Filter locally by
the five statuses. Virtualize rows and cache by account/session for 60 seconds.
Refresh on pull and order changes. Isolate loading, empty, offline and error
states. Test 0, 1 and 100 orders, focus, cache, transitions and account switches.

## 7.2 — Detail and payment status

Reuse the status labels and scope the detail cache by account/session and ID.
Virtualize products, show recorded totals and keep order and payment status
distinct. Verify missing/legacy fields, wholesale, fees, mismatched orders,
late responses and KBZPay evidence. Viewing history must never clear a cart.

## 7.3 — Reorder

Only success can reorder. Recheck ownership, ID and status. Check up to four
unique product codes at a time and match stock IDs. Distinguish unavailable,
partial and unverified lines. Apply current price tiers to combined quantities.
Review before applying available quantities. Never exceed stock or the original
request. Abort on session changes, reconfirm changed quantities or prices,
and update the cart once without submitting an order. Test races and failures.
The API may omit deleted products, so only returned lines can be verified.

Run Node tests, TypeScript and diff checks for each stage and commit separately.
Compare five alternating Android samples before/after, including first row of
100 orders and checks of 10, 20 and 100 products with controlled mocks.
Finish with Expo Doctor and an Android export. Record evidence and limitations.

### 7.1 results

44/44 Node tests, TypeScript, changed JSX transpilation and whitespace checks passed.
Android Expo Go, headless Pixel 4, 100 synthetic orders, one warmup pair then
five alternating cold list mounts. Median mount to first row layout 2321 → 315 ms,
100 → 15 rows measured after 650 ms, one list request each. Last row reached.
Mock services and simplified navigation, not production latency or bandwidth.

### 7.2 results

49/49 Node tests, TypeScript, JSX transpilation and whitespace checks passed.
Also mounted the detail component with a mocked router, checkout and GET response.
Verified the unconfirmed KBZPay label, matching-reference navigation and a switch
to a verified second order without that action. The API stores historical retail
prices even for some wholesale totals. Suppress inconsistent per-line amounts
instead of implying they add up to the recorded subtotal.

### 7.3 results

56/56 Node tests, TypeScript, JSX transpilation, diff checks and Android export
passed. Expo Doctor reported 17/18 initially, then 18/18 on verbose retry with
a bundled native module fetch warning. The local SDK dependency check also
reported up to date. No dependency or project configuration changes.

Android Expo Go on the same isolated Pixel 4, synthetic orders, 15 ms simulated
GET latency, unique codes, one warmup then five alternating pairs per size.
Times are median milliseconds from starting the legacy handler or new controller
to the in-memory result, excluding buyer think time, navigation and disk flush.
The preview time is included in the new total.

| Products | Old add | New preview | New confirmed add | Product GETs old / new | Peak old / new |
| --- | ---: | ---: | ---: | --- | --- |
| 10 | 368 | 133 | 273 | 10 / 20 | 1 / 4 |
| 20 | 637 | 168 | 376 | 20 / 40 | 1 / 4 |
| 100 | 3018 | 787 | 1604 | 100 / 200 | 1 / 4 |

One detail GET before, two now including confirmation. All orders use the
review, even when fully available. This trades additional requests for a fresh
stock and price check. No server-side reservation or production speed guarantee.
The Android screen test used mock services and navigation. Verified a pending
filter without reorder, separate available / missing / unreachable sections,
cancel, reopen and confirm adding 4 of 10 with 2 already in cart and 6 in stock.
One cart navigation with quantity 6. No live API, order POST or payment.
