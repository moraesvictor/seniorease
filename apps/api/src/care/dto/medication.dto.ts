import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { IsAttempt } from "./is-attempt";
import { Trimmed } from "./text";

export class MedicationDto {
  @Trimmed()
  @Length(1, 80, { message: "Informe o nome do remédio com até 80 letras." })
  name!: string;

  @Trimmed()
  @IsString({ message: "Escreva as orientações em texto." })
  @MaxLength(300, { message: "As orientações podem ter até 300 letras." })
  instructions: string = "";

  @IsArray({ message: "Escolha ao menos um horário." })
  @ArrayMinSize(1, { message: "Escolha ao menos um horário." })
  @ArrayMaxSize(12, { message: "Escolha até 12 horários por dia." })
  @ArrayUnique({ message: "Há um horário repetido." })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { each: true, message: "Use horários como 08:00 ou 20:30." })
  times!: string[];

  @IsArray({ message: "Escolha ao menos um dia da semana." })
  @ArrayMinSize(1, { message: "Escolha ao menos um dia da semana." })
  @ArrayUnique({ message: "Há um dia da semana repetido." })
  @IsInt({ each: true, message: "Escolha dias da semana válidos." })
  @Min(0, { each: true, message: "Escolha dias da semana válidos." })
  @Max(6, { each: true, message: "Escolha dias da semana válidos." })
  weekdays!: number[];
}

export class CreateMedicationDto extends MedicationDto {
  @IsAttempt()
  attemptId?: string;
}
