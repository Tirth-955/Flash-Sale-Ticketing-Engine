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
// export const db = drizzle(pool, { schema, logger: true });

// Either the root db client or a transaction (tx) from db.transaction(...)
export type DbClient = typeof db;
export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbExecutor = DbClient | DbTransaction;

export async function closeDb() {
    await pool.end();
}
