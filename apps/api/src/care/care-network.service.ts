import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { CareMembership, Prisma } from "@prisma/client";
import {
  canRemoveMember,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  DEFAULT_REMINDER_PREFERENCES,
  type CaredPerson,
  type CareMember,
  type CareOverview,
  type CareRole,
} from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";
import { CareAccessService } from "./care-access.service";
import { CareEventsService } from "./care-events.service";
import type { UpdateMemberDto } from "./dto/network.dto";
import type { CreatePersonDto } from "./dto/person.dto";

@Injectable()
export class CareNetworkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
  ) {}

  async overview(userId: string, access: CareOverview["access"] = "account"): Promise<CareOverview> {
    const { person } = await this.access.check(userId, userId, "read");
    const [network, caringFor] = await Promise.all([
      this.list(this.prisma, userId),
      this.prisma.careMembership.findMany({
        where: { userId },
        include: { person: { select: { name: true } } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    ]);
    return {
      personId: person.id,
      name: person.name,
      access,
      managed: network.some((member) => member.role === "responsible"),
      network,
      caringFor: caringFor.map((membership) => ({
        personId: membership.personId,
        name: membership.person.name,
        relationship: membership.relationship,
        role: membership.role as CareRole,
      })),
    };
  }

  async createPerson(actorId: string, input: CreatePersonDto): Promise<CaredPerson> {
    await this.access.check(actorId, actorId, "read");
    const person = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
        name: input.name,
        careConsentAt: new Date(),
        accessibilitySettings: { create: DEFAULT_ACCESSIBILITY_SETTINGS },
        reminderPreferences: { create: DEFAULT_REMINDER_PREFERENCES },
        careNetwork: {
          create: { userId: actorId, role: "responsible", relationship: input.relationship, position: 0 },
        },
        },
      });
      const member = await tx.user.findUniqueOrThrow({ where: { id: actorId }, select: { name: true } });
      await this.events.record(tx, { personId: created.id, actorId }, "member_joined", member.name);
      return created;
    });
    return { personId: person.id, name: person.name, relationship: input.relationship, role: "responsible" };
  }

  async network(actorId: string, personId: string): Promise<CareMember[]> {
    await this.access.check(actorId, personId, "read");
    return this.list(this.prisma, personId);
  }

  async reorder(actorId: string, personId: string, memberIds: string[]): Promise<CareMember[]> {
    return this.access.change(actorId, personId, "manage", async (tx) => {
      const current = await this.list(tx, personId);
      const known = new Set(current.map((member) => member.id));
      if (memberIds.length !== known.size || !memberIds.every((id) => known.has(id))) {
        throw new ConflictException("A rede de apoio mudou. Atualize a página e tente de novo.");
      }
      for (const [position, id] of memberIds.entries()) {
        await tx.careMembership.update({ where: { id }, data: { position } });
      }
      if (current.some((member, position) => member.id !== memberIds[position])) {
        await this.events.record(tx, { personId, actorId }, "network_updated", "Ordem da rede de apoio");
      }
      return this.list(tx, personId);
    });
  }

  async updateMember(
    actorId: string,
    personId: string,
    memberId: string,
    input: UpdateMemberDto,
  ): Promise<CareMember[]> {
    return this.access.change(actorId, personId, "manage", async (tx) => {
      const membership = await this.member(tx, personId, memberId);
      if (input.role === "supporter") await this.keepOneResponsible(tx, membership);
      await tx.careMembership.update({
        where: { id: memberId },
        data: { role: input.role, delayMinutes: input.delayMinutes },
      });
      const { role = membership.role, delayMinutes = membership.delayMinutes } = input;
      if (role !== membership.role || delayMinutes !== membership.delayMinutes) {
        await this.events.record(tx, { personId, actorId }, "network_updated", membership.user.name);
      }
      return this.list(tx, personId);
    });
  }

  async removeMember(actorId: string, personId: string, memberId: string): Promise<void> {
    await this.access.change(actorId, personId, "read", async (tx, { relation }) => {
      const membership = await this.member(tx, personId, memberId);
      if (!canRemoveMember(relation, membership.userId === actorId)) {
        throw new ForbiddenException("Só quem é responsável pode tirar outra pessoa da rede de apoio.");
      }
      await this.keepOneResponsible(tx, membership);
      await tx.careMembership.delete({ where: { id: memberId } });
      await tx.careMembership.updateMany({
        where: { personId, position: { gt: membership.position } },
        data: { position: { decrement: 1 } },
      });
      await tx.careDoseRecord.updateMany({
        where: { medication: { personId }, claimedById: membership.userId, confirmedAt: null },
        data: { claimedById: null, claimedByName: null, claimedAt: null },
      });
      await this.events.record(tx, { personId, actorId }, "member_removed", membership.user.name);
    });
  }

  private async member(tx: Prisma.TransactionClient, personId: string, id: string) {
    const membership = await tx.careMembership.findFirst({
      where: { id, personId },
      include: { user: { select: { name: true } } },
    });
    if (!membership) throw new NotFoundException("Essa pessoa não está na rede de apoio.");
    return membership;
  }

  private async keepOneResponsible(tx: Prisma.TransactionClient, membership: CareMembership): Promise<void> {
    if (membership.role !== "responsible") return;
    const { personId, id } = membership;
    if ((await tx.careMembership.count({ where: { personId, role: "responsible", id: { not: id } } })) === 0) {
      throw new ConflictException("Escolha outra pessoa responsável antes de fazer esta mudança.");
    }
  }

  private async list(client: Prisma.TransactionClient, personId: string): Promise<CareMember[]> {
    const members = await client.careMembership.findMany({
      where: { personId },
      include: { user: { select: { name: true } } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    return members.map((member) => ({
      id: member.id,
      userId: member.userId,
      name: member.user.name,
      relationship: member.relationship,
      role: member.role as CareRole,
      position: member.position,
      delayMinutes: member.delayMinutes,
    }));
  }
}
