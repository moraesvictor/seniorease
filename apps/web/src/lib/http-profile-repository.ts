import type { AccessibilitySettings, ProfileRepository, ReminderPreferences, UserProfile } from "@seniorease/domain";
import { apiFetch } from "./api-client";

/**
 * Adaptador que implementa a porta ProfileRepository (packages/domain) do
 * lado do cliente Web, chamando a API via HTTP. O equivalente no Mobile
 * (apps/mobile) implementa a mesma interface trocando apenas o transporte/cache.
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
