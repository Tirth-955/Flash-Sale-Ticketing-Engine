import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

export const redis = new Redis(env.REDIS_URL, {
    connectTimeout: 1_500,
    maxRetriesPerRequest: 1,
    retryStrategy: (attempt) => Math.min(attempt * 250, 2_000),
});

let redisDown = false;

redis.on("error", (err) => {
    if (!redisDown) {
        redisDown = true;
        logger.error({ err }, "redis connection lost; retrying");
    }
});

redis.on("ready", () => {
    if (redisDown) {
        redisDown = false;
        logger.info("redis reconnected");
    }
});
