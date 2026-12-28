import { Injectable } from "@nestjs/common";
import type { CareDoseRecord, Prisma } from "@prisma/client";
import {
  addDays,
  DOSE_DELIVERY_DAYS,
  localDate,
  missedDoses,
  plannedDoses,
  slotKey,
  type CareEvent,
  type MissedDosesQuery,
  type PlannedDose,
} from "@seniorease/domain";

const DAY_MS = 24 * 60 * 60_000;

const withRemoval = { medication: { select: { removedAt: true } } } satisfies Prisma.CareMedicationVersionInclude;

export type CareSchedule = Prisma.CareMedicationVersionGetPayload<{ include: typeof withRemoval }>;

export interface CarePlan {
  dosesOf: (date: string) => { pending: PlannedDose<CareSchedule>[]; confirmed: CareDoseRecord[] };
  recordOf: (medicationId: string, scheduledFor: Date) => CareDoseRecord | undefined;
}

const instantKey = (medicationId: string, scheduledFor: Date) => `${medicationId}|${scheduledFor.getTime()}`;

const slotOf = ({ medicationId, scheduledFor, time, timeZone }: CareDoseRecord) =>
  slotKey(medicationId, localDate(scheduledFor, timeZone), time);

@Injectable()
export class CareScheduleService {
  async plan(
    client: Prisma.TransactionClient,
    personId: string,
    [from, to]: [string, string],
    medicationId?: string,
  ): Promise<CarePlan> {
    const start = new Date(Date.parse(`${from}T00:00:00Z`) - DAY_MS);
    const end = new Date(Date.parse(`${to}T00:00:00Z`) + 2 * DAY_MS);
    const schedules = await client.careMedicationVersion.findMany({
      where: {
        medicationId,
        medication: { personId },
        effectiveFrom: { lt: end },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: start } }],
      },
      include: withRemoval,
    });
    const records = await client.careDoseRecord.findMany({
      where: { medicationId, medication: { personId }, scheduledFor: { gte: start, lt: end } },
    });
    const confirmed = records.filter(({ confirmedAt }) => confirmedAt);
    const confirmedSlots = new Set(confirmed.map(slotOf));
    const byInstant = new Map(records.map((record) => [instantKey(record.medicationId, record.scheduledFor), record]));
    return {
      dosesOf: (date) => ({
        pending: plannedDoses(schedules, date, confirmedSlots),
        confirmed: confirmed.filter((record) => localDate(record.scheduledFor, record.timeZone) === date),
      }),
      recordOf: (id, scheduledFor) => byInstant.get(instantKey(id, scheduledFor)),
    };
  }

  async replaced(
    client: Prisma.TransactionClient,
    personId: string,
    medicationId: string,
    scheduledFor: Date,
  ): Promise<PlannedDose<CareSchedule> | undefined> {
    const versions = await client.careMedicationVersion.findMany({
      where: {
        medicationId,
        medication: { personId },
        effectiveFrom: { lte: scheduledFor },
        effectiveUntil: { gte: new Date(scheduledFor.getTime() - DOSE_DELIVERY_DAYS * DAY_MS) },
      },
      orderBy: { effectiveFrom: "desc" },
      include: withRemoval,
    });
    return versions
      .flatMap((version) => {
        const date = localDate(scheduledFor, version.timeZone);
        const schedule = { ...version, effectiveUntil: null };
        return [date, addDays(date, -1)].flatMap((day) => plannedDoses([schedule], day));
      })
      .find((dose) => dose.scheduledFor.getTime() === scheduledFor.getTime());
  }

  async missed(client: Prisma.TransactionClient, personId: string, query: MissedDosesQuery): Promise<CareEvent[]> {
    const schedules = await client.careMedicationVersion.findMany({ where: { medication: { personId } } });
    const confirmed = await client.careDoseRecord.findMany({
      where: {
        medication: { personId },
        confirmedAt: { not: null },
        scheduledFor: {
          lte: new Date(query.until.getTime() + 2 * DAY_MS),
          ...(query.since && { gte: new Date(query.since.getTime() - 2 * DAY_MS) }),
        },
      },
    });
    return missedDoses(schedules, new Set(confirmed.map(slotOf)), query).map(({ scheduledFor, schedule }) => ({
      id: `${schedule.medicationId}@${scheduledFor.toISOString()}`,
      type: "dose_unconfirmed",
      at: scheduledFor.toISOString(),
      actorName: "",
      actorIsPerson: false,
      subject: schedule.name,
      timeZone: schedule.timeZone,
      scheduledFor: scheduledFor.toISOString(),
      doseTimeZone: schedule.timeZone,
    }));
  }
}
