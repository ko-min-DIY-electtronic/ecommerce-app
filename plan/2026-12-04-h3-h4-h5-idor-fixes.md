# Plan: Fix H3, H4, H5 — Prevent IDOR on Orders, Addresses & User Profiles

- **Date:** 2026-12-04
- **Reference:** `CODE_REVIEW.md` — High Issues H3, H4, H5
- **Target Backend Repo:** `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
- **Client Repos Checked:**
  - `C:\Users\PC\Desktop\Komin\ecommerce-app` (inspected)
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard` (inspected)

---

## 1. Problem Summary

1. **H3 — IDOR on `GET /api/v1/order/:orderId` (`src/controllers/order.controller.js:408-431`):**
   - Route allows `role: "user"`, `"admin"`, `"superAdmin"`, but `getOrderById` runs `Order.findById(orderId)` with no ownership check. Any logged-in customer can fetch any other customer's order (name, phone number, address, purchased items, and amounts).
2. **H4 — IDOR & Mass Assignment on `/api/v1/addresses/:id` (`src/controllers/userAddressInfo.controller.js:53-98`):**
   - `getAddressById`, `updateAddress`, and `deleteAddress` query by `_id` only without filtering by `userId: req.user._id`.
   - `updateAddress` passes raw `req.body` directly to `findByIdAndUpdate`, allowing a caller to overwrite `userId` (moving addresses to another user's account) or inject arbitrary fields/operators.
3. **H5 — IDOR on `GET /api/v1/user-profile/:id` (`src/controllers/user.controller.js:295-308`):**
   - Route allows `role: "user"`, `"admin"`, `"superAdmin"`, but `getUserProfileById` fetches `req.params.id` directly without checking `req.params.id === req.user._id.toString()` for regular users, exposing any customer's profile and all saved addresses.

---

## 2. Cross-Repo Compatibility Check

- **Mobile App (`ecommerce-app`):**
  - **H3:** `services/order/getOrderDetail.ts:65` calls `GET /api/v1/order/${orderId}` for the logged-in customer's own orders.
  - **H4:** `services/user/updateAddress.ts:30` calls `PATCH /api/v1/addresses/${addressId}` sending only `{ note, address, city, township }`. `services/user/deleteAddress.ts:15` deletes the user's own address.
  - **H5:** `app/checkout-step3.jsx:43,377` calls `getUserProfileById(user._id)` with the logged-in user's own `_id`.
  - **Impact:** **No changes required** in `ecommerce-app`.
- **Admin Dashboard (`ko-min-dashboard`):**
  - **H3:** `src/api/orderApi/getAOrder.js:5` calls `GET order/${orderId}` as `admin` or `superAdmin`.
  - **H5:** `src/api/userApi/getUserDetail.js:5` calls `GET /user-profile/${userId}` from `src/pages/UserDetail.jsx` as `admin` or `superAdmin`.
  - **Impact:** **No changes required** in `ko-min-dashboard` (`admin` and `superAdmin` retain full read access to customer orders and profiles).

---

## 3. Detailed Backend Changes (`ko_min_ecommerce_api`)

### Step 1: Fix H3 — Ownership Scope in `getOrderById`
- **File:** `src/controllers/order.controller.js` (lines 408–431)
- **Changes:**
  - Validate `mongoose.Types.ObjectId.isValid(orderId)` → `return next(new CustomError(400, "Invalid order ID format."))`.
  - Build filter:
    - If `req.user?.role === "user"`: `Order.findOne({ _id: orderId, userId: req.user._id })`
    - Otherwise (`admin` / `superAdmin`): `Order.findById(orderId)`
  - Return `404` (`"Order not found."`) when no matching order is found (avoids leaking whether another customer's `orderId` exists).

### Step 2: Fix H4 — Ownership Scope & Field Whitelist in Address Controller
- **File:** `src/controllers/userAddressInfo.controller.js` (lines 53–98)
- **Changes:**
  - Import `mongoose` and validate `mongoose.Types.ObjectId.isValid(id)` in `getAddressById`, `updateAddress`, and `deleteAddress` → `400` (`"Invalid address ID format."`).
  - **`getAddressById`:** Query `UserAddressInfo.findOne({ _id: id, userId: req.user._id }).populate("userId", "userName phoneNumber role")`.
  - **`updateAddress`:**
    - Extract only whitelisted fields (`note`, `address`, `city`, `township`) when `!== undefined` (ignoring `userId`, `$` operators, etc.).
    - If no valid updatable field is provided, return `400` (`"No valid fields provided for update."`).
    - Query `UserAddressInfo.findOneAndUpdate({ _id: id, userId: req.user._id }, { $set: allowedUpdates }, { new: true, runValidators: true })`.
  - **`deleteAddress`:** Query `UserAddressInfo.findOneAndDelete({ _id: id, userId: req.user._id })`.

### Step 3: Fix H5 — Ownership Guard in `getUserProfileById`
- **File:** `src/controllers/user.controller.js` (lines 295–308)
- **Changes:**
  - Validate `mongoose.Types.ObjectId.isValid(userId)` → `400` (`"Invalid user ID format."`).
  - If `req.user?.role === "user"` and `userId !== req.user._id.toString()`:
    `return next(new CustomError(403, "You are not authorized to access this profile."))`.
  - Check `if (!user)` → `return next(new CustomError(404, "User not found."))` before returning `{ user, userAddressInfo }`.

---

## 4. Verification Plan

1. **Syntax check:** `node --check src/controllers/order.controller.js src/controllers/userAddressInfo.controller.js src/controllers/user.controller.js`.
2. **HTTP Integration Tests (`app.js` + `komin_c1_test` with two users `userA` and `userB`, plus `admin` & `superAdmin`):**
   - **H3 (`GET /api/v1/order/:orderId`):**
     - `userA` reading own order → `200`
     - `userA` reading `userB`'s order → `404`
     - `admin` / `superAdmin` reading `userB`'s order → `200`
     - Invalid `orderId` → `400`
   - **H4 (`/api/v1/addresses/:id`):**
     - `userA` `GET` / `PATCH` / `DELETE` `userB`'s address → `404`
     - `userA` `PATCH` own address with `{ note: "Work", userId: userB._id }` → `200`, `userId` remains `userA._id` (mass assignment ignored)
     - `userA` `GET` / `DELETE` own address → `200`
     - Invalid address `id` → `400`
   - **H5 (`GET /api/v1/user-profile/:id`):**
     - `userA` reading own profile → `200`
     - `userA` reading `userB`'s profile → `403`
     - `admin` / `superAdmin` reading `userB`'s profile → `200`
     - Invalid `id` → `400`
   - Clean up all temporary test records after test run.
