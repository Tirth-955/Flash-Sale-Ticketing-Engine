import { eq } from "drizzle-orm";
import type { DbExecutor } from "../../db/db.js";
import { users } from "../../db/schema/index.js";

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
    const [created] = await executor.insert(users).values({ email, passwordHash, role }).returning({
        id: users.id,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
    });

    if (!created) {
        throw new Error("Failed to insert user");
    }

    return created;
}
