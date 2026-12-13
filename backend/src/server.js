const { createApp } = require('./app');
const { createPool, initializeDatabase } = require('./db');
const { createLocalTokenVerifier } = require('./auth');
const { createTicketNestLegacyApi } = require('./ticketnest-legacy');

async function start() {
  const pool = await createPool();
  await initializeDatabase(pool);
  const port = Number(process.env.PORT) || 8080;
  const verifyToken = createLocalTokenVerifier();
  const ticketNest = createTicketNestLegacyApi();
  const server = createApp({ pool, verifyToken, legacyApp: ticketNest.app }).listen(port, () => {
    console.log(`TicketNest APIs listening on http://localhost:${port} (${pool.mode} platform database)`);
  });

  const shutdown = () => server.close(async () => {
    ticketNest.close();
    await pool.end();
    process.exit(0);
  });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Unable to start the Event Ticket API:', error.message);
  process.exitCode = 1;
});