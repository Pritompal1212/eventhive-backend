import { pool } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";

async function create(eventId: number, user: { id: number }, tickets: number) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // for update locks the row so two people can't take the last seat together
    const eventResult = await client.query(
      "SELECT id, organizer_id, available_seats, date, price FROM events WHERE id = $1 FOR UPDATE",
      [eventId]
    );
    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id === user.id) {
      throw new AppError(403, "Organizers cannot book their own events");
    }
    if (new Date(event.date) <= new Date()) {
      throw new AppError(400, "Tickets cannot be booked after the event has started");
    }
    if (event.available_seats < tickets) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await client.query(
      "UPDATE events SET available_seats = available_seats - $2, updated_at = NOW() WHERE id = $1",
      [eventId, tickets]
    );

    const bookingResult = await client.query(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3::int, $4::numeric * $3::int, 'confirmed')
       RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`,
      [eventId, user.id, tickets, event.price]
    );

    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function getMine(userId: number) {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title, e.date, e.location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [userId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.title,
      date: row.date,
      location: row.location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
}

async function cancel(bookingId: number, user: { id: number }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // lock the booking and its event together
    const found = await client.query(
      `SELECT b.id, b.event_id, b.attendee_id, b.tickets_booked, b.status, e.date AS event_date
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE`,
      [bookingId]
    );
    const booking = found.rows[0];

    if (!booking) {
      throw new AppError(404, "Booking not found");
    }
    if (booking.attendee_id !== user.id) {
      throw new AppError(403, "You do not have permission to cancel this booking");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    if (new Date(booking.event_date) <= new Date()) {
      throw new AppError(400, "A booking cannot be cancelled after the event has started");
    }

    const updated = await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`,
      [bookingId]
    );

    // give the seats back
    await client.query(
      "UPDATE events SET available_seats = available_seats + $2, updated_at = NOW() WHERE id = $1",
      [booking.event_id, booking.tickets_booked]
    );

    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export const bookingService = { create, getMine, cancel };