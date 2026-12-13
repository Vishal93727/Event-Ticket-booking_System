const { badRequest, conflict, forbidden, notFound } = require('../errors');

const hasStarted = (event, clock) => new Date(event.startsAt) <= clock();
const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Booking rules. `transaction` makes read-check-write sequences atomic so two
 * concurrent requests can never oversell an event or return seats twice.
 */
function bookingService({ events, bookings, clock, transaction }) {
  return {
    book(userId, eventId, { tickets } = {}) {
      if (!Number.isInteger(tickets) || tickets < 1) throw badRequest('tickets must be a whole number of at least 1');
      return transaction(() => {
        const event = events.findById(eventId);
        if (!event) throw notFound('Event not found');
        if (hasStarted(event, clock)) throw conflict('Event has already started or passed and cannot be booked');
        if (tickets > event.seatsAvailable) {
          throw badRequest(`Only ${event.seatsAvailable} seats available, requested ${tickets}`);
        }
        events.setSeats(eventId, event.seatsAvailable - tickets);
        return bookings.insert({
          userId, eventId, tickets, unitPrice: event.price, totalPrice: round2(event.price * tickets),
          bookedAt: clock().toISOString(), status: 'confirmed',
        });
      });
    },

    cancel(userId, bookingId) {
      return transaction(() => {
        const booking = bookings.findById(bookingId);
        if (!booking) throw notFound('Booking not found');
        if (booking.userId !== userId) throw forbidden('You can only cancel your own bookings');
        if (booking.status === 'cancelled') throw conflict('Booking is already cancelled');
        const event = events.findById(booking.eventId);
        if (hasStarted(event, clock)) throw conflict('Event has already started; booking can no longer be cancelled');
        bookings.setStatus(bookingId, 'cancelled');
        events.setSeats(event.id, event.seatsAvailable + booking.tickets);
        return bookings.findById(bookingId);
      });
    },

    /** The user's bookings, newest first, each with its event and whether it can still be cancelled. */
    listForUser(userId) {
      return bookings.listForUser(userId).map((b) => {
        const event = events.findById(b.eventId);
        return { ...b, event, canCancel: b.status === 'confirmed' && !hasStarted(event, clock) };
      });
    },
  };
}

module.exports = { bookingService };
