import { Injectable } from "@nestjs/common";
import type { AccessibilitySettings, ProfileRepository, ReminderPreferences, UserProfile } from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";

type UserWithRelations = Awaited<ReturnType<PrismaProfileRepository["findRaw"]>>;

/**
 * Implementa a porta ProfileRepository (packages/domain) usando Prisma/Postgres.
 * É o único lugar da API que sabe que a persistência é feita com Prisma —
 * o caso de uso em `packages/domain` não sabe, e não deveria saber, disso.
 */
@Injectable()
export class PrismaProfileRepository implements ProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getById(userId: string): Promise<UserProfile | null> {
    const user = await this.findRaw(userId);
    return user ? this.toDomain(user) : null;
  }

  async updateAccessibilitySettings(userId: string, settings: AccessibilitySettings): Promise<UserProfile> {
    await this.prisma.accessibilitySettings.update({
      where: { userId },
      data: settings,
    });

    const user = await this.findRaw(userId);
    if (!user) throw new Error("Usuário não encontrado após atualização.");
    return this.toDomain(user);
  }

  async updateReminderPreferences(userId: string, preferences: ReminderPreferences): Promise<UserProfile> {
    await this.prisma.reminderPreferences.update({
      where: { userId },
      data: preferences,
    });

    const user = await this.findRaw(userId);
    if (!user) throw new Error("Usuário não encontrado após atualização.");
    return this.toDomain(user);
  }

  private findRaw(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: { accessibilitySettings: true, reminderPreferences: true },
    });
  }

  private toDomain(user: NonNullable<UserWithRelations>): UserProfile {
    const settings = user.accessibilitySettings;
    const reminders = user.reminderPreferences;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      hasPassword: user.passwordHash !== null,
      createdAt: user.createdAt,
      accessibilitySettings: {
        fontScale: (settings?.fontScale ?? "medium") as AccessibilitySettings["fontScale"],
        contrastLevel: (settings?.contrastLevel ?? "normal") as AccessibilitySettings["contrastLevel"],
        spacingScale: (settings?.spacingScale ?? "comfortable") as AccessibilitySettings["spacingScale"],
        interfaceMode: (settings?.interfaceMode ?? "basic") as AccessibilitySettings["interfaceMode"],
        reinforcedFeedback: settings?.reinforcedFeedback ?? false,
        requireExtraConfirmation: settings?.requireExtraConfirmation ?? true,
        reducedMotion: settings?.reducedMotion ?? false,
      },
      reminderPreferences: {
        enabled: reminders?.enabled ?? true,
        dailySummary: reminders?.dailySummary ?? true,
        beforeEachStep: reminders?.beforeEachStep ?? false,
      },
    };
  }
}
