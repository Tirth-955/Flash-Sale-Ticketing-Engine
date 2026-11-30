import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import { validate } from "../../middlewares/validate.js";
import { createReservationHandler } from "./reservations.controller.js";
import { createReservationParamsSchema, createReservationSchema } from "./reservations.schema.js";

export const eventReservationsRouter: Router = Router();

eventReservationsRouter.post(
    "/:id/reservations",
    requireAuth,
    validate({
        params: createReservationParamsSchema,
        body: createReservationSchema,
    }),
    createReservationHandler
);
