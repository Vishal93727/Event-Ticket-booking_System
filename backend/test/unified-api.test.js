const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { createTicketNestLegacyApi } = require('../src/ticketnest-legacy');

let server;
let baseUrl;
let legacyApi;
let dataDirectory;

before(async () => {
  dataDirectory = await mkdtemp(path.join(tmpdir(), 'ticketnest-unified-'));
  process.env.TICKETNEST_DB_PATH = path.join(dataDirectory, 'ticketnest.sqlite');
  process.env.JWT_SECRET = 'unified-api-test-secret-123456';
  legacyApi = createTicketNestLegacyApi();

  const pool = {
    async query(sql) {
      if (sql.includes('count(*)')) return { rows: [{ count: 0 }], rowCount: 1 };
      if (sql.includes('FROM events')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  server = createApp({
    pool,
    verifyToken: async () => { throw new Error('Invalid token'); },
    legacyApp: legacyApi.app,
  }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  legacyApi.close();
  await rm(dataDirectory, { recursive: true, force: true });
  delete process.env.TICKETNEST_DB_PATH;
  delete process.env.JWT_SECRET;
});

test('one server routes TicketNest booking and platform discovery APIs', async () => {
  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Uma User', email: 'uma@example.com', password: 'strongpass8' }),
  });
  assert.equal(registration.status, 201);

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'uma@example.com', password: 'strongpass8' }),
  });
  const credentials = await login.json();
  assert.equal(login.status, 200);

  const bookings = await fetch(`${baseUrl}/api/bookings/me`, {
    headers: { Authorization: `Bearer ${credentials.token}` },
  });
  assert.equal(bookings.status, 200);
  assert.deepEqual((await bookings.json()).bookings, []);

  const publishedEvents = await fetch(`${baseUrl}/api/v1/published-events`);
  assert.equal(publishedEvents.status, 200);
  assert.deepEqual((await publishedEvents.json()).content, []);
});