import { IsEmail, IsString } from "class-validator";

export class LoginDto {
  @IsEmail({}, { message: "Informe um email válido." })
  email!: string;

  @IsString()
  password!: string;
}
