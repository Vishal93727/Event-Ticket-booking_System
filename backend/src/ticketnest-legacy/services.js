const { userRepository, eventRepository, bookingRepository } = require('./repositories');
const { authService } = require('./services/authService');
const { eventService } = require('./services/eventService');
const { bookingService } = require('./services/bookingService');
const { inTransaction } = require('./db');

/** Composition root for the domain layer: wires repositories into services. */
function createServices({ db, clock, secret, adminEmails = [] }) {
  const users = userRepository(db);
  const events = eventRepository(db);
  const bookings = bookingRepository(db);
  return {
    auth: authService({ users, clock, secret, adminEmails }),
    events: eventService({ events, bookings, clock }),
    bookings: bookingService({ events, bookings, clock, transaction: (fn) => inTransaction(db, fn) }),
  };
}

module.exports = { createServices };
