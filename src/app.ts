import express, { type Application } from "express";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { requestId } from "./middlewares/request-id.js";

export function createApp(): Application {
    const app = express();

    app.disable("x-powered-by");
    app.use(requestId);
    app.use(express.json({ limit: "100kb" }));

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
