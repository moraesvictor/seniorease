import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Prisma } from "@prisma/client";
import type { CreatedCode, PairDeviceResult, PairedDevice, PairingPreview } from "@seniorease/domain";
import type { JwtPayload } from "../auth/jwt.strategy";
import { PrismaService } from "../prisma/prisma.service";
import { recordId } from "./attempt";
import { CareAccessService } from "./care-access.service";
import { CareAttemptsService } from "./care-attempts.service";
import { CareCodesService } from "./care-codes.service";
import { CareEventsService } from "./care-events.service";
import { deviceLabel } from "./device-label";

const VALIDITY_MS = 15 * 60_000;
const REPEAT_MS = 10 * 60_000;
const CLIENT_LIMIT = 20;
const UNUSUAL_ATTEMPTS = 2000;

@Injectable()
export class CareDevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
    private readonly attempts: CareAttemptsService,
    private readonly codes: CareCodesService,
    private readonly jwt: JwtService,
  ) {}

  async createCode(actorId: string, personId: string): Promise<CreatedCode> {
    return this.access.change(actorId, personId, "administer", async (tx) => {
      const code = this.codes.generate();
      const data = {
        codeHash: this.codes.hash("pairing", code),
        createdById: actorId,
        expiresAt: new Date(Date.now() + VALIDITY_MS),
      };
      await tx.carePairingCode.upsert({ where: { personId }, create: { personId, ...data }, update: data });
      return { code, expiresAt: data.expiresAt.toISOString() };
    });
  }

  async preview(code: string, client: string): Promise<PairingPreview> {
    await this.countAttempt(client);
    const { person } = await this.access.snapshot((tx) => this.usable(tx, code));
    return { personName: person.name };
  }

  async pair(
    { code, attemptId }: { code: string; attemptId?: string },
    client: string,
    userAgent: string | undefined,
  ): Promise<PairDeviceResult> {
    await this.countAttempt(client);
    const id = recordId(attemptId, "device", code);
    const { personId } = await this.access.snapshot(
      async (tx) => (await this.unansweredDevice(tx, id)) ?? this.usable(tx, code),
    );
    return this.access.locked(personId, async (tx) => {
      const repeated = await this.unansweredDevice(tx, id);
      if (repeated) return this.connected(id, personId, repeated.person.name);
      const { codeHash, createdById, person } = await this.usable(tx, code);
      await tx.carePairingCode.delete({ where: { codeHash } });
      const label = deviceLabel(userAgent);
      await tx.careDevice.create({ data: { id, personId, label, pairedAt: new Date() } });
      await this.events.record(tx, { personId, actorId: createdById }, "device_paired", label);
      return this.connected(id, personId, person.name);
    });
  }

  private connected(deviceId: string, personId: string, personName: string): PairDeviceResult {
    const payload: JwtPayload = { sub: personId, deviceId, access: "device" };
    return { accessToken: this.jwt.sign(payload, { expiresIn: "365d" }), personId, personName };
  }

  private unansweredDevice(client: Prisma.TransactionClient, id: string) {
    return client.careDevice.findFirst({
      where: { id, revokedAt: null, lastSeenAt: null, pairedAt: { gt: new Date(Date.now() - REPEAT_MS) } },
      include: { person: { select: { name: true } } },
    });
  }

  async list(actorId: string, personId: string): Promise<PairedDevice[]> {
    await this.access.check(actorId, personId, "administer");
    const devices = await this.prisma.careDevice.findMany({
      where: { personId, revokedAt: null },
      orderBy: [{ pairedAt: "desc" }, { id: "asc" }],
    });
    return devices.map(({ id, label, pairedAt, lastSeenAt }) => ({
      id,
      label,
      pairedAt: pairedAt.toISOString(),
      lastSeenAt: lastSeenAt?.toISOString() ?? null,
    }));
  }

  async remove(actorId: string, personId: string, deviceId: string): Promise<void> {
    await this.access.change(actorId, personId, "administer", async (tx) => {
      const device = await tx.careDevice.findFirst({ where: { id: deviceId, personId, revokedAt: null } });
      if (!device) throw new NotFoundException("Celular não encontrado.");
      await tx.careDevice.update({ where: { id: deviceId }, data: { revokedAt: new Date() } });
      await this.events.record(tx, { personId, actorId }, "device_removed", device.label);
    });
  }

  private async countAttempt(client: string): Promise<void> {
    await this.attempts.count(`pair:${this.codes.hash("client", client)}`, CLIENT_LIMIT);
    await this.attempts.watch("pair:all", UNUSUAL_ATTEMPTS);
  }

  private async usable(client: Prisma.TransactionClient, code: string) {
    const pairing = await client.carePairingCode.findUnique({
      where: { codeHash: this.codes.hash("pairing", code), expiresAt: { gt: new Date() } },
      include: { person: { select: { name: true } } },
    });
    if (!pairing) throw this.invalid();
    const { personId, createdById } = pairing;
    const creator = await client.careMembership.findUnique({
      where: { personId_userId: { personId, userId: createdById } },
    });
    if (creator?.role !== "responsible") throw this.invalid();
    return pairing;
  }

  private invalid(): BadRequestException {
    return new BadRequestException("Este código não vale. Confira ou peça um novo código à rede de apoio.");
  }
}
