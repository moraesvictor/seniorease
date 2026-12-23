import { Body, Controller, Delete, Get, HttpCode, Patch, UseGuards } from "@nestjs/common";
import { GetUserProfile, UpdateAccessibilitySettings, UpdateReminderPreferences } from "@seniorease/domain";
import { CurrentUser } from "../auth/current-user.decorator";
import { DeviceAllowed } from "../auth/device-allowed.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { AccountDeletionService } from "./account-deletion.service";
import { DeleteAccountDto } from "./dto/delete-account.dto";
import { UpdateAccessibilitySettingsDto } from "./dto/update-accessibility-settings.dto";
import { UpdateReminderPreferencesDto } from "./dto/update-reminder-preferences.dto";
import { PrismaProfileRepository } from "./prisma-profile.repository";

@Controller("profile")
@UseGuards(JwtAuthGuard)
export class ProfileController {
  private readonly getUserProfile: GetUserProfile;
  private readonly updateAccessibilitySettings: UpdateAccessibilitySettings;
  private readonly updateReminderPreferences: UpdateReminderPreferences;

  constructor(
    profileRepository: PrismaProfileRepository,
    private readonly accountDeletion: AccountDeletionService,
  ) {
    // Os casos de uso de packages/domain são instanciados aqui, na camada de
    // adaptadores da API, recebendo o repositório concreto (Prisma) — o
    // mesmo caso de uso roda, sem alterações, no Web e no Mobile com o
    // repositório HTTP no lugar deste.
    this.getUserProfile = new GetUserProfile(profileRepository);
    this.updateAccessibilitySettings = new UpdateAccessibilitySettings(profileRepository);
    this.updateReminderPreferences = new UpdateReminderPreferences(profileRepository);
  }

  @Get()
  @DeviceAllowed()
  getProfile(@CurrentUser() user: { userId: string }) {
    return this.getUserProfile.execute(user.userId);
  }

  @Patch("settings")
  @DeviceAllowed()
  updateSettings(@CurrentUser() user: { userId: string }, @Body() dto: UpdateAccessibilitySettingsDto) {
    return this.updateAccessibilitySettings.execute(user.userId, dto);
  }

  @Patch("reminders")
  updateReminders(@CurrentUser() user: { userId: string }, @Body() dto: UpdateReminderPreferencesDto) {
    return this.updateReminderPreferences.execute(user.userId, dto);
  }

  @Delete()
  @HttpCode(204)
  async deleteAccount(@CurrentUser() user: { userId: string }, @Body() dto: DeleteAccountDto) {
    await this.accountDeletion.delete(user.userId, dto);
  }
}
