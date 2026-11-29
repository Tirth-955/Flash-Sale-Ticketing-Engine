import { integer, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { events } from "./events.js";
import { users } from "./users.js";

export const reservationStatusEnum = pgEnum("reservation_status", [
    "PENDING",
    "CONFIRMED",
    "EXPIRED",
    "CANCELLED",
]);

export const reservations = pgTable("reservations", {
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

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Reservation = typeof reservations.$inferSelect;
export type NewReservation = typeof reservations.$inferInsert;
