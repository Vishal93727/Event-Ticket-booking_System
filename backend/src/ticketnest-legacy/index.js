const { createDb } = require('./db');
const { createServices } = require('./services');
const { createApp } = require('./app');

function createTicketNestLegacyApi() {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET || 'ticketnest-local-development-secret';
  if (secret.length < 16) throw new Error('JWT_SECRET must be at least 16 characters');

  const db = createDb(process.env.TICKETNEST_DB_PATH || './data/ticketnest.sqlite');
  const services = createServices({
    db,
    clock: () => new Date(),
    secret,
    adminEmails: (process.env.ADMIN_EMAILS || '').split(',').map((email) => email.trim()).filter(Boolean),
  });

  return {
    app: createApp(services, { corsOrigin: process.env.CORS_ORIGIN || '*' }),
    close: () => db.close(),
  };
}

module.exports = { createTicketNestLegacyApi };