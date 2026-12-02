import type { PoolClient } from "pg";
import { pool } from "../../config/db.js";
import type { AuthenticatedUser } from "../../middleware/auth.middleware.js";
import { AppError } from "../../utils/AppError.js";

interface EventSeats {
  id: number;
  organizer_id: number;
  available_seats: number;
  date: Date;
}

interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

async function lockEvent(client: PoolClient, eventId: number): Promise<EventSeats | null> {
  const result = await client.query<EventSeats>(
    `SELECT id, organizer_id, available_seats, date
     FROM events WHERE id = $1 FOR UPDATE`,
    [eventId],
  );
  return result.rows[0] ?? null;
}

async function create(
  eventId: number,
  user: AuthenticatedUser,
  tickets: number,
): Promise<BookingRow> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const event = await lockEvent(client, eventId);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id === user.id) {
      throw new AppError(403, "Organizers cannot book their own events");
    }
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Tickets cannot be booked after the event has started");
    }
    if (event.available_seats < tickets) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await client.query(
      `UPDATE events SET available_seats = available_seats - $2, updated_at = NOW()
       WHERE id = $1`,
      [eventId, tickets],
    );
    const result = await client.query<BookingRow>(
      `INSERT INTO bookings
        (event_id, attendee_id, tickets_booked, total_price, status)
       SELECT $1, $2, $3, (price * $3)::NUMERIC(12, 2), 'confirmed'
       FROM events WHERE id = $1
       RETURNING id, event_id, attendee_id, tickets_booked, total_price,
                 status, created_at, updated_at`,
      [eventId, user.id, tickets],
    );
    const booking = result.rows[0];
    if (!booking) throw new Error("Booking creation returned no record");
    await client.query("COMMIT");
    return booking;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Booking creation rollback failed", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

async function getMine(attendeeId: number) {
  const result = await pool.query<{
    id: number;
    event_id: number;
    event_title: string;
    event_date: Date;
    event_location: string;
    tickets_booked: number;
    total_price: string;
    status: "confirmed" | "cancelled";
    created_at: Date;
  }>(
    `SELECT b.id, e.id AS event_id, e.title AS event_title,
       e.date AS event_date, e.location AS event_location,
       b.tickets_booked, b.total_price, b.status, b.created_at
     FROM bookings b JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1 ORDER BY b.created_at DESC`,
    [attendeeId],
  );

  return result.rows.map((booking) => ({
    id: booking.id,
    event: {
      id: booking.event_id,
      title: booking.event_title,
      date: booking.event_date,
      location: booking.event_location,
    },
    tickets_booked: booking.tickets_booked,
    total_price: booking.total_price,
    status: booking.status,
    created_at: booking.created_at,
  }));
}

async function cancel(bookingId: number, user: AuthenticatedUser): Promise<BookingRow> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingLookup = await client.query<{ event_id: number }>(
      "SELECT event_id FROM bookings WHERE id = $1",
      [bookingId],
    );
    const eventId = bookingLookup.rows[0]?.event_id;
    if (eventId === undefined) throw new AppError(404, "Booking not found");

    const event = await lockEvent(client, eventId);
    if (!event) throw new AppError(404, "Booking not found");
    const bookingResult = await client.query<BookingRow>(
      `SELECT id, event_id, attendee_id, tickets_booked, total_price,
              status, created_at, updated_at
       FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId],
    );
    const booking = bookingResult.rows[0];
    if (!booking) throw new AppError(404, "Booking not found");
    if (booking.attendee_id !== user.id) {
      throw new AppError(403, "You do not have permission to cancel this booking");
    }
    if (booking.status === "cancelled") throw new AppError(409, "Booking is already cancelled");
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "A booking cannot be cancelled after the event has started");
    }

    const result = await client.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING id, event_id, attendee_id, tickets_booked, total_price,
                 status, created_at, updated_at`,
      [bookingId],
    );
    const cancelled = result.rows[0];
    if (!cancelled) throw new Error("Booking cancellation returned no record");
    await client.query(
      `UPDATE events SET available_seats = available_seats + $2, updated_at = NOW()
       WHERE id = $1`,
      [eventId, booking.tickets_booked],
    );
    await client.query("COMMIT");
    return cancelled;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Booking cancellation rollback failed", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

export const bookingService = { create, getMine, cancel };
