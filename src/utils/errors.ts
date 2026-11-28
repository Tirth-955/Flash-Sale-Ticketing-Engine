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
