import bcrypt from "bcrypt";
import { asc, inArray } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../src/config/env.js";
import { logger } from "../src/config/logger.js";
import { closeDb, db } from "../src/db/db.js";
import { users } from "../src/db/schema/index.js";

const LOAD_USER_COUNT = 500;
const BCRYPT_ROUNDS = 10;
const LOAD_USER_PASSWORD = "Password123!";
const TOKENS_OUTPUT_PATH = path.resolve(process.cwd(), "k6", "tokens.json");

function buildLoadUserEmails(count: number): string[] {
    const emails: string[] = [];

    for (let i = 1; i <= count; i++) {
        const padded = String(i).padStart(3, "0");
        emails.push(`loaduser-${padded}@flashsale.dev`);
    }

    return emails;
}

async function seedLoadUsers(): Promise<void> {
    const emails = buildLoadUserEmails(LOAD_USER_COUNT);

    // Hash once and reuse across all 500 load-test users.
    const passwordHash = await bcrypt.hash(LOAD_USER_PASSWORD, BCRYPT_ROUNDS);

    const rowsToInsert = emails.map((email) => ({
        email,
        passwordHash,
        role: "USER" as const,
    }));

    const inserted = await db
        .insert(users)
        .values(rowsToInsert)
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });

    // Re-query all 500 users so re-running the script still outputs all tokens.
    const loadUsers = await db
        .select({
            id: users.id,
            email: users.email,
            role: users.role,
        })
        .from(users)
        .where(inArray(users.email, emails))
        .orderBy(asc(users.email));

    const tokens = loadUsers.map((user) =>
        jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.JWT_SECRET, {
            expiresIn: "30d",
        })
    );

    await mkdir(path.dirname(TOKENS_OUTPUT_PATH), { recursive: true });
    await writeFile(TOKENS_OUTPUT_PATH, JSON.stringify(tokens, null, 2) + "\n", "utf8");

    logger.info(
        {
            insertedUsersCount: inserted.length,
            totalLoadUsers: loadUsers.length,
            tokensWritten: tokens.length,
            outputPath: TOKENS_OUTPUT_PATH,
        },
        "load test users seeded and tokens generated"
    );
}

seedLoadUsers()
    .catch((err) => {
        logger.error({ err }, "load test user seed failed");
        process.exitCode = 1;
    })
    .finally(async () => {
        await closeDb();
    });
