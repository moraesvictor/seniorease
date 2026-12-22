import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class GoogleLoginDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  code!: string;
}
