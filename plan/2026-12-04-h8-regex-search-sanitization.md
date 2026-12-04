# Plan: Fix H8 — Prevent ReDoS & Regex Injection in Search Endpoints

- **Date:** 2026-12-04
- **Reference:** `CODE_REVIEW.md` — High Issue H8
- **Target Backend Repo:** `C:\Users\PC\Desktop\Komin\ko_min_ecommerce_api`
- **Client Repos Checked:**
  - `C:\Users\PC\Desktop\Komin\ecommerce-app` (inspected — `services/stocks/getStocks.js`)
  - `C:\Users\PC\Desktop\Komin\ko-min-dashboard` (inspected — `src/api/chatApi/getConversations.js`)

---

## 1. Problem Summary (H8)

Raw user-supplied search query strings are passed directly into MongoDB `$regex` / `new RegExp(...)` in four places—including two **unauthenticated public** endpoints:
1. `src/controllers/stock.controller.js:642-657` (`searchByCategory` — `GET /api/v1/stocks/search`, public)
2. `src/controllers/stockFilter.controller.js:41-48` (`getAdvancedStockFilter` — `GET /api/v1/stocks/filter/advanced`, public; `category` also lacks a string type check)
3. `src/controllers/conversation.controller.js:132-139` (`getAllConversations` — admin)
4. `src/controllers/conversation.controller.js:338-344` (`searchUsersForChat` — admin)

**Risks:**
- **ReDoS:** Evil patterns like `(a+)+$` or `([a-zA-Z]+)*$` can stall MongoDB / CPU on public unauthenticated endpoints.
- **500 Crash on Valid Product/Phone Searches:** Characters like `(`, `[`, `+` (e.g., `"M4 (3mm"`, `"C++"`, `"+959"`) throw `Invalid regular expression` syntax errors.
- **Type Confusion / Operator Injection:** Non-string query params (`?query[$ne]=1` or `?category[$ne]=foo`) pass objects/arrays into Mongoose filters.

---

## 2. Cross-Repo Compatibility Check

- **Mobile App (`ecommerce-app`):** `services/stocks/getStocks.js:67` calls `GET /api/v1/stocks/filter/advanced` with plain string `category` and `name`. **No changes required** (and searches containing `+`, `(`, `.` will stop throwing 500s).
- **Admin Dashboard (`ko-min-dashboard`):** `src/api/chatApi/getConversations.js:7` passes `search` as a plain query string. **No changes required** (and `+959...` phone searches will work cleanly).

---

## 3. Detailed Backend Changes (`ko_min_ecommerce_api`)

### Step 1: Create Shared Regex Sanitization Utility
- **File:** `src/utils/regex.utils.js` (new file)
- **Exports:**
  - `MAX_SEARCH_LENGTH = 100`
  - `escapeRegex(value)`: escapes `[.*+?^${}()|[\]\\]` with `\\$&`.
  - `buildSafeSearchRegex(input, maxLength = MAX_SEARCH_LENGTH)`:
    - Rejects non-string inputs or strings exceeding `maxLength`? Wait — handle cleanly:
      - Validate `typeof input === "string"`.
      - Trim whitespace; if empty, return `null`.
      - If trimmed length > `maxLength` (100), either cap with `.slice(0, maxLength)` or throw `CustomError(400, ...)` — throwing `CustomError(400, "Search query must be at most 100 characters.")` (or capping? Wait: rejecting `typeof input !== "string"` or `length > 100` with `400` makes abuse explicit, while `escapeRegex` makes all <=100 char literal queries safe!). Wait: let's provide a helper `parseSearchTerm(input, fieldName = "query", maxLength = 100)` that:
        - Returns `null` if `input === undefined` or `input === ""` (when optional).
        - Throws `CustomError(400, \`Invalid ${fieldName} parameter.\`)` if `typeof input !== "string"`.
        - Trims; if empty after trim returns `null`.
        - Throws `CustomError(400, \`${fieldName} must not exceed ${maxLength} characters.\`)` if `trimmed.length > maxLength`.
        - Returns `{ raw: trimmed, escaped: escapeRegex(trimmed), regex: new RegExp(escapeRegex(trimmed), "i") }`.

### Step 2: Update Public Stock Search (`stock.controller.js`)
- **File:** `src/controllers/stock.controller.js` (`searchByCategory`, lines 642–674)
- **Changes:**
  - Parse `req.query.query` via `parseSearchTerm(req.query.query, "query")`.
  - If `null` (missing/blank), return `400` (`"Query parameter 'query' is required"`).
  - Use `escaped` (in `{ $regex: escaped, $options: "i" }`) for `category` and `name`, and `regex` (`new RegExp(escaped, "i")`) for `tags: { $in: [regex] }`.

### Step 3: Update Public Advanced Stock Filter (`stockFilter.controller.js`)
- **File:** `src/controllers/stockFilter.controller.js` (`getAdvancedStockFilter`, lines 14–70)
- **Changes:**
  - Validate `category` when present: if `typeof category !== "string"`, return `400` (`"Invalid category parameter."`), and trim it.
  - Parse `name` via `parseSearchTerm(name, "name")`; when present, set `filter.name = { $regex: parsed.escaped, $options: "i" }`.

### Step 4: Update Admin Conversation & User Search (`conversation.controller.js`)
- **File:** `src/controllers/conversation.controller.js`
- **Changes:**
  - Lines 131–147 (`getAllConversations`): parse `search` via `parseSearchTerm(search, "search")`; if present, use `{ $regex: parsed.escaped, $options: "i" }` for `userName` and `phoneNumber`.
  - Lines 338–344 (`searchUsersForChat`): parse `search` via `parseSearchTerm(search, "search")`; if present, use `{ $regex: parsed.escaped, $options: "i" }` for `userName`, `phoneNumber`, `email`.

---

## 4. Verification Plan

1. **Syntax check:** `node --check` on `src/utils/regex.utils.js`, `src/controllers/stock.controller.js`, `src/controllers/stockFilter.controller.js`, `src/controllers/conversation.controller.js`.
2. **HTTP Integration Tests (`app.js` + `komin_c1_test`):**
   - Seed temporary stock with special regex characters in its name/tags (e.g., `"M4 (3mm) +Nut"`).
   - **Public `/api/v1/stocks/search`:**
     - `?query=(` → `200` (no 500 crash!)
     - `?query=(a+)+$` → `200` (fast literal match, no ReDoS)
     - `?query=M4 (3mm)` → `200` and matches `"M4 (3mm) +Nut"`
     - `?query=` + 101 chars → `400`
     - `?query[$ne]=1` (non-string object) → `400`
   - **Public `/api/v1/stocks/filter/advanced`:**
     - `?saleType=regular&name=(` → `200` (no crash)
     - `?saleType=regular&name=+Nut` → `200` and matches `"M4 (3mm) +Nut"`
     - `?saleType=regular&category[$ne]=foo` → `400`
     - `?saleType=regular&name=` + 101 chars → `400`
   - **Admin `/api/v1/conversations` & `/api/v1/conversations/users`:**
     - Search with `?search=(` and `?search=+959` as `admin` → `200` (no crash)
     - Search with > 100 chars or object param → `400`
   - Clean up temporary stock/user records after test run.
