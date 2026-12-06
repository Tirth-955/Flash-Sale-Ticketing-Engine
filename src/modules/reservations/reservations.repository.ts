import { and, eq, gte, lte, sql } from "drizzle-orm";
import type { DbExecutor } from "../../db/db.js";
import { events, reservations } from "../../db/schema/index.js";

import type { Reservation } from "../../db/schema/index.js";
import type { ReserveInput } from "./strategies/purchase-strategy.js";

export async function findEventForReserve(executor: DbExecutor, eventId: string) {
    const [event] = await executor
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

export async function findEventForUpdate(executor: DbExecutor, eventId: string) {
    const [event] = await executor
        .select({
            id: events.id,
            status: events.status,
            saleStart: events.saleStart,
            saleEnd: events.saleEnd,
            availableStock: events.availableStock,
        })
        .from(events)
        .where(eq(events.id, eventId))
        .for("update");

    return event;
}

export async function setEventAvailableStockNaive(
    executor: DbExecutor,
    eventId: string,
    newAvailableStock: number
) {
    await executor
        .update(events)
        .set({ availableStock: newAvailableStock })
        .where(eq(events.id, eventId));
}

export async function decrementEventStock(executor: DbExecutor, eventId: string, quantity: number) {
    await executor
        .update(events)
        .set({ availableStock: sql`${events.availableStock} - ${quantity}` })
        .where(eq(events.id, eventId));
}

export async function decrementEventStockAtomic(
    executor: DbExecutor,
    eventId: string,
    quantity: number
) {
    const [updated] = await executor
        .update(events)
        .set({ availableStock: sql`${events.availableStock} - ${quantity}` })
        .where(
            and(
                eq(events.id, eventId),
                eq(events.status, "PUBLISHED"),
                lte(events.saleStart, sql`now()`),
                gte(events.saleEnd, sql`now()`),
                gte(events.availableStock, quantity)
            )
        )
        .returning({
            id: events.id,
            availableStock: events.availableStock,
        });

    return updated;
}

export async function reserveAtomicOneStatement(
    executor: DbExecutor,
    input: ReserveInput,
    expiresAt: Date
): Promise<Reservation | undefined> {
    const dec = executor.$with("dec").as(
        executor
            .update(events)
            .set({ availableStock: sql`${events.availableStock} - ${input.quantity}` })
            .where(
                and(
                    eq(events.id, input.eventId),
                    eq(events.status, "PUBLISHED"),
                    lte(events.saleStart, sql`now()`),
                    gte(events.saleEnd, sql`now()`),
                    gte(events.availableStock, input.quantity)
                )
            )
            .returning({ id: events.id })
    );

    const [created] = await executor
        .with(dec)
        .insert(reservations)
        .select(
            executor
                .select({
                    id: sql`gen_random_uuid()`.as("id"),
                    userId: sql`${input.userId}::uuid`.as("user_id"),
                    eventId: dec.id,
                    quantity: sql`${input.quantity}::integer`.as("quantity"),
                    status: sql`'PENDING'::reservation_status`.as("status"),
                    expiresAt: sql`${expiresAt.toISOString()}::timestamptz`.as("expires_at"),
                    idempotencyKey: sql`${input.idempotencyKey}::text`.as("idempotency_key"),
                    createdAt: sql`now()`.as("created_at"),
                })
                .from(dec)
        )
        .returning();

    return created;
}

export async function insertReservation(
    executor: DbExecutor,
    userId: string,
    eventId: string,
    quantity: number,
    expiresAt: Date,
    idempotencyKey: string
) {
    const [created] = await executor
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
