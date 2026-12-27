# Checkout performance and reliability — 2026-12-27

Approved scope on feat/next-play-update, starting at ad5c38c. Mobile only.
Keep the four screens, current pricing rules, endpoint payloads, payment redirect,
identity and signing. No wishlist, backend change, real order, push or release.
Local API reference 9648783 may differ from production.

## 6.1 — Address and delivery
- Scope address queries to the active session, cache for 60 seconds, invalidate
  after edits, ignore stale results. Preserve the selected ID if still valid.
- Resolve a fresh zone and rate before advancing. Prefer complete matcher data,
  fall back once for legacy ID-only data. Block missing/invalid rates and
  unsupported zero fees or weights. Preserve pending order references.
- Verify request counts, selection, retries, races and isolation.

## 6.2 — Review and render
- Virtualize Step 2/4 rows and isolate rendering. Review items, revision and
  totals together, reuse the same amounts and maintain the 2 kg threshold.
- Test 0/1/100 items, tier and weight boundaries, render counts and scrolling.
  On Android compare five alternating warm samples to 6.1 for both screens.

## 6.3 — Payment and order submission
- Check eligibility, session, current address, rates, revision and amounts.
  Guard every submit path synchronously. Durably record an attempt before POST.
- On unknown outcomes preserve the cart. Recheck only the matching order ID or,
  without an ID, require explicit confirmation after contacting the shop.
  Never infer failure from timeouts or auto-resend. Backend idempotency is
  needed for guarantees across devices or with erased app data.
- Recheck COD acceptance and KBZPay payment evidence via authenticated detail.
  Preserve checkout ownership and Phase 5 cart rules. Bound and cancel polling.
- Verify duplicates, failed storage, stale drafts, account changes, callback
  re-entry and ambiguous responses with fixtures only.

After each stage run Node tests, TypeScript and diff checks, then commit separately.
Finish with Expo Doctor and Android export. Document results and limitations.

### 6.1 verification

22 baseline tests, 26/26 after edits. TypeScript, JSX and diff checks passed.
React screen fixture verified two Next taps issued one lookup. A late A response
after switching to B neither replaced B nor caused a second navigation.
