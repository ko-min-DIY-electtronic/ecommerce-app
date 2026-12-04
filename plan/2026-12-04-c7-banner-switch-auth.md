# Plan: Fix C7 — Protect Banner & Switch Routes

- **Date:** 2026-12-04
- **Reference:** `CODE_REVIEW.md` — Critical Issue C7
- **Target Backend Repo:** `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
- **Client Repos Checked:**
  - `C:\Users\PC\Desktop\Komin\ecommerce-app` (inspected)
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard` (inspected)

---

## 1. Problem Summary (C7)

1. **`src/routes/banner.route.js` (lines 17–38):** All banner write routes (`POST /banners`, `PUT /banners/:id`, `PATCH /banners/:id`, `PATCH /banners/:id/restore`) and the admin-only `GET /banners/admin/deleted` route have no authentication or role guards. Any anonymous caller can upload arbitrary images to the public DigitalOcean Spaces bucket or modify/delete/restore banners.
2. **`src/routes/switch.route.js` (lines 12–16):** All switch write routes (`POST /switches`, `PATCH /switches/:id`, `DELETE /switches/:id`) have no authentication or role guards. Any anonymous caller can create, flip (`cod`/`kpay`), or delete feature switches.

---

## 2. Cross-Repo Compatibility Check

- **Mobile App (`ecommerce-app`):**
  - Uses `GET /api/v1/banners` (`app/components/PromotionalBanner.jsx`) and `GET /api/v1/banners/:id` (`app/banner/[id].jsx`) for guest and logged-in browsing.
  - Uses `GET /api/v1/switches` (`app/checkout-step3.jsx`) to check `cod` / `kpay` availability.
  - **Requirement:** Keep public read endpoints (`GET /banners`, `GET /banners/:id`, `GET /banners/stock/:stockId`, `GET /switches`, `GET /switches/:id`) accessible without breaking guest browsing or mobile checkout.
- **Admin Dashboard (`ko-min-dashboard`):**
  - Banner APIs (`src/api/bannerApi/*.js`) and Switch APIs (`src/api/switchesApi/switchesApi.js`) use the configured `axios` instance (`src/axios.js`), which attaches `Authorization: Bearer <token>` automatically.
  - **Requirement:** Allow both `"admin"` and `"superAdmin"` on protected Banner & Switch routes so neither role is locked out in the Dashboard. No Dashboard code changes required.

---

## 3. Detailed Backend Changes (`ko_min_ecommerce_api`)

### Step 1: Protect Banner Write & Admin-Read Routes
- **File:** `src/routes/banner.route.js`
- **Changes:**
  - Import `{ protect, permissionGranted }` from `../controllers/administrationPolicy.controller.js`.
  - Place `protect, permissionGranted("admin", "superAdmin")` **before** `upload.single("image")` on `POST /banners` and `PUT /banners/:id` so unauthenticated/unauthorized requests are rejected before Multer parses uploaded files.
  - Protect `PATCH /banners/:id`, `PATCH /banners/:id/restore`, and `GET /banners/admin/deleted` with `protect, permissionGranted("admin", "superAdmin")`.
  - Keep `GET /banners`, `GET /banners/:id`, and `GET /banners/stock/:stockId` public (and place `/banners/admin/deleted` and `/banners/stock/:stockId` before `/banners/:id` for clean route precedence).

### Step 2: Protect Switch Write Routes
- **File:** `src/routes/switch.route.js`
- **Changes:**
  - Import `{ protect, permissionGranted }` from `../controllers/administrationPolicy.controller.js`.
  - Add `protect, permissionGranted("admin", "superAdmin")` to `POST /switches`, `PATCH /switches/:id`, and `DELETE /switches/:id`.
  - Keep `GET /switches` and `GET /switches/:id` readable.

---

## 4. Verification Plan

1. **Syntax check:** `node --check src/routes/banner.route.js src/routes/switch.route.js`.
2. **Route & Integration HTTP checks (against `app.js` and local test DB `komin_c1_test`):**
   - Public reads remain `200`: `GET /api/v1/banners`, `GET /api/v1/switches`.
   - Unauthenticated calls (`no token`) to `POST /banners`, `PUT /banners/:id`, `PATCH /banners/:id`, `PATCH /banners/:id/restore`, `GET /banners/admin/deleted`, `POST /switches`, `PATCH /switches/:id`, `DELETE /switches/:id` → all return `401`.
   - Customer (`role: "user"`) calls to all 8 protected routes above → all return `403`.
   - `admin` and `superAdmin` calls pass auth/RBAC (`protect` + `permissionGranted`) cleanly (test `GET /banners/admin/deleted` → `200`, and create → update → delete switch lifecycle → `200`, cleaning up test records afterward).
