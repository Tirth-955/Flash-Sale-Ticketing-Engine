import type { Request, Response } from "express";
import { listEventsQuerySchema } from "./events.schema.js";
import {
    createEvent,
    getEventAvailability,
    getPublishedEventById,
    listPublishedEvents,
    publishEvent,
} from "./events.service.js";

export async function createEventHandler(req: Request, res: Response) {
    const event = await createEvent(req.body);

    res.status(201).json({ event });
}

export async function publishEventHandler(req: Request, res: Response) {
    const id = String(req.params.id);
    const event = await publishEvent(id);

    res.status(200).json({ event });
}

export async function listEventsHandler(req: Request, res: Response) {
    const { page, limit } = listEventsQuerySchema.parse(req.query);
    const result = await listPublishedEvents(page, limit);

    res.status(200).json(result);
}

export async function getEventHandler(req: Request, res: Response) {
    const id = String(req.params.id);
    const event = await getPublishedEventById(id);

    res.status(200).json({ event });
}

export async function getEventAvailabilityHandler(req: Request, res: Response) {
    const id = String(req.params.id);
    const availability = await getEventAvailability(id);

    res.status(200).json(availability);
}
