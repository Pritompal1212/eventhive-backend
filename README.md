# EventHive API

EventHive is a REST API for event discovery and ticket booking. Organizers can
create and manage events, and authenticated users can book tickets.

## Deployment

**Production API base URL:** https://eventhive-backend-nine.vercel.app

The Vercel project needs the production environment variables listed below.
The API will not start until `DATABASE_URL` and `JWT_SECRET` are configured in
Vercel's **Production** environment.

## Interview video

Add your interview video URL here before submitting this project.

## Requirements

- Node.js (LTS recommended)
- PostgreSQL database

## Local setup

```powershell
git clone https://github.com/Pritompal1212/eventhive-backend.git
Set-Location eventhive-backend
npm install
Copy-Item .env.example .env
```

Edit `.env` with your local PostgreSQL connection string and a private JWT
secret. The database must already exist; the API creates its tables when it
starts.

Start the development server:

```powershell
npm run dev
```

Build and run the compiled server:

```powershell
npm run build
npm start
```

The local API listens on `http://localhost:3000` by default.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Local server port. Defaults to `3000`. |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `JWT_SECRET` | Yes | Secret used to sign and verify authentication tokens. Use a long, random value and keep it private. |
| `JWT_EXPIRES_IN` | No | Token lifetime, such as `7d`. Defaults to `7d`. |

Use `.env.example` as the template. Never commit `.env` or paste secret values
into public places. For Vercel, add the required variables in **Project
Settings → Environment Variables** for the Production environment, then
redeploy.

## API conventions

- Send JSON request bodies with `Content-Type: application/json`.
- Protected routes accept `Authorization: Bearer <token>`.
- Success responses use this envelope:

```json
{
  "success": true,
  "message": "Operation completed",
  "data": {}
}
```

- Errors use `{ "success": false, "message": "..." }`. Validation errors can
  also include an `errors` array containing `field` and `message`.
- Common error status codes are `400` (invalid input or operation), `401`
  (missing or invalid token), `403` (insufficient permission), `404` (resource
  not found), `409` (conflict), and `500` (unexpected server error).

## API endpoints

All paths below are relative to `/api/v1`.

### Authentication

#### `POST /auth/signup`

Public. Registers a user. `role` is optional and defaults to `attendee`.

Request:

```json
{
  "name": "Alex Morgan",
  "email": "alex@example.com",
  "password": "your-password",
  "role": "attendee"
}
```

`role` must be `attendee` or `organizer`.

Success: `201 Created`. The `data` object contains `id`, `name`, `email`,
`role`, `created_at`, and `updated_at`. Passwords are not returned.

#### `POST /auth/login`

Public. Authenticates a registered user.

Request:

```json
{
  "email": "alex@example.com",
  "password": "your-password"
}
```

Success: `200 OK`.

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<jwt>",
    "user": {
      "id": 1,
      "name": "Alex Morgan",
      "email": "alex@example.com",
      "role": "attendee"
    }
  }
}
```

### Events

#### `POST /events`

Organizer token required. Creates an event; `available_seats` is initialized
from `total_seats`.

Request:

```json
{
  "title": "Community Music Night",
  "description": "An evening of live music.",
  "category": "Music",
  "date": "2027-06-15T18:00:00Z",
  "location": "City Hall",
  "total_seats": 120,
  "price": 25
}
```

All fields are required. `date` must be an ISO 8601 datetime with a timezone;
`total_seats` must be a positive integer and `price` must be non-negative.
Success: `201 Created`. The event data includes its id, submitted fields,
`available_seats`, `organizer_id`, `created_at`, and `updated_at`.

#### `GET /events`

Public. Returns events, newest first. An optional `search` query parameter
matches event titles and descriptions.

Example: `GET /api/v1/events?search=music`

Success: `200 OK`; `data` is an array of event objects.

#### `GET /events/:id`

Public. Returns one event, including its organizer's id, name, and email.
Success: `200 OK`. Returns `404 Not Found` if the event does not exist.

#### `PATCH /events/:id`

Authentication required. Only the event's organizer can update it. Send one or
more fields from the event creation request; an empty body is invalid. If
`total_seats` changes, available seats are recalculated based on confirmed
bookings.

Success: `200 OK`; `data` is the updated event. Returns `403 Forbidden` when
the authenticated user does not own the event.

#### `DELETE /events/:id`

Authentication required. Only the event's organizer can delete it. Events with
confirmed bookings cannot be deleted. Cancelled bookings are removed with the
event.

Success: `200 OK`.

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

### Bookings

#### `POST /bookings`

Authentication required. Books tickets for a future event with enough
available seats. An organizer cannot book their own event.

Request:

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

Both values must be positive integers. Success: `201 Created`; `data` contains
the booking id, event id, attendee id, ticket count, total price, status, and
timestamps.

#### `GET /bookings`

Authentication required. Returns bookings belonging to the authenticated
user, newest first. Success: `200 OK`; each item includes the booking details
and an `event` object containing its id, title, date, and location.

Booking cancellation is not currently exposed as an API route.
