import { IsUUID, Matches } from "class-validator";
import { IsRealInstant } from "./is-real-instant";

export class DoseKeyDto {
  @IsUUID(undefined, { message: "Escolha um remédio." })
  medicationId!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/, {
    message: "Informe um horário válido.",
  })
  @IsRealInstant({ message: "Informe um horário válido." })
  scheduledFor!: string;
}
