import { integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const eventStatusEnum = pgEnum("event_status", ["DRAFT", "PUBLISHED", "CANCELLED"]);

export const events = pgTable("events", {
    id: uuid("id").defaultRandom().primaryKey(),

    name: text("name").notNull(),

    description: text("description"),

    venue: text("venue").notNull(),

    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),

    totalStock: integer("total_stock").notNull(),

    availableStock: integer("available_stock").notNull(),

    priceCents: integer("price_cents").notNull(),

    version: integer("version").notNull().default(0),

    status: eventStatusEnum("status").notNull().default("DRAFT"),

    saleStart: timestamp("sale_start", { withTimezone: true }).notNull(),

    saleEnd: timestamp("sale_end", { withTimezone: true }).notNull(),
    
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
