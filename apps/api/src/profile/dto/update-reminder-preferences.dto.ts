import { IsBoolean } from "class-validator";

export class UpdateReminderPreferencesDto {
  @IsBoolean()
  enabled!: boolean;

  @IsBoolean()
  dailySummary!: boolean;

  @IsBoolean()
  beforeEachStep!: boolean;
}
