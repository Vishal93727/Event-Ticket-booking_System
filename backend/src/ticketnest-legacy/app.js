const express = require('express');
const cors = require('cors');
const { AppError, notFound, unauthorized, forbidden } = require('./errors');

/** Parses a numeric route id; anything else is simply "not found". */
function idParam(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw notFound('Not found');
  return id;
}

/** Builds the Express app. All business logic lives in `services`; this layer only does HTTP. */
function createApp({ auth, events, bookings }, { corsOrigin = '*' } = {}) {
  const app = express();
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  /** Requires a valid "Authorization: Bearer <token>" header and sets req.user. */
  const requireAuth = (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return next(unauthorized('Authentication required'));
    try {
      req.user = auth.authenticate(token);
      return next();
    } catch (err) {
      return next(err);
    }
  };
  const requireAdmin = (req, _res, next) =>
    (req.user.role === 'admin' ? next() : next(forbidden('Admin access required')));

  // Wraps a handler so thrown AppErrors reach the error middleware.
  const handle = (fn) => (req, res, next) => {
    try { fn(req, res); } catch (err) { next(err); }
  };

  // --- Auth (public) ---
  app.post('/api/auth/register', handle((req, res) => res.status(201).json({ user: auth.register(req.body) })));
  app.post('/api/auth/login', handle((req, res) => res.json(auth.login(req.body))));

  // --- Events (protected). "/search" must be registered before "/:id" routes. ---
  app.get('/api/events', requireAuth, handle((_req, res) => res.json({ events: events.list() })));
  app.get('/api/admin/events', requireAuth, requireAdmin, handle((_req, res) => res.json({ events: events.listAll() })));
  app.get('/api/events/search', requireAuth, handle((req, res) => res.json({ events: events.search(req.query) })));
  app.post('/api/events', requireAuth, requireAdmin, handle((req, res) => res.status(201).json({ event: events.create(req.body) })));
  app.put('/api/events/:id', requireAuth, requireAdmin, handle((req, res) => res.json({ event: events.update(idParam(req), req.body) })));
  app.delete('/api/events/:id', requireAuth, requireAdmin, handle((req, res) => { events.remove(idParam(req)); res.status(204).end(); }));
  app.post('/api/events/:id/add-seats', requireAuth, requireAdmin, handle((req, res) => res.json({ event: events.addSeats(idParam(req), req.body) })));

  // --- Bookings (protected) ---
  app.post('/api/events/:id/book', requireAuth, handle((req, res) => res.status(201).json({ booking: bookings.book(req.user.id, idParam(req), req.body) })));
  app.get('/api/bookings/me', requireAuth, handle((req, res) => res.json({ bookings: bookings.listForUser(req.user.id) })));
  app.post('/api/bookings/:id/cancel', requireAuth, handle((req, res) => res.json({ booking: bookings.cancel(req.user.id, idParam(req)) })));

  app.use((_req, _res, next) => next(notFound('Route not found')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
