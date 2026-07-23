import type { UserProfile } from "../../entities/user-profile";
import type { ProfileRepository } from "../../ports/profile-repository";

export class UserProfileNotFoundError extends Error {
  constructor(userId: string) {
    super(`Perfil não encontrado para o usuário "${userId}".`);
    this.name = "UserProfileNotFoundError";
  }
}

export class GetUserProfile {
  constructor(private readonly profileRepository: ProfileRepository) {}

  async execute(userId: string): Promise<UserProfile> {
    const profile = await this.profileRepository.getById(userId);
    if (!profile) {
      throw new UserProfileNotFoundError(userId);
    }
    return profile;
  }
}
