import { sql } from "drizzle-orm";
import {
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    text,
    timestamp,
    unique,
    uuid,
} from "drizzle-orm/pg-core";
import { events } from "./events.js";
import { users } from "./users.js";

export const reservationStatusEnum = pgEnum("reservation_status", [
    "PENDING",
    "CONFIRMED",
    "EXPIRED",
    "CANCELLED",
]);

export const reservations = pgTable(
    "reservations",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "restrict" }),

        eventId: uuid("event_id")
            .notNull()
            .references(() => events.id, { onDelete: "restrict" }),

        quantity: integer("quantity").notNull(),

        status: reservationStatusEnum("status").notNull().default("PENDING"),

        expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

        idempotencyKey: text("idempotency_key").notNull(),

        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        unique("reservations_user_idempotency_key_unique").on(table.userId, table.idempotencyKey),
        check("reservations_quantity_positive", sql`${table.quantity} > 0`),
        index("reservations_user_created_at_idx").on(table.userId, table.createdAt.desc()),
        index("reservations_status_expires_at_idx").on(table.status, table.expiresAt),
        index("reservations_event_id_idx").on(table.eventId),
    ]
);

export type Reservation = typeof reservations.$inferSelect;
export type NewReservation = typeof reservations.$inferInsert;
