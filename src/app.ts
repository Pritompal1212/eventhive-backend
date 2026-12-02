import express from "express";
import authRoute from "./modules/auth/auth.route.js";
import bookingRoute from "./modules/booking/booking.route.js";
import eventRoute from "./modules/event/event.route.js";
import errorMiddleware from "./middleware/error.middleware.js";
import { AppError } from "./utils/AppError.js";

const app = express();

app.use(express.json());
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);

app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found"));
});
app.use(errorMiddleware);

export default app;
