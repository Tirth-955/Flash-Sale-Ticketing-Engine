import crypto from "node:crypto";
import type { Request, Response } from "express";
import { UnauthorizedError } from "../../utils/errors.js";
import { reserveTickets } from "./reservations.service.js";

export async function createReservationHandler(req: Request, res: Response) {
    if (!req.user) {
        throw new UnauthorizedError();
    }

    const eventId = String(req.params.id);
    const { quantity } = req.body;
    const idempotencyKey = req.header("idempotency-key")?.trim() || crypto.randomUUID();

    const reservation = await reserveTickets({
        userId: req.user.id,
        eventId,
        quantity,
        idempotencyKey,
    });

    res.status(201).json({ reservation });
}
