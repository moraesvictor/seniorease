import {
  CONTRAST_LEVELS,
  FONT_SCALES,
  INTERFACE_MODES,
  SPACING_SCALES,
  type ContrastLevel,
  type FontScale,
  type InterfaceMode,
  type SpacingScale,
} from "@seniorease/domain";
import { IsBoolean, IsIn } from "class-validator";

export class UpdateAccessibilitySettingsDto {
  @IsIn(FONT_SCALES)
  fontScale!: FontScale;

  @IsIn(CONTRAST_LEVELS)
  contrastLevel!: ContrastLevel;

  @IsIn(SPACING_SCALES)
  spacingScale!: SpacingScale;

  @IsIn(INTERFACE_MODES)
  interfaceMode!: InterfaceMode;

  @IsBoolean()
  reinforcedFeedback!: boolean;

  @IsBoolean()
  requireExtraConfirmation!: boolean;

  @IsBoolean()
  reducedMotion!: boolean;
}
