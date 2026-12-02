import { env } from "../../../config/env.js";
import { db } from "../../../db/db.js";
import { ConflictError, NotFoundError } from "../../../utils/errors.js";
import {
    decrementEventStock,
    findEventForUpdate,
    insertReservation,
} from "../reservations.repository.js";
import type { PurchaseStrategy, ReserveInput } from "./purchase-strategy.js";

// const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Pessimistic locking strategy:
 * locks the event row with SELECT ... FOR UPDATE inside a single transaction.
 */
export class PessimisticLockStrategy implements PurchaseStrategy {
    async reserve(input: ReserveInput) {
        return db.transaction(async (tx) => {
            const event = await findEventForUpdate(tx, input.eventId);

            if (!event || event.status !== "PUBLISHED") {
                throw new NotFoundError("Event not found");
            }

            const now = new Date();
            if (now < event.saleStart || now > event.saleEnd) {
                throw new ConflictError("SALE_NOT_OPEN", "Ticket sale is not currently open");
            }

            if (event.availableStock < input.quantity) {
                throw new ConflictError("SOLD_OUT", "Not enough tickets available");
            }

            // Artificial delay while holding the database row lock.
            // await sleep(7);

            await decrementEventStock(tx, input.eventId, input.quantity);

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
