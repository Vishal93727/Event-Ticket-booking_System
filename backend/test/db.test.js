const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { createPool, initializeDatabase } = require('../src/db');

test('falls back to a persistent local database when PostgreSQL is unavailable', async () => {
  const dataPath = path.join(await mkdtemp(path.join(tmpdir(), 'event-ticket-db-')), 'events.sqlite');
  const userId = '8e41c153-933d-4c64-8aed-dc6b7b7daaa1';
  let pool;

  try {
    pool = await createPool('postgresql://postgres:wrong@127.0.0.1:1/postgres', dataPath);
    assert.equal(pool.mode, 'local');
    await initializeDatabase(pool);
    await pool.query(
      'INSERT INTO users (id, name, email) VALUES ($1, $2, $3)',
      [userId, 'Test Organizer', 'test@example.com'],
    );
    await pool.end();

    pool = await createPool(undefined, dataPath);
    await initializeDatabase(pool);
    const result = await pool.query('SELECT name FROM users WHERE id=$1', [userId]);
    assert.equal(result.rows[0].name, 'Test Organizer');
  } finally {
    if (pool) await pool.end();
    await rm(path.dirname(dataPath), { recursive: true, force: true });
  }
});