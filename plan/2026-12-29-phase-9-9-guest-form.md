# Phase 9.9 — Guest checkout on one screen (2026-12-29)

Approved scope: mobile only, on feat/phase-9.5-courier-checkout. Keep the original palette, icons,
Myanmar font, header, footer and registered address book. No OTP, extra delivery charge, API
contract change, native dependency, build setting change, push or deploy.

1. **9.9.1** Replace the two small guest contact cards with full-width themed contact fields
   and a multiline address field with a counter. Provide reusable controls for city and township.
   Keep the existing address path functional until the inline selectors are connected in 9.9.2.
   Check field rendering, keyboard types, readability, limits and disabled state.
2. **9.9.2** Load guest delivery options on Step 1, filter townships by selected city, clear a
   stale township, support retry without clearing input and show Myanmar errors next to each
   field. Trim input, normalize Myanmar and +95 phones, guard limits and verify the zone again
   before continuing. Test invalid, missing and changed zones, retry and normalization.
3. **9.9.3** Verify Step 1 through order review with mock payment methods, back/edit and
   resubmission, guard duplicate presses, stale responses and session changes. Check guest
   data isolation, registered UI, keyboard and narrow screen layout. Test Android export.
   Use mock data only, no live orders or provider transactions.

Run node --test, TypeScript, lint and git diff checks for each phase and commit separately.
Do not stage local network configuration or unrelated files.
