import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { logger } from "../config/logger.js";
import { closeDb, db } from "./db.js";
import { events, users } from "./schema/index.js";

const BCRYPT_ROUNDS = 10;
const SEED_PASSWORD = "Password123!";
const SEED_EVENT_NAME = "FlashSale Launch Concert";

async function seed(): Promise<void> {
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);

    const insertedUsers = await db
        .insert(users)
        .values([
            {
                email: "admin@flashsale.dev",
                passwordHash,
                role: "ADMIN",
            },
            {
                email: "alice@flashsale.dev",
                passwordHash,
                role: "USER",
            },
            {
                email: "bob@flashsale.dev",
                passwordHash,
                role: "USER",
            },
        ])
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id, email: users.email, role: users.role });

    const existingEvent = await db
        .select({ id: events.id })
        .from(events)
        .where(eq(events.name, SEED_EVENT_NAME))
        .limit(1);

    let seededEventId: string | null = existingEvent[0]?.id ?? null;

    if (!seededEventId) {
        const now = Date.now();
        const [createdEvent] = await db
            .insert(events)
            .values({
                name: SEED_EVENT_NAME,
                description: "Limited-capacity live concert for flash sale load testing.",
                venue: "Main Arena",
                startsAt: new Date(now + 30 * 24 * 60 * 60 * 1000),
                totalStock: 100,
                availableStock: 100,
                priceCents: 5000,
                status: "PUBLISHED",
                saleStart: new Date(now - 60 * 1000),
                saleEnd: new Date(now + 7 * 24 * 60 * 60 * 1000),
            })
            .returning({ id: events.id });

        seededEventId = createdEvent?.id ?? null;
    }

    logger.info(
        {
            insertedUsersCount: insertedUsers.length,
            eventCreated: existingEvent.length === 0,
            eventId: seededEventId,
        },
        "database seed completed"
    );
}

seed()
    .catch((err) => {
        logger.error({ err }, "database seed failed");
        process.exitCode = 1;
    })
    .finally(async () => {
        await closeDb();
    });
