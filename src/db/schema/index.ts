import { relations } from "drizzle-orm";
import { events } from "./events.js";
import { idempotencyKeys } from "./idempotency-keys.js";
import { orders } from "./orders.js";
import { reservations } from "./reservations.js";
import { users } from "./users.js";

export * from "./users.js";
export * from "./events.js";
export * from "./reservations.js";
export * from "./orders.js";
export * from "./idempotency-keys.js";

export const usersRelations = relations(users, ({ many }) => ({
    reservations: many(reservations),
    orders: many(orders),
    idempotencyKeys: many(idempotencyKeys),
}));

export const eventsRelations = relations(events, ({ many }) => ({
    reservations: many(reservations),
}));

export const reservationsRelations = relations(reservations, ({ one }) => ({
    user: one(users, {
        fields: [reservations.userId],
        references: [users.id],
    }),
    event: one(events, {
        fields: [reservations.eventId],
        references: [events.id],
    }),
    order: one(orders, {
        fields: [reservations.id],
        references: [orders.reservationId],
    }),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
    reservation: one(reservations, {
        fields: [orders.reservationId],
        references: [reservations.id],
    }),
    user: one(users, {
        fields: [orders.userId],
        references: [users.id],
    }),
}));

export const idempotencyKeysRelations = relations(idempotencyKeys, ({ one }) => ({
    user: one(users, {
        fields: [idempotencyKeys.userId],
        references: [users.id],
    }),
}));
