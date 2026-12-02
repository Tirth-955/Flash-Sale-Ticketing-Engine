import { eq } from "drizzle-orm";
import type { DbExecutor } from "../../db/db.js";
import { users } from "../../db/schema/index.js";
import { ConflictError } from "../../utils/errors.js";

export async function findUserByEmail(executor: DbExecutor, email: string) {
    const [user] = await executor.select().from(users).where(eq(users.email, email)).limit(1);

    return user;
}

export async function createUser(
    executor: DbExecutor,
    email: string,
    passwordHash: string,
    role: "USER" | "ADMIN" = "USER"
) {
    try {
        const [created] = await executor
            .insert(users)
            .values({ email, passwordHash, role })
            .returning({
                id: users.id,
                email: users.email,
                role: users.role,
                createdAt: users.createdAt,
            });

        if (!created) {
            throw new Error("Failed to insert user");
        }

        return created;
    } catch (err: unknown) {
        const pgError = err as { code?: string; cause?: { code?: string } };
        if (pgError?.code === "23505" || pgError?.cause?.code === "23505") {
            throw new ConflictError(
                "EMAIL_ALREADY_EXISTS",
                "An account with this email already exists"
            );
        }
        throw err;
    }
}
