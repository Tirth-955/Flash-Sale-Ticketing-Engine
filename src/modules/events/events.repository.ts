import { and, asc, count, eq } from "drizzle-orm";
import { db } from "../../db/db.js";
import { events } from "../../db/schema/index.js";
import type { CreateEventInput } from "./events.schema.js";

export async function insertEvent(input: CreateEventInput) {
    const [created] = await db
        .insert(events)
        .values({
            name: input.name,
            description: input.description ?? null,
            venue: input.venue,
            startsAt: input.startsAt,
            totalStock: input.totalStock,
            availableStock: input.totalStock,
            priceCents: input.priceCents,
            status: input.status,
            saleStart: input.saleStart,
            saleEnd: input.saleEnd,
        })
        .returning();

    if (!created) {
        throw new Error("Failed to insert event");
    }

    return created;
}

export async function updateEventStatusToPublished(id: string) {
    const [updated] = await db
        .update(events)
        .set({ status: "PUBLISHED" })
        .where(eq(events.id, id))
        .returning();

    return updated;
}

export async function findPublishedEvents(limit: number, offset: number) {
    const [items, totalRows] = await Promise.all([
        db
            .select()
            .from(events)
            .where(eq(events.status, "PUBLISHED"))
            .orderBy(asc(events.saleStart), asc(events.createdAt))
            .limit(limit)
            .offset(offset),
        db.select({ total: count() }).from(events).where(eq(events.status, "PUBLISHED")),
    ]);

    return {
        items,
        total: totalRows[0]?.total ?? 0,
    };
}

export async function findPublishedEventById(id: string) {
    const [event] = await db
        .select()
        .from(events)
        .where(and(eq(events.id, id), eq(events.status, "PUBLISHED")))
        .limit(1);

    return event;
}

export async function findEventById(id: string) {
    const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);

    return event;
}
