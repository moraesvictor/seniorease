import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { CareDoseRecord, Prisma } from "@prisma/client";
import {
  addDays,
  canUndoConfirmation,
  dayBounds,
  DOSE_CARRY_HOURS,
  DOSE_DELIVERY_DAYS,
  doseStatus,
  isCalendarDate,
  isDoseCarried,
  isDoseOpen,
  localDate,
  takenAtProblem,
  type CareAlarms,
  type CareDay,
  type Dose,
  type DoseActor,
  type DoseSnooze,
  type PlannedDose,
} from "@seniorease/domain";
import type { RequestUser } from "../auth/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { CareAccessService, type CareContext } from "./care-access.service";
import { CareEventsService } from "./care-events.service";
import { CareScheduleService, type CarePlan, type CareSchedule } from "./care-schedule.service";
import type { ConfirmDoseDto, DoseKeyDto } from "./dto/dose.dto";

const SNOOZE_MS = 10 * 60_000;
const PHONE_CLOCK_TOLERANCE_MS = 60_000;
const SNOOZE_REPEAT_MS = SNOOZE_MS - PHONE_CLOCK_TOLERANCE_MS;
const LATE_MS = 2 * 60_000;
const DEFAULT_ALARM_DAYS = 7;
const MAX_ALARM_DAYS = 14;

type DoseActorAccess = Pick<RequestUser, "userId" | "access">;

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

  async alarms({ userId, access }: DoseActorAccess, personId: string, asked?: string): Promise<CareAlarms> {
    if (access !== "device") throw new ForbiddenException("Só o celular conectado da pessoa recebe os alarmes.");
    if (userId !== personId) throw new NotFoundException("Pessoa não encontrada.");
    const days = asked === undefined ? DEFAULT_ALARM_DAYS : /^\d{1,2}$/.test(asked) ? Number(asked) : 0;
    if (days < 1 || days > MAX_ALARM_DAYS) {
      throw new BadRequestException(`Informe de 1 a ${MAX_ALARM_DAYS} dias.`);
    }
    const { person } = await this.access.check(userId, personId, "read");
    return this.access.snapshot(async (tx) => {
      const now = new Date();
      const today = localDate(now, person.timeZone);
      const yesterday = addDays(today, -1);
      const dates = Array.from({ length: days + 1 }, (_, index) => addDays(today, index));
      const plan = await this.schedule.plan(tx, personId, [yesterday, addDays(today, days)]);
      const doses = [
        ...this.toCarriedDoses(plan, yesterday, now),
        ...dates.flatMap((date) => this.toDoses(plan, date, now)),
      ];
      return {
        personId,
        personName: person.name,
        timeZone: person.timeZone,
        generatedAt: now.toISOString(),
        until: dayBounds(addDays(today, days), person.timeZone).end.toISOString(),
        alarms: doses
          .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor))
          .map(({ medicationId, scheduledFor, time, name, instructions, status, snooze }) => ({
            medicationId,
            scheduledFor,
            time,
            name,
            instructions,
            confirmed: status === "confirmed",
            snoozedUntil: snooze?.until ?? null,
          })),
      };
    });
  }

  async confirm({ userId: actorId, access }: DoseActorAccess, personId: string, key: ConfirmDoseDto): Promise<CareDay> {
    if (key.takenAt && (access !== "device" || actorId !== personId)) {
      throw new ForbiddenException("Só o celular da própria pessoa informa a hora em que ela tomou.");
    }
    return this.access.change(actorId, personId, "confirm", async (tx, context) => {
      const takenAt = key.takenAt ? new Date(key.takenAt) : undefined;
      const { where, dose, shownDate, name, isKnown } = await this.openDose(tx, context, key, takenAt);
      if (takenAt && isKnown && (await this.wasUndone(tx, personId, where, takenAt))) {
        return this.buildDay(tx, context.person, shownDate);
      }
      const now = new Date();
      const confirmedAt = takenAt && takenAt < now ? takenAt : now;
      const actor = await this.actor(tx, actorId);
      const { count } = await tx.careDoseRecord.updateMany({
        where: { ...where, confirmedAt: null },
        data: {
          confirmedById: actor.userId,
          confirmedByName: actor.name,
          confirmedAt,
          snoozeCount: 0,
          snoozedAt: null,
        },
      });
      if (count > 0) {
        await this.events.record(tx, { personId, actorId }, "dose_confirmed", name, dose, confirmedAt);
        if (now.getTime() - confirmedAt.getTime() > LATE_MS) {
          await this.events.record(tx, { personId, actorId }, "dose_confirmation_late", name, dose, now);
        }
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

  private async wasUndone(
    tx: Prisma.TransactionClient,
    personId: string,
    where: { medicationId: string; scheduledFor: Date },
    since: Date,
  ): Promise<boolean> {
    const record = await tx.careDoseRecord.findFirst({ where });
    return Boolean(record && !record.confirmedAt && (await this.events.wasUndone(tx, personId, record, since)));
  }

  private async openDose(
    tx: Prisma.TransactionClient,
    { person, relation }: CareContext,
    key: DoseKeyDto,
    takenAt?: Date,
  ) {
    const now = new Date();
    const scheduledFor = new Date(key.scheduledFor);
    const { medicationId } = key;
    const near = localDate(scheduledFor, person.timeZone);
    const dates = [near, addDays(near, -1), addDays(near, 1)];
    const plan = await this.schedule.plan(tx, person.id, [dates[1]!, dates[2]!], medicationId);
    const isAsked = (dose: { scheduledFor: Date }) => dose.scheduledFor.getTime() === scheduledFor.getTime();
    const confirmed = dates.flatMap((date) => plan.dosesOf(date).confirmed).find(isAsked);
    const current = dates.flatMap((date) => plan.dosesOf(date).pending).find(isAsked);
    const planned =
      current ??
      (takenAt && !confirmed ? await this.schedule.replaced(tx, person.id, medicationId, scheduledFor) : undefined);
    const known = confirmed ?? (planned && this.toPlanned(planned));
    if (!known) throw new NotFoundException("Não encontramos este horário de remédio.");

    const today = localDate(now, person.timeZone);
    const date = localDate(scheduledFor, known.timeZone);
    const forPerson = relation.kind === "self";
    if (takenAt) {
      this.checkTakenAt(known, takenAt, now);
    } else {
      const isOpen = isDoseOpen({ date, scheduledFor }, { now, today }, forPerson);
      if (!isOpen || (forPerson && date !== today && planned?.schedule.medication.removedAt)) {
        throw new BadRequestException(this.explainClosed(scheduledFor > now, forPerson));
      }
    }
    const { count: created } = confirmed
      ? { count: 0 }
      : await tx.careDoseRecord.createMany({ data: [known], skipDuplicates: true });
    return {
      where: { medicationId, scheduledFor },
      name: known.name,
      dose: { scheduledFor, timeZone: known.timeZone },
      shownDate: forPerson ? today : date,
      isKnown: created === 0,
    };
  }

  private checkTakenAt(dose: { scheduledFor: Date; timeZone: string }, takenAt: Date, now: Date) {
    const problem = takenAtProblem(dose, takenAt, now);
    if (problem === "future") {
      throw new BadRequestException("A hora deste celular parece errada. Confira o relógio e tente de novo.");
    }
    if (problem === "expired") {
      throw new BadRequestException(
        `Já passaram mais de ${DOSE_DELIVERY_DAYS} dias desta confirmação. Fale com a sua rede de apoio.`,
      );
    }
    if (problem) {
      throw new BadRequestException("Este remédio não podia ser confirmado nessa hora. Fale com a sua rede de apoio.");
    }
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
      fromYesterday: isToday ? this.toCarriedDoses(plan, yesterday, now) : [],
    };
  }

  private toCarriedDoses(plan: CarePlan, yesterday: string, now: Date): Dose[] {
    return this.toDoses(
      plan,
      yesterday,
      now,
      ({ scheduledFor, removedAt }) => !removedAt && isDoseCarried(scheduledFor, now),
    );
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
