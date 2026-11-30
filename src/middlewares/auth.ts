import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { UnauthorizedError } from "../utils/errors.js";

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new UnauthorizedError("Missing Authorization header");
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        throw new UnauthorizedError("Missing bearer token");
    }

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as any;

        if (!decoded.sub || !decoded.email || !decoded.role) {
            throw new UnauthorizedError("Invalid token payload");
        }

        req.user = {
            id: decoded.sub,
            email: decoded.email,
            role: decoded.role,
        };

        next();
    } catch (error) {
        if (error instanceof UnauthorizedError) {
            throw error;
        }

        throw new UnauthorizedError("Invalid or expired token");
    }
}
