import type { ReminderPreferences, UserProfile } from "../../entities/user-profile";
import type { ProfileRepository } from "../../ports/profile-repository";

/** Caso de uso acionado pelo Perfil para configurar lembretes de atividades. */
export class UpdateReminderPreferences {
  constructor(private readonly profileRepository: ProfileRepository) {}

  async execute(userId: string, preferences: ReminderPreferences): Promise<UserProfile> {
    return this.profileRepository.updateReminderPreferences(userId, preferences);
  }
}
