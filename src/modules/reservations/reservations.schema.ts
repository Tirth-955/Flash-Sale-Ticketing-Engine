import { z } from "zod";
import { env } from "../../config/env.js";

export const createReservationParamsSchema = z.object({
    id: z.uuid("Invalid event id"),
});

export const createReservationSchema = z.object({
    quantity: z
        .number()
        .int("Quantity must be an integer")
        .min(1, "Quantity must be at least 1")
        .max(
            env.MAX_TICKETS_PER_RESERVATION,
            `Quantity cannot exceed ${env.MAX_TICKETS_PER_RESERVATION} tickets per reservation`
        ),
});
