import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const MINUTE_MS = 60_000;
const WINDOW_MINUTES = 15;
const RETENTION_MS = 24 * 60 * 60_000;

@Injectable()
export class CareAttemptsService {
  private readonly logger = new Logger(CareAttemptsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async count(key: string, limit: number, minutes = WINDOW_MINUTES): Promise<void> {
    if ((await this.add(key, minutes)) > limit) {
      throw new HttpException(
        `Muitas tentativas seguidas. Espere ${minutes} minutos e tente de novo.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async watch(key: string, threshold: number): Promise<void> {
    if ((await this.add(key, WINDOW_MINUTES)) === threshold) {
      this.logger.warn(`${threshold} attempts in ${WINDOW_MINUTES} minutes: ${key}`);
    }
  }

  async refund(key: string): Promise<void> {
    await this.prisma.careAttempt.updateMany({ where: { key, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
  }

  async clear(keys: string[]): Promise<void> {
    await this.prisma.careAttempt.deleteMany({ where: { key: { in: keys } } });
  }

  private async add(key: string, minutes: number): Promise<number> {
    const now = new Date();
    const windowLimit = new Date(now.getTime() - minutes * MINUTE_MS);
    const [attempts] = await this.prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "care_attempts" ("key", "count", "windowStartedAt")
      VALUES (${key}, 1, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "care_attempts"."windowStartedAt" <= ${windowLimit}
          THEN 1 ELSE "care_attempts"."count" + 1 END,
        "windowStartedAt" = CASE WHEN "care_attempts"."windowStartedAt" <= ${windowLimit}
          THEN ${now} ELSE "care_attempts"."windowStartedAt" END
      RETURNING "count"`;
    if (attempts!.count === 1) {
      await this.prisma.careAttempt.deleteMany({
        where: { windowStartedAt: { lt: new Date(now.getTime() - RETENTION_MS) } },
      });
    }
    return attempts!.count;
  }
}
