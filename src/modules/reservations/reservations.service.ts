import type { ReserveInput } from "./strategies/purchase-strategy.js";
import { createPurchaseStrategy } from "./strategies/strategy.factory.js";

export async function reserveTickets(input: ReserveInput) {
    const strategy = createPurchaseStrategy();

    return strategy.reserve(input);
}
