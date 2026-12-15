# FrankieResumeAI

This repository contains Frankie Resume AI, an AI-assisted resume builder.

The target database is Neon Postgres. Set a server-side `DATABASE_URL` and apply the schema before using resume persistence. See the [database setup guide](docs/database-setup.md). The Neon-only migration, including Firebase removal and Neon Managed Auth rollout, is tracked in the product requirements audit and is not yet complete in the application code.
