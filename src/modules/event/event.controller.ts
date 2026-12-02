import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuthenticatedUser } from "../../middleware/auth.middleware.js";
import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/response.js";
import { idSchema, validate } from "../../utils/validation.js";
import { eventService } from "./event.service.js";

const eventFields = {
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),
  category: z.string().trim().min(1, "Category is required"),
  date: z.string().datetime({ offset: true }).transform((date) => new Date(date)),
  location: z.string().trim().min(1, "Location is required"),
  total_seats: z.number().int().positive("Must be greater than 0").max(2_147_483_647),
  price: z.number().finite().nonnegative("Must be 0 or greater").max(9_999_999_999.99),
};

const createEventBody = z.object(eventFields);
const updateEventBody = z.object({
  title: eventFields.title.optional(),
  description: eventFields.description.optional(),
  category: eventFields.category.optional(),
  date: eventFields.date.optional(),
  location: eventFields.location.optional(),
  total_seats: eventFields.total_seats.optional(),
  price: eventFields.price.optional(),
}).refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one updatable field is required",
});

export const create: RequestHandler = async (req, res) => {
  const input = validate(createEventBody, req.body);
  const event = await eventService.create(input, getAuthenticatedUser(req).id);
  sendSuccess(res, 201, "Event created successfully", event);
};

export const getAll: RequestHandler = async (req, res) => {
  const search = req.query.search === undefined
    ? undefined
    : validate(z.string(), req.query.search);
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
  const fields = validate(updateEventBody, req.body);
  const event = await eventService.update(id, fields, getAuthenticatedUser(req));
  sendSuccess(res, 200, "Event updated successfully", event);
};

export const remove: RequestHandler = async (req, res) => {
  const id = validate(idSchema, req.params.id);
  await eventService.remove(id, getAuthenticatedUser(req));
  sendSuccess(res, 200, "Event deleted successfully", null);
};
