import http from "k6/http";
import { check } from "k6";
import { SharedArray } from "k6/data";
import { Counter } from "k6/metrics";
import exec from "k6/execution";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const EVENT_ID = __ENV.EVENT_ID;
const STRATEGY = __ENV.STRATEGY || "unknown";

if (!EVENT_ID) {
    throw new Error("EVENT_ID environment variable is required");
}

const tokens = new SharedArray("tokens", function () {
    return JSON.parse(open("./tokens.json"));
});

if (tokens.length === 0) {
    throw new Error("k6/tokens.json is empty");
}

// Treat 201 (reserved) and 409 (sold out) as expected business outcomes.
http.setResponseCallback(http.expectedStatuses(201, 409));

const status201Count = new Counter("http_201_created");
const status409Count = new Counter("http_409_conflict");
const status5xxCount = new Counter("http_5xx_error");

export const options = {
    scenarios: {
        flash_sale: {
            executor: "ramping-arrival-rate",
            startRate: 50,
            timeUnit: "1s",
            preAllocatedVUs: 100,
            maxVUs: 500,
            stages: [
                { target: 50, duration: "10s" },
                { target: 100, duration: "10s" },
                { target: 250, duration: "10s" },
                { target: 500, duration: "15s" },
                { target: 0, duration: "5s" },
            ],
        },
    },
    thresholds: {
        http_req_duration: ["p(95)<500"],
        http_req_failed: ["rate<0.05"],
    },
    tags: {
        strategy: STRATEGY,
    },
};

export default function () {
    const iterationId = exec.scenario.iterationInTest;
    const token = tokens[iterationId % tokens.length];
    const idempotencyKey = `k6-${STRATEGY}-${Date.now()}-${__VU}-${__ITER}-${iterationId}`;

    const url = `${BASE_URL}/events/${EVENT_ID}/reservations`;
    const payload = JSON.stringify({ quantity: 1 });
    const params = {
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "Idempotency-Key": idempotencyKey,
        },
    };

    const res = http.post(url, payload, params);

    if (res.status === 201) {
        status201Count.add(1);
    } else if (res.status === 409) {
        status409Count.add(1);
    } else if (res.status >= 500) {
        status5xxCount.add(1);
    }

    check(res, {
        "status is 201 or 409": (r) => r.status === 201 || r.status === 409,
    });
}
