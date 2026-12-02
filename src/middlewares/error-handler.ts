import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError, NotFoundError, mapPgErrorToAppError } from "../utils/errors.js";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
    const log = req.log ?? logger;

    if (res.headersSent) {
        return;
    }

    const appError = err instanceof AppError ? err : mapPgErrorToAppError(err);

    if (appError) {
        const { statusCode, code, message, details } = appError;

        log.warn({ code, status: statusCode }, message);

        res.status(statusCode).json({
            error: { code, message, requestId: req.id, details },
        });

        return;
    }

    if (err instanceof ZodError) {
        const details = err.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
        }));

        log.warn({ code: "VALIDATION_ERROR", status: 400 }, "Request validation failed");

        res.status(400).json({
            error: {
                code: "VALIDATION_ERROR",
                message: "Request validation failed",
                requestId: req.id,
                details,
            },
        });

        return;
    }

    log.error({ err }, "Internal server error");

    res.status(500).json({
        error: {
            code: "INTERNAL_ERROR",
            message: "Internal server error",
            requestId: req.id,
        },
    });
}
