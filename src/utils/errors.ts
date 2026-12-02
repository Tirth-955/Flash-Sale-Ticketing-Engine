export class AppError extends Error {
    readonly statusCode: number;
    readonly code: string;
    readonly details: unknown;

    constructor(
        statusCode: number,
        code: string,
        message: string,
        options?: { details?: unknown; cause?: unknown }
    ) {
        super(message, options?.cause === undefined ? undefined : { cause: options.cause });
        this.name = new.target.name;
        this.statusCode = statusCode;
        this.code = code;
        this.details = options?.details;
    }
}

export class BadRequestError extends AppError {
    constructor(message = "Bad request", options?: { details?: unknown; cause?: unknown }) {
        super(400, "BAD_REQUEST", message, options);
    }
}

export class ValidationError extends AppError {
    constructor(details?: unknown, message = "Request validation failed") {
        super(400, "VALIDATION_ERROR", message, { details });
    }
}

export class UnauthorizedError extends AppError {
    constructor(message = "Authentication required") {
        super(401, "UNAUTHORIZED", message);
    }
}

export class ForbiddenError extends AppError {
    constructor(message = "You do not have access to this resource") {
        super(403, "FORBIDDEN", message);
    }
}

export class NotFoundError extends AppError {
    constructor(message = "Resource not found") {
        super(404, "NOT_FOUND", message);
    }
}

export class ConflictError extends AppError {
    constructor(code = "CONFLICT", message = "Request conflicts with the current state") {
        super(409, code, message);
    }
}

type PgErrorLike = {
    code?: string;
    constraint?: string;
    cause?: { code?: string; constraint?: string };
};

export function getPgErrorCode(err: unknown): string | undefined {
    const pgErr = err as PgErrorLike | null | undefined;
    return pgErr?.code ?? pgErr?.cause?.code;
}

export function mapPgErrorToAppError(err: unknown): AppError | null {
    const pgErr = err as PgErrorLike | null | undefined;
    const code = pgErr?.code ?? pgErr?.cause?.code;
    const constraint = pgErr?.constraint ?? pgErr?.cause?.constraint;

    if (code === "23505") {
        if (constraint === "users_email_unique") {
            return new ConflictError(
                "EMAIL_ALREADY_EXISTS",
                "An account with this email already exists"
            );
        }

        if (constraint === "reservations_user_idempotency_key_unique") {
            return new ConflictError(
                "DUPLICATE_IDEMPOTENCY_KEY",
                "A reservation with this Idempotency-Key already exists"
            );
        }

        return new ConflictError("UNIQUE_VIOLATION", "Resource already exists");
    }

    if (code === "23514") {
        if (constraint === "events_available_stock_non_negative") {
            return new ConflictError("SOLD_OUT", "Not enough tickets available");
        }

        return new ConflictError("CHECK_VIOLATION", "Database check constraint violated");
    }

    return null;
}
