/**
 * End-to-end HTTP tests: real Express app on an ephemeral port, real SQLite (in memory),
 * driven with Node's built-in fetch. Requires `npm install` (express).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createDb } = require('../../src/ticketnest-legacy/db');
const { createServices } = require('../../src/ticketnest-legacy/services');
const { createApp } = require('../../src/ticketnest-legacy/app');
const { fakeClock, validEvent } = require('./helpers');

let server; let base; let clock;

before(async () => {
  clock = fakeClock();
  const services = createServices({ db: createDb(':memory:'), clock, secret: 'test-secret', adminEmails: ['admin@example.com'] });
  server = createApp(services).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function call(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function signUp(name, email) {
  await call('POST', '/api/auth/register', { body: { name, email, password: 'password123' } });
  return (await call('POST', '/api/auth/login', { body: { email, password: 'password123' } })).body.token;
}

test('register then login returns 201 / 200 and a token', async () => {
  const reg = await call('POST', '/api/auth/register', { body: { name: 'Zed', email: 'zed@example.com', password: 'password123' } });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.passwordHash, undefined);
  const login = await call('POST', '/api/auth/login', { body: { email: 'zed@example.com', password: 'password123' } });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);
  assert.equal((await call('POST', '/api/auth/login', { body: { email: 'zed@example.com', password: 'bad-bad-bad' } })).status, 401);
  assert.equal((await call('POST', '/api/auth/register', { body: { name: 'Zed', email: 'zed@example.com', password: 'password123' } })).status, 409);
});

test('protected routes reject missing or invalid tokens', async () => {
  assert.equal((await call('GET', '/api/events')).status, 401);
  assert.equal((await call('GET', '/api/events', { token: 'junk' })).status, 401);
  assert.equal((await call('GET', '/api/bookings/me')).status, 401);
});

test('only admins can create, update, delete events and add seats', async () => {
  const user = await signUp('Una', 'una@example.com');
  const admin = await signUp('Ada', 'admin@example.com');
  assert.equal((await call('POST', '/api/events', { token: user, body: validEvent({ code: 'X1' }) })).status, 403);
  const created = await call('POST', '/api/events', { token: admin, body: validEvent({ code: 'X1' }) });
  assert.equal(created.status, 201);
  const id = created.body.event.id;
  assert.equal((await call('POST', '/api/events', { token: admin, body: validEvent({ code: 'X1' }) })).status, 409);
  assert.equal((await call('PUT', `/api/events/${id}`, { token: user, body: { price: 1 } })).status, 403);
  assert.equal((await call('PUT', `/api/events/${id}`, { token: admin, body: { price: 30 } })).body.event.price, 30);
  assert.equal((await call('POST', `/api/events/${id}/add-seats`, { token: user, body: { seats: 5 } })).status, 403);
  assert.equal((await call('POST', `/api/events/${id}/add-seats`, { token: admin, body: { seats: 50 } })).body.event.seatsAvailable, 150);
  assert.equal((await call('DELETE', `/api/events/${id}`, { token: user })).status, 403);
  assert.equal((await call('DELETE', `/api/events/${id}`, { token: admin })).status, 204);
  assert.equal((await call('DELETE', `/api/events/${id}`, { token: admin })).status, 404);
});

test('list and search return upcoming events', async () => {
  const admin = await signUp('Ada2', 'admin@example.com');
  await call('POST', '/api/events', { token: admin, body: validEvent({ code: 'S1', name: 'Jazz Club', category: 'concert', price: 10 }) });
  const list = await call('GET', '/api/events', { token: admin });
  assert.equal(list.status, 200);
  assert.ok(list.body.events.some((e) => e.code === 'S1'));
  const found = await call('GET', '/api/events/search?name=jazz&maxPrice=15', { token: admin });
  assert.deepEqual(found.body.events.map((e) => e.code), ['S1']);
  assert.equal((await call('GET', '/api/events/search?minPrice=abc', { token: admin })).status, 400);
});

test('admin event dashboard includes past events and is admin-only', async () => {
  clock.set('2030-02-15T00:00:00Z');
  try {
    const admin = await signUp('Ada4', 'admin@example.com');
    const user = await signUp('Uma', 'uma-dashboard@example.com');
    await call('POST', '/api/events', {
      token: admin,
      body: validEvent({ code: 'PAST1', startsAt: '2030-02-01T10:00:00Z' }),
    });

    const allEvents = await call('GET', '/api/admin/events', { token: admin });
    assert.equal(allEvents.status, 200);
    assert.ok(allEvents.body.events.some((event) => event.code === 'PAST1'));
    assert.equal((await call('GET', '/api/admin/events', { token: user })).status, 403);
  } finally {
    clock.set('2030-01-01T00:00:00Z');
  }
});

test('booking flow: book, list mine, cancel, and error cases', async () => {
  const admin = await signUp('Ada3', 'admin@example.com');
  const alice = await signUp('Alice', 'alice-api@example.com');
  const bob = await signUp('Bob', 'bob-api@example.com');
  const ev = (await call('POST', '/api/events', { token: admin, body: validEvent({ code: 'B1', seatsAvailable: 5, price: 20 }) })).body.event;

  assert.equal((await call('POST', `/api/events/${ev.id}/book`, { token: alice, body: { tickets: 0 } })).status, 400);
  assert.equal((await call('POST', `/api/events/${ev.id}/book`, { token: alice, body: { tickets: 6 } })).status, 400);
  const booked = await call('POST', `/api/events/${ev.id}/book`, { token: alice, body: { tickets: 2 } });
  assert.equal(booked.status, 201);
  assert.equal(booked.body.booking.totalPrice, 40);

  const mine = await call('GET', '/api/bookings/me', { token: alice });
  assert.equal(mine.body.bookings.length, 1);
  assert.equal((await call('GET', '/api/bookings/me', { token: bob })).body.bookings.length, 0);

  const id = booked.body.booking.id;
  assert.equal((await call('POST', `/api/bookings/${id}/cancel`, { token: bob })).status, 403);
  assert.equal((await call('POST', `/api/bookings/${id}/cancel`, { token: alice })).body.booking.status, 'cancelled');
  assert.equal((await call('POST', `/api/bookings/${id}/cancel`, { token: alice })).status, 409);
  assert.equal((await call('POST', '/api/events/9999/book', { token: alice, body: { tickets: 1 } })).status, 404);
});

test('malformed JSON and unknown routes give clean JSON errors', async () => {
  const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).error);
  assert.equal((await call('GET', '/api/nope')).status, 404);
});
