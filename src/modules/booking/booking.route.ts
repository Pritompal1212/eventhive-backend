import { Router } from "express";
import auth from "../../middleware/auth.middleware.js";
import * as bookingController from "./booking.controller.js";

const bookingRoute = Router();

bookingRoute.post("/", auth(), bookingController.create);
bookingRoute.get("/", auth(), bookingController.getMine);
// bookingRoute.patch("/:id/cancel", auth(), bookingController.cancel);

export default bookingRoute;
