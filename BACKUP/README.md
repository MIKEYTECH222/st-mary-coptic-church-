# Pre-Next.js Backup — 2026-12-21

This branch is a safety snapshot. Do not delete it while migrating the frontend.

## GitHub source backup
- Branch: `backup/pre-nextjs-2026-12-21`
- Original `main` commit captured: `781791436a62d29d163cb47b71fb111d2d379543`
- This branch preserves the complete source tree and Git history up to that commit.
- The three deployed Supabase Edge Functions were also copied under `BACKUP/edge-functions/`:
  - `chat-push`
  - `liturgy-push-reminders`
  - `notification-push`

## Supabase database snapshot
- Project ref: `gqbtgkshqjvohezbedcz`
- Snapshot schema inside the existing database: `pre_nextjs_backup_20261221`
- Captured: `2026-12-21 00:27:49 UTC`
- Contains 59 backup tables: 58 data-table copies plus `snapshot_metadata`.
- Verified copied data: 4,910 rows across the copied tables.
- Included all `public` tables, `auth.users`, `auth.identities`, and Storage bucket/object metadata.
- `snapshot_metadata` stores column definitions, constraints, indexes, RLS policies, triggers, public/private function definitions, views, extensions, public sequences, and migration history.
- Access to the backup schema was revoked from `anon` and `authenticated`; verification confirmed neither role can use it.

## Important limitations
- This is an in-database safety copy, not an off-site PostgreSQL dump. The project is on the Supabase Free plan, which does not include automatic daily database backups.
- Storage object metadata is copied, but the actual bytes of uploaded files are not duplicated by this SQL snapshot. The original Storage objects remain in the live project and must not be deleted or migrated until separately exported.
- Supabase secrets and environment variable values are deliberately not included. They remain in the current project.
- Keep the existing Supabase project and Storage buckets unchanged during the Next.js frontend migration. The new frontend should connect to this same project first; do not migrate the database or uploaded files as part of the initial framework change.

## Restore notes
- The GitHub source can be restored by using this branch or checking out the captured original commit.
- Database rows are preserved as table copies in `pre_nextjs_backup_20261221`; metadata is stored in `pre_nextjs_backup_20261221.snapshot_metadata`.
- A full disaster-recovery restore requires a separate logical database export plus a copy of Storage object bytes.
