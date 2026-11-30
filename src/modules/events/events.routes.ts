import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import { requireRole } from "../../middlewares/role.js";
import { validate } from "../../middlewares/validate.js";
import {
    createEventHandler,
    getEventAvailabilityHandler,
    getEventHandler,
    listEventsHandler,
    publishEventHandler,
} from "./events.controller.js";
import { createEventSchema, eventIdParamSchema, listEventsQuerySchema } from "./events.schema.js";

export const eventsRouter: Router = Router();

eventsRouter.get("/", validate({ query: listEventsQuerySchema }), listEventsHandler);

eventsRouter.get("/:id", validate({ params: eventIdParamSchema }), getEventHandler);

eventsRouter.get(
    "/:id/availability",
    validate({ params: eventIdParamSchema }),
    getEventAvailabilityHandler
);

export const adminEventsRouter: Router = Router();

adminEventsRouter.use(requireAuth, requireRole("ADMIN"));

adminEventsRouter.post("/", validate({ body: createEventSchema }), createEventHandler);

adminEventsRouter.patch(
    "/:id/publish",
    validate({ params: eventIdParamSchema }),
    publishEventHandler
);
