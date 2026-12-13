# Unified Event Ticket API

This Express server hosts both event-ticket workflows. `/api/v1` serves the platform API for organizers, attendees, and staff; `/api` serves the TicketNest booking API with search filters, multi-ticket bookings, cancellation, and seat administration.

Run `npm ci`, copy `.env.example` to `.env`, set private `AUTH_SECRET` and `JWT_SECRET` values, then run `npm start`. The server listens on port 8080. The platform API uses PostgreSQL when configured and falls back to SQLite; the TicketNest API uses its own SQLite database so neither data model is overwritten.

New platform accounts are attendees by default. Add emails to `PLATFORM_ORGANIZER_EMAILS` or `PLATFORM_STAFF_EMAILS` to grant platform roles. `ADMIN_EMAILS` grants admin access to the TicketNest booking API.

Run all backend tests, including both API suites, with `npm test`.