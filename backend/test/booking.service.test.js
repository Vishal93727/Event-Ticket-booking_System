const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildServices, validEvent } = require('./helpers');

/** An event with 10 seats priced 25, a registered user and a second user. */
function setup(over = {}) {
  const ctx = buildServices();
  const event = ctx.events.create(validEvent({ seatsAvailable: 10, price: 25, ...over }));
  const alice = ctx.auth.register({ name: 'Alice', email: 'alice@example.com', password: 'password123' });
  const bob = ctx.auth.register({ name: 'Bob', email: 'bob@example.com', password: 'password123' });
  return { ...ctx, event, alice, bob };
}

test('booking stores a confirmed record with total = price x tickets and reduces seats', () => {
  const { bookings, events, event, alice, clock } = setup();
  const b = bookings.book(alice.id, event.id, { tickets: 2 });
  assert.equal(b.status, 'confirmed');
  assert.equal(b.tickets, 2);
  assert.equal(b.unitPrice, 25);
  assert.equal(b.totalPrice, 50);
  assert.equal(b.userId, alice.id);
  assert.equal(b.eventId, event.id);
  assert.equal(b.bookedAt, clock().toISOString());
  assert.equal(events.get(event.id).seatsAvailable, 8);
});

test('total uses the price at booking time even if the event price changes later', () => {
  const { bookings, events, event, alice } = setup();
  const b = bookings.book(alice.id, event.id, { tickets: 1 });
  events.update(event.id, { price: 99 });
  assert.equal(bookings.listForUser(alice.id)[0].totalPrice, b.totalPrice);
  assert.equal(b.totalPrice, 25);
});

test('total is rounded to cents', () => {
  const { bookings, event, alice } = setup({ price: 19.99 });
  assert.equal(bookings.book(alice.id, event.id, { tickets: 3 }).totalPrice, 59.97);
});

test('invalid ticket counts are rejected and seats do not change', () => {
  const { bookings, events, event, alice } = setup();
  for (const tickets of [0, -1, 1.5, '2', null, undefined, 11]) {
    assert.throws(() => bookings.book(alice.id, event.id, { tickets }), { status: 400 }, String(tickets));
  }
  assert.equal(events.get(event.id).seatsAvailable, 10);
  assert.equal(bookings.listForUser(alice.id).length, 0);
});

test('booking exactly all remaining seats works, then the event is sold out', () => {
  const { bookings, events, event, alice, bob } = setup();
  bookings.book(alice.id, event.id, { tickets: 10 });
  assert.equal(events.get(event.id).seatsAvailable, 0);
  assert.throws(() => bookings.book(bob.id, event.id, { tickets: 1 }), { status: 400, message: /seats/i });
});

test('past or started events cannot be booked', () => {
  const { bookings, event, alice, clock } = setup();
  clock.set(event.startsAt);
  assert.throws(() => bookings.book(alice.id, event.id, { tickets: 1 }), { status: 409, message: /started|passed/i });
});

test('booking an unknown event is a 404', () => {
  const { bookings, alice } = setup();
  assert.throws(() => bookings.book(alice.id, 999, { tickets: 1 }), { status: 404 });
});

test('listForUser returns only that user\'s bookings, newest first, with event info', () => {
  const { bookings, event, alice, bob, clock } = setup();
  bookings.book(alice.id, event.id, { tickets: 1 });
  clock.set('2030-01-02T00:00:00Z');
  bookings.book(alice.id, event.id, { tickets: 2 });
  bookings.book(bob.id, event.id, { tickets: 1 });
  const mine = bookings.listForUser(alice.id);
  assert.deepEqual(mine.map((b) => b.tickets), [2, 1]);
  assert.equal(mine[0].event.name, 'Rock Night');
  assert.equal(mine[0].canCancel, true);
});

test('cancel marks the booking cancelled and returns its tickets to the event', () => {
  const { bookings, events, event, alice } = setup();
  const b = bookings.book(alice.id, event.id, { tickets: 4 });
  const cancelled = bookings.cancel(alice.id, b.id);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(events.get(event.id).seatsAvailable, 10);
});

test('only the owner can cancel', () => {
  const { bookings, events, event, alice, bob } = setup();
  const b = bookings.book(alice.id, event.id, { tickets: 2 });
  assert.throws(() => bookings.cancel(bob.id, b.id), { status: 403 });
  assert.equal(events.get(event.id).seatsAvailable, 8);
});

test('a booking cannot be cancelled twice and seats are returned only once', () => {
  const { bookings, events, event, alice } = setup();
  const b = bookings.book(alice.id, event.id, { tickets: 2 });
  bookings.cancel(alice.id, b.id);
  assert.throws(() => bookings.cancel(alice.id, b.id), { status: 409, message: /already cancelled/i });
  assert.equal(events.get(event.id).seatsAvailable, 10);
});

test('cancellation is refused once the event has started', () => {
  const { bookings, event, alice, clock } = setup();
  const b = bookings.book(alice.id, event.id, { tickets: 1 });
  clock.set(event.startsAt);
  assert.throws(() => bookings.cancel(alice.id, b.id), { status: 409, message: /started/i });
  assert.equal(bookings.listForUser(alice.id)[0].canCancel, false);
});

test('cancelling an unknown booking is a 404', () => {
  const { bookings, alice } = setup();
  assert.throws(() => bookings.cancel(alice.id, 999), { status: 404 });
});

test('deleting an event with confirmed bookings is refused', () => {
  const { bookings, events, event, alice } = setup();
  bookings.book(alice.id, event.id, { tickets: 1 });
  assert.throws(() => events.remove(event.id), { status: 409 });
});
