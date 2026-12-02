# EventHive API

A TypeScript, Express 5, and PostgreSQL API for event discovery, organizer event
management, and ticket bookings.

## Requirements

- Node.js 22 or later
- PostgreSQL

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `JWT_SECRET`,
   `JWT_EXPIRES_IN`, and `PORT`.
3. Start the development server with `npm run dev`.

The server creates the `users`, `events`, and `bookings` tables and their
indexes on startup. Keep `.env` private; do not commit database credentials or
JWT secrets.

## Commands

- `npm run dev` — run with TypeScript watch mode.
- `npm run build` — type-check and compile to `dist`.
- `npm start` — run the compiled server.

## API

All routes are prefixed with `/api/v1`.

| Method | Path | Access |
| --- | --- | --- |
| POST | `/auth/signup` | Public |
| POST | `/auth/login` | Public |
| POST | `/events` | Organizer |
| GET | `/events` | Public; optional `search` query |
| GET | `/events/:id` | Public |
| PATCH | `/events/:id` | Owning organizer |
| DELETE | `/events/:id` | Owning organizer |
| POST | `/bookings` | Authenticated user |
| GET | `/bookings` | Authenticated user; own bookings |
| PATCH | `/bookings/:id/cancel` | Booking owner |

Protected routes accept `Authorization: Bearer <token>` or
`Authorization: <token>`. Signup accepts an optional `role` of `attendee` or
`organizer`; omitted roles default to `attendee`.

Requests and responses use the field names and success/error envelopes in the
assignment specification. Event creation, booking, cancellation, seat changes,
and event deletion use database transactions to preserve inventory and booking
rules.