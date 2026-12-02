import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export type UserRole = "attendee" | "organizer";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        role: UserRole;
      };
    }
  }
}

// roles is optional: auth() = any logged-in user, auth("organizer") = organizers only
const auth = (...roles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;

    if (!header) {
      return next(new AppError(401, "Authentication token is required"));
    }

    // accept both "Bearer <token>" and just "<token>"
    const token = header.startsWith("Bearer ") ? header.slice(7) : header;

    try {
      const decoded = jwt.verify(token, config.jwt_secret) as {
        id: number;
        role: UserRole;
      };

      req.user = { id: decoded.id, role: decoded.role };

      if (roles.length > 0 && !roles.includes(decoded.role)) {
        return next(new AppError(403, "Insufficient permissions"));
      }

      next();
    } catch {
      next(new AppError(401, "Invalid or expired authentication token"));
    }
  };
};

export default auth;