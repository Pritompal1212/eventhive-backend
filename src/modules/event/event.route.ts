import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import * as eventController from "./event.controller.js";

const eventRoute = Router();

eventRoute.post("/", requireAuth, requireRole("organizer"), eventController.create);
eventRoute.get("/", eventController.getAll);
eventRoute.get("/:id", eventController.getOne);
eventRoute.patch("/:id", requireAuth, eventController.update);
eventRoute.delete("/:id", requireAuth, eventController.remove);

export default eventRoute;
