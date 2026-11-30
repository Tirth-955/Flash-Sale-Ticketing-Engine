import { z } from "zod";

export const createEventSchema = z
    .object({
        name: z.string().trim().min(1, "Event name is required").max(200),
        description: z.string().trim().max(2000).optional(),
        venue: z.string().trim().min(1, "Venue is required").max(200),
        startsAt: z.coerce.date(),
        totalStock: z.number().int().positive("totalStock must be greater than 0"),
        priceCents: z.number().int().min(0, "priceCents must be non-negative"),
        status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
        saleStart: z.coerce.date(),
        saleEnd: z.coerce.date(),
    })
    .refine((data) => data.saleEnd > data.saleStart, {
        message: "saleEnd must be after saleStart",
        path: ["saleEnd"],
    })
    .refine((data) => data.startsAt >= data.saleStart, {
        message: "startsAt must be on or after saleStart",
        path: ["startsAt"],
    });

export const eventIdParamSchema = z.object({
    id: z.uuid("Invalid event id"),
});

export const listEventsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
