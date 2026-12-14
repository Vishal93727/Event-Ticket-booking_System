# TicketNest Event Platform

One responsive event-ticketing app combining attendee discovery and bookings with organizer dashboards, ticket sales, QR tickets, and staff validation. The TicketNest identity uses deep teal, warm amber, sand backgrounds, Fraunces headings, and Indian Rupee prices.

## Features

- Discover and search published events; purchase and view tickets with QR codes.
- Create and manage events, ticket types, availability, sales periods, and event status.
- Scan QR codes or manually validate tickets as staff.
- Register and sign in with email/password; passwords are stored as scrypt hashes.
- Use the TicketNest booking area for multi-ticket bookings, search filters, cancellation, and admin seat management.

The advanced platform is served at `/`. The preserved TicketNest booking workflow is available at `/ticketnest#/`. Both use the same frontend build and backend process.

## Screenshots

### Attendee event discovery

![Attendee event discovery page](docs/images/ui-design-attendee-landing-page-v1.webp)

### Organizer dashboard

![Organizer dashboard](docs/images/ui-design-dashboard-landing-page-v1.webp)

### Event creation

![Create event page](docs/images/ui-design-create-event-page-v1.webp)

## System Architecture

![TicketNest system architecture](docs/architecture.png)

The React frontend communicates with the Express HTTP layer. Authentication and admin guards protect the API routes, while domain services implement event, booking, and authorization logic. Repositories persist users, events, and bookings in SQLite.

## Run

Requires Node.js 22 or newer.

```bash
cd backend
npm ci
cp .env.example .env
# Set AUTH_SECRET and JWT_SECRET to private random values.
npm start
```

The API listens on `http://localhost:8080`. `DATABASE_URL` is optional; when PostgreSQL is unavailable, the platform API uses `./data/events.sqlite`. TicketNest's booking API uses `./data/ticketnest.sqlite`.

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The Vite development server proxies API requests to port 8080.

Configure `PLATFORM_ORGANIZER_EMAILS` and `PLATFORM_STAFF_EMAILS` in `backend/.env` to grant those roles to specific accounts. Public signup creates attendee accounts by default. `ADMIN_EMAILS` controls admin access in the TicketNest booking workflow.

## APIs and Tests

The advanced event/ticket API is under `/api/v1`; registration and login are `/api/v1/auth/register` and `/api/v1/auth/login`. The TicketNest booking API remains under `/api`, including `/api/events/search`, `/api/bookings/me`, and booking cancellation.

Run the combined backend suite with `cd backend && npm test`; run legacy frontend helper tests with `cd frontend && npm test`; build the frontend with `cd frontend && npm run build`.

Prices are formatted as INR (`₹`) throughout the interface. Payment entry is a mock flow and does not process real payments.

## Documentation

The comprehensive design brief and implementation notes are in [docs/event-ticket-app-combined.md](docs/event-ticket-app-combined.md). TicketNest's service architecture is in [docs/architecture.mmd](docs/architecture.mmd), with its rendered diagram at [docs/architecture.png](docs/architecture.png).
