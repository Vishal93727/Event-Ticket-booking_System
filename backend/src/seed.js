/**
 * Fills the database with demo users and events (relative to today) so the UI has something to show.
 * Usage: DB_PATH=tickets.db node src/seed.js
 * Demo logins: admin@ticketnest.dev / user@ticketnest.dev, password "password123".
 */
const { createDb } = require('./db');
const { createServices } = require('./services');

const db = createDb(process.env.DB_PATH || 'tickets.db');
const { auth, events } = createServices({
  db, clock: () => new Date(), secret: 'seed-only-secret-not-used', adminEmails: ['admin@ticketnest.dev'],
});

const tryRun = (label, fn) => { try { fn(); console.log(`+ ${label}`); } catch (e) { console.log(`= ${label} (${e.message})`); } };

tryRun('admin@ticketnest.dev', () => auth.register({ name: 'Ada Admin', email: 'admin@ticketnest.dev', password: 'password123' }));
tryRun('user@ticketnest.dev', () => auth.register({ name: 'Uma User', email: 'user@ticketnest.dev', password: 'password123' }));

const inDays = (d, hour) => { const t = new Date(); t.setUTCDate(t.getUTCDate() + d); t.setUTCHours(hour, 0, 0, 0); return t.toISOString(); };
[
  { code: 'CON-001', name: 'Monsoon Live: Indian Ocean', venue: 'Jawaharlal Nehru Stadium', category: 'concert', price: 45, seatsAvailable: 120, startsAt: inDays(12, 13) },
  { code: 'CON-002', name: 'Jazz at the Terrace', venue: 'Skyline Terrace', category: 'concert', price: 25, seatsAvailable: 8, startsAt: inDays(5, 15) },
  { code: 'CNF-001', name: 'DevSummit 2027', venue: 'Expo Convention Hall', category: 'conference', price: 150, seatsAvailable: 300, startsAt: inDays(30, 4) },
  { code: 'CNF-002', name: 'AI in Practice Workshop', venue: 'Tech Park Auditorium', category: 'conference', price: 0, seatsAvailable: 60, startsAt: inDays(18, 5) },
  { code: 'SPT-001', name: 'City Derby: Rovers vs United', venue: 'Central Stadium', category: 'sports', price: 20, seatsAvailable: 0, startsAt: inDays(9, 14) },
  { code: 'SPT-002', name: 'Marathon Finish Line Pass', venue: 'Marine Drive', category: 'sports', price: 12.5, seatsAvailable: 500, startsAt: inDays(40, 1) },
  { code: 'THR-001', name: 'Hamlet Reimagined', venue: 'Royal Theatre', category: 'theatre', price: 35, seatsAvailable: 80, startsAt: inDays(21, 14) },
  { code: 'THR-002', name: 'Stand-up Saturday', venue: 'Laugh Lounge', category: 'theatre', price: 15, seatsAvailable: 40, startsAt: inDays(2, 15) },
].forEach((e) => tryRun(e.code, () => events.create(e)));
