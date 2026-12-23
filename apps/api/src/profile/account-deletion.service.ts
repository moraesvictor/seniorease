import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { CareAttemptsService } from "../care/care-attempts.service";
import { CareNetworkService } from "../care/care-network.service";
import { PrismaService } from "../prisma/prisma.service";
import type { DeleteAccountDto } from "./dto/delete-account.dto";

const PROOF_LIMIT = 5;
const MAX_ROUNDS = 3;

@Injectable()
export class AccountDeletionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: CareAttemptsService,
    private readonly network: CareNetworkService,
  ) {}

  async delete(userId: string, proof: DeleteAccountDto): Promise<void> {
    await this.attempts.count(this.attemptKey(userId), PROOF_LIMIT);
    await this.prove(userId, proof);
    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (await this.tryDelete(userId)) return;
    }
    throw new ConflictException("Quem você ajuda mudou agora há pouco. Tente de novo.");
  }

  private async prove(userId: string, { password, email }: DeleteAccountDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, passwordHash: true, googleSub: true },
    });
    if (!user) throw new NotFoundException("Esta conta não existe mais.");
    if (user.passwordHash) {
      if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
        throw new ForbiddenException("A senha não confere. Digite a senha que você usa para entrar.");
      }
      return;
    }
    if (!user.googleSub || !user.email || this.plain(email) !== this.plain(user.email)) {
      throw new ForbiddenException("O email não confere. Digite o email desta conta.");
    }
  }

  private async tryDelete(userId: string): Promise<boolean> {
    const known = await this.prisma.careMembership.findMany({ where: { userId }, select: { personId: true } });
    const personIds = known.map(({ personId }) => personId);
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ANY(${personIds}) ORDER BY "id" FOR NO KEY UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;
        const memberships = await tx.careMembership.findMany({
          where: { userId },
          include: { user: { select: { name: true } }, person: { select: { name: true } } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        if (memberships.some(({ personId }) => !personIds.includes(personId))) return false;

        const shared = await tx.careMembership.findMany({
          where: { personId: { in: personIds }, role: "responsible", userId: { not: userId } },
          select: { personId: true },
        });
        const people = memberships
          .filter(({ role, personId }) => role === "responsible" && !shared.some((other) => other.personId === personId))
          .map(({ personId, person }) => ({ personId, name: person.name }));
        if (people.length > 0) throw this.stillNeeded(people);

        for (const membership of memberships) await this.network.detach(tx, userId, membership);
        await tx.careAttempt.deleteMany({ where: { key: { in: [this.attemptKey(userId), `invite:${userId}`] } } });
        await tx.user.deleteMany({ where: { id: userId } });
        return true;
      },
      { maxWait: 10_000, timeout: 10_000 },
    );
  }

  private stillNeeded(people: { personId: string; name: string }[]): ConflictException {
    const names = new Intl.ListFormat("pt-BR").format(people.map(({ name }) => name));
    return new ConflictException({
      statusCode: 409,
      error: "Conflict",
      message: `Só você é responsável por ${names}. Escolha outra pessoa responsável ou exclua antes de excluir sua conta.`,
      people,
    });
  }

  private plain(value: string | null | undefined): string {
    return (value ?? "").trim().toLowerCase();
  }

  private attemptKey(userId: string): string {
    return `delete:${userId}`;
  }
}
