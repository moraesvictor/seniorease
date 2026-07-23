import { isValidAccessibilitySettings, type AccessibilitySettings } from "../../entities/accessibility-settings";
import type { UserProfile } from "../../entities/user-profile";
import type { ProfileRepository } from "../../ports/profile-repository";

export class InvalidAccessibilitySettingsError extends Error {
  constructor() {
    super("As preferências de acessibilidade informadas são inválidas.");
    this.name = "InvalidAccessibilitySettingsError";
  }
}

/**
 * Caso de uso acionado pelo Painel de Personalização. Não sabe nada sobre
 * React, HTTP ou Prisma — apenas orquestra a regra de negócio e delega a
 * persistência à porta injetada.
 */
export class UpdateAccessibilitySettings {
  constructor(private readonly profileRepository: ProfileRepository) {}

  async execute(userId: string, settings: AccessibilitySettings): Promise<UserProfile> {
    if (!isValidAccessibilitySettings(settings)) {
      throw new InvalidAccessibilitySettingsError();
    }

    return this.profileRepository.updateAccessibilitySettings(userId, settings);
  }
}
