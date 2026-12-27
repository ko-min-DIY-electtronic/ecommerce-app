# Cart persistence and performance — 2026-12-27

Approved mobile-only changes on `feat/next-play-update`, starting at `07ee294`.
Keep current screens, routes, app identity, signing, backend, payment protocol,
pricing rules and wishlist unchanged. No new stock or price endpoint, push or release.

## 5.1 — Local cart lifecycle

- Store one versioned cart in AsyncStorage. Validate owner and item fields, keep
  product code, unit weight and retail/wholesale inputs. Derive prices on restore.
- Restore only after auth resolves. Preserve guest items across restarts and move
  them once to a verified login. Keep the cart on login failure or offline startup.
  Clear memory and disk on explicit logout or expiration. Ignore stale reads,
  writes and delayed additions from an earlier session.
- Keep checkout data separate. Bind order completion to the relevant owner,
  cart revision and order. Preserve newer edits and pending/failed orders.
- Test restart, corruption, expiry, login, account switching, retry, races and
  order success using fixtures and a disposable Android emulator before commit 1.

## 5.2 — Cart rendering

- Compare with 5.1 using 0, 1 and 100 items. Replace ScrollView/map with FlatList,
  memoized rows and focused subscriptions. Apply quantity deltas to current state.
- Verify rapid taps, zero removal, tier thresholds, totals, restored quantities
  and render counts. Compare five runs on the same Android emulator before commit 2.

For both stages run node tests, TypeScript and whitespace checks. Run Expo Doctor
and Android export for final verification. Record limitations and measured results.

## 5.1 verification

- Baseline 11 tests, then 19/19 passed. TypeScript and diff checks passed.
- Android 13 Pixel 4 emulator with Expo Go 54, real AsyncStorage and isolated
  auth/order fixtures. A guest quantity of two survived relaunch and transferred
  once. Five units, wholesale total 4,500 and weight 0.25 per unit survived an
  emulator reboot. Logout and expiration left no cart after a fresh launch.
- Expo Go had a transient runtime initialization error on reboot. The next
  runtime restored the saved cart successfully. Additional Node tests cover
  missing IDs on signup, stale writes, validation, account switching and retry.
- React screen fixtures verified COD and pending, cancelled, failed and confirmed
  payment paths, including a stale success route. No real login, payment, order
  or backend change. Production stock and price refresh remain out of scope.

## 5.2 verification

- Replaced the mapped ScrollView with FlatList and memoized rows. Quantity
  buttons use the current store count even during batched taps. The React
  fixture covered 0, 1 and 100 items, guest access, checkout navigation and
  totals. On a single increment, 100 mounted rows used to render again.
  Only the changed row rendered after the change.
- Pixel 4 emulator, Expo Go 54, no-dev, same store and 100 synthetic products
  with local placeholders. Compared the screen at 8577eb8 with the new screen
  using an isolated header, auth and router. Repeated the session after a
  System UI stall. Skipped the warmup pair and alternated order in five pairs.
  Times below measure layout callbacks, not frame rate or full app startup.

| Metric | Before (ms) | After (ms) | Medians (ms) |
| --- | --- | --- | --- |
| Mount to first row layout | 1438, 455, 1211, 776, 886 | 229, 113, 131, 152, 122 | 886 → 131 |
| Store update to total layout | 304, 681, 341, 379, 1089 | 42, 46, 36, 19, 42 | 379 → 42 |

- All five measured increments rendered 100 rows before and 1 after.
  Swiping through the list reached the 100th product. Earlier and last-row
  taps changed the total from 100,000 to 101,000 and 102,000. VirtualizedList
  logged a slow-update warning after a 340,505 ms event gap during manual
  testing. Real-device scrolling and network images remain unmeasured.
- 22/22 Node tests passed. TypeScript, whitespace checks, checkout fixtures,
  Expo Doctor (18/18) and Android export passed. No separate ESLint config.
