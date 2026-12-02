import { Pool } from "pg";
import config from "./env.js";

export const pool = new Pool({
  connectionString: config.connection_string,
  ssl: { rejectUnauthorized: false },
});

pool.on("error", (error) => {
  console.error("unexpected postgreSQL error", error);
});

export const initDB = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role TEXT NOT NULL DEFAULT 'attendee'
          CHECK (role IN ('attendee', 'organizer')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL CHECK (length(trim(title)) > 0),
        description TEXT NOT NULL CHECK (length(trim(description)) > 0),
        category TEXT NOT NULL CHECK (length(trim(category)) > 0),
        date TIMESTAMPTZ NOT NULL,
        location TEXT NOT NULL CHECK (length(trim(location)) > 0),
        total_seats INTEGER NOT NULL CHECK (total_seats > 0),
        available_seats INTEGER NOT NULL
          CHECK (available_seats >= 0 AND available_seats <= total_seats),
        price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
        organizer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
        total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),
        status TEXT NOT NULL DEFAULT 'confirmed'
          CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query("CREATE INDEX IF NOT EXISTS events_created_at_idx ON events (created_at DESC)");
    await pool.query("CREATE INDEX IF NOT EXISTS bookings_attendee_created_at_idx ON bookings (attendee_id, created_at DESC)");
    await pool.query("CREATE INDEX IF NOT EXISTS bookings_event_status_idx ON bookings (event_id, status)");
    console.log("Database connected!!");
  } catch (error) {
    console.error("Database setup failed", error);
    throw error;
  }
};