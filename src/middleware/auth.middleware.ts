import type {NextFunction, Request, RequestHandler } from "express";
import type { JwtPayload } from "jsonwebtoken";
import jwt from "jsonwebtoken";
import config from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { pool } from "../config/db.js";


export type UserRole = "attendee" | "organizer";

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

export function getAuthenticatedUser(req: Request): AuthenticatedUser {
  if (!req.user) throw new AppError(401, "Authentication token is required");
  return req.user;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function extractToken(authorization: string | undefined): string | null {
  if (!authorization) {
    return null;
  }

  const value = authorization.trim();
  if (/^Bearer\b/i.test(value)) {
    const match = /^Bearer\s+(\S+)$/i.exec(value);
    return match?.[1] ?? null;
  }

  return value && !/\s/.test(value) ? value : null;
}

function isAuthenticatedUser(value: string | JwtPayload): value is JwtPayload & AuthenticatedUser {
  return (
    typeof value === "object" &&
    typeof value.id === "number" &&
    Number.isSafeInteger(value.id) &&
    value.id > 0 &&
    (value.role === "attendee" || value.role === "organizer")
  );
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = extractToken(req.get("authorization"));
  if (!token) {
    next(new AppError(401, "Authentication token is required"));
    return;
  }

  try {
    const payload = jwt.verify(token, config.jwt_secret);
    if (typeof payload === "string" || !isAuthenticatedUser(payload)) {
      next(new AppError(401, "Invalid or expired authentication token"));
      return;
    }
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    next(new AppError(401, "Invalid or expired authentication token"));
  }
};

export function requireRole(role: UserRole): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, "Authentication token is required"));
      return;
    }
    if (req.user.role !== role) {
      next(new AppError(403, "Insufficient permissions"));
      return;
    }
    next();
  };
}