import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { CareMembership, Prisma } from "@prisma/client";
import {
  canRemoveMember,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  DEFAULT_REMINDER_PREFERENCES,
  timeZoneLabel,
  type CaredPerson,
  type CareMember,
  type CareOverview,
  type CareRole,
} from "@seniorease/domain";
import { alreadySaved, recordId } from "./attempt";
import { CareAccessService } from "./care-access.service";
import { CareEventsService } from "./care-events.service";
import { CareMedicationsService } from "./care-medications.service";
import type { UpdateMemberDto } from "./dto/network.dto";
import type { ChangeTimeZoneDto, CreatePersonDto } from "./dto/person.dto";

@Injectable()
export class CareNetworkService {
  constructor(
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
    private readonly medications: CareMedicationsService,
  ) {}

  async overview(userId: string, access: CareOverview["access"] = "account"): Promise<CareOverview> {
    const { person } = await this.access.check(userId, userId, "read");
    const { network, caringFor } = await this.access.snapshot(async (tx) => ({
      network: await this.list(tx, userId),
      caringFor:
        access === "account"
          ? await tx.careMembership.findMany({
              where: { userId },
              include: { person: { select: { name: true, timeZone: true } } },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            })
          : [],
    }));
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
        timeZone: membership.person.timeZone,
      })),
    };
  }

  async createPerson(actorId: string, input: CreatePersonDto): Promise<CaredPerson> {
    return this.access.change(actorId, actorId, "read", async (tx, { person: actor }) => {
      const id = recordId(input.attemptId, "person", actorId);
      const saved = input.attemptId ? await this.savedPerson(tx, actorId, id) : null;
      if (saved) {
        const isSame =
          saved.name === input.name && saved.relationship === input.relationship && saved.timeZone === input.timeZone;
        if (isSame) return saved;
        throw alreadySaved("Esta pessoa já tinha sido cadastrada com outros dados.", { savedPerson: saved });
      }
      const created = await tx.user.create({
        data: {
          id,
          name: input.name,
          timeZone: input.timeZone,
          careConsentAt: new Date(),
          accessibilitySettings: { create: DEFAULT_ACCESSIBILITY_SETTINGS },
          reminderPreferences: { create: DEFAULT_REMINDER_PREFERENCES },
          careNetwork: {
            create: { userId: actorId, role: "responsible", relationship: input.relationship, position: 0 },
          },
        },
      });
      await this.events.record(tx, { personId: created.id, actorId }, "member_joined", actor.name);
      const { name, timeZone } = created;
      return { personId: id, name, relationship: input.relationship, role: "responsible", timeZone };
    });
  }

  private async savedPerson(tx: Prisma.TransactionClient, actorId: string, id: string): Promise<CaredPerson | null> {
    const person = await tx.user.findUnique({
      where: { id },
      select: { name: true, timeZone: true, careNetwork: { where: { userId: actorId } } },
    });
    if (!person) return null;
    const [membership] = person.careNetwork;
    if (!membership) throw new ConflictException("Este cadastro já tinha sido feito. Toque em Cancelar e comece de novo.");
    const { relationship, role } = membership;
    return { personId: id, name: person.name, relationship, role: role as CareRole, timeZone: person.timeZone };
  }

  async changeTimeZone(actorId: string, personId: string, { timeZone }: ChangeTimeZoneDto): Promise<CareOverview> {
    await this.access.change(actorId, personId, "administer", async (tx, { person }) => {
      if (person.timeZone === timeZone) return;
      await this.medications.moveToTimeZone(tx, personId, timeZone);
      await tx.user.update({ where: { id: personId }, data: { timeZone } });
      await this.events.record(tx, { personId, actorId }, "time_zone_changed", timeZoneLabel(timeZone));
    });
    return this.overview(actorId);
  }

  async deletePerson(actorId: string, personId: string): Promise<void> {
    await this.access.change(actorId, personId, "administer", async (tx) => {
      const { count } = await tx.user.deleteMany({
        where: { id: personId, email: null, passwordHash: null, googleSub: null },
      });
      if (count === 0) throw new ForbiddenException("Esta pessoa tem uma conta própria. Só ela pode excluir a conta.");
    });
  }

  async network(actorId: string, personId: string): Promise<CareMember[]> {
    await this.access.check(actorId, personId, "read");
    return this.access.snapshot((tx) => this.list(tx, personId));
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
      await this.detach(tx, actorId, membership);
    });
  }

  async detach(
    tx: Prisma.TransactionClient,
    actorId: string,
    { id, personId, userId, position, user }: CareMembership & { user: { name: string } },
  ): Promise<void> {
    await tx.careMembership.delete({ where: { id } });
    await tx.careMembership.updateMany({
      where: { personId, position: { gt: position } },
      data: { position: { decrement: 1 } },
    });
    await tx.careDoseRecord.updateMany({
      where: { medication: { personId }, claimedById: userId, confirmedAt: null },
      data: { claimedById: null, claimedByName: null, claimedAt: null },
    });
    await this.events.record(tx, { personId, actorId }, "member_removed", user.name);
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
