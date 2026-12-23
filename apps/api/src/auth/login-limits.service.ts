import { Injectable } from "@nestjs/common";
import { CareAttemptsService } from "../care/care-attempts.service";
import { CareCodesService } from "../care/care-codes.service";
import { PrismaService } from "../prisma/prisma.service";

const ORIGIN_LIMIT = 60;
const PAIR_LIMIT = 10;
const ACCOUNT_LIMIT = 30;
const ACCOUNT_MINUTES = 5;
const REGISTER_LIMIT = 20;
const REGISTER_MINUTES = 60;
const GOOGLE_LIMIT = 30;
const KNOWN_ORIGIN_MS = 90 * 24 * 60 * 60_000;

@Injectable()
export class LoginLimitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: CareAttemptsService,
    private readonly codes: CareCodesService,
  ) {}

  async beforeLogin(email: string, address: string, userId: string | undefined): Promise<void> {
    const keys = this.loginKeys(email, address);
    await this.attempts.count(keys.origin, ORIGIN_LIMIT);
    await this.attempts.count(keys.pair, PAIR_LIMIT);
    if (await this.isKnown(userId, address)) return;
    await this.attempts.count(keys.account, ACCOUNT_LIMIT, ACCOUNT_MINUTES);
  }

  async afterLogin(email: string, address: string, userId: string): Promise<void> {
    const keys = this.loginKeys(email, address);
    await this.attempts.clear([keys.pair, keys.account]);
    await this.attempts.refund(keys.origin);
    await this.rememberOrigin(userId, address);
  }

  async rememberOrigin(userId: string, address: string): Promise<void> {
    const originHash = this.originHash(address);
    const seenAt = new Date();
    await this.prisma.loginOrigin.upsert({
      where: { userId_originHash: { userId, originHash } },
      create: { userId, originHash, seenAt },
      update: { seenAt },
    });
    await this.prisma.loginOrigin.deleteMany({
      where: { userId, seenAt: { lt: new Date(seenAt.getTime() - KNOWN_ORIGIN_MS) } },
    });
  }

  async beforeRegister(address: string): Promise<void> {
    await this.attempts.count(`register:${this.originHash(address)}`, REGISTER_LIMIT, REGISTER_MINUTES);
  }

  async beforeGoogle(address: string): Promise<void> {
    await this.attempts.count(`google:${this.originHash(address)}`, GOOGLE_LIMIT);
  }

  private async isKnown(userId: string | undefined, address: string): Promise<boolean> {
    const known = await this.prisma.loginOrigin.findUnique({
      where: { userId_originHash: { userId: userId ?? "", originHash: this.originHash(address) } },
    });
    return known !== null && known.seenAt.getTime() > Date.now() - KNOWN_ORIGIN_MS;
  }

  private loginKeys(email: string, address: string) {
    const account = this.codes.hash("account", email.toLowerCase());
    const origin = this.originHash(address);
    return {
      origin: `login:origin:${origin}`,
      pair: `login:pair:${account}:${origin}`,
      account: `login:account:${account}`,
    };
  }

  private originHash(address: string): string {
    return this.codes.hash("client", address);
  }
}
