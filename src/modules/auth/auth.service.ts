import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import config from "../../config/env.js";
import { pool } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";

type Role = "attendee" | "organizer";

interface SignupInput {
  name: string;
  email: string;
  password: string;
  role: Role;
}

interface LoginInput {
  email: string;
  password: string;
}

async function signup(input: SignupInput) {
  // never store the plain password
  const hashedPassword = await bcrypt.hash(input.password, 10);

  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [input.name, input.email, hashedPassword, input.role]
    );
    return result.rows[0];
  } catch (error: any) {
    // 23505 = unique violation in Postgres, so the email already exists
    if (error.code === "23505") {
      throw new AppError(409, "Email already registered");
    }
    throw error;
  }
}

async function login(input: LoginInput) {
  const result = await pool.query(
    "SELECT id, name, email, password, role FROM users WHERE email = $1",
    [input.email]
  );
  const user = result.rows[0];

  // same message for wrong email and wrong password, as the spec says
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password);
  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign({ id: user.id, role: user.role }, config.jwt_secret, {
    expiresIn: config.jwt_expires_in as NonNullable<SignOptions["expiresIn"]>,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export const authService = { signup, login };