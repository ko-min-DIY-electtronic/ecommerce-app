# Plan: Fix C1 — Admin Routes Authentication & Authorization

- **Date:** 2026-12-04
- **Reference:** `CODE_REVIEW.md` — Critical Issue C1 (plus tightly coupled dependency H1 and M8)
- **Target Backend Repo:** `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
- **Client Repos Checked:** `C:\Users\PC\Desktop\Komin\ecommerce-app` (inspected), Admin Dashboard (not in workspace — contract requirements documented below)

---

## 1. Problem Summary (C1)

In `ko_min_ecommerce_api/src/routes/admin.route.js` (lines 15–22), none of the `/admin/*` endpoints have `protect` or `permissionGranted` middleware. Any unauthenticated user on the internet can:
- `POST /api/v1/admin/signup` with `"role": "superAdmin"` and immediately obtain a `superAdmin` JWT.
- `PATCH /api/v1/admin/update-password/:accountId` to reset any admin's password without knowing the old password.
- `PATCH /api/v1/admin/:accountId` to change any admin's `role` or `name`.
- `GET /api/v1/admin` and `GET /api/v1/admin/:accountId` to list/inspect admin accounts.
- `PATCH /api/v1/admin/soft-delete/:accountId` to lock out real admins.

## 2. Critical Cross-App Discovery (`/api/v1/admin/validate`)

Before blindly locking down every route in `admin.route.js` to `superAdmin`:
- `ecommerce-app/services/auth/validateToken.ts` calls `POST /api/v1/admin/validate` on app launch (`store/authStore.ts:107`) using the logged-in customer's JWT (`role: "user"`).
- If `POST /api/v1/admin/validate` returns `401` or `403`, `ecommerce-app` immediately logs the customer out (`store/authStore.ts:122-125`).
- The Admin Dashboard may also call `POST /api/v1/admin/validate` for `admin` / `staff` / `superAdmin` roles.
- **Decision:** Keep `POST /api/v1/admin/validate` accessible to all valid authenticated roles (`user`, `admin`, `superAdmin`, `staff`). Do **NOT** put `permissionGranted("superAdmin")` on `/admin/validate`.

---

## 3. Detailed Backend Fix Plan (`ko_min_ecommerce_api`)

### Step 1: Fix `protect` early-return bug (H1 prerequisite)
- **File:** `src/controllers/administrationPolicy.controller.js`
- **Lines:** 14–18, 33–36
- **Change:** Add `return` before `next(...)` when `!token` and when `!user`:
  - `return next(new CustomError(401, "You are not logged in! Authentication required"));`
  - `return next(new CustomError(401, "The account does not exist"));`
- **Why:** Without `return`, applying `protect` to `admin.route.js` causes double `next()` calls and `jwt.verify(undefined)` exceptions.

### Step 2: Protect Admin Routes with `protect` and `permissionGranted("superAdmin")`
- **File:** `src/routes/admin.route.js`
- **Route matrix:**
  - `POST /admin/login` → Public (no auth middleware)
  - `POST /admin/validate` → Self-authenticating via `validateToken` (supports `"user"`, `"admin"`, `"superAdmin"`, `"staff"`). *(Note: optionally add `protect` or check `softDeleted`/`isBanned` inside `validateToken` so banned/deleted accounts fail validation.)*
  - `POST /admin/signup` → `protect, permissionGranted("superAdmin")`
  - `GET /admin` → `protect, permissionGranted("superAdmin")`
  - `GET /admin/:accountId` → `protect, permissionGranted("superAdmin")`
  - `PATCH /admin/:accountId` → `protect, permissionGranted("superAdmin")`
  - `PATCH /admin/update-password/:accountId` → `protect, permissionGranted("superAdmin")`
  - `PATCH /admin/soft-delete/:accountId` → `protect, permissionGranted("superAdmin")`
  - *(Optional if Dashboard allows admins/staff to change their own password)*: Add `PATCH /admin/change-password` → `protect, permissionGranted("admin", "superAdmin", "staff")` requiring `currentPassword`.

### Step 3: Harden `admin.controller.js`
- **File:** `src/controllers/admin.controller.js`
- **Changes:**
  1. **`updateUser` (lines 187–222):**
     - Prevent a `superAdmin` from changing their own `role` (`req.params.accountId === req.user._id.toString()` when `role !== undefined && role !== req.user.role`) to avoid accidental self-demotion/lockout.
     - Fetch `Admin.findById(accountId)` first; check `!admin` (404) and `admin.softDeleted` (401) properly (fixing the existing dead check `if (updateFields.softDeleted)` at line 203).
  2. **`updatePassword` (lines 95–103, fixes M8 alongside C1):**
     - Swap the null check order: check `if (!admin)` (404) **before** `if (admin.softDeleted)` (401).
  3. **`userSoftDelete` (lines 121–148):**
     - Prevent a `superAdmin` from soft-deleting their own account (`accountId === req.user._id.toString()`).
  4. **`validateToken` (lines 224–308):**
     - Reject soft-deleted admins (`admin.softDeleted`) and banned users (`user.isBanned`) with `401 { valid: false }`.
     - Remove `error: error.message` in the `else` catch block (Low #8) to avoid leaking internal error details.

### Step 4: Add a One-Off SuperAdmin Seed Script
- **File:** `scripts/seed-super-admin.js` (new file)
- **Behavior:**
  - Connects to MongoDB using existing env/DB config.
  - Reads initial `name` and `password` from env vars (`SEED_SUPERADMIN_NAME`, `SEED_SUPERADMIN_PASSWORD`) or CLI args (never hardcoded in source).
  - Refuses to overwrite or duplicate if a `superAdmin` already exists (idempotent).
  - Creates the `superAdmin` account with `role: "superAdmin"`.

---

## 4. Client Impact Assessment

### Mobile App (`ecommerce-app`)
- **Required Changes:** **None**, provided `POST /api/v1/admin/validate` remains usable by `role: "user"` tokens.
- **Files Verified:**
  - `services/api.ts:12` (`AUTH_EXEMPT_PATHS`)
  - `services/auth/validateToken.ts:38-40`
  - `store/authStore.ts:107-125`
- **Future Recommendation (Optional):** Introduce `/api/v1/auth/validate` for customer tokens in a later release while keeping `/api/v1/admin/validate` backward-compatible for older app builds.

### Admin Dashboard (Outside Workspace)
Check and update the Admin Dashboard for the following:
1. **Signup / Create Admin UI:** Public signup without an auth token will now return `401`. Only a logged-in `superAdmin` can create admin/staff accounts from inside the authenticated dashboard (passing `Authorization: Bearer <token>`). Initial `superAdmin` must be created via `scripts/seed-super-admin.js`.
2. **Admin Account Management Pages (List, Edit, Soft-Delete, Reset Password):**
   - Must send `Authorization: Bearer <token>` on all `/api/v1/admin*` calls.
   - Only `superAdmin` can access these endpoints; `admin` and `staff` users will receive `403 Forbidden`. Hide/guard admin-management navigation items in the dashboard UI when `role !== "superAdmin"`.
3. **Self-Service Password Change:** If `admin` or `staff` users can change their own password in the dashboard, point that form to a dedicated self-service endpoint (requiring `currentPassword`) instead of `/api/v1/admin/update-password/:accountId`.
4. **Session Validation:** Keep using `POST /api/v1/admin/validate` with the admin/staff/superAdmin Bearer token (continues to work without breaking).

---

## 5. Verification Checklist (After Implementing)

- [ ] `POST /api/v1/admin/signup` without token → `401`
- [ ] `POST /api/v1/admin/signup` with `"user"` or `"admin"`/`"staff"` token → `403`
- [ ] `POST /api/v1/admin/signup` with `"superAdmin"` token → `200` (creates account)
- [ ] `GET /api/v1/admin`, `GET /api/v1/admin/:id`, `PATCH /api/v1/admin/:id`, `PATCH /api/v1/admin/update-password/:id`, `PATCH /api/v1/admin/soft-delete/:id` without token → `401`, non-superAdmin → `403`, `superAdmin` → `200`
- [ ] `POST /api/v1/admin/login` with valid admin credentials → `200` with token
- [ ] `POST /api/v1/admin/validate` with customer (`user`) token → `200 { valid: true }` (mobile app stays logged in)
- [ ] `POST /api/v1/admin/validate` with `superAdmin`/`admin`/`staff` token → `200 { valid: true }`
- [ ] `POST /api/v1/admin/validate` with soft-deleted admin token → `401 { valid: false }`
- [ ] `scripts/seed-super-admin.js` creates first `superAdmin` cleanly and skips if already present
