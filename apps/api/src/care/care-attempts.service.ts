import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const WINDOW_MS = 15 * 60_000;
const RETENTION_MS = 24 * 60 * 60_000;

@Injectable()
export class CareAttemptsService {
  constructor(private readonly prisma: PrismaService) {}

  async count(key: string, limit: number): Promise<void> {
    const now = new Date();
    const windowLimit = new Date(now.getTime() - WINDOW_MS);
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
    if (attempts!.count > limit) {
      throw new HttpException(
        "Muitas tentativas seguidas. Espere 15 minutos e tente de novo.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
