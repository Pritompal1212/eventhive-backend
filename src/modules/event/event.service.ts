import type { PoolClient } from "pg";
import { pool } from "../../config/db.js";
import type { AuthenticatedUser } from "../../middleware/auth.middleware.js";
import { AppError } from "../../utils/AppError.js";

interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

interface EventInput {
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  price: number;
}

type EventChanges = {
  [Key in keyof EventInput]?: EventInput[Key] | undefined;
};

const columns = `id, title, description, category, date, location, total_seats,
  available_seats, price, organizer_id, created_at, updated_at`;

async function findById(client: PoolClient, id: number, lock = false) {
  const result = await client.query<EventRow>(
    `SELECT ${columns} FROM events WHERE id = $1${lock ? " FOR UPDATE" : ""}`,
    [id],
  );
  return result.rows[0] ?? null;
}

async function getSoldTickets(client: PoolClient, eventId: number): Promise<number> {
  const result = await client.query<{ total: number }>(
    `SELECT COALESCE(SUM(tickets_booked), 0)::INTEGER AS total
     FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  const row = result.rows[0];
  if (!row) throw new Error("Ticket count query returned no result");
  return row.total;
}

async function create(input: EventInput, organizerId: number): Promise<EventRow> {
  const result = await pool.query<EventRow>(
    `INSERT INTO events
      (title, description, category, date, location, total_seats,
       available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${columns}`,
    [
      input.title, input.description, input.category, input.date,
      input.location, input.total_seats, input.price, organizerId,
    ],
  );
  const event = result.rows[0];
  if (!event) throw new Error("Event creation returned no record");
  return event;
}

async function getAll(search?: string): Promise<EventRow[]> {
  const result = search === undefined
    ? await pool.query<EventRow>(`SELECT ${columns} FROM events ORDER BY created_at DESC`)
    : await pool.query<EventRow>(
      `SELECT ${columns} FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [`%${search}%`],
    );
  return result.rows;
}

async function getOne(id: number) {
  const result = await pool.query<EventRow & {
    organizer_name: string;
    organizer_email: string;
  }>(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
       e.total_seats, e.available_seats, e.price, e.organizer_id,
       e.created_at, e.updated_at, u.name AS organizer_name,
       u.email AS organizer_email
     FROM events e JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id],
  );
  const event = result.rows[0];
  if (!event) throw new AppError(404, "Event not found");

  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    date: event.date,
    location: event.location,
    total_seats: event.total_seats,
    available_seats: event.available_seats,
    price: event.price,
    organizer_id: event.organizer_id,
    organizer: {
      id: event.organizer_id,
      name: event.organizer_name,
      email: event.organizer_email,
    },
    created_at: event.created_at,
    updated_at: event.updated_at,
  };
}

async function update(
  id: number,
  fields: EventChanges,
  user: AuthenticatedUser,
): Promise<EventRow> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const event = await findById(client, id, true);
    if (!event) throw new AppError(404, "Event not found");
    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError(403, "You do not have permission to update this event");
    }

    let availableSeats: number | undefined;
    if (fields.total_seats !== undefined) {
      availableSeats = fields.total_seats - await getSoldTickets(client, id);
      if (availableSeats < 0) {
        throw new AppError(400, "Total seats cannot be lower than confirmed tickets sold");
      }
    }

    const values: (string | number | Date)[] = [];
    const updates: string[] = [];
    const add = (column: string, value: string | number | Date) => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (fields.title !== undefined) add("title", fields.title);
    if (fields.description !== undefined) add("description", fields.description);
    if (fields.category !== undefined) add("category", fields.category);
    if (fields.date !== undefined) add("date", fields.date);
    if (fields.location !== undefined) add("location", fields.location);
    if (fields.total_seats !== undefined) add("total_seats", fields.total_seats);
    if (fields.price !== undefined) add("price", fields.price);
    if (availableSeats !== undefined) add("available_seats", availableSeats);
    values.push(id);

    const result = await client.query<EventRow>(
      `UPDATE events SET ${updates.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length} RETURNING ${columns}`,
      values,
    );
    const updated = result.rows[0];
    if (!updated) throw new Error("Event update returned no record");
    await client.query("COMMIT");
    return updated;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Event update rollback failed", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

async function remove(id: number, user: AuthenticatedUser): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const event = await findById(client, id, true);
    if (!event) throw new AppError(404, "Event not found");
    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError(403, "You do not have permission to delete this event");
    }
    if (await getSoldTickets(client, id)) {
      throw new AppError(400, "Cannot delete an event with confirmed bookings");
    }
    await client.query("DELETE FROM events WHERE id = $1", [id]);
    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Event deletion rollback failed", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

export const eventService = { create, getAll, getOne, update, remove };
