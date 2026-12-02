import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../../utils/response.js";
import { idSchema, validate } from "../../utils/validation.js";
import { eventService } from "./event.service.js";

const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  date: z.string().datetime({ offset: true }).transform((date) => new Date(date)),
  location: z.string().min(1),
  total_seats: z.number().int().positive(),
  price: z.number().nonnegative(),
});

// same fields, but all optional, and at least one must be sent
const updateSchema = createSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const create: RequestHandler = async (req, res) => {
  const input = validate(createSchema, req.body);
  const event = await eventService.create(input, req.user!.id);
  sendSuccess(res, 201, "Event created successfully", event);
};

export const getAll: RequestHandler = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const events = await eventService.getAll(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
};

export const getOne: RequestHandler = async (req, res) => {
  const id = validate(idSchema, req.params.id);
  const event = await eventService.getOne(id);
  sendSuccess(res, 200, "Event retrieved successfully", event);
};

export const update: RequestHandler = async (req, res) => {
  const id = validate(idSchema, req.params.id);
  const fields = validate(updateSchema, req.body);
  const event = await eventService.update(id, fields, req.user!);
  sendSuccess(res, 200, "Event updated successfully", event);
};

export const remove: RequestHandler = async (req, res) => {
  const id = validate(idSchema, req.params.id);
  await eventService.remove(id, req.user!);
  sendSuccess(res, 200, "Event deleted successfully", null);
};