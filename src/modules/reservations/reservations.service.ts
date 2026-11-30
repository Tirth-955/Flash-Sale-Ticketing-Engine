import { env } from "../../config/env.js";
import { ConflictError, NotFoundError } from "../../utils/errors.js";
import {
    decrementEventStockNaive,
    findEventForNaiveReserve,
    insertReservation,
} from "./reservations.repository.js";

export async function reserveTicketsNaive(
    userId: string,
    eventId: string,
    quantity: number,
    idempotencyKey: string
) {
    const event = await findEventForNaiveReserve(eventId);
    if (!event || event.status !== "PUBLISHED") {
        throw new NotFoundError("Event not found");
    }

    const now = new Date();
    if (now < event.saleStart || now > event.saleEnd) {
        throw new ConflictError("SALE_NOT_OPEN", "Ticket sale is not currently open");
    }

    if (event.availableStock < quantity) {
        throw new ConflictError("SOLD_OUT", "Not enough tickets available");
    }

    await decrementEventStockNaive(eventId, quantity);

    const expiresAt = new Date(Date.now() + env.RESERVATION_TTL_SECONDS * 1000);

    return insertReservation(userId, eventId, quantity, expiresAt, idempotencyKey);
}
