import { pool } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";

const columns = `id, title, description, category, date, location, total_seats,
  available_seats, price, organizer_id, created_at, updated_at`;

async function create(input: any, organizerId: number) {
  const result = await pool.query(
    `INSERT INTO events
      (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${columns}`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price,
      organizerId,
    ]
  );
  return result.rows[0];
}

async function getAll(search?: string) {
  if (search === undefined) {
    const result = await pool.query(
      `SELECT ${columns} FROM events ORDER BY created_at DESC`
    );
    return result.rows;
  }

  const result = await pool.query(
    `SELECT ${columns} FROM events
     WHERE title ILIKE $1 OR description ILIKE $1
     ORDER BY created_at DESC`,
    [`%${search}%`]
  );
  return result.rows;
}

async function getOne(id: number) {
  const result = await pool.query(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
            e.total_seats, e.available_seats, e.price, e.organizer_id,
            e.created_at, e.updated_at,
            u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );
  const row = result.rows[0];

  if (!row) {
    throw new AppError(404, "Event not found");
  }

  // pull the organizer columns out and put them in a nested object
  const { organizer_name, organizer_email, ...event } = row;

  return {
    ...event,
    organizer: {
      id: event.organizer_id,
      name: organizer_name,
      email: organizer_email,
    },
  };
}

async function update(id: number, fields: any, user: { id: number }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // lock the event so a booking can't change the seats while we update
    const found = await client.query(
      "SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE",
      [id]
    );
    const event = found.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== user.id) {
      throw new AppError(403, "You do not have permission to update this event");
    }

    const values: any[] = [];
    const updates: string[] = [];

    // only these column names can ever go into the SQL text, values stay as $1, $2...
    const allowed = ["title", "description", "category", "date", "location", "total_seats", "price"];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        values.push(fields[key]);
        updates.push(`${key} = $${values.length}`);
      }
    }

    // if total seats changed, recalculate the available seats
    if (fields.total_seats !== undefined) {
      const soldResult = await client.query(
        `SELECT COALESCE(SUM(tickets_booked), 0)::INTEGER AS sold
         FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
        [id]
      );
      const availableSeats = fields.total_seats - soldResult.rows[0].sold;

      if (availableSeats < 0) {
        throw new AppError(400, "Total seats cannot be lower than confirmed tickets sold");
      }

      values.push(availableSeats);
      updates.push(`available_seats = $${values.length}`);
    }

    values.push(id);
    const result = await client.query(
      `UPDATE events SET ${updates.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING ${columns}`,
      values
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function remove(id: number, user: { id: number }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const found = await client.query(
      "SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE",
      [id]
    );
    const event = found.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== user.id) {
      throw new AppError(403, "You do not have permission to delete this event");
    }

    const confirmed = await client.query(
      "SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1",
      [id]
    );
    if (confirmed.rows.length > 0) {
      throw new AppError(400, "Cannot delete an event with confirmed bookings");
    }

    // cancelled bookings are deleted with it (ON DELETE CASCADE)
    await client.query("DELETE FROM events WHERE id = $1", [id]);

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export const eventService = { create, getAll, getOne, update, remove };

