import type { AccessibilitySettings } from "../entities/accessibility-settings";
import type { ReminderPreferences, UserProfile } from "../entities/user-profile";

/**
 * Contrato que qualquer adaptador de persistência de perfil deve cumprir.
 * Implementações concretas: HttpProfileRepository (web/mobile, chama a API)
 * e PrismaProfileRepository (api, lado servidor).
 */
export interface ProfileRepository {
  getById(userId: string): Promise<UserProfile | null>;
  updateAccessibilitySettings(
    userId: string,
    settings: AccessibilitySettings,
  ): Promise<UserProfile>;
  updateReminderPreferences(
    userId: string,
    preferences: ReminderPreferences,
  ): Promise<UserProfile>;
}
