import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hasStarted, isSoldOut, bookingBlockReason, buildSearchQuery, formatPrice, totalFor, toDateTimeLocal, fromDateTimeLocal,
} from '../lib/events.js';

const NOW = new Date('2030-01-01T12:00:00Z');
const event = (over = {}) => ({ startsAt: '2030-02-01T12:00:00Z', seatsAvailable: 10, ...over });

test('hasStarted is true at or after the start time', () => {
  assert.equal(hasStarted(event(), NOW), false);
  assert.equal(hasStarted(event({ startsAt: '2030-01-01T12:00:00Z' }), NOW), true);
  assert.equal(hasStarted(event({ startsAt: '2029-01-01T12:00:00Z' }), NOW), true);
});

test('isSoldOut when no seats remain', () => {
  assert.equal(isSoldOut(event({ seatsAvailable: 0 })), true);
  assert.equal(isSoldOut(event()), false);
});

test('bookingBlockReason explains why the Book button is disabled', () => {
  assert.equal(bookingBlockReason(event(), NOW), null);
  assert.equal(bookingBlockReason(event({ seatsAvailable: 0 }), NOW), 'Sold out');
  assert.equal(bookingBlockReason(event({ startsAt: '2029-01-01T00:00:00Z' }), NOW), 'Already started');
  // started wins over sold out: it can never be booked again
  assert.equal(bookingBlockReason(event({ startsAt: '2029-01-01T00:00:00Z', seatsAvailable: 0 }), NOW), 'Already started');
});

test('buildSearchQuery keeps only filled filters and encodes them', () => {
  assert.equal(buildSearchQuery({}), '');
  assert.equal(buildSearchQuery({ name: '  rock & roll ', venue: '', category: 'concert', minPrice: '', maxPrice: '50' }),
    'name=rock+%26+roll&category=concert&maxPrice=50');
  assert.equal(buildSearchQuery({ from: '2030-01-01', to: '2030-02-01' }), 'from=2030-01-01&to=2030-02-01');
});

test('formatPrice shows Free for zero and currency otherwise', () => {
  assert.equal(formatPrice(0), 'Free');
  assert.match(formatPrice(25), /25/);
  assert.match(formatPrice(19.99, 'USD'), /19\.99/);
});

test('totalFor multiplies and rounds to cents', () => {
  assert.equal(totalFor(19.99, 3), 59.97);
  assert.equal(totalFor(10, 0), 0);
});

test('datetime-local helpers round-trip an ISO instant', () => {
  const iso = '2030-06-15T18:30:00.000Z';
  assert.equal(fromDateTimeLocal(toDateTimeLocal(iso)), iso);
  assert.equal(fromDateTimeLocal(''), '');
});
