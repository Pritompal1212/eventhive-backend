import { Router } from "express";
import auth from "../../middleware/auth.middleware.js";
import * as eventController from "./event.controller.js";

const eventRoute = Router();

eventRoute.post("/", auth("organizer"), eventController.create);
eventRoute.get("/", eventController.getAll);
eventRoute.get("/:id", eventController.getOne);
eventRoute.patch("/:id", auth(), eventController.update);
eventRoute.delete("/:id", auth(), eventController.remove);

export default eventRoute;
