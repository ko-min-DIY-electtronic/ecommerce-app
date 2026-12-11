# Plan: Fix H9 — Delivery Zone Creation Auth & Raw Query Matcher

- **Date:** 2026-12-06
- **Reference:** `CODE_REVIEW.md` — High Issue H9
- **Target Backend Repo:** `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
- **Client Repos Checked:**
  - `C:\Users\PC\Desktop\Komin\ecommerce-app` (inspected — `services/delivery/getDeliveries.ts`, `services/delivery/getDeliveryZone.ts`, `app/checkout-step1.jsx`)
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard` (inspected — `src/api/deliveryApi/CreateDeliZone.js`)

---

## 1. Problem Summary (H9)

1. `src/routes/delivery.route.js:17-22`: `POST /api/v1/delivery` currently allows `role: "user"`, letting customers create arbitrary delivery zones (e.g., `deliveryFee: 0`).
2. `src/controllers/delivery.controller.js:60-74`: `deliveryZoneMatcher` passes `req.query` directly to `Delivery.findOne(query)`, allowing empty `{}` matches, arbitrary field filtering, and array query params.

---

## 2. Detailed Changes (`ko_min_ecommerce_api`)

1. **`src/routes/delivery.route.js`:** Restrict `POST /delivery` to `protect, permissionGranted("admin", "superAdmin")` (remove `"user"`).
2. **`src/controllers/delivery.controller.js` (`deliveryZoneMatcher`):**
   - Validate that `city` and `township` are both non-empty `string` query parameters (`400` otherwise).
   - Query solely with `{ city: trimmedCity, township: trimmedTownship, deletedAt: null }`.

---

## 3. Client Impact

- **Mobile App (`ecommerce-app`):** No changes required (`getDeliveryZone` passes both `city` and `township` strings; does not call `POST /delivery`).
- **Admin Dashboard (`ko-min-dashboard`):** No changes required (`CreateDeliZone.js` calls `POST /delivery` as `admin`/`superAdmin`).

---

## 4. Verification

- `node --check src/routes/delivery.route.js src/controllers/delivery.controller.js`
- HTTP integration tests against `app.js` + `komin_c1_test`: `POST /delivery` (`401` no-token, `403` user, `201` admin/superAdmin) and `GET /delivery/matcher` (`400` empty / missing / array / arbitrary field only, `200` valid reachable zone, `404` unreachable zone).
