import type { AccessibilitySettings, ProfileRepository, ReminderPreferences, UserProfile } from "@seniorease/domain";
import { apiFetch } from "./api-client";

/**
 * Mesmo contrato (ProfileRepository) implementado em apps/web — aqui trocando
 * apenas o transporte por fetch do React Native. É essa simetria que garante
 * coerência de comportamento entre Web e Mobile.
 */
export class HttpProfileRepository implements ProfileRepository {
  constructor(private readonly token: string) {}

  async getById(_userId: string): Promise<UserProfile | null> {
    try {
      return await apiFetch<UserProfile>("/profile", { token: this.token });
    } catch {
      return null;
    }
  }

  async updateAccessibilitySettings(_userId: string, settings: AccessibilitySettings): Promise<UserProfile> {
    return apiFetch<UserProfile>("/profile/settings", {
      method: "PATCH",
      token: this.token,
      body: JSON.stringify(settings),
    });
  }

  async updateReminderPreferences(_userId: string, preferences: ReminderPreferences): Promise<UserProfile> {
    return apiFetch<UserProfile>("/profile/reminders", {
      method: "PATCH",
      token: this.token,
      body: JSON.stringify(preferences),
    });
  }
}
