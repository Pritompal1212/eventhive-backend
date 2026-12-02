import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export type UserRole = "attendee" | "organizer";

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

export function getAuthenticatedUser(req: Request): AuthenticatedUser {
  if (!req.user) throw new AppError(401, "Authentication token is required");
  return req.user;
}

const auth = (...roles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const authorization = req.headers.authorization?.trim();
    const token = authorization?.toLowerCase().startsWith("bearer ")
      ? authorization.slice(7).trim()
      : authorization;

    if (!token) {
      return next(new AppError(401, "Authentication token is required"));
    }

    try {
      const payload = jwt.verify(token, config.jwt_secret);
      if (
        typeof payload === "string" ||
        typeof payload.id !== "number" ||
        !Number.isSafeInteger(payload.id) ||
        payload.id < 1 ||
        (payload.role !== "attendee" && payload.role !== "organizer")
      ) {
        return next(new AppError(401, "Invalid or expired authentication token"));
      }

      const user = { id: payload.id, role: payload.role };
      req.user = user;

      if (roles.length > 0 && !roles.includes(user.role)) {
        return next(new AppError(403, "Insufficient permissions"));
      }

      return next();
    } catch {
      return next(new AppError(401, "Invalid or expired authentication token"));
    }
  };
};

export default auth;
