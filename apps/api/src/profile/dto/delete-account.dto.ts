import { IsOptional, IsString, MaxLength } from "class-validator";

export class DeleteAccountDto {
  @IsOptional()
  @IsString({ message: "Digite sua senha." })
  password?: string;

  @IsOptional()
  @IsString({ message: "Digite o email da conta." })
  @MaxLength(320, { message: "Este email é longo demais." })
  email?: string;
}
