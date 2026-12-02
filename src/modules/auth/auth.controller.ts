import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { sendSuccess } from "../../utils/response.js";
import { validate } from "../../utils/validation.js";
import { authService } from "./auth.service.js";

const signupSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
  role: z.enum(["attendee", "organizer"]).default("attendee"),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

export const signup = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = validate(signupSchema, req.body);
    const user = await authService.signup(input);
    sendSuccess(res, 201, "User registered successfully", user);
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = validate(loginSchema, req.body);
    const result = await authService.login(input);
    sendSuccess(res, 200, "Login successful", result);
  } catch (error) {
    next(error);
  }
};