# Event Ticket Booking System

A full-stack event ticket booking app built for the TDD kata: an **Express + SQLite** REST API
(this repo's `backend/`) and a React + Tailwind SPA (`frontend/`, in progress).

Users register and log in (JWT), browse and search upcoming events, book tickets and cancel
bookings. Admins manage events and seats.

## Status

| Part | State |
| --- | --- |
| Backend domain logic (auth, events, bookings) | Done, 35 passing tests, ~99% line coverage |
| Backend HTTP layer (Express routes) + 6 end-to-end tests | Written; run `npm test` after `npm install` to confirm |
| Frontend (React + Tailwind, Vite) | Done: all pages built, 7 passing helper tests |
| Screenshots | Take them after running the app (see Screenshots) |

## Architecture

![Architecture](docs/architecture.png)

Four layers: the React web experience, the Express HTTP layer (token and admin guards), framework-free
domain services that hold every business rule, and persistence (repositories over a SQLite file
database, with JWT and scrypt for identity). Source of the diagram: [docs/architecture.mmd](docs/architecture.mmd).

## Backend

**Stack:** Node.js >= 22.13, Express 4, SQLite via Node's built-in `node:sqlite` (a file database,
not in-memory), JWT (HS256) and scrypt password hashing using Node's `crypto`.

### Run locally
```bash
cd backend
npm install
cp .env.example .env        # then edit JWT_SECRET and ADMIN_EMAILS
export $(grep -v '^#' .env | xargs)
npm start                   # http://localhost:4000
```
Registering with an email listed in `ADMIN_EMAILS` creates an admin; everyone else is a normal user.

### Tests
```bash
npm test                    # all tests
npm run test:coverage       # with coverage
```
Latest recorded results: [TEST-REPORT.txt](TEST-REPORT.txt).

### API
| Method | Path | Access |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/events`, `/api/events/search` (name, venue, category, from, to, minPrice, maxPrice) | user |
| POST/PUT/DELETE | `/api/events`, `/api/events/:id` | admin |
| POST | `/api/events/:id/add-seats` `{ "seats": 50 }` | admin |
| POST | `/api/events/:id/book` `{ "tickets": 2 }` | user |
| GET | `/api/bookings/me` | user |
| POST | `/api/bookings/:id/cancel` | booking owner |

Errors are JSON `{ "error": "..." }` with 400 (validation), 401, 403, 404 or 409 (duplicate event
code, double cancel, started event).

### Design
`routes (app.js)` -> `services` (business rules, no HTTP/SQL) -> `repositories` (SQL only).
The clock is injected so time-dependent rules are tested without waiting. Booking and cancel run
in a database transaction so seats cannot be oversold.

## Frontend

**Stack:** React 18, Vite, Tailwind CSS 3, HTML5/CSS3. Hash-based router, no UI kit.
Brand: **TicketNest**, deep teal with warm amber accents on a sand background; Fraunces for
headings, Inter for text. Responsive from phones to desktops.

Pages: log in / sign up, events dashboard with search and filters (name, venue, category, date range,
price range), booking dialog with ticket stepper and live total (Book is disabled when sold out or
started), My Bookings with Cancel, and an admin console (add, edit, delete events, add seats).

### Run locally (two terminals)
```bash
# 1. API
cd backend && npm install && export JWT_SECRET=a-long-random-secret ADMIN_EMAILS=admin@ticketnest.dev
npm run seed      # optional demo data: admin@ticketnest.dev / user@ticketnest.dev, password123
npm start

# 2. Web app (proxies /api to http://localhost:4000)
cd frontend && npm install && npm run dev     # http://localhost:5173
```
Frontend tests: `cd frontend && npm test`.

## Screenshots
Run both servers, then capture: login, events dashboard, booking dialog, My Bookings, admin console
(mobile and desktop widths). Save them in `docs/screenshots/` and link them here.

## My AI Usage

> Complete this section in your own words before submitting.

- **Tools used:** Claude (Anthropic) via Claude Code.
- **How I used it:** to draft failing tests from the kata's business rules and then the
  implementation; commits made with its help carry a `Co-Authored-By` trailer.
- **Reflection:** _write your own reflection on how AI changed your workflow, what you reviewed or
  changed by hand, and what you would do differently._

Chat history goes in [`prompts/`](prompts/), exactly as exported.
