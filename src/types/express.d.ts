import type { Logger } from "pino";

export interface AuthenticatedUser {
    id: string;
    email: string;
    role: "USER" | "ADMIN";
}

declare global {
    namespace Express {
        interface Request {
            id: string;
            log: Logger;
            user?: AuthenticatedUser;
        }
    }
}

export {};
