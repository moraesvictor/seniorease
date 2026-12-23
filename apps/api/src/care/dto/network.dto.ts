import { CARE_ROLES, type CareRole } from "@seniorease/domain";
import { ArrayUnique, IsArray, IsIn, IsInt, IsUUID, Max, Min, ValidateIf } from "class-validator";

export class ReorderNetworkDto {
  @IsArray({ message: "Informe a nova ordem da rede de apoio." })
  @ArrayUnique({ message: "Cada pessoa só pode aparecer uma vez." })
  @IsUUID(undefined, { each: true, message: "Informe a nova ordem da rede de apoio." })
  memberIds!: string[];
}

export class UpdateMemberDto {
  @ValidateIf((input: UpdateMemberDto) => input.delayMinutes !== undefined || input.role === undefined)
  @IsInt({ message: "Informe a espera em minutos." })
  @Min(0, { message: "A espera vai de 0 a 1440 minutos." })
  @Max(1440, { message: "A espera vai de 0 a 1440 minutos." })
  delayMinutes?: number;

  @ValidateIf((input: UpdateMemberDto) => input.role !== undefined)
  @IsIn(CARE_ROLES, { message: "Escolha se a pessoa é responsável ou apoio." })
  role?: CareRole;
}
