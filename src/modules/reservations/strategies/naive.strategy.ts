import { env } from "../../../config/env.js";
import { db } from "../../../db/db.js";
import { ConflictError, NotFoundError } from "../../../utils/errors.js";
import {
    findEventForNaiveReserve,
    insertReservation,
    setEventAvailableStockNaive,
} from "../reservations.repository.js";
import type { PurchaseStrategy, ReserveInput } from "./purchase-strategy.js";

// const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Intentionally broken naive strategy:
 * no transaction, no lock, and absolute stock write computed in app memory.
 */
export class NaiveStrategy implements PurchaseStrategy {
    async reserve(input: ReserveInput) {
        const event = await findEventForNaiveReserve(db, input.eventId);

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

        // Artificial delay to make concurrent race conditions easier to reproduce.
        // await sleep(7);

        const nextStock = event.availableStock - input.quantity;

        await setEventAvailableStockNaive(db, input.eventId, nextStock);

        const expiresAt = new Date(Date.now() + env.RESERVATION_TTL_SECONDS * 1000);

        return insertReservation(
            db,
            input.userId,
            input.eventId,
            input.quantity,cls
            expiresAt,
            input.idempotencyKey
        );
    }
}
