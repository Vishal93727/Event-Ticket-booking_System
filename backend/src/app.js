const express = require('express');
const cors = require('cors');
const QRCode = require('qrcode');
const { randomUUID } = require('node:crypto');
const { inTransaction } = require('./db');
const { createAuthentication, requireRole, createLocalToken, hashPassword, verifyPassword } = require('./auth');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

function pagination(page, size, content, totalElements) {
  const totalPages = Math.ceil(totalElements / size);
  return {
    content,
    pageable: {
      sort: { empty: true, sorted: false, unsorted: true },
      offset: page * size,
      pageNumber: page,
      pageSize: size,
      paged: true,
      unpaged: false,
    },
    last: page + 1 >= totalPages,
    totalElements,
    totalPages,
    size,
    number: page,
    sort: { empty: true, sorted: false, unsorted: true },
    first: page === 0,
    numberOfElements: content.length,
    empty: content.length === 0,
  };
}

function pageQuery(req) {
  const page = Math.max(0, Number.parseInt(req.query.page, 10) || 0);
  const size = Math.min(200, Math.max(1, Number.parseInt(req.query.size, 10) || 20));
  return { page, size, offset: page * size };
}

function validateEvent(body, update = false) {
  if (!body || typeof body.name !== 'string' || !body.name.trim()) throw new HttpError(400, 'name: must not be blank');
  if (typeof body.venue !== 'string' || !body.venue.trim()) throw new HttpError(400, 'venue: must not be blank');
  if (!['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED'].includes(body.status)) throw new HttpError(400, 'status: must be a valid event status');
  if (!Array.isArray(body.ticketTypes)) throw new HttpError(400, 'ticketTypes: must be an array');
  if (update && !body.id) throw new HttpError(400, 'id: must not be null');
  for (const ticketType of body.ticketTypes) {
    if (!ticketType.name || !Number.isFinite(Number(ticketType.price)) || Number(ticketType.price) < 0) {
      throw new HttpError(400, 'ticketTypes: each ticket type needs a name and a non-negative price');
    }
  }
}

function eventValues(body) {
  return [
    body.name.trim(), body.start || null, body.end || null, body.venue.trim(),
    body.salesStart || null, body.salesEnd || null, body.status,
  ];
}

function mapType(row) {
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    description: row.description,
    ...(row.total_available == null ? {} : { totalAvailable: row.total_available }),
  };
}

function mapEvent(row, ticketTypes = []) {
  return {
    id: row.id,
    name: row.name,
    start: row.event_start,
    end: row.event_end,
    venue: row.venue,
    salesStart: row.sales_start,
    salesEnd: row.sales_end,
    status: row.status,
    ticketTypes,
    ...(row.created_at ? { createdAt: row.created_at } : {}),
    ...(row.updated_at ? { updatedAt: row.updated_at } : {}),
  };
}

async function attachTypes(pool, events) {
  if (!events.length) return [];
  const result = await pool.query(
    'SELECT * FROM ticket_types WHERE event_id = ANY($1::uuid[]) ORDER BY created_at, id',
    [events.map((event) => event.id)],
  );
  const grouped = new Map(events.map((event) => [event.id, []]));
  for (const type of result.rows) grouped.get(type.event_id)?.push(mapType(type));
  return events.map((event) => mapEvent(event, grouped.get(event.id)));
}

function createApp({ pool, verifyToken, legacyApp, corsOrigin = process.env.CORS_ORIGIN || '*' }) {
  const app = express();
  const authenticate = createAuthentication({ pool, verifyToken });
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  const platformRolesForEmail = (email) => {
    const roles = ['ROLE_ATTENDEE'];
    const configuredEmails = (setting) => (process.env[setting] || '')
      .split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (configuredEmails('PLATFORM_ORGANIZER_EMAILS').includes(email)) roles.push('ROLE_ORGANIZER');
    if (configuredEmails('PLATFORM_STAFF_EMAILS').includes(email)) roles.push('ROLE_STAFF');
    return roles;
  };

  app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok' }));

  app.post('/api/v1/auth/register', asyncRoute(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password;
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' || password.length < 8) {
      throw new HttpError(400, 'Name, a valid email, and a password of at least 8 characters are required');
    }

    const existing = await pool.query('SELECT id FROM users WHERE lower(email)=lower($1)', [email]);
    if (existing.rowCount) throw new HttpError(409, 'Email is already registered');

    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    await pool.query(
      'INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)',
      [id, name, email, passwordHash],
    );
    const token = await createLocalToken({ id, name, email, role: platformRolesForEmail(email) });
    res.status(201).json({ access_token: token, profile: { preferred_username: name, email, sub: id } });
  }));

  app.post('/api/v1/auth/login', asyncRoute(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = req.body?.password;
    if (!email || typeof password !== 'string') throw new HttpError(400, 'Email and password are required');

    const result = await pool.query(
      'SELECT id, name, email, password_hash FROM users WHERE lower(email)=lower($1)',
      [email],
    );
    const user = result.rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      throw new HttpError(401, 'Email or password is incorrect');
    }

    const token = await createLocalToken({ id: user.id, name: user.name, email: user.email, role: platformRolesForEmail(email) });
    res.json({ access_token: token, profile: { preferred_username: user.name, email: user.email, sub: user.id } });
  }));

  app.post('/api/v1/events', authenticate, requireRole('ORGANIZER'), asyncRoute(async (req, res) => {
    validateEvent(req.body);
    const event = await inTransaction(pool, async (client) => {
      const inserted = await client.query(
        `INSERT INTO events (id, name, event_start, event_end, venue, sales_start, sales_end, status, organizer_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [randomUUID(), ...eventValues(req.body), req.user.id],
      );
      const row = inserted.rows[0];
      const ticketTypes = [];
      for (const type of req.body.ticketTypes) {
        const created = await client.query(
          `INSERT INTO ticket_types (id, name, price, description, total_available, event_id)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [randomUUID(), type.name, type.price, type.description || null, type.totalAvailable ?? null, row.id],
        );
        ticketTypes.push(mapType(created.rows[0]));
      }
      return mapEvent(row, ticketTypes);
    });
    res.status(201).json(event);
  }));

  app.get('/api/v1/events', authenticate, asyncRoute(async (req, res) => {
    const { page, size, offset } = pageQuery(req);
    const [rows, count] = await Promise.all([
      pool.query('SELECT * FROM events WHERE organizer_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3', [req.user.id, size, offset]),
      pool.query('SELECT count(*)::int AS count FROM events WHERE organizer_id = $1', [req.user.id]),
    ]);
    const content = await attachTypes(pool, rows.rows);
    res.json(pagination(page, size, content, count.rows[0].count));
  }));

  app.get('/api/v1/events/:eventId', authenticate, asyncRoute(async (req, res) => {
    const result = await pool.query('SELECT * FROM events WHERE id = $1 AND organizer_id = $2', [req.params.eventId, req.user.id]);
    if (!result.rowCount) throw new HttpError(404, 'Event not found');
    res.json((await attachTypes(pool, result.rows))[0]);
  }));

  app.put('/api/v1/events/:eventId', authenticate, asyncRoute(async (req, res) => {
    validateEvent(req.body, true);
    if (req.body.id !== req.params.eventId) throw new HttpError(400, 'Cannot update the ID of an event');
    const event = await inTransaction(pool, async (client) => {
      const current = await client.query('SELECT * FROM events WHERE id = $1 AND organizer_id = $2 FOR UPDATE', [req.params.eventId, req.user.id]);
      if (!current.rowCount) throw new HttpError(404, 'Event not found');
      const updated = await client.query(
        `UPDATE events SET name=$1, event_start=$2, event_end=$3, venue=$4,
         sales_start=$5, sales_end=$6, status=$7, updated_at=now()
         WHERE id=$8 RETURNING *`,
        [...eventValues(req.body), req.params.eventId],
      );
      const types = await client.query('SELECT * FROM ticket_types WHERE event_id=$1', [req.params.eventId]);
      const byId = new Map(types.rows.map((type) => [type.id, type]));
      const wantedIds = req.body.ticketTypes.filter((type) => type.id).map((type) => type.id);
      for (const type of req.body.ticketTypes) {
        if (type.id && !byId.has(type.id)) throw new HttpError(400, 'Ticket type not found');
      }
      const removedIds = types.rows.filter((type) => !wantedIds.includes(type.id)).map((type) => type.id);
      if (removedIds.length) {
        await client.query('DELETE FROM ticket_validations WHERE ticket_id IN (SELECT id FROM tickets WHERE ticket_type_id = ANY($1::uuid[]))', [removedIds]);
        await client.query('DELETE FROM qr_codes WHERE ticket_id IN (SELECT id FROM tickets WHERE ticket_type_id = ANY($1::uuid[]))', [removedIds]);
        await client.query('DELETE FROM tickets WHERE ticket_type_id = ANY($1::uuid[])', [removedIds]);
        await client.query('DELETE FROM ticket_types WHERE id = ANY($1::uuid[])', [removedIds]);
      }
      const ticketTypes = [];
      for (const type of req.body.ticketTypes) {
        const values = [type.name, type.price, type.description || null, type.totalAvailable ?? null];
        const saved = type.id
          ? await client.query('UPDATE ticket_types SET name=$1, price=$2, description=$3, total_available=$4, updated_at=now() WHERE id=$5 RETURNING *', [...values, type.id])
          : await client.query('INSERT INTO ticket_types (id, name, price, description, total_available, event_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *', [randomUUID(), ...values, req.params.eventId]);
        ticketTypes.push(mapType(saved.rows[0]));
      }
      return mapEvent(updated.rows[0], ticketTypes);
    });
    res.json(event);
  }));

  app.delete('/api/v1/events/:eventId', authenticate, asyncRoute(async (req, res) => {
    await inTransaction(pool, async (client) => {
      const event = await client.query('SELECT id FROM events WHERE id=$1 AND organizer_id=$2', [req.params.eventId, req.user.id]);
      if (!event.rowCount) return;
      await client.query('DELETE FROM ticket_validations WHERE ticket_id IN (SELECT id FROM tickets WHERE ticket_type_id IN (SELECT id FROM ticket_types WHERE event_id=$1))', [req.params.eventId]);
      await client.query('DELETE FROM qr_codes WHERE ticket_id IN (SELECT id FROM tickets WHERE ticket_type_id IN (SELECT id FROM ticket_types WHERE event_id=$1))', [req.params.eventId]);
      await client.query('DELETE FROM tickets WHERE ticket_type_id IN (SELECT id FROM ticket_types WHERE event_id=$1)', [req.params.eventId]);
      await client.query('DELETE FROM ticket_types WHERE event_id=$1', [req.params.eventId]);
      await client.query('DELETE FROM user_attending_events WHERE event_id=$1', [req.params.eventId]);
      await client.query('DELETE FROM user_staffing_events WHERE event_id=$1', [req.params.eventId]);
      await client.query('DELETE FROM events WHERE id=$1', [req.params.eventId]);
    });
    res.status(204).end();
  }));

  app.get('/api/v1/published-events', asyncRoute(async (req, res) => {
    const { page, size, offset } = pageQuery(req);
    const query = String(req.query.q || '').trim();
    const values = query ? [query, size, offset] : [size, offset];
    const filter = query
      ? (pool.mode === 'local'
        ? "status='PUBLISHED' AND lower(coalesce(name,'') || ' ' || coalesce(venue,'')) LIKE '%' || lower($1) || '%'"
        : "status='PUBLISHED' AND to_tsvector('english', coalesce(name,'') || ' ' || coalesce(venue,'')) @@ plainto_tsquery('english', $1)")
      : "status='PUBLISHED'";
    const limitIndex = query ? '$2' : '$1';
    const offsetIndex = query ? '$3' : '$2';
    const [rows, count] = await Promise.all([
      pool.query(`SELECT * FROM events WHERE ${filter} ORDER BY created_at DESC LIMIT ${limitIndex} OFFSET ${offsetIndex}`, values),
      pool.query(`SELECT count(*)::int AS count FROM events WHERE ${filter}`, query ? [query] : []),
    ]);
    const content = rows.rows.map((event) => ({ id: event.id, name: event.name, start: event.event_start, end: event.event_end, venue: event.venue }));
    res.json(pagination(page, size, content, count.rows[0].count));
  }));

  app.get('/api/v1/published-events/:eventId', asyncRoute(async (req, res) => {
    const result = await pool.query("SELECT * FROM events WHERE id=$1 AND status='PUBLISHED'", [req.params.eventId]);
    if (!result.rowCount) throw new HttpError(404, 'Event not found');
    const event = result.rows[0];
    const types = await pool.query('SELECT id, name, price, description FROM ticket_types WHERE event_id=$1 ORDER BY created_at, id', [event.id]);
    res.json({
      id: event.id,
      name: event.name,
      start: event.event_start,
      end: event.event_end,
      venue: event.venue,
      ticketTypes: types.rows.map((type) => ({ ...type, price: Number(type.price) })),
    });
  }));

  app.post('/api/v1/events/:eventId/ticket-types/:ticketTypeId/tickets', authenticate, asyncRoute(async (req, res) => {
    const ticket = await inTransaction(pool, async (client) => {
      const typeResult = await client.query('SELECT * FROM ticket_types WHERE id=$1 AND event_id=$2 FOR UPDATE', [req.params.ticketTypeId, req.params.eventId]);
      if (!typeResult.rowCount) throw new HttpError(400, 'Ticket type not found');
      const type = typeResult.rows[0];
      const purchased = await client.query("SELECT count(*)::int AS count FROM tickets WHERE ticket_type_id=$1 AND status='PURCHASED'", [type.id]);
      if (type.total_available != null && purchased.rows[0].count >= type.total_available) throw new HttpError(400, 'Tickets are sold out for this ticket type');
      const created = await client.query("INSERT INTO tickets (id, status, ticket_type_id, purchaser_id) VALUES ($1, 'PURCHASED', $2, $3) RETURNING id", [randomUUID(), type.id, req.user.id]);
      const qrId = randomUUID();
      const png = await QRCode.toBuffer(qrId, { type: 'png', width: 300 });
      await client.query("INSERT INTO qr_codes (id, status, value, ticket_id) VALUES ($1, 'ACTIVE', $2, $3)", [qrId, png.toString('base64'), created.rows[0].id]);
      return created.rows[0];
    });
    res.status(204).end();
    return ticket;
  }));

  app.get('/api/v1/tickets', authenticate, asyncRoute(async (req, res) => {
    const { page, size, offset } = pageQuery(req);
    const [rows, count] = await Promise.all([
      pool.query(`SELECT t.id, t.status, tt.id AS type_id, tt.name AS type_name, tt.price
        FROM tickets t JOIN ticket_types tt ON tt.id=t.ticket_type_id
        WHERE t.purchaser_id=$1 ORDER BY t.created_at DESC LIMIT $2 OFFSET $3`, [req.user.id, size, offset]),
      pool.query('SELECT count(*)::int AS count FROM tickets WHERE purchaser_id=$1', [req.user.id]),
    ]);
    const content = rows.rows.map((row) => ({
      id: row.id,
      status: row.status,
      ticketType: { id: row.type_id, name: row.type_name, price: Number(row.price) },
    }));
    res.json(pagination(page, size, content, count.rows[0].count));
  }));

  app.get('/api/v1/tickets/:ticketId', authenticate, asyncRoute(async (req, res) => {
    const result = await pool.query(`SELECT t.id, t.status, tt.price, tt.description,
      e.name AS event_name, e.venue AS event_venue, e.event_start, e.event_end
      FROM tickets t JOIN ticket_types tt ON tt.id=t.ticket_type_id
      JOIN events e ON e.id=tt.event_id WHERE t.id=$1 AND t.purchaser_id=$2`, [req.params.ticketId, req.user.id]);
    if (!result.rowCount) throw new HttpError(404, 'Ticket not found');
    const row = result.rows[0];
    res.json({ id: row.id, status: row.status, price: Number(row.price), description: row.description, eventName: row.event_name, eventVenue: row.event_venue, eventStart: row.event_start, eventEnd: row.event_end });
  }));

  app.get('/api/v1/tickets/:ticketId/qr-codes', authenticate, asyncRoute(async (req, res) => {
    const result = await pool.query("SELECT q.value FROM qr_codes q JOIN tickets t ON t.id=q.ticket_id WHERE t.id=$1 AND t.purchaser_id=$2 AND q.status='ACTIVE' ORDER BY q.created_at DESC LIMIT 1", [req.params.ticketId, req.user.id]);
    if (!result.rowCount) throw new HttpError(404, 'QR code not found');
    res.type('png').send(Buffer.from(result.rows[0].value, 'base64'));
  }));

  app.post('/api/v1/ticket-validations', authenticate, requireRole('STAFF'), asyncRoute(async (req, res) => {
    const { id, method } = req.body || {};
    if (!id || !['MANUAL', 'QR_SCAN'].includes(method)) throw new HttpError(400, 'id and a valid method are required');
    const result = await inTransaction(pool, async (client) => {
      const ticket = method === 'MANUAL'
        ? await client.query('SELECT id FROM tickets WHERE id=$1 FOR UPDATE', [id])
        : await client.query("SELECT t.id FROM qr_codes q JOIN tickets t ON t.id=q.ticket_id WHERE q.id=$1 AND q.status='ACTIVE' FOR UPDATE OF t", [id]);
      if (!ticket.rowCount) throw new HttpError(400, method === 'MANUAL' ? 'Ticket not found' : 'QR code not found');
      const ticketId = ticket.rows[0].id;
      const previous = await client.query("SELECT 1 FROM ticket_validations WHERE ticket_id=$1 AND status='VALID' LIMIT 1", [ticketId]);
      const status = previous.rowCount ? 'INVALID' : 'VALID';
      await client.query('INSERT INTO ticket_validations (id, status, validation_method, ticket_id) VALUES ($1, $2, $3, $4)', [randomUUID(), status, method, ticketId]);
      return { ticketId, status };
    });
    res.json(result);
  }));

  if (legacyApp) {
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/v1')) return next();
      return legacyApp(req, res, next);
    });
  }

  app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')));
  app.use((error, _req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
    if (error.code === '23503') return res.status(400).json({ error: 'This record is still in use' });
    if (error.code === '22P02') return res.status(400).json({ error: 'Invalid identifier or value' });
    console.error(error);
    return res.status(500).json({ error: 'An unknown error occurred' });
  });

  return app;
}

module.exports = { createApp, pagination };