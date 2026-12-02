import { env } from "../../../config/env.js";
import { NaiveStrategy } from "./naive.strategy.js";
import { PessimisticLockStrategy } from "./pessimistic.strategy.js";
import type { PurchaseStrategy } from "./purchase-strategy.js";

export function createPurchaseStrategy(strategyName = env.PURCHASE_STRATEGY): PurchaseStrategy {
    switch (strategyName) {
        case "naive":
            return new NaiveStrategy();
        case "pessimistic":
            return new PessimisticLockStrategy();
        case "atomic":
        case "optimistic":
            throw new Error(`Purchase strategy "${strategyName}" is not implemented yet`);
    }
}
