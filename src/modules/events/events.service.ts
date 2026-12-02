import { db } from "../../db/db.js";
import type { Event } from "../../db/schema/index.js";
import { NotFoundError } from "../../utils/errors.js";
import { buildPaginatedResult, toPaginationParams } from "../../utils/pagination.js";
import {
    findEventById,
    findPublishedEventById,
    findPublishedEvents,
    insertEvent,
    updateEventStatusToPublished,
} from "./events.repository.js";
import type { CreateEventInput } from "./events.schema.js";

export function computeSaleState(event: Event, now: Date = new Date()) {
    if (event.status !== "PUBLISHED") {
        return "UNAVAILABLE";
    }

    if (now < event.saleStart) {
        return "UPCOMING";
    }

    if (now > event.saleEnd) {
        return "ENDED";
    }

    if (event.availableStock <= 0) {
        return "SOLD_OUT";
    }

    return "OPEN";
}

export async function createEvent(input: CreateEventInput) {
    return insertEvent(db, input);
}

export async function publishEvent(id: string) {
    const existing = await findEventById(db, id);
    if (!existing) {
        throw new NotFoundError("Event not found");
    }

    if (existing.status === "PUBLISHED") {
        return existing;
    }

    const updated = await updateEventStatusToPublished(db, id);
    if (!updated) {
        throw new NotFoundError("Event not found");
    }

    return updated;
}

export async function listPublishedEvents(page: number, limit: number) {
    const pagination = toPaginationParams(page, limit);
    const { items, total } = await findPublishedEvents(db, pagination.limit, pagination.offset);

    return buildPaginatedResult(items, total, pagination.page, pagination.limit);
}

export async function getPublishedEventById(id: string) {
    const event = await findPublishedEventById(db, id);
    if (!event) {
        throw new NotFoundError("Event not found");
    }

    return event;
}

export async function getEventAvailability(id: string) {
    const event = await findPublishedEventById(db, id);
    if (!event) {
        throw new NotFoundError("Event not found");
    }

    return {
        eventId: event.id,
        status: event.status,
        totalStock: event.totalStock,
        availableStock: event.availableStock,
        saleStart: event.saleStart,
        saleEnd: event.saleEnd,
        saleState: computeSaleState(event),
    };
}
