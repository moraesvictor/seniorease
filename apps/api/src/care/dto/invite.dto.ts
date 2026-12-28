import { CARE_ROLES, type CareRole } from "@seniorease/domain";
import { Transform } from "class-transformer";
import { IsIn, IsUUID, Length, Matches } from "class-validator";
import { IsAttempt } from "./is-attempt";
import { Trimmed } from "./text";

export class CreateInviteDto {
  @IsUUID(undefined, { message: "Escolha para quem é a rede de apoio." })
  personId!: string;

  @IsIn(CARE_ROLES, { message: "Escolha se a pessoa é responsável ou apoio." })
  role!: CareRole;

  @Trimmed()
  @Length(1, 40, { message: "Informe o parentesco ou a relação com até 40 letras." })
  relationship!: string;
}

export class CodeDto {
  @Transform(({ value }) => (typeof value === "string" ? value.replace(/[\s-]/g, "").toUpperCase() : value))
  @Matches(/^[A-Z0-9]{8}$/, { message: "O código tem 8 letras e números." })
  code!: string;
}

export class PairDto extends CodeDto {
  @IsAttempt()
  attemptId?: string;
}
