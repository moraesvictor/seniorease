import { IsEmail, Length, NotContains } from "class-validator";
import { Trimmed } from "../../care/dto/text";

export class RegisterDto {
  @Trimmed()
  @Length(2, 80, { message: "Informe seu nome com 2 a 80 letras." })
  name!: string;

  @Trimmed()
  @IsEmail({}, { message: "Informe um email válido." })
  email!: string;

  @NotContains("\u0000", { message: "Use só letras, números e símbolos na senha." })
  @Length(8, 72, { message: "A senha precisa ter de 8 a 72 caracteres." })
  password!: string;
}
