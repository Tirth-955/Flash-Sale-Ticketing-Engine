import type { Reservation } from "../../../db/schema/index.js";

export interface ReserveInput {
    userId: string;
    eventId: string;
    quantity: number;
    idempotencyKey: string;
}

export interface PurchaseStrategy {
    reserve(input: ReserveInput): Promise<Reservation>;
}
