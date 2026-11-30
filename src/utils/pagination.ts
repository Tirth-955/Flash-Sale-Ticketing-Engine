export interface PaginationParams {
    page: number;
    limit: number;
    offset: number;
}

export interface PaginatedResult<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export function toPaginationParams(page: number, limit: number): PaginationParams {
    return {
        page,
        limit,
        offset: (page - 1) * limit,
    };
}

export function buildPaginatedResult<T>(
    data: T[],
    total: number,
    page: number,
    limit: number
): PaginatedResult<T> {
    return {
        data,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
}
