import { eq, sql } from "drizzle-orm";
import { db } from "../../db/db.js";
import { events, reservations } from "../../db/schema/index.js";

export async function findEventForNaiveReserve(eventId: string) {
    const [event] = await db
        .select({
            id: events.id,
            status: events.status,
            saleStart: events.saleStart,
            saleEnd: events.saleEnd,
            availableStock: events.availableStock,
        })
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

    return event;
}

export async function decrementEventStockNaive(eventId: string, quantity: number) {
    await db
        .update(events)
        .set({
            availableStock: sql`${events.availableStock} - ${quantity}`,
        })
        .where(eq(events.id, eventId));
}

export async function insertReservation(
    userId: string,
    eventId: string,
    quantity: number,
    expiresAt: Date,
    idempotencyKey: string
) {
    const [created] = await db
        .insert(reservations)
        .values({
            userId,
            eventId,
            quantity,
            status: "PENDING",
            expiresAt,
            idempotencyKey,
        })
        .returning();

    if (!created) {
        throw new Error("Failed to insert reservation");
    }

    return created;
}
