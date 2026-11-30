import express, { type Application } from "express";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { requestId } from "./middlewares/request-id.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { adminEventsRouter, eventsRouter } from "./modules/events/events.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { eventReservationsRouter } from "./modules/reservations/reservations.routes.js";

export function createApp(): Application {
    const app = express();

    app.disable("x-powered-by");
    app.use(requestId);
    app.use(express.json({ limit: "100kb" }));

    app.use("/health", healthRouter);
    app.use("/auth", authRouter);
    app.use("/events", eventsRouter);
    app.use("/events", eventReservationsRouter);
    app.use("/admin/events", adminEventsRouter);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
