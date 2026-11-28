import { env } from "./config/env.js";

function main(): void {
    console.log(
        `FlashSale API — config loaded (env=${env.NODE_ENV}, port=${env.PORT}, ` +
            `logLevel=${env.LOG_LEVEL}, strategy=${env.PURCHASE_STRATEGY})`
    );
}

main();
