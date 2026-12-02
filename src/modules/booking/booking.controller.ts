import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuthenticatedUser } from "../../middleware/auth.middleware.js";
import { sendSuccess } from "../../utils/response.js";
import { idSchema, validate } from "../../utils/validation.js";
import { bookingService } from "./booking.service.js";

const bookingBody = z.object({
  event_id: z.number().int().positive("Must be a positive event id").max(2_147_483_647),
  tickets_booked: z.number().int().positive("Must be at least 1").max(2_147_483_647),
});

export const create: RequestHandler = async (req, res) => {
  const input = validate(bookingBody, req.body);
  const booking = await bookingService.create(
    input.event_id,
    getAuthenticatedUser(req),
    input.tickets_booked,
  );
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};

export const getMine: RequestHandler = async (req, res) => {
  const bookings = await bookingService.getMine(getAuthenticatedUser(req).id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancel: RequestHandler = async (req, res) => {
  const id = validate(idSchema, req.params.id);
  const booking = await bookingService.cancel(id, getAuthenticatedUser(req));
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};
