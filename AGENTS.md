# Project Instructions (`AGENTS.md`)

This repository (`ecommerce-app`) is the Expo / React Native mobile client for the **Ko Min E-Commerce** platform, working alongside the backend API (`../ko_min_ecommerce_api`) and the Admin Dashboard.

## Repository Context

- **Mobile App (this repo):** Expo Router, React Native, TypeScript/JavaScript, Zustand (`store/`), Axios (`services/api.ts`), Socket.IO client (`services/chat/socket.js`).
- **Backend API (`../ko_min_ecommerce_api`):** Node.js (ESM), Express 5, MongoDB/Mongoose, JWT authentication, Socket.IO, KBZPay integration.
- **Admin Dashboard:** Consumes the same `/api/v1/*` backend endpoints (not stored inside this workspace).

## Core Operating Rules

1. **Follow workspace rules** in `.agents/rules/*.md`.
2. **Plan before fixing:** Every bug fix, security patch, or feature change must have a dated plan file inside `plan/` (`YYYY-MM-DD-<topic>.md`) before implementation begins.
3. **Cross-repo contract safety:** Before modifying any backend route, middleware, payload shape, or auth policy in `ko_min_ecommerce_api`, inspect callers in `ecommerce-app` (`services/`, `store/`, `app/`) and identify any required changes in the Admin Dashboard.
4. **Minimal, targeted diffs:** Do not refactor unrelated files or remove existing comments/docstrings unless asked.
5. **Verification:** Always verify changes after edits (run lint/typecheck/tests where available, and report exact observed results).
