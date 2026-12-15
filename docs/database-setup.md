# Neon Postgres Setup

Neon Postgres is the sole supported target database. The current resume API uses PostgreSQL via the `pg` package. This guide covers Neon configuration; it does not provision a Neon project for you.

## Requirements

- A Neon project and reachable Postgres endpoint.
- A database role allowed to create the schema during initial setup and to read/write records at runtime.
- `psql` if applying the schema from a terminal, or access to the Neon SQL Editor.

The application accepts `DATABASE_URL` (preferred) or the legacy `POSTGRES_URL`. Set the Neon pooled connection string as server-side `DATABASE_URL` for runtime traffic. It must not be prefixed with `NEXT_PUBLIC_`, committed, or exposed to browser code. Keep it in the ignored local `.env` file for development and in Netlify's server-side environment configuration for deployments:

```dotenv
DATABASE_URL=******NEON_POOLED_HOST/DATABASE?sslmode=require
```

Use the pooled URL supplied by Neon for application traffic. Use the direct (non-pooled) Neon URL for applying schema changes and migrations; do not use the pooled URL for migration commands. Do not commit the real value or paste it into issue reports or chat. The application reads `.env` through Next.js when it starts; restart the dev server after changing it.

## Create the Schema

Apply [`database/schema.sql`](../database/schema.sql) to a new Neon database. From a shell where the direct Neon connection string is available as `DATABASE_URL_UNPOOLED`, run:

```sh
psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f database/schema.sql
```

Alternatively, open `database/schema.sql` in the Neon SQL Editor and execute the whole file. The file creates the tables, constraints, and indexes used by the current API. It is an initial bootstrap, not a versioned migration system. Put future schema changes in reviewed, ordered migration files rather than editing a deployed schema by hand.

The API connects with TLS enabled and currently sets `rejectUnauthorized: false` in [`src/lib/db.ts`](../src/lib/db.ts). Review certificate verification before production; this setting encrypts the connection but does not verify the server certificate.

## Verify the Connection

1. Set Neon `DATABASE_URL` in `.env` and restart `npm run dev`.
2. Open `http://localhost:9002/editor/new` once. The middleware creates the anonymous session cookie used to own drafts.
3. Check the read-only resume-list endpoint with that browser session at `http://localhost:9002/api/resumes`. An empty database should return `[]`; a database/configuration problem should be visible in the server log.
4. To test persistence, fill and review a resume, then choose **Generate with AI**. This creates a draft and calls the configured AI providers; generation can incur provider usage charges. Do not use this as a database-only smoke test.

For curl-based checks, first save the cookie from a page request and then reuse it for the API request:

```sh
curl -sS -c /tmp/frankieresume-cookies.txt http://localhost:9002/editor/new -o /dev/null
curl -i -b /tmp/frankieresume-cookies.txt http://localhost:9002/api/resumes
```

The first API request without a cookie may return `401` while middleware issues the session cookie. Retry with the cookie; a server log mentioning missing database configuration means the server was started without a supported PostgreSQL connection setting.

## Current Data Lifecycle

- New drafts are inserted with `expires_at = NOW() + INTERVAL '1 day'`.
- List and ownership queries exclude expired or soft-deleted records.
- Generation and edit operations append to `resume_versions` and move `resumes.current_version_id` to the new version.
- Current API updates do not extend `expires_at`, and no scheduled job physically deletes expired records. The 24-hour value is therefore an access-expiry filter, not a complete cleanup system.
- Neon Postgres is the only supported persistence target. Firebase/Firestore and Google Cloud SQL are not supported architecture alternatives.
- The application code still has an unrestricted in-memory fallback when database URLs are absent and Cloud SQL connector support; restrict memory mode to explicit tests and remove Cloud SQL in the tracked Neon-only implementation work before production.

Before production, define and test a retention cleanup job, verify Neon backup/deletion settings, restrict in-memory database use to explicit tests, and complete the Firebase Auth/Storage removal and Neon Managed Auth migration.
