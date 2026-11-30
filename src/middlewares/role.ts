import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";

export function requireRole(...allowedRoles: Array<"USER" | "ADMIN">) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            throw new UnauthorizedError();
        }

        if (!allowedRoles.includes(req.user.role)) {
            throw new ForbiddenError();
        }

        next();
    };
}
