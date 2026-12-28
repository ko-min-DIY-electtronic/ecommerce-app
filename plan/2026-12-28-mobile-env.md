# Keep the mobile environment file local

2026-12-28

- On the current checkout branch, remove the root `.env` from the Git index and ignore it for future commits. Preserve its local contents and all application settings.
- Keep the existing EAS exclusions. Leave other branches and history intact.
- Verify the staged paths, local file integrity, ignore rule and remote branch tip. Keep the local API change out of the commit.
