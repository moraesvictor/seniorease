import { IsEmail, IsString, MinLength } from "class-validator";

export class RegisterDto {
  @IsString()
  @MinLength(2, { message: "Informe seu nome completo." })
  name!: string;

  @IsEmail({}, { message: "Informe um email válido." })
  email!: string;

  @IsString()
  @MinLength(8, { message: "A senha precisa ter ao menos 8 caracteres." })
  password!: string;
}
