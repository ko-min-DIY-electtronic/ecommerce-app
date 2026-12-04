# Plan: C1 Completion — Backend `superAdmin` Role Consistency & Dashboard Auth Fixes

- **Date:** 2026-12-04
- **Follow-up to:** `plan/2026-12-04-c1-admin-auth-fix.md`
- **Target Repos:**
  - `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard`
- **Mobile App Impact (`ecommerce-app`):** None (`ecommerce-app` only uses `role: "user"`).

---

## 1. Why This Is Needed (Findings from Live Dashboard + Backend E2E Test)

1. **`superAdmin` locked out of store operations:** Logging in as `superAdmin` (required for `/accounts` after C1) returned `403 Forbidden` on `GET /api/v1/order` and `GET /api/v1/user-profile` because `order`, `stock`, `delivery`, and `user` routes only listed `"admin"` instead of `("admin", "superAdmin")`.
2. **Broken Logout in Dashboard:** `LoginPage.jsx` stores the JWT in `sessionStorage` (`"ko-min-token"`), whereas `Navbar.jsx` `handleLogout` only cleared `localStorage` (`"uedc-user"`, `"uedc-token"`). Clicking Logout left `"ko-min-token"` active in the tab.
3. **Missing `/unauthorized` route & swallowed `403` errors:** `Home.jsx` has no `/unauthorized` route (resulting in a blank screen on redirect from `/orders`), while `Accounts.jsx` and `UserManagement.jsx` catch Axios 403 errors and silently render `"No users found"`. `Navbar.jsx` also shows `"Admin Accounts"` to non-`superAdmin` users.
4. **Account modal bugs:** `AccUpdateModel.jsx` leaves `department` as `""` on open (sending `role: ""` when editing a name), and `AddStaffModal.jsx` / `AccUpdateModel.jsx` read `res.success` / `response.code` without optional chaining when API calls fail.

---

## 2. Implementation Steps

### Step 1: Backend Role Consistency (`ko_min_ecommerce_api`)
- `src/routes/order.route.js`: Add `"superAdmin"` to `GET /order`, `GET /user/orders`, `GET /order/:orderId`, `POST /order/kpay/check-expired`. *(Leave `PATCH /order/:orderId` untouched for C2.)*
- `src/routes/stock.route.js`: Add `"superAdmin"` to all `permissionGranted("admin")` routes.
- `src/routes/delivery.route.js`: Add `"superAdmin"` to all `permissionGranted("admin", ...)` routes.
- `src/routes/user.route.js`: Add `"superAdmin"` to `GET /user-profile` and `GET /user-profile/:id`.

### Step 2: Dashboard Session, Logout & Navigation (`ko-min-dashboard`)
- `src/components/auth/LoginPage.jsx`: Guard `res?.success`, store `sessionStorage.setItem("ko-min-user", JSON.stringify(res.data.admin))` alongside `"ko-min-token"`.
- `src/PrivateRoute.js`: Use `<Navigate to="/login" replace />` when no token is present (fixing conditional `useEffect` hook).
- `src/components/Navbar.jsx`: Read logged-in user `name` and `role` from `sessionStorage` (`"ko-min-user"`, with `jwtDecode` fallback from `"ko-min-token"`), fix `handleLogout` to clear `sessionStorage` + `setAuthToken(null)`, display actual user name/role in sidebar, and hide `/accounts` when `role !== "superAdmin"`.

### Step 3: Dashboard `/unauthorized` Route, 403 Handling & Account Modals (`ko-min-dashboard`)
- `src/pages/Home.jsx`: Register `<Route path="/unauthorized" element={<UnauthorizedPage />} />`.
- `src/components/utli/401Page.jsx`: Add a "Back to Dashboard" button alongside "Back to Login" so an authenticated `admin` hitting a `superAdmin`-only route isn't forced to re-login.
- `src/components/accounts/Accounts.jsx` & `src/pages/UserManagement.jsx`: Navigate to `/unauthorized` on HTTP `403` (and `/login` on `401`) inside `catch`.
- `src/components/accounts/AddStaffModal.jsx`, `AccUpdateModel.jsx`, `DeleteModal.jsx`: Fix `department` initialization (`user?.role || ""`), optional chaining on responses, modal title, and clearing delete confirmation input.

### Step 4: Live Verification
- Run `npm run build` in `ko-min-dashboard` to verify zero Vite/JSX build errors.
- Start backend (`:8000` on `komin_c1_test`) and dashboard (`:5173`) and verify via browser subagent:
  - `superAdmin`: `/`, `/orders`, `/users`, `/accounts` all succeed (`200 OK`), edit staff name without changing role succeeds, Logout truly clears session and blocks `/` return.
  - `admin`: `/orders` and `/users` succeed (`200 OK`), `"Admin Accounts"` nav item is hidden, direct `/accounts` navigation redirects cleanly to `/unauthorized` (no blank page).
