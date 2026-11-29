import { Router } from "express";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { redis } from "../../db/redis.js";

export const healthRouter: Router = Router();

healthRouter.get("/", async (req, res) => {
    let database: "up" | "down" = "up";
    let redisStatus: "up" | "down" = "up";

    try {
        await db.execute(sql`select 1`);
    } catch (err) {
        database = "down";
        req.log.warn({ err }, "database health check failed");
    }

    try {
        await redis.ping();
    } catch (err) {
        redisStatus = "down";
        req.log.warn({ err }, "redis health check failed");
    }

    const healthy = database === "up" && redisStatus === "up";

    res.status(healthy ? 200 : 503).json({
        status: healthy ? "ok" : "degraded",
        database,
        redis: redisStatus,
    });
});
