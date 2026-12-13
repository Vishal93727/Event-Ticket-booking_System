const { createDb } = require('./db');
const { createServices } = require('./services');
const { createApp } = require('./app');

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 16) {
  console.error('Set JWT_SECRET (at least 16 characters) before starting the server.');
  process.exit(1);
}

const services = createServices({
  db: createDb(process.env.DB_PATH || 'tickets.db'),
  clock: () => new Date(),
  secret,
  adminEmails: (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim()).filter(Boolean),
});

const port = Number(process.env.PORT) || 4000;
createApp(services, { corsOrigin: process.env.CORS_ORIGIN || '*' }).listen(port, () =>
  console.log(`Event Ticket API listening on http://localhost:${port}`));
