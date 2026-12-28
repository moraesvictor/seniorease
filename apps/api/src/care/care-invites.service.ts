import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { CareOverview, CareRole, CreatedCode, InvitePreview } from "@seniorease/domain";
import { CareAccessService } from "./care-access.service";
import { CareAttemptsService } from "./care-attempts.service";
import { CareCodesService } from "./care-codes.service";
import { CareEventsService } from "./care-events.service";
import { CareNetworkService } from "./care-network.service";
import type { CreateInviteDto } from "./dto/invite.dto";

const VALIDITY_MS = 48 * 60 * 60_000;
const ATTEMPT_LIMIT = 20;

@Injectable()
export class CareInvitesService {
  constructor(
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
    private readonly attempts: CareAttemptsService,
    private readonly codes: CareCodesService,
    private readonly network: CareNetworkService,
  ) {}

  async create(inviterId: string, { personId, role, relationship }: CreateInviteDto): Promise<CreatedCode> {
    return this.access.change(inviterId, personId, "administer", async (tx) => {
      const code = this.codes.generate();
      const codeHash = this.codes.hash("invite", code);
      const expiresAt = new Date(Date.now() + VALIDITY_MS);
      await tx.careInvite.create({ data: { codeHash, inviterId, personId, role, relationship, expiresAt } });
      return { code, expiresAt: expiresAt.toISOString() };
    });
  }

  async preview(actorId: string, code: string): Promise<InvitePreview> {
    await this.attempts.count(`invite:${actorId}`, ATTEMPT_LIMIT);
    const invite = await this.access.snapshot((tx) => this.usable(tx, actorId, code));
    return {
      inviterName: invite.inviter.name,
      personName: invite.person.name,
      role: invite.role as CareRole,
      relationship: invite.relationship,
    };
  }

  async accept(actorId: string, code: string): Promise<CareOverview> {
    await this.attempts.count(`invite:${actorId}`, ATTEMPT_LIMIT);
    const { personId } = await this.access.snapshot((tx) => this.find(tx, code));
    await this.access.locked(personId, async (tx) => {
      if (await this.hasAccepted(tx, actorId, code)) return;
      const { id, role, relationship } = await this.usable(tx, actorId, code);
      const now = new Date();
      const { count } = await tx.careInvite.updateMany({
        where: { id, acceptedAt: null, expiresAt: { gt: now } },
        data: { acceptedAt: now, acceptedById: actorId },
      });
      if (count === 0) throw this.used();
      const position = await tx.careMembership.count({ where: { personId } });
      const { user } = await tx.careMembership.create({
        data: { personId, userId: actorId, role, relationship, position },
        include: { user: { select: { name: true } } },
      });
      await this.events.record(tx, { personId, actorId }, "member_joined", user.name);
    });
    return this.network.overview(actorId);
  }

  private async hasAccepted(tx: Prisma.TransactionClient, actorId: string, code: string): Promise<boolean> {
    const { personId, acceptedById } = await this.find(tx, code);
    if (acceptedById !== actorId) return false;
    return (await tx.careMembership.count({ where: { personId, userId: actorId } })) > 0;
  }

  private async usable(client: Prisma.TransactionClient, actorId: string, code: string) {
    const invite = await this.find(client, code);
    const { personId, inviterId } = invite;
    if (invite.acceptedAt) throw this.used();
    if (invite.expiresAt <= new Date()) throw new GoneException("Este convite venceu. Peça um novo código.");
    if (inviterId === actorId || personId === actorId) {
      throw new BadRequestException("Este convite é para outra pessoa. Você não pode aceitar.");
    }
    const links = await client.careMembership.findMany({
      where: { personId, userId: { in: [actorId, inviterId] } },
    });
    if (links.some((link) => link.userId === actorId)) {
      throw new ConflictException("Você já faz parte desta rede de apoio.");
    }
    if (!links.some((link) => link.role === "responsible")) {
      throw new GoneException("Este convite não vale mais. Peça um novo código.");
    }
    return invite;
  }

  private async find(client: Prisma.TransactionClient, code: string) {
    const invite = await client.careInvite.findUnique({
      where: { codeHash: this.codes.hash("invite", code) },
      include: { inviter: { select: { name: true } }, person: { select: { name: true } } },
    });
    if (!invite) throw new NotFoundException("Código não encontrado. Confira as letras e os números.");
    return invite;
  }

  private used(): GoneException {
    return new GoneException("Este convite já foi usado. Peça um novo código.");
  }
}
