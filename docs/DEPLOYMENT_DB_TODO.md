# Neon Database Deployment Checklist

This checklist replaces the retired Google Cloud SQL deployment plan. Neon Postgres is the sole supported application database.

## Production setup

- [ ] Select or create the approved Neon project and production branch.
- [ ] Configure the pooled Neon URL as server-side `DATABASE_URL` for application traffic.
- [ ] Configure the direct Neon URL as `DATABASE_URL_UNPOOLED` for schema migrations.
- [ ] Apply reviewed schema/migrations to the production branch using the direct URL.
- [ ] Verify `resumes`, `resume_versions`, payment, AI usage, support, and admin audit tables and indexes.
- [ ] Configure backup/recovery expectations and data retention with the production plan.
- [ ] Add a deployment health check that fails when Neon is unreachable or the required schema is missing.
- [ ] Remove the Google Cloud SQL connector and production in-memory fallback from the application.
- [ ] Restrict the in-memory database to explicit local/test use and verify schema parity in tests.
- [ ] Complete Firebase service removal and migrate creator-admin authentication to Neon Managed Auth before claiming a Firebase-free deployment.

Never commit database URLs or paste them into issue reports or chat. Do not use pooled connections for schema migrations.
