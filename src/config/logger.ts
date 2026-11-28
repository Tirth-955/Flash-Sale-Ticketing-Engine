import pino from "pino";
import { env } from "./env.js";

const isDev = env.NODE_ENV === "development";

const transport = isDev
    ? {
          target: "pino-pretty",
          options: {
              colorize: true,
              translateTime: "SYS:HH:MM:ss.l",
              ignore: "pid,hostname",
          },
      }
    : undefined;

export const logger = pino({
    level: env.LOG_LEVEL,
    base: { service: "flashsale-api" },
    formatters: {
        level: (label) => ({ level: label }),
    },
    redact: {
        paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            "password",
            "passwordHash",
            "password_hash",
            "token",
            "idempotencyKey",
        ],
        censor: "[redacted]",
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    transport,
});
