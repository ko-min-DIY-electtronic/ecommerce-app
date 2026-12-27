# Phase 9 — Final testing, stability and Play readiness — 2026-12-27

Approved mobile-only work on feat/next-play-update from 6c5d855. No changes
to identity, signing, release configuration, versions, backend or admin.
No wishlist, production writes, real OTP/chat/order/payment, push or upload.

1. Stabilize chat session, room and audio lifetimes, deduplicate HTTP/socket
   messages and recover on reconnect. Restrict debug screens and sanitize logs.
   Test repeated focus, cancellation, account isolation and network errors.
   Run clean install in isolation, Expo Doctor, SDK checks and Android export.
   Commit fixes separately.
2. Test authentication, home, search, product, guest/session cart, delivery,
   checkout, both payment schemes, history, reorder, profile and chat using
   isolated fixtures and Pixel 4. Compare five paired runs with fixed mock
   latency, repeat and investigate regressions over 20 percent. Fix critical
   and high impact mobile bugs. List cosmetic issues. Test and commit separately.
3. Read-only audit of Expo, Play upload certificate, version codes, tracks,
   policy, listing, vitals, Android manifest, permissions and storefront.
   Report separately. No source commit. Defer real Play updates to Phase 10.

Verify Node tests, TypeScript, JS/JSX syntax and whitespace for each commit.
Record missing checks separately from passes. Keep private data out of logs.

### Phase 9.1 results

79/79 Node tests, TypeScript, syntax of 109 JS/JSX/mjs files, diff checks
and production Android export passed. A rendered Chat fixture exercised ten
mount/scroll/press/unmount cycles, leaving zero tracked timers, AppState
and socket listeners and no microphone permission requests. Mocked delayed
401s, disconnect, reconnect, retries and cancellation. HTTP sends and socket
echoes now share an ID map. No production messages or media uploaded.
Replaced duplicate chat with a route alias and kept the guarded checkout alias.
Removed raw error logging from auth, address, profile, API and deep-link paths.
Isolated npm ci installed 793 packages (deprecation notices). Doctor passed
17/18, with an Expo schema endpoint timeout and a bundled-module fetch warning.
Local SDK version map says up to date. No dependency changes. Lint is not
configured in this checkout. No automatic lint configuration was installed.

### Phase 9.2 results

89/89 Node tests, 109 syntax checks, tsc, git diff checks and Android export
passed. Online Doctor retry 18/18, expo install --check up to date. Eleven
isolated React/fixture runs passed across Home, images, catalog, Search,
address, payment, order detail, cart, product, checkout and Chat. The old
payment script was incompatible with the current flow. A replacement used
the actual PaymentResult component with mocked AppState, Back and order API.
Two synchronous resumes previously shared a cancelled read (0 GETs). The
new regression test failed before the fix and passed after with 1 GET.
Guarded profile writes against stale sessions and mismatched IDs, removed
redundant storage writes, handled offline verification and malformed tags.

Pixel 4, Expo Go SDK 54, mocked 15 ms requests, one warm-up plus 5 alternating
pairs. Same unaffected screens and data in each run, Chat from 6c5d855 vs
current. Median ms before/after: Home tag layout 84/72, detail 109/108,
cached detail 56/54, cart 1/20/100 first row 53/33, 61/48, 60/47, order
history 100 first row 137/138, search 349/352, cache 0/0, two stock checks
for 20 lines 322/325 (40 GETs), 20 Home/Chat transitions including dwell
2111/2304. Room joins median 20/10, zero remaining message listeners.
Host timings are not release startup measurements. Mocked service calls
do not verify live OTP, payment, sound, hardware or server authorization.
Native callback delivery and merged manifest pending local Gradle downloads.
No production build, real purchase, customer interaction or push.
