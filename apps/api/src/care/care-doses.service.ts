import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { CareDoseRecord, Prisma } from "@prisma/client";
import {
  canUndoConfirmation,
  dayBounds,
  doseStatus,
  isCalendarDate,
  isDoseOpen,
  localDate,
  scheduledTimes,
  type CareDay,
  type Dose,
  type DoseActor,
  type DoseSnooze,
} from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";
import { CareAccessService, type CareContext } from "./care-access.service";
import { CareEventsService } from "./care-events.service";
import type { DoseKeyDto } from "./dto/dose.dto";

const SNOOZE_REPEAT_MS = 60_000;
const SNOOZE_MS = 10 * 60_000;

type PlannedDose = Pick<CareDoseRecord, "medicationId" | "scheduledFor" | "time" | "name" | "instructions">;

@Injectable()
export class CareDosesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
  ) {}

  async day(actorId: string, personId: string, date?: string): Promise<CareDay> {
    const { person } = await this.access.check(actorId, personId, "read");
    if (date !== undefined && !(typeof date === "string" && isCalendarDate(date))) {
      throw new BadRequestException("Informe uma data válida.");
    }
    return this.buildDay(this.prisma, person, date ?? localDate(new Date(), person.timeZone));
  }

  async confirm(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "confirm", async (tx, context) => {
      const { where, date, name } = await this.openDose(tx, context, key);
      const actor = await this.actor(tx, actorId);
      const { count } = await tx.careDoseRecord.updateMany({
        where: { ...where, confirmedAt: null },
        data: {
          confirmedById: actor.userId,
          confirmedByName: actor.name,
          confirmedAt: new Date(),
          snoozeCount: 0,
          snoozedAt: null,
        },
      });
      if (count > 0) {
        await this.events.record(tx, { personId, actorId }, "dose_confirmed", name, where.scheduledFor);
      }
      return this.buildDay(tx, context.person, date);
    });
  }

  async claim(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "claim", async (tx, context) => {
      const { where, date, name } = await this.openDose(tx, context, key);
      const actor = await this.actor(tx, actorId);
      const { count } = await tx.careDoseRecord.updateMany({
        where: { ...where, confirmedAt: null, claimedAt: null },
        data: { claimedById: actor.userId, claimedByName: actor.name, claimedAt: new Date() },
      });
      if (count > 0) {
        await this.events.record(tx, { personId, actorId }, "dose_claimed", name, where.scheduledFor);
      }
      return this.buildDay(tx, context.person, date);
    });
  }

  async snooze(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "snooze", async (tx, context) => {
      const { where, date, name } = await this.openDose(tx, context, key);
      const now = new Date();
      if (where.scheduledFor > now) throw new BadRequestException("Ainda não chegou a hora deste remédio.");
      const record = await tx.careDoseRecord.findFirst({ where });
      if (record?.confirmedAt) throw new ConflictException("Este remédio já está confirmado.");
      if (!record?.snoozedAt || now.getTime() - record.snoozedAt.getTime() >= SNOOZE_REPEAT_MS) {
        await tx.careDoseRecord.updateMany({ where, data: { snoozeCount: { increment: 1 }, snoozedAt: now } });
        await this.events.record(tx, { personId, actorId }, "dose_snoozed", name, where.scheduledFor);
      }
      return this.buildDay(tx, context.person, date);
    });
  }

  async undo(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "confirm", async (tx, context) => {
      const { where, date } = await this.openDose(tx, context, key);
      const record = await tx.careDoseRecord.findFirst({ where });
      if (record?.confirmedAt) {
        if (!canUndoConfirmation(context.relation, record.confirmedById === actorId)) {
          throw new ForbiddenException(`Só ${record.confirmedByName} ou quem é responsável pode desfazer.`);
        }
        await tx.careDoseRecord.updateMany({
          where,
          data: { confirmedById: null, confirmedByName: null, confirmedAt: null },
        });
        await this.events.record(tx, { personId, actorId }, "dose_undone", record.name, where.scheduledFor);
      }
      return this.buildDay(tx, context.person, date);
    });
  }

  private async openDose(tx: Prisma.TransactionClient, { person }: CareContext, key: DoseKeyDto) {
    const scheduledFor = new Date(key.scheduledFor);
    const where = { medicationId: key.medicationId, scheduledFor };
    const date = localDate(scheduledFor, person.timeZone);
    const planned = (await this.planned(tx, person, date, key.medicationId)).find(
      (dose) => dose.scheduledFor.getTime() === scheduledFor.getTime(),
    );
    const known =
      planned ?? (await tx.careDoseRecord.findFirst({ where: { ...where, medication: { personId: person.id } } }));
    if (!known) throw new NotFoundException("Não encontramos este horário de remédio.");
    if (!isDoseOpen(scheduledFor, new Date(), person.timeZone)) {
      throw new BadRequestException(
        scheduledFor > new Date()
          ? "Ainda é cedo para mexer neste horário."
          : "Só dá para mexer nos horários de hoje e de ontem.",
      );
    }
    if (planned) await tx.careDoseRecord.createMany({ data: [planned], skipDuplicates: true });
    return { where, date, name: known.name };
  }

  private async planned(
    client: Prisma.TransactionClient,
    person: CareContext["person"],
    date: string,
    medicationId?: string,
  ): Promise<PlannedDose[]> {
    const { start, end } = dayBounds(date, person.timeZone);
    const versions = await client.careMedicationVersion.findMany({
      where: {
        medicationId,
        medication: { personId: person.id },
        effectiveFrom: { lt: end },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: start } }],
      },
    });
    return versions.flatMap((version) =>
      scheduledTimes(version, date, person.timeZone).map(({ time, scheduledFor }) => ({
        medicationId: version.medicationId,
        scheduledFor,
        time,
        name: version.name,
        instructions: version.instructions,
      })),
    );
  }

  private async buildDay(
    client: Prisma.TransactionClient,
    person: CareContext["person"],
    date: string,
  ): Promise<CareDay> {
    const { start, end } = dayBounds(date, person.timeZone);
    const now = new Date();
    const planned = await this.planned(client, person, date);
    const records = await client.careDoseRecord.findMany({
      where: { medication: { personId: person.id }, scheduledFor: { gte: start, lt: end } },
    });
    const keyOf = (dose: PlannedDose) => `${dose.medicationId}:${dose.scheduledFor.getTime()}`;
    const recordByKey = new Map(records.map((record) => [keyOf(record), record]));
    const plannedKeys = new Set(planned.map(keyOf));
    const kept = records.filter((record) => record.confirmedAt && !plannedKeys.has(keyOf(record)));

    const doses = [...planned, ...kept]
      .map((dose): Dose => {
        const record = recordByKey.get(keyOf(dose));
        const shown = record?.confirmedAt ? record : dose;
        return {
          medicationId: dose.medicationId,
          scheduledFor: dose.scheduledFor.toISOString(),
          name: shown.name,
          instructions: shown.instructions,
          time: shown.time,
          status: doseStatus(dose.scheduledFor, now, Boolean(record?.confirmedAt)),
          confirmedBy: this.toActor(record?.confirmedById, record?.confirmedByName, record?.confirmedAt),
          claimedBy: this.toActor(record?.claimedById, record?.claimedByName, record?.claimedAt),
          snooze: this.toSnooze(record),
        };
      })
      .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor) || a.name.localeCompare(b.name, "pt-BR"));
    return { personId: person.id, date, timeZone: person.timeZone, doses };
  }

  private async actor(tx: Prisma.TransactionClient, actorId: string) {
    const { name } = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { name: true } });
    return { userId: actorId, name };
  }

  private toSnooze(record?: CareDoseRecord): DoseSnooze | null {
    if (!record?.snoozedAt || record.confirmedAt) return null;
    return {
      count: record.snoozeCount,
      lastAt: record.snoozedAt.toISOString(),
      until: new Date(record.snoozedAt.getTime() + SNOOZE_MS).toISOString(),
    };
  }

  private toActor(userId?: string | null, name?: string | null, at?: Date | null): DoseActor | null {
    return userId && name !== null && name !== undefined && at ? { userId, name, at: at.toISOString() } : null;
  }
}
