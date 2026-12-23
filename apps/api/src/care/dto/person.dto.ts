import { Equals, Length } from "class-validator";
import { Trimmed } from "./text";

export class CreatePersonDto {
  @Trimmed()
  @Length(2, 80, { message: "Informe o nome da pessoa com 2 a 80 letras." })
  name!: string;

  @Trimmed()
  @Length(1, 40, { message: "Informe o parentesco ou a relação com até 40 letras." })
  relationship!: string;

  @Equals(true, { message: "Confirme que a pessoa sabe e concorda." })
  consentConfirmed!: true;
}
