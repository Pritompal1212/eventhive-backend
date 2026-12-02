import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import * as bookingController from "./booking.controller.js";

const bookingRoute = Router();

bookingRoute.post("/", requireAuth, bookingController.create);
bookingRoute.get("/", requireAuth, bookingController.getMine);
bookingRoute.patch("/:id/cancel", requireAuth, bookingController.cancel);

export default bookingRoute;
