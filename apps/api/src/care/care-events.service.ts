import { BadRequestException, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { CareEventType, CareHistoryPage } from "@seniorease/domain";
import { isUUID } from "class-validator";
import { PrismaService } from "../prisma/prisma.service";
import { CareAccessService } from "./care-access.service";

const PAGE_SIZE = 50;

@Injectable()
export class CareEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CareAccessService,
  ) {}

  async record(
    tx: Prisma.TransactionClient,
    { personId, actorId }: { personId: string; actorId: string },
    type: CareEventType,
    subject: string,
    scheduledFor: Date | null = null,
  ): Promise<void> {
    const actorIsPerson = actorId === personId;
    if (actorIsPerson && !(await this.access.isManaged(tx, personId))) return;
    const actor = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { name: true } });
    await tx.careEvent.create({
      data: { personId, type, at: new Date(), actorId, actorName: actor.name, actorIsPerson, subject, scheduledFor },
    });
  }

  async history(actorId: string, personId: string, cursor?: string): Promise<CareHistoryPage> {
    await this.access.check(actorId, personId, "history");
    const last = cursor === undefined ? null : await this.eventAt(personId, cursor);
    const events = await this.prisma.careEvent.findMany({
      where: { personId, ...(last && { sequence: { lt: last.sequence } }) },
      orderBy: { sequence: "desc" },
      take: PAGE_SIZE + 1,
    });
    const page = events.slice(0, PAGE_SIZE);
    return {
      events: page.map((event) => ({
        id: event.id,
        type: event.type as CareEventType,
        at: event.at.toISOString(),
        actorName: event.actorName,
        actorIsPerson: event.actorIsPerson,
        subject: event.subject,
        scheduledFor: event.scheduledFor?.toISOString() ?? null,
      })),
      nextCursor: events.length > PAGE_SIZE ? page.at(-1)!.id : null,
    };
  }

  private async eventAt(personId: string, cursor: string) {
    const event = isUUID(cursor) ? await this.prisma.careEvent.findFirst({ where: { id: cursor, personId } }) : null;
    if (!event) throw new BadRequestException("Não deu para abrir esta parte do histórico. Atualize a página.");
    return event;
  }
}
