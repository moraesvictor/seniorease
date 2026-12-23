import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { decideCareAccess, type CareAction, type CareRelation, type CareRole } from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";

export interface CareContext {
  actorId: string;
  person: { id: string; name: string; timeZone: string };
  relation: CareRelation;
}

@Injectable()
export class CareAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async check(actorId: string, personId: string, action: CareAction): Promise<CareContext> {
    return this.authorize(this.prisma, actorId, personId, action);
  }

  async change<T>(
    actorId: string,
    personId: string,
    action: CareAction,
    run: (tx: Prisma.TransactionClient, context: CareContext) => Promise<T>,
  ): Promise<T> {
    return this.locked(personId, async (tx) =>
      run(tx, await this.authorize(tx, actorId, personId, action)),
    );
  }

  async locked<T>(personId: string, run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${personId} FOR NO KEY UPDATE`;
        return run(tx);
      },
      { maxWait: 10_000, timeout: 10_000 },
    );
  }

  async snapshot<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(run, { isolationLevel: "RepeatableRead", maxWait: 10_000, timeout: 10_000 });
  }

  async isManaged(client: Prisma.TransactionClient, personId: string): Promise<boolean> {
    return (await client.careMembership.count({ where: { personId, role: "responsible" } })) > 0;
  }

  private async authorize(
    client: Prisma.TransactionClient,
    actorId: string,
    personId: string,
    action: CareAction,
  ): Promise<CareContext> {
    const person = await client.user.findUnique({
      where: { id: personId },
      select: { id: true, name: true, timeZone: true },
    });
    const relation = person ? await this.relationOf(client, actorId, personId) : ({ kind: "stranger" } as const);
    const decision = decideCareAccess(relation, action);
    if (!person || decision === "hidden") throw new NotFoundException("Pessoa não encontrada.");
    if (decision === "forbidden") throw new ForbiddenException(this.explain(relation, action));
    return { actorId, person, relation };
  }

  private async relationOf(
    client: Prisma.TransactionClient,
    actorId: string,
    personId: string,
  ): Promise<CareRelation> {
    if (actorId === personId) return { kind: "self", managed: await this.isManaged(client, personId) };
    const membership = await client.careMembership.findUnique({
      where: { personId_userId: { personId, userId: actorId } },
      select: { role: true },
    });
    return membership ? { kind: "member", role: membership.role as CareRole } : { kind: "stranger" };
  }

  private explain(relation: CareRelation, action: CareAction): string {
    if (action === "snooze") return "Só a própria pessoa pode pedir mais tempo.";
    if (relation.kind !== "self" || action === "administer") {
      return "Só quem é responsável pode fazer esta mudança.";
    }
    if (action === "history") return "O histórico fica no celular da rede de apoio.";
    return action === "claim"
      ? "Só quem está na sua rede de apoio pode avisar que vai ver isso."
      : "Quem cuida de você organiza os remédios, as atividades e a rede de apoio.";
  }
}
