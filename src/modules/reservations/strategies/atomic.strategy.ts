import { env } from "../../../config/env.js";
import { db } from "../../../db/db.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../../utils/errors.js";
import {
    decrementEventStockAtomic,
    findEventForReserve,
    insertReservation,
} from "../reservations.repository.js";
import type { PurchaseStrategy, ReserveInput } from "./purchase-strategy.js";

/**
 * Atomic conditional update strategy (default):
 * decrements stock only when the event is published, on sale, and has enough stock.
 */
export class AtomicUpdateStrategy implements PurchaseStrategy {
    async reserve(input: ReserveInput) {
        return db.transaction(async (tx) => {
            const updated = await decrementEventStockAtomic(tx, input.eventId, input.quantity);

            if (!updated) {
                const event = await findEventForReserve(tx, input.eventId);

                if (!event || event.status !== "PUBLISHED") {
                    throw new NotFoundError("Event not found");
                }

                const now = new Date();
                if (now < event.saleStart || now > event.saleEnd) {
                    throw new ForbiddenError("Ticket sale is not currently open");
                }

                throw new ConflictError("SOLD_OUT", "Not enough tickets available");
            }

            const expiresAt = new Date(Date.now() + env.RESERVATION_TTL_SECONDS * 1000);

            return insertReservation(
                tx,
                input.userId,
                input.eventId,
                input.quantity,
                expiresAt,
                input.idempotencyKey
            );
        });
    }
}
