const { badRequest, conflict, notFound } = require('../errors');

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const isWhole = (v) => Number.isInteger(v) && v >= 0;

/** Validates a full event body and returns a normalised copy (ISO date, trimmed text). */
function normalise(input) {
  const e = input || {};
  for (const f of ['code', 'name', 'venue', 'category']) {
    if (!isText(e[f])) throw badRequest(`${f} is required`);
  }
  const date = new Date(e.startsAt);
  if (typeof e.startsAt !== 'string' || Number.isNaN(date.getTime())) throw badRequest('startsAt must be a valid date and time');
  if (typeof e.price !== 'number' || !Number.isFinite(e.price) || e.price < 0) throw badRequest('price must be a number of 0 or more');
  if (!isWhole(e.seatsAvailable)) throw badRequest('seatsAvailable must be a whole number of 0 or more');
  return {
    code: e.code.trim(), name: e.name.trim(), venue: e.venue.trim(), category: e.category.trim(),
    startsAt: date.toISOString(), price: e.price, seatsAvailable: e.seatsAvailable,
  };
}

/** Parses a date filter; a bare date as the upper bound covers that whole day. */
function dateFilter(value, endOfDay) {
  if (value === undefined || value === '') return undefined;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(dateOnly ? `${value}${endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}` : value);
  if (Number.isNaN(d.getTime())) throw badRequest('Invalid date filter');
  return d.toISOString();
}

function priceFilter(value) {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw badRequest('Invalid price filter');
  return n;
}

function eventService({ events, bookings, clock }) {
  const mustGet = (id) => events.findById(id) || (() => { throw notFound('Event not found'); })();
  const assertCodeFree = (code, selfId) => {
    const existing = events.findByCode(code);
    if (existing && existing.id !== selfId) throw conflict(`An event with code "${code}" already exists`);
  };
  const search = (q = {}) => events.search({
    after: clock().toISOString(), name: q.name, venue: q.venue, category: q.category,
    from: dateFilter(q.from, false), to: dateFilter(q.to, true),
    minPrice: priceFilter(q.minPrice), maxPrice: priceFilter(q.maxPrice),
  });

  return {
    create(input) {
      const data = normalise(input);
      assertCodeFree(data.code);
      return events.insert(data);
    },
    get: mustGet,
    list: () => search({}),
    listAll: () => events.listAll(),
    search,
    update(id, patch) {
      const data = normalise({ ...mustGet(id), ...patch });
      assertCodeFree(data.code, id);
      return events.update(id, data);
    },
    remove(id) {
      mustGet(id);
      if (bookings.hasConfirmedForEvent(id)) throw conflict('Event has confirmed bookings and cannot be deleted');
      events.delete(id);
    },
    addSeats(id, { seats } = {}) {
      if (!Number.isInteger(seats) || seats < 1) throw badRequest('seats must be a whole number of at least 1');
      const event = mustGet(id);
      events.setSeats(id, event.seatsAvailable + seats);
      return mustGet(id);
    },
  };
}

module.exports = { eventService };
