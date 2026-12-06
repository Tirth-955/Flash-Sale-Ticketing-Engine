import { env } from "../../../config/env.js";
import { db } from "../../../db/db.js";
import { ConflictError, NotFoundError } from "../../../utils/errors.js";
import { findEventForReserve, reserveAtomicOneStatement } from "../reservations.repository.js";
import type { PurchaseStrategy, ReserveInput } from "./purchase-strategy.js";

/**
 * Atomic strategy:
 * decrement stock + insert reservation in ONE SQL statement.
 * Fast path = 1 query. The extra SELECT only runs when the reservation failed,
 * to report the right error.
 */
export class AtomicUpdateStrategy implements PurchaseStrategy {
    async reserve(input: ReserveInput) {
        const expiresAt = new Date(Date.now() + env.RESERVATION_TTL_SECONDS * 1000);

        const reservation = await reserveAtomicOneStatement(db, input, expiresAt);
        if (reservation) return reservation;

        const event = await findEventForReserve(db, input.eventId);

        if (!event || event.status !== "PUBLISHED") {
            throw new NotFoundError("Event not found");
        }

        const now = new Date();
        if (now < event.saleStart || now > event.saleEnd) {
            throw new ConflictError("SALE_NOT_OPEN", "Ticket sale is not currently open");
        }

        throw new ConflictError("SOLD_OUT", "Not enough tickets available");
    }
}
