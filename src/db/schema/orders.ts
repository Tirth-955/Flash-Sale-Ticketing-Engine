import { integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { reservations } from "./reservations.js";
import { users } from "./users.js";

export const orderStatusEnum = pgEnum("order_status", ["PENDING", "PAID", "FAILED", "REFUNDED"]);

export const orders = pgTable("orders", {
    id: uuid("id").defaultRandom().primaryKey(),

    reservationId: uuid("reservation_id")
        .notNull()
        .unique()
        .references(() => reservations.id, { onDelete: "restrict" }),

    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "restrict" }),

    amountCents: integer("amount_cents").notNull(),

    status: orderStatusEnum("status").notNull().default("PENDING"),

    providerRef: text("provider_ref"),
    
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
