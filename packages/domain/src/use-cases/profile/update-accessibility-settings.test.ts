import { describe, expect, it } from "vitest";
import { DEFAULT_ACCESSIBILITY_SETTINGS } from "../../entities/accessibility-settings";
import { DEFAULT_REMINDER_PREFERENCES, type UserProfile } from "../../entities/user-profile";
import type { ProfileRepository } from "../../ports/profile-repository";
import { InvalidAccessibilitySettingsError, UpdateAccessibilitySettings } from "./update-accessibility-settings";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "user-1",
    name: "Maria",
    email: "maria@example.com",
    hasPassword: true,
    accessibilitySettings: DEFAULT_ACCESSIBILITY_SETTINGS,
    reminderPreferences: DEFAULT_REMINDER_PREFERENCES,
    createdAt: new Date(),
    ...overrides,
  };
}

class InMemoryProfileRepository implements ProfileRepository {
  constructor(private profile: UserProfile) {}

  async getById(userId: string) {
    return userId === this.profile.id ? this.profile : null;
  }

  async updateAccessibilitySettings(userId: string, settings: UserProfile["accessibilitySettings"]) {
    this.profile = { ...this.profile, accessibilitySettings: settings };
    return this.profile;
  }
}

describe("UpdateAccessibilitySettings", () => {
  it("persiste as novas preferências através do repositório", async () => {
    const repository = new InMemoryProfileRepository(makeProfile());
    const useCase = new UpdateAccessibilitySettings(repository);

    const updated = await useCase.execute("user-1", {
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      fontScale: "extra-large",
      contrastLevel: "maximum",
    });

    expect(updated.accessibilitySettings.fontScale).toBe("extra-large");
    expect(updated.accessibilitySettings.contrastLevel).toBe("maximum");
  });

  it("rejeita preferências inválidas antes de chamar o repositório", async () => {
    const repository = new InMemoryProfileRepository(makeProfile());
    const useCase = new UpdateAccessibilitySettings(repository);

    await expect(
      useCase.execute("user-1", {
        ...DEFAULT_ACCESSIBILITY_SETTINGS,
        // @ts-expect-error valor inválido de propósito para testar a validação
        fontScale: "huge",
      }),
    ).rejects.toBeInstanceOf(InvalidAccessibilitySettingsError);
  });
});
