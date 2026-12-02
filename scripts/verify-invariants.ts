import { and, eq, inArray, sql } from "drizzle-orm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { closeDb, db } from "../src/db/db.js";
import { events, reservations } from "../src/db/schema/index.js";

export interface EventInvariantsReport {
    eventId: string;
    eventName: string;
    totalStock: number;
    availableStock: number;
    activeSold: number;
    activeReservationsCount: number;
    oversold: number;
    stockNonNegative: boolean;
    stockEquationHolds: boolean;
    invariantsHold: boolean;
}

export async function verifyEventInvariants(eventId: string): Promise<EventInvariantsReport> {
    const [event] = await db
        .select({
            id: events.id,
            name: events.name,
            totalStock: events.totalStock,
            availableStock: events.availableStock,
        })
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

    if (!event) {
        throw new Error(`Event not found: ${eventId}`);
    }

    const [totals] = await db
        .select({
            activeSold: sql<number>`COALESCE(SUM(${reservations.quantity}), 0)::int`,
            activeCount: sql<number>`COUNT(*)::int`,
        })
        .from(reservations)
        .where(
            and(
                eq(reservations.eventId, eventId),
                inArray(reservations.status, ["PENDING", "CONFIRMED"])
            )
        );

    const activeSold = Number(totals?.activeSold ?? 0);
    const activeReservationsCount = Number(totals?.activeCount ?? 0);
    const oversold = Math.max(0, activeSold - event.totalStock);
    const stockNonNegative = event.availableStock >= 0;
    const stockEquationHolds = event.availableStock + activeSold === event.totalStock;
    const invariantsHold = oversold === 0 && stockNonNegative && stockEquationHolds;

    return {
        eventId: event.id,
        eventName: event.name,
        totalStock: event.totalStock,
        availableStock: event.availableStock,
        activeSold,
        activeReservationsCount,
        oversold,
        stockNonNegative,
        stockEquationHolds,
        invariantsHold,
    };
}

function formatReport(report: EventInvariantsReport): string {
    const sum = report.availableStock + report.activeSold;

    return [
        `Event: ${report.eventName} (${report.eventId})`,
        `total_stock:        ${report.totalStock}`,
        `available_stock:    ${report.availableStock}`,
        `active_sold:        ${report.activeSold} (${report.activeReservationsCount} reservations)`,
        `oversold:           ${report.oversold}`,
        `available + active: ${sum} === ${report.totalStock} -> ${report.stockEquationHolds}`,
        `invariants_hold:    ${report.invariantsHold}`,
    ].join("\n");
}

async function main(): Promise<void> {
    const eventId = process.argv[2];
    const strictMode = process.argv.includes("--strict");

    const parsedId = z.uuid().safeParse(eventId);
    if (!parsedId.success) {
        console.error("Usage: npx tsx scripts/verify-invariants.ts <eventId> [--strict]");
        process.exitCode = 1;
        return;
    }

    const report = await verifyEventInvariants(parsedId.data);
    console.log(formatReport(report));

    if (strictMode && !report.invariantsHold) {
        process.exitCode = 1;
    }
}

const entryArg = process.argv[1];
const isMain =
    entryArg !== undefined &&
    path.resolve(entryArg).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (isMain) {
    main()
        .catch((err) => {
            console.error("Failed to verify invariants:", err);
            process.exitCode = 1;
        })
        .finally(async () => {
            await closeDb();
        });
}
