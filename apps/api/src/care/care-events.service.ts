import { BadRequestException, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { CareEvent, CareEventType, CareHistoryPage } from "@seniorease/domain";
import { isUUID } from "class-validator";
import { CareAccessService } from "./care-access.service";
import { CareScheduleService } from "./care-schedule.service";

const PAGE_SIZE = 50;
const DERIVED_ID = /^([0-9a-f-]{36})@(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)$/;

interface HistoryPosition {
  at: Date;
  sequence: bigint | null;
  medicationId: string | null;
}

@Injectable()
export class CareEventsService {
  constructor(
    private readonly access: CareAccessService,
    private readonly schedule: CareScheduleService,
  ) {}

  async record(
    tx: Prisma.TransactionClient,
    { personId, actorId }: { personId: string; actorId: string },
    type: CareEventType,
    subject: string,
    dose?: { scheduledFor: Date; timeZone: string },
    at = new Date(),
  ): Promise<void> {
    const actorIsPerson = actorId === personId;
    if (actorIsPerson && !(await this.access.isManaged(tx, personId))) return;
    const actor = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { name: true } });
    const { timeZone } = await tx.user.findUniqueOrThrow({ where: { id: personId }, select: { timeZone: true } });
    await tx.careEvent.create({
      data: {
        personId,
        type,
        at,
        actorId,
        actorName: actor.name,
        actorIsPerson,
        subject,
        timeZone,
        scheduledFor: dose?.scheduledFor,
        doseTimeZone: dose?.timeZone,
      },
    });
  }

  async wasUndone(
    tx: Prisma.TransactionClient,
    personId: string,
    dose: { name: string; scheduledFor: Date },
    since: Date,
  ): Promise<boolean> {
    const undone = await tx.careEvent.count({
      where: {
        personId,
        type: "dose_undone" satisfies CareEventType,
        subject: dose.name,
        scheduledFor: dose.scheduledFor,
        at: { gte: since },
      },
    });
    return undone > 0;
  }

  async history(actorId: string, personId: string, cursor?: string): Promise<CareHistoryPage> {
    const { person } = await this.access.check(actorId, personId, "history");
    return this.access.snapshot(async (tx) => {
      const now = new Date();
      const last = cursor === undefined ? null : await this.position(tx, personId, cursor);
      const rows = await tx.careEvent.findMany({
        where: { personId, ...(last && this.eventsAfter(last)) },
        orderBy: [{ at: "desc" }, { sequence: "desc" }],
        take: PAGE_SIZE + 1,
      });
      const missed = await this.schedule.missed(tx, personId, {
        now,
        timeZone: person.timeZone,
        limit: PAGE_SIZE + 1,
        until: last?.at ?? now,
        since: rows[PAGE_SIZE]?.at ?? null,
        after: last?.medicationId ?? null,
      });
      const recorded = rows.map(
        (event): CareEvent => ({
          id: event.id,
          type: event.type as CareEventType,
          at: event.at.toISOString(),
          actorName: event.actorName,
          actorIsPerson: event.actorIsPerson,
          subject: event.subject,
          timeZone: event.timeZone,
          scheduledFor: event.scheduledFor?.toISOString() ?? null,
          doseTimeZone: event.doseTimeZone,
        }),
      );
      const items = [...recorded, ...missed].sort((a, b) => b.at.localeCompare(a.at));
      const page = items.slice(0, PAGE_SIZE);
      return { events: page, nextCursor: items.length > PAGE_SIZE ? page.at(-1)!.id : null };
    });
  }

  private eventsAfter({ at, sequence }: HistoryPosition): Prisma.CareEventWhereInput {
    if (sequence === null) return { at: { lt: at } };
    return { OR: [{ at: { lt: at } }, { at, sequence: { lt: sequence } }] };
  }

  private async position(tx: Prisma.TransactionClient, personId: string, cursor: string): Promise<HistoryPosition> {
    const [, medicationId, scheduledFor] = DERIVED_ID.exec(String(cursor)) ?? [];
    if (medicationId && scheduledFor && !Number.isNaN(Date.parse(scheduledFor))) {
      return { at: new Date(scheduledFor), sequence: null, medicationId };
    }
    const event = isUUID(cursor) ? await tx.careEvent.findFirst({ where: { id: cursor, personId } }) : null;
    if (!event) throw new BadRequestException("Não deu para abrir esta parte do histórico. Atualize a página.");
    return { at: event.at, sequence: event.sequence, medicationId: null };
  }
}
