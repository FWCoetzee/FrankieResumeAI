import test from 'node:test';
import assert from 'node:assert/strict';

import { getDb } from './db';

test('getDb falls back to an in-memory PostgreSQL database when no valid env vars are configured', async () => {
  const previousEnv = { ...process.env };
  const globalForDb = globalThis as typeof globalThis & { __frankieDbPoolPromise?: Promise<unknown> };
  const previousPromise = globalForDb.__frankieDbPoolPromise;

  try {
    globalForDb.__frankieDbPoolPromise = undefined;
    process.env.POSTGRES_URL = 'neondb_owner:invalid-without-scheme';
    delete process.env.DATABASE_URL;
    delete process.env.CLOUD_SQL_CONNECTION_NAME;
    delete process.env.DB_USER;
    delete process.env.DB_PASSWORD;
    delete process.env.DB_NAME;

    const db = await getDb();
    const result = await db.query('SELECT 1 AS ok');

    assert.deepEqual(result.rows, [{ ok: 1 }]);
    await db.end();
  } finally {
    globalForDb.__frankieDbPoolPromise = previousPromise;
    process.env = previousEnv;
  }
});
