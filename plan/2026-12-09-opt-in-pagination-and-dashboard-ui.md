# Plan: Opt-in Backend Pagination (`Low #4`) + Dashboard Server Pagination UI

- **Date:** 2026-12-09
- **Reference:** `CODE_REVIEW.md` — Low / Cleanup #4 (Pagination + Banner `limit`/`sortBy` validation)
- **Target Repos:**
  - `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api` (Backend)
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard` (Admin Dashboard)
- **Mobile App Impact (`ecommerce-app`):** **Zero breaking changes.** Calling any of the 6 unpaginated endpoints without `page` or `limit` returns the exact original full list without a `pagination` object, so the published Play Store app continues working without an update.

---

## 1. Core Design Contract

### Opt-in Pagination Rule (6 Endpoints)
Applies to:
1. `GET /api/v1/order` (`getAllOrders`)
2. `GET /api/v1/stocks` (`getStocks`)
3. `GET /api/v1/stocks/categories` (`getStocksByCategory`)
4. `GET /api/v1/user-profile` (`getAllUserProfile`)
5. `GET /api/v1/delivery` (`getAllDeliveries`)
6. `GET /api/v1/report/sales` (`getSaleReport` — `orders` / `allOrders` facet)

**Behavior:**
- **Neither `page` nor `limit` provided in `req.query`:**
  - Return **all** matching records with the **exact original response JSON** (no `pagination` property added).
- **`page` or `limit` provided in `req.query`:**
  - Validate with `parsePaginationQuery(req.query, { defaultLimit: 20, maxLimit: 100 })`:
    - Must be positive integers (`>= 1`). Return `400 Bad Request` for non-integer, `<= 0`, or `limit > 100` (or array/object query values).
    - Default `page = 1` when only `limit` is passed; default `limit = 20` when only `page` is passed.
  - Execute paginated query (`.skip((page - 1) * limit).limit(limit)`) alongside `countDocuments` (or `$facet` count for `getSaleReport`).
  - Keep existing `data` payload format unchanged and attach top-level:
    ```json
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalCount": 42,
      "totalPages": 3,
      "hasNextPage": true,
      "hasPrevPage": false
    }
    ```

### Banner Validation Rule (`GET /api/v1/banners`, `getAllBanners`)
- `getAllBanners` already defaults to `page = 1, limit = 10` and returns `pagination: { current, total, count, totalCount }`.
- Preserve that existing default & response shape for Mobile App compatibility, while enforcing:
  - `page`: positive integer `>= 1` (`400` otherwise)
  - `limit`: integer `1..50` (`400` if `<= 0`, non-integer, or `> 50`)
  - `sortBy`: strict whitelist `["createdAt", "updatedAt", "title", "eventDate"]` (`400` otherwise)
  - `sortOrder`: `"asc"` or `"desc"` (`400` otherwise)

---

## 2. Backend Changes (`ko_min_ecommerce_api`)

### Step 1: Create Shared Pagination Utility
- **File:** `src/utils/pagination.utils.js` (new file)
- **Exports:**
  - `parseOptInPagination(query, { defaultLimit = 20, maxLimit = 100 } = {})`: returns `null` if neither `query.page` nor `query.limit` is present; otherwise validates & returns `{ page, limit, skip }`, throwing `CustomError(400, ...)` on invalid values.
  - `parseRequiredPagination(query, { defaultPage = 1, defaultLimit = 10, maxLimit = 50 } = {})`: always parses/validates `page` and `limit` (for `getAllBanners`).
  - `buildPaginationMeta({ page, limit, totalCount })`: returns `{ page, limit, totalCount, totalPages, hasNextPage, hasPrevPage }`.

### Step 2: Update the 7 Controller Endpoints
1. `src/controllers/order.controller.js` (`getAllOrders`): apply `parseOptInPagination`; when active, run `Promise.all([Order.find(query)...skip(skip).limit(limit), Order.countDocuments(query)])` and attach `pagination`.
2. `src/controllers/stock.controller.js` (`getStocks`, `getStocksByCategory`):
   - Apply `parseOptInPagination` on both.
   - Note for `getStocksByCategory`: check `totalCount` cleanly; if paginated and `page > totalPages` when `totalCount > 0`, return `data: []` + `pagination` (200) instead of throwing 404, while preserving the existing 404 when `totalCount === 0` (no stocks in category).
3. `src/controllers/user.controller.js` (`getAllUserProfile`): apply `parseOptInPagination` (sort `createdAt: -1` when paginated so page order is deterministic) and attach `pagination`.
4. `src/controllers/delivery.controller.js` (`getAllDeliveries`): apply `parseOptInPagination` (sort `city: 1, township: 1` when paginated) and attach `pagination`.
5. `src/controllers/reportData.controller.js` (`getSaleReport`):
   - Apply `parseOptInPagination` for `orders` (`allOrders` facet).
   - Keep `overview` (`totals`, `byDate`, `byStatus`, `byPaymentMethod`, etc.) aggregated across **all** matching orders in the date range.
   - When paginated, apply `[{ $sort: { createdAt: -1 } }, { $skip: skip }, { $limit: limit }]` inside `allOrders` and include `allOrdersCount: [{ $count: "total" }]` in `$facet` to build `pagination` (including in the empty-totals fallback branch!).
6. `src/controllers/banner.controller.js` (`getAllBanners`): validate `page`, `limit` (`maxLimit = 50`), `sortBy` whitelist, and `sortOrder`.

---

## 3. Dashboard Frontend Changes (`ko-min-dashboard`)

### Step 3: Shared Pagination UI Component
- **File:** `src/components/utli/Pagination.jsx` (new reusable component)
- **Props:** `{ page, limit, totalCount, totalPages, onPageChange, onLimitChange, limitOptions = [10, 25, 50, 100], itemLabel = "Items" }`
- Renders page size selector (`View`), range indicator (`1 - 10 of 42`), `Previous`, 5-button page window, and `Next`.

### Step 4: Wire Server-Side Pagination Across Dashboard APIs & Pages
1. **Orders:**
   - `src/api/orderApi/getAllOrders.js`: accept optional trailing `page, limit` args and append when defined.
   - `src/components/orderManagement/GetAllOrder.jsx` & `OrderTable.jsx`: manage `page` (default `1`), `limit` (default `10`), and `pagination` state; reset `page` to `1` when filters (`activeTab`, `paymentMethod`, `startDate`, `endDate`) change; render `<Pagination />` in `OrderTable.jsx`.
2. **Products (Inventory Category Detail + Banner Product Selector):**
   - `src/api/inventoryApi/GetAllProducts.js`: accept optional `page, limit` args (`stocks/categories?category=...&page=...&limit=...`).
   - `src/components/inventory/GetAllProduct.jsx` & `productTable.jsx`: pass `page` & `limit` from `useSearchParams` (default `1`, `10`) to `getAllProducts` and render `<Pagination />` driven by server `pagination`.
   - `src/api/inventoryApi/getAllProductsForSelect.js` & `src/components/banner/ProductSelector.jsx`: pass `page` & `limit` (e.g., `20`) and add a lightweight `"Load more"` / page controls inside the selector dropdown (or paginated fetch) using `pagination`.
3. **Users:**
   - `src/api/userApi/getAllUsers.js`: accept optional `{ page, limit }` and pass as query params to `/user-profile`.
   - `src/pages/UserManagement.jsx`: replace client-side `.slice()` with server `page` / `limit` (`itemsPerPage`) state and `pagination` metadata from backend + `<Pagination />`.
4. **Delivery Zones:**
   - `src/api/deliveryApi/getAllDeliZone.js`: accept optional `{ page, limit }` and pass to `delivery`.
   - `src/components/deliManagement/DeliConfigManager.jsx`: manage `page` (default `1`), `limit` (default `25`), and `pagination` state; render `<Pagination />` below city groups.
5. **Sales Report (`Recent Orders in Period`):**
   - `src/api/reportApi/getSalesReport.js`: accept optional `page, limit` trailing params.
   - `src/pages/SalesReport.jsx` & `src/components/reportManagement/SalesOverview.jsx`: manage `ordersPage` (default `1`) and `ordersLimit` (default `10`); reset to page `1` on date/payment/status filter changes; render `<Pagination />` under `"Recent Orders in Period"`.
6. **Banners:**
   - `src/api/bannerApi/getAllBanners.js`: accept optional `{ page, limit }` and pass to `/banners`.
   - `src/components/banner/Banner.jsx` & `BannerList.jsx`: wire `page` (default `1`) and `limit` (default `12`, options `[12, 24, 48]`) to backend `pagination` (`current`, `total`, `totalCount`) instead of client-side `.slice()`.

---

## 4. Verification Plan

1. **Backend Syntax & Integration Tests (`ko_min_ecommerce_api`):**
   - `node --check` on `pagination.utils.js` and all 5 modified controllers.
   - HTTP tests (`app.js` + `komin_c1_test`) verifying BOTH modes for every endpoint:
     - **Without `page`/`limit`:** returns ALL records and **no `pagination` field** (backward-compatible with Play Store app).
     - **With `page`/`limit`:** returns sliced `limit` items + accurate `pagination` metadata (`page`, `limit`, `totalCount`, `totalPages`, `hasNextPage`, `hasPrevPage`).
     - **Invalid inputs:** `page=0`, `page=-1`, `limit=0`, `limit=101`, `limit=abc` → `400`.
     - **`GET /banners`:** `limit=51`, `limit=0`, `page=-1`, `sortBy=invalidField`, `sortOrder=bad` → `400`; valid `sortBy=title&sortOrder=asc&page=1&limit=12` → `200`.
2. **Dashboard Build (`ko-min-dashboard`):**
   - Run `npm run build` (`vite build`) to verify zero JSX/bundling errors.
3. **Live Browser Check (optional if Chrome DevTools enabled) or Live API + UI verification:**
   - Confirm dashboard pages pass `?page=&limit=` and paginate cleanly against local `:8000` backend.
