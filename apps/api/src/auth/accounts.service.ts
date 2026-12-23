import { ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { DEFAULT_ACCESSIBILITY_SETTINGS, DEFAULT_REMINDER_PREFERENCES } from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";

export interface Account {
  id: string;
  email: string | null;
  passwordHash: string | null;
}

type NewAccount = Pick<Prisma.UserCreateInput, "name" | "passwordHash" | "googleSub"> & { email: string };

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<Account | undefined> {
    const matches = await this.sameEmail(email);
    const exact = matches.find((candidate) => candidate.email === email);
    return exact ?? (matches.length === 1 ? matches[0] : undefined);
  }

  async create(account: NewAccount, repeatedMessage: string): Promise<Account> {
    if ((await this.sameEmail(account.email)).length > 0) throw new ConflictException(repeatedMessage);
    try {
      return await this.prisma.user.create({
        data: {
          ...account,
          email: account.email.toLowerCase(),
          accessibilitySettings: { create: DEFAULT_ACCESSIBILITY_SETTINGS },
          reminderPreferences: { create: DEFAULT_REMINDER_PREFERENCES },
        },
      });
    } catch (failure) {
      if (failure instanceof Prisma.PrismaClientKnownRequestError && failure.code === "P2002") {
        throw new ConflictException(repeatedMessage);
      }
      throw failure;
    }
  }

  private sameEmail(email: string): Promise<Account[]> {
    return this.prisma.$queryRaw<Account[]>`
      SELECT "id", "email", "passwordHash" FROM "users"
      WHERE lower("email" COLLATE "C") = lower(${email.toLowerCase()} COLLATE "C") OR "email" = ${email}`;
  }
}
