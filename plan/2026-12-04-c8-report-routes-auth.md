# Plan: Fix C8 — Protect Sales & Product Report Routes

- **Date:** 2026-12-04
- **Reference:** `CODE_REVIEW.md` — Critical Issue C8
- **Target Backend Repo:** `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
- **Client Repos Checked:**
  - `C:\Users\PC\Desktop\Komin\ecommerce-app` (inspected — no `/report/*` callers)
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard` (inspected)

---

## 1. Problem Summary (C8)

In `ko_min_ecommerce_api/src/routes/reportData.route.js` (lines 13–25), `protect` and `permissionGranted("admin")` are commented out on both reporting endpoints:
- `GET /api/v1/report/sales` (`getSaleReport`)
- `GET /api/v1/report/product` (`getProductSalesReport`)

As a result, any unauthenticated user can read store revenue figures (`totalSales`, `byDate`, `byStatus`, `byPaymentMethod`), product sales volumes, and the full list of order IDs and amounts (`allOrders` facet).

---

## 2. Cross-Repo Compatibility Check

- **Mobile App (`ecommerce-app`):** Does not call `/api/v1/report/*`. **No changes required.**
- **Admin Dashboard (`ko-min-dashboard`):**
  - `src/api/reportApi/getSalesReport.js` and `src/api/reportApi/getProductReport.js` use `axios` (`src/axios.js`), which attaches `Authorization: Bearer <token>`.
  - Both `"admin"` and `"superAdmin"` must be granted access so `superAdmin` users are not blocked from viewing Sales Reports.
  - **Minor defensive Dashboard cleanup:**
    - `src/api/reportApi/getProductReport.js:9`: `return error.response.data;` crashes with a `TypeError` on network errors when `error.response` is `undefined`; change to `error.response?.data || { success: false, message: error.message }`.
    - `src/pages/SalesReport.jsx`: redirect to `/unauthorized` on `403` and `/login` on `401` when fetching reports.

---

## 3. Detailed Changes

### Step 1: Restore Auth & Role Guards on Report Routes (`ko_min_ecommerce_api`)
- **File:** `src/routes/reportData.route.js` (lines 13–25)
- **Change:** Restore `protect, permissionGranted("admin", "superAdmin")` on both `GET /report/sales` and `GET /report/product`:
  ```js
  router.get(
    "/report/sales",
    protect,
    permissionGranted("admin", "superAdmin"),
    getSaleReport
  );

  router.get(
    "/report/product",
    protect,
    permissionGranted("admin", "superAdmin"),
    getProductSalesReport
  );
  ```

### Step 2: Defensive Error Handling in Dashboard Report Fetchers (`ko-min-dashboard`)
- **File 1:** `src/api/reportApi/getProductReport.js` — guard `error.response?.data` and rethrow or return structured failure safely.
- **File 2:** `src/pages/SalesReport.jsx` — handle `401` (`/login`) and `403` (`/unauthorized`) cleanly in `fetchSalesReport` and `fetchProductReport`.

*(Out of scope for C8: `M11` — counting `"on-delivery"` and `"success"` orders alongside `"confirmed"` in `reportData.controller.js` will be handled separately after Critical items.)*

---

## 4. Verification Plan

1. **Syntax & Build Checks:**
   - `node --check src/routes/reportData.route.js` in `ko_min_ecommerce_api`.
   - `npm run build` in `ko-min-dashboard`.
2. **HTTP Integration Checks (`app.js` + `komin_c1_test`):**
   - `GET /api/v1/report/sales` and `GET /api/v1/report/product`:
     - No token → `401`
     - Customer (`role: "user"`) token → `403`
     - `admin` token → `200`
     - `superAdmin` token → `200`
