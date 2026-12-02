import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { db } from "../../db/db.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { createUser, findUserByEmail } from "./auth.repository.js";

const BCRYPT_ROUNDS = 10;

export async function registerUser(email: string, password: string) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    return createUser(db, email, passwordHash, "USER");
}

export async function loginUser(email: string, password: string) {
    const user = await findUserByEmail(db, email);
    if (!user) {
        throw new UnauthorizedError("Invalid email or password");
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
        throw new UnauthorizedError("Invalid email or password");
    }

    const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    });

    return {
        token,
        user: {
            id: user.id,
            email: user.email,
            role: user.role,
        },
    };
}
