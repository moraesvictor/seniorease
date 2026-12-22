import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { CreatedCode, PairDeviceResult, PairedDevice } from "@seniorease/domain";
import type { JwtPayload } from "../auth/jwt.strategy";
import { PrismaService } from "../prisma/prisma.service";
import { CareAccessService } from "./care-access.service";
import { CareAttemptsService } from "./care-attempts.service";
import { CareCodesService } from "./care-codes.service";
import { CareEventsService } from "./care-events.service";
import { deviceLabel } from "./device-label";

const VALIDITY_MS = 15 * 60_000;
const CLIENT_LIMIT = 10;
const GLOBAL_LIMIT = 1000;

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

  async pair(code: string, client: string, userAgent: string | undefined): Promise<PairDeviceResult> {
    await this.attempts.count(`pair:${this.codes.hash("client", client)}`, CLIENT_LIMIT);
    await this.attempts.count("pair:all", GLOBAL_LIMIT);
    const codeHash = this.codes.hash("pairing", code);
    const pairing = await this.prisma.carePairingCode.findUnique({ where: { codeHash } });
    if (!pairing) throw this.invalid();

    const { personId, createdById } = pairing;
    return this.access.locked(personId, async (tx) => {
      const { count } = await tx.carePairingCode.deleteMany({
        where: { personId, codeHash, expiresAt: { gt: new Date() } },
      });
      const creator = await tx.careMembership.findUnique({
        where: { personId_userId: { personId, userId: createdById } },
      });
      if (count === 0 || creator?.role !== "responsible") throw this.invalid();
      const label = deviceLabel(userAgent);
      const { id, person } = await tx.careDevice.create({
        data: { personId, label },
        include: { person: { select: { name: true } } },
      });
      await this.events.record(tx, { personId, actorId: createdById }, "device_paired", label);
      const payload: JwtPayload = { sub: personId, deviceId: id, access: "device" };
      return {
        accessToken: this.jwt.sign(payload, { expiresIn: "365d" }),
        personId,
        personName: person.name,
      };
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

  private invalid(): BadRequestException {
    return new BadRequestException("Este código não vale. Confira ou peça um novo código à rede de apoio.");
  }
}
