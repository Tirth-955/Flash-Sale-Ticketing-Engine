import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import * as schema from "./schema/index.js";

export const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
});

pool.on("error", (err) => {
    logger.error({ err }, "unexpected postgres pool error");
});

export const db = drizzle(pool, { schema });

export async function closeDb(): Promise<void> {
    await pool.end();
}
