import { IsEmail, IsString, MaxLength } from "class-validator";
import { Trimmed } from "../../care/dto/text";

export class LoginDto {
  @Trimmed()
  @IsEmail({}, { message: "Informe um email válido." })
  email!: string;

  @IsString({ message: "Digite sua senha." })
  @MaxLength(1000, { message: "Esta senha é longa demais." })
  password!: string;
}
