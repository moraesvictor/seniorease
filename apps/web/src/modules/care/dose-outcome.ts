import type { CareDay, Dose, DoseKey } from "@seniorease/domain";
import { timeoutSignal } from "@/lib/api-client";
import { careClient } from "./care-client";

const CHECK_MS = 10_000;

export const isSameDose = (a: DoseKey, b: DoseKey) =>
  a.medicationId === b.medicationId && a.scheduledFor === b.scheduledFor;

export const checkDay = (personId: string, date?: string): Promise<CareDay | null> =>
  careClient.day(personId, date, timeoutSignal(CHECK_MS)).catch(() => null);

export function isDone(action: "confirm" | "undo" | "snooze" | "claim", before: Dose, after: Dose | undefined) {
  if (action === "undo") return after !== undefined && after.confirmedBy === null;
  if (action === "confirm") return after?.status === "confirmed";
  if (action === "claim") return Boolean(after?.claimedBy);
  return after?.status !== "confirmed" && (after?.snooze?.count ?? 0) > (before.snooze?.count ?? 0);
}
