const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildServices, validEvent } = require('./helpers');

test('create stores an event and returns it with an id', () => {
  const { events } = buildServices();
  const e = events.create(validEvent());
  assert.ok(e.id);
  assert.equal(e.code, 'CON-001');
  assert.equal(e.seatsAvailable, 100);
});

test('duplicate event code is rejected with a clear error', () => {
  const { events } = buildServices();
  events.create(validEvent());
  assert.throws(() => events.create(validEvent({ name: 'Other' })), { status: 409, message: /code.*already exists/i });
});

test('create validates every field', () => {
  const { events } = buildServices();
  for (const bad of [
    { code: '' }, { name: ' ' }, { venue: '' }, { category: '' }, { startsAt: 'not-a-date' },
    { price: -1 }, { price: 'abc' }, { seatsAvailable: -5 }, { seatsAvailable: 1.5 },
  ]) {
    assert.throws(() => events.create(validEvent(bad)), { status: 400 }, JSON.stringify(bad));
  }
});

test('list returns only upcoming events, soonest first', () => {
  const { events, clock } = buildServices();
  events.create(validEvent({ code: 'B', startsAt: '2030-03-01T10:00:00Z' }));
  events.create(validEvent({ code: 'A', startsAt: '2030-02-01T10:00:00Z' }));
  events.create(validEvent({ code: 'OLD', startsAt: '2029-12-01T10:00:00Z' }));
  assert.deepEqual(events.list().map((e) => e.code), ['A', 'B']);
  clock.set('2030-02-15T00:00:00Z');
  assert.deepEqual(events.list().map((e) => e.code), ['B']);
});

test('listAll includes past and upcoming events, soonest first', () => {
  const { events } = buildServices();
  events.create(validEvent({ code: 'B', startsAt: '2030-03-01T10:00:00Z' }));
  events.create(validEvent({ code: 'A', startsAt: '2030-02-01T10:00:00Z' }));
  events.create(validEvent({ code: 'OLD', startsAt: '2029-12-01T10:00:00Z' }));
  assert.deepEqual(events.listAll().map((e) => e.code), ['OLD', 'A', 'B']);
});

test('update changes fields; keeping its own code is allowed; taking another code is not', () => {
  const { events } = buildServices();
  const a = events.create(validEvent({ code: 'A' }));
  events.create(validEvent({ code: 'B' }));
  assert.equal(events.update(a.id, { code: 'A', price: 40 }).price, 40);
  assert.throws(() => events.update(a.id, { code: 'B' }), { status: 409 });
  assert.throws(() => events.update(a.id, { price: -2 }), { status: 400 });
  assert.throws(() => events.update(999, { price: 1 }), { status: 404 });
});

test('delete removes the event and 404s afterwards', () => {
  const { events } = buildServices();
  const a = events.create(validEvent());
  events.remove(a.id);
  assert.throws(() => events.get(a.id), { status: 404 });
  assert.throws(() => events.remove(a.id), { status: 404 });
});

test('add-seats increases availability and requires a whole number >= 1', () => {
  const { events } = buildServices();
  const a = events.create(validEvent({ seatsAvailable: 10 }));
  assert.equal(events.addSeats(a.id, { seats: 50 }).seatsAvailable, 60);
  for (const seats of [0, -1, 2.5, 'x', undefined]) {
    assert.throws(() => events.addSeats(a.id, { seats }), { status: 400 });
  }
  assert.equal(events.get(a.id).seatsAvailable, 60);
});

test('search filters by name, venue, category, date range and price range', () => {
  const { events } = buildServices();
  events.create(validEvent({ code: '1', name: 'Rock Night', venue: 'City Arena', category: 'concert', price: 50, startsAt: '2030-02-01T19:00:00Z' }));
  events.create(validEvent({ code: '2', name: 'JS Summit', venue: 'Expo Hall', category: 'conference', price: 200, startsAt: '2030-03-10T09:00:00Z' }));
  events.create(validEvent({ code: '3', name: 'Derby', venue: 'City Stadium', category: 'sports', price: 20, startsAt: '2030-04-05T15:00:00Z' }));
  const codes = (q) => events.search(q).map((e) => e.code);
  assert.deepEqual(codes({ name: 'rock' }), ['1']);
  assert.deepEqual(codes({ venue: 'city' }), ['1', '3']);
  assert.deepEqual(codes({ category: 'CONFERENCE' }), ['2']);
  assert.deepEqual(codes({ from: '2030-03-01', to: '2030-04-30' }), ['2', '3']);
  assert.deepEqual(codes({ minPrice: '30', maxPrice: '100' }), ['1']);
  assert.deepEqual(codes({ venue: 'city', maxPrice: '25' }), ['3']);
  assert.deepEqual(codes({}), ['1', '2', '3']);
  assert.throws(() => events.search({ minPrice: 'abc' }), { status: 400 });
  assert.throws(() => events.search({ from: 'junk' }), { status: 400 });
});
