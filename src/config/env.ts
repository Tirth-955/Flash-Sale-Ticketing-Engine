import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),

    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z.string().min(1).default("1h"),

    RESERVATION_TTL_SECONDS: z.coerce.number().int().positive().default(300),
    MAX_TICKETS_PER_RESERVATION: z.coerce.number().int().min(1).max(10).default(5),

    PURCHASE_STRATEGY: z.enum(["naive", "atomic", "pessimistic", "optimistic"]).default("atomic"),
    RATE_LIMIT_ENABLED: z
        .enum(["true", "false"])
        .default("true")
        .transform((value) => value === "true"),
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
    const result = EnvSchema.safeParse(source);

    if (!result.success) {
        throw new Error(`Invalid environment configuration:\n${result.error.message}`);
    }

    return result.data;
}

export const env: Env = Object.freeze(parseEnv());
