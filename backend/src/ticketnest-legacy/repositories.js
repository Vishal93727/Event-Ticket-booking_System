/** Data-access layer: the only place that knows SQL for users. Events/bookings are added alongside. */

const toUser = (r) => r && { id: r.id, name: r.name, email: r.email, role: r.role, passwordHash: r.password_hash, createdAt: r.created_at };

function userRepository(db) {
  return {
    insert: ({ name, email, passwordHash, role, createdAt }) => {
      const info = db.prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(name, email, passwordHash, role, createdAt);
      return toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid));
    },
    findByEmail: (email) => toUser(db.prepare('SELECT * FROM users WHERE email = ?').get(email)),
    findById: (id) => toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)),
  };
}

const toEvent = (r) => r && {
  id: r.id, code: r.code, name: r.name, venue: r.venue, category: r.category,
  startsAt: r.starts_at, price: r.price, seatsAvailable: r.seats_available,
};

function eventRepository(db) {
  const byId = (id) => toEvent(db.prepare('SELECT * FROM events WHERE id = ?').get(id));
  return {
    findById: byId,
    findByCode: (code) => toEvent(db.prepare('SELECT * FROM events WHERE code = ?').get(code)),
    listAll: () => db.prepare('SELECT * FROM events ORDER BY starts_at, id').all().map(toEvent),
    insert: (e) => {
      const info = db.prepare('INSERT INTO events (code, name, venue, category, starts_at, price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(e.code, e.name, e.venue, e.category, e.startsAt, e.price, e.seatsAvailable);
      return byId(info.lastInsertRowid);
    },
    update: (id, e) => {
      db.prepare('UPDATE events SET code = ?, name = ?, venue = ?, category = ?, starts_at = ?, price = ?, seats_available = ? WHERE id = ?')
        .run(e.code, e.name, e.venue, e.category, e.startsAt, e.price, e.seatsAvailable, id);
      return byId(id);
    },
    setSeats: (id, seats) => db.prepare('UPDATE events SET seats_available = ? WHERE id = ?').run(seats, id),
    delete: (id) => db.prepare('DELETE FROM events WHERE id = ?').run(id),
    /** Upcoming events matching optional filters, soonest first. All values are bound parameters. */
    search: ({ after, name, venue, category, from, to, minPrice, maxPrice }) => {
      const where = ['starts_at > ?']; const args = [after];
      const add = (clause, value) => { where.push(clause); args.push(value); };
      if (name) add("LOWER(name) LIKE ? ESCAPE '\\'", `%${like(name)}%`);
      if (venue) add("LOWER(venue) LIKE ? ESCAPE '\\'", `%${like(venue)}%`);
      if (category) add('LOWER(category) = ?', category.toLowerCase());
      if (from) add('starts_at >= ?', from);
      if (to) add('starts_at <= ?', to);
      if (minPrice !== undefined) add('price >= ?', minPrice);
      if (maxPrice !== undefined) add('price <= ?', maxPrice);
      return db.prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at, id`).all(...args).map(toEvent);
    },
  };
}

const like = (s) => String(s).toLowerCase().replace(/[\\%_]/g, (c) => '\\' + c);

const toBooking = (r) => r && {
  id: r.id, userId: r.user_id, eventId: r.event_id, tickets: r.tickets, unitPrice: r.unit_price,
  totalPrice: r.total_price, bookedAt: r.booked_at, status: r.status,
};

function bookingRepository(db) {
  const byId = (id) => toBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
  return {
    findById: byId,
    insert: (b) => {
      const info = db.prepare('INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, booked_at, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(b.userId, b.eventId, b.tickets, b.unitPrice, b.totalPrice, b.bookedAt, b.status);
      return byId(info.lastInsertRowid);
    },
    setStatus: (id, status) => db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, id),
    listForUser: (userId) => db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY booked_at DESC, id DESC').all(userId).map(toBooking),
    hasConfirmedForEvent: (eventId) => !!db.prepare("SELECT 1 FROM bookings WHERE event_id = ? AND status = 'confirmed' LIMIT 1").get(eventId),
  };
}

module.exports = { userRepository, eventRepository, bookingRepository };
