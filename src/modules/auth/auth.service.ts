import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import config from "../../config/env.js";
import { pool } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import type { UserRole } from "../../middleware/auth.middleware.js";

interface UserRow {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

interface UserWithPassword extends UserRow {
  password: string;
}

interface SignupInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

interface LoginInput {
  email: string;
  password: string;
}

function isDuplicateEmail(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

async function signup(input: SignupInput): Promise<UserRow> {
  const password = await bcrypt.hash(input.password, 10);
  try {
    const result = await pool.query<UserRow>(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [input.name, input.email, password, input.role],
    );
    const user = result.rows[0];
    if (!user) throw new Error("User registration returned no record");
    return user;
  } catch (error) {
    if (isDuplicateEmail(error)) throw new AppError(409, "Email already registered");
    throw error;
  }
}

async function login(input: LoginInput) {
  const result = await pool.query<UserWithPassword>(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users WHERE email = $1`,
    [input.email],
  );
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new AppError(401, "Invalid email or password");
  }

  const options: SignOptions = {
    expiresIn: config.jwt_expires_in as NonNullable<SignOptions["expiresIn"]>,
  };
  const token = jwt.sign({ id: user.id, role: user.role }, config.jwt_secret, options);
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

export const authService = { signup, login };
