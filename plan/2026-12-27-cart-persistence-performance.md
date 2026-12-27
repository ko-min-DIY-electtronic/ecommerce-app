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
