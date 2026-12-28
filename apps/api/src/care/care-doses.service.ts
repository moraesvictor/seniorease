import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { CareDoseRecord, Prisma } from "@prisma/client";
import {
  addDays,
  canUndoConfirmation,
  DOSE_CARRY_HOURS,
  doseStatus,
  isCalendarDate,
  isDoseCarried,
  isDoseOpen,
  localDate,
  type CareDay,
  type Dose,
  type DoseActor,
  type DoseSnooze,
  type PlannedDose,
} from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";
import { CareAccessService, type CareContext } from "./care-access.service";
import { CareEventsService } from "./care-events.service";
import { CareScheduleService, type CarePlan, type CareSchedule } from "./care-schedule.service";
import type { DoseKeyDto } from "./dto/dose.dto";

const SNOOZE_MS = 10 * 60_000;
const PHONE_CLOCK_TOLERANCE_MS = 60_000;
const SNOOZE_REPEAT_MS = SNOOZE_MS - PHONE_CLOCK_TOLERANCE_MS;

@Injectable()
export class CareDosesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
    private readonly schedule: CareScheduleService,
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
      const { where, dose, shownDate, name } = await this.openDose(tx, context, key);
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
        await this.events.record(tx, { personId, actorId }, "dose_confirmed", name, dose);
      }
      return this.buildDay(tx, context.person, shownDate);
    });
  }

  async claim(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "claim", async (tx, context) => {
      const { where, dose, shownDate, name } = await this.openDose(tx, context, key);
      const actor = await this.actor(tx, actorId);
      const { count } = await tx.careDoseRecord.updateMany({
        where: { ...where, confirmedAt: null, claimedAt: null },
        data: { claimedById: actor.userId, claimedByName: actor.name, claimedAt: new Date() },
      });
      if (count > 0) {
        await this.events.record(tx, { personId, actorId }, "dose_claimed", name, dose);
      }
      return this.buildDay(tx, context.person, shownDate);
    });
  }

  async snooze(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "snooze", async (tx, context) => {
      const { where, dose, shownDate, name } = await this.openDose(tx, context, key);
      const now = new Date();
      if (where.scheduledFor > now) throw new BadRequestException("Ainda não chegou a hora deste remédio.");
      const record = await tx.careDoseRecord.findFirst({ where });
      if (record?.confirmedAt) throw new ConflictException("Este remédio já está confirmado.");
      if (!record?.snoozedAt || now.getTime() - record.snoozedAt.getTime() >= SNOOZE_REPEAT_MS) {
        await tx.careDoseRecord.updateMany({ where, data: { snoozeCount: { increment: 1 }, snoozedAt: now } });
        await this.events.record(tx, { personId, actorId }, "dose_snoozed", name, dose);
      }
      return this.buildDay(tx, context.person, shownDate);
    });
  }

  async undo(actorId: string, personId: string, key: DoseKeyDto): Promise<CareDay> {
    return this.access.change(actorId, personId, "confirm", async (tx, context) => {
      const { where, dose, shownDate } = await this.openDose(tx, context, key);
      const record = await tx.careDoseRecord.findFirst({ where });
      if (record?.confirmedAt) {
        if (!canUndoConfirmation(context.relation, record.confirmedById === actorId)) {
          const who = record.confirmedById === personId ? "Só" : `Só ${record.confirmedByName} ou`;
          throw new ForbiddenException(`${who} quem é responsável pode desfazer.`);
        }
        await tx.careDoseRecord.updateMany({
          where,
          data: { confirmedById: null, confirmedByName: null, confirmedAt: null },
        });
        await this.events.record(tx, { personId, actorId }, "dose_undone", record.name, dose);
      }
      return this.buildDay(tx, context.person, shownDate);
    });
  }

  private async openDose(tx: Prisma.TransactionClient, { person, relation }: CareContext, key: DoseKeyDto) {
    const now = new Date();
    const scheduledFor = new Date(key.scheduledFor);
    const { medicationId } = key;
    const near = localDate(scheduledFor, person.timeZone);
    const dates = [near, addDays(near, -1), addDays(near, 1)];
    const plan = await this.schedule.plan(tx, person.id, [dates[1]!, dates[2]!], medicationId);
    const isAsked = (dose: { scheduledFor: Date }) => dose.scheduledFor.getTime() === scheduledFor.getTime();
    const planned = dates.flatMap((date) => plan.dosesOf(date).pending).find(isAsked);
    const confirmed = dates.flatMap((date) => plan.dosesOf(date).confirmed).find(isAsked);
    const known = confirmed ?? (planned && this.toPlanned(planned));
    if (!known) throw new NotFoundException("Não encontramos este horário de remédio.");

    const today = localDate(now, person.timeZone);
    const date = localDate(scheduledFor, known.timeZone);
    const forPerson = relation.kind === "self";
    const isOpen = isDoseOpen({ date, scheduledFor }, { now, today }, forPerson);
    if (!isOpen || (forPerson && date !== today && planned?.schedule.medication.removedAt)) {
      throw new BadRequestException(this.explainClosed(scheduledFor > now, forPerson));
    }
    if (!confirmed) await tx.careDoseRecord.createMany({ data: [known], skipDuplicates: true });
    return {
      where: { medicationId, scheduledFor },
      name: known.name,
      dose: { scheduledFor, timeZone: known.timeZone },
      shownDate: forPerson ? today : date,
    };
  }

  private explainClosed(isEarly: boolean, forPerson: boolean): string {
    if (isEarly) return "Ainda é cedo para mexer neste horário.";
    if (forPerson) return `Já passaram mais de ${DOSE_CARRY_HOURS} horas deste remédio. Fale com a sua rede de apoio.`;
    return "Só dá para mexer nos horários de hoje e de ontem.";
  }

  private toPlanned({ scheduledFor, time, schedule }: PlannedDose<CareSchedule>) {
    const { medicationId, name, instructions, timeZone } = schedule;
    return { medicationId, scheduledFor, time, timeZone, name, instructions };
  }

  private async buildDay(
    client: Prisma.TransactionClient,
    person: CareContext["person"],
    date: string,
  ): Promise<CareDay> {
    const now = new Date();
    const yesterday = addDays(date, -1);
    const plan = await this.schedule.plan(client, person.id, [yesterday, date]);
    const isToday = date === localDate(now, person.timeZone);
    return {
      personId: person.id,
      date,
      timeZone: person.timeZone,
      doses: this.toDoses(plan, date, now),
      fromYesterday: isToday
        ? this.toDoses(plan, yesterday, now, ({ scheduledFor, removedAt }) => !removedAt && isDoseCarried(scheduledFor, now))
        : [],
    };
  }

  private toDoses(
    plan: CarePlan,
    date: string,
    now: Date,
    isShown: (dose: { scheduledFor: Date; removedAt: Date | null }) => boolean = () => true,
  ): Dose[] {
    const { pending, confirmed } = plan.dosesOf(date);
    const planned = pending
      .filter(({ scheduledFor, schedule }) => isShown({ scheduledFor, removedAt: schedule.medication.removedAt }))
      .map((dose) => this.toPlanned(dose));
    const kept = confirmed.filter(({ scheduledFor }) => isShown({ scheduledFor, removedAt: null }));
    return [...planned, ...kept]
      .map((dose): Dose => {
        const record = plan.recordOf(dose.medicationId, dose.scheduledFor);
        return {
          medicationId: dose.medicationId,
          scheduledFor: dose.scheduledFor.toISOString(),
          name: dose.name,
          instructions: dose.instructions,
          time: dose.time,
          timeZone: dose.timeZone,
          status: doseStatus(dose.scheduledFor, now, Boolean(record?.confirmedAt)),
          confirmedBy: this.toActor(record?.confirmedById, record?.confirmedByName, record?.confirmedAt),
          claimedBy: this.toActor(record?.claimedById, record?.claimedByName, record?.claimedAt),
          snooze: this.toSnooze(record),
        };
      })
      .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor) || a.name.localeCompare(b.name, "pt-BR"));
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
