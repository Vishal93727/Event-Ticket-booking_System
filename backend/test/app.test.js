const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { createApp } = require('../src/app');

let server;
let baseUrl;
const users = new Map();

before(async () => {
  const pool = {
    async query(sql, values = []) {
      if (sql.includes('SELECT id FROM users WHERE lower(email)')) {
        const user = users.get(values[0].toLowerCase());
        return { rows: user ? [{ id: user.id }] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.includes('SELECT id, name, email, password_hash FROM users')) {
        const user = users.get(values[0].toLowerCase());
        return { rows: user ? [user] : [], rowCount: user ? 1 : 0 };
      }
      if (sql.includes('INSERT INTO users')) {
        const [id, name, email, password_hash] = values;
        users.set(email.toLowerCase(), { id, name, email, password_hash });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('count(*)')) return { rows: [{ count: 1 }] };
      if (sql.includes('FROM events')) {
        return {
          rows: [{
            id: 'fe2f5425-0b2f-4fb9-9b54-7f6d4a0ed1e0',
            name: 'Community Concert',
            event_start: null,
            event_end: null,
            venue: 'Town Hall',
          }],
        };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  server = createApp({
    pool,
    verifyToken: async () => { throw new Error('Invalid token'); },
  }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('published events remain public and return Spring-compatible pagination', async () => {
  const response = await fetch(`${baseUrl}/api/v1/published-events?page=0&size=4`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.content[0].name, 'Community Concert');
  assert.equal(body.pageable.pageNumber, 0);
  assert.equal(body.pageable.pageSize, 4);
  assert.equal(body.totalElements, 1);
  assert.equal(body.totalPages, 1);
});

test('organizer event routes reject requests without a bearer token', async () => {
  const response = await fetch(`${baseUrl}/api/v1/events`);
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error, 'Authentication required');
});

test('invalid bearer tokens return 401', async () => {
  const response = await fetch(`${baseUrl}/api/v1/events`, {
    headers: { Authorization: 'Bearer invalid-token' },
  });
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error, 'Invalid access token');
});

test('attendees can register and sign in with a hashed password', async () => {
  const registration = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Uma User', email: 'uma@example.com', password: 'strongpass8' }),
  });
  const registered = await registration.json();

  assert.equal(registration.status, 201);
  assert.equal(registered.profile.preferred_username, 'Uma User');
  assert.notEqual(users.get('uma@example.com').password_hash, 'strongpass8');

  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'uma@example.com', password: 'strongpass8' }),
  });
  assert.equal(login.status, 200);

  const invalidLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'uma@example.com', password: 'wrongpass' }),
  });
  assert.equal(invalidLogin.status, 401);
});