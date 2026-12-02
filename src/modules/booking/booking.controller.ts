import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../../utils/response.js";
import { idSchema, validate } from "../../utils/validation.js";
import { bookingService } from "./booking.service.js";

const bookingSchema = z.object({
  event_id: z.number().int().positive(),
  tickets_booked: z.number().int().positive("must be at least 1"),
});

export const create: RequestHandler = async (req, res) => {
  const input = validate(bookingSchema, req.body);
  const booking = await bookingService.create(
    input.event_id,
    req.user!,
    input.tickets_booked
  );
  sendSuccess(res, 201, "Ticket booked successfully", booking);
};

export const getMine: RequestHandler = async (req, res) => {
  const bookings = await bookingService.getMine(req.user!.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

// export const cancel: RequestHandler = async (req, res) => {
//   const id = validate(idSchema, req.params.id);
//   const booking = await bookingService.cancel(id, req.user!);
//   sendSuccess(res, 200, "Booking cancelled successfully", booking);
// };