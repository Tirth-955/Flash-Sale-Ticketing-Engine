import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger.js";

const HEADER = "x-request-id";

const SAFE_ID = /^[A-Za-z0-9._:-]{8,128}$/;

export function requestId(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header(HEADER);
    const id = incoming !== undefined && SAFE_ID.test(incoming) ? incoming : randomUUID();

    req.id = id;
    req.log = logger.child({ reqId: id });
    res.setHeader(HEADER, id);

    const startedAt = process.hrtime.bigint();

    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
        const payload = {
            method: req.method,
            url: req.originalUrl,
            status: res.statusCode,
            durationMs: Math.round(durationMs * 100) / 100,
        };

        if (res.statusCode >= 500) {
            req.log.error(payload, "request failed");
        } else if (res.statusCode >= 400) {
            req.log.warn(payload, "request completed");
        } else {
            req.log.info(payload, "request completed");
        }
    });

    next();
}
