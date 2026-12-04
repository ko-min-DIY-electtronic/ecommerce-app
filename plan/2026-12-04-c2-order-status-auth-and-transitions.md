# Plan: Fix C2 — Order Status Route Auth, Transition Table & `superAdmin`-Only Manual K-Pay Confirm

- **Date:** 2026-12-04
- **Reference:** `CODE_REVIEW.md` — Critical Issue C2
- **Target Repos:**
  - `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard`
- **Mobile App Impact (`ecommerce-app`):** None (`ecommerce-app` never calls `PATCH /api/v1/order/:orderId`).

---

## 1. Problem Summary (C2)

1. In `ko_min_ecommerce_api/src/routes/order.route.js` (lines 32–37), `protect` and `permissionGranted(...)` are commented out on `PATCH /api/v1/order/:orderId` (`updateOrderStatus`). Any unauthenticated user on the internet can confirm unpaid `k-pay` / `cash-down` orders or cancel other customers' orders.
2. In `ko_min_ecommerce_api/src/controllers/order.controller.js` (`updateOrderStatus`, lines 511–643), any status can jump to any other status—including jumping `pending -> success`, reverting `success -> cancelled` (which re-adds stock after delivery), or reactivating `cancelled -> confirmed`.
3. **Business Policy (Confirmed by Owner):**
   - Regular order status updates (`pending -> confirmed` for non-K-Pay, `confirmed -> on-delivery`, `on-delivery -> success`, and `-> cancelled` from non-terminal states) are allowed for **`admin`** and **`superAdmin`**.
   - **Manually confirming a `pending` `k-pay` order (`k-pay` + `pending -> confirmed`) is allowed ONLY for `superAdmin`** (e.g., fallback when a KBZPay webhook is missed). Non-`superAdmin` roles (`admin`) must receive `403 Forbidden`.

---

## 2. Backend Changes (`ko_min_ecommerce_api`)

### Step 1: Restore Auth Guard on `PATCH /order/:orderId`
- **File:** `src/routes/order.route.js` (lines 32–37)
- **Change:** Uncomment and update middleware to:
  ```js
  router.patch(
    "/order/:orderId",
    protect,
    permissionGranted("admin", "superAdmin"),
    updateOrderStatus
  );
  ```

### Step 2: Enforce `ObjectId` Validation, Status Transition Table, and `superAdmin`-Only Manual K-Pay Confirm
- **File:** `src/controllers/order.controller.js` (`updateOrderStatus`, lines 511–643)
- **Changes:**
  1. **Validate `orderId`:** Before opening a Mongoose session, check `mongoose.Types.ObjectId.isValid(orderId)` and return `400` (`"Invalid order ID format."`) if invalid.
  2. **Status Transition Table:**
     ```js
     const ALLOWED_STATUS_TRANSITIONS = {
       pending: ["confirmed", "cancelled"],
       confirmed: ["on-delivery", "cancelled"],
       "on-delivery": ["success", "cancelled"],
       cancelled: [],
       success: [],
     };
     ```
     - Keep the existing no-op check (`if (previousStatus === newStatus)`).
     - Otherwise check `ALLOWED_STATUS_TRANSITIONS[previousStatus]?.includes(newStatus)`. If false, throw `new CustomError(400, \`Invalid status transition from '${previousStatus}' to '${newStatus}'.\`)`.
     - Note: Since `cancelled` is terminal (`[]`), remove or keep guarded the dead `previousStatus === "cancelled"` reactivation stock-deduction loop so stock logic stays clean and unambiguous.
  3. **`superAdmin`-Only Guard for Manual K-Pay Confirmation:**
     - When `existingOrder.paymentMethod === "k-pay"` AND `previousStatus === "pending"` AND `newStatus === "confirmed"`:
       - Verify `req.user?.role === "superAdmin"`.
       - If not `"superAdmin"`, throw `new CustomError(403, "Only superAdmin can manually confirm a pending K-Pay order.")`.
       - Log an explicit audit warning (`logger.warn`) recording `orderId`, `req.user._id`, and `req.user.name` when a `superAdmin` manually confirms a `k-pay` order.
  4. **Check `Order` pre-save hook interaction:**
     - `updateOrderStatus` uses `Order.findByIdAndUpdate` inside the transaction, which bypasses the `pre("save")` hook safely (already documented at lines 595–596).

---

## 3. Admin Dashboard Changes (`ko-min-dashboard`)

### Step 3: Role-Aware UI & Safe Error Handling for Order Status Updates
- **File 1:** `src/components/orderManagement/OrderDetail.jsx`
  - Import `getCurrentAdmin` from `../../utils/authSession` (added in C1) to get `role`.
  - **Line 82 (`chgStatus`):** Change `if (res.success)` to `if (res?.success)` so a failed request (`400`/`403`) returning `undefined` from `chgOrderStatus` does not throw a `TypeError`.
  - **Lines 156–164 (`Confirm Order` button):**
    - Show `"Confirm Order"` when `order.status === "pending"` **and** `(order.paymentMethod !== "k-pay" || role === "superAdmin")`.
    - When `order.status === "pending" && order.paymentMethod === "k-pay" && role !== "superAdmin"`, hide/disable the button and display a clear inline note (`"Manual K-Pay confirmation requires SuperAdmin"`).
- **File 2:** `src/api/orderApi/chgOrderStatus.js`
  - **Line 16:** Fix the copy-pasted error toast text and unsafe property access from:
    ``toast.error(`Failed to add product: ${error.response.data.message}`, ...)``
    to:
    ``toast.error(`Failed to update order status: ${error.response?.data?.message || "Unknown error"}`, ...)``

---

## 4. Mobile App Impact (`ecommerce-app`)

- **Verified:** `ecommerce-app` only reads orders (`GET /api/v1/order/:orderId` in `services/order/getOrderDetail.ts:65` and `GET /api/v1/user/orders`). It never calls `PATCH /api/v1/order/:orderId`.
- **Changes Required:** None.

---

## 5. Verification Plan

1. **Syntax & Build Checks:**
   - `node --check` on `src/routes/order.route.js` and `src/controllers/order.controller.js`.
   - `npm run build` in `ko-min-dashboard`.
2. **Automated API Integration Tests (against local test MongoDB `komin_c1_test` on `:8000`):**
   - Unauthenticated `PATCH /api/v1/order/:id` → `401`
   - Customer (`role: "user"`) `PATCH /api/v1/order/:id` → `403`
   - Invalid `orderId` → `400`
   - `admin` trying `k-pay` `pending -> confirmed` → `403`
   - `superAdmin` doing `k-pay` `pending -> confirmed` → `200` (and audit warning logged)
   - `admin` doing `cash-down` `pending -> confirmed` → `200`
   - `admin` doing `confirmed -> on-delivery -> success` → `200`
   - Attempting `success -> cancelled`, `cancelled -> confirmed`, or `pending -> success` → `400`
   - `admin` or `superAdmin` doing `pending -> cancelled` → `200` and stock quantity restored cleanly
3. **Dashboard UI Check (if Chrome remote debugging is available, or verify component logic + build):**
   - Confirm `"Confirm Order"` appears for `superAdmin` on pending `k-pay` orders and is hidden/noted for `admin`.
