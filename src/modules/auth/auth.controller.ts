import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../../utils/response.js";
import { validate } from "../../utils/validation.js";
import { authService } from "./auth.service.js";

const signupBody = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Must be a valid email address").transform((email) => email.toLowerCase()),
  password: z.string().min(1, "Password is required"),
  role: z.enum(["attendee", "organizer"]).optional().default("attendee"),
});

const loginBody = z.object({
  email: z.string().trim().email("Must be a valid email address").transform((email) => email.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

export const signup: RequestHandler = async (req, res) => {
  const input = validate(signupBody, req.body);
  const user = await authService.signup(input);
  sendSuccess(res, 201, "User registered successfully", user);
};

export const login: RequestHandler = async (req, res) => {
  const input = validate(loginBody, req.body);
  const result = await authService.login(input);
  sendSuccess(res, 200, "Login successful", result);
};
