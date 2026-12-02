import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { closeDb } from "./db/db.js";
import { redis } from "./db/redis.js";

const server = createApp().listen(env.PORT, () => {
    logger.info(
        { port: env.PORT, env: env.NODE_ENV, strategy: env.PURCHASE_STRATEGY },
        "HTTP server listening"
    );
});

function shutdown(signal: NodeJS.Signals): void {
    logger.info({ signal }, "shutting down");

    server.close(async (error) => {
        if (error) {
            logger.error({ err: error }, "shutdown failed");
            process.exit(1);
        }

        redis.disconnect();
        await closeDb();
        process.exit(0);
    });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
