import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError, NotFoundError } from "../utils/errors.js";

interface Normalized {
    status: number;
    code: string;
    message: string;
    details?: unknown;
}

function normalize(err: unknown): Normalized {
    if (err instanceof AppError) {
        return {
            status: err.statusCode,
            code: err.code,
            message: err.message,
            details: err.details,
        };
    }

    if (err instanceof ZodError) {
        return {
            status: 400,
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            details: err.issues.map((i) => ({
                path: i.path.map(String).join("."),
                message: i.message,
            })),
        };
    }

    const e = err as {
        status?: number;
        statusCode?: number;
        type?: string;
        message?: string;
    } | null;
    const status = e?.status ?? e?.statusCode;
    if (typeof status === "number" && status >= 400 && status < 500) {
        return {
            status,
            code: e?.type?.toUpperCase().replace(/[^A-Z0-9]+/g, "_") ?? "BAD_REQUEST",
            message: e?.message ?? "Request failed",
        };
    }

    return { status: 500, code: "INTERNAL_ERROR", message: "Internal server error" };
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
    const { status, code, message, details } = normalize(err);
    const log = req.log ?? logger;

    if (status >= 500) {
        log.error({ err }, message);
    } else {
        log.warn({ code, status }, message);
    }

    if (res.headersSent) {
        return;
    }

    res.status(status).json({ error: { code, message, requestId: req.id, details } });
}
