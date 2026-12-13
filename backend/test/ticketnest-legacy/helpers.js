const { createDb } = require('../../src/ticketnest-legacy/db');
const { createServices } = require('../../src/ticketnest-legacy/services');

/** A mutable clock so tests can move time forwards. */
function fakeClock(iso = '2030-01-01T00:00:00Z') {
  let current = new Date(iso);
  const clock = () => new Date(current);
  clock.set = (v) => { current = new Date(v); };
  return clock;
}

/** Fresh isolated services on a throwaway in-memory SQLite database. */
function buildServices(options = {}) {
  const clock = options.clock || fakeClock();
  const db = createDb(':memory:');
  const services = createServices({ db, clock, secret: 'test-secret', adminEmails: ['admin@example.com'], ...options });
  return { db, clock, ...services };
}

const validEvent = (over = {}) => ({
  code: 'CON-001', name: 'Rock Night', venue: 'City Arena', category: 'concert',
  startsAt: '2030-02-01T19:00:00Z', price: 25, seatsAvailable: 100, ...over,
});

module.exports = { fakeClock, buildServices, validEvent };
