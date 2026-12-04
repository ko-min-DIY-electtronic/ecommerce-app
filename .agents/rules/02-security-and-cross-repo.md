# Security and Cross-Repo Rules

- **Never Leave Admin or Write Routes Unprotected:** All privileged or mutating endpoints must explicitly enforce `protect` and `permissionGranted(...)` (with `return next(...)` on failure).
- **Verify Shared Endpoints Before Restricting Roles:** Before restricting an endpoint such as `POST /api/v1/admin/validate`, check all clients (`ecommerce-app/services/` and the Admin Dashboard) so regular customer (`user`) or staff (`admin`, `staff`) sessions are not broken by unexpected `401`/`403` responses.
- **No Secrets or PII in Logs:** Never log API keys (`APP_KEY`), JWT secrets, passwords, OTPs, or full payment signing strings.
- **Server-Side Authority:** Never trust client-submitted prices, totals, delivery fees, or roles (`role` on public signup).
- **Explain Cross-App Impact:** Whenever a backend change affects request headers, status codes, roles, or response schemas, explicitly document whether `ecommerce-app` and the Admin Dashboard require updates.
