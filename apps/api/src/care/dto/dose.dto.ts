import { IsOptional, IsUUID, Matches } from "class-validator";
import { IsRealInstant } from "./is-real-instant";

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const INVALID_INSTANT = { message: "Informe um horário válido." };

export class DoseKeyDto {
  @IsUUID(undefined, { message: "Escolha um remédio." })
  medicationId!: string;

  @Matches(INSTANT, INVALID_INSTANT)
  @IsRealInstant(INVALID_INSTANT)
  scheduledFor!: string;
}

export class ConfirmDoseDto extends DoseKeyDto {
  @IsOptional()
  @Matches(INSTANT, INVALID_INSTANT)
  @IsRealInstant(INVALID_INSTANT)
  takenAt?: string | null;
}
