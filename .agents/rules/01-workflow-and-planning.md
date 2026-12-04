# Workflow and Planning Rules

- **Dated Plans Required:** Keep all implementation and fix plans inside `plan/` using the naming convention `YYYY-MM-DD-<short-slug>.md` (e.g., `plan/2026-12-04-c1-admin-auth-fix.md`).
- **Plan Before Code:** Do not start editing source code for a security or architectural fix until the plan is written and reviewed/approved.
- **Scope Discipline:** Implement only what is in the current approved step. Track dependencies explicitly (e.g., if fixing a route guard requires fixing `protect` early returns first).
- **Documentation Integrity:** Preserve existing comments and docstrings unrelated to the current change.
