import {
    integer,
    jsonb,
    pgEnum,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users.js";

export const idempotencyStateEnum = pgEnum("idempotency_state", ["IN_PROGRESS", "COMPLETED"]);

export const idempotencyKeys = pgTable(
    "idempotency_keys",
    {
        key: text("key").notNull(),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),

        endpoint: text("endpoint").notNull(),

        requestHash: text("request_hash").notNull(),

        state: idempotencyStateEnum("state").notNull().default("IN_PROGRESS"),

        statusCode: integer("status_code"),

        responseBody: jsonb("response_body"),
        
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [primaryKey({ columns: [table.userId, table.key] })]
);

export type IdempotencyKey = typeof idempotencyKeys.$inferSelect;
export type NewIdempotencyKey = typeof idempotencyKeys.$inferInsert;
