import { DEFAULT_TIME_ZONE, isTimeZone } from "@seniorease/domain";
import { Equals, Length, ValidateBy } from "class-validator";
import { IsAttempt } from "./is-attempt";
import { Trimmed } from "./text";

const IsTimeZone = () =>
  ValidateBy(
    { name: "isTimeZone", validator: { validate: isTimeZone } },
    { message: "Escolha o horário do lugar onde a pessoa mora." },
  );

export class ChangeTimeZoneDto {
  @IsTimeZone()
  timeZone!: string;
}

export class CreatePersonDto {
  @Trimmed()
  @Length(2, 80, { message: "Informe o nome da pessoa com 2 a 80 letras." })
  name!: string;

  @Trimmed()
  @Length(1, 40, { message: "Informe o parentesco ou a relação com até 40 letras." })
  relationship!: string;

  @Equals(true, { message: "Confirme que a pessoa sabe e concorda." })
  consentConfirmed!: true;

  @IsTimeZone()
  timeZone: string = DEFAULT_TIME_ZONE;

  @IsAttempt()
  attemptId?: string;
}
