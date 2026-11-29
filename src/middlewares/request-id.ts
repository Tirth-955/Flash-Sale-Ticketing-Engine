import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger.js";

export function requestId(req: Request, res: Response, next: NextFunction): void {
    const id = req.header("x-request-id") || randomUUID();

    req.id = id;
    req.log = logger.child({ reqId: id });
    res.setHeader("x-request-id", id);

    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1e6;

        req.log.info(
            {
                method: req.method,
                url: req.originalUrl,
                status: res.statusCode,
                durationMs: Math.round(durationMs * 100) / 100,
            },
            "request completed"
        );
    });

    next();
}
