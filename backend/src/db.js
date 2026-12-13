const { Pool } = require('pg');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  event_start TIMESTAMP,
  event_end TIMESTAMP,
  venue TEXT NOT NULL,
  sales_start TIMESTAMP,
  sales_end TIMESTAMP,
  status TEXT NOT NULL,
  organizer_id UUID REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ticket_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  price DOUBLE PRECISION NOT NULL,
  description TEXT,
  total_available INTEGER,
  event_id UUID REFERENCES events(id),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL,
  ticket_type_id UUID REFERENCES ticket_types(id),
  purchaser_id UUID REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS qr_codes (
  id UUID PRIMARY KEY,
  status TEXT NOT NULL,
  value TEXT NOT NULL,
  ticket_id UUID REFERENCES tickets(id),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ticket_validations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL,
  validation_method TEXT NOT NULL,
  ticket_id UUID REFERENCES tickets(id),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_attending_events (
  user_id UUID NOT NULL REFERENCES users(id),
  event_id UUID NOT NULL REFERENCES events(id),
  PRIMARY KEY (user_id, event_id)
);
CREATE TABLE IF NOT EXISTS user_staffing_events (
  user_id UUID NOT NULL REFERENCES users(id),
  event_id UUID NOT NULL REFERENCES events(id),
  PRIMARY KEY (user_id, event_id)
);
CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_ticket_types_event_id ON ticket_types(event_id);
CREATE INDEX IF NOT EXISTS idx_tickets_purchaser_id ON tickets(purchaser_id);
CREATE INDEX IF NOT EXISTS idx_tickets_ticket_type_id ON tickets(ticket_type_id);
`;

const localSchema = schema
  .replace(/\bUUID\b/g, 'TEXT')
  .replace(/\bDOUBLE PRECISION\b/g, 'REAL')
  .replace(/\bTIMESTAMP\b/g, 'TEXT')
  .replace(/ DEFAULT gen_random_uuid\(\)/g, '')
  .replace(/DEFAULT now\(\)/g, 'DEFAULT CURRENT_TIMESTAMP');

function localQuery(database, text, values = []) {
  let nextPlaceholder = Math.max(0, ...[...text.matchAll(/\$(\d+)/g)].map((match) => Number(match[1])));
  const expandedValues = new Map();
  let sql = text.replace(/([\w.]+)\s*=\s*ANY\(\$(\d+)::uuid\[\]\)/gi, (_match, column, index) => {
    const array = values[Number(index) - 1] || [];
    if (!array.length) return `${column} IN (NULL)`;
    const placeholders = array.map((value) => {
      nextPlaceholder += 1;
      expandedValues.set(nextPlaceholder, value);
      return `$${nextPlaceholder}`;
    });
    return `${column} IN (${placeholders.join(', ')})`;
  });

  sql = sql
    .replace(/::(?:int|integer)\b/gi, '')
    .replace(/\s+FOR UPDATE(?:\s+OF\s+[\w]+)?/gi, '')
    .replace(/\bnow\(\)/gi, 'CURRENT_TIMESTAMP');

  const parameters = [];
  sql = sql.replace(/\$(\d+)/g, (_match, index) => {
    const parameterIndex = Number(index);
    parameters.push(expandedValues.has(parameterIndex)
      ? expandedValues.get(parameterIndex)
      : values[parameterIndex - 1]);
    return '?';
  });

  if (/^\s*(BEGIN|COMMIT|ROLLBACK)\b/i.test(sql)) {
    database.exec(sql);
    return { rows: [], rowCount: 0 };
  }

  const statement = database.prepare(sql);
  if (/\bRETURNING\b/i.test(sql) || /^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql)) {
    const rows = statement.all(...parameters);
    return { rows, rowCount: rows.length };
  }

  const result = statement.run(...parameters);
  return { rows: [], rowCount: Number(result.changes) };
}

async function createLocalPool(dataPath = process.env.LOCAL_DB_PATH || './data/events.sqlite') {
  const { DatabaseSync } = require('node:sqlite');
  if (dataPath !== ':memory:') await mkdir(path.dirname(path.resolve(dataPath)), { recursive: true });
  const database = new DatabaseSync(dataPath);
  database.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

  return {
    mode: 'local',
    query: (text, values) => localQuery(database, text, values),
    exec: (text) => database.exec(text),
    end: () => database.close(),
  };
}

async function createPool(connectionString = process.env.DATABASE_URL, localPath) {
  if (connectionString) {
    const pool = new Pool({ connectionString, connectionTimeoutMillis: 2500 });
    try {
      await pool.query('SELECT 1');
      pool.mode = 'postgres';
      return pool;
    } catch (error) {
      await pool.end();
      console.warn(`PostgreSQL unavailable (${error.message}); using local database.`);
    }
  }
  return createLocalPool(localPath);
}

async function initializeDatabase(pool) {
  if (pool.mode === 'local') {
    await pool.exec(localSchema);
    const columns = await pool.query('PRAGMA table_info(users)');
    if (!columns.rows.some((column) => column.name === 'password_hash')) {
      await pool.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
    }
  } else {
    await pool.query(schema);
    await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT');
  }
}

async function inTransaction(pool, callback) {
  if (pool.mode === 'local') {
    pool.exec('BEGIN IMMEDIATE');
    try {
      const result = await callback(pool);
      pool.exec('COMMIT');
      return result;
    } catch (error) {
      pool.exec('ROLLBACK');
      throw error;
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { createPool, createLocalPool, initializeDatabase, inTransaction };